import * as maplibregl from './vendor/maplibre-gl.mjs'
import * as racun from './racun.js?v=2'

const $ = s => document.querySelector(s)
const B = window.TEMA   // boje iz teme.js
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
const broj = n => n.toLocaleString('hr-HR')
const imena = new Intl.DisplayNames('hr', {type: 'region'})
const drzava = k => { try { return imena.of(k) } catch { return k } }
const bezKvacica = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/ß/g, 'ss')
const ikona = {
  kvaka: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  srce: '<svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z"/></svg>',
  natrag: '<svg viewBox="0 0 24 24"><path d="m14.5 5-7 7 7 7"/></svg>',
  sunce: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>',
  mjesec: '<svg viewBox="0 0 24 24"><path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/></svg>',
  zvijezda: '<svg viewBox="0 0 24 24"><path d="m12 4 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/></svg>'
}

/* ---------- tvoje oznake ---------- */
// ključ: "cSI" država, "g123" grad, "v123" vrh; stanje: "bio" ili "zelim"
let oznake = {}, obrisane = {}   // obrisane: ključ i vrijeme, da se brisanje prenese na druge uređaje
try { oznake = JSON.parse(localStorage.mytrips || '{}'); obrisane = JSON.parse(localStorage['mytrips.obrisane'] || '{}') } catch {}
function zapisi() {
  try { localStorage.mytrips = JSON.stringify(oznake); localStorage['mytrips.obrisane'] = JSON.stringify(obrisane) } catch { javi('Spremanje nije uspjelo. Preglednik nema mjesta ili ne dopušta spremanje.') }
  osvjeziOznake()
}
function spremi(id) {
  if (oznake[id]) { oznake[id].izmjena = Date.now(); delete obrisane[id] } else obrisane[id] = Date.now()
  zapisi()
  racun.promjena()
}
function oznaci(m, stanje) {
  const bilo = oznake[m.id]
  if (bilo?.stanje === stanje) {
    if ((bilo.ocjena || bilo.biljeska || bilo.datum) && !confirm(`Maknuti ${m.ime}? Obrisat će se i ocjena i doživljaj.`)) return
    delete oznake[m.id]
  } else {
    oznake[m.id] = {...bilo, ...m, stanje, kad: Date.now()}
    const c = 'c' + m.k
    // posjećen grad ili vrh znači i posjećenu državu
    if (stanje === 'bio' && m.id !== c && oznake[c]?.stanje !== 'bio') {
      oznake[c] = {id: c, ime: drzava(m.k), k: m.k, stanje, kad: Date.now(), izmjena: Date.now()}
      delete obrisane[c]
      javi(`${drzava(m.k)} je dodana u posjećene države`)
    }
  }
  spremi(m.id)
}
const je = (id, s = 'bio') => oznake[id]?.stanje === s
const sve = (vrsta, s = 'bio') => Object.values(oznake).filter(o => o.id[0] === vrsta && o.stanje === s)

let tPoruka
function javi(t) {
  $('#poruka').textContent = t
  $('#poruka').classList.add('vidi')
  clearTimeout(tPoruka)
  tPoruka = setTimeout(() => $('#poruka').classList.remove('vidi'), 3200)
}

/* ---------- podaci ---------- */
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u + ' ' + r.status); return r.json() })
const mjesto = (vrsta, k, [id, ime, x, y, n, gl]) => ({id: vrsta + id, ime, k, x, y, n, gl})
const spremnik = {}
function podaci(k) {
  return spremnik[k] ??= json(`data/d/${k}.json`).then(d => ({
    g: d.g.map(r => mjesto('g', k, r)), v: d.v.map(r => mjesto('v', k, r)), z: d.z, o: d.o
  })).catch(e => { delete spremnik[k]; throw e })
}
const svijet = await json('data/svijet.json')
const okviri = Object.fromEntries(svijet.features.map(f => [f.properties.k, f.properties.b]))

/* ---------- karta ---------- */
const OFM = 'https://tiles.openfreemap.org'
const prazno = {type: 'FeatureCollection', features: []}
const hrIme = ['coalesce', ['get', 'name:hr'], ['get', 'name:latin'], ['get', 'name']]
const pismo = ['Noto Sans Regular']
const zeljeznica = ['all', ['==', ['get', 'class'], 'rail'], ['!', ['has', 'service']]]

