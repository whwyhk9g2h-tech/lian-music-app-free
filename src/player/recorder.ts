/**
 * Aufnahme von Radiosendern (Live-Streams) für die private Nutzung.
 * Ablauf: Aufnahme anfordern → Engine schaltet auf die Web-Audio-Kette → MediaRecorder nimmt den Abgriff auf
 * → beim Stoppen wird die Datei unter "Lokale Dateien" gespeichert.
 * Songs (Audius, Jamendo) werden bewusst nicht aufgenommen – dafür gibt es "Offline speichern", wo erlaubt.
 */
import { usePlayerStore } from '@/store/playerStore';
import { useRecorderStore } from '@/store/recorderStore';
import { useLocalStore } from '@/store/localStore';
import { toast } from '@/store/toastStore';
import { fxGraph, webAudioSupported } from './audioGraph';

/** Bevorzugte Aufnahmeformate (erstes unterstütztes gewinnt). */
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'];

export function pickMimeType(isSupported: (m: string) => boolean): string | null {
  return MIME_CANDIDATES.find((m) => isSupported(m)) ?? null;
}

export function extensionFor(mime: string): string {
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  return 'webm';
}

/** "SRF 3 – 01.12.2026 21:30" */
export function recordingTitle(station: string, date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${station} – ${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Dateiname ohne Zeichen, die Windows/macOS nicht mögen. */
export function safeFileName(title: string, ext: string): string {
  return `${title.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120)}.${ext}`;
}

export function recordingSupported(): boolean {
  return webAudioSupported() && typeof MediaRecorder !== 'undefined';
}

let recorder: MediaRecorder | null = null;
let chunks: Blob[] = [];
let stopWatch: (() => void) | null = null;

const reset = () => useRecorderStore.setState({ active: false, phase: 'idle', startedAt: null, stationTitle: null, bytes: 0 });

/** Wartet, bis der Stream über die Effekt-Kette spielt (oder sich herausstellt, dass er es nicht kann). */
function waitForFx(timeoutMs = 10000): Promise<boolean> {
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      const p = usePlayerStore.getState();
      if (p.fxUnavailable) return resolve(false);
      if (fxGraph.active && fxGraph.stream && p.isPlaying && !p.buffering) return resolve(true);
      if (Date.now() - started > timeoutMs) return resolve(false);
      setTimeout(tick, 200);
    };
    tick();
  });
}

export async function startRecording(): Promise<void> {
  const player = usePlayerStore.getState();
  const track = player.items[player.index]?.track;
  if (useRecorderStore.getState().phase !== 'idle') return;
  if (!recordingSupported()) return toast('Dein Browser unterstützt keine Aufnahmen.', 'error');
  if (!track) return toast('Starte zuerst einen Radiosender.', 'error');
  if (!track.live) return toast('Aufnehmen geht nur bei Radiosendern.', 'error');
  const mime = pickMimeType((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) return toast('Dein Browser unterstützt kein passendes Aufnahmeformat.', 'error');

  if (!player.isPlaying) player.play();
  useRecorderStore.setState({ active: true, phase: 'starting', stationTitle: track.title, bytes: 0 });

  const ok = await waitForFx();
  // Abgebrochen oder Sender gewechselt, während wir gewartet haben?
  if (useRecorderStore.getState().phase !== 'starting') return;
  if (!ok || !fxGraph.stream) {
    reset();
    toast(
      usePlayerStore.getState().fxUnavailable
        ? 'Dieser Sender erlaubt keine Aufnahme im Browser. Probiere einen anderen Sender.'
        : 'Die Aufnahme konnte nicht gestartet werden.',
      'error',
    );
    return;
  }

  chunks = [];
  recorder = new MediaRecorder(fxGraph.stream, { mimeType: mime, audioBitsPerSecond: 128000 });
  recorder.ondataavailable = (e) => {
    if (e.data.size) {
      chunks.push(e.data);
      useRecorderStore.setState((s) => ({ bytes: s.bytes + e.data.size }));
    }
  };
  recorder.start(1000);
  const startedAt = Date.now();
  useRecorderStore.setState({ phase: 'recording', startedAt });

  // Sender gewechselt oder Wiedergabe beendet → automatisch speichern
  const uid = usePlayerStore.getState().items[usePlayerStore.getState().index]?.uid;
  stopWatch = usePlayerStore.subscribe((s) => {
    const curUid = s.items[s.index]?.uid;
    if (curUid !== uid) void stopRecording('Sender gewechselt – Aufnahme gespeichert.');
  });
}

export async function stopRecording(message?: string): Promise<void> {
  const state = useRecorderStore.getState();
  if (state.phase === 'starting') return reset();
  if (state.phase !== 'recording' || !recorder) return;
  stopWatch?.();
  stopWatch = null;
  useRecorderStore.setState({ phase: 'saving' });
  const rec = recorder;
  recorder = null;
  const mime = rec.mimeType || 'audio/webm';
  await new Promise<void>((resolve) => {
    rec.onstop = () => resolve();
    rec.stop();
  });
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  chunks = [];
  const duration = state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0;
  const title = recordingTitle(state.stationTitle ?? 'Radio', state.startedAt ? new Date(state.startedAt) : new Date());
  reset();
  if (blob.size < 1000) return toast('Die Aufnahme war zu kurz und wurde nicht gespeichert.', 'error');
  try {
    await useLocalStore.getState().addRecording(blob, {
      title,
      artist: 'Radio-Aufnahme',
      duration,
      fileName: safeFileName(title, extensionFor(mime)),
    });
    toast(message ?? `Aufnahme „${title}“ gespeichert – zu finden unter „Lokale Dateien“.`);
  } catch {
    toast('Die Aufnahme konnte nicht gespeichert werden (Speicher voll?).', 'error');
  }
}
