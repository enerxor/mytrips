"""Izrađuje data/mreza.json: mreža pruga za izračun puta vlakom.

python mreza.py ULAZ/rail.json ../data
Zapis: {c: [[x, y], ...] čvorovi, v: [[a, b, km, [dx, dy, ...]], ...]} ; koordinate i međutočke u tisućinkama stupnja, međutočke kao razlike od čvora a.
"""
import collections, json, math, pathlib, sys
from shapely.geometry import LineString, Point, shape
from shapely.ops import unary_union, snap
from shapely.strtree import STRtree

SPOJ = .03   # stupnjeva: krajevi pruga bliži od ovoga spajaju se, jer Natural Earth ima male rupe

def km(a, b):
    r = math.pi / 180
    h = math.sin((b[1] - a[1]) * r / 2) ** 2 + math.cos(a[1] * r) * math.cos(b[1] * r) * math.sin((b[0] - a[0]) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(min(1, h)))

linije = []
for f in json.load(open(sys.argv[1]))['features']:
    if f['geometry']:
        g = shape(f['geometry'])
        linije += [LineString([c[:2] for c in l.coords]) for l in getattr(g, 'geoms', [g]) if l.geom_type == 'LineString' and l.length > 0]
# siječe pruge na svim križanjima
linije = [l for l in unary_union(linije).geoms]
print(len(linije), 'odsječaka')

# kraj koji visi blizu druge pruge produži se do nje i tu se ona presiječe
stupanj = collections.Counter(c for l in linije for c in (l.coords[0], l.coords[-1]))
drvo, veze, rezovi = STRtree(linije), [], collections.defaultdict(list)
for c, n in stupanj.items():
    if n > 1: continue
    p = Point(c)
    for i in drvo.query(p.buffer(SPOJ)):
        l = linije[i]
        if c in (l.coords[0], l.coords[-1]) or l.distance(p) > SPOJ: continue
        d = l.project(p); q = l.interpolate(d)
        kraj = min((l.coords[0], l.coords[-1]), key=lambda k: math.dist(k, c))
        if math.dist(kraj, c) < SPOJ: veze.append((c, kraj))
        else: rezovi[i].append((d, q.coords[0])); veze.append((c, q.coords[0]))
dijelovi = []
for i, l in enumerate(linije):
    if i not in rezovi: dijelovi.append(list(l.coords)); continue
    tocke = sorted([(l.project(Point(c)), c) for c in l.coords[1:-1]] + rezovi[i])
    dio = [l.coords[0]]
    rez = {q for _, q in rezovi[i]}
    for _, c in tocke:
        dio.append(c)
        if c in rez: dijelovi.append(dio); dio = [c]
    dijelovi.append(dio + [l.coords[-1]])
dijelovi += [list(v) for v in veze if v[0] != v[1]]

T = lambda c: (round(c[0] * 1000), round(c[1] * 1000))
susjedi = collections.defaultdict(dict)   # čvor -> {id brida}
bridovi = {}
for i, d in enumerate(dijelovi):
    d = [c for j, c in enumerate(d) if j == 0 or c != d[j - 1]]
    if len(d) < 2 or T(d[0]) == T(d[-1]) and len(d) < 4: continue
    bridovi[i] = d; susjedi[T(d[0])][i] = 1; susjedi[T(d[-1])][i] = 1
# čvorovi s točno dva brida nestaju
for c in list(susjedi):
    if len(susjedi[c]) != 2: continue
    i, j = susjedi[c]
    a, b = bridovi[i], bridovi[j]
    if T(a[0]) == T(a[-1]) or T(b[0]) == T(b[-1]): continue
    if T(a[-1]) != c: a = a[::-1]
    if T(b[0]) != c: b = b[::-1]
    if T(a[0]) == T(b[-1]): continue
    bridovi[i] = a + b[1:]
    del bridovi[j], susjedi[c], susjedi[T(b[-1])][j]
    susjedi[T(b[-1])][i] = 1

broj, cv, van = {}, [], []
def cvor(c):
    if c not in broj: broj[c] = len(cv); cv.append(list(c))
    return broj[c]
for d in bridovi.values():
    duljina = sum(km(a, b) for a, b in zip(d, d[1:]))
    s = [T(c) for c in LineString(d).simplify(.008).coords]
    m, z = [], s[0]
    for c in s[1:-1]: m += [c[0] - z[0], c[1] - z[1]]; z = c
    van.append([cvor(s[0]), cvor(s[-1]), round(duljina, 1), m])
pathlib.Path(sys.argv[2], 'mreza.json').write_text(json.dumps({'c': cv, 'v': van}, separators=(',', ':')))
print(len(cv), 'čvorova,', len(van), 'bridova')

# provjera: poznati putovi moraju postojati i biti približno točni
import heapq
sus = collections.defaultdict(list)
for a, b, d, _ in van: sus[a].append((b, d)); sus[b].append((a, d))
def put(p, q):
    n = lambda t: min(range(len(cv)), key=lambda i: math.dist((cv[i][0] * .7, cv[i][1]), (t[0] * 700, t[1] * 1000)))
    s, k = n(p), n(q); D, red = {s: 0}, [(0, s)]
    while red:
        d, x = heapq.heappop(red)
        if x == k: return round(d)
        if d > D[x]: continue
        for y, w in sus[x]:
            if d + w < D.get(y, 1e9): D[y] = d + w; heapq.heappush(red, (d + w, y))
G = dict(zagreb=(15.98, 45.8), ljubljana=(14.51, 46.05), bec=(16.37, 48.2), pariz=(2.35, 48.86), split=(16.44, 43.51), madrid=(-3.7, 40.42), berlin=(13.4, 52.52), rim=(12.5, 41.9), istanbul=(28.98, 41.01), london=(-.12, 51.52), munchen=(11.56, 48.14), beograd=(20.46, 44.8), tokyo=(139.77, 35.68), osaka=(135.5, 34.7), newyork=(-73.99, 40.75), chicago=(-87.64, 41.88))
for a, b, prav in [('zagreb', 'ljubljana', 141), ('zagreb', 'bec', 450), ('bec', 'ljubljana', 440), ('zagreb', 'split', 420), ('pariz', 'madrid', 1450), ('berlin', 'munchen', 620), ('munchen', 'rim', 920), ('zagreb', 'beograd', 410), ('beograd', 'istanbul', 1000), ('london', 'pariz', 490), ('tokyo', 'osaka', 515), ('newyork', 'chicago', 1450)]:
    print(a, b, put(G[a], G[b]), 'stvarno oko', prav)