const karta = new maplibregl.Map({
  container: 'karta', center: [15, 30], zoom: 1.4, minZoom: .4, maxZoom: 16, attributionControl: false,
  dragRotate: false, pitchWithRotate: false, maxPitch: 0,
  style: {
    version: 8, projection: {type: 'globe'}, glyphs: OFM + '/fonts/{fontstack}/{range}.pbf',
    sources: {
      osm: {type: 'vector', url: OFM + '/planet'},
      visina: {type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 11, tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Tilezen Joerd</a>'},
      svijet: {type: 'geojson', data: svijet, promoteId: 'k', tolerance: .2, attribution: 'Natural Earth · <a href="https://www.geonames.org">GeoNames</a>'},
      odabrana: {type: 'geojson', data: prazno},
      pruge: {type: 'geojson', data: prazno},
      mjesta: {type: 'geojson', data: prazno},
      oznake: {type: 'geojson', data: prazno}
    },
    layers: [
      {id: 'more', type: 'background', paint: {'background-color': B.more}},
      {id: 'kopno', type: 'fill', source: 'svijet', paint: {'fill-color': B.kopno, 'fill-antialias': false}},
      {id: 'reljef', type: 'hillshade', source: 'visina', paint: {'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 0, .35, 6, .5, 11, .4], 'hillshade-shadow-color': B.reljef[0], 'hillshade-highlight-color': B.reljef[1], 'hillshade-accent-color': B.reljef[2]}},
      {id: 'voda', type: 'fill', source: 'osm', 'source-layer': 'water', minzoom: 5, paint: {'fill-color': B.more}},
      {id: 'rijeke', type: 'line', source: 'osm', 'source-layer': 'waterway', minzoom: 7, paint: {'line-color': B.rijeka, 'line-width': 1.2}},
      {id: 'zelje', type: 'fill', source: 'svijet', paint: {'fill-color': B.posjeceno, 'fill-opacity': ['case', ['==', ['feature-state', 's'], 'zelim'], .3, 0]}},
      {id: 'posjeceno', type: 'fill', source: 'svijet', paint: {'fill-color': B.posjeceno, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3, ['case', ['==', ['feature-state', 's'], 'bio'], B.pokrivenost[0], 0], 5.5, ['case', ['==', ['feature-state', 's'], 'bio'], B.pokrivenost[1], 0], 8, ['case', ['==', ['feature-state', 's'], 'bio'], .1, 0]]}},
      {id: 'prijelaz', type: 'fill', source: 'svijet', paint: {'fill-color': B.linije, 'fill-opacity': ['case', ['boolean', ['feature-state', 'iznad'], false], .16, 0]}},
      {id: 'ceste', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 8, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor']]], paint: {'line-color': B.cesta, 'line-opacity': .7, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 8, ['match', ['get', 'class'], ['motorway', 'trunk'], .8, .2], 15, ['match', ['get', 'class'], ['motorway', 'trunk'], 6, ['primary', 'secondary'], 4, 2]]}},
      {id: 'granice', type: 'line', source: 'svijet', maxzoom: 6, paint: {'line-color': B.granica, 'line-opacity': .55, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, .4, 5, 1]}},
      {id: 'granice-osm', type: 'line', source: 'osm', 'source-layer': 'boundary', minzoom: 6, filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: {'line-color': B.granica, 'line-opacity': .7, 'line-width': 1.2}},
      {id: 'rub-sjaj', type: 'line', source: 'odabrana', paint: {'line-color': B.linije, 'line-width': 14, 'line-blur': 14, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, .5, 10, 0]}},
      {id: 'rub', type: 'line', source: 'odabrana', layout: {'line-join': 'round'}, paint: {'line-color': B.linije, 'line-width': 1.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, .95, 10, 0]}},
      // pruge: izdaleka Natural Earth, izbliza OpenStreetMap
      {id: 'pruge', type: 'line', source: 'pruge', maxzoom: 8, paint: {'line-color': B.linije, 'line-opacity': .85, 'line-width': 1.5}},
      {id: 'pruge-prag', type: 'line', source: 'pruge', maxzoom: 8, paint: {'line-color': B.linije, 'line-opacity': .8, 'line-width': 5, 'line-dasharray': [.25, 1.4]}},
      {id: 'pruge-osm', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 8, filter: zeljeznica, paint: {'line-color': B.linije, 'line-opacity': .85, 'line-width': 1.6}},
      {id: 'pruge-osm-prag', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 8, filter: zeljeznica, paint: {'line-color': B.linije, 'line-opacity': .8, 'line-width': 6, 'line-dasharray': [.25, 1.4]}},
      {id: 'svjetla', type: 'circle', source: 'oznake', maxzoom: 9, paint: {'circle-color': ['match', ['get', 's'], 'bio', B.oznaka, B.linije], 'circle-blur': 1, 'circle-opacity': .5, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 7, 6, 16]}},
      {id: 'tocke', type: 'circle', source: 'oznake', maxzoom: 5, paint: {'circle-color': ['match', ['get', 's'], 'bio', B.oznaka, B.linije], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.8, 5, 3.5]}},
      {id: 'sela', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 10.5, filter: ['in', ['get', 'class'], ['literal', ['village', 'suburb', 'hamlet']]], layout: {'text-field': hrIme, 'text-font': pismo, 'text-size': 11, 'text-padding': 8}, paint: {'text-color': B.selo, 'text-halo-color': B.obrub, 'text-halo-width': 1.2}},
      {id: 'drzave', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 1.6, maxzoom: 6, filter: ['==', ['get', 'class'], 'country'], layout: {'text-field': hrIme, 'text-font': pismo, 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 5, 14], 'text-max-width': 7, 'text-letter-spacing': .06, 'text-padding': 6, 'symbol-sort-key': ['get', 'rank']}, paint: {'text-color': B.slova, 'text-halo-color': B.obrub, 'text-halo-width': 1.4}},
      {id: 'mjesta', type: 'symbol', source: 'mjesta', layout: {
        'icon-image': ['concat', ['get', 't'], '-', ['get', 's']], 'icon-padding': 1,
        'text-field': ['step', ['zoom'], ['get', 'ime'], 9, ['case', ['==', ['get', 't'], 'v'], ['concat', ['get', 'ime'], '\n', ['get', 'n'], ' m'], ['get', 'ime']]],
        'text-font': pismo, 'text-size': ['case', ['==', ['get', 'gl'], 1], 15, 12.5], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .75, 'text-justify': 'auto', 'text-max-width': 8, 'text-padding': 3,
        'symbol-sort-key': ['get', 'red']}, paint: {'text-color': ['match', ['get', 's'], 'bio', B.slovaBio, B.slova], 'text-halo-color': B.obrub, 'text-halo-width': 1.5}}
    ]
  }
})
karta.touchZoomRotate.disableRotation()
karta.keyboard.disableRotation()
karta.addControl(new maplibregl.AttributionControl({compact: true}), 'top-left')

