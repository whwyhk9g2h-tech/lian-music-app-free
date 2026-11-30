import type { MusicProvider } from '../types';
import { ProviderError } from '../types';
import { getAudio, isIndexedDbAvailable } from './repository';
import { useLocalStore } from '@/store/localStore';

/** Eigene Dateien aus IndexedDB. Spielt über Blob-URLs, die die Audio-Engine nach Gebrauch freigibt. */
export const localProvider: MusicProvider = {
  id: 'local',
  displayName: 'Eigene Dateien',
  isAvailable: isIndexedDbAvailable,

  async getTrack(nativeId) {
    return useLocalStore.getState().tracks.find((t) => t.id === `local:${nativeId}`) ?? null;
  },

  async resolveStreamUrl(track) {
    const nativeId = track.id.slice('local:'.length);
    const blob = await getAudio(nativeId);
    if (!blob) throw new ProviderError('local', 'not-found', 'Datei ist nicht mehr auf diesem Gerät gespeichert');
    return URL.createObjectURL(blob);
  },

  async search(query) {
    const q = query.trim().toLowerCase();
    if (!q) return { tracks: [], artists: [], albums: [] };
    const tracks = useLocalStore
      .getState()
      .tracks.filter((t) => [t.title, t.artistName, t.albumName].some((f) => f?.toLowerCase().includes(q)));
    return { tracks, artists: [], albums: [] };
  },
};
