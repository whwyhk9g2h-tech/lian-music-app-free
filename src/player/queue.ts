/**
 * Reine (DOM-freie) Queue-Logik. Alle Funktionen sind unveränderlich: Sie geben einen neuen Zustand zurück.
 *
 * Modell:
 * - `items`    Abspielreihenfolge (bei Shuffle gemischt)
 * - `original` Reihenfolge ohne Shuffle (für das Ausschalten von Shuffle)
 * - `index`    Position des aktuellen Titels in `items` (-1 = leer)
 * Jeder Eintrag hat eine eigene `uid`, damit derselbe Track mehrfach in der Queue stehen kann.
 */
import type { RepeatMode, Track } from '@/types/music';

export interface QueueItem {
  uid: string;
  track: Track;
}

export interface QueueState {
  items: QueueItem[];
  original: QueueItem[];
  index: number;
  shuffle: boolean;
  repeat: RepeatMode;
}

export type Rng = () => number;

/** Ab dieser Wiedergabezeit (s) springt "Zurück" an den Titelanfang statt zum vorherigen Titel. */
export const RESTART_THRESHOLD = 3;

let uidCounter = 0;
export function makeItem(track: Track): QueueItem {
  uidCounter += 1;
  return { uid: `q${uidCounter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, track };
}

export function emptyQueue(): QueueState {
  return { items: [], original: [], index: -1, shuffle: false, repeat: 'off' };
}

export function currentItem(s: QueueState): QueueItem | null {
  return s.items[s.index] ?? null;
}

export function upcoming(s: QueueState): QueueItem[] {
  return s.index < 0 ? s.items : s.items.slice(s.index + 1);
}

function shuffled<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Ersetzt die Queue durch `tracks` und startet bei `startIndex` (bezogen auf die Original-Reihenfolge). */
export function loadQueue(s: QueueState, tracks: Track[], startIndex = 0, rng: Rng = Math.random): QueueState {
  const original = tracks.map(makeItem);
  if (original.length === 0) return { ...s, items: [], original: [], index: -1 };
  const start = clamp(Math.floor(startIndex), 0, original.length - 1);
  if (!s.shuffle) return { ...s, items: original, original, index: start };
  const first = original[start];
  const rest = shuffled(
    original.filter((_, i) => i !== start),
    rng,
  );
  return { ...s, items: [first, ...rest], original, index: 0 };
}

/**
 * Index des nächsten Titels oder null, wenn die Queue zu Ende ist.
 * `auto` = Titel ist von selbst zu Ende gelaufen (dann greift "Wiederholen: einer").
 */
export function nextIndex(s: QueueState, auto: boolean): number | null {
  if (s.items.length === 0) return null;
  if (auto && s.repeat === 'one') return s.index;
  if (s.index + 1 < s.items.length) return s.index + 1;
  return s.repeat === 'off' ? null : 0;
}

export function next(s: QueueState, auto = false): { state: QueueState; ended: boolean } {
  const i = nextIndex(s, auto);
  if (i === null) return { state: s, ended: true };
  return { state: { ...s, index: i }, ended: false };
}

/** "Zurück": nach mehr als 3 s Titelanfang, sonst vorheriger Titel (bzw. letzter bei Repeat). */
export function prev(s: QueueState, currentTime: number): { state: QueueState; restart: boolean } {
  if (s.items.length === 0 || currentTime > RESTART_THRESHOLD) return { state: s, restart: true };
  if (s.index > 0) return { state: { ...s, index: s.index - 1 }, restart: false };
  if (s.repeat !== 'off') return { state: { ...s, index: s.items.length - 1 }, restart: false };
  return { state: s, restart: true };
}

/** Shuffle an: aktueller Titel bleibt vorne, der Rest wird gemischt. Aus: Original-Reihenfolge. */
export function setShuffle(s: QueueState, on: boolean, rng: Rng = Math.random): QueueState {
  if (on === s.shuffle) return s;
  const cur = currentItem(s);
  if (on) {
    if (!cur) return { ...s, shuffle: true, items: shuffled(s.original, rng), index: -1 };
    const rest = shuffled(
      s.original.filter((it) => it.uid !== cur.uid),
      rng,
    );
    return { ...s, shuffle: true, items: [cur, ...rest], index: 0 };
  }
  const index = cur ? s.original.findIndex((it) => it.uid === cur.uid) : -1;
  return { ...s, shuffle: false, items: s.original, index };
}

export function cycleRepeat(r: RepeatMode): RepeatMode {
  return r === 'off' ? 'all' : r === 'all' ? 'one' : 'off';
}

/** Fügt Titel als Nächstes oder ans Ende hinzu. Bei leerer Queue wird der erste neue Titel aktuell. */
export function enqueue(s: QueueState, tracks: Track[], mode: 'next' | 'end' = 'end'): QueueState {
  if (tracks.length === 0) return s;
  const added = tracks.map(makeItem);
  const cur = currentItem(s);
  let items: QueueItem[];
  let original: QueueItem[];
  if (mode === 'next' && cur) {
    items = [...s.items.slice(0, s.index + 1), ...added, ...s.items.slice(s.index + 1)];
    const oi = s.original.findIndex((it) => it.uid === cur.uid);
    original = [...s.original.slice(0, oi + 1), ...added, ...s.original.slice(oi + 1)];
  } else {
    items = [...s.items, ...added];
    original = [...s.original, ...added];
  }
  return {
    ...s,
    items,
    original: s.shuffle ? original : items,
    index: s.index < 0 ? s.items.length : s.index,
  };
}

/** Entfernt den Eintrag an Position `i` (in `items`). Wird der aktuelle entfernt, rückt der nächste nach. */
export function removeAt(s: QueueState, i: number): QueueState {
  if (i < 0 || i >= s.items.length) return s;
  const uid = s.items[i].uid;
  const items = s.items.filter((_, k) => k !== i);
  const original = s.shuffle ? s.original.filter((it) => it.uid !== uid) : items;
  let index = s.index;
  if (i < s.index) index -= 1;
  if (index >= items.length) index = items.length - 1;
  return { ...s, items, original, index };
}

/** Verschiebt einen Eintrag (Drag & Drop). Der aktuelle Titel bleibt aktuell. */
export function move(s: QueueState, from: number, to: number): QueueState {
  const n = s.items.length;
  if (from < 0 || from >= n || to < 0 || to >= n || from === to) return s;
  const cur = currentItem(s);
  const items = s.items.slice();
  const [it] = items.splice(from, 1);
  items.splice(to, 0, it);
  const index = cur ? items.findIndex((x) => x.uid === cur.uid) : -1;
  return { ...s, items, original: s.shuffle ? s.original : items, index };
}

export function jumpTo(s: QueueState, i: number): QueueState {
  if (i < 0 || i >= s.items.length) return s;
  return { ...s, index: i };
}
