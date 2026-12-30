// Sitne animacije sučelja. Svaka samo ukrašava promjenu koja se već dogodila, pa bez nje sve radi isto.
const $ = s => document.querySelector(s)
const OPRUGA = 'cubic-bezier(.2,.8,.2,1)', ODSKOK = 'cubic-bezier(.3,1.6,.5,1)'
const sredina = r => [r.left + r.width / 2, r.top + r.height / 2]
export const cekaj = ms => new Promise(r => setTimeout(r, ms))

// iznad svega, i iznad otvorenog dijaloga
function gore(el) {
  el.popover = 'manual'
  el.setAttribute('aria-hidden', 'true')
  document.body.append(el)
  el.showPopover?.()
  return el
}

/* brojčanik: znamenke se okrenu na novu vrijednost */
const zadnje = {}
export function brojcanik(el, kljuc, tekst = el.textContent) {
  const prije = zadnje[kljuc]
  zadnje[kljuc] = tekst
  if (prije === tekst) return el.textContent = tekst
  const nove = [...tekst], stare = [...(prije ?? '').replace(/\D/g, '')], znam = nove.filter(c => /\d/.test(c)).length
  while (stare.length < znam) stare.unshift('0')
  stare.splice(0, stare.length - znam)
  const oznaka = el.oznakaVrtnje = {}
  el.innerHTML = `<span class="samo-citac"></span><span aria-hidden="true">${nove.map(c => /\d/.test(c) ? `<span class="znam"><span>${'0123456789'.split('').map(n => `<i>${n}</i>`).join('')}</span></span>` : '<span></span>').join('')}</span>`
  el.firstChild.textContent = tekst
  const stupci = el.lastChild.children, vrtnje = []
  nove.forEach((c, i) => {
    if (!/\d/.test(c)) return stupci[i].textContent = c
    const traka = stupci[i].firstChild, od = stare.shift()
    traka.style.transform = `translateY(${-c * 10}%)`
    if (od !== c) vrtnje.push(traka.animate([{transform: `translateY(${-od * 10}%)`, filter: 'blur(0)'}, {filter: 'blur(1.6px)', offset: .35}, {transform: `translateY(${-c * 10}%)`, filter: 'blur(0)'}], {duration: 750 + 90 * vrtnje.length, easing: OPRUGA}).finished)
  })
  Promise.allSettled(vrtnje).then(() => { if (el.oznakaVrtnje === oznaka && el.querySelector('.znam')) el.textContent = tekst })
}

/* tekst gumba: zajednička slova odu na novo mjesto, ostala se pretope */
export function slova(el) {
  const l = [], o = el.getBoundingClientRect(), h = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), r = document.createRange()
  for (let c; c = h.nextNode();) for (let i = 0; i < c.length; i++) {
    r.setStart(c, i); r.setEnd(c, i + 1)
    const k = r.getBoundingClientRect()
    if (k.width) l.push({z: c.data[i], x: k.left - o.left - el.clientLeft, y: k.top - o.top - el.clientTop, v: k.height})
  }
  return {l, boja: getComputedStyle(el).color}
}
export function pretopi(el, stara) {
  const nova = slova(el), a = stara.l, b = nova.l, n = a.length, m = b.length
  // najduži zajednički niz slova
  const T = Array.from({length: n + 1}, () => Array(m + 1).fill(0))
  for (let i = n; i--;) for (let j = m; j--;) T[i][j] = a[i].z.toLowerCase() === b[j].z.toLowerCase() ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1])
  const sloj = document.createElement('span')
  sloj.className = 'pretapanje'
  sloj.setAttribute('aria-hidden', 'true')
  el.append(sloj)
  el.classList.add('pretapa')
  const slovo = (s, kf, o) => {
    const e = document.createElement('span')
    e.textContent = s.z
    e.style.left = s.x + 'px'; e.style.top = s.y + 'px'
    e.style.lineHeight = s.v + 'px'
    sloj.append(e)
    return e.animate(kf, {duration: 420, easing: OPRUGA, fill: 'both', ...o}).finished
  }
  const rad = []
  let i = 0, j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i].z.toLowerCase() === b[j].z.toLowerCase()) { rad.push(slovo(b[j], [{transform: `translate(${a[i].x - b[j].x}px,${a[i].y - b[j].y}px)`, color: stara.boja}, {transform: 'none', color: nova.boja}])); i++; j++ }
    else if (j >= m || (i < n && T[i + 1][j] >= T[i][j + 1])) rad.push(slovo(a[i++], [{opacity: 1, filter: 'blur(0)', color: stara.boja}, {opacity: 0, filter: 'blur(4px)', color: stara.boja}], {duration: 200}))
    else rad.push(slovo(b[j++], [{opacity: 0, filter: 'blur(4px)', color: nova.boja}, {opacity: 1, filter: 'blur(0)', color: nova.boja}], {delay: 140, duration: 280}))
  }
  Promise.allSettled(rad).then(() => { sloj.remove(); el.classList.remove('pretapa') })
}

