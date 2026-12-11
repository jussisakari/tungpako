# Tung-Pako 🥁🏃

Juokse karkuun Tung-Tungeja! Selainpeli tabletille (three.js).

**Pelaa:** https://jussisakari.github.io/tungpako/

## Näin pelaat
1. **PELAA** → valitse hahmo nuolilla → **VALITSE**.
2. Rumpubussi lentää kartan yli. Paina **HYPPÄÄ!** ja liidä alas.
3. Sinulla on hetki aikaa piiloutua. Sitten Tung-Tungit nousevat maasta.
4. Juokse karkuun! Jos Tung-Tung koskee sinuun, sinusta tulee Tung-Tung, ja
   saat napata muita.
5. Violetti myrsky pienenee. Pysy valkoisen ympyrän sisällä.
6. Viimeinen juoksija voittaa.

**Ohjaus:** vasen peukalo = liiku (työnnä reunaan asti = juokse kovaa),
oikea puoli = käännä kameraa, **JUOKSE** ja **HYPPY** -napit.
Tietokoneella: WASD, Shift, välilyönti ja hiiren veto.

## Kehittäjälle
- Paikallisesti: `python -m http.server 8000` ja avaa `http://localhost:8000`
  (ei toimi suoraan tiedostona, koska käytetään ES-moduuleja).
- Pelin numerot (nopeudet, myrsky, pelaajien määrä): `js/config.js`.
- Hahmot: `js/chars/skins.js`.
- Testioikotiet osoitteen perään: `#peli`, `#tung`, `#loppu`, `#vapaa`, `#fps`
  (esim. `index.html#peli,fps`).
- Julkaisu: `sh release.sh "nimi"` (vie pelin gh-pages-haaraan ja tekee GitHub-releasen).
