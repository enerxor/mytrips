import * as maplibregl from './vendor/maplibre-gl.mjs'
import {ispravna, spoji} from './spajanje.js?v=203'
import * as racun from './racun.js?v=203'
import {t, J} from './jezik.js?v=203'
import {podaciOMjestu, crtajOpis, kostur, slika, znamenitosti} from './opis.js?v=203'
import {vlakom, razmak} from './vlak.js?v=203'
import {crtajSliku} from './slika.js?v=203'
import {brojcanik, cekaj, klizac, lice, odleti, odskoci, polozaji, potvrdi, preslozi, rasiri, razlij, redom, skupi as skupiProzor, val, vratiSliku, zadnje} from './pokreti.js?v=203'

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
  vlak: '<svg viewBox="0 0 24 24"><rect x="5.5" y="3.5" width="13" height="13.5" rx="3"/><path d="M5.5 11h13M9 20.5l1.5-3.5M15 20.5 13.5 17"/><path d="M9 14h.01M15 14h.01"/></svg>',
  auto: '<svg viewBox="0 0 24 24"><path d="M4 16v-4l2-5h12l2 5v4zM4 12h16M6.5 16v2.5M17.5 16v2.5"/></svg>',
  avion: '<svg viewBox="0 0 24 24"><path d="M12 3c1 0 1.5 1.2 1.5 3v4l7 4v2l-7-2v4l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4l-7 2v-2l7-4V6c0-1.8.5-3 1.5-3z"/></svg>',
  brod: '<svg viewBox="0 0 24 24"><path d="M4 14h16l-2 5H6zM12 14V4l5.5 7H12"/></svg>',
  mjesto: '<svg viewBox="0 0 24 24"><path d="M12 3.5a6.5 6.5 0 0 0-6.5 6.5c0 4.7 6.5 10.5 6.5 10.5s6.5-5.8 6.5-10.5A6.5 6.5 0 0 0 12 3.5z"/><circle cx="12" cy="10" r="2.3"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  gore: '<svg viewBox="0 0 24 24"><path d="m6 14 6-6 6 6"/></svg>',
  makni: '<svg viewBox="0 0 24 24"><path d="m7 7 10 10M17 7 7 17"/></svg>',
  dijeli: '<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5 12 3.5l4 4M5 13v6h14v-6"/></svg>',
  zvijezda: '<svg viewBox="0 0 24 24"><path d="m12 4 2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/></svg>'
}

/* ---------- tvoje oznake ---------- */
// ključ: "cSI" država, "g123" grad, "v123" vrh, "p123" putovanje; stanje: "bio" ili "zelim"
let oznake = {}, obrisane = {}   // obrisane: ključ i vrijeme, da se brisanje prenese na druge uređaje
try { oznake = JSON.parse(localStorage.mytrips || '{}'); obrisane = JSON.parse(localStorage['mytrips.obrisane'] || '{}') } catch {}
// jednokratno: preuzmi što je napravljeno na probnoj stranici /temp/, novija izmjena pobjeđuje
try {
  const proba = localStorage['mytrips.temp']
  if (proba) {
    const s = spoji(oznake, obrisane, Object.values(JSON.parse(proba)).map(ispravna).filter(Boolean).map(p => ({id: p.id, podaci: p, izmjena: p.izmjena})))
    localStorage.mytrips = JSON.stringify(s.oznake)
    localStorage['mytrips.obrisane'] = JSON.stringify(s.obrisane)
    oznake = s.oznake; obrisane = s.obrisane
    delete localStorage['mytrips.temp']; delete localStorage['mytrips.temp.obrisane']
  }
} catch (e) { console.warn(e) }
let zapisano = true   // zadnje spremanje u preglednik je uspjelo
function zapisi() {
  try { localStorage.mytrips = JSON.stringify(oznake); localStorage['mytrips.obrisane'] = JSON.stringify(obrisane); zapisano = true } catch { zapisano = false; javi(t('Could not save. The browser is out of space or blocks storage.', 'Spremanje nije uspjelo. Preglednik nema mjesta ili ne dopušta spremanje.')) }
  for (const e of document.querySelectorAll('.spremljeno')) e.hidden = !zapisano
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
const [svijet, kontinenti] = await Promise.all([json('data/svijet.json'), json('data/kontinenti.json')])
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

// boje se čitaju svaki put iz B, pa ista funkcija služi i za promjenu teme
const stil = () => ({
  version: 8, transition: {duration: 0, delay: 0}, projection: {type: 'globe'}, glyphs: OFM + '/fonts/{fontstack}/{range}.pbf',
  sources: {
    osm: {type: 'vector', url: OFM + '/planet'},
    visina: {type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 11, tiles: ['https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'], attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Tilezen Joerd</a>'},
    svijet: {type: 'geojson', data: svijet, promoteId: 'k', tolerance: .2, attribution: 'Natural Earth · <a href="https://www.geonames.org">GeoNames</a>'},
    odabrana: {type: 'geojson', data: prazno},
    pruge: {type: 'geojson', data: prazno},
    prugeBlizu: {type: 'geojson', data: prazno},
    put: {type: 'geojson', data: prazno},
    vozilo: {type: 'geojson', data: prazno},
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
    {id: 'posjeceno', type: 'fill', source: 'svijet', paint: {'fill-color': B.posjeceno, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3, ['case', ['==', ['feature-state', 's'], 'bio'], ['*', B.pokrivenost[0], ['number', ['feature-state', 'u'], 1]], 0], 5.5, ['case', ['==', ['feature-state', 's'], 'bio'], ['*', B.pokrivenost[1], ['number', ['feature-state', 'u'], 1]], 0], 8, ['case', ['==', ['feature-state', 's'], 'bio'], ['*', .1, ['number', ['feature-state', 'u'], 1]], 0]]}},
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
    // ostale države se stišaju dok je jedna otvorena
    {id: 'zatamni', type: 'fill', source: 'svijet', filter: ['==', ['get', 'k'], ''], paint: {'fill-color': B.bg, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 3, .34, 8, .2], 'fill-antialias': false}},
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
      'symbol-sort-key': ['get', 'red']}, paint: {'text-color': ['case', ['==', ['get', 's'], 'bio'], B.slovaBio, ['==', ['get', 't'], 'v'], B.slovaVrh, B.slova], 'text-halo-color': B.obrub, 'text-halo-width': 1.5}},
    // otvoreno putovanje: pruga puna crta, ostalo točkice
    {id: 'put-sjaj', type: 'line', source: 'put', filter: ['==', ['geometry-type'], 'LineString'], layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': B.accent, 'line-width': 12, 'line-blur': 10, 'line-opacity': .5}},
    {id: 'put-rub', type: 'line', source: 'put', filter: ['==', ['get', 'tip'], 'vlak'], layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': B.obrub, 'line-width': 6}},
    {id: 'put-vlak', type: 'line', source: 'put', filter: ['==', ['get', 'tip'], 'vlak'], layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': B.accent, 'line-width': 3.2}},
    {id: 'put-ostalo', type: 'line', source: 'put', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'tip'], 'vlak']], layout: {'line-cap': 'round', 'line-join': 'round'}, paint: {'line-color': B.accent, 'line-width': 3, 'line-dasharray': [.1, 2.2]}},
    {id: 'put-tocke', type: 'circle', source: 'put', filter: ['has', 'br'], paint: {'circle-radius': 11, 'circle-color': B.accent, 'circle-stroke-color': B.obrub, 'circle-stroke-width': 2.5}},
    {id: 'put-broj', type: 'symbol', source: 'put', filter: ['has', 'br'], layout: {'text-field': ['get', 'br'], 'text-font': pismo, 'text-size': 12, 'text-allow-overlap': true, 'text-ignore-placement': true}, paint: {'text-color': B.naAccent}},
    {id: 'put-ime', type: 'symbol', source: 'put', filter: ['has', 'br'], layout: {'text-field': ['get', 'ime'], 'text-font': pismo, 'text-size': 14, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.2, 'text-justify': 'auto', 'text-max-width': 8}, paint: {'text-color': B.slova, 'text-halo-color': B.obrub, 'text-halo-width': 1.6}},
    {id: 'vozilo', type: 'circle', source: 'vozilo', paint: {'circle-radius': 5, 'circle-color': B.slova, 'circle-stroke-color': B.accent, 'circle-stroke-width': 3}}
  ]
})
const karta = new maplibregl.Map({
  container: 'karta', center: [12, 50], zoom: 2.5, minZoom: .4, maxZoom: 16, attributionControl: false,
  dragRotate: false, pitchWithRotate: false, maxPitch: 0,
  style: stil()
})
karta.touchZoomRotate.disableRotation()
karta.keyboard.disableRotation()
karta.addControl(new maplibregl.AttributionControl({compact: true}), 'top-left')

