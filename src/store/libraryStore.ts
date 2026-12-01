/**
 * Bibliothek: Likes, Playlists, Verlauf. Persistiert in localStorage.
 * Tracks werden als Schnappschuss gespeichert (`tracks`), damit Bibliotheksseiten ohne API-Abruf
 * und offline funktionieren. Nicht mehr referenzierte Schnappschüsse werden automatisch entfernt.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { GlobalId, Playlist, Track } from '@/types/music';
import { safeLocalStorage } from '@/lib/storage';

export const HISTORY_LIMIT = 50;

export interface Stamp {
  id: GlobalId;
  at: number;
}

export interface LibraryState {
  tracks: Record<string, Track>;
  liked: Stamp[];
  playlists: Playlist[];
  history: Stamp[];

  isLiked: (id: GlobalId) => boolean;
  toggleLike: (track: Track) => boolean;
  createPlaylist: (name?: string, tracks?: Track[]) => string;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  /** Gibt die Anzahl tatsächlich hinzugefügter Titel zurück (Duplikate werden übersprungen). */
  addToPlaylist: (playlistId: string, tracks: Track[]) => number;
  removeFromPlaylist: (playlistId: string, trackId: GlobalId) => void;
  movePlaylistTrack: (playlistId: string, from: number, to: number) => void;
  recordPlay: (track: Track) => void;
  clearHistory: () => void;
  /** Tracks einer ID-Liste (fehlende werden übersprungen). */
  resolve: (ids: GlobalId[]) => Track[];
  /** Aktualisiert vorhandene Schnappschüsse (z.B. neue Cover-URLs lokaler Dateien). Fügt nichts hinzu. */
  patchTracks: (tracks: Track[]) => void;
  /** Entfernt einen Titel überall (Likes, Playlists, Verlauf) – z.B. wenn die lokale Datei gelöscht wurde. */
  purgeTrack: (id: GlobalId) => void;
}

export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr;
  const copy = arr.slice();
  const [it] = copy.splice(from, 1);
  copy.splice(to, 0, it);
  return copy;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Entfernt Schnappschüsse, die weder geliked, in einer Playlist noch im Verlauf sind. */
function prune(s: Pick<LibraryState, 'tracks' | 'liked' | 'playlists' | 'history'>): Record<string, Track> {
  const used = new Set<string>([...s.liked.map((l) => l.id), ...s.history.map((h) => h.id), ...s.playlists.flatMap((p) => p.trackIds)]);
  const out: Record<string, Track> = {};
  for (const id of used) if (s.tracks[id]) out[id] = s.tracks[id];
  return out;
}

type Persisted = Pick<LibraryState, 'tracks' | 'liked' | 'playlists' | 'history'>;
const CURRENT_SOURCES = ['youtube:', 'radio:', 'local:'];

/**
 * Version 1 → 2: Jamendo, Audius und Demo-Tracks wurden entfernt. Deren Einträge (Likes, Playlist-Titel,
 * Verlauf) lassen sich nicht mehr abspielen und werden beim Start gelöscht. Playlists selbst bleiben.
 */
export function dropRemovedSources(s: Persisted): Persisted {
  const keep = (id: string) => CURRENT_SOURCES.some((p) => id.startsWith(p));
  const liked = (s.liked ?? []).filter((l) => keep(l.id));
  const history = (s.history ?? []).filter((h) => keep(h.id));
  const playlists = (s.playlists ?? []).map((p) => ({ ...p, trackIds: p.trackIds.filter(keep) }));
  return { liked, history, playlists, tracks: prune({ tracks: s.tracks ?? {}, liked, history, playlists }) };
}

