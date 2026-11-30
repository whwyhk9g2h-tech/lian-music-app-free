import type { Track } from '@/types/music';
import type { MusicProvider } from '../types';
import { ProviderError } from '../types';

const CC0 = { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/deed.de' };

/** Drei selbst synthetisierte Titel (scripts/generate-demo-audio.mjs). Funktionieren ohne API-Key und offline. */
export const demoTracks: Track[] = [
  {
    id: 'demo:morgenlicht',
    provider: 'demo',
    title: 'Morgenlicht',
    artistName: 'Tonfluss Studio',
    albumName: 'Demo-Klänge',
    duration: 30.1,
    coverUrl: '/demo/morgenlicht.svg',
    streamUrl: '/demo/morgenlicht.wav',
    license: CC0,
  },
  {
    id: 'demo:neonpuls',
    provider: 'demo',
    title: 'Neonpuls',
    artistName: 'Tonfluss Studio',
    albumName: 'Demo-Klänge',
    duration: 29.4,
    coverUrl: '/demo/neonpuls.svg',
    streamUrl: '/demo/neonpuls.wav',
    license: CC0,
  },
  {
    id: 'demo:kupferwald',
    provider: 'demo',
    title: 'Kupferwald',
    artistName: 'Tonfluss Studio',
    albumName: 'Demo-Klänge',
    duration: 29.0,
    coverUrl: '/demo/kupferwald.svg',
    streamUrl: '/demo/kupferwald.wav',
    license: CC0,
  },
];

export const demoProvider: MusicProvider = {
  id: 'demo',
  displayName: 'Demo',
  isAvailable: () => true,
  async getTrack(nativeId) {
    return demoTracks.find((t) => t.id === `demo:${nativeId}`) ?? null;
  },
  async resolveStreamUrl(track) {
    if (!track.streamUrl) throw new ProviderError('demo', 'not-found', 'Keine Audio-URL');
    return track.streamUrl;
  },
  async getPopular() {
    return demoTracks;
  },
  /** Einfache lokale Suche – damit die Suche auch ohne API-Key etwas findet. */
  async search(query) {
    const q = query.trim().toLowerCase();
    const tracks = q
      ? demoTracks.filter((t) => [t.title, t.artistName, t.albumName].some((f) => f?.toLowerCase().includes(q)))
      : [];
    return { tracks, artists: [], albums: [] };
  },
};