// ikone se crtaju ovdje da ne treba slika
function ikonice() {
  const crtaj = (ime, f) => {
    const c = Object.assign(document.createElement('canvas'), {width: 48, height: 48}).getContext('2d')
    c.translate(24, 24); c.lineWidth = 4; c.lineJoin = 'round'; f(c)
    const d = c.getImageData(0, 0, 48, 48)
    if (karta.hasImage(ime)) karta.updateImage(ime, d); else karta.addImage(ime, d, {pixelRatio: 3})
  }
  const boje = {ne: [B.tocka, B.linije], bio: [B.oznaka, B.naOznaci], zelim: [B.posjeceno, B.slova]}
  for (const [s, [ispuna, rub]] of Object.entries(boje)) {
    const boji = c => { c.fillStyle = ispuna; c.strokeStyle = rub; c.fill(); c.stroke() }
    crtaj('g-' + s, c => { c.beginPath(); c.arc(0, 0, s === 'ne' ? 9 : 12, 0, 7); boji(c) })
    crtaj('z-' + s, c => { c.beginPath(); c.moveTo(0, -14); c.lineTo(14, 0); c.lineTo(0, 14); c.lineTo(-14, 0); c.closePath(); boji(c) })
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
const znam = m => /^g8\d{11}$/.test(m.id)   // znamenitost: prefiks 8 i broj članka na Wikipediji
const tocka = (m, dodatno) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [m.x, m.y]}, properties: {id: m.id, k: m.k, ime: naziv(m), n: m.n, gl: m.gl || 0, t: znam(m) ? 'z' : m.id[0], s: oznake[m.id]?.stanje || 'ne', ...dodatno}})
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

// nova oznaka se vidi i na karti: val na mjestu, a država se polako ispuni
function proslavi(m) {
  if (!je(m.id)) return
  const drz = m.id[0] === 'c', [z, j, i, s] = drz ? okviri[m.k] : []
  val(maplibregl.Marker, karta, drz ? [(z + i) / 2, (j + s) / 2] : [m.x, m.y], drz)
  if (!drz) return
  const od = performance.now(), korak = sad => {
    const u = Math.max(0, Math.min(1, (sad - od) / 700))
    karta.setFeatureState({source: 'svijet', id: m.k}, {u: u * (2 - u)})
    if (u < 1) requestAnimationFrame(korak)
  }
  korak(od)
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
  for (const m of gdje.znam || []) popis.push(tocka(m, {red: 2}))
  // stanice otvorenog putovanja imaju svoj broj i ime, pa se ne crtaju dvaput
  const ima = new Set([...popis.map(f => f.properties.id), ...gdje.put?.stanice.map(s => s.id) || []])
  // tvoje oznake kojih nema u popisu; dok je država otvorena, samo one iz nje
  for (const o of Object.values(oznake)) if (o.x != null && !ima.has(o.id) && (!gdje.k || o.k === gdje.k)) popis.push(tocka(o, {red: -1}))
  karta.getSource('mjesta').setData({type: 'FeatureCollection', features: popis})
  karta.setLayerZoomRange('mjesta', gdje.d ? 0 : 5, 24)
  dupli = ''
  bezDuplih()
}
function crtajDrzavu() {
  karta.setFilter('zatamni', gdje.k ? ['!=', ['get', 'k'], gdje.k] : ['==', ['get', 'k'], ''])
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
const zastava = k => String.fromCodePoint(...[...k].map(c => c.charCodeAt() + 127397))
const opis = m => znam(m) ? t('Sight', 'Znamenitost') : m.id[0] === 'v' ? m.n ? `${broj(m.n)} m` : t('Peak', 'Vrh') : m.id[0] === 'c' ? t('Country', 'Država') : m.n ? t(`Population ${broj(m.n)}`, `${broj(m.n)} stanovnika`) : t('Settlement', 'Naselje')
// puna adresa nosi i položaj i ime, za mjesta koja nisu u popisu države
const veza = m => m.id[0] === 'c' ? `#${m.k}` : `#${m.k}/${m.id}` + (m.puna ? `/${m.x.toFixed(4)},${m.y.toFixed(4)},${m.n || 0}/${encodeURIComponent(m.ime)}` : '')
const red = (m, uzDrzavu, bezKv) => `<li><a href="${esc(veza(m))}"${bezKv ? ` data-id="${m.id}"` : ''}><b>${m.id[0] === 'c' ? `<i class="zastava">${zastava(m.k)}</i>` : ''}${esc(naziv(m))}</b>${m.id[0] === 'c' ? '' : `<small>${opis(m)}`}${uzDrzavu && m.id[0] !== 'c' ? ' · ' + esc(drzava(m.k)) : ''}${m.id[0] === 'c' ? '' : '</small>'}</a>${bezKv ? '' : kvacica(m)}</li>`
const radnje = id => `<div class="radnje">
  <button class="cta ${je(id) ? 'da' : ''}" data-a="bio" aria-pressed="${je(id)}">${je(id) ? ikona.kvaka + t('Visited', 'Posjećeno') : t('Mark as visited', 'Označi posjećeno')}</button>
  <button class="drugi" data-a="zelim" aria-pressed="${je(id, 'zelim')}">${ikona.srce}${t('Want to go', 'Želim ići')}</button></div>`
const spremljeno = () => `<p class="spremljeno"${zapisano ? '' : ' hidden'}>${ikona.kvaka}${t('Saved automatically', 'Sprema se samo')}</p>`
const vrh = (kamo, tekst) => `<div class="vrh"><button data-a="natrag" data-kamo="${kamo}" aria-label="${t('Back', 'Natrag')}">${ikona.natrag}</button><p class="eyebrow">${tekst}</p></div>`

let kartica = 'g', koliko = 30, filtar = '', samo = ''
const izvori = () => `<p class="izvori">${t('Map data', 'Podaci karte')} © OpenStreetMap · <a href="privatnost.html#izvori">${t('Sources', 'Izvori')}</a></p>`

const mnozina = n => t(`${n} ${n === 1 ? 'place' : 'places'} visited`, `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'mjesto posjećeno' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'mjesta posjećena' : 'mjesta posjećeno'}`)
/* ---------- početna: pregled, države, putovanja ---------- */
const KONT = {EU: t('Europe', 'Europa'), AS: t('Asia', 'Azija'), AF: t('Africa', 'Afrika'), NA: t('North America', 'Sjeverna Amerika'), SA: t('South America', 'Južna Amerika'), OC: t('Oceania', 'Oceanija'), AN: t('Antarctica', 'Antarktika')}
const svihDrzava = Object.keys(okviri).length
const putovanja = () => Object.values(oznake).filter(o => o.id[0] === 'p').sort((a, b) => (b.od || b.do || '').localeCompare(a.od || a.do || '') || b.kad - a.kad)
const datum = (d, o) => new Date(d + 'T12:00').toLocaleDateString(t('en-GB', 'hr-HR'), o || {day: 'numeric', month: 'short', year: 'numeric'})
const razdoblje = p => p.od && p.do && p.do !== p.od ? `${datum(p.od, p.od.slice(0, 4) === p.do.slice(0, 4) ? {day: 'numeric', month: 'short'} : undefined)} – ${datum(p.do)}` : p.od || p.do ? datum(p.od || p.do) : ''
const brojStanica = n => t(`${n} ${n === 1 ? 'stop' : 'stops'}`, `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'stanica' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'stanice' : 'stanica'}`)
const POGLEDI = ['', 'countries', 'trips']
const jezicci = () => `<nav class="jezicci" style="--i:${POGLEDI.indexOf(gdje.pogled || '')}" aria-label="${t('Views', 'Pogledi')}">${[['', t('Overview', 'Pregled')], ['countries', t('Countries', 'Države')], ['trips', t('Trips', 'Putovanja')]].map(([p, n]) => `<a href="#${p}"${p === (gdje.pogled || '') ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`

// udio kopna: ploština na kugli, iz istih granica koje crta karta
const plostina = {}
for (const {geometry: g, properties: {k}} of svijet.features) plostina[k] = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).reduce((s, p) => s + p.reduce((u, r, i) => {
  const a = Math.abs(r.slice(1).reduce((v, [x, y], j) => v + (x - r[j][0]) * (2 + Math.sin(y * Math.PI / 180) + Math.sin(r[j][1] * Math.PI / 180)), 0))
  return u + (i ? -a : a)
}, 0), 0)
const svaPlostina = Object.values(plostina).reduce((a, b) => a + b, 0)
const posto = x => (x * 100).toLocaleString(t('en-GB', 'hr-HR'), {maximumFractionDigits: x < .1 ? 1 : 0}) + ' %'

const poRedu = s => Object.values(oznake).filter(o => o.stanje === s).sort((a, b) => b.kad - a.kad)
function pocetna() {
  const drzave = sve('c'), c = drzave.length, g = sve('g'), v = sve('v'), zadnje = poRedu('bio'), zelje = poRedu('zelim')
  const kopno = drzave.reduce((s, o) => s + (plostina[o.k] || 0), 0) / svaPlostina, sva = [...g, ...v]
  const najvise = (popis, f) => popis.reduce((a, b) => !a || f(b) > f(a) ? b : a, null)
  const rekordi = [
    [t('Highest peak', 'Najviši vrh'), najvise(v, m => m.n), m => `${broj(m.n)} m`],
    [t('Biggest city', 'Najveći grad'), najvise(g.filter(m => m.n), m => m.n), m => broj(m.n)],
    ...sva.length > 1 ? [[t('Farthest north', 'Najsjevernije'), najvise(sva, m => m.y), m => drzava(m.k)], [t('Farthest south', 'Najjužnije'), najvise(sva, m => -m.y), m => drzava(m.k)]] : []
  ].filter(x => x[1])
  const r = 34, o = 2 * Math.PI * r
  return `<div class="pregled"><div><p class="eyebrow">${t('Your travel map', 'Tvoja karta putovanja')}</p>
  <h1>${t('The whole world, <em>your footprints</em>', 'Cijeli svijet, <em>tvoji tragovi</em>')}</h1></div></div>
  ${jezicci()}
  <div class="svijet"><div class="kolo"><svg viewBox="0 0 80 80" class="krugovi" aria-hidden="true"><circle cx="40" cy="40" r="${r}"/><circle cx="40" cy="40" r="${r}" class="puno" style="stroke-dasharray:${o};--o:${o};stroke-dashoffset:${o * (1 - c / svihDrzava)}"/></svg><b data-b="c">${c}</b></div>
    <p><b>${c ? t(`${c} of ${svihDrzava} countries and territories`, `${c} od ${svihDrzava} država i teritorija`) : t('Your map is waiting', 'Tvoja karta čeka')}</b><span>${c ? t(`${posto(kopno)} of the world’s land`, `${posto(kopno)} kopna na svijetu`) : t('Tick the countries you have been to. It takes a minute.', 'Označi države u kojima si već putovao. Traje minutu.')}</span></p></div>
  <div class="tri"><div><span class="oznaka">${t('Places', 'Mjesta')}</span><b data-b="g">${g.length}</b></div><div><span class="oznaka">${t('Peaks', 'Vrhovi')}</span><b data-b="v">${v.length}</b></div><div><span class="oznaka">${t('Trips', 'Putovanja')}</span><b data-b="p">${putovanja().length}</b></div></div>
  <div class="radnje">${c ? `<button class="cta" data-a="trazi">${t('Add a place', 'Dodaj mjesto')}</button><button class="drugi" data-a="slika">${ikona.dijeli}${t('Share', 'Podijeli')}</button>` : `<a class="cta" href="#countries">${t('Tick countries', 'Označi države')}</a><button class="drugi" data-a="trazi">${t('Search', 'Traži')}</button>`}</div>
  ${c ? `<h2>${t('Continents', 'Kontinenti')}</h2><div class="kontinenti">${Object.keys(KONT).map(k => [k, kontinenti[k].filter(d => je('c' + d)).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<a href="#countries" data-kamo="${k}"><span>${KONT[k]}</span><small>${n} / ${kontinenti[k].length}</small><i style="--u:${n / kontinenti[k].length}"></i></a>`).join('')}</div>` : ''}
  ${rekordi.length ? `<h2>${t('Your records', 'Tvoji rekordi')}</h2><div class="rekordi">${rekordi.map(([n, m, f]) => `<a href="${esc(veza(m))}"><span class="oznaka">${n}</span><b>${esc(naziv(m))}</b><small>${esc(f(m))}</small></a>`).join('')}</div>` : ''}
  ${zelje.length ? `<h2>${t('Want to go', 'Želim ići')}</h2><ul class="popis">${zelje.slice(0, 30).map(o => red(o, true, true)).join('')}</ul>` : ''}
  ${zadnje.length ? `<h2>${t('Recently added', 'Zadnje dodano')}</h2><ul class="popis">${zadnje.slice(0, 20).map(o => red(o, true)).join('')}</ul>` : ''}${izvori()}`
}

