/**
 * Verbindet den Player-Store mit zwei HTMLAudioElements:
 * - `plain`: normale Wiedergabe (Standard, funktioniert mit jeder Quelle und im Hintergrund)
 * - `fx`:    über Web Audio geführt (Equalizer, Aufnahme-Abgriff). Braucht CORS bei fremden Servern.
 * Das Effekt-Element wird nur benutzt, solange der Equalizer an ist oder aufgenommen wird.
 * Erlaubt eine Quelle keinen Zugriff (kein CORS), weicht die Engine automatisch auf `plain` aus.
 *
 * Store → Audio: Titelwechsel, Play/Pause, Seek, Lautstärke, Equalizer.
 * Audio → Store: Fortschritt, Dauer, Puffern, Ende, Fehler, externe Pausen (z.B. Kopfhörer abgezogen).
 *
 * Titel von Quellen mit `playback: "youtube"` laufen stattdessen über den offiziellen, sichtbaren
 * YouTube-Player (youtubeBackend.ts). Equalizer und Aufnahme sind dort bewusst nicht möglich.
 */
import { usePlayerStore, type PlayerState } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useOfflineStore } from '@/store/offlineStore';
import { useRecorderStore } from '@/store/recorderStore';
import { getProvider } from '@/providers';
import { getOffline, isIndexedDbAvailable } from '@/providers/local/repository';
import type { QueueItem } from './queue';
import * as MS from './mediaSession';
import { EQ_BANDS, fxGraph, webAudioSupported } from './audioGraph';
import { createYouTubeBackend, type VideoBackend, type VideoHandlers } from './youtubeBackend';
import { useVideoStore } from '@/store/videoStore';

// MediaError-Codes laut HTML-Standard (die globale Klasse gibt es nicht überall, z.B. in Tests)
const MEDIA_ERR_NETWORK = 2;
const MEDIA_ERR_DECODE = 3;
const MEDIA_ERR_SRC_NOT_SUPPORTED = 4;

const sameOriginOrBlob = (url: string) => {
  if (url.startsWith('blob:') || url.startsWith('/')) return true;
  try {
    return typeof location !== 'undefined' && new URL(url).origin === location.origin;
  } catch {
    return false;
  }
};

