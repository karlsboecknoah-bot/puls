# Puls – Trainings- und Gesundheits-Dashboard

Progressive Web App, läuft komplett lokal im Browser (keine Cloud, kein Konto).

## Aufs iPhone bringen

Eine PWA braucht eine **HTTPS-Adresse**, damit iPhone-Safari sie installieren und offline nutzen kann.
Am einfachsten ist ein kostenloses statisches Hosting:

**GitHub Pages**
1. Auf github.com ein neues (öffentliches) Repository anlegen, z. B. `puls`.
2. „Add file → Upload files“ → den *Inhalt* dieses Ordners hochladen (index.html muss oben liegen).
3. Settings → Pages → Branch `main` / Ordner `/ (root)` → Save.
4. Nach ca. 1 Minute ist die App unter `https://DEINNAME.github.io/puls/` erreichbar.

**Alternativ Netlify:** auf app.netlify.com den Ordner per Drag-and-drop hochladen (kostenloses Konto, damit die Seite bleibt).

Dann am iPhone in **Safari** öffnen → **Teilen** → **Zum Home-Bildschirm**.
Deine Daten liegen trotzdem nur auf deinem Gerät – das Hosting liefert nur die App-Dateien aus.

## Am Desktop testen

Im Ordner `python3 -m http.server 8000` starten und `http://localhost:8000` öffnen.
(Ein Doppelklick auf index.html geht auch, dann aber ohne Offline-Funktion.)

## Aufbau

| Datei | Inhalt |
|---|---|
| `calc.js` | **alle Berechnungen**, kommentiert; Startwerte der Schwellen in `DEFAULT_PARAMS` |
| `info.js` | Info-Texte: Rechenweg, Studienhintergrund, Art der Evidenz |
| `app.js` | Oberfläche (Heute, Check-in, Training, Mehr), Export/Import, Erinnerungen |
| `charts.js` | Diagramme (Chart.js 4.4.4, lokal in `chart.umd.js`) |
| `db.js` | Speicherung in IndexedDB |
| `demo.js` | Demodaten zum Ausprobieren |
| `sw.js`, `manifest.webmanifest`, `*.png` | PWA: offline + Home-Bildschirm |

Alle Dateien liegen bewusst in einem einzigen Ordner – so lassen sie sich auf GitHub in einem Schritt hochladen.

Schwellen lassen sich auch ohne Code in der App unter **Mehr → Schwellenwerte** ändern.

**Wichtig:** Regelmäßig unter *Mehr → Exportieren* sichern. Wird der Safari-Speicher gelöscht, sind die Daten sonst weg.

Puls ist ein Hilfsmittel und kein Medizinprodukt.
