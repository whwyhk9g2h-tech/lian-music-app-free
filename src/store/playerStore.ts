/**
 * Player-Zustand (Zustand). Kennt kein HTMLAudioElement – die Audio-Engine (player/audioEngine.ts)
 * abonniert diesen Store und setzt die Änderungen um. Dadurch ist die Logik ohne Browser testbar.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Track } from '@/types/music';
import * as Q from '@/player/queue';
import { safeLocalStorage } from '@/lib/storage';
import { toast } from './toastStore';

export interface PlayerState extends Q.QueueState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  buffering: boolean;
  volume: number;
  muted: boolean;
  queueOpen: boolean;
  /** Vollbild-Player (vor allem mobil) */
  nowPlayingOpen: boolean;
  /** Neues Objekt = Engine soll an `time` springen. */
  seekRequest: { time: number } | null;
  /** Anzahl defekter Titel in Folge (Schutz vor Endlosschleife). */
  errorStreak: number;

  playTracks: (tracks: Track[], startIndex?: number) => void;
  togglePlay: () => void;
  play: () => void;
  pause: () => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (v: number) => void;
  changeVolumeBy: (delta: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueue: (tracks: Track[], mode?: 'next' | 'end') => void;
  removeFromQueue: (index: number) => void;
  moveInQueue: (from: number, to: number) => void;
  jumpTo: (index: number) => void;
  toggleQueue: (open?: boolean) => void;
  toggleNowPlaying: (open?: boolean) => void;

  // Rückmeldungen der Audio-Engine
  setProgress: (time: number) => void;
  setDuration: (duration: number) => void;
  setBuffering: (b: boolean) => void;
  setPlaying: (b: boolean) => void;
  onEnded: () => void;
  onTrackError: (reason?: string) => void;
  onPlaybackStarted: () => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

function queueOf(s: PlayerState): Q.QueueState {
  return { items: s.items, original: s.original, index: s.index, shuffle: s.shuffle, repeat: s.repeat };
}

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => {
      /** Übernimmt einen neuen Queue-Zustand. Bleibt der Titel gleich (Repeat), wird an den Anfang gesprungen. */
      const applyQueue = (q: Q.QueueState, extra: Partial<PlayerState> = {}) => {
        const before = Q.currentItem(queueOf(get()))?.uid;
        const after = Q.currentItem(q);
        if (after && after.uid === before && !after.track.live) {
          set({ ...q, ...extra, currentTime: 0, seekRequest: { time: 0 } });
        } else {
          set({ ...q, ...extra, currentTime: 0, duration: after?.track.duration ?? 0 });
        }
      };

      const stopAtEnd = () => set({ isPlaying: false, currentTime: 0, seekRequest: Q.currentItem(queueOf(get()))?.track.live ? null : { time: 0 } });

      return {
        ...Q.emptyQueue(),
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        buffering: false,
        volume: 0.8,
        muted: false,
        queueOpen: false,
        nowPlayingOpen: false,
        seekRequest: null,
        errorStreak: 0,

        playTracks: (tracks, startIndex = 0) => {
          if (tracks.length === 0) return;
          const q = Q.loadQueue(queueOf(get()), tracks, startIndex);
          set({ ...q, isPlaying: true, errorStreak: 0, currentTime: 0, duration: Q.currentItem(q)?.track.duration ?? 0 });
        },
        togglePlay: () => (get().isPlaying ? get().pause() : get().play()),
        play: () => {
          if (get().index < 0) return;
          set({ isPlaying: true });
        },
        pause: () => set({ isPlaying: false }),
        next: () => {
          const r = Q.next(queueOf(get()), false);
          if (r.ended) stopAtEnd();
          else applyQueue(r.state);
        },
        prev: () => {
          // Bei Live-Streams gibt es keinen "Titelanfang" → immer zum vorherigen Sender
          const live = Q.currentItem(queueOf(get()))?.track.live;
          const r = Q.prev(queueOf(get()), live ? 0 : get().currentTime);
          if (r.restart) get().seek(0);
          else applyQueue(r.state);
        },
        seek: (time) => {
          if (Q.currentItem(queueOf(get()))?.track.live) return; // Live-Streams kann man nicht spulen
          const { duration } = get();
          const t = Math.max(0, duration > 0 ? Math.min(time, duration) : time);
          set({ currentTime: t, seekRequest: { time: t } });
        },
        seekBy: (delta) => get().seek(get().currentTime + delta),
        setVolume: (v) => set({ volume: clamp01(v), muted: clamp01(v) === 0 }),
        changeVolumeBy: (delta) => get().setVolume(get().volume + delta),
        toggleMute: () => {
          const { muted, volume } = get();
          // Entstummen bei Lautstärke 0 setzt eine hörbare Lautstärke
          if (muted && volume === 0) set({ muted: false, volume: 0.5 });
          else set({ muted: !muted });
        },
        toggleShuffle: () => set(Q.setShuffle(queueOf(get()), !get().shuffle)),
        cycleRepeat: () => set({ repeat: Q.cycleRepeat(get().repeat) }),
        addToQueue: (tracks, mode = 'end') => {
          const wasEmpty = get().index < 0;
          const q = Q.enqueue(queueOf(get()), tracks, mode);
          if (wasEmpty) applyQueue(q);
          else set(q);
          toast(tracks.length === 1 ? `„${tracks[0].title}“ zur Warteschlange hinzugefügt` : `${tracks.length} Titel zur Warteschlange hinzugefügt`);
        },
        removeFromQueue: (index) => {
          const q = Q.removeAt(queueOf(get()), index);
          applyQueue(q, q.index < 0 ? { isPlaying: false } : {});
        },
        moveInQueue: (from, to) => set(Q.move(queueOf(get()), from, to)),
        jumpTo: (index) => {
          const q = Q.jumpTo(queueOf(get()), index);
          applyQueue(q, { isPlaying: true, errorStreak: 0 });
        },
        // Warteschlange und Vollbild-Player schließen sich gegenseitig aus
        toggleQueue: (open) => {
          const next = open ?? !get().queueOpen;
          set({ queueOpen: next, ...(next ? { nowPlayingOpen: false } : {}) });
        },
        toggleNowPlaying: (open) => {
          const next = open ?? !get().nowPlayingOpen;
          set({ nowPlayingOpen: next, ...(next ? { queueOpen: false } : {}) });
        },

        setProgress: (time) => set({ currentTime: time }),
        setDuration: (duration) => {
          if (Number.isFinite(duration) && duration > 0) set({ duration });
        },
        setBuffering: (buffering) => set({ buffering }),
        setPlaying: (isPlaying) => set({ isPlaying }),
        onEnded: () => {
          const r = Q.next(queueOf(get()), true);
          if (r.ended) stopAtEnd();
          else applyQueue(r.state);
        },
        onTrackError: (reason) => {
          const s = get();
          const item = Q.currentItem(queueOf(s));
          const streak = s.errorStreak + 1;
          const name = item ? `„${item.track.title}“` : 'Titel';
          if (streak >= s.items.length) {
            set({ isPlaying: false, buffering: false, errorStreak: 0 });
            toast(`${name} kann nicht abgespielt werden. Keine weiteren abspielbaren Titel.`, 'error');
            return;
          }
          toast(`${name} kann nicht abgespielt werden${reason ? ` (${reason})` : ''} – weiter zum nächsten Titel.`, 'error');
          // manuelles "next": überspringt auch bei Repeat "einer"
          const r = Q.next(queueOf(s), false);
          if (r.ended) {
            set({ isPlaying: false, buffering: false, errorStreak: 0 });
            return;
          }
          applyQueue(r.state, { errorStreak: streak, isPlaying: true });
        },
        onPlaybackStarted: () => {
          if (get().errorStreak !== 0 || get().buffering) set({ errorStreak: 0, buffering: false });
        },
      };
    },
    {
      name: 'tonfluss.player',
      version: 1,
      storage: createJSONStorage(safeLocalStorage),
      // Nur Einstellungen speichern – die Queue enthält evtl. lokale Dateien und wird neu aufgebaut.
      partialize: (s) => ({ volume: s.volume, muted: s.muted, repeat: s.repeat, shuffle: s.shuffle }),
    },
  ),
);

export const selectCurrent = (s: PlayerState) => s.items[s.index] ?? null;
