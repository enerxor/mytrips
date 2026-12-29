// Prijava i spremanje na račun (Supabase). Ključ je javan; podatke štite pravila u bazi (izvor/baza.sql).
import {ispravna, spoji} from './spajanje.js?v=102'
import {t} from './jezik.js?v=102'
const URL_BAZE = 'https://sfoqtgzztpsujkfrusew.supabase.co', KLJUC = 'sb_publishable_fhA8c72PoJ1kdcCYUei2qQ_gUpouGEx'
// Supabaseova ugrađena pošta šalje samo članovima tima; uključi kad se u Supabaseu postavi vlastiti SMTP
const EMAIL = false
// Probna verzija na /temp/: bez prijave i bez spremanja na račun. Pri selidbi na glavnu adresu staviti false.
const PROBA = true
// Prijava ide ravno na Google i natrag na ovu domenu, da Google ne pokazuje adresu Supabasea.
// Adresa stranice mora biti u Google klijentu pod "Authorized redirect URIs".
const GOOGLE = '383806855073-dsa66eakodnd30kfl0l0cj6pgud2gnlm.apps.googleusercontent.com'
// povratak s Googlea stigne u #, pa ga treba maknuti prije nego što ga app.js pročita kao mjesto na karti
const povrat = !PROBA && /^#(.*&)?(id_token|error)=/.test(location.hash) ? new URLSearchParams(location.hash.slice(1)) : null
const polazak = JSON.parse(sessionStorage['mytrips.google'] || '{}')
if (povrat) {
  delete sessionStorage['mytrips.google']
  history.replaceState(null, '', location.pathname + (polazak.mjesto || ''))
}

