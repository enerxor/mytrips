# Upute za rad na mytrips.cekistudio.com

Karta na kojoj korisnik označava gdje je bio. Bez frameworka i builda. Vlasniku odgovaraj na hrvatskom, kratko i jednostavno.
Repozitorij je javan i GitHub Pages poslužuje sve iz njega: nikad ne spremaj ključeve, lozinke ni privatne adrese.

- `app.js`: karta (MapLibre, globus), kartica, tražilica, oznake. Adresa `#SI/g3196359` određuje što je otvoreno.
- Mjesta, vrhovi i pruge vide se tek kad je država otvorena i samo unutar nje (odluka vlasnika). Vrhovi imaju svoju boju (`slovaVrh`).
- `jezik.js`: `t('English', 'Hrvatski')` za svaki natpis. Engleski je glavni, hrvatski po izboru (`localStorage.jezik`). Svaki novi tekst piši na oba jezika, i u `privatnost.html`.
- `opis.js`: informacije i tuđi dojmovi (Wikipedija, Wikivoyage, Mangrove), učitavaju se kad se mjesto otvori.
- `racun.js`: prijava i spremanje na račun (Supabase). Ključ u njemu je javan, a podatke štite pravila iz `izvor/baza.sql`. Google prijava ide ravno na Google i vraća se na ovu domenu, pa svaka nova adresa stranice mora biti i u Google klijentu (Authorized redirect URIs); za e-mail treba vlastiti SMTP pa `EMAIL = true`.
- `spajanje.js`: provjera i spajanje oznaka. Poslije svake promjene: `node spajanje.test.mjs`.
- `teme.js`: sve teme (tamne i svijetle). Zadana je `sumrak`, gumb u zaglavlju prebacuje na `fjord` (`localStorage.izgled`). Ostale se vide preko `?tema=ledenjak` i čekaju odluku vlasnika. Boje nikad ne piši izravno u CSS ili `app.js`.
- `data/`: države, mjesta, vrhovi i pruge, a `data/t/` je tražilica podijeljena po prva dva slova. Izrađuje ih `izvor/podaci.py`, nemoj ih uređivati ručno.
- `vendor/`: supabase-js 2.121.0 i MapLibre GL 6.23.1, nepromijenjen osim maknutih source mapa.
- Oznake su u `localStorage.mytrips`: ključ `cSI` država, `g…` mjesto, `v…` vrh (GeoNames id, a `9` i 11 znamenki je OpenStreetMap čvor); `stanje` je `bio` ili `zelim`, `izmjena` je vrijeme zadnje promjene. Obrisane su u `localStorage['mytrips.obrisane']`.
- Kad mijenjaš `app.js`, `teme.js`, `racun.js`, `opis.js`, `jezik.js` (brojevi su u datotekama koje ih uvoze) ili `style.css`, povećaj `?v=` u `index.html`.
- Push na `main` odmah objavljuje uživo. Prije rada `git pull`.
- Navod izvora na početku karte, na dnu kartice i u `privatnost.html#izvori` mora ostati, traže ga licence.
- Dizajn: boje iz `teme.js`, accent samo za glavni gumb, sitni nadnaslov i posjećena mjesta. Naslovi Caslon (ljubičasta: Palatino/Pagella) s kurzivom, ostalo Inter. Dodirne površine barem 44 px.
- `vlak.js`: ruta vlakom po `data/mreza.json` (izrađuje `izvor/mreza.py`); poslije promjene `node vlak.test.mjs`. `slika.js`: slika karte ili putovanja za dijeljenje. `data/domaca.json` (`izvor/domaca.py`): domaća imena gradova za tražilicu. `data/kontinenti.json`: države po kontinentima.
- Putovanje je oznaka `p…` s poljem `stanice`; `kako` je način dolaska na stanicu (vlak, auto, avion, brod). Znamenitost je `g8` i 11 znamenki (broj članka na Wikipediji).
- `temp/` samo preusmjerava na glavnu adresu. `app.js` jednom preuzme oznake s bivše probne stranice (`mytrips.temp`).

## Probna verzija s animacijama: `temp2/`

Kopija glavne stranice s `pokreti.js`, na mytrips.cekistudio.com/temp2/. Glavna stranica ostaje ista dok vlasnik ne potvrdi.
- Vlastiti zapis `mytrips.temp2` (prvi put kopira `mytrips`), `PROBA = true` u `temp2/racun.js` gasi račun.
- Pravila za animacije: samo `transform` i `opacity`, bez `filter: blur`, bez slova po slovo; novo stanje je već nacrtano ispod, a ukras se na kraju makne. Prva verzija je na mobitelu treperila (CSS prijelaz boje na novom gumbu pokazao je oba natpisa). Sjaj oko ekrana vlasnik ne želi.
- `crtajKarticu(true)` za isto mjesto zadržava sliku, opis i znamenitosti, a `data-f` označava dijelove koji otklize na novo mjesto.
- Tema se mijenja bez ponovnog učitavanja: `postaviTemu()` u `teme.js`, a boje karte iz `stil()`.
- Selidba: prebaci `pokreti.js`, `teme.js`, dio stila od "pokreti" do kraja, promjene u `app.js` i `index.html` (`.lupa`, `#cip`). Ne prenosi zapis `mytrips.temp2`, `PROBA` ni putanje `../`; blok "jednokratno" u glavnom `app.js` zadrži.