let trazenaDrzava = ''
function popisDrzava() {
  const q = bezKvacica(trazenaDrzava.trim()), abeceda = new Intl.Collator(J)
  const html = Object.entries(KONT).map(([kont, ime]) => {
    const l = kontinenti[kont].filter(k => !q || [drzava(k), engleski.of(k)].some(i => (' ' + bezKvacica(i)).includes(' ' + q))).sort((a, b) => abeceda.compare(drzava(a), drzava(b)))
    return l.length ? `<section id="k${kont}"><h2>${ime}<small data-kont="${kont}"></small></h2><ul class="popis drzave">${l.map(k => red({id: 'c' + k, ime: drzava(k), k})).join('')}</ul></section>` : ''
  }).join('')
  return html || `<p class="pod" style="padding:16px 0">${t('No country by that name.', 'Nema države s tim imenom.')}</p>`
}
function zbrojKontinenata() {
  for (const e of document.querySelectorAll('[data-kont]')) { const l = kontinenti[e.dataset.kont]; brojcanik(e, 'k' + e.dataset.kont, `${l.filter(k => je('c' + k)).length} / ${l.length}`) }
  brojcanik($('#brojDrzava'), 'drzave', String(sve('c').length))
}
function oDrzavama() {
  setTimeout(zbrojKontinenata)
  return `<p class="eyebrow">${t('Countries', 'Države')}</p><h1>${t('Where have <em>you been?</em>', 'Gdje si <em>već bio?</em>')}</h1>${jezicci()}
  <p class="pod">${t('Visited', 'Posjećeno')}: <b id="brojDrzava"></b> / ${svihDrzava}. ${t('Tap the circle to tick, the name to open.', 'Krug označava, ime otvara državu.')}</p>
  <input id="nadiDrzavu" class="pretraga" type="search" value="${esc(trazenaDrzava)}" placeholder="${t('Find a country', 'Nađi državu')}" aria-label="${t('Find a country', 'Nađi državu')}" autocomplete="off">
  <div id="sveDrzave">${popisDrzava()}</div>`
}

