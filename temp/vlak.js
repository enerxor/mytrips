// Približan put vlakom po mreži pruga (data/mreza.json, izrađuje je izvor/mreza.py).
const R = Math.PI / 180
export function razmak(a, b) {
  const h = Math.sin((b[1] - a[1]) * R / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin((b[0] - a[0]) * R / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}

export function slozi({c, v}) {
  const X = c.map(t => t[0] / 1000), Y = c.map(t => t[1] / 1000), sus = c.map(() => []), otac = c.map((_, i) => i)
  const korijen = i => { while (otac[i] !== i) i = otac[i] = otac[otac[i]]; return i }
  for (const [a, b, km, m] of v) {
    const niz = [a]
    let [x, y] = c[a]
    for (let i = 0; i < m.length; i += 2) {
      x += m[i]; y += m[i + 1]
      niz.push(X.length); otac.push(X.length); sus.push([])
      X.push(x / 1000); Y.push(y / 1000)
    }
    niz.push(b)
    // crta je pojednostavljena, pa se prava duljina rasporedi po njezinim dijelovima
    const d = niz.slice(1).map((j, i) => razmak([X[niz[i]], Y[niz[i]]], [X[j], Y[j]])), omjer = km / (d.reduce((s, w) => s + w, 0) || 1)
    d.forEach((w, i) => { sus[niz[i]].push(niz[i + 1], w * omjer); sus[niz[i + 1]].push(niz[i], w * omjer); otac[korijen(niz[i + 1])] = korijen(niz[i]) })
  }
  return {X, Y, sus, korijen}
}

const DO_PRUGE = 40   // km od mjesta do najbliže pruge
// najbliža točka u svakom odvojenom dijelu mreže, jer otok ili muzejska pruga može biti bliže od prave
function najblize({X, Y, korijen}, t) {
  const r = new Map(), dy = DO_PRUGE / 111, dx = dy / Math.max(.1, Math.cos(t[1] * R))
  for (let i = 0; i < X.length; i++) {
    if (Math.abs(Y[i] - t[1]) > dy || Math.abs(X[i] - t[0]) > dx) continue
    const d = razmak(t, [X[i], Y[i]]), k = korijen(i)
    if (d <= DO_PRUGE && !(r.get(k)?.d <= d)) r.set(k, {i, d})
  }
  return r
}
export function nadiPut(m, a, b) {
  const A = najblize(m, a), B = najblize(m, b)
  const k = [...A.keys()].filter(k => B.has(k)).sort((p, q) => A.get(p).d + B.get(p).d - A.get(q).d - B.get(q).d)[0]
  if (k === undefined) return null
  const {X, Y, sus} = m, od = A.get(k).i, cilj = B.get(k).i, kraj = [X[cilj], Y[cilj]]
  const D = new Map([[od, 0]]), prije = new Map(), hrpa = [[0, od]], gotovo = new Set()
  const stavi = e => { let i = hrpa.push(e) - 1; while (i && hrpa[(i - 1) >> 1][0] > e[0]) { hrpa[i] = hrpa[(i - 1) >> 1]; i = (i - 1) >> 1 } hrpa[i] = e }
  const uzmi = () => {
    const vrh = hrpa[0], e = hrpa.pop()
    if (hrpa.length) {
      let i = 0
      for (let j; (j = 2 * i + 1) < hrpa.length; i = j) {
        if (j + 1 < hrpa.length && hrpa[j + 1][0] < hrpa[j][0]) j++
        if (hrpa[j][0] >= e[0]) break
        hrpa[i] = hrpa[j]
      }
      hrpa[i] = e
    }
    return vrh
  }
  while (hrpa.length) {
    const [, i] = uzmi()
    if (i === cilj) break
    if (gotovo.has(i)) continue
    gotovo.add(i)
    const s = sus[i]
    for (let n = 0; n < s.length; n += 2) {
      const d = D.get(i) + s[n + 1]
      if (d < (D.get(s[n]) ?? Infinity)) { D.set(s[n], d); prije.set(s[n], i); stavi([d + razmak([X[s[n]], Y[s[n]]], kraj) * .95, s[n]]) }
    }
  }
  if (!D.has(cilj)) return null
  const linija = []
  for (let i = cilj; i !== undefined; i = prije.get(i)) linija.push([X[i], Y[i]])
  return {km: Math.round(D.get(cilj) + A.get(k).d + B.get(k).d), linija: [a, ...linija.reverse(), b]}
}

let mreza
const spremnik = new Map()
export async function vlakom(a, b) {
  const kljuc = [a, b].join()
  if (spremnik.has(kljuc)) return spremnik.get(kljuc)
  mreza ??= fetch('../data/mreza.json').then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(slozi).catch(e => { mreza = null; throw e })
  const p = nadiPut(await mreza, a, b)
  spremnik.set(kljuc, p)
  return p
}