// ikone se crtaju ovdje da ne treba slika
function ikonice() {
  const crtaj = (ime, f) => {
    const c = Object.assign(document.createElement('canvas'), {width: 48, height: 48}).getContext('2d')
    c.translate(24, 24); c.lineWidth = 4; c.lineJoin = 'round'; f(c)
    karta.addImage(ime, c.getImageData(0, 0, 48, 48), {pixelRatio: 3})
  }
  const boje = {ne: [B.tocka, B.linije], bio: [B.oznaka, B.naOznaci], zelim: [B.posjeceno, B.slova]}
  for (const [s, [ispuna, rub]] of Object.entries(boje)) {
    const boji = c => { c.fillStyle = ispuna; c.strokeStyle = rub; c.fill(); c.stroke() }
    crtaj('g-' + s, c => { c.beginPath(); c.arc(0, 0, s === 'ne' ? 9 : 12, 0, 7); boji(c) })
    crtaj('v-' + s, c => { c.beginPath(); c.moveTo(0, -15); c.lineTo(16, 12); c.lineTo(-16, 12); c.closePath(); boji(c) })
  }
}

const racunalo = matchMedia('(min-width:900px)')
const polozen = matchMedia('(max-height:500px) and (max-width:899px)')
function odmak() {
  const r = $('#list').getBoundingClientRect(), mala = $('#list').classList.contains('mala')
  if (racunalo.matches || polozen.matches) return {left: r.right + 24, right: 40, top: 80, bottom: 40}
  return {left: 24, right: 24, top: 70, bottom: (mala ? 112 : $('#list').offsetHeight + 8) + 20}
}
// kamera je 1,5 visine ekrana ispred površine, pa se globus vidi manji od svog polumjera
const NAGIB = 30
const sirokiGlobus = () => {
  const o = odmak(), r = Math.min(innerWidth - o.left - o.right, innerHeight - o.top - o.bottom) / 2, D = 1.5 * innerHeight
  const q = r / Math.hypot(r, D)
  return Math.max(.4, Math.log2(q * D / (1 - q) * Math.cos(NAGIB * Math.PI / 180) * 2 * Math.PI / 512))
}

