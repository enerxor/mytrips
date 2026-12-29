import * as maplibregl from './vendor/maplibre-gl.mjs'
import * as racun from './racun.js?v=3'
import {t, J} from './jezik.js?v=1'
import {podaciOMjestu, crtajOpis, kostur} from './opis.js?v=1'

const $ = s => document.querySelector(s)
const B = window.TEMA   // boje iz teme.js
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
const broj = n => n.toLocaleString(t('en-GB', 'hr-HR'))
const imena = new Intl.DisplayNames(J, {type: 'region'})
const engleski = new Intl.DisplayNames('en', {type: 'region'})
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
  try { localStorage.mytrips = JSON.stringify(oznake); localStorage['mytrips.obrisane'] = JSON.stringify(obrisane) } catch { javi(t('Could not save. The browser is out of space or blocks storage.', 'Spremanje nije uspjelo. Preglednik nema mjesta ili ne dopušta spremanje.')) }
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
    if ((bilo.ocjena || bilo.biljeska || bilo.datum) && !confirm(t(`Remove ${naziv(m)}? Your rating and notes will be deleted too.`, `Maknuti ${naziv(m)}? Obrisat će se i ocjena i doživljaj.`))) return
    delete oznake[m.id]
  } else {
    const {puna, en, ...cisto} = m
    oznake[m.id] = {...bilo, ...cisto, stanje, kad: Date.now()}
    const c = 'c' + m.k
    // posjećen grad ili vrh znači i posjećenu državu
    if (stanje === 'bio' && m.id !== c && oznake[c]?.stanje !== 'bio') {
      oznake[c] = {id: c, ime: drzava(m.k), k: m.k, stanje, kad: Date.now(), izmjena: Date.now()}
      delete obrisane[c]
      javi(t(`${drzava(m.k)} added to visited countries`, `${drzava(m.k)} je dodana u posjećene države`))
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
const mjesto = (vrsta, k, [id, ime, x, y, n, gl, hr]) => ({id: vrsta + id, ime, k, x, y, n, gl, ...hr && {hr}})
const naziv = m => m.id[0] === 'c' ? drzava(m.k) : J === 'hr' && m.hr || m.ime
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
const osmIme = ['coalesce', ['get', 'name:' + J], ['get', 'name:latin'], ['get', 'name']]
const pismo = ['Noto Sans Regular']
const zeljeznica = ['all', ['==', ['get', 'class'], 'rail'], ['!', ['has', 'service']]]

const SELA = ['in', ['get', 'class'], ['literal', ['village', 'suburb', 'hamlet']]]
const STANICE = ['all', ['==', ['get', 'class'], 'railway'], ['==', ['get', 'subclass'], 'station']]
const VRHOVI = ['all', ['in', ['get', 'class'], ['literal', ['peak', 'volcano']]], ['has', 'name']]

const karta = new maplibregl.Map({
  container: 'karta', center: [12, 50], zoom: 2.5, minZoom: .4, maxZoom: 16, attributionControl: false,
  dragRotate: false, pitchWithRotate: false, maxPitch: 0,
  style: {
    version: 8, projection: {type: 'globe'}, glyphs: OFM + '/fonts/{fontstack}/{range}.pbf',
    sources: {
      osm: {type: 'vector', url: OFM + '/planet'},
      visina: {type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 11, tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Tilezen Joerd</a>'},
      svijet: {type: 'geojson', data: svijet, promoteId: 'k', tolerance: .2, attribution: 'Natural Earth · <a href="https://www.geonames.org">GeoNames</a>'},
      odabrana: {type: 'geojson', data: prazno},
      pruge: {type: 'geojson', data: prazno},
      prugeBlizu: {type: 'geojson', data: prazno},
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
      {id: 'rub-sjaj', type: 'line', source: 'odabrana', paint: {'line-color': B.linije, 'line-width': 14, 'line-blur': 14, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 4.5, .12, 6.5, .5, 10, 0]}},
      {id: 'rub', type: 'line', source: 'odabrana', layout: {'line-join': 'round'}, paint: {'line-color': B.linije, 'line-width': 1.6, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 7, .95, 10, 0]}},
      // pruge: izdaleka Natural Earth, a od razine 10 OpenStreetMap, jer do nje njegove pločice imaju samo glavne pruge
      {id: 'pruge', type: 'line', source: 'pruge', maxzoom: 10, paint: {'line-color': B.linije, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, .55, 8, 1], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1, 8, 2]}},
      {id: 'pruge-prag', type: 'line', source: 'pruge', maxzoom: 10, paint: {'line-color': B.linije, 'line-opacity': ['interpolate', ['linear'], ['zoom'], 6, .4, 8, 1], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3.5, 8, 7], 'line-dasharray': [.25, 1.4]}},
      {id: 'pruge-osm-rub', type: 'line', source: 'prugeBlizu', minzoom: 10, paint: {'line-color': B.obrub, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 4, 15, 9]}},
      {id: 'pruge-osm', type: 'line', source: 'prugeBlizu', minzoom: 10, paint: {'line-color': B.linije, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2, 15, 4]}},
      {id: 'pruge-osm-prag', type: 'line', source: 'prugeBlizu', minzoom: 10, paint: {'line-color': B.linije, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 7, 15, 12], 'line-dasharray': [.25, 1.4]}},
      {id: 'svjetla', type: 'circle', source: 'oznake', maxzoom: 9, paint: {'circle-color': ['match', ['get', 's'], 'bio', B.oznaka, B.linije], 'circle-blur': 1, 'circle-opacity': .5, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 7, 6, 16]}},
      {id: 'tocke', type: 'circle', source: 'oznake', maxzoom: 5, paint: {'circle-color': ['match', ['get', 's'], 'bio', B.oznaka, B.linije], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 1.8, 5, 3.5]}},
      {id: 'stanice', type: 'symbol', source: 'osm', 'source-layer': 'poi', minzoom: 12.5, filter: STANICE, layout: {'text-field': ['concat', '▪ ', osmIme], 'text-font': pismo, 'text-size': 11, 'text-padding': 6}, paint: {'text-color': B.linije, 'text-halo-color': B.obrub, 'text-halo-width': 1.5}},
      // manja mjesta i vrhovi iz OpenStreetMapa, mogu se dodirnuti kao i ostala
      {id: 'sela', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 10, filter: SELA, layout: {'icon-image': 'g-ne', 'icon-size': .65, 'text-field': osmIme, 'text-font': pismo, 'text-size': 11.5, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .6, 'text-justify': 'auto', 'text-max-width': 8, 'text-padding': 5}, paint: {'text-color': B.selo, 'text-halo-color': B.obrub, 'text-halo-width': 1.3}},
      {id: 'vrhovi-osm', type: 'symbol', source: 'osm', 'source-layer': 'mountain_peak', minzoom: 9.5, filter: VRHOVI, layout: {'icon-image': 'v-ne', 'icon-size': .7, 'text-field': ['concat', osmIme, ['case', ['has', 'ele'], ['concat', '\n', ['get', 'ele'], ' m'], '']], 'text-font': pismo, 'text-size': 11.5, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .7, 'text-justify': 'auto', 'text-max-width': 8, 'text-padding': 4, 'symbol-sort-key': ['get', 'rank']}, paint: {'text-color': B.slovaVrh, 'text-halo-color': B.obrub, 'text-halo-width': 1.3}},
      {id: 'drzave', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 1.6, maxzoom: 6, filter: ['==', ['get', 'class'], 'country'], layout: {'text-field': osmIme, 'text-font': pismo, 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 5, 14], 'text-max-width': 7, 'text-letter-spacing': .06, 'text-padding': 6, 'symbol-sort-key': ['get', 'rank']}, paint: {'text-color': B.slova, 'text-halo-color': B.obrub, 'text-halo-width': 1.4}},
      {id: 'mjesta', type: 'symbol', source: 'mjesta', layout: {
        'icon-image': ['concat', ['get', 't'], '-', ['get', 's']], 'icon-padding': 1, 'icon-size': ['interpolate', ['linear'], ['zoom'], 5, .6, 9, 1], 'text-optional': true,
        'text-field': ['step', ['zoom'], ['get', 'ime'], 9, ['case', ['==', ['get', 't'], 'v'], ['concat', ['get', 'ime'], '\n', ['get', 'n'], ' m'], ['get', 'ime']]],
        'text-font': pismo, 'text-size': ['case', ['==', ['get', 'gl'], 1], 15, 12.5], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': .75, 'text-justify': 'auto', 'text-max-width': 8, 'text-padding': 3,
        'symbol-sort-key': ['get', 'red']}, paint: {'text-color': ['case', ['==', ['get', 's'], 'bio'], B.slovaBio, ['==', ['get', 't'], 'v'], B.slovaVrh, B.slova], 'text-halo-color': B.obrub, 'text-halo-width': 1.5}}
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
    crtaj('v-' + s, c => { c.beginPath(); c.moveTo(0, -15); c.lineTo(16, 12); c.lineTo(-16, 12); c.closePath(); boji(c); if (s === 'ne') { c.fillStyle = B.slovaVrh; c.fill() } })
  }
}

