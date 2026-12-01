/**
 * Zustand der lokalen Dateien. Quelle der Wahrheit ist IndexedDB; hier liegt nur die geladene Liste
 * plus daraus abgeleitete Tracks. Cover-Blobs bekommen pro Sitzung eine Object-URL.
 */
import { create } from 'zustand';
import type { Track } from '@/types/music';
import { addLocal, deleteLocal, getAudio, isIndexedDbAvailable, listLocal, type LocalMeta } from '@/providers/local/repository';
import { importFiles, type ImportResult } from '@/providers/local/importer';
import { useLibraryStore } from './libraryStore';
import { usePlayerStore } from './playerStore';
import { toast } from './toastStore';

const coverUrls = new Map<string, string>();

function coverUrlFor(meta: LocalMeta): string | undefined {
  if (!meta.cover || typeof URL === 'undefined' || !URL.createObjectURL) return undefined;
  let url = coverUrls.get(meta.id);
  if (!url) {
    url = URL.createObjectURL(meta.cover);
    coverUrls.set(meta.id, url);
  }
  return url;
}

export function localToTrack(meta: LocalMeta): Track {
  return {
    id: `local:${meta.id}`,
    provider: 'local',
    title: meta.title,
    artistName: meta.artist,
    albumName: meta.album,
    duration: meta.duration,
    coverUrl: coverUrlFor(meta),
  };
}

interface LocalState {
  items: LocalMeta[];
  tracks: Track[];
  loaded: boolean;
  error: string | null;
  progress: { done: number; total: number } | null;
  load: () => Promise<void>;
  addFiles: (files: File[]) => Promise<ImportResult | null>;
  /** Speichert eine Radio-Aufnahme als lokale Datei. */
  addRecording: (blob: Blob, meta: { title: string; artist: string; duration: number; fileName: string }) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

const withTracks = (items: LocalMeta[]) => ({ items, tracks: items.map(localToTrack) });

export const useLocalStore = create<LocalState>((set, get) => ({
  items: [],
  tracks: [],
  loaded: false,
  error: null,
  progress: null,

  load: async () => {
    if (!isIndexedDbAvailable()) {
      set({ loaded: true, error: 'Dein Browser unterstützt kein IndexedDB – lokale Dateien sind nicht verfügbar.' });
      return;
    }
    try {
      const items = await listLocal();
      const next = withTracks(items);
      set({ ...next, loaded: true, error: null });
      // Gespeicherte Schnappschüsse in der Bibliothek bekommen frische Cover-URLs (alte Blob-URLs sind ungültig)
      useLibraryStore.getState().patchTracks(next.tracks);
    } catch (e) {
      set({ loaded: true, error: e instanceof Error ? e.message : 'Lokale Dateien konnten nicht geladen werden.' });
    }
  },

  addFiles: async (files) => {
    if (get().progress) {
      toast('Es läuft bereits ein Import.', 'error');
      return null;
    }
    if (!isIndexedDbAvailable()) {
      toast('Dein Browser unterstützt kein IndexedDB.', 'error');
      return null;
    }
    set({ progress: { done: 0, total: files.length } });
    try {
      const result = await importFiles(files, get().items, (done, total) => set({ progress: { done, total } }));
      if (result.imported.length) set(withTracks([...result.imported, ...get().items]));
      const n = result.imported.length;
      if (result.quotaExceeded) toast('Der Speicher deines Browsers ist voll. Lösche Dateien, um Platz zu schaffen.', 'error');
      else if (n && result.skipped.length) toast(`${n} Datei(en) hinzugefügt, ${result.skipped.length} übersprungen`);
      else if (n) toast(n === 1 ? `„${result.imported[0].title}“ hinzugefügt` : `${n} Dateien hinzugefügt`);
      else if (result.skipped.length) toast(`Nichts hinzugefügt: ${result.skipped[0].name} – ${result.skipped[0].reason}`, 'error');
      return result;
    } finally {
      set({ progress: null });
    }
  },

  addRecording: async (blob, meta) => {
    const entry: LocalMeta = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `rec-${Date.now().toString(36)}`,
      title: meta.title,
      artist: meta.artist,
      album: 'Radio-Aufnahmen',
      duration: meta.duration,
      fileName: meta.fileName,
      size: blob.size,
      mime: blob.type || 'audio/webm',
      addedAt: Date.now(),
    };
    await addLocal(entry, blob);
    set(withTracks([entry, ...get().items]));
  },

  remove: async (id) => {
    const meta = get().items.find((m) => m.id === id);
    await deleteLocal(id);
    const url = coverUrls.get(id);
    if (url) URL.revokeObjectURL(url);
    coverUrls.delete(id);
    set(withTracks(get().items.filter((m) => m.id !== id)));
    const trackId = `local:${id}` as const;
    useLibraryStore.getState().purgeTrack(trackId);
    // Aus der Warteschlange entfernen (von hinten, damit die Indizes stimmen)
    const player = usePlayerStore.getState();
    for (let i = player.items.length - 1; i >= 0; i--) {
      if (player.items[i].track.id === trackId) usePlayerStore.getState().removeFromQueue(i);
    }
    if (meta) toast(`„${meta.title}“ vom Gerät gelöscht`);
  },
}));

/** Lokale Datei (eigene Datei oder Aufnahme) als echte Datei auf dem Gerät speichern. */
export async function saveLocalFileToDevice(id: string): Promise<boolean> {
  const meta = useLocalStore.getState().items.find((m) => m.id === id);
  const blob = await getAudio(id);
  if (!meta || !blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = meta.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
