# Upute za rad na mytrips.cekistudio.com

Karta na kojoj korisnik označava gdje je bio. Bez frameworka i builda. Vlasniku odgovaraj na hrvatskom, kratko i jednostavno.
Repozitorij je javan i GitHub Pages poslužuje sve iz njega: nikad ne spremaj ključeve, lozinke ni privatne adrese.

- `app.js`: karta (MapLibre, globus), kartica, tražilica, oznake. Adresa `#SI/g3196359` određuje što je otvoreno.
- `data/`: države, mjesta, vrhovi i pruge. Izrađuje ih `izvor/podaci.py`, nemoj ih uređivati ručno.
- `vendor/`: MapLibre GL 6.23.1, nepromijenjen osim maknutih source mapa.
- Oznake su u `localStorage.mytrips`: ključ `cSI` država, `g…` mjesto, `v…` vrh (GeoNames id); `stanje` je `bio` ili `zelim`.
- Kad mijenjaš `app.js` ili `style.css`, povećaj `?v=` u `index.html`.
- Push na `main` odmah objavljuje uživo. Prije rada `git pull`.
- Navod izvora na karti (OpenStreetMap, OpenMapTiles, GeoNames, Tilezen) mora ostati, traže ga licence.
- Dizajn: 4 boje iz `:root`, accent samo za glavni gumb, sitni nadnaslov i posjećena mjesta. Naslovi Palatino/Pagella s kurzivom, ostalo Inter. Dodirne površine barem 44 px.