const racunalo = matchMedia('(min-width:900px)')
const polozen = matchMedia('(max-height:500px) and (max-width:899px)')
let viri = 104   // koliko spuštene kartice ostane vidljivo: do kraja naslova
function odmak() {
  const r = $('#list').getBoundingClientRect(), mala = $('#list').classList.contains('mala')
  if (racunalo.matches || polozen.matches) return {left: r.right + 24, right: 40, top: 80, bottom: 40}
  return {left: 24, right: 24, top: 70, bottom: (mala ? viri + 8 : $('#list').offsetHeight + 8) + 20}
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

/* ---------- slojevi i oznake na karti ---------- */
const slojevi = {g: true, v: true, z: true}
const tocka = (m, dodatno) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [m.x, m.y]}, properties: {id: m.id, k: m.k, ime: naziv(m), n: m.n, gl: m.gl || 0, t: m.id[0], s: oznake[m.id]?.stanje || 'ne', ...dodatno}})
let gdje = {}          // {k, id, d}: otvorena država, mjesto i podaci države
// mjesto koje već crta naš popis ne crta se još jednom iz OpenStreetMapa
let dupli = ''
function bezDuplih() {
  if (!gdje.d || karta.getZoom() < 9.5) return
  const o = karta.getBounds(), imena = new Set()
  for (const m of [...gdje.d.g, ...gdje.d.v]) if (o.contains([m.x, m.y])) { imena.add(m.ime); if (m.hr) imena.add(m.hr) }
  for (const m of Object.values(oznake)) if (m.x != null) imena.add(m.ime)
  const popis = [...imena], nije = ['all', ...['name', 'name:latin', 'name:en'].map(p => ['!', ['in', ['coalesce', ['get', p], ''], ['literal', popis]]])]
  if (dupli === (dupli = gdje.k + popis.join())) return
  const unutra = ['within', gdje.d.o]
  karta.setFilter('stanice', ['all', STANICE, unutra])
  karta.setFilter('sela', ['all', SELA, unutra, nije])
  karta.setFilter('vrhovi-osm', ['all', VRHOVI, unutra, nije])
}
// izbliza se crtaju točnije pruge iz OpenStreetMapa, ali samo dio unutar otvorene države
let zadnjePruge = ''
function prugeIzbliza() {
  if (!gdje.d || !slojevi.z || karta.getZoom() < 10) return
  const f = karta.querySourceFeatures('osm', {sourceLayer: 'transportation', filter: zeljeznica}), c = karta.getCenter()
  if (zadnjePruge === (zadnjePruge = [gdje.k, c.lng, c.lat, karta.getZoom(), f.length].join())) return   // setData opet javi idle
  const o = karta.getBounds(), {type, coordinates} = gdje.d.o
  // treba samo rub u visini ekrana: zraka ide prema istoku
  const rub = (type === 'Polygon' ? [coordinates] : coordinates).flat().flatMap(p => p.slice(1).map((b, i) => [p[i], b])).filter(([a, b]) => Math.max(a[1], b[1]) > o.getSouth() - .5 && Math.min(a[1], b[1]) < o.getNorth() + .5 && Math.max(a[0], b[0]) > o.getWest() - .5)
  const unutra = ([x, y]) => rub.reduce((n, [a, b]) => a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !n : n, false)
  const uKadru = ([x, y]) => y > o.getSouth() - .5 && y < o.getNorth() + .5 && x > o.getWest() - .5 && x < o.getEast() + .5
  const linije = []
  for (const {geometry: g} of f) for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
    let dio = []
    for (const t of l) if (uKadru(t) && unutra(t)) dio.push(t); else { if (dio.length > 1) linije.push(dio); dio = [] }
    if (dio.length > 1) linije.push(dio)
  }
  karta.getSource('prugeBlizu').setData({type: 'MultiLineString', coordinates: linije})
  for (const l of ['pruge', 'pruge-prag']) karta.setLayerZoomRange(l, 0, 10)
}

