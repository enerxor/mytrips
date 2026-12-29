import assert from 'node:assert'
import {ispravna, spoji} from './spajanje.js'
const o = (id, izmjena, dod) => ({id, ime: 'A', k: 'SI', x: 1, y: 2, stanje: 'bio', kad: 1, izmjena, ...dod})
const red = (m, izmjena) => ({id: m.id, podaci: m, izmjena})
// novije pobjeđuje s obje strane, nepoznato se šalje
let r = spoji({g1: o('g1', 5), g2: o('g2', 1), g3: o('g3', 1)}, {}, [red(o('g1', 3, {ocjena: 1}), 3), red(o('g2', 9, {ocjena: 4}), 9)])
assert.equal(r.oznake.g1.ocjena, undefined); assert.equal(r.oznake.g2.ocjena, 4); assert.deepEqual(r.salji.sort(), ['g1', 'g3'])
// brisanje s drugog uređaja vrijedi, a kasnija oznaka ga poništi
r = spoji({g1: o('g1', 2), g2: o('g2', 9)}, {}, [{id: 'g1', podaci: null, izmjena: 5}, {id: 'g2', podaci: null, izmjena: 5}])
assert.equal(r.oznake.g1, undefined); assert.equal(r.obrisane.g1, 5); assert.ok(r.oznake.g2); assert.deepEqual(r.salji, ['g2'])
// ovdje obrisano ne vraća se sa starijeg zapisa na računu
r = spoji({}, {g1: 8}, [red(o('g1', 3), 3)]); assert.equal(r.oznake.g1, undefined); assert.deepEqual(r.salji, ['g1'])
// jednako: ništa se ne šalje
assert.deepEqual(spoji({g1: o('g1', 3)}, {}, [red(o('g1', 3), 3)]).salji, [])
// zločesti podaci ne prolaze
assert.equal(ispravna(o('g1"><img>', 1)), null); assert.equal(ispravna(o('g1', 1, {k: '"x'})), null); assert.equal(ispravna(o('g1', 1, {x: '1'})), null); assert.equal(ispravna(null), null)
assert.equal(ispravna(o('g1', 1, {ocjena: 9, datum: '<b>'})).ocjena, undefined)
assert.equal(ispravna(o('g1', 1, {hr: 'Beč'})).hr, 'Beč'); assert.equal(ispravna(o('g1', 1, {hr: 5})).hr, undefined)
console.log('sve u redu')
