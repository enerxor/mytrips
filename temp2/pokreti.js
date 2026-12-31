// Animacije sučelja. Pravila: pomiču se samo transform i opacity, bez zamućenja; novo stanje je uvijek već nacrtano ispod,
// pa prekinuta ili preskočena animacija ne može ostaviti pogrešan prikaz.
const $ = s => document.querySelector(s)
export const cekaj = ms => new Promise(r => setTimeout(r, ms))

// prava opruga zapisana kao linear(); stariji preglednici dobiju sličnu krivulju
const imaLinear = CSS.supports('transition-timing-function', 'linear(0,1)')
const opruga = (g, w, zamjena) => {   // g: gušenje, w: titraji u trajanju
  if (!imaLinear) return zamjena
  const d = w * Math.sqrt(1 - g * g)
  return `linear(${Array.from({length: 41}, (_, i) => i === 40 ? 1 : +(1 - Math.exp(-g * w * i / 40) * (Math.cos(d * i / 40) + g * w / d * Math.sin(d * i / 40))).toFixed(4)).join()})`
}
const MEKO = opruga(.86, 8.5, 'cubic-bezier(.2,.8,.2,1)'), ZIVO = opruga(.5, 13, 'cubic-bezier(.3,1.5,.5,1)')
const VAN = 'cubic-bezier(.4,0,1,1)'

const sredina = r => [r.left + r.width / 2, r.top + r.height / 2]
export const kuc = () => { try { navigator.vibrate?.(9) } catch {} }   // lagan dodir na mobitelima koji to imaju

// iznad svega, i iznad otvorenog dijaloga
function gore(el) {
  el.popover = 'manual'
  el.setAttribute('aria-hidden', 'true')
  document.body.append(el)
  el.showPopover?.()
  return el
}

/* brojčanik: samo znamenke koje su se promijenile, stara izađe, nova uđe */
export const zadnje = {}
export function brojcanik(el, kljuc, tekst = el.textContent) {
  const prije = zadnje[kljuc]
  zadnje[kljuc] = tekst
  el.classList.add('brojka')
  if (prije === tekst) return el.textContent = tekst
  const n = s => +String(s ?? 0).split('/')[0].replace(/\D/g, ''), smjer = n(tekst) >= n(prije) ? 1 : -1
  const nove = [...tekst], stare = [...prije ?? ''], pomak = stare.length - nove.length
  const citac = document.createElement('span'), okvir = document.createElement('span'), rad = []
  citac.className = 'samo-citac'; citac.textContent = tekst
  okvir.setAttribute('aria-hidden', 'true')
  nove.forEach((c, i) => {
    const s = stare[i + pomak]
    if (!/\d/.test(c) || s === c) return okvir.append(c)
    const z = document.createElement('span'), a = document.createElement('i'), b = document.createElement('i')
    z.className = 'znam'; a.textContent = /\d/.test(s) ? s : ''; b.textContent = c
    z.append(a, b); okvir.append(z)
    const o = {duration: 620, delay: 35 * rad.length, easing: MEKO, fill: 'both'}
    a.animate([{transform: 'none'}, {transform: `translateY(${-105 * smjer}%)`}], o)
    rad.push(b.animate([{transform: `translateY(${105 * smjer}%)`}, {transform: 'none'}], o).finished)
  })
  el.replaceChildren(citac, okvir)
  Promise.allSettled(rad).then(() => { if (okvir.parentNode === el) el.textContent = tekst })
}