const withTracks = (tracks: Record<string, Track>, add: Track[]) => {
  const next = { ...tracks };
  for (const t of add) next[t.id] = t;
  return next;
};

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set, get) => ({
      tracks: {},
      liked: [],
      playlists: [],
      history: [],

      isLiked: (id) => get().liked.some((l) => l.id === id),

      toggleLike: (track) => {
        const s = get();
        if (s.isLiked(track.id)) {
          const liked = s.liked.filter((l) => l.id !== track.id);
          set({ liked, tracks: prune({ ...s, liked }) });
          return false;
        }
        set({ liked: [{ id: track.id, at: Date.now() }, ...s.liked], tracks: withTracks(s.tracks, [track]) });
        return true;
      },

      createPlaylist: (name, tracks = []) => {
        const s = get();
        const id = newId();
        const now = Date.now();
        const unique = [...new Map(tracks.map((t) => [t.id, t])).values()];
        const playlist: Playlist = {
          id,
          name: name?.trim() || `Meine Playlist #${s.playlists.length + 1}`,
          trackIds: unique.map((t) => t.id),
          createdAt: now,
          updatedAt: now,
        };
        set({ playlists: [...s.playlists, playlist], tracks: withTracks(s.tracks, unique) });
        return id;
      },

      renamePlaylist: (id, name) => {
        const trimmed = name.trim();
        if (!trimmed) return;
        set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? { ...p, name: trimmed.slice(0, 100), updatedAt: Date.now() } : p)) }));
      },

      deletePlaylist: (id) => {
        const s = get();
        const playlists = s.playlists.filter((p) => p.id !== id);
        set({ playlists, tracks: prune({ ...s, playlists }) });
      },

      addToPlaylist: (playlistId, tracks) => {
        const s = get();
        const pl = s.playlists.find((p) => p.id === playlistId);
        if (!pl) return 0;
        const existing = new Set(pl.trackIds);
        const fresh = [...new Map(tracks.filter((t) => !existing.has(t.id)).map((t) => [t.id, t])).values()];
        if (fresh.length === 0) return 0;
        set({
          playlists: s.playlists.map((p) => (p.id === playlistId ? { ...p, trackIds: [...p.trackIds, ...fresh.map((t) => t.id)], updatedAt: Date.now() } : p)),
          tracks: withTracks(s.tracks, fresh),
        });
        return fresh.length;
      },

      removeFromPlaylist: (playlistId, trackId) => {
        const s = get();
        const playlists = s.playlists.map((p) => (p.id === playlistId ? { ...p, trackIds: p.trackIds.filter((t) => t !== trackId), updatedAt: Date.now() } : p));
        set({ playlists, tracks: prune({ ...s, playlists }) });
      },

      movePlaylistTrack: (playlistId, from, to) =>
        set((s) => ({
          playlists: s.playlists.map((p) => (p.id === playlistId ? { ...p, trackIds: moveItem(p.trackIds, from, to), updatedAt: Date.now() } : p)),
        })),

      recordPlay: (track) => {
        const s = get();
        const history = [{ id: track.id, at: Date.now() }, ...s.history.filter((h) => h.id !== track.id)].slice(0, HISTORY_LIMIT);
        const tracks = withTracks(s.tracks, [track]);
        set({ history, tracks: prune({ ...s, history, tracks }) });
      },

      clearHistory: () => {
        const s = get();
        set({ history: [], tracks: prune({ ...s, history: [] }) });
      },

      resolve: (ids) => {
        const { tracks } = get();
        return ids.map((id) => tracks[id]).filter((t): t is Track => Boolean(t));
      },

      patchTracks: (updates) => {
        const { tracks } = get();
        const relevant = updates.filter((t) => tracks[t.id]);
        if (relevant.length) set({ tracks: withTracks(tracks, relevant) });
      },

      purgeTrack: (id) => {
        const s = get();
        const liked = s.liked.filter((l) => l.id !== id);
        const history = s.history.filter((h) => h.id !== id);
        const playlists = s.playlists.map((p) => (p.trackIds.includes(id) ? { ...p, trackIds: p.trackIds.filter((t) => t !== id), updatedAt: Date.now() } : p));
        set({ liked, history, playlists, tracks: prune({ tracks: s.tracks, liked, history, playlists }) });
      },
    }),
    {
      name: 'tonfluss.library',
      version: 2,
      storage: createJSONStorage(safeLocalStorage),
      partialize: (s) => ({ tracks: s.tracks, liked: s.liked, playlists: s.playlists, history: s.history }),
      migrate: (persisted, version) => (version < 2 ? dropRemovedSources(persisted as Persisted) : persisted) as LibraryState,
    },
  ),
);