// mala skica rute od stanica, bez karte
function skica(s) {
  if (s.length < 2) return `<span class="skica">${ikona.vlak}</span>`
  const k = Math.cos(s[0].y * Math.PI / 180), X = s.map(m => m.x * k), Y = s.map(m => -m.y), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, h = Math.max(...Y) - y0, z = 44 / Math.max(w, h, .001)
  const T = X.map((x, i) => [10 + (44 - w * z) / 2 + (x - x0) * z, 10 + (44 - h * z) / 2 + (Y[i] - y0) * z].map(n => n.toFixed(1)))
  return `<svg class="skica" viewBox="0 0 64 64" aria-hidden="true"><polyline points="${T.map(p => p.join()).join(' ')}"/>${T.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/>`).join('')}</svg>`
}
const imePuta = p => p.ime || (p.stanice.length ? p.stanice.length > 1 ? `${naziv(p.stanice[0])} – ${naziv(p.stanice.at(-1))}` : naziv(p.stanice[0]) : t('New trip', 'Novo putovanje'))
const godina = p => p && (p.od || p.do || '').slice(0, 4)
function oPutovanjima() {
  const l = putovanja()
  return `<p class="eyebrow">${t('Trips', 'Putovanja')}</p><h1>${t('Every road <em>has a story</em>', 'Svaki put <em>ima priču</em>')}</h1>${jezicci()}
  ${l.length ? '' : `<p class="pod">${t('String places together and see the route on the map, with real railway lines between them.', 'Poveži mjesta i vidi rutu na karti, po pravim prugama između njih.')}</p>`}
  <button class="cta" data-a="novoPutovanje" style="margin:18px 0 8px">${ikona.plus}${t('New trip', 'Novo putovanje')}</button>
  <ul class="popis putovanja">${l.map((p, i) => `${godina(p) !== godina(l[i - 1]) ? `<li class="godina"><h2>${godina(p) || t('No date', 'Bez datuma')}</h2></li>` : ''}<li><a href="#${p.id}">${skica(p.stanice)}<span><b>${esc(imePuta(p))}</b><small>${[razdoblje(p), brojStanica(p.stanice.length)].filter(Boolean).join(' · ')}</small></span></a></li>`).join('')}</ul>${izvori()}`
}

const NACINI = {vlak: t('Train', 'Vlak'), auto: t('Car or bus', 'Auto ili bus'), avion: t('Plane', 'Avion'), brod: t('Boat', 'Brod')}
function oPutovanju() {
  const p = gdje.put, s = p.stanice
  return vrh('trips', razdoblje(p) || t('Trip', 'Putovanje')) + `
  <input class="naslov" data-put="ime" value="${esc(p.ime || '')}" placeholder="${esc(imePuta(p))}" aria-label="${t('Trip name', 'Ime putovanja')}" maxlength="120">
  ${s.length ? `<div class="tri put"><div><span class="oznaka">${t('Distance', 'Duljina')}</span><b id="ukupno">${s.length > 1 ? zadnje['km' + p.id] || '…' : '0 km'}</b></div><div><span class="oznaka">${t('Stops', 'Stanice')}</span><b>${s.length}</b></div><div><span class="oznaka">${t('Countries', 'Države')}</span><b>${new Set(s.map(m => m.k)).size}</b></div></div>` : `<p class="pod" style="margin:14px 0 18px">${t('Add places in the order you visited them. Trains follow real railway lines, and you can switch each leg to car, plane or boat.', 'Dodaj mjesta redom kojim si ih obišao. Vlak ide po pravim prugama, a svaku dionicu možeš prebaciti na auto, avion ili brod.')}</p>`}
  <ol class="stanice">${s.map((m, i) => `${i ? `<li class="dionica" data-f="d${m.id}" data-tip="${m.kako}"><label>${ikona[m.kako]}<select data-kako="${i}" aria-label="${t('How do you travel', 'Kako putuješ')}">${Object.entries(NACINI).map(([k, n]) => `<option value="${k}"${k === m.kako ? ' selected' : ''}>${n}</option>`).join('')}</select></label><span data-dionica="${i}">${kmDionice[kljucDionice(s[i - 1], m)] || '…'}</span>${m.kako === 'vlak' ? `<a class="veza" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=transit&origin=${s[i - 1].y},${s[i - 1].x}&destination=${m.y},${m.x}">${t('Timetable', 'Vozni red')}</a>` : ''}</li>` : ''}
    <li class="stanica" data-f="${m.id}"><i>${i + 1}</i><a href="${esc(veza({...m, puna: true}))}"><b>${esc(naziv(m))}</b><small>${zastava(m.k)} ${esc(drzava(m.k))}${je(m.id) ? ' · ' + t('Visited', 'Posjećeno') : ''}</small></a>${i ? `<button data-a="gore" data-i="${i}" aria-label="${t('Move up', 'Pomakni gore')}: ${esc(naziv(m))}">${ikona.gore}</button>` : ''}<button data-a="makniStanicu" data-i="${i}" aria-label="${t('Remove', 'Makni')}: ${esc(naziv(m))}">${ikona.makni}</button></li>`).join('')}</ol>
  <button class="cta" data-a="dodajStanicu">${ikona.plus}${s.length ? t('Add a stop', 'Dodaj stanicu') : t('Add the first stop', 'Dodaj prvu stanicu')}</button>
  ${s.length > 1 ? `<button class="drugi sirok" data-a="slikaPuta">${ikona.dijeli}${t('Share as a picture', 'Podijeli kao sliku')}</button>` : ''}
  ${s.some(m => !je(m.id)) ? `<button class="drugi sirok" data-a="svePosjeceno">${ikona.kvaka}${t('Mark all stops as visited', 'Označi sve stanice kao posjećene')}</button>` : ''}
  ${s.length ? `<div class="datumi"><label class="polje"><span class="oznaka">${t('From', 'Od')}</span><input type="date" data-put="od" value="${esc(p.od || '')}"></label><label class="polje"><span class="oznaka">${t('To', 'Do')}</span><input type="date" data-put="do" value="${esc(p.do || '')}"></label></div>
  <label class="polje"><span class="oznaka">${t('Story', 'Priča')}</span><textarea data-put="biljeska" maxlength="4000" placeholder="${t('What was this trip like?', 'Kakvo je bilo ovo putovanje?')}">${esc(p.biljeska || '')}</textarea></label>
  <a class="cta gotovo" href="#trips">${t('Done', 'Gotovo')}</a>${spremljeno()}` : ''}
  <button class="opasno" data-a="obrisiPutovanje">${t('Delete trip', 'Obriši putovanje')}</button>${izvori()}`
}

// luk najkraćeg puta preko kugle, da avion na karti ne ide ravnom crtom
function luk(a, b) {
  const R = Math.PI / 180, v = ([x, y]) => [Math.cos(y * R) * Math.cos(x * R), Math.cos(y * R) * Math.sin(x * R), Math.sin(y * R)], A = v(a), C = v(b)
  const kut = Math.acos(Math.max(-1, Math.min(1, A[0] * C[0] + A[1] * C[1] + A[2] * C[2])))
  if (kut < .001) return [a, b]
  let prije = a[0]
  return Array.from({length: 65}, (_, i) => {
    const f = i / 64, p = Math.sin((1 - f) * kut) / Math.sin(kut), q = Math.sin(f * kut) / Math.sin(kut), [x, y, z] = [0, 1, 2].map(j => p * A[j] + q * C[j])
    let l = Math.atan2(y, x) / R
    while (l - prije > 180) l -= 360
    while (l - prije < -180) l += 360
    prije = l
    return [l, Math.atan2(z, Math.hypot(x, y)) / R]
  })
}
async function dionica(a, b) {
  const p = [a.x, a.y], q = [b.x, b.y]
  if (b.kako === 'vlak') { const r = await vlakom(p, q); if (r) return {...r, tip: 'vlak'} }
  return {km: Math.round(razmak(p, q)), linija: luk(p, q), tip: b.kako === 'vlak' ? 'nema' : b.kako}
}
let zadnjiPut = '', okvirPuta
const uklopiPut = duration => karta.flyTo({...kadar(okvirPuta), padding: odmak(), duration})
// izračunate duljine ostaju ispisane dok se put ponovno računa
const kmDionice = {}, kljucDionice = (a, b) => a.id + b.id + b.kako
async function racunajPut() {
  const p = gdje.put, s = p.stanice
  let dijelovi
  try { dijelovi = await Promise.all(s.slice(1).map((m, i) => dionica(s[i], m))) } catch (e) { console.warn(e); return javi(t('Could not load the railway map. Check your connection.', 'Mreža pruga se nije učitala. Provjeri internet.')) }
  if (gdje.put !== p || s !== p.stanice) return
  dijelovi.forEach((d, i) => {
    const e = document.querySelector(`[data-dionica="${i + 1}"]`)
    if (e) e.textContent = kmDionice[kljucDionice(s[i], s[i + 1])] = d.tip === 'vlak' ? `≈ ${broj(d.km)} km` : d.tip === 'nema' ? t('No railway found, straight line', 'Nema pruge, zračna linija') + ` ${broj(d.km)} km` : `${broj(d.km)} km ` + t('straight line', 'zračno')
  })
  if ($('#ukupno')) brojcanik($('#ukupno'), 'km' + p.id, `${broj(dijelovi.reduce((z, d) => z + d.km, 0))} km`)
  crtajPut(dijelovi, s)
  // pogled se pomiče samo kad se promijene stanice
  const potpis = p.id + s.map(m => m.id).join()
  if (s.length && potpis !== zadnjiPut) {
    const T = [...s.map(m => [m.x, m.y]), ...dijelovi.flatMap(d => d.linija)], X = T.map(q => q[0]), Y = T.map(q => q[1]), rub = .15 + (Math.max(...X) - Math.min(...X)) * .18   // mjesta i za imena uz rub
    okvirPuta = [Math.min(...X) - rub, Math.min(...Y) - rub, Math.max(...X) + rub, Math.max(...Y) + rub]
    uklopiPut(1600)
  }
  zadnjiPut = potpis
}
let voznja = 0
function crtajPut(dijelovi, s = []) {
  cancelAnimationFrame(voznja)
  if (!karta.getSource('put')) return
  crtajMjesta()
  if (!s.length) { zadnjiPut = ''; okvirPuta = null }
  karta.getSource('put').setData({type: 'FeatureCollection', features: [
    ...dijelovi.map(d => ({type: 'Feature', geometry: {type: 'LineString', coordinates: d.linija}, properties: {tip: d.tip}})),
    ...s.map((m, i) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [m.x, m.y]}, properties: {br: String(i + 1), ime: naziv(m)}}))]})
  const T = dijelovi.flatMap(d => d.linija), L = [0]
  T.slice(1).forEach((q, i) => L.push(L[i] + razmak(T[i], q)))
  const cijeli = L.at(-1), izvor = karta.getSource('vozilo')
  izvor.setData(prazno)
  if (T.length < 2 || !cijeli) return
  // točka tri puta prođe rutu pa nestane, da karta ne troši bateriju
  const trajanje = 5000 + 1500 * dijelovi.length, od = performance.now()
  let i = 0, prije = 0
  const korak = sad => {
    if (sad - od > 3 * (trajanje + 1200)) return izvor.setData(prazno)
    voznja = requestAnimationFrame(korak)
    if (sad - prije < 33) return
    prije = sad
    const f = Math.min(1, ((sad - od) % (trajanje + 1200)) / trajanje), d = cijeli * (f < .5 ? 2 * f * f : 1 - (2 - 2 * f) ** 2 / 2)
    if (d < L[i]) i = 0
    while (i < L.length - 2 && L[i + 1] < d) i++
    const u = (d - L[i]) / (L[i + 1] - L[i] || 1), [a, b] = [T[i], T[i + 1]]
    izvor.setData({type: 'Point', coordinates: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]})
  }
  voznja = requestAnimationFrame(korak)
}
function novoPutovanje(m) {
  const id = 'p' + Math.floor(Date.now() / 1000)
  oznake[id] = {id, ime: '', stanice: [], kad: Date.now()}
  if (m) dodajStanicu(oznake[id], m); else spremi(id)
  location.hash = id
}
function dodajStanicu(p, m) {
  if (p.stanice.length >= 60) return javi(t('A trip can have up to 60 stops.', 'Putovanje može imati najviše 60 stanica.'))
  const {id, ime, k, x, y, hr} = m, zadnja = p.stanice.at(-1)
  p.stanice = [...p.stanice, {id, ime, k, x, y, n: m.n || 0, ...hr && {hr}, kako: zadnja && razmak([zadnja.x, zadnja.y], [x, y]) > 1500 ? 'avion' : 'vlak'}]
  spremi(p.id)
  if (gdje.put === p) crtajKarticu(true)
}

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
  <div id="opis" data-f="opis">${kostur}</div>${izvori()}`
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
  return `<div class="heroj" id="heroj">` + vrh(m.k, `${znam(m) ? t('Sight', 'Znamenitost') : m.id[0] === 'v' ? t('Peak', 'Vrh') : m.gl ? t('Capital', 'Glavni grad') : m.n >= 10000 ? t('City', 'Grad') : t('Place', 'Mjesto')} · ${esc(drzava(m.k))}`) + `
  <h1>${esc(naziv(m))}</h1></div><p class="pod">${opis(m)}</p>
  ${radnje(m.id)}
  <button class="vise uputovanje" data-a="uPutovanje">${ikona.plus}${t('Add to a trip', 'Dodaj u putovanje')}</button>
  ${putovanja().filter(p => p.stanice.some(s => s.id === m.id)).slice(0, 5).map(p => `<a class="uputu" href="#${p.id}">${ikona.vlak}<span>${t('Part of the trip', 'Dio putovanja')} <b>${esc(imePuta(p))}</b></span></a>`).join('')}
  ${je(m.id) ? `<div data-f="tvoje" style="margin-top:22px"><p class="oznaka" id="ocj">${t('Your rating', 'Tvoja ocjena')}</p>
    <div class="zvjezdice" role="group" aria-labelledby="ocj">${[1, 2, 3, 4, 5].map(i => `<button data-a="ocjena" data-s="${i}" class="${i <= (o.ocjena || 0) ? 'puna' : ''}" aria-label="${t(`Rate ${i} out of 5`, `Ocjena ${i} od 5`)}" aria-pressed="${i === o.ocjena}">${ikona.zvijezda}</button>`).join('')}</div>
    <label class="polje"><span class="oznaka">${t('When', 'Kada')}</span><input type="date" data-p="datum" value="${esc(o.datum || '')}" max="${new Date().toLocaleDateString('sv')}"></label>
    <label class="polje"><span class="oznaka">${t('Your experience', 'Doživljaj')}</span><textarea data-p="biljeska" maxlength="4000" placeholder="${t('What do you remember most?', 'Što ti je ostalo u sjećanju?')}">${esc(o.biljeska || '')}</textarea></label>${spremljeno()}</div>` : ''}
  <div id="znamenitosti" data-f="znam"></div>
  <div id="opis" data-f="opis">${kostur}</div>${izvori()}`
}
const kilometri = linije => linije.reduce((s, l) => s + l.slice(1).reduce((t, [x, y], i) => {
  const [a, b] = l[i], r = Math.PI / 180
  return t + 6371 * Math.hypot((x - a) * r * Math.cos((y + b) / 2 * r), (y - b) * r)
}, 0), 0)