/** `createAudio` ist austauschbar, damit die Engine in Unit-Tests mit Fake-Elementen läuft. */
export function startAudioEngine(
  createAudio: () => HTMLAudioElement = () => new Audio(),
  createVideo: (h: VideoHandlers) => VideoBackend = createYouTubeBackend,
): () => void {
  const plain = createAudio();
  const fx = createAudio();
  plain.preload = 'auto';
  fx.preload = 'auto';
  fx.crossOrigin = 'anonymous';
  const canFx = webAudioSupported();

  const store = usePlayerStore;
  const get = store.getState;

  /** gerade aktives Element */
  let audio: HTMLAudioElement = plain;
  let loadToken = 0;
  let loadedUid: string | null = null;
  let currentUrl: string | null = null;
  let objectUrl: string | null = null;
  let recordedUid: string | null = null;
  /** uid, für die das Effekt-Element gescheitert ist (kein CORS) */
  let fxBlockedUid: string | null = null;
  /** uid, die auf dem aktiven Element schon einmal gespielt hat */
  let playedUid: string | null = null;
  /** true zwischen Quellenwechsel und erstem Abspielen – unterdrückt falsche "pause"-Events. */
  let switching = false;
  /** "video" = aktueller Titel läuft über den YouTube-Player */
  let mode: 'audio' | 'video' = 'audio';
  let video: VideoBackend | null = null;

  // ---------- Web Audio (lazy, erst beim ersten Bedarf) ----------
  let ctx: AudioContext | null = null;
  let filters: Record<'bass' | 'mid' | 'treble', BiquadFilterNode> | null = null;
  let volumeNode: GainNode | null = null;

  function ensureGraph() {
    if (ctx || !canFx) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new Ctor();
    const source = ctx.createMediaElementSource(fx);
    const make = (band: keyof typeof EQ_BANDS) => {
      const f = ctx!.createBiquadFilter();
      const cfg = EQ_BANDS[band];
      f.type = cfg.type;
      f.frequency.value = cfg.frequency;
      if ('Q' in cfg) f.Q.value = cfg.Q;
      return f;
    };
    filters = { bass: make('bass'), mid: make('mid'), treble: make('treble') };
    volumeNode = ctx.createGain();
    const recDest = ctx.createMediaStreamDestination();
    source.connect(filters.bass);
    filters.bass.connect(filters.mid);
    filters.mid.connect(filters.treble);
    filters.treble.connect(recDest); // Aufnahme: mit EQ, unabhängig von der Lautstärke
    filters.treble.connect(volumeNode);
    volumeNode.connect(ctx.destination);
    fxGraph.stream = recDest.stream;
    applyEq();
    applyVolume();
  }

  function applyEq() {
    if (!filters) return;
    const { eqEnabled, eq } = get();
    filters.bass.gain.value = eqEnabled ? eq.bass : 0;
    filters.mid.gain.value = eqEnabled ? eq.mid : 0;
    filters.treble.gain.value = eqEnabled ? eq.treble : 0;
  }

  /** Lautstärke: beim Effekt-Element über den GainNode (damit die Aufnahme voll ausgesteuert bleibt). */
  function applyVolume() {
    const { volume, muted } = get();
    plain.volume = volume;
    plain.muted = muted;
    if (volumeNode) {
      fx.volume = 1;
      fx.muted = false;
      volumeNode.gain.value = muted ? 0 : volume;
    } else {
      fx.volume = volume;
      fx.muted = muted;
    }
  }

  const wantFx = () => canFx && (get().eqEnabled || useRecorderStore.getState().active) && fxBlockedUid !== loadedUid;

  const releaseObjectUrl = () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  };

  const safePlay = () => {
    if (!audio.getAttribute('src')) return;
    if (audio === fx) {
      ensureGraph();
      ctx?.resume().catch(() => {});
    }
    audio.play().catch((err: DOMException) => {
      // Autoplay blockiert → Zustand korrigieren. Andere Fehler meldet das "error"-Event.
      if (err.name === 'NotAllowedError') get().setPlaying(false);
    });
  };

  const clear = (el: HTMLAudioElement) => {
    if (!el.getAttribute('src')) return;
    el.pause();
    el.removeAttribute('src');
    el.load();
  };

  /** Quelle auf ein Element legen (und das andere leeren). `startAt` setzt die Position nach dem Laden. */
  function attach(el: HTMLAudioElement, url: string, startAt = 0) {
    clear(el === fx ? plain : fx);
    audio = el;
    fxGraph.active = el === fx;
    switching = true;
    playedUid = null;
    applyVolume();
    el.src = url;
    if (startAt > 0) {
      const seekOnce = () => {
        el.removeEventListener('loadedmetadata', seekOnce);
        try {
          el.currentTime = startAt;
        } catch {
          /* ignorieren */
        }
      };
      el.addEventListener('loadedmetadata', seekOnce);
    }
    get().setBuffering(true);
    if (get().isPlaying) safePlay();
  }

  /** Bei Änderung von EQ an/aus oder Aufnahme: ggf. Element wechseln (Position bleibt erhalten). */
  function syncElement() {
    if (!currentUrl || mode === 'video') return;
    const target = wantFx() ? fx : plain;
    if (target === audio) return;
    const live = get().items[get().index]?.track.live;
    attach(target, currentUrl, live ? 0 : audio.currentTime);
  }

  /** Offline-Kopie bevorzugen (falls vorhanden), sonst Stream-Adresse der Quelle. */
  async function resolveUrl(item: QueueItem): Promise<string> {
    if (item.track.provider !== 'local' && isIndexedDbAvailable() && useOfflineStore.getState().ids.has(item.track.id)) {
      try {
        const blob = await getOffline(item.track.id);
        if (blob) return URL.createObjectURL(blob);
      } catch {
        /* auf Stream ausweichen */
      }
    }
    const provider = getProvider(item.track.provider);
    if (!provider) throw new Error('Quelle nicht verfügbar');
    return provider.resolveStreamUrl(item.track);
  }

  async function load(item: QueueItem | null) {
    const token = ++loadToken;
    loadedUid = item?.uid ?? null;
    fxBlockedUid = null;
    get().setFxUnavailable(false);
    MS.setMetadata(item?.track ?? null);
    const usesVideo = !!item && getProvider(item.track.provider)?.playback === 'youtube';
    if (!usesVideo && mode === 'video') video?.stop();
    mode = usesVideo ? 'video' : 'audio';
    useVideoStore.getState().setActive(usesVideo);
    if (item && usesVideo) {
      switching = false;
      currentUrl = null;
      clear(plain);
      clear(fx);
      releaseObjectUrl();
      get().setFxUnavailable(true);
      video ??= createVideo(videoHandlers);
      video.setVolume(get().volume, get().muted);
      const autoplay = get().isPlaying;
      if (autoplay) useVideoStore.getState().setClosed(false);
      get().setBuffering(autoplay);
      video.load(item.track.id.slice(item.track.id.indexOf(':') + 1), autoplay);
      return;
    }
    if (!item) {
      switching = false;
      currentUrl = null;
      clear(plain);
      clear(fx);
      releaseObjectUrl();
      return;
    }
    try {
      const url = await resolveUrl(item);
      if (token !== loadToken) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        return;
      }
      releaseObjectUrl();
      if (url.startsWith('blob:')) objectUrl = url;
      currentUrl = url;
      attach(wantFx() ? fx : plain, url);
    } catch (e) {
      if (token === loadToken) get().onTrackError(e instanceof Error ? e.message : undefined);
    }
  }

  const unsubscribe = store.subscribe((s: PlayerState, p: PlayerState) => {
    const cur = s.items[s.index] ?? null;
    if ((cur?.uid ?? null) !== loadedUid) {
      void load(cur);
    } else if (s.isPlaying !== p.isPlaying && mode === 'video') {
      if (s.isPlaying) {
        useVideoStore.getState().setClosed(false);
        video?.play();
      } else video?.pause();
    } else if (s.isPlaying !== p.isPlaying) {
      if (s.isPlaying) {
        // Live-Stream nach Pause neu verbinden, sonst läuft er zeitversetzt aus dem Puffer weiter
        if (cur?.track.live && currentUrl) {
          switching = true;
          audio.src = currentUrl;
        }
        safePlay();
      } else audio.pause();
    }
    if (s.volume !== p.volume || s.muted !== p.muted) {
      applyVolume();
      video?.setVolume(s.volume, s.muted);
    }
    if (s.eq !== p.eq || s.eqEnabled !== p.eqEnabled) applyEq();
    if (s.eqEnabled !== p.eqEnabled) syncElement();
    if (s.seekRequest && s.seekRequest !== p.seekRequest && mode === 'video') {
      video?.seek(s.seekRequest.time);
      if (s.isPlaying) video?.play(); // z.B. "Wiederholen: einer" nach Videoende
    } else if (s.seekRequest && s.seekRequest !== p.seekRequest && audio.getAttribute('src')) {
      try {
        audio.currentTime = s.seekRequest.time;
      } catch {
        /* Metadaten noch nicht geladen */
      }
      MS.setPosition(s.seekRequest.time, s.duration);
    }
    if (s.isPlaying !== p.isPlaying) MS.setPlaybackState(s.isPlaying);
  });

  const unsubscribeRecorder = useRecorderStore.subscribe((s, p) => {
    if (s.active !== p.active) syncElement();
  });

  /** Wiedergabe hat begonnen: Store informieren, Verlauf einmal pro geladenem Queue-Eintrag. */
  function started() {
    get().onPlaybackStarted();
    if (loadedUid && loadedUid !== recordedUid) {
      recordedUid = loadedUid;
      const item = get().items.find((i) => i.uid === loadedUid);
      if (item) useLibraryStore.getState().recordPlay(item.track);
    }
  }

  /** Ereignisse des YouTube-Players (nur auswerten, solange ein YouTube-Titel geladen ist). */
  const videoHandlers: VideoHandlers = {
    onState: (state) => {
      if (mode !== 'video') return;
      if (state === 'playing') {
        get().setBuffering(false);
        if (!get().isPlaying) get().setPlaying(true);
        started();
      } else if (state === 'buffering') get().setBuffering(true);
      else if (state === 'paused') {
        get().setBuffering(false);
        if (get().isPlaying) get().setPlaying(false);
      } else if (state === 'ended') get().onEnded();
    },
    onProgress: (time, duration) => {
      if (mode !== 'video') return;
      if (duration > 0 && Math.abs(duration - get().duration) > 0.5) get().setDuration(duration);
      get().setProgress(time);
    },
    onError: (reason) => {
      if (mode !== 'video' || !loadedUid) return;
      get().setBuffering(false);
      get().onTrackError(reason);
    },
  };

  /** Ereignisse beider Elemente abonnieren, aber nur die des aktiven auswerten. */
  const on = <K extends keyof HTMLMediaElementEventMap>(type: K, fn: () => void) => {
    const handler = (e: Event) => {
      if (e.target === audio) fn();
    };
    plain.addEventListener(type, handler);
    fx.addEventListener(type, handler);
    return () => {
      plain.removeEventListener(type, handler);
      fx.removeEventListener(type, handler);
    };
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
      playedUid = loadedUid;
      started();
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
      // Effekt-Element gescheitert, bevor es je gespielt hat, bei fremdem Server → vermutlich kein CORS.
      // Dann ohne Effekte weiterspielen statt den Titel zu überspringen.
      if (audio === fx && playedUid !== loadedUid && currentUrl && !sameOriginOrBlob(currentUrl)) {
        fxBlockedUid = loadedUid;
        get().setFxUnavailable(true);
        attach(plain, currentUrl);
        return;
      }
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
  applyVolume();

  // Falls beim Start schon eine Queue existiert
  const initial = get().items[get().index] ?? null;
  if (initial) void load(initial);

  return () => {
    unsubscribe();
    unsubscribeRecorder();
    offs.forEach((off) => off());
    unbindMediaSession();
    loadToken++;
    clear(plain);
    clear(fx);
    releaseObjectUrl();
    video?.destroy();
    useVideoStore.getState().setActive(false);
    fxGraph.stream = null;
    fxGraph.active = false;
    ctx?.close().catch(() => {});
    MS.setMetadata(null);
  };
}