function osvjeziOznake() {
  if (!karta.getSource('oznake')) return
  for (const f of svijet.features) karta.setFeatureState({source: 'svijet', id: f.properties.k}, {s: oznake['c' + f.properties.k]?.stanje || ''})
  karta.getSource('oznake').setData({type: 'FeatureCollection', features: Object.values(oznake).filter(o => o.x != null).map(o => tocka(o))})
  crtajMjesta()
}
function crtajMjesta() {
  // manji broj ima prednost: otvoreno mjesto, pa oznake, pa naizmjence veliki gradovi i poznati vrhovi
  const prednost = (m, i) => m.id === gdje.id ? -2 : oznake[m.id] ? -1 : m.gl ? 0 : i * (m.id[0] === 'v' ? 3 : 1) + 1
  const popis = gdje.d ? [...slojevi.g ? gdje.d.g : [], ...slojevi.v ? gdje.d.v : []].map((m, i) => tocka(m, {red: prednost(m, m.id[0] === 'v' && slojevi.g ? i - gdje.d.g.length : i)})) : []
  const ima = new Set(popis.map(f => f.properties.id))
  // tvoje oznake kojih nema u popisu; dok je država otvorena, samo one iz nje
  for (const o of Object.values(oznake)) if (o.x != null && !ima.has(o.id) && (!gdje.k || o.k === gdje.k)) popis.push(tocka(o, {red: -1}))
  karta.getSource('mjesta').setData({type: 'FeatureCollection', features: popis})
  karta.setLayerZoomRange('mjesta', gdje.d ? 0 : 5, 24)
  dupli = ''
  bezDuplih()
}
function crtajDrzavu() {
  karta.getSource('odabrana').setData(gdje.d?.o || prazno)
  karta.getSource('pruge').setData({type: 'MultiLineString', coordinates: gdje.d?.z || []})
  karta.getSource('prugeBlizu').setData(prazno)
  zadnjePruge = ''
  // grublje pruge ostaju dok se točnije ne nacrtaju
  for (const l of ['pruge', 'pruge-prag']) karta.setLayerZoomRange(l, 0, 24)
  karta.setLayerZoomRange('drzave', 1.6, gdje.k ? 6 : 9)
  crtajSlojeve()
  crtajMjesta()
}
function crtajSlojeve() {
  for (const [l, s] of Object.entries({pruge: 'z', 'pruge-prag': 'z', 'pruge-osm-rub': 'z', 'pruge-osm': 'z', 'pruge-osm-prag': 'z', stanice: 'z', sela: 'g', 'vrhovi-osm': 'v'})) karta.setLayoutProperty(l, 'visibility', slojevi[s] && gdje.k ? 'visible' : 'none')
}

