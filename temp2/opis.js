// Opće informacije i tuđi dojmovi o mjestu: Wikipedija, Wikivoyage i Mangrove. Učitava se tek kad se mjesto otvori.
import {t, J} from './jezik.js?v=201'

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
const isto = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json() })
const POSEBNI = {GE: 'Georgia (country)', IE: 'Ireland'}   // naslovi koji inače vode na više značenja

async function wiki(domena, m, ime) {
  const u = new URLSearchParams({action: 'query', format: 'json', formatversion: 2, origin: '*', redirects: 1, prop: 'extracts|pageimages|info|pageprops', exintro: 1, explaintext: 1, exlimit: 10, piprop: 'thumbnail', pithumbsize: 800, inprop: 'url', ppprop: 'disambiguation'})
  if (m.x == null) u.set('titles', ime)
  else for (const [k, v] of Object.entries({generator: 'search', gsrlimit: 10, gsrsearch: `intitle:"${ime.replace(/"/g, '')}" nearcoord:20km,${m.y},${m.x}`})) u.set(k, v)
  const s = ((await json(`https://${domena}/w/api.php?${u}`)).query?.pages || []).filter(p => p.extract && !p.pageprops)
  if (m.x == null) return s[0]
  // točan naslov, pa "Rogla, Zreče" ili "Rogla (vrh)"; "Bečka opera" nije Beč
  const q = isto(ime), koliko = p => { const n = isto(p.title); return n === q ? 0 : n.startsWith(q + ',') || n.startsWith(q + ' (') ? 1 : 9 }
  return s.sort((a, b) => koliko(a) - koliko(b) || a.index - b.index).find(p => koliko(p) < 9)
}
async function recenzije(m) {
  if (m.x == null) return []
  const r = m.id[0] === 'v' ? .015 : .03, s = r / Math.max(.1, Math.cos(m.y * Math.PI / 180))
  const {reviews} = await json(`https://api.mangrove.reviews/geo?xmin=${(m.x - s).toFixed(4)}&ymin=${(m.y - r).toFixed(4)}&xmax=${(m.x + s).toFixed(4)}&ymax=${(m.y + r).toFixed(4)}`)
  return reviews.map(({payload: p}) => ({...p, opinion: String(p?.opinion || '').replace(/\|?\s*\w+:\w+=\S*$/, '').trim()})).filter(p => p.opinion.length > 20 && p.rating != null)
    .sort((a, b) => b.iat - a.iat).slice(0, 6)
    .map(p => ({ime: /[?&]q=(?!osm_)([^&]*)/.exec(p.sub)?.[1] || '', ocjena: Math.round(p.rating / 20), tekst: p.opinion.slice(0, 600), kad: p.iat}))
}

const spremnik = {}
export function podaciOMjestu(m) {
  return spremnik[m.id] ??= (async () => {
    const en = POSEBNI[m.k] && m.x == null ? POSEBNI[m.k] : m.en || m.ime, tiho = p => p.catch(e => { console.warn(e); return null })
    const hr = J === 'hr' ? tiho(wiki('hr.wikipedia.org', m, m.hr || m.ime)) : null
    const [w, v, r] = await Promise.all([hr && await hr || tiho(wiki('en.wikipedia.org', m, en)), tiho(wiki('en.wikivoyage.org', m, en)), tiho(recenzije(m))])
    if (!w && !v && !r) delete spremnik[m.id]   // bez interneta: pokušaj ponovno idući put
    return {w, v, r: r || [], greska: w === null && v === null}
  })()
}