// fitBounds zbraja stari i novi odmak, pa se kadar države računa ovdje (Mercator)
function kadar([z, j, i, s]) {
  const o = odmak(), y = f => Math.log(Math.tan(Math.PI / 4 + Math.max(-84, Math.min(84, f)) * Math.PI / 360))
  const sir = (i - z) / 360, vis = (y(s) - y(j)) / (2 * Math.PI)
  const zoom = Math.log2(Math.min((innerWidth - o.left - o.right) / sir, (innerHeight - o.top - o.bottom) / vis) / 512)
  const lat = (Math.atan(Math.exp((y(s) + y(j)) / 2)) * 2 - Math.PI / 2) * 180 / Math.PI
  return {center: [(z + i) / 2, lat], zoom: Math.min(zoom, 9)}
}

// sjaj prati veličinu i položaj globusa
function sjaj() {
  const z = karta.getZoom(), c = karta.getCenter(), p = karta.project(c)
  const R = 512 * 2 ** z / (2 * Math.PI) / Math.cos(c.lat * Math.PI / 180), D = 1.5 * innerHeight
  const r = D * Math.tan(Math.asin(R / (D + R)))
  $('.sjaj').style.transform = `translate(${p.x}px,${p.y}px) scale(${r / 70})`
  $('.sjaj').style.opacity = Math.max(0, Math.min(1, 4.2 - z))
}
karta.on('move', sjaj)

let okret = 0
function vrti() {
  cancelAnimationFrame(okret)
  let prije = performance.now()
  const korak = t => {
    const c = karta.getCenter()
    if (!karta.isMoving()) karta.jumpTo({center: [c.lng - Math.min(t - prije, 50) * .003, c.lat]})
    prije = t
    okret = requestAnimationFrame(korak)
  }
  okret = requestAnimationFrame(korak)
}
const stani = () => { cancelAnimationFrame(okret); okret = 0 }
for (const e of ['pointerdown', 'wheel', 'keydown']) $('#karta').addEventListener(e, stani, {passive: true, capture: true})

/* ---------- slojevi i oznake na karti ---------- */
const slojevi = {g: true, v: true, z: true}
const tocka = (m, dodatno) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [m.x, m.y]}, properties: {id: m.id, ime: m.ime, n: m.n, gl: m.gl || 0, t: m.id[0], s: oznake[m.id]?.stanje || 'ne', ...dodatno}})
let gdje = {}          // {k, id, d}: otvorena država, mjesto i podaci države

function osvjeziOznake() {
  if (!karta.getSource('oznake')) return
  for (const f of svijet.features) karta.setFeatureState({source: 'svijet', id: f.properties.k}, {s: oznake['c' + f.properties.k]?.stanje || ''})
  karta.getSource('oznake').setData({type: 'FeatureCollection', features: Object.values(oznake).filter(o => o.x != null).map(o => tocka(o))})
  crtajMjesta()
}
function crtajMjesta() {
  // manji broj ima prednost: otvoreno mjesto, pa oznake, pa naizmjence veliki gradovi i poznati vrhovi
  const prednost = (m, i) => m.id === gdje.id ? -2 : oznake[m.id] ? -1 : m.gl ? 0 : i * (m.id[0] === 'v' ? 3 : 1) + 1
  const popis = gdje.d ? [...(slojevi.g ? gdje.d.g : []).map((m, i) => tocka(m, {red: prednost(m, i)})), ...(slojevi.v ? gdje.d.v : []).map((m, i) => tocka(m, {red: prednost(m, i)}))] : []
  const ima = new Set(popis.map(f => f.properties.id))
  // oznake iz drugih država i mjesta koja nisu u popisu ipak se vide
  for (const o of Object.values(oznake)) if (o.x != null && !ima.has(o.id)) popis.push(tocka(o, {red: -1}))
  karta.getSource('mjesta').setData({type: 'FeatureCollection', features: popis})
  karta.setLayerZoomRange('mjesta', gdje.d ? 0 : 5, 24)
}
function crtajDrzavu() {
  karta.getSource('odabrana').setData(gdje.d?.o || prazno)
  karta.getSource('pruge').setData(gdje.d ? {type: 'MultiLineString', coordinates: gdje.d.z} : prazno)
  crtajPruge()
  crtajMjesta()
}
function crtajPruge() {
  for (const l of ['pruge', 'pruge-prag', 'pruge-osm', 'pruge-osm-prag']) karta.setLayoutProperty(l, 'visibility', slojevi.z && gdje.k ? 'visible' : 'none')
}

