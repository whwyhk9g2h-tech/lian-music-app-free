/** Media Session API: Sperrbildschirm, Benachrichtigung, Kopfhörer-/Medientasten. */
import type { Track } from '@/types/music';
import type { PlayerState } from '@/store/playerStore';

const supported = () => typeof navigator !== 'undefined' && 'mediaSession' in navigator;

function absolute(url: string): string {
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return url;
  }
}

export function setMetadata(track: Track | null): void {
  if (!supported()) return;
  if (!track) {
    navigator.mediaSession.metadata = null;
    return;
  }
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artistName,
    album: track.albumName ?? '',
    artwork: track.coverUrl
      ? [96, 192, 512].map((s) => ({ src: absolute(track.coverUrl!), sizes: `${s}x${s}` }))
      : [{ src: absolute('/logo.svg'), sizes: '512x512', type: 'image/svg+xml' }],
  });
}

export function setPlaybackState(playing: boolean): void {
  if (!supported()) return;
  navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}

export function setPosition(position: number, duration: number, rate = 1): void {
  if (!supported() || !navigator.mediaSession.setPositionState) return;
  if (!Number.isFinite(duration) || duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({ duration, playbackRate: rate, position: Math.min(Math.max(0, position), duration) });
  } catch {
    /* ältere Browser */
  }
}

type Actions = Pick<PlayerState, 'play' | 'pause' | 'next' | 'prev' | 'seek' | 'seekBy'>;

/** Registriert die Handler, gibt eine Aufräumfunktion zurück. */
export function bindActions(get: () => Actions): () => void {
  if (!supported()) return () => {};
  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', () => get().play()],
    ['pause', () => get().pause()],
    ['stop', () => {
      get().pause();
      get().seek(0);
    }],
    ['previoustrack', () => get().prev()],
    ['nexttrack', () => get().next()],
    ['seekbackward', (d) => get().seekBy(-(d.seekOffset ?? 10))],
    ['seekforward', (d) => get().seekBy(d.seekOffset ?? 10)],
    ['seekto', (d) => {
      if (d.seekTime != null) get().seek(d.seekTime);
    }],
  ];
  for (const [action, handler] of handlers) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      /* Aktion nicht unterstützt */
    }
  }
  return () => {
    for (const [action] of handlers) {
      try {
        navigator.mediaSession.setActionHandler(action, null);
      } catch {
        /* ignorieren */
      }
    }
  };
}