/* ---------- kartica ---------- */
const kvacica = m => `<button class="kv" data-a="kv" data-id="${m.id}" aria-pressed="${je(m.id)}" aria-label="${t('Visited', 'Posjećeno')}: ${esc(naziv(m))}"><i>${ikona.kvaka}</i></button>`
const opis = m => m.id[0] === 'v' ? m.n ? `${broj(m.n)} m` : t('Peak', 'Vrh') : m.id[0] === 'c' ? t('Country', 'Država') : m.n ? t(`Population ${broj(m.n)}`, `${broj(m.n)} stanovnika`) : t('Settlement', 'Naselje')
// puna adresa nosi i položaj i ime, za mjesta koja nisu u popisu države
const veza = m => m.id[0] === 'c' ? `#${m.k}` : `#${m.k}/${m.id}` + (m.puna ? `/${m.x.toFixed(4)},${m.y.toFixed(4)},${m.n || 0}/${encodeURIComponent(m.ime)}` : '')
const red = (m, uzDrzavu, bezKv) => `<li><a href="${esc(veza(m))}"><b>${esc(naziv(m))}</b><small>${opis(m)}${uzDrzavu && m.id[0] !== 'c' ? ' · ' + esc(drzava(m.k)) : ''}</small></a>${bezKv ? '' : kvacica(m)}</li>`
const radnje = id => `<div class="radnje">
  <button class="cta ${je(id) ? 'da' : ''}" data-a="bio" aria-pressed="${je(id)}">${je(id) ? ikona.kvaka + t('Visited', 'Posjećeno') : t('Mark as visited', 'Označi posjećeno')}</button>
  <button class="drugi" data-a="zelim" aria-pressed="${je(id, 'zelim')}">${ikona.srce}${t('Want to go', 'Želim ići')}</button></div>`
const vrh = (kamo, tekst) => `<div class="vrh"><button data-a="natrag" data-kamo="${kamo}" aria-label="${t('Back', 'Natrag')}">${ikona.natrag}</button><p class="eyebrow">${tekst}</p></div>`

let kartica = 'g', koliko = 30, filtar = '', samo = ''
const izvori = () => `<p class="izvori">${t('Map data', 'Podaci karte')} © OpenStreetMap · <a href="privatnost.html#izvori">${t('Sources', 'Izvori')}</a></p>`