const $ = s => document.querySelector(s)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`)
const google = '<svg viewBox="0 0 24 24" class="g"><path fill="#4285F4" d="M22.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-2 3.3-4.8 3.3-7.9z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.3 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.2v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.2a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.1A11 11 0 0 0 2.2 7.1l3.6 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>'

let app, baza, korisnik = null, stanje = '', spremljeno = false, email = '', nacini = {}
let red = Promise.resolve(), tajmer

export function promjena() {
  if (!korisnik) return
  clearTimeout(tajmer)
  tajmer = setTimeout(uskladi, 900)
}

function uskladi() { return red = red.then(uskladiSad) }
async function uskladiSad() {
  const tko = korisnik
  if (!tko) return
  spremljeno = false
  prikaziStanje(t('Saving…', 'Spremam…'))
  try {
    const redovi = []
    for (let od = 0; ; od += 1000) {
      const {data, error} = await baza.from('oznake').select('id,podaci,izmjena').order('id').range(od, od + 999)
      if (error) throw error
      redovi.push(...data)
      if (data.length < 1000) break
    }
    if (korisnik?.id !== tko.id) return
    // oznake drugog računa u istom pregledniku ne smiju prijeći na ovaj
    const tudje = localStorage['mytrips.vlasnik'] && localStorage['mytrips.vlasnik'] !== tko.id
    const s = tudje ? spoji({}, {}, redovi) : spoji(app.oznake(), app.obrisane(), redovi)
    app.postavi(s.oznake, s.obrisane)
    localStorage['mytrips.vlasnik'] = tko.id
    const slanje = s.salji.map(id => {
      const p = s.oznake[id] && ispravna(s.oznake[id])
      return {id, podaci: p || null, izmjena: p ? p.izmjena : s.obrisane[id]}
    }).filter(r => r.izmjena)
    for (let i = 0; i < slanje.length; i += 500) {
      const {error} = await baza.from('oznake').upsert(slanje.slice(i, i + 500).map(r => ({...r, korisnik: tko.id})))
      if (error) throw error
    }
    spremljeno = true
    prikaziStanje(t('Everything is saved to your account.', 'Sve je spremljeno na tvoj račun.'))
  } catch (e) {
    console.error(e)
    prikaziStanje(t('Not saved to your account yet. Your marks are kept in this browser and saving will be tried again.', 'Nije spremljeno na račun. Oznake su sačuvane u ovom pregledniku i pokušat ću opet.'))
  }
}
function prikaziStanje(tekst) { stanje = tekst; const p = $('#spremljeno'); if (p) p.textContent = tekst }

function crtaj() {
  $('#racun').classList.toggle('prijavljen', !!korisnik)
  $('#racun').ariaLabel = korisnik ? t('Your account', 'Tvoj račun') : t('Sign in', 'Prijava')
  const podaci = `<h2>${t('Your data', 'Tvoji podaci')}</h2><div class="stupac"><button class="drugi" data-r="preuzmi">${t('Download a copy', 'Preuzmi kopiju')}</button><label class="drugi"><input type="file" accept="application/json,.json" data-r="vrati">${t('Restore a copy', 'Vrati iz kopije')}</label></div>`
  if (PROBA) return $('#racunSadrzaj').innerHTML = `<p class="eyebrow">${t('Preview', 'Probna verzija')}</p><h1>${t('Try <em>everything</em>', 'Isprobaj <em>sve</em>')}</h1><p class="pod">${t('This preview started with a copy of the marks from this browser. Nothing you do here changes your account or the main page.', 'Ova probna verzija krenula je s kopijom oznaka iz ovog preglednika. Ništa što ovdje napraviš ne mijenja tvoj račun ni glavnu stranicu.')}</p>${podaci}`
  $('#racunSadrzaj').innerHTML = korisnik ? `<p class="eyebrow">${t('Your account', 'Tvoj račun')}</p><h1>${korisnik.user_metadata?.name ? esc(korisnik.user_metadata.name) : t('You are <em>signed in</em>', 'Prijava je <em>uspjela</em>')}</h1>
    <p class="pod">${esc(korisnik.email || '')}</p><p class="pod" id="spremljeno" role="status">${esc(stanje)}</p>
    <div class="stupac"><button class="drugi" data-r="odjava">${t('Sign out', 'Odjavi se')}</button></div>${podaci}
    <button class="opasno" data-r="brisi">${t('Delete account and all data', 'Obriši račun i sve podatke')}</button>`
  : email ? `<p class="eyebrow">${t('Sign in', 'Prijava')}</p><h1>${t('Enter the <em>code</em>', 'Upiši <em>kod</em>')}</h1><p class="pod">${t('Sent to', 'Poslan je na')} ${esc(email)}. ${t('Check your spam folder too.', 'Pogledaj i neželjenu poštu.')}</p>
    <form data-f="kod"><label class="polje"><span class="oznaka">${t('Code from the email', 'Kod iz e-maila')}</span><input name="kod" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,12}" required></label><button class="cta">${t('Sign in', 'Prijavi me')}</button></form>
    <button class="vise" data-r="drugi">${t('Change email', 'Promijeni e-mail')}</button>`
  : `<p class="eyebrow">${t('Sign in', 'Prijava')}</p><h1>${t('Keep your <em>footprints</em>', 'Sačuvaj svoje <em>tragove</em>')}</h1><p class="pod">${t('With an account your marks are the same on your phone and computer. Only you can see them.', 'S računom su ti oznake iste na mobitelu i računalu. Vidiš ih samo ti.')}</p>
    ${nacini.google || nacini.email ? '' : `<p class="pod nema">${t('Signing in is not available right now. Your marks are saved in this browser.', 'Prijava trenutačno nije dostupna. Oznake se spremaju u ovom pregledniku.')}</p>`}
    ${nacini.google ? `<button class="cta" data-r="google">${google}${t('Continue with Google', 'Nastavi s Googleom')}</button>` : ''}
    ${nacini.email ? `<form data-f="email"><label class="polje"><span class="oznaka">${nacini.google ? t('Or by email', 'Ili e-mailom') : 'E-mail'}</span><input name="email" type="email" autocomplete="email" placeholder="${t('name@example.com', 'ime@primjer.com')}" required></label><button class="${nacini.google ? 'drugi' : 'cta'}">${t('Send me a code', 'Pošalji mi kod')}</button></form>` : ''}
    <p class="sitno">${t('By signing in you accept the', 'Prijavom prihvaćaš')} <a href="privatnost.html">${t('privacy policy', 'pravila privatnosti')}</a>.</p>${podaci}`
}

const poruke = {over_email_send_rate_limit: t('Too many codes sent. Try again in an hour.', 'Previše poslanih kodova. Pokušaj ponovno za sat vremena.'), otp_expired: t('The code is wrong or has expired.', 'Kod je pogrešan ili je istekao.'), email_address_not_authorized: t('Signing in by email is not available to everyone yet.', 'Prijava e-mailom još nije uključena za sve.')}
const greska = e => { console.error(e); app.javi(poruke[e?.code] || t('That did not work. Check your connection and try again.', 'Nije uspjelo. Provjeri internet i pokušaj ponovno.')) }

const radnje = {
  async google() {
    const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')
    const nonce = hex(crypto.getRandomValues(new Uint8Array(32)))
    sessionStorage['mytrips.google'] = JSON.stringify({nonce, mjesto: location.hash})
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: GOOGLE, redirect_uri: location.origin + '/', response_type: 'id_token', scope: 'openid email profile',
      nonce: hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))), prompt: 'select_account'
    })
  },
  drugi() { email = ''; crtaj() },
  async odjava() {
    clearTimeout(tajmer)
    await uskladi()
    if (!spremljeno && !confirm(t('Your latest changes are not saved to your account and will be lost. Sign out anyway?', 'Zadnje promjene nisu spremljene na račun i izgubit će se. Svejedno se odjaviti?'))) return
    const {error} = await baza.auth.signOut({scope: 'local'})
    if (error) return greska(error)
    ocisti()
  },
  async brisi() {
    if (!confirm(t('Delete your account and all marks, ratings and notes? This cannot be undone.', 'Obrisati račun i sve oznake, ocjene i doživljaje? Ovo se ne može vratiti.'))) return
    const {error} = await baza.rpc('obrisi_racun')
    if (error) return greska(error)
    await baza.auth.signOut({scope: 'local'})
    ocisti()
    app.javi(t('Your account and all data are deleted.', 'Račun i svi podaci su obrisani.'))
  },
  preuzmi() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({mytrips: 1, oznake: Object.values(app.oznake())}, null, 1)], {type: 'application/json'}))
    a.download = `mytrips-${new Date().toLocaleDateString('sv')}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }
}
function ocisti() {
  delete localStorage['mytrips.vlasnik']
  app.postavi({}, {})
  korisnik = null
  crtaj()
}
async function vrati(d) {
  try {
    const {oznake: popis} = JSON.parse(await d.text())
    const redovi = popis.map(ispravna).filter(Boolean).map(p => ({id: p.id, podaci: p, izmjena: p.izmjena}))
    // kopija vraća i ono što je u međuvremenu obrisano, a novije izmjene ostaju
    const s = spoji(app.oznake(), {}, redovi), sad = Date.now()
    for (const id in app.obrisane()) if (s.oznake[id]) s.oznake[id].izmjena = sad
    app.postavi(s.oznake, Object.fromEntries(Object.entries(app.obrisane()).filter(([id]) => !s.oznake[id])))
    app.javi(`${t('Restored from copy', 'Učitano iz kopije')}: ${redovi.length}`)
    promjena()
  } catch (e) { console.error(e); app.javi(t('This file is not a mytrips copy.', 'Ova datoteka nije mytrips kopija.')) }
}