// poznatiji članci su dulji, pa duljina članka zamjenjuje popularnost
const NIJE = /\b(village|settlement|municipality|district|quarter|football|basketball|club|school|company|war|battle|siege|treaty|massacre|naselje|općina|četvrt|škola)\b/i
const znSpremnik = {}
export function znamenitosti(m) {
  return znSpremnik[m.id] ??= (async () => {
    const trazi = async j => ((await json(`https://${j}.wikipedia.org/w/api.php?${new URLSearchParams({action: 'query', format: 'json', formatversion: 2, origin: '*', generator: 'geosearch', ggscoord: `${m.y}|${m.x}`, ggsradius: 10000, ggslimit: 50, prop: 'pageimages|description|info|coordinates', piprop: 'thumbnail', pithumbsize: 400, pilimit: 50, colimit: 50})}`)).query?.pages || [])
      .filter(p => p.coordinates && /^https:\/\/upload\.wikimedia\.org\//.test(p.thumbnail?.source || '') && !NIJE.test(p.description || '') && isto(p.title) !== isto(m.ime) && !isto(p.title).startsWith(isto(m.ime) + ','))
      .sort((a, b) => b.length - a.length).slice(0, 14).map(p => ({broj: p.pageid, ime: p.title, slika: p.thumbnail.source, x: p.coordinates[0].lon, y: p.coordinates[0].lat}))
    const l = await trazi(J)
    return l.length > 3 || J === 'en' ? l : trazi('en')
  })().catch(e => { delete znSpremnik[m.id]; throw e })
}

const odlomak = (p, izvor) => `<p class="tekst">${esc(p.extract.trim().slice(0, 1200))}</p>
  <div class="podnozje"><button class="veza" data-a="cijelo" aria-expanded="false">${t('Read more', 'Pročitaj više')}</button><a class="veza" href="${esc(p.fullurl)}" target="_blank" rel="noopener">${izvor}</a></div>`
export const slika = p => p?.thumbnail && /^https:\/\/upload\.wikimedia\.org\//.test(p.thumbnail.source) ? `<a class="slika" href="${esc(p.fullurl)}" target="_blank" rel="noopener"><img src="${esc(p.thumbnail.source)}" alt="${esc(p.title)}" loading="lazy"></a>` : ''

export const kostur = '<div class="kostur" aria-hidden="true"><i></i><i></i><i></i></div>'
export function crtajOpis({w, v, r, greska}, m, drzava, saSlikom) {
  const upit = encodeURIComponent(m.x == null ? drzava : `${m.ime}, ${drzava}`)
  const nema = greska ? t('Could not load information. Check your connection and open the place again.', 'Informacije se nisu učitale. Provjeri internet i ponovno otvori mjesto.') : t('No article about this place yet.', 'O ovom mjestu još nema članka.')
  return `<h2>${t('About', 'Općenito')}</h2>${w ? (saSlikom ? slika(w) : '') + odlomak(w, t('Wikipedia', 'Wikipedija')) : `<p class="pod">${nema}</p>`}
  ${v ? `<h2>${t('Travel guide', 'Putnički vodič')}</h2>${odlomak(v, 'Wikivoyage')}` : ''}
  <h2>${t('Reviews', 'Recenzije')}</h2>
  ${r.map(x => `<blockquote><p><b>${esc(ime(x.ime)) || t('Nearby', 'U blizini')}</b><span aria-label="${t(`${x.ocjena} out of 5`, `${x.ocjena} od 5`)}">${'★'.repeat(x.ocjena)}${'☆'.repeat(5 - x.ocjena)}</span></p><p class="tekst">${esc(x.tekst)}</p><small>Mangrove · ${new Date(x.kad * 1000).toLocaleDateString(t('en-GB', 'hr-HR'), {year: 'numeric', month: 'short'})}</small></blockquote>`).join('')}
  <p class="pod">${r.length ? t('More reviews on:', 'Više recenzija na:') : t('Read reviews on:', 'Pročitaj recenzije na:')}</p>
  <div class="cipovi">${[['Google', 'https://www.google.com/maps/search/?api=1&query='], ['Tripadvisor', 'https://www.tripadvisor.com/Search?q='], ['Reddit', 'https://www.reddit.com/search/?q=']].map(([n, u]) => `<a href="${u}${upit}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>`
}
const ime = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')) } catch { return s } }