/* let u luku od mjesta dodira do cilja, koji ga dočeka malim odskokom */
export async function odleti(od, cilj, ikona) {
  const [x0, y0] = sredina(od), [x1, y1] = sredina(cilj.getBoundingClientRect())
  const e = gore(Object.assign(document.createElement('div'), {className: 'leti', innerHTML: ikona}))
  const vrh = Math.max(30, Math.min(y0, y1) - 90), xs = x0 + (x1 - x0) * .35
  const kf = Array.from({length: 25}, (_, i) => {
    const f = i / 24, g = 1 - f, x = g * g * x0 + 2 * g * f * xs + f * f * x1, y = g * g * y0 + 2 * g * f * vrh + f * f * y1
    return {transform: `translate(${x}px,${y}px) scale(${f < .2 ? .4 + 3 * f : 1 - (f - .2) * .7}) rotate(${(x1 > x0 ? 1 : -1) * f * 25}deg)`, opacity: f > .95 ? .4 : 1}
  })
  await e.animate(kf, {duration: 620, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both'}).finished.catch(() => {})
  e.remove()
  odskoci(cilj)
}
export const odskoci = el => el.animate([{transform: 'none'}, {transform: 'scale(1.14,.88)', offset: .25}, {transform: 'scale(.94,1.08)', offset: .55}, {transform: 'none'}], {duration: 420, easing: 'ease-out'})

/* klizač se u pokretu rastegne */
export function klizac(el, od, na) {
  if (od === na || od < 0) return
  const s = (od + na) / 2 * 100, r = 1 + .3 * Math.abs(na - od)
  el.animate([{transform: `translateX(${od * 100}%)`}, {transform: `translateX(${s}%) scale(${r},.86)`, offset: .4}, {transform: `translateX(${na * 100}%) scale(.95,1.03)`, offset: .78}, {transform: `translateX(${na * 100}%)`}], {duration: 440, easing: 'ease-out', pseudoElement: '::before'})
}

/* jedno za drugim */
export const redom = (l, korak = 45, naj = 12) => [...l].slice(0, naj).forEach((e, i) => e.animate([{opacity: 0, transform: 'translateY(10px) scale(.9)'}, {opacity: 1, transform: 'none'}], {duration: 380, delay: 60 + i * korak, easing: ODSKOK, fill: 'backwards'}))

/* ikona se zamuti i pretopi u drugu */
export function zamijeniIkonu(el, nova) {
  const stara = el.firstChild, o = {duration: 260, easing: 'ease-in-out', fill: 'forwards'}
  const n = document.createElement('span')
  n.innerHTML = nova
  el.classList.add('mijenja')
  el.append(n)
  const st = document.createElement('span')
  stara.replaceWith(st); st.append(stara)
  st.animate([{opacity: 1, filter: 'blur(0)', transform: 'none'}, {opacity: 0, filter: 'blur(5px)', transform: 'scale(.5) rotate(40deg)'}], o)
  return n.animate([{opacity: 0, filter: 'blur(5px)', transform: 'scale(.5) rotate(-40deg)'}, {opacity: 1, filter: 'blur(0)', transform: 'none'}], o).finished
}

/* povećalo se raširi u traku za pretragu, pa se ispod nje spuste rezultati */
function isjecak(d, gumb) {
  const r = d.getBoundingClientRect(), g = gumb.getBoundingClientRect(), v = [g.top - r.top, r.right - g.right, r.bottom - g.bottom, g.left - r.left].map(x => Math.max(0, x))
  const dno = r.bottom - d.querySelector('form').getBoundingClientRect().bottom - 12
  return [{clipPath: `inset(${v.map(x => x + 'px').join(' ')} round 23px)`}, {clipPath: `inset(0px 0px ${dno}px 0px round 28px)`}, {clipPath: 'inset(0px 0px 0px 0px round 28px)'}]
}
export function rasiri(d, gumb) {
  const [a, b, c] = isjecak(d, gumb), lupa = d.querySelector('.lupa'), [gx] = sredina(gumb.getBoundingClientRect()), [lx] = sredina(lupa.getBoundingClientRect())
  d.animate([{...a, easing: OPRUGA}, {...b, offset: .55, easing: OPRUGA}, c], {duration: 620})
  d.querySelector('input').animate([{opacity: 0}, {opacity: 1}], {duration: 380, easing: 'ease-in'})
  lupa.animate([{transform: `translateX(${gx - lx}px)`}, {transform: 'none'}], {duration: 340, easing: OPRUGA})
}
export async function skupi(d, gumb) {
  if (!d.open || d.skuplja) return
  d.skuplja = true
  const [a, b, c] = isjecak(d, gumb)
  await d.animate([{...c, easing: 'ease-in'}, {...b, offset: .4, easing: 'ease-in-out'}, a], {duration: 300, fill: 'forwards'}).finished.then(x => { d.close(); x.cancel() }, () => d.close())
  d.skuplja = false
}

/* slika se usisa u gumb iz kojeg je nastala */
export function usisaj(slika, gumb) {
  const i = slika.getBoundingClientRect(), g = gumb.getBoundingClientRect(), H = innerHeight, W = innerWidth
  if (!i.width || !slika.complete) return
  const [gx, gy0] = sredina(g), gy = Math.max(10, Math.min(H - 10, gy0)), d = Math.min(2, devicePixelRatio)
  const dolje = gy > i.top + i.height / 2, pocetak = dolje ? i.top : i.bottom, D = Math.abs(gy - pocetak), smjer = dolje ? 1 : -1
  const kopija = Object.assign(document.createElement('canvas'), {width: Math.round(i.width * d), height: Math.round(i.height * d)})
  kopija.getContext('2d').drawImage(slika, 0, 0, kopija.width, kopija.height)
  const c = gore(Object.assign(document.createElement('canvas'), {className: 'usis', width: W * d, height: H * d})), x = c.getContext('2d')
  x.scale(d, d)
  const glatko = f => f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f), od = performance.now(), R = 90
  const korak = sad => {
    const f = Math.min(1, (sad - od) / 620), savij = glatko(f / .45), klizi = glatko((f - .18) / .82)
    x.clearRect(0, 0, W, H)
    for (let k = 0; k < R; k++) {
      const u = k / R, y = u * i.height + klizi * D
      if (y > D) break
      const e = glatko(y / D) * savij, sir = i.width + (Math.min(g.width, 60) - i.width) * e, sx = i.left + i.width / 2 + (gx - i.left - i.width / 2) * e, vis = i.height / R + 1
      x.drawImage(kopija, 0, (dolje ? u : 1 - u - 1 / R) * kopija.height, kopija.width, kopija.height / R, sx - sir / 2, pocetak + smjer * y - (dolje ? 0 : vis), sir, vis)
    }
    if (f < 1) return requestAnimationFrame(korak)
    c.remove()
    if (gumb.isConnected) odskoci(gumb)
  }
  requestAnimationFrame(korak)
}

/* rub ekrana svijetli dok se nešto učitava dulje od trenutka */
let posla = 0, upaljen = 0
export async function uzSjaj(obecanje) {
  posla++
  const cekam = setTimeout(() => { $('#rub').classList.add('radi'); upaljen ||= Date.now() }, 160)
  try { return await obecanje } finally {
    clearTimeout(cekam)
    if (!--posla && upaljen) setTimeout(() => { if (!posla) { $('#rub').classList.remove('radi'); upaljen = 0 } }, Math.max(0, 700 - (Date.now() - upaljen)))
  }
}