/* ---------- kartica ---------- */
const kvacica = m => `<button class="kv" data-a="kv" data-id="${m.id}" aria-pressed="${je(m.id)}" aria-label="Posjećeno: ${esc(m.ime)}"><i>${ikona.kvaka}</i></button>`
const opis = m => m.id[0] === 'v' ? `${broj(m.n)} m` : m.id[0] === 'c' ? 'Država' : m.n ? `${broj(m.n)} stanovnika` : 'Naselje'
const veza = m => m.id[0] === 'c' ? `#${m.k}` : `#${m.k}/${m.id}`
const red = (m, uzDrzavu, bezKv) => `<li><a href="${veza(m)}"><b>${esc(m.ime)}</b><small>${opis(m)}${uzDrzavu && m.id[0] !== 'c' ? ' · ' + esc(drzava(m.k)) : ''}</small></a>${bezKv ? '' : kvacica(m)}</li>`
const radnje = id => `<div class="radnje">
  <button class="cta ${je(id) ? 'da' : ''}" data-a="bio" aria-pressed="${je(id)}">${je(id) ? ikona.kvaka + 'Posjećeno' : 'Označi posjećeno'}</button>
  <button class="drugi" data-a="zelim" aria-pressed="${je(id, 'zelim')}">${ikona.srce}Želim ići</button></div>`
const vrh = (kamo, tekst) => `<div class="vrh"><button data-a="natrag" data-kamo="${kamo}" aria-label="Natrag">${ikona.natrag}</button><p class="eyebrow">${tekst}</p></div>`

let kartica = 'g', koliko = 30