let zadnjiPogled = -1, nacrtano = ''
function crtajKarticu(mirno) {
  const s = $('#sadrzaj'), sto = gdje.m?.id || gdje.k || gdje.put?.id || gdje.pogled, isto = mirno && nacrtano === sto
  const pogled = gdje.k || gdje.put ? -1 : POGLEDI.indexOf(gdje.pogled || ''), smjer = !mirno && pogled >= 0 && zadnjiPogled >= 0 ? Math.sign(pogled - zadnjiPogled) : 0
  // isto mjesto se ne učitava ponovno: slika, opis i dojmovi ostaju gdje jesu
  const prije = isto ? polozaji(s) : null, navPrije = smjer && s.querySelector('.jezicci').getBoundingClientRect().top, ostaje = isto ? ['#znamenitosti', '#opis', '#heroj'].map(q => s.querySelector(q)).filter(Boolean) : []
  const traka = s.querySelector('.traka')?.scrollLeft
  nacrtano = sto
  s.classList.toggle('mirno', !!mirno)
  s.classList.toggle('sklizni', !!smjer)
  s.style.setProperty('--smjer', smjer)
  s.innerHTML = gdje.m ? oMjestu() : gdje.k ? oDrzavi() : ({countries: oDrzavama, trips: oPutovanjima, put: oPutovanju}[gdje.pogled] || pocetna)()
  for (const e of ostaje) s.querySelector('#' + e.id)?.replaceWith(e)
  if (isto && traka) s.querySelector('.traka').scrollLeft = traka
  if (!mirno) s.scrollTop = 0
  if (smjer) s.style.setProperty('--dy', navPrije - s.querySelector('.jezicci').getBoundingClientRect().top + 'px')
  const h = s.querySelector('h1,.naslov')
  viri = Math.round(h.offsetTop + h.offsetHeight + 14)
  $('#list').style.setProperty('--viri', viri + 'px')
  if (gdje.k && !isto) dopuni(gdje.m || otvoreno())
  if (gdje.pogled === 'put') racunajPut()
  for (const e of s.querySelectorAll('[data-b]')) brojcanik(e, e.dataset.b)
  if (prije) preslozi(s, prije)
  if (pogled >= 0) klizac(s.querySelector('.jezicci'), zadnjiPogled, pogled)
  zadnjiPogled = pogled
  if (!mirno && !smjer) redom(s.querySelectorAll('.cipovi>*,.tri>*,.rekordi>*'))
}
// informacije i tuđi dojmovi stižu naknadno, kartica ih ne čeka
const jeOtvoreno = m => (gdje.m || (gdje.k && otvoreno()))?.id === m.id
async function dopuni(m) {
  if (gdje.m && !znam(m)) znamenitosti({...m, ime: naziv(m)}).then(z => {
    if (!z.length || !jeOtvoreno(m)) return
    const prvi = !gdje.znam
    gdje.znam = z.map(x => ({id: 'g8' + String(x.broj).padStart(11, '0'), ime: x.ime, k: m.k, x: x.x, y: x.y, n: 0, gl: 0, puna: true}))
    $('#znamenitosti').innerHTML = `<h2>${t('Sights nearby', 'Znamenitosti u blizini')}</h2><div class="traka">${z.map((x, i) => `<a href="${esc(veza(gdje.znam[i]))}"><img src="${esc(x.slika)}" alt="" loading="lazy"><b>${esc(x.ime)}</b>${je(gdje.znam[i].id) ? `<i>${ikona.kvaka}</i>` : ''}</a>`).join('')}</div>`
    redom($('#znamenitosti .traka').children, 60)
    if (prvi) crtajMjesta()
  }, e => console.warn(e))
  const d = await podaciOMjestu(m)
  if (!jeOtvoreno(m)) return
  const naslovna = gdje.m && slika(d.w)
  if (naslovna && !$('#heroj').classList.contains('sa')) { $('#heroj').insertAdjacentHTML('afterbegin', naslovna); $('#heroj').classList.add('sa') }
  $('#opis').innerHTML = crtajOpis(d, {...m, ime: naziv(m)}, drzava(m.k), !naslovna)
}

