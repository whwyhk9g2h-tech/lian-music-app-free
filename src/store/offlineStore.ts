import { create } from 'zustand';
import type { Track } from '@/types/music';
import { deleteOffline, isIndexedDbAvailable, listOfflineIds, putOffline } from '@/providers/local/repository';
import { describeSaveResult, saveTracksOffline } from '@/player/offline';
import { toast } from './toastStore';

interface OfflineState {
  ids: Set<string>;
  /** Fortschritt eines laufenden Downloads */
  progress: { done: number; total: number } | null;
  load: () => Promise<void>;
  save: (tracks: Track[]) => Promise<void>;
  remove: (tracks: Track[]) => Promise<void>;
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  ids: new Set(),
  progress: null,

  load: async () => {
    if (!isIndexedDbAvailable()) return;
    try {
      set({ ids: new Set(await listOfflineIds()) });
    } catch {
      /* ohne IndexedDB keine Offline-Kopien */
    }
  },

  save: async (tracks) => {
    if (get().progress) return toast('Es läuft bereits ein Download.', 'error');
    if (!isIndexedDbAvailable()) return toast('Dein Browser unterstützt kein Offline-Speichern.', 'error');
    navigator.storage?.persist?.().catch(() => {});
    set({ progress: { done: 0, total: tracks.length } });
    try {
      const result = await saveTracksOffline(tracks, {
        fetchFn: (...a) => fetch(...a),
        put: putOffline,
        offlineIds: get().ids,
        onProgress: (done, total) => set({ progress: { done, total } }),
        onSaved: (id) => set((s) => ({ ids: new Set(s.ids).add(id) })),
      });
      toast(describeSaveResult(result), result.quotaExceeded || (!result.saved && result.failed) ? 'error' : 'info');
    } finally {
      set({ progress: null });
    }
  },

  remove: async (tracks) => {
    const ids = new Set(get().ids);
    let n = 0;
    for (const t of tracks) {
      if (!ids.has(t.id)) continue;
      await deleteOffline(t.id);
      ids.delete(t.id);
      n++;
    }
    set({ ids });
    toast(n ? `${n} Offline-Kopie(n) entfernt` : 'Keine Offline-Kopien vorhanden');
  },
}));