function pocetna() {
  const c = sve('c').length, g = sve('g').length, v = sve('v'), zadnje = Object.values(oznake).sort((a, b) => b.kad - a.kad)
  const najvisi = v.sort((a, b) => b.n - a.n)[0]
  return `<p class="eyebrow">Tvoja karta putovanja</p>
  <h1>Cijeli svijet, <em>tvoji tragovi</em></h1>
  <p class="pod">Dodirni državu i označi gdje te put već odveo.</p>
  <div class="tri"><div><span class="oznaka">Države</span><b>${c}</b></div><div><span class="oznaka">Mjesta</span><b>${g}</b></div><div><span class="oznaka">Vrhovi</span><b>${v.length}</b></div></div>
  <button class="cta" data-a="trazi">${zadnje.length ? 'Dodaj mjesto' : 'Dodaj prvo mjesto'}</button>
  ${najvisi ? `<p class="pod" style="margin-top:16px">Najviši vrh: <a href="${veza(najvisi)}" style="color:var(--text)">${esc(najvisi.ime)}, ${broj(najvisi.n)} m</a></p>` : ''}
  ${zadnje.length ? `<h2>Zadnje dodano</h2><ul class="popis">${zadnje.slice(0, 30).map(o => red(o, true)).join('')}</ul>` : ''}`
}
function oDrzavi() {
  const {k, d} = gdje, id = 'c' + k, tu = Object.values(oznake).filter(o => o.k === k && o.id !== id && o.stanje === 'bio').length
  const lista = d[kartica]
  return vrh('', tu ? `${tu} ${tu % 10 === 1 && tu % 100 !== 11 ? 'mjesto posjećeno' : tu % 10 > 1 && tu % 10 < 5 && (tu % 100 < 12 || tu % 100 > 14) ? 'mjesta posjećena' : 'mjesta posjećeno'}` : 'Država') + `
  <h1>${esc(drzava(k))}</h1>
  ${radnje(id)}
  <div class="tri" role="group" aria-label="Što se vidi na karti">
    <button data-a="sloj" data-s="g" aria-pressed="${slojevi.g}"><span class="oznaka">Mjesta</span><b>${broj(d.g.length)}</b></button>
    <button data-a="sloj" data-s="v" aria-pressed="${slojevi.v}"><span class="oznaka">Vrhovi</span><b>${broj(d.v.length)}</b></button>
    <button data-a="sloj" data-s="z" aria-pressed="${slojevi.z}"><span class="oznaka">Pruge</span><b>${d.z.length ? broj(Math.round(kilometri(d.z) / 10) * 10) + '<small style="font-size:.6em"> km</small>' : 'nema'}</b></button>
  </div>
  <div class="izbor ${kartica}"><button data-a="kartica" data-s="g" aria-pressed="${kartica === 'g'}">Mjesta</button><button data-a="kartica" data-s="v" aria-pressed="${kartica === 'v'}">Vrhovi</button></div>
  ${lista.length ? `<ul class="popis">${lista.slice(0, koliko).map(m => red(m)).join('')}</ul>` : `<p class="pod" style="padding:16px 0">Za ovu državu nemam ${kartica === 'g' ? 'mjesta' : 'vrhova'} na popisu.</p>`}
  ${lista.length > koliko ? '<button class="vise" data-a="vise">Prikaži još</button>' : ''}`
}
function oMjestu() {
  const m = gdje.m, o = oznake[m.id]
  return vrh(m.k, `${m.id[0] === 'v' ? 'Vrh' : m.gl ? 'Glavni grad' : m.n >= 10000 ? 'Grad' : 'Mjesto'} · ${esc(drzava(m.k))}`) + `
  <h1>${esc(m.ime)}</h1><p class="pod">${opis(m)}</p>
  ${radnje(m.id)}
  ${je(m.id) ? `<div style="margin-top:22px"><p class="oznaka" id="ocj">Tvoja ocjena</p>
    <div class="zvjezdice" role="group" aria-labelledby="ocj">${[1, 2, 3, 4, 5].map(i => `<button data-a="ocjena" data-s="${i}" class="${i <= (o.ocjena || 0) ? 'puna' : ''}" aria-label="Ocjena ${i} od 5" aria-pressed="${i === o.ocjena}">${ikona.zvijezda}</button>`).join('')}</div>
    <label class="polje"><span class="oznaka">Kada</span><input type="date" data-p="datum" value="${esc(o.datum || '')}" max="${new Date().toLocaleDateString('sv')}"></label>
    <label class="polje"><span class="oznaka">Doživljaj</span><textarea data-p="biljeska" maxlength="4000" placeholder="Što ti je ostalo u sjećanju?">${esc(o.biljeska || '')}</textarea></label></div>` : ''}`
}
const kilometri = linije => linije.reduce((s, l) => s + l.slice(1).reduce((t, [x, y], i) => {
  const [a, b] = l[i], r = Math.PI / 180
  return t + 6371 * Math.hypot((x - a) * r * Math.cos((y + b) / 2 * r), (y - b) * r)
}, 0), 0)

function crtajKarticu(mirno) {
  const s = $('#sadrzaj')
  s.classList.toggle('mirno', !!mirno)
  s.innerHTML = gdje.m ? oMjestu() : gdje.k ? oDrzavi() : pocetna()
  if (!mirno) s.scrollTop = 0
}

/* ---------- kretanje: adresa #SI/g3196359 određuje što je otvoreno ---------- */
let prvi = true
async function otvori() {
  const [k, id] = location.hash.slice(1).split('/')
  const staro = gdje
  if ($('#trazilica').open) $('#trazilica').close()
  if (!k || !okviri[k]) {
    gdje = {}
    crtajKarticu()
    $('#list').classList.remove('mala')
    if (staro.k) crtajDrzavu()
    const cilj = {zoom: sirokiGlobus(), padding: odmak(), center: [prvi ? 15 : karta.getCenter().lng, NAGIB]}
    if (prvi) karta.jumpTo(cilj); else karta.flyTo({...cilj, duration: 1800})
    vrti()
  } else {
    stani()
    let d
    try { d = await podaci(k) } catch { javi('Podaci se nisu učitali. Provjeri internet i pokušaj ponovno.'); if (!staro.k) location.hash = ''; return }
    if (location.hash.slice(1) !== [k, id].filter(Boolean).join('/')) return   // u međuvremenu je otvoreno nešto drugo
    const m = id && (d.g.find(x => x.id === id) || d.v.find(x => x.id === id) || oznake[id])
    gdje = {k, d, id, m}
    if (staro.k !== k) { koliko = 30; kartica = 'g' }
    crtajKarticu()
    $('#list').classList.remove('mala')
    if (staro.k !== k) crtajDrzavu(); else crtajMjesta()
    if (m) karta.flyTo({center: [m.x, m.y], zoom: Math.max(karta.getZoom(), m.id[0] === 'v' ? 10.5 : 9.5), padding: odmak(), duration: 1600})
    else {
      const cilj = {...kadar(okviri[k]), padding: odmak()}
      if (prvi) karta.jumpTo(cilj); else karta.flyTo({...cilj, duration: 1800})
    }
  }
  prvi = false
}
addEventListener('hashchange', otvori)

