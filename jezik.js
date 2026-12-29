// Jezik sučelja: engleski je glavni, hrvatski po izboru (gumb u zaglavlju, localStorage.jezik).
export let J = 'en'
try { if (localStorage.jezik === 'hr') J = 'hr' } catch {}
export const t = (en, hr) => J === 'hr' ? hr : en
document.documentElement.lang = J