function pocetna() {
  const c = sve('c').length, g = sve('g').length, v = sve('v'), zadnje = Object.values(oznake).sort((a, b) => b.kad - a.kad)
  const najvisi = v.sort((a, b) => b.n - a.n)[0]
  return `<p class="eyebrow">${t('Your travel map', 'Tvoja karta putovanja')}</p>
  <h1>${t('The whole world, <em>your footprints</em>', 'Cijeli svijet, <em>tvoji tragovi</em>')}</h1>
  <p class="pod">${t('Tap a country and mark where the road has taken you.', 'Dodirni državu i označi gdje te put već odveo.')}</p>
  <div class="tri"><div><span class="oznaka">${t('Countries', 'Države')}</span><b>${c}</b></div><div><span class="oznaka">${t('Places', 'Mjesta')}</span><b>${g}</b></div><div><span class="oznaka">${t('Peaks', 'Vrhovi')}</span><b>${v.length}</b></div></div>
  <button class="cta" data-a="trazi">${zadnje.length ? t('Add a place', 'Dodaj mjesto') : t('Add your first place', 'Dodaj prvo mjesto')}</button>
  ${najvisi ? `<p class="pod" style="margin-top:16px">${t('Highest peak', 'Najviši vrh')}: <a href="${veza(najvisi)}" style="color:var(--text)">${esc(naziv(najvisi))}, ${broj(najvisi.n)} m</a></p>` : ''}
  ${zadnje.length ? `<h2>${t('Recently added', 'Zadnje dodano')}</h2><ul class="popis">${zadnje.slice(0, 30).map(o => red(o, true)).join('')}</ul>` : ''}${izvori()}`
}
const mnozina = n => t(`${n} ${n === 1 ? 'place' : 'places'} visited`, `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'mjesto posjećeno' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'mjesta posjećena' : 'mjesta posjećeno'}`)
function oDrzavi() {
  const {k, d} = gdje, id = 'c' + k, tu = Object.values(oznake).filter(o => o.k === k && o.id !== id && o.stanje === 'bio').length
  return vrh('', tu ? mnozina(tu) : t('Country', 'Država')) + `
  <h1>${esc(drzava(k))}</h1>
  ${radnje(id)}
  <div class="tri" role="group" aria-label="${t('Show on the map', 'Što se vidi na karti')}">
    <button data-a="sloj" data-s="g" aria-pressed="${slojevi.g}"><span class="oznaka">${t('Places', 'Mjesta')}</span><b>${broj(d.g.length)}</b></button>
    <button data-a="sloj" data-s="v" aria-pressed="${slojevi.v}"><span class="oznaka">${t('Peaks', 'Vrhovi')}</span><b>${broj(d.v.length)}</b></button>
    <button data-a="sloj" data-s="z" aria-pressed="${slojevi.z}"><span class="oznaka">${t('Railways', 'Pruge')}</span><b>${d.z.length ? broj(Math.round(kilometri(d.z) / 10) * 10) + '<small style="font-size:.6em"> km</small>' : t('none', 'nema')}</b></button>
  </div>
  <input id="filtar" type="search" value="${esc(filtar)}" placeholder="${t('Find a place or peak in', 'Nađi mjesto ili vrh:')} ${esc(drzava(k))}" aria-label="${t('Find a place or peak', 'Nađi mjesto ili vrh')}" autocomplete="off" enterkeyhint="search">
  <div class="cipovi" role="group" aria-label="${t('Filter', 'Filtar')}">${[['kadar', t('On screen', 'Na ekranu')], ['bio', t('Visited', 'Posjećeno')], ['zelim', t('Want to go', 'Želim ići')]].map(([s, n]) => `<button data-a="samo" data-s="${s}" aria-pressed="${samo === s}">${n}</button>`).join('')}</div>
  <div class="izbor ${kartica}"><button data-a="kartica" data-s="g" aria-pressed="${kartica === 'g'}">${t('Places', 'Mjesta')}</button><button data-a="kartica" data-s="v" aria-pressed="${kartica === 'v'}">${t('Peaks', 'Vrhovi')}</button></div>
  <div id="lista">${popisHtml()}</div>
  <div id="opis">${kostur}</div>${izvori()}`
}
function popisHtml() {
  const {k, d} = gdje, q = bezKvacica(filtar.trim())
  const poznata = new Set([...d.g, ...d.v].map(m => m.id))
  // upisano ime traži se među mjestima i vrhovima zajedno, uključujući tvoje oznake kojih nema u popisu
  let lista = [...q ? [...d.g, ...d.v] : d[kartica], ...Object.values(oznake).filter(o => o.k === k && o.x != null && !poznata.has(o.id) && (q || o.id[0] === kartica))]
  if (samo === 'kadar') { const o = karta.getBounds(); lista = lista.filter(m => o.contains([m.x, m.y])) }
  else if (samo) lista = lista.filter(m => je(m.id, samo))
  if (q) {
    const tocno = m => { const i = [m.ime, m.hr || ''].map(x => (' ' + bezKvacica(x)).indexOf(' ' + q)); return i.includes(0) ? 0 : Math.max(...i) > 0 ? 1 : 2 }
    lista = lista.map(m => [tocno(m), m]).filter(x => x[0] < 2).sort((a, b) => a[0] - b[0] || naziv(a[1]).length - naziv(b[1]).length).map(x => x[1])
  }
  if (!lista.length) return `<p class="pod" style="padding:16px 0">${q || samo ? t('Nothing found. Try another name or turn off the filter.', 'Nema rezultata. Probaj drugo ime ili isključi filtar.') : t('Nothing on the list for this country.', 'Za ovu državu nema ničega na popisu.')}</p>`
  return `<ul class="popis">${lista.slice(0, koliko).map(m => red(m)).join('')}</ul>${lista.length > koliko ? `<button class="vise" data-a="vise">${t('Show more', 'Prikaži još')}</button>` : ''}`
}
const crtajPopis = () => { if ($('#lista')) $('#lista').innerHTML = popisHtml() }
function oMjestu() {
  const m = gdje.m, o = oznake[m.id]
  return vrh(m.k, `${m.id[0] === 'v' ? t('Peak', 'Vrh') : m.gl ? t('Capital', 'Glavni grad') : m.n >= 10000 ? t('City', 'Grad') : t('Place', 'Mjesto')} · ${esc(drzava(m.k))}`) + `
  <h1>${esc(naziv(m))}</h1><p class="pod">${opis(m)}</p>
  ${radnje(m.id)}
  ${je(m.id) ? `<div style="margin-top:22px"><p class="oznaka" id="ocj">${t('Your rating', 'Tvoja ocjena')}</p>
    <div class="zvjezdice" role="group" aria-labelledby="ocj">${[1, 2, 3, 4, 5].map(i => `<button data-a="ocjena" data-s="${i}" class="${i <= (o.ocjena || 0) ? 'puna' : ''}" aria-label="${t(`Rate ${i} out of 5`, `Ocjena ${i} od 5`)}" aria-pressed="${i === o.ocjena}">${ikona.zvijezda}</button>`).join('')}</div>
    <label class="polje"><span class="oznaka">${t('When', 'Kada')}</span><input type="date" data-p="datum" value="${esc(o.datum || '')}" max="${new Date().toLocaleDateString('sv')}"></label>
    <label class="polje"><span class="oznaka">${t('Your experience', 'Doživljaj')}</span><textarea data-p="biljeska" maxlength="4000" placeholder="${t('What do you remember most?', 'Što ti je ostalo u sjećanju?')}">${esc(o.biljeska || '')}</textarea></label></div>` : ''}
  <div id="opis">${kostur}</div>${izvori()}`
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
  const h = s.querySelector('h1')
  viri = Math.round(h.offsetTop + h.offsetHeight + 14)
  $('#list').style.setProperty('--viri', viri + 'px')
  if (gdje.k) dopuni(gdje.m || otvoreno())
}
// informacije i tuđi dojmovi stižu naknadno, kartica ih ne čeka
async function dopuni(m) {
  const d = await podaciOMjestu(m)
  if ((gdje.m || (gdje.k && otvoreno()))?.id === m.id) $('#opis').innerHTML = crtajOpis(d, {...m, ime: naziv(m)}, drzava(m.k))
}

