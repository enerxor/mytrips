// Teme: boje sučelja idu u CSS varijable, ostale čita karta u app.js. Učitava se prije crtanja stranice.
// Gumb u zaglavlju bira između Sumraka i Fjorda i pamti izbor. Ostale se isprobaju adresom ?tema=ledenjak, bez pamćenja.
{
  const tamna = {scheme: 'dark', slovaVrh: '#ffd79a', dobro: '#6fe0a8', greska: '#ff9d93', naDobro: '#0c1a14', zvijezde: 1, sjena: 'rgb(0 0 0/.45)', rub: 'rgb(255 255 255/.07)', polje: 'rgb(0 0 0/.32)', pokrivenost: [.72, .28], staklo: '82%'}
  const svijetla = {scheme: 'only light', slovaVrh: '#7a3a0a', dobro: '#1c7a4c', greska: '#a3231b', naDobro: '#fff', zvijezde: 0, sjena: 'rgb(30 45 50/.22)', rub: 'rgb(255 255 255/.8)', polje: 'rgb(255 255 255/.6)', pokrivenost: [.9, .13], staklo: '90%', svijetla: true}
  const TEME = {
    ljubicasta: {...tamna, naziv: 'Ljubičasta', pismo: 'pagella',
      main: '#896ede', accent: '#4fd8ff', naAccent: '#0c1220', nadnaslov: '#4fd8ff', light: '#c4b5f0', bg: '#0b0614', nebo: '#24114a', panel: '#1a1030', text: '#f1eeff', muted: '#aca3cc',
      kopno: '#33245a', more: '#150c28', posjeceno: '#896ede', oznaka: '#4fd8ff', naOznaci: '#0c1220', linije: '#c4b5f0', tocka: '#1d1138', slova: '#f1eeff', slovaBio: '#d9f6ff', obrub: '#180d2e', reljef: ['#0d0620', '#9d86dc', '#1c1036'], rijeka: '#241546', cesta: '#5a4590', granica: '#8d79c4', selo: '#9c91c2'},
    atlas: {...tamna, naziv: 'Noćni atlas', pismo: 'caslon',
      main: '#24b2a7', accent: '#f2aa30', naAccent: '#1d1402', nadnaslov: '#f2aa30', light: '#8fcfc9', bg: '#04110f', nebo: '#0b3330', panel: '#081e1c', text: '#f6f0e2', muted: '#a3b8b1',
      kopno: '#3b6656', more: '#082a2d', posjeceno: '#e79d2b', oznaka: '#ffc75f', naOznaci: '#1d1402', linije: '#f3ead6', tocka: '#0c2825', slova: '#fbf5e6', slovaBio: '#ffe2a8', obrub: '#092220', reljef: ['#0b2a26', '#b9cfa4', '#14403a'], rijeka: '#0f3f43', cesta: '#7d9c86', granica: '#a9c4b0', selo: '#c3d1c0'},
    papir: {...svijetla, naziv: 'Stari papir', pismo: 'caslon',
      main: '#b98a3a', accent: '#e09a1f', naAccent: '#241703', nadnaslov: '#875208', light: '#6b4e1f', bg: '#e9dfc6', nebo: '#fbf6e9', panel: '#fffbf1', text: '#2c2416', muted: '#695b42',
      kopno: '#fbf4e0', more: '#b5d0c7', posjeceno: '#e2a02f', oznaka: '#b3401f', naOznaci: '#fff6e4', linije: '#6d4a22', tocka: '#fff8e8', slova: '#2c2416', slovaBio: '#8a2c10', obrub: '#fbf3df', reljef: ['#8c7a4e', '#fffdf2', '#c9b98a'], rijeka: '#93b5ac', cesta: '#cbb68a', granica: '#a08a5c', selo: '#6f6147'},
    ledenjak: {...svijetla, naziv: 'Ledenjak', pismo: 'caslon',
      main: '#3f7fd6', accent: '#1f55d6', naAccent: '#ffffff', nadnaslov: '#1f4fc2', light: '#24508f', bg: '#d3e2ec', nebo: '#f6fafc', panel: '#fbfdff', text: '#10233a', muted: '#4b6177',
      kopno: '#fbfdfe', more: '#a6c6da', posjeceno: '#3b74e6', oznaka: '#0f3fb3', naOznaci: '#ffffff', linije: '#2a5a94', tocka: '#ffffff', slova: '#10233a', slovaBio: '#0f3aa3', obrub: '#f6fafc', reljef: ['#6f93ad', '#ffffff', '#b4cddb'], rijeka: '#8fb8d1', cesta: '#b5cad8', granica: '#8aa7bb', selo: '#54697d'},
    fjord: {...svijetla, naziv: 'Fjord', pismo: 'pagella', rub: 'rgb(255 255 255/.45)', polje: 'rgb(255 255 255/.4)',
      main: '#4a78b8', accent: '#1d4fc4', naAccent: '#ffffff', nadnaslov: '#1b46a8', light: '#24487f', bg: '#8fabc2', nebo: '#c3d4e0', panel: '#d9e4ec', text: '#0e2036', muted: '#42566b', dobro: '#12603a',
      kopno: '#d6e1e8', more: '#7f9fba', posjeceno: '#2f66d8', oznaka: '#0d379c', naOznaci: '#ffffff', linije: '#23507f', tocka: '#eef4f8', slova: '#0e2036', slovaBio: '#0d3596', obrub: '#dfe9ef', reljef: ['#587a96', '#f2f7fa', '#96afc1'], rijeka: '#6d90ad', cesta: '#9fb6c6', granica: '#6f8ea6', selo: '#44596d'},
    sumrak: {...tamna, naziv: 'Sumrak', pismo: 'pagella', zvijezde: .6,
      main: '#5b8be0', accent: '#8fd3ff', naAccent: '#0a1a2c', nadnaslov: '#8fd3ff', light: '#b9d2ec', bg: '#16243a', nebo: '#35537c', panel: '#1d2f4a', text: '#f0f5fb', muted: '#b0c0d3',
      kopno: '#5d7a9a', more: '#24395a', posjeceno: '#a9dcff', oznaka: '#ffffff', naOznaci: '#12304e', linije: '#e6f0fa', tocka: '#1d3352', slova: '#ffffff', slovaBio: '#d3eeff', obrub: '#1d3049', reljef: ['#1f3350', '#c6d9ea', '#33507a'], rijeka: '#2f4a70', cesta: '#8aa3bd', granica: '#a9bfd4', selo: '#d3dfeb'},
    skriljevac: {...svijetla, naziv: 'Škriljevac', pismo: 'caslon',
      main: '#5f7f9f', accent: '#24508f', naAccent: '#ffffff', nadnaslov: '#24508f', light: '#3a5472', bg: '#c3c9d0', nebo: '#e6e9ec', panel: '#f9fafb', text: '#18212b', muted: '#56616c',
      kopno: '#f7f8f9', more: '#a3b0bc', posjeceno: '#3d6cab', oznaka: '#173f7a', naOznaci: '#ffffff', linije: '#3f5a78', tocka: '#ffffff', slova: '#18212b', slovaBio: '#163c75', obrub: '#f8f9fa', reljef: ['#808c98', '#ffffff', '#c3cad0'], rijeka: '#93a2b0', cesta: '#c3cad1', granica: '#98a3ae', selo: '#5d6873'},
    kamen: {...svijetla, naziv: 'Kamen', pismo: 'caslon',
      main: '#94816a', accent: '#b4501e', naAccent: '#ffffff', nadnaslov: '#96400f', light: '#63503b', bg: '#cbc6bd', nebo: '#eae7e1', panel: '#fbfaf7', text: '#26221d', muted: '#665f55',
      kopno: '#f9f7f2', more: '#a8b2b1', posjeceno: '#cb6a34', oznaka: '#8a3308', naOznaci: '#fff7f0', linije: '#6b5743', tocka: '#fffefb', slova: '#26221d', slovaBio: '#863006', obrub: '#faf8f4', reljef: ['#8f8779', '#ffffff', '#cdc6b9'], rijeka: '#98a4a3', cesta: '#cfc8bb', granica: '#a59c8d', selo: '#6b6458'},
    magla: {...svijetla, naziv: 'Magla', pismo: 'caslon',
      main: '#7d8a8a', accent: '#efb81c', naAccent: '#221a02', nadnaslov: '#7a5a00', light: '#475354', bg: '#c6cac9', nebo: '#eaecea', panel: '#fafbfa', text: '#1c2222', muted: '#596161',
      kopno: '#f8f9f7', more: '#a6b4b7', posjeceno: '#ecb51f', oznaka: '#5c4300', naOznaci: '#ffe9a6', linije: '#4b5758', tocka: '#ffffff', slova: '#1c2222', slovaBio: '#654a00', obrub: '#f9faf9', reljef: ['#838c8b', '#ffffff', '#c6ccca'], rijeka: '#94a4a8', cesta: '#c8cdcb', granica: '#9aa3a2', selo: '#5f6867'},
    obala: {...svijetla, naziv: 'Obala', pismo: 'caslon',
      main: '#1f98a3', accent: '#ff7a55', naAccent: '#2b0d04', nadnaslov: '#b23a17', light: '#0f646d', bg: '#b5dfe0', nebo: '#f0f9f7', panel: '#fffcf6', text: '#12343a', muted: '#4c686b',
      kopno: '#fef8ea', more: '#6fc0c8', posjeceno: '#ff8562', oznaka: '#c93c14', naOznaci: '#fff6ee', linije: '#0f646d', tocka: '#ffffff', slova: '#12343a', slovaBio: '#9c2c0c', obrub: '#fdf8ee', reljef: ['#8a9a86', '#fffef8', '#d6ccb0'], rijeka: '#57aab4', cesta: '#d9caa8', granica: '#a89f82', selo: '#5b6f6c'},
    maslina: {...svijetla, naziv: 'Maslina', pismo: 'caslon',
      main: '#6f8f45', accent: '#2f6b3f', naAccent: '#ffffff', nadnaslov: '#2f6b3f', light: '#3d5a2a', bg: '#d6dfc6', nebo: '#f8faf0', panel: '#fdfef6', text: '#1f2a1a', muted: '#566249',
      kopno: '#fafbee', more: '#9dbcb4', posjeceno: '#5c9150', oznaka: '#1d5230', naOznaci: '#f7f9ec', linije: '#4a5e2f', tocka: '#fcfdf2', slova: '#1f2a1a', slovaBio: '#184a29', obrub: '#f6f8e8', reljef: ['#7f8f63', '#fffff2', '#c3cda2'], rijeka: '#86aca3', cesta: '#c6cda8', granica: '#94a078', selo: '#5d694e'},
    zora: {...svijetla, naziv: 'Zora', pismo: 'caslon',
      main: '#d2648a', accent: '#bc164d', naAccent: '#ffffff', nadnaslov: '#a81345', light: '#7d3350', bg: '#eed5d6', nebo: '#fff6f1', panel: '#fffaf7', text: '#33202b', muted: '#74596a',
      kopno: '#fff8f3', more: '#afbfd8', posjeceno: '#dc4f7b', oznaka: '#96093a', naOznaci: '#fff1f3', linije: '#6a4568', tocka: '#fffaf7', slova: '#33202b', slovaBio: '#86082f', obrub: '#fdf4ef', reljef: ['#a98a9c', '#fffdfa', '#e3c9c8'], rijeka: '#9cb0ce', cesta: '#e0c4bd', granica: '#b796a2', selo: '#75606c'}
  }
  let ime = new URLSearchParams(location.search).get('tema')
  if (!TEME[ime]) try { ime = localStorage.izgled } catch {}
  if (!TEME[ime]) ime = 'sumrak'
  window.TEMA = {}
  window.postaviTemu = ime => {
    const t = TEME[ime], r = document.documentElement
    for (const k in TEMA) delete TEMA[k]
    Object.assign(TEMA, t)
    for (const k of ['main', 'accent', 'naAccent', 'nadnaslov', 'light', 'bg', 'nebo', 'panel', 'text', 'muted', 'dobro', 'greska', 'naDobro', 'zvijezde', 'sjena', 'rub', 'polje', 'staklo']) r.style.setProperty('--' + k, t[k])
    r.style.colorScheme = t.scheme
    r.dataset.pismo = t.pismo
    document.querySelector('meta[name=theme-color]').content = t.bg
  }
  postaviTemu(ime)
}
