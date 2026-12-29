"""Izrađuje data/domaca.json: domaća imena većih gradova (Roma, Wien, München) za tražilicu.

python domaca.py ULAZ ../data
ULAZ: countryInfo.txt i alternatenames/XX.zip s download.geonames.org/export/dump/
Redak je isti kao u data/t/: [vrsta, id, ime, država, x, y, stanovnici, hr, domaće ime].
"""
import collections, csv, io, json, pathlib, re, sys, unicodedata, zipfile
ul, iz = map(pathlib.Path, sys.argv[1:3])
retci = lambda f: csv.reader(f, delimiter='\t', quoting=csv.QUOTE_NONE)
jezici = {r[0]: [j.split('-')[0] for j in r[15].split(',')][:4] for r in retci(open(ul / 'countryInfo.txt', encoding='utf8')) if len(r) > 15 and r[0][0] != '#'}
gradovi = {}
for f in (iz / 't').glob('*.json'):
    for x in json.loads(f.read_text(encoding='utf8')):
        if x[0] == 'g' and x[6] >= 20000: gradovi[x[1]] = x
def jednako(s): return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not '\u0300' <= c <= '\u036f')
van = []
for k in sorted({x[3] for x in gradovi.values()}):
    p = ul / 'alternatenames' / f'{k}.zip'
    if not p.exists(): continue
    imena = collections.defaultdict(list)
    with zipfile.ZipFile(p) as z:
        for r in retci(io.TextIOWrapper(z.open(f'{k}.txt'), 'utf8')):
            # bez kratica, povijesnih i razgovornih imena i samo latinica
            if int(r[1]) in gradovi and r[2] in jezici.get(k, []) and r[6:8] == ['', ''] and re.fullmatch(r"[A-Za-z\u00c0-\u024f\u1e00-\u1eff' .()/-]+", r[3]):
                imena[int(r[1])].append((r[4] != '1', jezici[k].index(r[2]), r[3]))
    for id, l in imena.items():
        x = gradovi[id]; ima = {jednako(i) for i in (x[2], *x[7:]) if i}
        for _, _, ime in sorted(l)[:4]:
            if jednako(ime) not in ima: ima.add(jednako(ime)); van.append([*x[:8], ime])
van.sort(key=lambda x: -x[6])
(iz / 'domaca.json').write_text(json.dumps(van, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
assert {'Roma', 'Wien', 'Venezia', 'Praha'} <= {x[8] for x in van}
print(len(van), 'imena')