/* ---------- kretanje: adresa #SI/g3196359 određuje što je otvoreno ---------- */
const EUROPA = [-10.5, 35.5, 30, 61]
let prvi = true, sKarte = false   // sKarte: dodir na karti ne pomiče pogled ako je već bliže, a dodir na more nikad
function izAdrese(k, id, xyn, ime) {
  if (!/^[gv]\d{1,12}$/.test(id) || !ime) return
  const [x, y, n] = xyn.split(',').map(Number)
  if (!(Math.abs(x) <= 180 && Math.abs(y) <= 90 && n >= 0 && n < 1e9)) return
  try { return {id, k, x, y, n, gl: 0, ime: decodeURIComponent(ime).slice(0, 200), puna: true} } catch {}
}
// na mobitelu je kartica na početku spuštena, da karta bude u sredini ekrana
const spusti = da => $('#list').classList.toggle('mala', da && !racunalo.matches && !polozen.matches)
async function otvori() {
  const adresa = location.hash, [k, id, xyn, ime] = adresa.slice(1).split('/')
  const ostani = sKarte
  sKarte = false
  const staro = gdje
  if ($('#trazilica').open) $('#trazilica').close()
  if (!k || !okviri[k]) {
    gdje = {}
    crtajKarticu()
    spusti(true)
    if (staro.k) crtajDrzavu()
    const cilj = {...kadar(EUROPA), padding: odmak()}
    if (prvi) karta.jumpTo(cilj); else if (!ostani) karta.flyTo({...cilj, center: [karta.getCenter().lng, Math.max(-45, Math.min(cilj.center[1], karta.getCenter().lat))], duration: 1800})
  } else {
    let d
    try { d = await podaci(k) } catch { javi(t('Could not load the data. Check your connection and try again.', 'Podaci se nisu učitali. Provjeri internet i pokušaj ponovno.')); if (!staro.k) location.hash = ''; return }
    if (location.hash !== adresa) return   // u međuvremenu je otvoreno nešto drugo
    const m = id && (d.g.find(x => x.id === id) || d.v.find(x => x.id === id) || oznake[id] || izAdrese(k, id, xyn || '', ime))
    gdje = {k, d, id, m}
    if (staro.k !== k) { koliko = 30; kartica = 'g'; filtar = samo = '' }
    crtajKarticu()
    spusti(!m && staro.k !== k)
    if (staro.k !== k) crtajDrzavu(); else crtajMjesta()
    if (m) karta.flyTo({center: [m.x, m.y], zoom: Math.max(karta.getZoom(), m.id[0] === 'v' ? 10.5 : 9.5), padding: odmak(), duration: 1600})
    else {
      const cilj = {...kadar(okviri[k]), padding: odmak()}
      // dok gledaš izbliza, otvaranje države i povratak s mjesta ne udaljavaju kartu
      if (prvi) karta.jumpTo(cilj); else if (!((ostani || staro.m && staro.k === k) && karta.getZoom() > cilj.zoom)) karta.flyTo({...cilj, duration: 1800})
    }
  }
  prvi = false
}
addEventListener('hashchange', otvori)

