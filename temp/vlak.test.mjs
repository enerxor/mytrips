import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {slozi, nadiPut} from './vlak.js'
const t0 = performance.now(), m = slozi(JSON.parse(readFileSync(new URL('../data/mreza.json', import.meta.url)))), t1 = performance.now()
const G = {zagreb: [15.98, 45.81], ljubljana: [14.51, 46.05], pariz: [2.35, 48.86], madrid: [-3.7, 40.42], beograd: [20.46, 44.8], istanbul: [28.98, 41.01], celje: [15.26, 46.23], reykjavik: [-21.9, 64.1], london: [-.12, 51.5], tokyo: [139.77, 35.68], lisabon: [-9.14, 38.72], moskva: [37.62, 55.75]}
const p = (a, b) => nadiPut(m, G[a], G[b])
const oko = (a, b, km) => { const r = p(a, b); assert.ok(r && Math.abs(r.km - km) / km < .15, `${a}-${b} ${r?.km}`); assert.deepEqual(r.linija.at(-1), G[b]) }
oko('zagreb', 'ljubljana', 141); oko('pariz', 'madrid', 1450); oko('beograd', 'istanbul', 1000); oko('ljubljana', 'celje', 89)
assert.equal(p('zagreb', 'reykjavik'), null); assert.equal(p('london', 'tokyo'), null)
const t2 = performance.now(), dug = p('lisabon', 'moskva'); assert.ok(dug.km > 4000 && dug.km < 6000)
console.log('sve u redu; mreža', Math.round(t1 - t0), 'ms, Lisabon-Moskva', dug.km, 'km za', Math.round(performance.now() - t2), 'ms,', m.X.length, 'točaka')
