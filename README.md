# Clinical Timetables

Webapp zum Fotografieren von Klinik-Tagesplänen. Die App erkennt den festen Aufbau per Vision-Modell, zeigt eine korrigierbare Vorschau und speichert die Tage im Google-Konto über Supabase.

Die Oberfläche folgt dem Aufbau und der Optik des Referenzprojekts `.reference/orl`: Vanilla HTML, CSS und ES-Module, ohne Build-Schritt.

## Projektstruktur

```
index.html              # Seitenrahmen
manifest.json           # PWA-Manifest
icons/                  # App-Icon
src/
  main.js               # Composition Root
  config.js             # Konstanten
  config.public.js      # öffentliche Supabase-URL und Anon-Key
  domain/               # Datenmodell, ohne DOM
    dates.js
    times.js
    appointments.js
    days.js             # Normalisieren und Merge nach Datum
    store.js            # lokaler Cache und Cloud-Sync
  data/
    extract.js          # Aufruf der Edge Function
    supabase/
  ocr/prepare-image.js  # HEIC/JPEG, Skalierung
  ui/
styles/                 # Tokens, Glass-Layout, Komponenten
supabase/
  migrations/
  functions/extract-schedule/
tests/
```

`src/main.js` verdrahtet die UI. Domain-Code greift nicht auf das DOM zu.

Wenn ein bestätigter Upload dieselben Kalendertage enthält, werden die erkannten Termine dieser Tage ersetzt. Selbst angelegte Tage und Termine (`custom`) bleiben erhalten. Andere gespeicherte Tage bleiben ebenfalls erhalten.


## Lokal starten

Module laden nicht von `file://`. Ordner servieren, z. B.:

```
python3 -m http.server 8080
```

Dann `http://localhost:8080` öffnen.

`src/config.public.js` braucht die URL und den Anon-Key eines eigenen Supabase-Projekts. Die Werte aus dem Referenzprojekt nicht übernehmen.

## Supabase

1. Projekt anlegen, Google als Auth-Provider aktivieren.
2. Redirect-URL der App eintragen, lokal z. B. `http://localhost:8080/`.
3. Migration `supabase/migrations/001_init.sql` ausführen.
4. Edge Function deployen:

```
supabase functions deploy extract-schedule
supabase secrets set GEMINI_API_KEY=...
```

Optional: `GEMINI_MODEL` setzen, Standard ist `gemini-helium`. Bei Überlastung weicht die Function auf `gemini-3.8-flash` und `gemini-3.5-flash-lite` aus.

Die Function prüft das User-JWT und hält den Gemini-Key serverseitig. Originalfotos werden nicht gespeichert.

## Tests

```
npm install
npm test
```

Die Domain-Schicht enthält Normalisierung, Datums-/Zeitparsing und die Überschreib-Regel.

## Deploy

GitHub Actions testet jeden Push. Auf `main` kann das Frontend nach GitHub Pages. `SUPABASE_URL` und `SUPABASE_ANON_KEY` als Repository-Variablen setzen. Die Edge Function wird separat in Supabase deployed.