/* ---------- dodiri na kartu ---------- */
const kod = p => karta.queryRenderedFeatures(p, {layers: ['kopno']})[0]?.properties.k
const slojeviMjesta = ['mjesta', 'sela', 'vrhovi-osm']
// prvo ono točno pod prstom (i natpis), pa najbliže u krugu prsta
function mjestoKod(p) {
  for (const r of [2, 16]) {
    const f = karta.queryRenderedFeatures([[p.x - r, p.y - r], [p.x + r, p.y + r]], {layers: slojeviMjesta})
    if (f.length) return f.sort((a, b) => (a.layer.id !== 'mjesta') - (b.layer.id !== 'mjesta') || udaljeno(a, p) - udaljeno(b, p))[0]
  }
}
// OpenStreetMap broj dobije prefiks 9 i 12 znamenki, pa se ne može pomiješati s GeoNamesom (do 8 znamenki)
function izOsm(f, k) {
  const p = f.properties, v = f.layer.id === 'vrhovi-osm', [x, y] = f.geometry.coordinates
  return {id: (v ? 'v' : 'g') + '9' + String(Math.floor(f.id / 10)).padStart(11, '0'), k, x, y, n: v ? Math.max(0, p.ele || 0) : 0, ime: p['name:' + J] || p['name:latin'] || p.name, puna: true}
}
const udaljeno = (f, p) => { const q = karta.project(f.geometry.coordinates); return Math.hypot(q.x - p.x, q.y - p.y) }
karta.on('click', e => {
  const f = mjestoKod(e.point)
  if (f) {
    const k = f.properties.k || kod(e.point) || gdje.k
    if (k) location.hash = f.layer.id === 'mjesta' ? `${k}/${f.properties.id}` : veza(izOsm(f, k))
    return
  }
  const k = kod(e.point)
  // granice država su grublje od obale, pa izbliza o moru odlučuje karta voda; jezero nije more
  const more = karta.queryRenderedFeatures(e.point, {layers: ['voda']}).some(v => v.properties.class === 'ocean') || (!k && karta.getZoom() < 5)
  if (gdje.k && more) { sKarte = true; location.hash = '' }
  else if (k && k !== gdje.k) { sKarte = true; location.hash = k }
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
const otvoreno = () => gdje.m || {id: 'c' + gdje.k, ime: drzava(gdje.k), k: gdje.k, en: engleski.of(gdje.k)}
const radnja = {
  trazi: otvoriTrazilicu,
  natrag: b => { location.hash = b.dataset.kamo },
  bio: () => { oznaci(otvoreno(), 'bio'); crtajKarticu(true) },
  zelim: () => { oznaci(otvoreno(), 'zelim'); crtajKarticu(true) },
  kv: b => { oznaci(nadi(b.dataset.id), 'bio'); if (gdje.k) b.setAttribute('aria-pressed', je(b.dataset.id)); else crtajKarticu(true) },
  samo: b => { samo = samo === b.dataset.s ? '' : b.dataset.s; koliko = 30; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x.dataset.s === samo); crtajPopis() },
  cijelo: b => { const cijelo = b.parentNode.previousElementSibling.classList.toggle('cijelo'); b.setAttribute('aria-expanded', cijelo); b.textContent = cijelo ? t('Show less', 'Prikaži manje') : t('Read more', 'Pročitaj više') },
  jezik: () => { try { localStorage.jezik = t('hr', 'en') } catch { return } location.reload() },
  sloj: b => { slojevi[b.dataset.s] = !slojevi[b.dataset.s]; b.setAttribute('aria-pressed', slojevi[b.dataset.s]); crtajSlojeve(); crtajMjesta() },
  kartica: b => { kartica = b.dataset.s; koliko = 30; b.parentNode.className = 'izbor ' + kartica; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); crtajPopis() },
  vise: () => { koliko += 60; crtajPopis() },
  ocjena: b => { const o = oznake[gdje.m.id], n = +b.dataset.s; o.ocjena = o.ocjena === n ? 0 : n; spremi(o.id); crtajKarticu(true) },
  tema: () => {
    // boje karte se zadaju pri izradi, pa se stranica ponovno učita na istom mjestu
    try { localStorage.izgled = B.svijetla ? 'sumrak' : 'fjord' } catch { return javi(t('The browser blocks saving the theme.', 'Preglednik ne dopušta spremanje teme.')) }
    if (location.search) location.replace(location.pathname + location.hash); else location.reload()
  },
  visina: () => $('#list').classList.toggle('mala')
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) radnja[b.dataset.a](b, e) })
$('#sadrzaj').addEventListener('input', e => {
  if (e.target.id === 'filtar') { filtar = e.target.value; koliko = 30; return crtajPopis() }
  const p = e.target.dataset.p
  if (p && oznake[gdje.m?.id]) { oznake[gdje.m.id][p] = e.target.value; spremi(gdje.m.id) }
})
// kartica se povlači bilo gdje: prema dolje kad je sadržaj na vrhu, prema gore kad je spuštena
{
  const l = $('#list'), s = $('#sadrzaj')
  let y0 = null, x0, mala, vuce, pomak, prije
  l.addEventListener('touchstart', e => {
    y0 = racunalo.matches || polozen.matches || e.touches.length > 1 || e.target.closest('textarea') ? null : e.touches[0].clientY
    x0 = e.touches[0].clientX; mala = l.classList.contains('mala'); vuce = false; pomak = 0; prije = e.timeStamp
  }, {passive: true})
  l.addEventListener('touchmove', e => {
    if (y0 === null) return
    const d = e.touches[0].clientY - y0
    if (!vuce) {
      if (Math.abs(d) < 6) return
      if (Math.abs(e.touches[0].clientX - x0) > Math.abs(d) || (!mala && (d < 0 || (s.scrollTop > 0 && s.contains(e.target))))) return y0 = null
      vuce = true
      l.style.transition = 'none'
    }
    if (e.cancelable) e.preventDefault()
    pomak = d
    const dno = l.offsetHeight - viri
    l.style.transform = `translateY(${Math.max(0, Math.min(dno, (mala ? dno : 0) + d))}px)`
  }, {passive: false})
  const pusti = e => {
    if (vuce) {
      const brzo = Math.abs(pomak) / (e.timeStamp - prije) > .4
      if (Math.abs(pomak) > (brzo ? 20 : 70)) l.classList.toggle('mala', pomak > 0)
      l.style.transition = l.style.transform = ''
    }
    y0 = null; vuce = false
  }
  l.addEventListener('touchend', pusti)
  l.addEventListener('touchcancel', pusti)
  l.addEventListener('click', e => { if (l.classList.contains('mala') && !e.target.closest('a,button,input')) l.classList.remove('mala') })
}