/* ---------- dodiri na kartu ---------- */
const kod = p => karta.queryRenderedFeatures(p, {layers: ['kopno']})[0]?.properties.k
const mjestoKod = p => karta.queryRenderedFeatures([[p.x - 14, p.y - 14], [p.x + 14, p.y + 14]], {layers: ['mjesta']})
  .sort((a, b) => udaljeno(a, p) - udaljeno(b, p))[0]
const udaljeno = (f, p) => { const q = karta.project(f.geometry.coordinates); return Math.hypot(q.x - p.x, q.y - p.y) }
karta.on('click', e => {
  const f = mjestoKod(e.point)
  if (f) {
    const id = f.properties.id, k = oznake[id]?.k || gdje.k
    location.hash = `${k}/${id}`
    return
  }
  const k = kod(e.point)
  if (k && k !== gdje.k) location.hash = k
  else if (gdje.k && !racunalo.matches) $('#list').classList.add('mala')
})
let iznad
if (matchMedia('(hover:hover)').matches) karta.on('mousemove', e => {
  const k = kod(e.point), m = mjestoKod(e.point)
  karta.getCanvas().style.cursor = m || (k && k !== gdje.k) ? 'pointer' : ''
  const novi = m || k === gdje.k ? null : k
  if (novi === iznad) return
  if (iznad) karta.setFeatureState({source: 'svijet', id: iznad}, {iznad: false})
  if (iznad = novi) karta.setFeatureState({source: 'svijet', id: iznad}, {iznad: true})
})

/* ---------- gumbi ---------- */
const nadi = id => oznake[id] || gdje.d?.[id[0]]?.find(m => m.id === id)
const otvoreno = () => gdje.m || {id: 'c' + gdje.k, ime: drzava(gdje.k), k: gdje.k}
const radnja = {
  trazi: otvoriTrazilicu,
  natrag: b => { location.hash = b.dataset.kamo },
  bio: () => { oznaci(otvoreno(), 'bio'); crtajKarticu(true) },
  zelim: () => { oznaci(otvoreno(), 'zelim'); crtajKarticu(true) },
  kv: b => { oznaci(nadi(b.dataset.id), 'bio'); if (gdje.k) b.setAttribute('aria-pressed', je(b.dataset.id)); else crtajKarticu(true) },
  sloj: b => { slojevi[b.dataset.s] = !slojevi[b.dataset.s]; b.setAttribute('aria-pressed', slojevi[b.dataset.s]); crtajPruge(); crtajMjesta() },
  kartica: b => { kartica = b.dataset.s; koliko = 30; b.parentNode.className = 'izbor ' + kartica; crtajKarticu(true) },
  vise: () => { koliko += 60; crtajKarticu(true) },
  ocjena: b => { const o = oznake[gdje.m.id], n = +b.dataset.s; o.ocjena = o.ocjena === n ? 0 : n; spremi(o.id); crtajKarticu(true) },
  tema: () => {
    // boje karte se zadaju pri izradi, pa se stranica ponovno učita na istom mjestu
    try { localStorage.izgled = B.svijetla ? 'sumrak' : 'fjord' } catch { return javi('Preglednik ne dopušta spremanje teme.') }
    if (location.search) location.replace(location.pathname + location.hash); else location.reload()
  },
  visina: (b, e) => e.detail || $('#list').classList.toggle('mala')
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) radnja[b.dataset.a](b, e) })
$('#sadrzaj').addEventListener('input', e => {
  const p = e.target.dataset.p
  if (p && oznake[gdje.m?.id]) { oznake[gdje.m.id][p] = e.target.value; spremi(gdje.m.id) }
})
// povlačenje ručke gore ili dolje
let y0 = null
$('.rucka').addEventListener('pointerdown', e => { y0 = e.clientY; e.target.setPointerCapture(e.pointerId) })
$('.rucka').addEventListener('pointerup', e => {
  const d = e.clientY - y0
  $('#list').classList.toggle('mala', Math.abs(d) > 12 ? d > 0 : undefined)
})

