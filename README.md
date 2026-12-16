# Huisje in het bos — WebXR

Een WebXR-wereld (three.js) die je speelt op een laptop (toetsenbord en muis) of op een Quest in de VR-browser.

Er is geen buildstap. De browser laadt de ES-modules in `src/` rechtstreeks, en three.js komt via de importmap in `index.html` van een CDN. Alles kan dus statisch geserveerd worden.

## Lokaal draaien

```bash
python3 -m http.server 8765
```

Open daarna <http://localhost:8765>. Voor VR op de Quest heb je https nodig. `python3 serve.py` serveert de map via https op poort 8443 in je lokale netwerk, met een zelfgemaakt certificaat in `.cert/`.

## Structuur

```
index.html          HTML, importmap, laadt css/style.css en src/main.js
css/style.css       opmaak van de schermteksten (hulp, hotbar, status, menu)
src/
  main.js           startpunt: laadt alle modules in volgorde, reset de wereld, frame-loop
  core/             engine (renderer, scene, camera, dolly), helpers, materialen,
                    gedeelde spelerstatus, reset-hooks, geluid
  ui/               schermteksten en meldingen (ook in VR), het menu
  world/            terrein, huisje, interieur, bos, struiken, rivier, stad, mensen,
                    markt, boerderij, boot, botsingen
  interaction/      oppakbare dingen, grijpen/loslaten/gooien
  player/           VR-controllers, beweging en springen, inventory, levens/honger/munten, rijden/varen
  items/            bijl en hakken, geweer en schieten, hengel en vissen, stapelbare items, oprapen
  animals/          kat, bosdieren, vissen, eenden, vogels, egels, boerderijdieren
  input/            wat toetsenbord/muis en de VR-knoppen doen
```

## Afspraken

- **Een module importeert alleen uit modules die eerder geladen worden.** De volgorde staat in `src/main.js`: core → ui → world → interaction → player/items/animals → input → main. Zo komen er geen kringverwijzingen.
- **Code die op alles reageert hoort onderaan.** `input/` (knoppen en klikken) en `main.js` (frame-loop en reset) mogen alles gebruiken. Een dier of een item mag niets uit `input/` gebruiken.
- **Wil een vroege module iets laten gebeuren dat later pas bestaat?** Gebruik dan een hook, zoals `onReset(fn)` / `resetWorld()` in `core/reset.js`.
- **Een `let` die je exporteert, kan alleen zijn eigen module veranderen.** Moet een andere module de waarde wijzigen, exporteer dan een functie (bijvoorbeeld `spendCoins` in `player/survival.js`) of zet de waarde in een object (bijvoorbeeld `controls` in `core/state.js`).
- **Een nieuwe module voeg je toe aan de importlijst in `src/main.js`**, op de plek waar hij in de volgorde hoort.
