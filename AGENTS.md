# Upute za rad na mytrips.cekistudio.com

Karta na kojoj korisnik označava gdje je bio. Bez frameworka i builda. Vlasniku odgovaraj na hrvatskom, kratko i jednostavno.
Repozitorij je javan i GitHub Pages poslužuje sve iz njega: nikad ne spremaj ključeve, lozinke ni privatne adrese.

- `app.js`: karta (MapLibre, globus), kartica, tražilica, oznake. Adresa `#SI/g3196359` određuje što je otvoreno.
- `racun.js`: prijava i spremanje na račun (Supabase). Ključ u njemu je javan, a podatke štite pravila iz `izvor/baza.sql`. Google prijava ide ravno na Google i vraća se na ovu domenu, pa svaka nova adresa stranice mora biti i u Google klijentu (Authorized redirect URIs); za e-mail treba vlastiti SMTP pa `EMAIL = true`.
- `spajanje.js`: provjera i spajanje oznaka. Poslije svake promjene: `node spajanje.test.mjs`.
- `teme.js`: sve teme (tamne i svijetle). Zadana je `sumrak`, gumb u zaglavlju prebacuje na `fjord` (`localStorage.izgled`). Ostale se vide preko `?tema=ledenjak` i čekaju odluku vlasnika. Boje nikad ne piši izravno u CSS ili `app.js`.
- `data/`: države, mjesta, vrhovi i pruge. Izrađuje ih `izvor/podaci.py`, nemoj ih uređivati ručno.
- `vendor/`: supabase-js 2.121.0 i MapLibre GL 6.23.1, nepromijenjen osim maknutih source mapa.
- Oznake su u `localStorage.mytrips`: ključ `cSI` država, `g…` mjesto, `v…` vrh (GeoNames id); `stanje` je `bio` ili `zelim`, `izmjena` je vrijeme zadnje promjene. Obrisane su u `localStorage['mytrips.obrisane']`.
- Kad mijenjaš `app.js`, `teme.js`, `racun.js` (broj je u `app.js`) ili `style.css`, povećaj `?v=` u `index.html`.
- Push na `main` odmah objavljuje uživo. Prije rada `git pull`.
- Navod izvora na karti (OpenStreetMap, OpenMapTiles, GeoNames, Tilezen) mora ostati, traže ga licence.
- Dizajn: boje iz `teme.js`, accent samo za glavni gumb, sitni nadnaslov i posjećena mjesta. Naslovi Caslon (ljubičasta: Palatino/Pagella) s kurzivom, ostalo Inter. Dodirne površine barem 44 px.
