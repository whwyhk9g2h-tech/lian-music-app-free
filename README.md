# Tonfluss

**Kostenlose Musik-Web-App für dich und deine Freunde:** Songs und Musikvideos über den **offiziellen YouTube-Player**,
**zehntausende Radiosender** und deine **eigenen Audiodateien**. Kein Konto, keine eigene Werbung, als App
installierbar (PWA).

React · TypeScript · Vite · Tailwind CSS · Zustand · Cloudflare Pages (+ eine kleine Pages Function) im Gratis-Tier.

## Funktionen

- **YouTube-Musik:** Suche (mit Enter), Musik-Trends für dein Land, die USA und Großbritannien, 12 Genres,
  Künstlerseiten (= YouTube-Kanäle). Abgespielt wird im **offiziellen, sichtbaren YouTube-Player** (Video-Fenster
  über der Player-Leiste), gesteuert über die Player-Leiste der App.
- **Player:** Play/Pause, Vor/Zurück, Springen, Lautstärke, Shuffle, Repeat, Warteschlange, Tastenkürzel,
  Sperrbildschirm-Steuerung (Media Session).
- **Radio:** Zehntausende Live-Sender (radio-browser.info, ohne Key). Suche, Land, Genre, Lieblingssender, Zappen.
- **Bibliothek:** Liken, Playlists (Drag & Drop), „Zuletzt gehört“. YouTube-Titel, Sender und eigene Dateien mischbar.
- **Klang & Aufnahme:** Equalizer (Bass/Mitten/Höhen) und private Radio-Aufnahmen – für Radio und eigene Dateien.
- **Eigene Dateien:** MP3, M4A, FLAC, OGG, WAV … lokal im Browser (IndexedDB), offline abspielbar.
- **PWA, Mobil, Barrierefrei, Robust:** installierbar, Vollbild-Player, Tastaturbedienung, Fehler und Tageslimit
  werden verständlich angezeigt.

### Was mit YouTube bewusst NICHT geht (YouTube-Richtlinien)

| Wunsch | Warum nicht |
|---|---|
| Nur Ton, ohne Video | Der Player muss sichtbar sein (mind. 200 × 200 px). Das Video-Fenster lässt sich schließen – dann pausiert die Musik. |
| Im Hintergrund / bei gesperrtem Bildschirm weiterhören | Hintergrund-Wiedergabe ist für eingebettete Player nicht erlaubt. |
| Herunterladen / offline hören | Verboten. Offline gehen nur eigene Dateien und Radio-Aufnahmen. |
| Equalizer, Aufnahme | Der Ton des YouTube-Players darf nicht abgegriffen oder verändert werden. |
| Werbung ausblenden | YouTube kann im Player Werbung zeigen. Die App blockiert sie nicht. |

---

## Schnellstart