/* ---------- tražilica ---------- */
let kazalo
async function otvoriTrazilicu() {
  $('#trazilica').showModal()
  $('#upit').value = ''
  $('#nadeno').innerHTML = ''
  $('#upit').focus()
  try {
    kazalo ??= [
      ...Object.keys(okviri).map(k => ({m: {id: 'c' + k, ime: drzava(k), k}, t: bezKvacica(drzava(k)), u: ''})),
      ...(await json('data/trazi.json')).map(([t, id, ime, k, x, y, n, drugo]) => ({m: {id: (t === 'p' ? 'v' : 'g') + id, ime, k, x, y, n}, t: bezKvacica(ime), u: bezKvacica(drugo)}))
    ]
    trazi()
  } catch { javi('Tražilica se nije učitala. Provjeri internet i pokušaj ponovno.') }
}
function trazi() {
  const q = bezKvacica($('#upit').value.trim())
  if (q.length < 2 || !kazalo) return $('#nadeno').innerHTML = ''
  const ocjena = r => r.t === q || r.u === q ? 0 : r.t.startsWith(q) || r.u.startsWith(q) ? 1 : (' ' + r.t).includes(' ' + q) ? 2 : 9
  const svi = new Map()
  for (const r of kazalo) { const o = ocjena(r); if (o < 9) svi.set(r.m.id, [o, r.m]) }
  // manja mjesta iz otvorene države nisu u svjetskom popisu
  for (const m of gdje.d ? [...gdje.d.g, ...gdje.d.v] : []) if (!svi.has(m.id)) { const o = ocjena({t: bezKvacica(m.ime), u: ''}); if (o < 9) svi.set(m.id, [o, m]) }
  const r = [...svi.values()].sort((a, b) => a[0] - b[0]).slice(0, 30)
  $('#nadeno').innerHTML = r.map(([, m]) => red(m, true, true)).join('') || '<li class="pod" style="padding:16px 0">Nema rezultata. Za manje mjesto prvo otvori državu.</li>'
}
$('#upit').addEventListener('input', trazi)
$('#trazilica form').addEventListener('submit', e => {
  if (e.submitter) return
  e.preventDefault()
  $('#nadeno a')?.click()
})
$('#trazilica').addEventListener('click', e => {
  if (e.target === e.currentTarget || e.target.closest('a')) $('#trazilica').close()
})

/* ---------- početak ---------- */
$('#tema').innerHTML = B.svijetla ? ikona.mjesec : ikona.sunce
$('#tema').ariaLabel = $('#tema').title = B.svijetla ? 'Tamna tema: Sumrak' : 'Svijetla tema: Fjord'
crtajKarticu()
karta.once('style.load', () => { ikonice(); osvjeziOznake(); crtajPruge(); otvori(); sjaj() })
karta.once('load', () => {
  $('#karta').classList.add('spremna')
  // navod izvora ostane otvoren nekoliko sekundi, a poslije je iza gumba (i)
  setTimeout(() => $('.maplibregl-ctrl-attrib').classList.remove('maplibregl-compact-show'), 5000)
})
setTimeout(() => $('#karta').classList.add('spremna'), 2500)
racun.pokreni({
  oznake: () => oznake, obrisane: () => obrisane, javi,
  postavi(o, b) {
    const isto = JSON.stringify(o) === JSON.stringify(oznake)
    oznake = o; obrisane = b
    zapisi()
    // dok pišeš doživljaj, kartica se ne crta ponovno
    if (!isto && !$('#sadrzaj').contains(document.activeElement?.closest('input,textarea'))) crtajKarticu(true)
  }
}).catch(e => console.error('prijava', e))
racunalo.addEventListener('change', () => { prvi = true; otvori() })
document.addEventListener('visibilitychange', () => { if (document.hidden) stani() })
window.karta = karta