export async function pokreni(a) {
  app = a
  const d = $('#racunProzor')
  $('#racun').addEventListener('click', () => { crtaj(); d.showModal() })
  d.addEventListener('click', async e => {
    if (e.target === d || e.target.closest('[data-zatvori]')) return d.close()
    const b = e.target.closest('button[data-r]')
    if (!b) return
    b.disabled = true
    try { await radnje[b.dataset.r]() } catch (x) { greska(x) }
    b.disabled = false
  })
  d.addEventListener('change', e => { if (e.target.dataset.r === 'vrati' && e.target.files[0]) vrati(e.target.files[0]) })
  d.addEventListener('submit', async e => {
    e.preventDefault()
    const f = e.target, b = f.querySelector('button')
    b.disabled = true
    try {
      if (f.dataset.f === 'email') {
        const adresa = f.email.value.trim(), {error} = await baza.auth.signInWithOtp({email: adresa})
        if (error) greska(error); else { email = adresa; crtaj(); $('[name=kod]').focus() }
      } else {
        const {error} = await baza.auth.verifyOtp({email, token: f.kod.value.replace(/\s/g, ''), type: 'email'})
        if (error) greska(error); else email = ''
      }
    } catch (x) { greska(x) }
    b.disabled = false
  })
  crtaj()
  if (PROBA) return
  // koji su načini prijave uključeni u bazi: gumb se pokaže čim ga vlasnik uključi
  fetch(URL_BAZE + '/auth/v1/settings', {headers: {apikey: KLJUC}}).then(r => r.json()).then(s => {
    nacini = {google: !!s.external?.google, email: !!s.external?.email && EMAIL}
    if (!korisnik && !email) crtaj()
  }).catch(() => {})
  await new Promise((da, ne) => document.head.append(Object.assign(document.createElement('script'), {src: '../vendor/supabase.js', onload: da, onerror: ne})))
  baza = window.supabase.createClient(URL_BAZE, KLJUC, {auth: {flowType: 'pkce', storageKey: 'mytrips.prijava'}})
  baza.auth.onAuthStateChange((_, sesija) => {
    const novi = sesija?.user || null, isti = novi?.id === korisnik?.id
    korisnik = novi
    if (isti) return
    if (d.open) crtaj(); else $('#racun').classList.toggle('prijavljen', !!novi)
    // Supabase traži da se unutar ovog poziva ne čeka drugi poziv
    if (novi) setTimeout(uskladi, 0)
  })
  if (povrat?.get('id_token') && polazak.nonce) {
    const {error} = await baza.auth.signInWithIdToken({provider: 'google', token: povrat.get('id_token'), nonce: polazak.nonce})
    if (error) greska(error); else app.javi(t('You are signed in.', 'Prijava je uspjela.'))
  } else if (povrat && povrat.get('error') !== 'access_denied') greska(povrat.toString())
  document.addEventListener('visibilitychange', () => { if (korisnik) uskladi() })
  addEventListener('online', () => { if (korisnik) uskladi() })
}