/* glavni gumb: boja se razlije od prsta, stari natpis izađe, novi uđe, kvačica se nacrta */
export function lice(b) {
  const k = b.cloneNode(true)
  k.querySelector('.lice')?.remove()
  return {html: k.innerHTML, da: b.classList.contains('da')}
}
export function potvrdi(b, prije, e) {
  const r = b.getBoundingClientRect(), dodir = e?.detail && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
  const x = dodir ? e.clientX - r.left : r.width / 2, y = dodir ? e.clientY - r.top : r.height / 2, R = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) + 2
  const da = b.classList.contains('da'), novi = b.innerHTML, l = document.createElement('span')
  l.className = 'lice' + (prije.da ? ' da' : '')
  l.setAttribute('aria-hidden', 'true')
  l.innerHTML = `<i class="${da ? 'da' : ''}" style="left:${x - R}px;top:${y - R}px;width:${2 * R}px;height:${2 * R}px"></i><span>${prije.html}</span><span class="novi ${da ? 'da' : ''}">${novi}</span>`
  b.append(l)
  const [krug, stari, nov] = l.children
  krug.animate([{transform: 'scale(0)'}, {transform: 'none'}], {duration: 420, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'both'})
  stari.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'translateY(-14px)'}], {duration: 130, easing: VAN, fill: 'both'})
  nov.animate([{opacity: 0}, {opacity: 1}], {duration: 120, delay: 130, fill: 'both'})
  nov.animate([{transform: 'translateY(18px)'}, {transform: 'none'}], {duration: 560, delay: 130, easing: MEKO, fill: 'both'})
  b.animate([{transform: 'scale(.955)'}, {transform: 'none'}], {duration: 620, easing: ZIVO})
  l.animate([{opacity: 1}, {opacity: 0}], {duration: 240, delay: 820, easing: 'ease-in-out', fill: 'forwards'}).finished.then(() => l.remove(), () => l.remove())
}

/* mjesto odleti u putovanje: vodoravno jednoliko, okomito kao bačena lopta */
export async function odleti(od, cilj, ikona) {
  const [x0, y0] = sredina(od), [x1, y1] = sredina(cilj.getBoundingClientRect()), vrh = Math.max(34, Math.min(y0, y1) - 70)
  const e = gore(Object.assign(document.createElement('div'), {className: 'leti', innerHTML: `<div>${ikona}</div>`}))
  const o = {duration: 560, fill: 'both'}, gorePut = Math.sqrt(y0 - vrh), doljePut = Math.sqrt(y1 - vrh), kad = gorePut / (gorePut + doljePut || 1)
  e.animate([{transform: `translateX(${x0}px)`}, {transform: `translateX(${x1}px)`}], o)
  const let_ = e.firstChild.animate([
    {transform: `translateY(${y0}px) scale(.3)`, easing: 'cubic-bezier(.2,.6,.4,1)'},
    {transform: `translateY(${vrh}px) scale(1.12)`, offset: Math.max(.2, Math.min(.8, kad)), easing: 'cubic-bezier(.6,0,.8,.4)'},
    {transform: `translateY(${y1}px) scale(.55)`}], o)
  await let_.finished.catch(() => {})
  e.remove()
  kuc()
  odskoci(cilj)
}
export const odskoci = el => el?.animate([{transform: 'scale(.8)'}, {transform: 'none'}], {duration: 640, easing: ZIVO})

/* klizač odabrane kartice */
export function klizac(el, od, na) {
  if (!el || od === na || od < 0) return
  el.animate([{transform: `translateX(${od * 100}%)`}, {transform: `translateX(${na * 100}%)`}], {duration: 520, easing: MEKO, pseudoElement: '::before'})
}

/* jedno za drugim */
export const redom = (l, korak = 32, naj = 12) => [...l].slice(0, naj).forEach((e, i) => {
  e.animate([{opacity: 0}, {opacity: 1}], {duration: 200, delay: i * korak, fill: 'backwards'})
  e.animate([{transform: 'translateY(16px)'}, {transform: 'none'}], {duration: 520, delay: i * korak, easing: MEKO, fill: 'backwards'})
})

/* kad se sadržaj promijeni, ono što ostaje otklizi na novo mjesto, a novo se pojavi */
export function polozaji(okvir) {
  const m = new Map()
  for (const e of okvir.querySelectorAll('[data-f]')) {
    let k = e.dataset.f
    while (m.has(k)) k += '+'   // isti grad dvaput u putovanju
    m.set(k, {e, y: e.getBoundingClientRect().top})
  }
  return m
}
export function preslozi(okvir, prije) {
  const sada = polozaji(okvir), red = [...prije.keys()].filter(k => sada.has(k)), novi = [...sada.keys()].filter(k => prije.has(k))
  const o = {duration: 560, easing: MEKO}
  for (const [k, {e, y}] of sada) {
    if (!prije.has(k)) { redom([e]); continue }
    const d = Math.max(-160, Math.min(160, prije.get(k).y - y)), prelazi = red.indexOf(k) - novi.indexOf(k)
    if (Math.abs(d) < 1) continue
    // tko mijenja red prolazi preko ostalih: onaj prema gore je iznad i neproziran, ostali se stišaju da se natpisi ne miješaju
    if (prelazi && e.matches('.dionica')) { e.animate([{opacity: 0}, {opacity: 0, offset: .4}, {opacity: 1}], 460); continue }
    if (prelazi < 0) e.animate([{opacity: 0}, {opacity: 0, offset: .35}, {opacity: 1}], 560)
    if (prelazi > 0) { e.classList.add('podignut'); setTimeout(() => e.classList.remove('podignut'), 560) }
    e.animate([{transform: `translateY(${d}px)`}, {transform: 'none'}], o)
  }
}