/* ---------- kretanje: adresa #SI/g3196359 određuje što je otvoreno ---------- */
// prvi dolazak u ovoj kartici preglednika: let iz svemira do Europe
function dolazak(cilj) {
  let bio
  try { bio = sessionStorage.stigao; sessionStorage.stigao = 1 } catch {}
  if (bio) return karta.jumpTo(cilj)
  karta.jumpTo({center: [cilj.center[0] - 55, 18], zoom: Math.min(cilj.zoom - 1.6, .9), padding: cilj.padding})
  setTimeout(() => { if (!gdje.k && !karta.isMoving()) karta.flyTo({...cilj, duration: 3200, curve: 1.1}) }, 700)
}
const EUROPA = [-10.5, 35.5, 30, 61]
let prvi = true, sKarte = false   // sKarte: dodir na karti ne pomiče pogled ako je već bliže, a dodir na more nikad
function izAdrese(k, id, xyn, ime) {
  if (!/^[gv]\d{1,12}$/.test(id) || !ime) return
  const [x, y, n] = xyn.split(',').map(Number)
  if (!(Math.abs(x) <= 180 && Math.abs(y) <= 90 && n >= 0 && n < 1e9)) return
  try { return {id, k, x, y, n, gl: 0, ime: decodeURIComponent(ime).slice(0, 200), puna: true} } catch {}
}
// na mobitelu je kartica na početku spuštena, da karta bude u sredini ekrana
const skupi = da => { if ($('#list').classList.toggle('mala', da)) $('#sadrzaj').scrollTop = 0; if (gdje.pogled === 'put') setTimeout(() => okvirPuta && uklopiPut(900), 460) }
const spusti = da => skupi(!!da && !racunalo.matches && !polozen.matches)
async function otvori() {
  const adresa = location.hash, [k, id, xyn, ime] = adresa.slice(1).split('/')
  const ostani = sKarte
  sKarte = false
  const staro = gdje
  // prazno putovanje se ne čuva kad ga napustiš
  const p = staro.put
  if (p && p.id !== k && oznake[p.id] && !p.stanice.length && !p.ime) { delete oznake[p.id]; spremi(p.id) }
  if ($('#trazilica').open) $('#trazilica').close()
  if (!k || !okviri[k]) {
    const put = oznake[k]?.id[0] === 'p' && oznake[k]
    gdje = put ? {pogled: 'put', put} : {pogled: ['countries', 'trips'].includes(k) ? k : ''}
    crtajKarticu()
    // kad mijenjaš kartice na početnoj, visina ostaje kakva je bila
    if (put || k) spusti(false); else if (staro.k || prvi) spusti(true)
    if (staro.k) crtajDrzavu()
    if (!put) crtajPut([])
    if (put) { prvi = false; return }
    if (!prvi && !staro.k && staro.pogled !== 'put') return
    const cilj = {...kadar(EUROPA), padding: odmak()}
    if (prvi) dolazak(cilj); else if (!ostani) karta.flyTo({...cilj, center: [karta.getCenter().lng, Math.max(-45, Math.min(cilj.center[1], karta.getCenter().lat))], duration: 1800})
  } else {
    let d
    try { d = await podaci(k) } catch { javi(t('Could not load the data. Check your connection and try again.', 'Podaci se nisu učitali. Provjeri internet i pokušaj ponovno.')); if (!staro.k) location.hash = ''; return }
    if (location.hash !== adresa) return   // u međuvremenu je otvoreno nešto drugo
    const m = id && (d.g.find(x => x.id === id) || d.v.find(x => x.id === id) || oznake[id] || izAdrese(k, id, xyn || '', ime))
    gdje = {k, d, id, m}
    crtajPut([])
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
    const z = gdje.znam?.find(x => x.id === f.properties.id)
    if (k) location.hash = z ? veza(z) : f.layer.id === 'mjesta' ? `${k}/${f.properties.id}` : veza(izOsm(f, k))
    return
  }
  if (gdje.pogled === 'put') return spusti(true)
  const k = kod(e.point)
  // granice država su grublje od obale, pa izbliza o moru odlučuje karta voda; jezero nije more
  const more = karta.queryRenderedFeatures(e.point, {layers: ['voda']}).some(v => v.properties.class === 'ocean') || (!k && karta.getZoom() < 5)
  if (gdje.k && more) { sKarte = true; location.hash = '' }
  else if (k && k !== gdje.k) { sKarte = true; location.hash = k }
  else if (gdje.k) spusti(true)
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
const nadi = id => id[0] === 'c' ? {id, ime: drzava(id.slice(1)), k: id.slice(1)} : oznake[id] || gdje.d?.[id[0]]?.find(m => m.id === id)
const otvoreno = () => gdje.m || {id: 'c' + gdje.k, ime: drzava(gdje.k), k: gdje.k, en: engleski.of(gdje.k)}
function promijeni(stanje, e) {
  const m = otvoreno(), g = $('.radnje .cta'), prije = lice(g), bio = je(m.id), zeli = je(m.id, 'zelim')
  oznaci(m, stanje)
  if (je(m.id) === bio && je(m.id, 'zelim') === zeli) return   // predomislio se u pitanju za brisanje
  crtajKarticu(true)
  if (je(m.id) !== bio) { potvrdi($('.radnje .cta'), prije, stanje === 'bio' && e); proslavi(m) }
  if (je(m.id, 'zelim') !== zeli) odskoci($('.radnje .drugi svg'))
}
const radnja = {
  trazi: otvoriTrazilicu,
  natrag: b => { location.hash = b.dataset.kamo },
  bio: (b, e) => promijeni('bio', e),
  zelim: (b, e) => promijeni('zelim', e),
  kv: b => {
    const m = nadi(b.dataset.id)
    oznaci(m, 'bio')
    b.classList.toggle('crta', je(m.id))
    if (gdje.k || gdje.pogled === 'countries') b.setAttribute('aria-pressed', je(m.id)); else crtajKarticu(true)
    if (gdje.pogled === 'countries') zbrojKontinenata()
    proslavi(m)
  },
  samo: b => { samo = samo === b.dataset.s ? '' : b.dataset.s; koliko = 30; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x.dataset.s === samo); crtajPopis(); redom($('#lista').querySelectorAll('li')) },
  cijelo: b => { const cijelo = b.parentNode.previousElementSibling.classList.toggle('cijelo'); b.setAttribute('aria-expanded', cijelo); b.textContent = cijelo ? t('Show less', 'Prikaži manje') : t('Read more', 'Pročitaj više') },
  jezik: () => { try { localStorage.jezik = t('hr', 'en') } catch { return } location.reload() },
  sloj: b => { slojevi[b.dataset.s] = !slojevi[b.dataset.s]; b.setAttribute('aria-pressed', slojevi[b.dataset.s]); crtajSlojeve(); crtajMjesta() },
  kartica: b => { const prije = kartica; kartica = b.dataset.s; koliko = 30; b.parentNode.className = 'izbor ' + kartica; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); if (prije !== kartica) klizac(b.parentNode, +(prije === 'v'), +(kartica === 'v')); crtajPopis(); redom($('#lista').querySelectorAll('li')) },
  vise: () => { koliko += 60; crtajPopis() },
  ocjena: b => { const o = oznake[gdje.m.id], n = +b.dataset.s, staro = o.ocjena || 0; o.ocjena = staro === n ? 0 : n; spremi(o.id); crtajKarticu(true); document.querySelectorAll('.zvjezdice .puna').forEach((z, i) => { if (i >= staro) setTimeout(odskoci, 55 * (i - staro), z.firstChild) }) },
  tema: b => {
    const nova = B.svijetla ? 'sumrak' : 'fjord'
    try { localStorage.izgled = nova } catch {}
    razlij(b, () => {
      postaviTemu(nova)
      for (const l of stil().layers) for (const [p, v] of Object.entries(l.paint)) karta.setPaintProperty(l.id, p, v)
      ikonice()
      karta.redraw()
      gumbTeme()
      b.firstChild.animate([{transform: 'rotate(-90deg) scale(.3)'}, {transform: 'none'}], {duration: 700, easing: 'cubic-bezier(.2,.9,.2,1)'})
    })
  },
  novoPutovanje: () => novoPutovanje(),
  dodajStanicu: () => { zaPut = gdje.put; otvoriTrazilicu() },
  makniStanicu: b => { gdje.put.stanice = gdje.put.stanice.filter((_, i) => i !== +b.dataset.i); spremi(gdje.put.id); crtajKarticu(true) },
  gore: b => { const i = +b.dataset.i, s = [...gdje.put.stanice]; [s[i - 1], s[i]] = [{...s[i], kako: s[i - 1].kako}, {...s[i - 1], kako: s[i].kako}]; gdje.put.stanice = s; spremi(gdje.put.id); crtajKarticu(true) },
  svePosjeceno: () => { for (const {kako, ...m} of gdje.put.stanice) if (!je(m.id)) oznaci({...m, gl: 0}, 'bio'); crtajKarticu(true) },
  obrisiPutovanje: () => {
    if (!confirm(t('Delete this trip? The places you marked stay.', 'Obrisati ovo putovanje? Označena mjesta ostaju.'))) return
    const {id} = gdje.put
    delete oznake[id]
    spremi(id)
    location.hash = 'trips'
  },
  uPutovanje: () => {
    const l = putovanja()
    if (!l.length) return novoPutovanje(gdje.m)
    $('#biraj ul').innerHTML = `<li><button data-a="uNovo"><span class="skica">${ikona.plus}</span><b>${t('New trip', 'Novo putovanje')}</b></button></li>` + l.map(p => `<li><button data-a="uOvo" data-id="${p.id}">${skica(p.stanice)}<span><b>${esc(imePuta(p))}</b><small>${brojStanica(p.stanice.length)}</small></span></button></li>`).join('')
    $('#biraj h2').textContent = t('Add to a trip', 'Dodaj u putovanje')
    $('#biraj').showModal()
    redom($('#biraj ul').children)
  },
  uNovo: () => { $('#biraj').close(); novoPutovanje(gdje.m) },
  uOvo: async b => {
    const p = oznake[b.dataset.id], m = gdje.m, prije = p.stanice.length
    for (const x of $('#biraj').querySelectorAll('ul button')) x.disabled = true
    dodajStanicu(p, m)
    if (p.stanice.length > prije) {
      await odleti($('[data-a=uPutovanje]').getBoundingClientRect(), b.querySelector('.skica'), ikona.mjesto)
      b.querySelector('.skica').outerHTML = skica(p.stanice)
      b.querySelector('small').textContent = brojStanica(p.stanice.length)
      await cekaj(300)
    }
    const jos = $('#biraj').open
    await skupiProzor($('#biraj'))
    if (jos && gdje.m === m) location.hash = p.id
  },
  slika: () => {
    const c = sve('c')
    crtajSliku({svijet, okviri, B, javi, bio: k => je('c' + k), kutije: c.map(o => okviri[o.k]).filter(Boolean), mjesta: [...sve('g'), ...sve('v')],
      naslov: [t('The whole world,', 'Cijeli svijet,'), t('my footprints', 'moji tragovi')], brojke: [[c.length, t('Countries', 'Države')], [sve('g').length, t('Places', 'Mjesta')], [sve('v').length, t('Peaks', 'Vrhovi')]],
      popis: c.map(o => drzava(o.k)).sort(new Intl.Collator(J).compare)})
  },
  slikaPuta: async () => {
    const p = gdje.put, s = p.stanice, dijelovi = await Promise.all(s.slice(1).map((m, i) => dionica(s[i], m))).catch(() => [])
    crtajSliku({svijet, okviri, B, javi, bio: () => false, kutije: [], mjesta: s.map(m => ({...m, natpis: naziv(m)})), rute: dijelovi, naslov: [imePuta(p), razdoblje(p) || (p.ime ? `${naziv(s[0])} – ${naziv(s.at(-1))}` : '')],
      brojke: [[broj(dijelovi.reduce((z, d) => z + d.km, 0)), t('Kilometres', 'Kilometara')], [s.length, t('Stops', 'Stanice')], [new Set(s.map(m => m.k)).size, t('Countries', 'Države')]], popis: s.map(naziv)})
  },
  visina: () => skupi()
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) radnja[b.dataset.a](b, e) })
$('#sadrzaj').addEventListener('input', e => {
  if (e.target.id === 'filtar') { filtar = e.target.value; koliko = 30; return crtajPopis() }
  if (e.target.id === 'nadiDrzavu') { trazenaDrzava = e.target.value; return $('#sveDrzave').innerHTML = popisDrzava(), zbrojKontinenata() }
  if (e.target.dataset.put) { gdje.put[e.target.dataset.put] = e.target.value; return spremi(gdje.put.id) }
  const p = e.target.dataset.p
  if (p && oznake[gdje.m?.id]) { oznake[gdje.m.id][p] = e.target.value; spremi(gdje.m.id) }
})
$('#sadrzaj').addEventListener('click', e => {
  const k = e.target.closest('a[data-kamo]')?.dataset.kamo
  if (k) setTimeout(() => { trazenaDrzava = ''; $('#sveDrzave').innerHTML = popisDrzava(); zbrojKontinenata(); $('#k' + k).scrollIntoView() }, 60)
})
// slika koja se ne učita ne smije ostaviti praznu rupu
$('#sadrzaj').addEventListener('error', e => { if (e.target.tagName === 'IMG') { e.target.closest('.sa')?.classList.remove('sa'); (e.target.closest('.slika') || e.target).remove() } }, true)
$('#sadrzaj').addEventListener('change', e => {
  if (e.target.dataset.kako) { gdje.put.stanice[e.target.dataset.kako].kako = e.target.value; spremi(gdje.put.id); crtajKarticu(true) }
})
// slika se pri zatvaranju usisa natrag u gumb za dijeljenje
function zatvoriSliku() {
  const d = $('#slikaProzor'), i = d.querySelector('img'), g = $('[data-a=slika],[data-a=slikaPuta]')
  if (i && g) vratiSliku(i, g)
  d.close()
}
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-zatvori]')) d.id === 'slikaProzor' ? zatvoriSliku() : d.close() })
$('#slikaProzor').addEventListener('cancel', e => { e.preventDefault(); zatvoriSliku() })
// kartica se povlači bilo gdje: prema dolje kad je sadržaj na vrhu, prema gore kad je spuštena
{
  const l = $('#list'), s = $('#sadrzaj')
  let y0 = null, x0, mala, vuce, pomak, prije
  l.addEventListener('touchstart', e => {
    y0 = racunalo.matches || polozen.matches || e.touches.length > 1 || e.target.closest('textarea,.traka') && !l.classList.contains('mala') ? null : e.touches[0].clientY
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
      if (Math.abs(pomak) > (brzo ? 20 : 70)) skupi(pomak > 0)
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
// domaća imena većih gradova (Roma, Wien), jedna mala datoteka
let domaca
const dio = async s => (await Promise.all([dioSvijeta(s), domaca ??= json('data/domaca.json').then(uRetke).catch(() => { domaca = null; return [] })])).flat()
const uRetke = r => r.map(([vrsta, id, ime, k, x, y, n, hr, drugo]) => {
  const m = {id: vrsta + id, ime, k, x, y, n, gl: 0, puna: true, ...hr && {hr}}
  return {m, imena: [ime, hr, drugo].filter(Boolean).map(bezKvacica)}
})
const dioSvijeta = s => dijelovi[s] ??= json(`data/t/${s}.json`).then(uRetke, e => { if (e.message.endsWith(' 404')) return []; delete dijelovi[s]; throw e })
const drzave = Object.keys(okviri).map(k => ({m: {id: 'c' + k, ime: drzava(k), k}, imena: [...new Set([drzava(k), engleski.of(k)])].map(bezKvacica)}))
let zaPut = null, nadeni = new Map()   // zaPut: putovanje kojem se traži nova stanica
function otvoriTrazilicu() {
  $('#trazilica').showModal()
  $('#upit').value = ''
  $('#nadeno').innerHTML = ''
  crtajCip()
  $('#upit').focus()
  rasiri($('#trazilica'), $('.gumbi [data-a=trazi]'))
}
// dok se dodaju stanice, iznad rezultata piše u koje putovanje idu
function crtajCip() {
  $('#cip').hidden = !zaPut
  if (zaPut) $('#cip').innerHTML = `<i>${zadnje.cip = String(zaPut.stanice.length)}</i><b>${esc(imePuta(zaPut))}</b>`
}
const zatvoriTrazilicu = () => skupiProzor($('#trazilica'), $('.gumbi [data-a=trazi]'))
$('#trazilica').addEventListener('cancel', e => { e.preventDefault(); zatvoriTrazilicu() })
// veća i bliža mjesta idu prva; blizina se mjeri od zadnje stanice ili od sredine karte. Vrh od 2500 m vrijedi kao grad od 50.0
function tezina(m) {
  if (m.id[0] === 'c') return 99
  const z = zaPut?.stanice.at(-1), c = karta.getCenter()
  return Math.log10(m.n * (m.id[0] === 'v' ? 20 : 1) + 1) - Math.min(razmak(z ? [z.x, z.y] : [c.lng, c.lat], [m.x, m.y]), 2000) / 1000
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
  for (const r of [...zaPut ? [] : drzave, ...popis]) { const o = ocjena(r); if (o < 9 && !(svi.get(r.m.id)?.[0] <= o)) svi.set(r.m.id, [o - (r.m.k === gdje.k ? .5 : 0), r.m]) }
  const r = [...svi.values()].map(([o, m]) => [o, m, tezina(m)]).sort((a, b) => a[0] - b[0] || b[2] - a[2]).slice(0, 30)
  nadeni = new Map(r.map(([, m]) => [m.id, m]))
  $('#nadeno').innerHTML = r.map(([, m]) => red(m, true, true)).join('') || `<li class="pod" style="padding:16px 0">${t('No results. Check the spelling, or open the country and tap the place on the map.', 'Nema rezultata. Provjeri ime ili otvori državu i dodirni mjesto na karti.')}</li>`
}
$('#upit').addEventListener('input', trazi)
$('#trazilica form').addEventListener('submit', e => {
  e.preventDefault()
  if (e.submitter) return zatvoriTrazilicu()
  $('#nadeno a')?.click()
})
$('#trazilica').addEventListener('close', () => { zaPut = null })
$('#trazilica').addEventListener('click', e => {
  const a = e.target.closest('a[data-id]')
  if (a && zaPut) {
    // prozor ostaje otvoren, da se stanice dodaju jedna za drugom
    e.preventDefault()
    const m = nadeni.get(a.dataset.id), od = a.querySelector('b').getBoundingClientRect(), prije = zaPut.stanice.length
    dodajStanicu(zaPut, m)
    if (zaPut.stanice.length === prije) return
    odleti({left: od.left, top: od.top, width: 40, height: od.height}, $('#cip i'), ikona.mjesto).then(() => { if (zaPut) brojcanik($('#cip i'), 'cip', String(zaPut.stanice.length)) })
    $('#upit').value = ''
    $('#nadeno').innerHTML = `<li class="dodano" role="status">${ikona.kvaka}<span><b>${esc(naziv(m))}</b><small>${t('Added. Search for the next stop or close.', 'Dodano. Traži sljedeću stanicu ili zatvori.')}</small></span></li>`
    return $('#upit').focus()
  }
  if (e.target === e.currentTarget) zatvoriTrazilicu()
  else if (e.target.closest('a')) $('#trazilica').close()
})

/* ---------- početak ---------- */
function gumbTeme() {
  $('#tema').innerHTML = B.svijetla ? ikona.mjesec : ikona.sunce
  $('#tema').ariaLabel = $('#tema').title = B.svijetla ? t('Dark theme', 'Tamna tema: Sumrak') : t('Light theme', 'Svijetla tema: Fjord')
}
gumbTeme()
$('#jezik').textContent = t('HR', 'EN')
if (J === 'hr') {
  document.title = 'Mytrips | Tvoja karta putovanja'
  $('#jezik').ariaLabel = 'English'
  $('#biraj').ariaLabel = 'Dodaj u putovanje'
  $('#slikaProzor').ariaLabel = 'Slika tvoje karte'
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
    // otvoreno putovanje mora pokazivati na novi zapis, inače bi se daljnje izmjene izgubile
    if (gdje.put) {
      if (!oznake[gdje.put.id]) return location.hash = 'trips'
      if (zaPut) zaPut = oznake[gdje.put.id]
      gdje.put = oznake[gdje.put.id]
    }
    // dok pišeš doživljaj, kartica se ne crta ponovno
    if (!isto && !$('#sadrzaj').contains(document.activeElement?.closest('input,textarea'))) crtajKarticu(true)
  }
}).catch(e => console.error('prijava', e))
racunalo.addEventListener('change', () => { prvi = true; otvori() })
window.karta = karta
