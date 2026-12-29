// Slika tvoje karte za dijeljenje: crta se u pregledniku, ništa se ne šalje na poslužitelj.
import {t} from './jezik.js?v=101'
const $ = s => document.querySelector(s)
const S = 1080, V = 1350, R = Math.PI / 180

// Equal Earth: cijeli svijet bez napuhanih polova
function svjetska([x, y]) {
  const p = Math.asin(Math.sqrt(3) / 2 * Math.sin(y * R)), q = p * p, z = q * q * q
  return [2 * Math.sqrt(3) * x * R * Math.cos(p) / (3 * (9 * .003796 * q * z + 7 * .000893 * z - 3 * .081106 * q + 1.340264)), -p * (1.340264 - .081106 * q + z * (.000893 + .003796 * q))]
}
const mercator = ([x, y]) => [x * R, -Math.log(Math.tan(Math.PI / 4 + Math.max(-80, Math.min(84, y)) * R / 2))]

export async function crtajSliku({svijet, okviri, oznake, B, postoji, broj, javi}) {
  const c = Object.assign(document.createElement('canvas'), {width: S, height: V}), g = c.getContext('2d')
  const serif = getComputedStyle(document.documentElement).getPropertyValue('--serif')
  await Promise.all([document.fonts.load('90px Pagella'), document.fonts.load('italic 90px Pagella'), document.fonts.load('500 30px Inter')]).catch(() => {})
  const nebo = g.createRadialGradient(S / 2, 420, 60, S / 2, 500, 1100)
  nebo.addColorStop(0, B.nebo); nebo.addColorStop(1, B.bg)
  g.fillStyle = nebo; g.fillRect(0, 0, S, V)

  const mjesta = oznake.filter(o => o.x != null && o.stanje === 'bio'), kutije = oznake.filter(o => o.id[0] === 'c' && o.stanje === 'bio').map(o => okviri[o.k]).filter(Boolean)
  const X = [...kutije.flatMap(b => [b[0], b[2]]), ...mjesta.map(m => m.x)], Y = [...kutije.flatMap(b => [b[1], b[3]]), ...mjesta.map(m => m.y)]
  const blizu = X.length && Math.max(...X) - Math.min(...X) < 75 && Math.max(...Y) - Math.min(...Y) < 45
  const okvir = {x: 60, y: 350, w: S - 120, h: blizu ? 640 : 500}, proj = blizu ? mercator : svjetska
  // barem 26° širine, da se vidi i susjedstvo
  const sredina = (l, naj) => { const a = Math.min(...l), b = Math.max(...l), s = Math.max(0, naj - (b - a)) / 2 + (b - a) * .06; return [a - s, b + s] }
  const [x0, x1] = blizu ? sredina(X, 26) : [-180, 180], [y0, y1] = blizu ? sredina(Y, 14) : [-58, 84]
  const L = proj([x0, 0])[0], D = proj([x1, 0])[0], G = proj([0, y1])[1], N = proj([0, y0])[1]
  const z = blizu ? Math.min(okvir.w / (D - L), okvir.h / (N - G)) : okvir.w / (D - L)
  const T = p => { const [x, y] = proj(p); return [okvir.x + okvir.w / 2 + (x - (L + D) / 2) * z, okvir.y + okvir.h / 2 + (y - (G + N) / 2) * z] }

  g.save()
  g.beginPath(); g.roundRect(okvir.x, okvir.y, okvir.w, okvir.h, 44)
  if (blizu) { g.fillStyle = B.more; g.fill(); g.clip() }
  g.lineJoin = 'round'
  for (const {geometry: q, properties: {k}} of svijet.features) {
    if (!blizu && k === 'AQ') continue
    g.beginPath()
    for (const p of q.type === 'Polygon' ? [q.coordinates] : q.coordinates) for (const r of p) { r.forEach((t, i) => g[i ? 'lineTo' : 'moveTo'](...T(t))); g.closePath() }
    const bio = postoji('c' + k)
    g.fillStyle = B.kopno; g.fill('evenodd')
    if (bio) { g.globalAlpha = B.svijetla ? .8 : .85; g.fillStyle = B.posjeceno; g.fill('evenodd'); g.globalAlpha = 1 }
    g.strokeStyle = B.granica; g.lineWidth = blizu ? 1.6 : .7; g.stroke()
  }
  for (const m of mjesta) {
    const [x, y] = T([m.x, m.y])
    g.beginPath(); g.arc(x, y, blizu ? 7 : 4.5, 0, 7)
    g.fillStyle = B.svijetla ? B.oznaka : B.naOznaci; g.fill(); g.strokeStyle = B.svijetla ? '#fff' : B.oznaka; g.lineWidth = blizu ? 3 : 2; g.stroke()
  }
  g.restore()

  g.fillStyle = B.nadnaslov; g.font = '600 26px Inter'; g.letterSpacing = '6px'; g.fillText('MYTRIPS', 64, 110); g.letterSpacing = '0px'
  g.fillStyle = B.text; g.font = `96px ${serif}`; g.fillText(t('The whole world,', 'Cijeli svijet,'), 60, 212)
  g.fillStyle = B.light; g.font = `italic 96px ${serif}`; g.fillText(t('my footprints', 'moji tragovi'), 60, 308)
  const red = okvir.y + okvir.h + 150
  ;[[broj.c, t('Countries', 'Države')], [broj.g, t('Places', 'Mjesta')], [broj.v, t('Peaks', 'Vrhovi')]].forEach(([n, ime], i) => {
    g.fillStyle = B.text; g.font = `120px ${serif}`; g.fillText(n, 60 + i * 330, red)
    g.fillStyle = B.muted; g.font = '500 30px Inter'; g.fillText(ime, 64 + i * 330, red + 50)
  })
  g.fillStyle = B.muted; g.font = '500 28px Inter'; g.fillText('mytrips.cekistudio.com', 64, V - 60)
  g.font = '400 20px Inter'; g.textAlign = 'right'; g.fillText('Natural Earth', S - 60, V - 60)

  const slika = await new Promise(r => c.toBlob(r, 'image/png')), ime = 'mytrips.png', datoteka = new File([slika], ime, {type: 'image/png'}), url = URL.createObjectURL(slika)
  const d = $('#slikaProzor'), moze = navigator.canShare?.({files: [datoteka]})
  d.querySelector('div').innerHTML = `<img src="${url}" alt="${t('Picture of your travel map', 'Slika tvoje karte putovanja')}"><div class="radnje">${moze ? `<button class="cta" id="podijeli">${t('Share', 'Podijeli')}</button>` : ''}<a class="${moze ? 'drugi' : 'cta'}" href="${url}" download="${ime}">${t('Download', 'Preuzmi')}</a></div>`
  if (moze) $('#podijeli').onclick = () => navigator.share({files: [datoteka]}).catch(e => { if (e.name !== 'AbortError') javi(t('Sharing did not work. Try downloading.', 'Dijeljenje nije uspjelo. Probaj preuzeti.')) })
  d.addEventListener('close', () => URL.revokeObjectURL(url), {once: true})
  d.showModal()
}