Voraussetzung: [Node.js](https://nodejs.org/) **20 LTS oder neuer**.

```bash
npm install
npm run dev                     # http://localhost:5173
```

Ohne YouTube-Schlüssel laufen Radio, eigene Dateien, Bibliothek und Equalizer sofort. YouTube-Bereiche zeigen den
Hinweis „YouTube ist noch nicht eingerichtet“.

### YouTube-API-Schlüssel einrichten (kostenlos)

Der Schlüssel liegt **nur auf dem Server** (Cloudflare Pages Function `functions/api/youtube.ts`), nie im
JavaScript der App und nie im Repository.

1. **[console.cloud.google.com](https://console.cloud.google.com/)** öffnen (Google-Konto nötig) → oben
   **Projekt auswählen → Neues Projekt** (z.B. „Tonfluss“).
2. **APIs & Dienste → Bibliothek** → „**YouTube Data API v3**“ suchen → **Aktivieren**.
3. **APIs & Dienste → Anmeldedaten → Anmeldedaten erstellen → API-Schlüssel**. Den Schlüssel kopieren.
4. Schlüssel **einschränken** (Stift-Symbol): unter „API-Einschränkungen“ nur **YouTube Data API v3** erlauben.
   (Keine Website-Einschränkung: Die Anfragen kommen vom Cloudflare-Server, nicht aus dem Browser.)
5. **Cloudflare-Dashboard → Workers & Pages → dein Projekt → Settings → Variables and Secrets → Add**:
   Name `YOUTUBE_API_KEY`, Typ **Secret**, Wert = dein Schlüssel. Für *Production* speichern.
6. **Neu deployen** (Deployments → „Retry deployment“ oder einfach den nächsten Push). Fertig.

Keine Kreditkarte nötig: Ohne Abrechnungskonto stoppt Google beim Limit einfach, es entstehen keine Kosten.

### Tageslimit (Kontingent)

Google gibt pro Projekt **10.000 Punkte pro Tag** (Reset um Mitternacht pazifischer Zeit, ca. 9 Uhr in der Schweiz).

| Aktion | Kosten | Pro Tag möglich |
|---|---|---|
| Suche (auch Genre-Seiten) | 100 Punkte | ca. 100 – **für alle Nutzer:innen zusammen** |
| Trends, Künstlerseite | 1–3 Punkte | tausende |
| Abspielen | 0 Punkte | unbegrenzt |

Damit das reicht:
- **Gemeinsamer Cache auf dem Server** (Cloudflare-Edge): Gleiche Anfragen kosten nur einmal (Suche 24 h, Trends 2 h,
  Kanäle 12 h). Sucht jemand nach „Drake“, ist das für alle anderen gratis.
- Zusätzlicher Cache im Browser und im Service Worker.
- Gesucht wird erst mit **Enter**, nicht bei jedem Tastendruck.
- Ist das Limit erreicht, erscheint „Die YouTube-Suche ist für heute aufgebraucht“. Gecachte Inhalte, Abspielen,
  Radio und eigene Dateien funktionieren weiter. Mehr Kontingent kann man bei Google kostenlos beantragen
  (Audit-Formular), das dauert aber einige Wochen.

### Lokal mit YouTube entwickeln (optional)

```bash
# Datei .dev.vars anlegen (steht in .gitignore) mit der Zeile:  YOUTUBE_API_KEY=dein-schlüssel
npm run dev:full                # baut die App und startet Cloudflare lokal: http://localhost:8788
```

`npm run dev` allein holt YouTube-Daten über die Live-App (Weiterleitung von `/api`, siehe `API_PROXY` in `vite.config.ts`). Mit eigener lokaler Function: `npm run dev:api` und `API_PROXY=http://localhost:8788 npm run dev`.

### Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver mit Hot Reload (http://localhost:5173) |
| `npm run dev:full` | Build + Cloudflare lokal inkl. YouTube-Function (http://localhost:8788) |
| `npm test` | Unit-Tests (Vitest), inkl. Function und YouTube-Player-Anbindung |
| `npm run typecheck` | TypeScript prüfen |
| `npm run build` | Produktions-Build nach `dist/` inkl. Service Worker |
| `npm run generate:icons` | App-Icons neu erzeugen (`public/*.png`) |

---

## Deployment (Cloudflare Pages)

Die App ist eine statische Seite (`dist/`) plus **eine Pages Function** (`functions/api/youtube.ts`), die Cloudflare
automatisch mit deployt. Das Repository ist mit Cloudflare verbunden: Jeder Push auf `main` deployt automatisch.

1. Repository verbinden: **Workers & Pages → Create → Pages → Connect to Git**.
2. Build command `npm run build`, Output `dist`.
3. Secret `YOUTUBE_API_KEY` setzen (siehe oben) und neu deployen.

| Datei | Zweck |
|---|---|
| `functions/api/youtube.ts` | Zwischenserver für die YouTube Data API (Schlüssel, Cache, Limit-Schutz) |
| `public/_redirects`, `public/_headers` | SPA-Fallback, Cache- und Sicherheits-Header |
| `.nvmrc` | Node-Version für den Build |

> **Vercel:** Die statische App läuft dort weiter, die YouTube-Function aber nicht (sie nutzt Cloudflare-APIs).

**Nach dem Deployment prüfen**
- [ ] `https://<projekt>.pages.dev/api/youtube?op=trending&region=CH` liefert JSON mit `items`
- [ ] Startseite zeigt die Musik-Trends, ein Titel spielt im Video-Fenster
- [ ] Unterseite direkt aufrufen (z.B. `/library`) funktioniert

---

## Lizenzen & Namensnennung

### YouTube

- Tonfluss nutzt ausschließlich offizielle Schnittstellen: **YouTube Data API v3** (Suche, Trends, Kanäle – nur
  Metadaten) und den **YouTube IFrame Player** (Wiedergabe). Es gelten die
  [YouTube-Nutzungsbedingungen](https://www.youtube.com/t/terms), die
  [YouTube API Services Terms](https://developers.google.com/youtube/terms/api-services-terms-of-service) und die
  [Datenschutzerklärung von Google](https://policies.google.com/privacy).
- Die Rechte an den Videos liegen bei den Rechteinhabern. Gezeigt wird nur, was zum **Einbetten** freigegeben ist
  (`videoEmbeddable`); trotzdem gesperrte Videos werden mit Hinweis übersprungen.
- **Eingehalten:** Player sichtbar (mind. 200 × 200 px, nicht verdeckt), kein reiner Audio-Modus, keine
  Hintergrund-Wiedergabe, kein Download, kein Abgreifen des Tons, keine Werbe-Blockierung, Link „YouTube ↗“ zum
  Original, API-Daten werden höchstens 24 h zwischengespeichert.
- Die App ist **kostenlos und ohne eigene Werbung**. YouTube selbst kann im Player Werbung zeigen.

### Radiosender

- Senderverzeichnis von [radio-browser.info](https://www.radio-browser.info): eine freie, von der Community
  gepflegte Datenbank, ausdrücklich für Apps gedacht und ohne Key.
- Tonfluss spielt nur die **öffentlichen Live-Streams** direkt von den Servern der Sender ab. Es wird nichts
  aufgezeichnet, gespeichert oder weiterverbreitet. Die Rechte an den Programmen liegen bei den Sendern.
- **Aufnahmen** sind nur für private Zwecke gedacht. Die App weist darauf hin. Weitergeben oder Veröffentlichen
  ist nicht erlaubt.
- **TuneIn** ist nicht eingebaut: TuneIn hat keine offene, kostenlose Schnittstelle, und das Abgreifen der Sender
  verstieße gegen die Nutzungsbedingungen.

### Weitere Inhalte

| Inhalt | Lizenz |
|---|---|
| Quellcode | MIT (`LICENSE`) |
| Logo, App-Icons | CC0 1.0, eigene Gestaltung |
| Eigene Dateien der Nutzer:innen | bleiben im Browser, nur Musik verwenden, die man besitzt oder nutzen darf |

Keine Inhalte von Spotify, kein Scraping, keine inoffiziellen YouTube-Werkzeuge (youtube-dl o. ä.).

---

## Funktionen im Detail

### Player

- **Architektur:** `src/player/queue.ts` (reine Funktionen) → `src/store/playerStore.ts` (Zustand) →
  `src/player/audioEngine.ts` (Audio-Elemente bzw. YouTube-Player, abonniert den Store). Queue und Store kennen kein DOM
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

### YouTube

- **Server:** `server/youtube.ts` (Logik, getestet) und `functions/api/youtube.ts` (Cloudflare-Einstieg).
  Endpunkt `/api/youtube?op=…`: `search` (search.list, Kategorie Musik, nur einbettbare Videos, danach
  videos.list für Dauer und Status), `trending` (videos.list chart=mostPopular, Kategorie Musik, je Land),
  `channel` (Kanal → Uploads-Playlist → Videos), `playlist`, `videos`. Eingaben werden streng geprüft
  (Video-, Kanal- und Länder-IDs), Suchbegriffe kleingeschrieben und gekürzt (bessere Cache-Treffer).
- **Fehler:** Limit erreicht → HTTP 429 „quota“, kein oder ungültiger Schlüssel → 503 „not-configured“. Bereits
  gecachte Antworten werden auch ohne Schlüssel weiter ausgeliefert. Anfragen fremder Websites werden abgelehnt.
- **App:** `src/providers/youtube/`: `api.ts` (Aufrufe + Browser-Cache), `mappers.ts` (Titel aufräumen: „Official
  Video“, „Lyrics“, „- Topic“, „Künstler - Titel“ trennen), `index.ts` (Provider, Genres, Trend-Regale).
- **Wiedergabe:** `src/player/youtubeBackend.ts` steuert den IFrame-Player (youtube-nocookie.com, ohne YouTube-
  Bedienelemente, gesteuert über die App). `src/components/player/VideoDock.tsx` ist das Video-Fenster: Desktop
  unten rechts (356 × 200), Handy volle Breite über der Player-Leiste, im Vollbild-Player anstelle des Covers. Die
  Audio-Engine leitet YouTube-Titel automatisch dorthin um (`playback: 'youtube'` im Provider).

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
  Die meisten Radiosender erlauben ihn. YouTube-Titel laufen gar nicht über Web Audio. Scheitert das Effekt-Element, wechselt die Engine automatisch
  auf normale Wiedergabe. Der Titel spielt weiter, nur ohne Equalizer, und das Panel zeigt einen Hinweis.
- **Aufnahme** (`src/player/recorder.ts`): nur **Radiosender**, als private Kopie einer öffentlichen Sendung.
  MediaRecorder (WebM/Opus, in Safari M4A) nimmt den Abgriff auf. Gespeichert wird unter „Lokale Dateien“, dort
  offline abspielbar und über „…“ → „Als Datei speichern“ auf das Gerät exportierbar. Wechselt der Sender, wird
  automatisch gespeichert. YouTube-Titel werden nie aufgenommen.
- **Offline:** Eigene Dateien und Aufnahmen liegen in IndexedDB und laufen ohne Netz. YouTube-Titel brauchen
  immer Internet (Download verboten); die Offline-Leiste einer Playlist sagt das.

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
- **Vorab gecacht:** die App-Shell. Unterseiten funktionieren offline über einen SPA-Fallback (außer `/api/*`).
- **Laufzeit-Cache:** `/api/youtube` *Network First* (8 s Timeout, 3 Tage – nur Listen/Metadaten), Bilder
  *Stale While Revalidate* (30 Tage). **Audio-Streams und Videos werden nicht gecacht.**
- **Updates:** Hinweis mit „Aktualisieren“, kein ungefragtes Neuladen während der Wiedergabe.

---

## Architektur

### Ordnerstruktur

```
├─ public/
│  ├─ logo.svg, *.png           Logo und App-Icons
│  ├─ _redirects, _headers      Cloudflare-Pages-Konfiguration
├─ functions/                   Cloudflare Pages Function: /api/youtube (dünner Einstieg)
├─ server/                      Logik des YouTube-Zwischenservers + Tests (außerhalb von functions/, damit keine Routen entstehen)
├─ scripts/                     Icon-Generator (Node, ohne Abhängigkeiten)
├─ src/
│  ├─ main.tsx, App.tsx         Einstieg + Routen
│  ├─ index.css                 Tailwind v4 + Tonfluss-Theme (@theme-Tokens)
│  ├─ types/music.ts            gemeinsames Datenmodell (Track, Artist, Album, Playlist)
│  ├─ providers/                Musikquellen hinter einem gemeinsamen Interface
│  │  ├─ types.ts               MusicProvider-Interface + ProviderError
│  │  ├─ registry.ts, index.ts  Registrierung, globale IDs
│  │  ├─ search.ts              Suche über alle Quellen
│  │  ├─ youtube/  radio/  local/
│  ├─ player/                   Queue (rein), Audio-Engine, YouTube-Backend, Media Session, Tastenkürzel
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
was eine Quelle anbietet. Radio (`src/providers/radio/`) ist ein vollständiges Beispiel. Spielt eine Quelle nicht über eine Audio-Adresse, setzt sie `playback` (wie YouTube).

1. `ProviderId` in `src/types/music.ts` erweitern, z.B. um `'archive'`.
2. `src/providers/archive/index.ts` anlegen und das Interface implementieren. IDs als `archive:<id>` vergeben, Fehler
   als `ProviderError` werfen (`rate-limit`, `offline`, `not-found`, `not-configured` …), damit die UI sie passend anzeigt.
3. In `src/providers/index.ts` mit `registerProvider(...)` registrieren. Die Reihenfolge bestimmt die Reihenfolge
   auf der Startseite.
4. Suche, Startseiten-Regale, Genres (`/genre/archive:<tag>`) und Detailseiten (`/album/archive:…`) funktionieren
   dann automatisch.
5. Unit-Tests nach dem Muster von `src/providers/youtube/youtube.test.ts` (Fake-`fetch`).

---

## Tests

`npm test`: Unit-Tests mit Vitest in der Node-Umgebung, ohne Browser.

| Datei | Inhalt |
|---|---|
| `player/queue.test.ts` | Queue: Laden, Weiter/Zurück, Repeat, Shuffle, Einreihen, Entfernen, Verschieben |
| `store/playerStore.test.ts` | Player-Logik: Abspielen, Titelende, Repeat „einer“, defekte Titel, Lautstärke |
| `player/audioEngine.test.ts` | Audio-Engine mit Fake-Audio-Element und Fake-YouTube-Player: Laden, Seek, Titelende, Fehler → Überspringen, externe Pause, Verlauf, Umschalten Audio ↔ YouTube |
| `player/shortcuts.test.ts` | Tastenkürzel, inaktiv in Eingabefeldern und auf Drag-Griffen |
| `store/libraryStore.test.ts` | Likes, Playlists, Sortierung, Verlauf, Aufräumen, Migration (entfernte Quellen) |
| `server/youtube.test.ts` | Zwischenserver: Eingaben prüfen, Dauer-Format, Filter, Limit-/Schlüssel-Fehler, gemeinsamer Cache |
| `providers/youtube/youtube.test.ts` | Titel aufräumen, Mapping, API-Client-Fehler, Provider (Genres, Trends, Kanäle) |
| `providers/radio/radio.test.ts` | Sender-Filter, Dubletten, Server-Ausweichen, Klick-Zählung, Land |
| `player/offline.test.ts`, `player/recorder.test.ts` | Offline-Regeln, Aufnahme nur bei Radio |
| `providers/local/local.test.ts` | Dateinamen-Parser, ID3-Tags inkl. Cover, IndexedDB-Ablage, Import |
| `providers/search.test.ts`, `lib/format.test.ts` | Suche über alle Quellen, Formatierung |

---

## Fehlerbehebung

| Problem | Lösung |
|---|---|
| „YouTube ist noch nicht eingerichtet“ | Secret `YOUTUBE_API_KEY` in Cloudflare setzen und **neu deployen**. Lokal: `.dev.vars` + `npm run dev:full`. Mit `npm run dev` allein gibt es keine YouTube-Daten. |
| „Die YouTube-Suche ist für heute aufgebraucht“ | Tageslimit erreicht. Ab ca. 9 Uhr geht es wieder. Trends und schon gesuchte Begriffe funktionieren weiter. |
| Ein Video wird übersprungen („erlaubt dieses Video nicht in anderen Apps“) | Der Rechteinhaber hat das Einbetten verboten. Lässt sich nicht umgehen. |
| Musik stoppt beim Sperren des Handys | So verlangt es YouTube (keine Hintergrund-Wiedergabe). Radio und eigene Dateien laufen im Hintergrund weiter. |
| Nach einem Update ist die alte Version zu sehen | Hinweis „Aktualisieren“ anklicken. Notfalls DevTools → *Application* → *Service Workers* → *Unregister*. |
| Dev-Server meldet „Invalid hook call“ nach `npm install` neuer Pakete | Dev-Server neu starten und die Seite neu laden. Neue Laufzeit-Pakete in `optimizeDeps.include` (`vite.config.ts`) eintragen. |
| `npm install` warnt wegen `esbuild` „install scripts not yet covered by allowScripts“ | Unkritisch, Build und Dev-Server funktionieren. Optional: `npm install-scripts approve esbuild`. |
| Import meldet „Speicher voll“ | Dateien unter „Lokale Dateien“ löschen oder dem Browser mehr Speicher erlauben. |
| Eigene Datei wird „nicht unterstützt“ | Der Browser kann das Format nicht abspielen (z.B. FLAC in älterem Safari). In MP3 oder M4A umwandeln. |

---

## Datenschutz

- Kein Konto. Die App selbst setzt keine Cookies und nutzt keine Analyse- oder Werbedienste.
- Bibliothek und Einstellungen liegen im localStorage, eigene Dateien in der IndexedDB des Browsers. Sie verlassen
  das Gerät nicht.
- **YouTube:** Suchbegriffe gehen an den eigenen Zwischenserver (Cloudflare) und von dort ohne deine IP an Google.
  Beim Abspielen lädt der YouTube-Player direkt von Google (youtube-nocookie.com); dabei erhält Google deine
  IP-Adresse und kann Cookies setzen und Werbung zeigen ([Datenschutzerklärung von Google](https://policies.google.com/privacy)).
- **Radio:** Senderliste von radio-browser.info, Streams direkt von den Sendern (IP-Adresse wird übertragen).

---

## Annahmen

Entscheidungen, die im Auftrag offen waren:

**Allgemein & Design**
- **Name & Design:** „Tonfluss“, eigenes Wellen-Logo. Futuristischer Neon-Look: Blau-Schwarz (`ink`), Neon-Cyan (`ember`), Violett (`dusk`), Glasflächen, fliessender Aurora-Hintergrund, Überschriften in Space Grotesk (selbst gehostet über @fontsource, kein Google-Fonts-Aufruf). Keine Anlehnung an fremde Marken.
- **Sprache der UI:** Deutsch.
- **Lizenz des Codes:** MIT. Kann vor der Veröffentlichung geändert werden, Inhaber in `LICENSE` anpassen.
- **Icons:** eigene kleine SVG-Icon-Komponente statt Icon-Bibliothek.
- **Tailwind v4** mit `@tailwindcss/vite` (Theme über `@theme` in `index.css`, keine `tailwind.config.js`).
- **Routing:** `BrowserRouter` mit SPA-Fallback. Adressen enthalten globale IDs (`/artist/youtube:UC…`) und sind teilbar.

**Musikquellen**
- **YouTube statt Jamendo/Audius/Demo** (Wunsch: „alle Lieder raus, Radio bleibt, Lieder über YouTube“).
  Alte Likes/Playlist-Einträge dieser Quellen werden beim ersten Start automatisch entfernt; Playlists bleiben.
- **Nur der offizielle Weg:** sichtbarer IFrame-Player statt „nur Ton“ – alles andere verstößt gegen die
  YouTube-Richtlinien (siehe oben).
- **Zwischenserver statt Schlüssel im Browser:** schützt den Schlüssel und spart über den gemeinsamen Cache Kontingent.
- **Suche nur mit Enter** wegen der 100 Punkte pro Suche. Genre-Seiten sind Suchen und daher 24 h gecacht.
- **Trend-Regale:** eigenes Land (aus der Browsersprache), USA, Großbritannien.
- **Video-Fenster schließen = Pause**, weil Abspielen ohne sichtbaren Player nicht erlaubt ist.
- **Suche** über alle Quellen parallel. Fällt eine aus, erscheinen die übrigen Ergebnisse mit einem Hinweis.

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
- Kein Service Worker im Dev-Server. `optimizeDeps.include` verhindert gemischte React-Chunks beim Entwickeln.
- Vollbild-Player nur mobil erreichbar, auf dem Desktop zeigt die Player-Leiste bereits alles.
- **Keine Content-Security-Policy** in den Hosting-Headern: Radiosender streamen von tausenden verschiedenen Servern,
  eine CSP müsste `media-src https:` erlauben und brächte wenig. Gesetzt sind `nosniff`, `Referrer-Policy`
  (nötig für den YouTube-Player), `Permissions-Policy` und `X-Frame-Options`.
