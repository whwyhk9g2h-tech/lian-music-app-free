# Tonfluss

**Kostenlose Musik-Streaming-Web-App** für aktuelle Musik unabhängiger Künstler:innen von [Audius](https://audius.co)
(ohne API-Key), freie **Creative-Commons-Musik** von [Jamendo](https://www.jamendo.com) und deine **eigenen
Audiodateien**. Kein Konto, kein Backend, keine Werbung, als App installierbar (PWA).

React · TypeScript · Vite · Tailwind CSS · Zustand · läuft komplett im Gratis-Tier von Cloudflare Pages oder Vercel.

## Funktionen

- **Player:** Play/Pause, Vor/Zurück, Fortschrittsbalken zum Springen, Lautstärke, Shuffle, Repeat (aus/alle/einer),
  Warteschlange, Tastenkürzel, Steuerung über Sperrbildschirm und Kopfhörer (Media Session API).
- **Entdecken:** „Trends auf Audius“, „Neue Talente auf Audius“, „Beliebt“ und „Neu“ auf Jamendo, Genres beider
  Quellen, Suche nach Songs, Künstlern, Alben, Playlists und Genres über alle Quellen (mit Debounce und Ladezustand),
  Detailseiten für Album, Künstler, Genre und Playlist.
- **Radio:** Zehntausende Live-Radiosender weltweit (über das offene Verzeichnis radio-browser.info, ohne Key).
  Suche nach Name (weltweit), Stöbern nach Land und Genre, Lieblingssender, Zappen mit Weiter/Zurück, LIVE-Anzeige.
- **Bibliothek:** Songs liken, Playlists erstellen, umbenennen, löschen und per Drag & Drop sortieren (Maus, Touch,
  Tastatur), „Zuletzt gehört“.
- **Offline hören:** Playlists offline speichern, aber nur Titel, deren Künstler:innen den Download erlauben.
- **Klang & Aufnahme** (Seitenmenü bzw. im Handy-Player): Equalizer mit Bass, Mitten und Höhen samt
  Voreinstellungen. Radiosender lassen sich für die private Nutzung aufnehmen.
- **Eigene Dateien:** MP3, M4A, FLAC, OGG, WAV … hinzufügen (Button oder auf die App ziehen). Titel, Künstler, Album
  und Cover werden aus den Tags gelesen. Gespeichert wird nur lokal im Browser (IndexedDB).
- **PWA:** installierbar, App und Demo-Tracks laufen offline, Update-Hinweis bei neuen Versionen.
- **Mobil:** Bottom-Navigation, Vollbild-Player „Läuft gerade“.
- **Barrierefrei:** Tastaturbedienung überall, sichtbare Fokus-Stile, aria-Labels, Screenreader-Ansagen beim
  Sortieren, „Zum Inhalt springen“-Link, respektiert „Bewegung reduzieren“.
- **Robust:** API-Limit, offline und defekte Titel werden abgefangen. Defekte Titel werden automatisch übersprungen.

---

## Schnellstart

Voraussetzung: [Node.js](https://nodejs.org/) **20 LTS oder neuer**.

```bash
npm install
cp .env.example .env.local      # Windows PowerShell: Copy-Item .env.example .env.local
# .env.local öffnen und die Jamendo Client-ID eintragen (siehe nächster Abschnitt)
npm run dev                     # http://localhost:5173
```

**Ohne Jamendo-Key funktioniert die App voll:** Audius braucht keinen Key und liefert sofort aktuelle Musik. Dazu kommen
Demo-Tracks und eigene Dateien. Der Jamendo-Key schaltet zusätzlich die Creative-Commons-Musik von Jamendo frei.

### Kostenlosen Jamendo-Key holen (optional)

1. Auf **[devportal.jamendo.com](https://devportal.jamendo.com/)** ein kostenloses Konto anlegen und die E-Mail bestätigen.
2. Im Developer-Portal unter **„My Apps“** eine neue App anlegen (Name z.B. „Tonfluss“, Website z.B. deine spätere
   Adresse oder `http://localhost:5173`).
3. Die angezeigte **Client ID** kopieren. Das Client Secret wird nicht gebraucht.
4. In `.env.local` eintragen:
   ```
   VITE_JAMENDO_CLIENT_ID=deine-client-id
   ```
5. Den Dev-Server **neu starten**, denn Vite liest `.env`-Dateien nur beim Start.

> Die Client-ID landet im ausgelieferten JavaScript. Ohne Backend geht das nicht anders, und Jamendo sieht die
> Client-ID für öffentliche Clients vor. Trotzdem gilt: **nie ins Repository einchecken.** `.env.local` ist in
> `.gitignore`.

### Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver mit Hot Reload (http://localhost:5173) |
| `npm test` | 153 Unit-Tests (Vitest) |
| `npm run typecheck` | TypeScript prüfen |
| `npm run build` | Produktions-Build nach `dist/` inkl. Service Worker |
| `npm run preview` | Produktions-Build lokal testen (http://localhost:4173), z.B. PWA/Offline |
| `npm run generate:demo` | Demo-Tracks neu synthetisieren (`public/demo/*.wav`) |
| `npm run generate:icons` | App-Icons neu erzeugen (`public/*.png`) |

---

## Deployment (Free Tier)

Die App ist eine reine statische Seite (`dist/`). Für beide Anbieter liegen die nötigen Dateien schon im Projekt:

| Datei | Zweck |
|---|---|
| `public/_redirects` | Cloudflare Pages: SPA-Fallback (`/* → /index.html`) |
| `public/_headers` | Cloudflare Pages: Cache-Header (Service Worker nie lange cachen) und Sicherheits-Header |
| `vercel.json` | Vercel: Build-Einstellungen, SPA-Rewrite, dieselben Header |
| `.nvmrc` | Node-Version 22 für den Build |

**Wichtig für beide:** `VITE_JAMENDO_CLIENT_ID` muss als **Umgebungsvariable beim Build** gesetzt sein, denn sie
wird beim Bauen ins JavaScript eingesetzt. Nach jeder Änderung der Variable **neu deployen**.

### Cloudflare Pages

**Variante A: über Git (empfohlen, deployt automatisch bei jedem Push)**

1. Projekt in ein Git-Repository (GitHub oder GitLab) pushen. `.env.local` wird durch `.gitignore` nicht mit hochgeladen.
2. Im [Cloudflare-Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** →
   **Connect to Git** → Repository wählen.
3. Build-Einstellungen:
   - Framework preset: **Vite** (oder „None“)
   - Build command: `npm run build`
   - Build output directory: `dist`
4. **Environment variables** → `VITE_JAMENDO_CLIENT_ID` = deine Client-ID (für *Production* und, falls gewünscht,
   *Preview*).
5. **Save and Deploy**. Die App läuft dann unter `https://<projekt>.pages.dev`.

**Variante B: direkt hochladen (ohne Git)**

```bash
# Key nur für diesen Build setzen (PowerShell: $env:VITE_JAMENDO_CLIENT_ID="..."; npm run build)
VITE_JAMENDO_CLIENT_ID=deine-client-id npm run build
npx wrangler pages deploy dist --project-name tonfluss
```

Beim ersten Mal öffnet `wrangler` den Browser zur Anmeldung bei Cloudflare.

### Vercel

**Variante A: über Git**

1. Projekt in ein Git-Repository pushen.
2. Auf [vercel.com/new](https://vercel.com/new) das Repository importieren. Framework „Vite“ wird erkannt,
   Build- und Output-Einstellungen kommen aus `vercel.json`.
3. Unter **Environment Variables** `VITE_JAMENDO_CLIENT_ID` eintragen.
4. **Deploy**. Die App läuft dann unter `https://<projekt>.vercel.app`.

**Variante B: per CLI**

```bash
npx vercel                 # einmalig verknüpfen und Preview-Deployment
npx vercel env add VITE_JAMENDO_CLIENT_ID
npx vercel --prod          # Produktions-Deployment
```

### Nach dem Deployment prüfen

- [ ] Startseite lädt, „Beliebt diese Woche“ zeigt Jamendo-Titel (sonst: Variable gesetzt und neu deployt?)
- [ ] Direkter Aufruf einer Unterseite, z.B. `/library`, funktioniert (SPA-Fallback)
- [ ] Browser-DevTools → *Application*: Manifest ohne Fehler, Service Worker aktiv
- [ ] „App installieren“ erscheint (Chromium) bzw. „Zum Home-Bildschirm“ (iOS Safari)
- [ ] In der Jamendo-App im Developer-Portal die echte Website-Adresse eintragen

> Service Worker funktionieren nur über **HTTPS** (oder `localhost`). Beide Anbieter liefern HTTPS automatisch.

---

## Lizenzen & Namensnennung

### Musik von Jamendo

- Alle Jamendo-Titel stehen unter **[Creative-Commons-Lizenzen](https://creativecommons.org/licenses/?lang=de)**.
  Die Rechte bleiben bei den Künstler:innen.
- CC-Lizenzen verlangen eine **Namensnennung (BY)**. Tonfluss zeigt deshalb:
  - in der **Player-Leiste** und im **Vollbild-Player** die Lizenz des laufenden Titels als Link (z.B. „CC BY-SA 3.0“),
  - auf **Album-, Künstler- und Genreseiten** einen Hinweis „Musik von … über Jamendo, lizenziert unter …“
    mit Links zu Quelle und Lizenztext,
  - auf der Seite **„Über & Lizenzen“** (`/about`) eine Erklärung der Quellen.
- Viele Titel haben den Zusatz **NC (non-commercial)**. Wer Tonfluss **kommerziell** betreibt (Werbung,
  Bezahlschranke, Einsatz in Geschäften o. ä.), braucht dafür eine Lizenz von Jamendo
  ([Jamendo Licensing](https://licensing.jamendo.com/)). Bitte die aktuellen
  **Nutzungsbedingungen der Jamendo-API** im Developer-Portal selbst prüfen. Diese App ist für die private,
  nicht-kommerzielle Nutzung gedacht.
- Tonfluss streamt die Titel direkt von Jamendo und speichert keine Audiodateien von Jamendo dauerhaft.

### Musik von Audius

- [Audius](https://audius.co) ist eine Musikplattform, auf der Künstler:innen ihre Musik selbst veröffentlichen.
  Tonfluss nutzt die **offizielle, öffentliche Audius-API** (`api.audius.co`, ohne Key, App-Name „Tonfluss“).
- Audius-Titel stehen meist **nicht unter Creative Commons**. Die Rechte bleiben bei den Künstler:innen, die das
  Streamen über Audius und dessen API erlauben. Steht bei einem Titel doch eine CC-Lizenz, zeigt Tonfluss sie an.
- **Namensnennung:** Player-Leiste und Vollbild-Player zeigen ein „Audius“-Badge mit Link zur Originalseite des
  Titels. Detailseiten nennen Künstler:innen und Quelle.
- Bezahl-, gesperrte und gelöschte Titel werden herausgefiltert. Tonfluss streamt nur und lädt nichts herunter.
  Die Stream-Adresse wird bei jedem Abspielen frisch über `/v1/tracks/{id}/stream` geholt, weil die signierten
  Adressen in den API-Antworten ablaufen.
- Bitte die aktuellen [API-Bedingungen von Audius](https://docs.audius.org/) selbst prüfen, vor allem vor einer
  öffentlichen oder kommerziellen Nutzung.

### Radiosender

- Senderverzeichnis von [radio-browser.info](https://www.radio-browser.info): eine freie, von der Community
  gepflegte Datenbank, ausdrücklich für Apps gedacht und ohne Key.
- Tonfluss spielt nur die **öffentlichen Live-Streams** direkt von den Servern der Sender ab. Es wird nichts
  aufgezeichnet, gespeichert oder weiterverbreitet. Die Rechte an den Programmen liegen bei den Sendern.
- **Aufnahmen** sind nur für private Zwecke gedacht. Die App weist darauf hin. Weitergeben oder Veröffentlichen
  ist nicht erlaubt.
- **YouTube** ist nicht eingebaut: Die Nutzungs- und API-Bedingungen von YouTube verbieten es, Audio aus Videos
  herauszulösen, im Hintergrund abzuspielen oder herunterzuladen, auch mit Erlaubnis einzelner Rechteinhaber.
  Erlaubt wäre nur der offizielle, sichtbare YouTube-Player (IFrame-API), der sich nicht mit Equalizer, Aufnahme oder
  Offline kombinieren lässt.
- **TuneIn** ist nicht eingebaut: TuneIn hat keine offene, kostenlose Schnittstelle, und das Abgreifen der Sender
  verstieße gegen die Nutzungsbedingungen.

### Weitere Inhalte

| Inhalt | Lizenz |
|---|---|
| Quellcode | MIT (`LICENSE`) |
| Demo-Tracks „Morgenlicht“, „Neonpuls“, „Kupferwald“ (`public/demo/`) | CC0 1.0, vollständig synthetisch erzeugt (`scripts/generate-demo-audio.mjs`), keine Samples oder fremden Werke |
| Logo, App-Icons, Demo-Cover | CC0 1.0, eigene Gestaltung |
| Eigene Dateien der Nutzer:innen | bleiben im Browser, nur Musik verwenden, die man besitzt oder nutzen darf |

Keine Inhalte von Spotify, YouTube oder anderen Diensten, kein Scraping.

---

## Funktionen im Detail

### Player

- **Architektur:** `src/player/queue.ts` (reine Funktionen) → `src/store/playerStore.ts` (Zustand) →
  `src/player/audioEngine.ts` (einziges `HTMLAudioElement`, abonniert den Store). Queue und Store kennen kein DOM
  und sind vollständig getestet.
- **Defekte Titel:** Lade- oder Dekodierfehler zeigen eine Meldung und springen automatisch zum nächsten Titel.
  Sind alle Titel der Queue defekt, stoppt die Wiedergabe (keine Endlosschleife).
- **Media Session:** Titel, Künstler und Cover auf Sperrbildschirm und in der Benachrichtigung; Play/Pause,
  Vor/Zurück, Spulen und Positionssprung über Medientasten und Kopfhörer.

**Tastenkürzel**

| Taste | Aktion |
|---|---|
| Leertaste | Play/Pause |
| ← / → | 5 s zurück/vor |
| Shift + ← / → | vorheriger/nächster Titel |
| ↑ / ↓ | Lautstärke ±5 % |
| M | Stumm an/aus |
| Esc | Warteschlange, Menü oder Vollbild-Player schließen |

Die Kürzel sind inaktiv, solange ein Eingabefeld fokussiert ist. Auf Buttons behält die Leertaste ihr normales Verhalten.

### Jamendo

- **Code:** `src/providers/jamendo/`: `client.ts` (HTTP, Cache, Fehler), `mappers.ts` (API → Datenmodell),
  `index.ts` (Provider, Genres).
- **Endpunkte (API v3.0):** `/tracks` (Suche, Beliebt `popularity_week`, Neu `releasedate_desc`, Genre über
  `tags`, Album, Künstler), `/artists`, `/albums`.
- **Kontingent schonen:** 10 Minuten In-Memory-Cache, 350 ms Debounce bei der Suche, veraltete Anfragen werden
  abgebrochen. Im Produktions-Build cacht der Service Worker zusätzlich (siehe PWA).
- **Fehler:** HTTP 429 oder Limit-Meldung → „Zu viele Anfragen“, Netzwerkfehler oder offline → Hinweis plus Banner,
  ungültiger oder fehlender Key → Einrichtungshinweis. Wo es sinnvoll ist, gibt es „Erneut versuchen“.

### Audius

- **Code:** `src/providers/audius/`: `client.ts` (HTTP, Cache, Fehler), `mappers.ts` (API → Datenmodell, Filter für
  nicht streambare Titel), `index.ts` (Provider, 12 Genres, Regale).
- **Endpunkte (API v1):** `/tracks/trending` (Trends, Genre über `genre=`), `/tracks/trending/underground`
  („Neue Talente“, denn Audius hat keine globale „Neu“-Liste), `/tracks/search`, `/users/search`,
  `/playlists/search`, `/users/{id}`, `/users/{id}/tracks`, `/users/{id}/albums`, `/playlists/{id}`,
  `/playlists/{id}/tracks`, `/tracks/{id}/stream`.
- **Cover-Ausfallsicherheit:** Audius verteilt Bilder über viele unabhängige Server. Lädt ein Cover nicht oder dauert
  es länger als 6 s, probiert die App automatisch die von der API genannten Ersatz-Server (`src/lib/coverMirrors.ts`).

### Radio

- **Code:** `src/providers/radio/`: `client.ts` (mehrere Radio-Browser-Server mit automatischem Ausweichen, Cache),
  `mappers.ts` (Sender → Live-Track, Filter), `index.ts` (Suche, Top-Sender, Länder, Genres). Seite: `src/pages/RadioPage.tsx`.
- **Nur zuverlässig abspielbare Sender:** HTTPS-Streams (http blockieren Browser auf HTTPS-Seiten), kein HLS
  (`.m3u8` braucht in Chrome eine Zusatzbibliothek), bekannte Codecs (MP3/AAC/OGG/Opus), zuletzt erreichbar.
  Dubletten mit gleichem Namen werden zusammengefasst.
- **Abspielen:** Die Stream-Adresse wird über `/json/url/<id>` geholt. Das zählt laut Radio-Browser-Richtlinien den
  Klick. Die Senderliste wird zur Warteschlange, sodass man mit Weiter/Zurück **zappen** kann.
- **Live im Player:** kein Fortschrittsbalken und kein Spulen, stattdessen eine „LIVE“-Anzeige. „Zurück“ wechselt
  immer zum vorherigen Sender. Nach einer Pause verbindet sich der Stream neu, statt zeitversetzt zu spielen.
- **Land:** Die Voreinstellung kommt aus der Browsersprache (z.B. `de-CH` → Schweiz) und wird gespeichert.
  Die **Namenssuche läuft weltweit**, der Länderfilter gilt beim Stöbern und für Genres.
- **Lieblingssender:** über das Herz. Sie erscheinen oben auf der Radio-Seite, nicht unter „Lieblingssongs“.

### Equalizer, Aufnahme und Offline

- **Audio-Engine mit zwei Elementen** (`src/player/audioEngine.ts`): normale Wiedergabe und eine Web-Audio-Kette
  (`src/player/audioGraph.ts`): Bass (Low-Shelf 150 Hz) → Mitten (Peaking 1 kHz) → Höhen (High-Shelf 4,5 kHz)
  → Aufnahme-Abgriff und Lautstärke. Die Kette wird **nur benutzt, solange der Equalizer an ist oder aufgenommen
  wird**. Sonst läuft alles wie vorher, auch die Hintergrund-Wiedergabe auf dem iPhone. Beim Umschalten bleibt die
  Position erhalten.
- **Ohne CORS kein Web Audio:** Fremde Server müssen den Zugriff erlauben, sonst wäre der Ton über Web Audio stumm.
  Die meisten Radiosender und Audius erlauben ihn. Scheitert das Effekt-Element, wechselt die Engine automatisch
  auf normale Wiedergabe. Der Titel spielt weiter, nur ohne Equalizer, und das Panel zeigt einen Hinweis.
- **Aufnahme** (`src/player/recorder.ts`): nur **Radiosender**, als private Kopie einer öffentlichen Sendung.
  MediaRecorder (WebM/Opus, in Safari M4A) nimmt den Abgriff auf. Gespeichert wird unter „Lokale Dateien“, dort
  offline abspielbar und über „…“ → „Als Datei speichern“ auf das Gerät exportierbar. Wechselt der Sender, wird
  automatisch gespeichert. Songs von Audius oder Jamendo werden bewusst nicht aufgenommen.
- **Offline-Playlists** (`src/player/offline.ts`, `src/store/offlineStore.ts`): „Offline speichern“ auf der
  Playlist-Seite lädt nur Titel mit **Download-Freigabe** herunter (Audius `is_downloadable`, Jamendo
  `audiodownload_allowed`) und legt sie in IndexedDB ab (`offlineAudio`). Beim Abspielen hat die Offline-Kopie
  Vorrang, ganz ohne Netz. Eigene Dateien, Aufnahmen und Demo-Tracks sind ohnehin offline verfügbar.

### Bibliothek

- `src/store/libraryStore.ts` (Zustand + localStorage, Schlüssel `tonfluss.library`).
- **Likes** → „Lieblingssongs“ (`/library/liked`). **Playlists** → `/playlist/<id>`. Umbenennen inline (Enter
  speichert, Esc bricht ab), Löschen mit Bestätigungsdialog.
- **Drag & Drop** mit `@dnd-kit`: Griff links ziehen oder per Tastatur Griff fokussieren, Leertaste, Pfeiltasten,
  Leertaste zum Ablegen.
- **„…“-Menü** pro Titel: Als Nächstes spielen, Zur Warteschlange, Zur Playlist hinzufügen, Zum Künstler/Album.
- **Verlauf:** höchstens 50 Einträge, ohne Duplikate. Home zeigt sechs als Schnellstart.

### Lokale Dateien

- Seite `/library/local`: „Dateien hinzufügen“ oder Dateien irgendwo auf die App ziehen.
- [`music-metadata`](https://github.com/Borewit/music-metadata) liest die Tags (wird erst beim ersten Import
  geladen). Ohne Tags wird der Dateiname ausgewertet, z.B. „03 - Künstler - Titel.mp3“.
- IndexedDB (`tonfluss` → `localMeta` + `localAudio`). `navigator.storage.persist()` bittet den Browser, die Daten
  nicht automatisch zu löschen. Die Seite zeigt den belegten Speicher an.
- Übersprungen werden: Nicht-Audio, nicht unterstützte Formate, Duplikate (Name und Größe) und beschädigte Dateien.
  Ist der Speicher voll, bricht der Import mit einem Hinweis ab.

### PWA

- [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/) (Workbox `generateSW`). Konfiguration in
  `vite.config.ts`. Der Service Worker existiert nur im Produktions-Build.
- **Vorab gecacht:** App-Shell und die Demo-Tracks (ca. 4,6 MB). Unterseiten funktionieren offline über einen SPA-Fallback.
- **Laufzeit-Cache:** Jamendo-API *Network First* (6 s Timeout, 3 Tage), Cover *Stale While Revalidate*
  (30 Tage). **Audio-Streams werden nicht gecacht.**
- **Updates:** Hinweis mit „Aktualisieren“, kein ungefragtes Neuladen während der Wiedergabe.

---

## Architektur

### Ordnerstruktur

```
├─ public/
│  ├─ demo/                     Demo-Tracks (WAV) + Cover (SVG), CC0
│  ├─ logo.svg, *.png           Logo und App-Icons
│  ├─ _redirects, _headers      Cloudflare-Pages-Konfiguration
├─ scripts/                     Demo-Audio- und Icon-Generator (Node, ohne Abhängigkeiten)
├─ src/
│  ├─ main.tsx, App.tsx         Einstieg + Routen
│  ├─ index.css                 Tailwind v4 + Tonfluss-Theme (@theme-Tokens)
│  ├─ types/music.ts            gemeinsames Datenmodell (Track, Artist, Album, Playlist)
│  ├─ providers/                Musikquellen hinter einem gemeinsamen Interface
│  │  ├─ types.ts               MusicProvider-Interface + ProviderError
│  │  ├─ registry.ts, index.ts  Registrierung, globale IDs
│  │  ├─ search.ts              Suche über alle Quellen
│  │  ├─ demo/  jamendo/  local/
│  ├─ player/                   Queue (rein), Audio-Engine, Media Session, Tastenkürzel
│  ├─ store/                    Zustand-Stores: player, library, local, toast
│  ├─ lib/                      Hooks, Storage, Format, Installieren
│  ├─ components/               layout/, music/, player/, local/, pwa/, ui/
│  ├─ pages/                    Home, Suche, Bibliothek, Lieblingssongs, Lokale Dateien,
│  │                            Album, Künstler, Genre, Playlist, Über
│  └─ test/                     Test-Hilfen (Fixtures, Test-Audiodateien)
├─ vercel.json, .nvmrc, .env.example, LICENSE
```

### Neue Musikquelle hinzufügen (z.B. Internet Archive)

Jede Quelle implementiert `MusicProvider` aus `src/providers/types.ts`. Pflicht sind nur `isAvailable`, `getTrack`
und `resolveStreamUrl`. Suche, Genres, Regale (`getShelves`), Künstler und Alben sind optional. Die UI nutzt nur,
was eine Quelle anbietet. Audius (`src/providers/audius/`) ist ein vollständiges Beispiel.

1. `ProviderId` in `src/types/music.ts` erweitern, z.B. um `'archive'`.
2. `src/providers/archive/index.ts` anlegen und das Interface implementieren. IDs als `archive:<id>` vergeben, Fehler
   als `ProviderError` werfen (`rate-limit`, `offline`, `not-found`, `not-configured` …), damit die UI sie passend anzeigt.
3. In `src/providers/index.ts` mit `registerProvider(...)` registrieren. Die Reihenfolge bestimmt die Reihenfolge
   auf der Startseite.
4. Suche, Startseiten-Regale, Genres (`/genre/archive:<tag>`) und Detailseiten (`/album/archive:…`) funktionieren
   dann automatisch.
5. Unit-Tests nach dem Muster von `src/providers/audius/audius.test.ts` (Fake-`fetch`).

---

## Tests

`npm test`: 153 Unit-Tests mit Vitest in der Node-Umgebung, ohne Browser. Dazu kommen
`providers/audius/audius.test.ts` (Mapper, Filter, Lizenzen, Cover-Ersatzserver, Fehler, Stream-URL) und
`providers/radio/radio.test.ts` (Sender-Filter, Dubletten, Server-Ausweichen, Klick-Zählung, Land aus der Sprache).

| Datei | Inhalt |
|---|---|
| `player/queue.test.ts` | Queue: Laden, Weiter/Zurück, Repeat, Shuffle, Einreihen, Entfernen, Verschieben |
| `store/playerStore.test.ts` | Player-Logik: Abspielen, Titelende, Repeat „einer“, defekte Titel, Lautstärke |
| `player/audioEngine.test.ts` | Audio-Engine mit Fake-Audio-Element: Laden, Seek, Titelende, Fehler → Überspringen, externe Pause, Verlauf |
| `player/shortcuts.test.ts` | Tastenkürzel, inaktiv in Eingabefeldern und auf Drag-Griffen |
| `store/libraryStore.test.ts` | Likes, Playlists, Sortierung, Verlauf, Aufräumen |
| `providers/jamendo/jamendo.test.ts` | Mapper, Lizenz-Erkennung, Fehlerarten, Cache |
| `providers/local/local.test.ts` | Dateinamen-Parser, ID3-Tags inkl. Cover, IndexedDB-Ablage, Import |
| `providers/search.test.ts`, `lib/format.test.ts` | Suche über alle Quellen, Formatierung |

---

## Fehlerbehebung

| Problem | Lösung |
|---|---|
| Keine Jamendo-Titel, nur der Hinweis „Jamendo verbinden“ | `VITE_JAMENDO_CLIENT_ID` in `.env.local` setzen und den Dev-Server **neu starten**. Beim Hosting: Variable setzen und **neu deployen**. |
| „Der Jamendo-API-Key ist ungültig“ | Client ID (nicht das Secret) im Developer-Portal prüfen. |
| „Jamendo hat diese App (Client-ID) gesperrt“ | Die Client-ID ist bei Jamendo gesperrt, z.B. weil sie aus einem öffentlichen Beispiel stammt. Eine eigene App im Developer-Portal anlegen. Audius funktioniert unabhängig davon. |
| Einzelne Audius-Cover fehlen | Ein Audius-Content-Server ist gerade nicht erreichbar. Die App probiert automatisch Ersatz-Server, sonst erscheint ein Platzhalter. |
| „Zu viele Anfragen“ | Das Jamendo-Kontingent ist erschöpft. Kurz warten. Antworten werden zwischengespeichert. |
| Nach einem Update ist die alte Version zu sehen | Hinweis „Aktualisieren“ anklicken. Notfalls DevTools → *Application* → *Service Workers* → *Unregister*. |
| Dev-Server meldet „Invalid hook call“ nach `npm install` neuer Pakete | Dev-Server neu starten und die Seite neu laden. Neue Laufzeit-Pakete in `optimizeDeps.include` (`vite.config.ts`) eintragen. |
| `npm install` warnt wegen `esbuild` „install scripts not yet covered by allowScripts“ | Unkritisch, Build und Dev-Server funktionieren. Optional: `npm install-scripts approve esbuild`. |
| Import meldet „Speicher voll“ | Dateien unter „Lokale Dateien“ löschen oder dem Browser mehr Speicher erlauben. |
| Eigene Datei wird „nicht unterstützt“ | Der Browser kann das Format nicht abspielen (z.B. FLAC in älterem Safari). In MP3 oder M4A umwandeln. |

---

## Datenschutz

- Kein Konto, keine Cookies, keine Analyse- oder Werbedienste.
- Bibliothek und Einstellungen liegen im localStorage, eigene Dateien in der IndexedDB des Browsers. Sie verlassen
  das Gerät nicht.
- Anfragen gehen nur an `api.audius.co` und die Audius-Content-Server sowie, falls eingerichtet, an
  `api.jamendo.com` und die Jamendo-Server, jeweils für Suche, Metadaten, Bilder und Streams. Dabei werden
  Suchbegriffe und die IP-Adresse an diese Dienste übertragen.

---

## Annahmen

Entscheidungen, die im Auftrag offen waren:

**Allgemein & Design**
- **Name & Design:** „Tonfluss“, eigenes Wellen-Logo. Palette: Tinten-Violett (`ink`), Akzent Koralle (`ember`),
  Zweitakzent Violett (`dusk`). Keine Anlehnung an fremde Marken.
- **Sprache der UI:** Deutsch.
- **Lizenz des Codes:** MIT. Kann vor der Veröffentlichung geändert werden, Inhaber in `LICENSE` anpassen.
- **Icons:** eigene kleine SVG-Icon-Komponente statt Icon-Bibliothek.
- **Tailwind v4** mit `@tailwindcss/vite` (Theme über `@theme` in `index.css`, keine `tailwind.config.js`).
- **Routing:** `BrowserRouter` mit SPA-Fallback. Adressen enthalten globale IDs (`/album/jamendo:12345`) und sind teilbar.

**Musikquellen**
- **Jamendo-Key als `VITE_JAMENDO_CLIENT_ID`:** landet ohne Backend zwangsläufig im JavaScript, wird aber nie eingecheckt.
- **Genres:** kuratierte Liste von 16 Jamendo-Tags. Jamendo bietet keinen Endpunkt für „alle Genres“.
- **„Neu erschienen“** zeigt die neuesten Titel (nicht Alben), damit sie direkt abspielbar sind.
- **Suche** über alle Quellen parallel. Fällt eine aus, erscheinen die übrigen Ergebnisse mit einem Hinweis.
- **Demo-Tracks:** selbst synthetisiert (CC0) und als WAV gespeichert (ohne Encoder-Abhängigkeit). Detailseiten
  gibt es für sie nicht.

- **Audius als zweite Quelle** (nachträglich ergänzt): ohne Key nutzbar und mit aktueller Musik. Weil Audius-Musik
  meist nicht CC-lizenziert ist, gibt es statt einer Lizenzangabe die Namensnennung mit Link zur Originalseite.
  Audius-Regale stehen auf der Startseite vor Jamendo.
- **Genres pro Quelle:** Audius und Jamendo haben unterschiedliche Genre-Namen und werden deshalb getrennt angezeigt.
  Adressen: `/genre/audius:Hip-Hop%2FRap`. Alte Adressen ohne Quelle (`/genre/jazz`) gelten als Jamendo.
- **Gesperrte Quelle = ein Hinweis:** Ist eine Quelle grundsätzlich nicht nutzbar (z.B. Jamendo-Key gesperrt), zeigt
  die Startseite einen einzigen Hinweis statt einer Fehlermeldung pro Regal.

**Player**
- Gespeichert werden nur Einstellungen (Lautstärke, Stumm, Shuffle, Repeat). Die Warteschlange beginnt nach dem
  Neuladen leer.
- „Zurück“ springt nach mehr als 3 s an den Titelanfang. Shuffle lässt den aktuellen Titel vorne.
  Repeat „einer“ wirkt nur am Titelende.
- ↑/↓ steuern die Lautstärke, dafür entfällt das Scrollen mit den Pfeiltasten (Bild↑/↓ und Maus gehen weiter).
- Debugging: Im Dev-Modus sind die Stores als `window.__player`, `window.__library` und `window.__local` erreichbar
  (nicht im Produktions-Build).

**Bibliothek & lokale Dateien**
- Bibliothek in localStorage (kleine, synchron lesbare Daten), Audiodateien in IndexedDB.
- Gespeicherte Titel sind Schnappschüsse der Metadaten (funktionieren offline), Unbenutztes wird automatisch entfernt.
- Keine Duplikate in Playlists. Drag & Drop mit `@dnd-kit`, weil das native HTML-Drag & Drop auf Touchgeräten und
  per Tastatur nicht funktioniert.
- Lokale Dateien: keine Synchronisation zwischen Geräten. Duplikate werden über Name und Größe erkannt.
  „Beschädigt“ heißt: Der Browser kann die Datei nicht laden (8 s Zeitlimit).
- Cover lokaler Titel bekommen pro Sitzung eine neue Blob-URL. Gespeicherte Schnappschüsse werden beim Start
  automatisch aktualisiert.

**PWA & Deployment**
- Update-Strategie „prompt“ (kein ungefragtes Neuladen während der Wiedergabe).
- Demo-Tracks im Precache (ca. 4 MB), damit auch der erste Offline-Start etwas abspielen kann.
- Kein Service Worker im Dev-Server. `optimizeDeps.include` verhindert gemischte React-Chunks beim Entwickeln.
- Vollbild-Player nur mobil erreichbar, auf dem Desktop zeigt die Player-Leiste bereits alles.
- **Keine Content-Security-Policy** in den Hosting-Headern: Die Stream- und Bild-Hosts von Jamendo ließen sich ohne
  echten Key nicht vollständig prüfen, und eine zu strenge CSP würde die Wiedergabe still blockieren. Gesetzt sind
  `nosniff`, `Referrer-Policy`, `Permissions-Policy` und `X-Frame-Options`. Eine CSP lässt sich nach dem ersten
  Deployment ergänzen, z.B. `default-src 'self'; img-src 'self' blob: data: https://*.jamendo.com;
  media-src 'self' blob: https://*.jamendo.com; connect-src 'self' https://api.jamendo.com`. Danach die Konsole
  auf blockierte Anfragen prüfen.
