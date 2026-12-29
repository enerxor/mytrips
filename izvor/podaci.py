"""Izrađuje data/ iz GeoNamesa i Natural Eartha.

python podaci.py ULAZ ../data
ULAZ sadrži: cities500.zip, mt.tsv (retci T/MT, T/PK, T/VLC iz allCountries),
hr.tsv (hrvatska imena iz alternateNamesV2), c50.json, c10.json, rail.json (Natural Earth).
"""
import csv, io, json, sys, zipfile, collections, pathlib
from shapely.geometry import shape, mapping
from shapely.strtree import STRtree
from shapely.ops import unary_union

ul, iz = map(pathlib.Path, sys.argv[1:3])
(iz / 'd').mkdir(parents=True, exist_ok=True)
csv.field_size_limit(10**9)
SPOJI = {'N. Cyprus': 'CY', 'Cyprus U.N. Buffer Zone': 'CY', 'Somaliland': 'SO'}

def oznaka(p):
    k = SPOJI.get(p['NAME'], p['ISO_A2_EH'])
    return k if k and len(k) == 2 and k.isalpha() else None

def zemlje(f):
    g = collections.defaultdict(list)
    for x in json.load(open(ul / f))['features']:
        if k := oznaka(x['properties']): g[k].append(shape(x['geometry']).buffer(0))
    return {k: unary_union(v) for k, v in g.items()}

def zaokruzi(c, n):
    return [zaokruzi(x, n) for x in c] if isinstance(c[0], (list, tuple)) else [round(c[0], n), round(c[1], n)]

def geom(g, n):
    m = mapping(g)
    return {'type': m['type'], 'coordinates': zaokruzi(m['coordinates'], n)}

def pise(p, d):
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf8')

def retci(f): return csv.reader(f, delimiter='\t', quoting=csv.QUOTE_NONE)

hr = {}
for r in retci(open(ul / 'hr.tsv', encoding='utf8')):
    if r[3].startswith('Općina '): continue  # ime općine, ne mjesta
    if r[1] not in hr or r[4] == '1': hr[r[1]] = r[3]

svijet, detalj = zemlje('c50.json'), zemlje('c10.json')
for k in detalj: svijet.setdefault(k, detalj[k])

def okvir(g):
    """Okvir najvećeg dijela i svega što mu je blizu, da npr. Francuska ne obuhvati Gvajanu."""
    d = sorted(getattr(g, 'geoms', [g]), key=lambda x: -x.area)
    blizu = [x for x in d if x.distance(d[0]) < 6 and x.area > d[0].area * .002] or d[:1]
    return [round(v, 2) for v in unary_union(blizu).bounds]

pise(iz / 'svijet.json', {'type': 'FeatureCollection', 'features': [
    {'type': 'Feature', 'properties': {'k': k, 'b': okvir(detalj.get(k, g))}, 'geometry': geom(g.simplify(.02), 2)}
    for k, g in sorted(svijet.items(), key=lambda x: -x[1].area)]})

gradovi, vrhovi = collections.defaultdict(list), collections.defaultdict(list)
trazi = []

with zipfile.ZipFile(ul / 'cities500.zip') as z:
    for r in retci(io.TextIOWrapper(z.open('cities500.txt'), 'utf8')):
        if r[7] in ('PPLX', 'PPLQ', 'PPLH', 'PPLW', 'PPLCH'): continue  # četvrti i napuštena mjesta
        ime, st, gl = hr.get(r[0], r[1]), int(r[14] or 0), r[7] == 'PPLC'
        red = [int(r[0]), ime, round(float(r[5]), 4), round(float(r[4]), 4), st, int(gl)]
        gradovi[r[8]].append(red)
        if st >= 20000 or gl: trazi.append(['g', red[0], ime, r[8], *red[2:5], r[1] if r[1] != ime else ''])

for r in retci(open(ul / 'mt.tsv', encoding='utf8')):
    v = int(r[15] or 0) or int(r[16] or 0)
    if v < 200 or not r[8] or v > 8850: continue
    poznat = len([a for a in r[3].split(',') if a])
    ime = hr.get(r[0], r[1])
    if len(ime.strip('. ')) < 2: continue
    vrhovi[r[8]].append((poznat * 150 + v, [int(r[0]), ime, round(float(r[5]), 4), round(float(r[4]), 4), v], r[1], poznat))

pruge = collections.defaultdict(list)
kod = list(detalj); drvo = STRtree([detalj[k] for k in kod])
for f in json.load(open(ul / 'rail.json'))['features']:
    if not f['geometry']: continue
    g = shape(f['geometry'])
    for i in drvo.query(g, predicate='intersects'):
        d = g.intersection(detalj[kod[i]]).simplify(.002)
        for x in getattr(d, 'geoms', [d]):
            if x.geom_type == 'LineString': pruge[kod[i]].append(zaokruzi(list(x.coords), 3))

for k, g in detalj.items():
    v = sorted(vrhovi[k], key=lambda x: -x[0])[:400]
    trazi += [['p', x[1][0], x[1][1], k, *x[1][2:], x[2] if x[2] != x[1][1] else ''] for x in v if x[3] >= 5]
    pise(iz / 'd' / f'{k}.json', {
        'g': sorted(gradovi[k], key=lambda x: (-x[5], -x[4]))[:3000],
        'v': [x[1] for x in v], 'z': pruge[k], 'o': geom(g.simplify(.004), 3)})

trazi.sort(key=lambda x: -(x[6] if x[0] == 'g' else x[6] * 40))
pise(iz / 'trazi.json', trazi)

# provjera: poznata mjesta moraju biti tu
si = json.loads((iz / 'd/SI.json').read_text(encoding='utf8'))
assert any(x[1] == 'Ljubljana' and x[5] for x in si['g']) and any(x[1] == 'Triglav' for x in si['v']) and si['z']
print(len(detalj), 'zemalja,', len(trazi), 'u tražilici')