/* ---------- tražilica ---------- */
// data/t/ro.json: sva mjesta i vrhovi svijeta u kojima neka riječ počinje na "ro"
const dijelovi = {}
const dio = s => dijelovi[s] ??= json(`data/t/${s}.json`).then(r => r.map(([vrsta, id, ime, k, x, y, n, hr, drugo]) => {
  const m = {id: vrsta + id, ime, k, x, y, n, gl: 0, puna: true, ...hr && {hr}}
  return {m, imena: [ime, hr, drugo].filter(Boolean).map(bezKvacica)}
}), e => { if (e.message.endsWith(' 404')) return []; delete dijelovi[s]; throw e })
const drzave = Object.keys(okviri).map(k => ({m: {id: 'c' + k, ime: drzava(k), k}, imena: [...new Set([drzava(k), engleski.of(k)])].map(bezKvacica)}))
function otvoriTrazilicu() {
  $('#trazilica').showModal()
  $('#upit').value = ''
  $('#nadeno').innerHTML = ''
  $('#upit').focus()
}
async function trazi() {
  const q = bezKvacica($('#upit').value.trim())
  if (q.length < 2) return $('#nadeno').innerHTML = ''
  let popis
  try { popis = await dio(/^[a-z0-9]{2}/.test(q) ? q.slice(0, 2) : '_') } catch { return javi(t('Search did not load. Check your connection and try again.', 'Tražilica se nije učitala. Provjeri internet i pokušaj ponovno.')) }
  if (q !== bezKvacica($('#upit').value.trim())) return
  const ocjena = r => Math.min(...r.imena.map(i => i === q ? 0 : i.startsWith(q) ? 1 : (' ' + i).includes(' ' + q) ? 2 : 9))
  const svi = new Map()
  // mjesta iz otvorene države idu prva među jednakima
  for (const r of [...drzave, ...popis]) { const o = ocjena(r); if (o < 9) svi.set(r.m.id, [o - (r.m.k === gdje.k ? .5 : 0), r.m]) }
  const r = [...svi.values()].sort((a, b) => a[0] - b[0]).slice(0, 30)
  $('#nadeno').innerHTML = r.map(([, m]) => red(m, true, true)).join('') || `<li class="pod" style="padding:16px 0">${t('No results. Check the spelling, or open the country and tap the place on the map.', 'Nema rezultata. Provjeri ime ili otvori državu i dodirni mjesto na karti.')}</li>`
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
$('#tema').ariaLabel = $('#tema').title = B.svijetla ? t('Dark theme', 'Tamna tema: Sumrak') : t('Light theme', 'Svijetla tema: Fjord')
$('#jezik').textContent = t('HR', 'EN')
if (J === 'hr') {
  document.title = 'Mytrips | Tvoja karta putovanja'
  $('#jezik').ariaLabel = 'English'
  $('#racun').ariaLabel = 'Prijava'
  $('.gumbi [data-a=trazi]').ariaLabel = $('#trazilica').ariaLabel = 'Traži mjesto'
  $('.rucka').ariaLabel = 'Smanji ili povećaj karticu'
  $('#upit').placeholder = $('#upit').ariaLabel = 'Grad, vrh ili država'
  $('#racunProzor').ariaLabel = 'Račun'
  for (const b of document.querySelectorAll('dialog .krug')) b.ariaLabel = 'Zatvori'
}
crtajKarticu()
karta.once('style.load', () => { ikonice(); osvjeziOznake(); crtajSlojeve(); otvori(); sjaj() })
karta.once('load', () => {
  $('#karta').classList.add('spremna')
  // navod izvora vidi se na početku, a poslije je na dnu kartice pod Izvori
  setTimeout(() => $('.maplibregl-ctrl-attrib').classList.add('skriven'), 5000)
  karta.on('moveend', () => { bezDuplih(); if (samo === 'kadar' && gdje.k && !gdje.m) crtajPopis() })
  karta.on('idle', prugeIzbliza)
  // dok se karta učitava pruge se dopunjuju odmah, ne tek na kraju
  let cekaPruge
  karta.on('sourcedata', e => { if (e.sourceId === 'osm' && e.tile) cekaPruge ??= setTimeout(() => { cekaPruge = null; prugeIzbliza() }, 250) })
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
window.karta = karta
