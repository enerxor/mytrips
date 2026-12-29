// Čiste funkcije za podatke: provjera i spajanje oznaka. Provjera: node spajanje.test.mjs
const broj = (n, a, b) => typeof n === 'number' && n >= a && n <= b

// podaci dolaze iz datoteke ili s računa, pa prolazi samo ono što karta poznaje
export function ispravna(o) {
  if (!o || typeof o !== 'object' || !/^(c[A-Z]{2}|[gv]\d{1,12})$/.test(o.id) || !/^[A-Z]{2}$/.test(o.k) || typeof o.ime !== 'string' || !['bio', 'zelim'].includes(o.stanje)) return null
  if (o.id[0] !== 'c' && !(broj(o.x, -180, 180) && broj(o.y, -90, 90))) return null
  const r = {id: o.id, ime: o.ime.slice(0, 200), k: o.k, stanje: o.stanje, kad: broj(o.kad, 1, 1e14) ? o.kad : 1}
  r.izmjena = broj(o.izmjena, 1, 1e14) ? Math.round(o.izmjena) : r.kad
  if (typeof o.hr === 'string' && o.hr) r.hr = o.hr.slice(0, 200)
  if (o.id[0] !== 'c') Object.assign(r, {x: o.x, y: o.y, n: broj(o.n, 0, 1e9) ? o.n : 0, gl: o.gl ? 1 : 0})
  if ([1, 2, 3, 4, 5].includes(o.ocjena)) r.ocjena = o.ocjena
  if (/^\d{4}-\d\d-\d\d$/.test(o.datum)) r.datum = o.datum
  if (typeof o.biljeska === 'string' && o.biljeska) r.biljeska = o.biljeska.slice(0, 4000)
  return r
}

// Za svaku oznaku pobjeđuje novija izmjena. redovi: [{id, podaci|null, izmjena}], null znači obrisano.
export function spoji(oznake, obrisane, redovi) {
  const o = {...oznake}, b = {...obrisane}, salji = new Set([...Object.keys(o), ...Object.keys(b)])
  for (const r of redovi) {
    const moje = Math.max(o[r.id]?.izmjena || o[r.id]?.kad || 0, b[r.id] || 0)
    if (moje > r.izmjena) continue
    salji.delete(r.id)
    if (moje === r.izmjena) continue
    delete o[r.id]; delete b[r.id]
    const p = r.podaci && ispravna({...r.podaci, id: r.id, izmjena: r.izmjena})
    if (p) o[r.id] = p; else if (!r.podaci) b[r.id] = r.izmjena
  }
  return {oznake: o, obrisane: b, salji: [...salji]}
}
