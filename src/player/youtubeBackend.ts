/**
 * Zweite Abspiel-Art: der offizielle YouTube-IFrame-Player.
 *
 * Regeln (YouTube API Services Terms / Developer Policies), die hier eingehalten werden:
 * - Das Video bleibt sichtbar (mind. 200 × 200 px, siehe VideoDock) und wird nie überdeckt.
 * - Kein Abspielen nur als Ton, kein Abspielen im Hintergrund, keine Werbe-Blockierung.
 * - Ton wird nicht abgegriffen (kein Equalizer, keine Aufnahme) und nicht heruntergeladen.
 */

export type VideoState = 'playing' | 'paused' | 'ended' | 'buffering';

export interface VideoHandlers {
  onState: (s: VideoState) => void;
  onProgress: (time: number, duration: number) => void;
  onError: (reason: string) => void;
}

export interface VideoBackend {
  load: (videoId: string, autoplay: boolean) => void;
  play: () => void;
  pause: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number, muted: boolean) => void;
  stop: () => void;
  destroy: () => void;
}

/* Minimal-Typen der IFrame-API (nur was wir nutzen) */
interface YTPlayer {
  loadVideoById: (o: { videoId: string; startSeconds?: number }) => void;
  cueVideoById: (o: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (s: number, allowSeekAhead: boolean) => void;
  setVolume: (v: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | undefined;
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise<YTNamespace>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => {
      apiPromise = undefined;
      s.remove();
      reject(new Error('YouTube-Player konnte nicht geladen werden (offline?)'));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

/** Fester Platz für das iframe. VideoDock hängt ihn einmal ein; er wird nie verschoben (sonst lädt das iframe neu). */
let hostEl: HTMLDivElement | null = null;
export function getVideoHost(): HTMLDivElement {
  if (!hostEl) {
    hostEl = document.createElement('div');
    hostEl.className = 'h-full w-full';
  }
  return hostEl;
}

const ERRORS: Record<number, string> = {
  2: 'Ungültiges Video',
  5: 'Der YouTube-Player kann dieses Video nicht abspielen',
  100: 'Video nicht gefunden oder privat',
  101: 'Der Rechteinhaber erlaubt dieses Video nicht in anderen Apps',
  150: 'Der Rechteinhaber erlaubt dieses Video nicht in anderen Apps',
};

export function createYouTubeBackend(h: VideoHandlers): VideoBackend {
  let player: YTPlayer | null = null;
  let ready = false;
  let creating = false;
  let destroyed = false;
  let pending: { id: string; autoplay: boolean } | null = null;
  let vol = { volume: 1, muted: false };
  let timer: ReturnType<typeof setInterval> | null = null;

  const poll = (on: boolean) => {
    if (timer) clearInterval(timer);
    timer = null;
    if (on) timer = setInterval(report, 500);
  };
  const report = () => {
    if (!player || !ready) return;
    h.onProgress(player.getCurrentTime() || 0, player.getDuration() || 0);
  };
  const applyVolume = () => {
    if (!player || !ready) return;
    player.setVolume(Math.round(vol.volume * 100));
    if (vol.muted) player.mute();
    else player.unMute();
  };
  const start = (id: string, autoplay: boolean) => {
    if (!player) return;
    if (autoplay) player.loadVideoById({ videoId: id });
    else player.cueVideoById({ videoId: id });
  };

  function create(id: string, autoplay: boolean) {
    pending = { id, autoplay };
    if (creating) return;
    creating = true;
    loadApi()
      .then((YT) => {
        if (destroyed) return;
        const mount = document.createElement('div');
        getVideoHost().replaceChildren(mount);
        player = new YT.Player(mount, {
          width: '100%',
          height: '100%',
          host: 'https://www.youtube-nocookie.com',
          playerVars: { controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, disablekb: 1, origin: location.origin },
          events: {
            onReady: () => {
              ready = true;
              applyVolume();
              if (pending) start(pending.id, pending.autoplay);
              pending = null;
            },
            onStateChange: (e: { data: number }) => {
              if (e.data === 1) {
                h.onState('playing');
                report();
                poll(true);
              } else {
                poll(false);
                report();
                if (e.data === 2) h.onState('paused');
                else if (e.data === 0) h.onState('ended');
                else if (e.data === 3) h.onState('buffering');
              }
            },
            onError: (e: { data: number }) => h.onError(ERRORS[e.data] ?? 'YouTube-Wiedergabefehler'),
          },
        });
      })
      .catch((err: Error) => h.onError(err.message))
      .finally(() => {
        creating = false;
      });
  }

  return {
    load(id, autoplay) {
      if (player && ready) start(id, autoplay);
      else create(id, autoplay);
    },
    play: () => {
      if (ready) player?.playVideo();
      else if (pending) pending.autoplay = true;
    },
    pause: () => {
      if (ready) player?.pauseVideo();
      else if (pending) pending.autoplay = false;
    },
    seek: (t) => {
      if (ready) player?.seekTo(t, true);
    },
    setVolume(volume, muted) {
      vol = { volume, muted };
      applyVolume();
    },
    stop() {
      poll(false);
      pending = null;
      if (ready) player?.stopVideo();
    },
    destroy() {
      destroyed = true;
      poll(false);
      player?.destroy();
      player = null;
      ready = false;
    },
  };
}
