/**
 * Verbindet den Player-Store mit einem HTMLAudioElement.
 * Store → Audio: Titelwechsel, Play/Pause, Seek, Lautstärke.
 * Audio → Store: Fortschritt, Dauer, Puffern, Ende, Fehler, externe Pausen (z.B. Kopfhörer abgezogen).
 */
import { usePlayerStore, type PlayerState } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { getProvider } from '@/providers';
import type { QueueItem } from './queue';
import * as MS from './mediaSession';

// MediaError-Codes laut HTML-Standard (die globale Klasse gibt es nicht überall, z.B. in Tests)
const MEDIA_ERR_NETWORK = 2;
const MEDIA_ERR_DECODE = 3;
const MEDIA_ERR_SRC_NOT_SUPPORTED = 4;

/** `createAudio` ist austauschbar, damit die Engine in Unit-Tests mit einem Fake-Element läuft. */
export function startAudioEngine(createAudio: () => HTMLAudioElement = () => new Audio()): () => void {
  const audio = createAudio();
  audio.preload = 'auto';
  const store = usePlayerStore;
  const get = store.getState;

  let loadToken = 0;
  let loadedUid: string | null = null;
  let objectUrl: string | null = null;
  let recordedUid: string | null = null;
  /** true zwischen Quellenwechsel und erstem Abspielen – unterdrückt falsche "pause"-Events. */
  let switching = false;

  audio.volume = get().volume;
  audio.muted = get().muted;

  const releaseObjectUrl = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  };

  const safePlay = () => {
    if (!audio.src) return;
    audio.play().catch((err: DOMException) => {
      // Autoplay blockiert → Zustand korrigieren. Andere Fehler meldet das "error"-Event.
      if (err.name === 'NotAllowedError') get().setPlaying(false);
    });
  };

  async function load(item: QueueItem | null) {
    const token = ++loadToken;
    loadedUid = item?.uid ?? null;
    MS.setMetadata(item?.track ?? null);
    if (!item) {
      switching = false;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      releaseObjectUrl();
      return;
    }
    try {
      const provider = getProvider(item.track.provider);
      if (!provider) throw new Error('Quelle nicht verfügbar');
      const url = await provider.resolveStreamUrl(item.track);
      if (token !== loadToken) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        return;
      }
      releaseObjectUrl();
      if (url.startsWith('blob:')) objectUrl = url;
      switching = true;
      audio.src = url;
      get().setBuffering(true);
      if (get().isPlaying) safePlay();
    } catch (e) {
      if (token === loadToken) get().onTrackError(e instanceof Error ? e.message : undefined);
    }
  }

  const unsubscribe = store.subscribe((s: PlayerState, p: PlayerState) => {
    const cur = s.items[s.index] ?? null;
    if ((cur?.uid ?? null) !== loadedUid) {
      void load(cur);
    } else if (s.isPlaying !== p.isPlaying) {
      if (s.isPlaying) {
        // Live-Stream nach Pause neu verbinden, sonst läuft er zeitversetzt aus dem Puffer weiter
        if (cur?.track.live && audio.src) {
          switching = true;
          audio.src = audio.src;
        }
        safePlay();
      } else audio.pause();
    }
    if (s.volume !== p.volume) audio.volume = s.volume;
    if (s.muted !== p.muted) audio.muted = s.muted;
    if (s.seekRequest && s.seekRequest !== p.seekRequest && audio.src) {
      try {
        audio.currentTime = s.seekRequest.time;
      } catch {
        /* Metadaten noch nicht geladen */
      }
      MS.setPosition(s.seekRequest.time, s.duration);
    }
    if (s.isPlaying !== p.isPlaying) MS.setPlaybackState(s.isPlaying);
  });

  const on = <K extends keyof HTMLMediaElementEventMap>(type: K, fn: () => void) => {
    audio.addEventListener(type, fn);
    return () => audio.removeEventListener(type, fn);
  };

  const offs = [
    on('timeupdate', () => get().setProgress(audio.currentTime)),
    on('durationchange', () => {
      get().setDuration(audio.duration);
      MS.setPosition(audio.currentTime, audio.duration);
    }),
    on('waiting', () => get().setBuffering(true)),
    on('canplay', () => get().setBuffering(false)),
    on('playing', () => {
      switching = false;
      get().onPlaybackStarted();
      // Verlauf: einmal pro geladenem Queue-Eintrag
      if (loadedUid && loadedUid !== recordedUid) {
        recordedUid = loadedUid;
        const item = get().items.find((i) => i.uid === loadedUid);
        if (item) useLibraryStore.getState().recordPlay(item.track);
      }
      MS.setPlaybackState(true);
      MS.setPosition(audio.currentTime, audio.duration);
    }),
    on('play', () => {
      if (!get().isPlaying) get().setPlaying(true);
    }),
    on('pause', () => {
      if (!switching && !audio.ended && get().isPlaying) get().setPlaying(false);
      MS.setPosition(audio.currentTime, audio.duration);
    }),
    on('ended', () => get().onEnded()),
    on('error', () => {
      if (!loadedUid || !audio.getAttribute('src')) return;
      switching = false;
      const code = audio.error?.code;
      const reason =
        code === MEDIA_ERR_NETWORK
          ? 'Netzwerkfehler'
          : code === MEDIA_ERR_SRC_NOT_SUPPORTED
            ? 'Format nicht unterstützt oder Datei nicht gefunden'
            : code === MEDIA_ERR_DECODE
              ? 'Datei beschädigt'
              : undefined;
      get().onTrackError(reason);
    }),
  ];

  const unbindMediaSession = MS.bindActions(get);

  // Falls beim Start schon eine Queue existiert
  const initial = get().items[get().index] ?? null;
  if (initial) void load(initial);

  return () => {
    unsubscribe();
    offs.forEach((off) => off());
    unbindMediaSession();
    loadToken++;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    releaseObjectUrl();
    MS.setMetadata(null);
  };
}