/* prozor izraste iz gumba koji ga je otvorio i vrati se u njega */
const izvor = (d, gumb) => { const r = d.getBoundingClientRect(), [x, y] = sredina(gumb.getBoundingClientRect()); d.style.transformOrigin = `${x - r.left}px ${y - r.top}px` }
export function rasiri(d, gumb) {
  izvor(d, gumb)
  d.animate([{opacity: 0}, {opacity: 1}], {duration: 140})
  d.animate([{transform: 'scale(.55)'}, {transform: 'none'}], {duration: 520, easing: MEKO})
}
export async function skupi(d, gumb) {
  if (!d.open || d.skuplja) return
  d.skuplja = true
  if (gumb) izvor(d, gumb)
  const a = d.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'scale(.7)'}], {duration: 170, easing: VAN, fill: 'forwards'})
  await a.finished.catch(() => {})
  d.close(); a.cancel()
  d.skuplja = false
}

/* slika odleti natrag u gumb iz kojeg je nastala */
export async function vratiSliku(slika, gumb) {
  const i = slika.getBoundingClientRect(), g = gumb.getBoundingClientRect(), [x0, y0] = sredina(i), [x1, y1] = sredina(g)
  if (!i.width) return
  const e = gore(Object.assign(document.createElement('div'), {className: 'let-slike'})), k = slika.cloneNode()
  e.style.cssText = `left:${i.left}px;top:${i.top}px;width:${i.width}px;height:${i.height}px`
  e.append(k)
  const o = {duration: 460, fill: 'both'}, dy = Math.max(-innerHeight, Math.min(innerHeight - 20, y1) - y0)
  e.animate([{transform: 'none'}, {transform: `translate(${x1 - x0}px,${dy}px)`}], {...o, easing: 'cubic-bezier(.6,-.12,.7,.6)'})
  k.animate([{opacity: 1}, {opacity: 1, offset: .75}, {opacity: 0}], o)
  await k.animate([{transform: 'none'}, {transform: 'scale(.09)'}], {...o, easing: 'cubic-bezier(.5,0,.6,1)'}).finished.catch(() => {})
  e.remove()
  if (gumb.isConnected) odskoci(gumb)
}

/* nova tema se razlije od gumba preko cijelog ekrana, bez ponovnog učitavanja */
export async function razlij(gumb, promijeni) {
  const korijen = document.documentElement, [x, y] = sredina(gumb.getBoundingClientRect())
  const mijenjaj = () => { korijen.classList.add('mirne-boje'); promijeni(); setTimeout(() => korijen.classList.remove('mirne-boje'), 60) }
  if (!document.startViewTransition) return mijenjaj()
  const p = document.startViewTransition(mijenjaj)
  await p.ready.then(() => korijen.animate({clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20}px at ${x}px ${y}px)`]}, {duration: 620, easing: 'cubic-bezier(.45,.05,.25,1)', pseudoElement: '::view-transition-new(root)'})).catch(() => {})
}

/* val na karti na mjestu koje je upravo označeno; Marker ga drži na mjestu dok se karta miče */
export function val(Marker, karta, tocka, velik) {
  const e = document.createElement('div')
  e.className = 'val' + (velik ? ' velik' : '')
  e.innerHTML = '<i></i><i></i><b></b>'
  const m = new Marker({element: e}).setLngLat(tocka).addTo(karta)
  setTimeout(() => m.remove(), 1700)
}
