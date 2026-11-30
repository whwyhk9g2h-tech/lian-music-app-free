import type { Genre, MusicProvider } from '../types';
import { createAudiusClient, AUDIUS_API, type AudiusClientOptions } from './client';
import { isPlayable, mapArtist, mapPlaylist, mapTrack, type AudiusPlaylist, type AudiusTrack, type AudiusUser } from './mappers';

/** Audius-Genres (Schreibweise wie in der API) mit deutschen Bezeichnungen und eigenen Farben. */
export const AUDIUS_GENRES: Genre[] = [
  { id: 'Electronic', label: 'Elektronisch', colors: ['#6c5cf0', '#1f1a6e'] },
  { id: 'Hip-Hop/Rap', label: 'Hip-Hop & Rap', colors: ['#f5b83d', '#7a4a00'] },
  { id: 'Pop', label: 'Pop', colors: ['#ff6b9a', '#9e2a5c'] },
  { id: 'Lo-Fi', label: 'Lo-Fi', colors: ['#7fb8a4', '#2c4a52'] },
  { id: 'House', label: 'House', colors: ['#ff8a4c', '#8a2e5c'] },
  { id: 'Techno', label: 'Techno', colors: ['#58e6ff', '#1c2a6e'] },
  { id: 'R&B/Soul', label: 'R&B & Soul', colors: ['#c47ae0', '#4a1f6e'] },
  { id: 'Rock', label: 'Rock', colors: ['#e85d3f', '#5e1a10'] },
  { id: 'Drum & Bass', label: 'Drum & Bass', colors: ['#4caf50', '#1a3d2a'] },
  { id: 'Ambient', label: 'Ambient', colors: ['#5c9ef0', '#1c2f5e'] },
  { id: 'Latin', label: 'Latin', colors: ['#ffb347', '#a8323c'] },
  { id: 'Jazz', label: 'Jazz', colors: ['#3fb8c9', '#123f4a'] },
];

const playableTracks = (list: AudiusTrack[] | undefined) => (list ?? []).filter(isPlayable).map(mapTrack);

export function createAudiusProvider(opts: AudiusClientOptions): MusicProvider {
  const client = createAudiusClient(opts);

  const trending = async (params: Record<string, string | number | undefined>, signal?: AbortSignal, path = 'tracks/trending') =>
    playableTracks(await client.get<AudiusTrack[]>(path, params, signal));

  const provider: MusicProvider = {
    id: 'audius',
    displayName: 'Audius',
    isAvailable: () => true,

    async getTrack(nativeId) {
      const t = await client.get<AudiusTrack>(`tracks/${encodeURIComponent(nativeId)}`);
      return t && isPlayable(t) ? mapTrack(t) : null;
    },
    /** Frische, signierte Stream-URL über die Weiterleitung des offiziellen Endpunkts (signierte URLs laufen ab). */
    async resolveStreamUrl(track) {
      const nativeId = track.id.slice('audius:'.length);
      return `${AUDIUS_API}/tracks/${encodeURIComponent(nativeId)}/stream?app_name=${encodeURIComponent(opts.appName)}`;
    },

    async search(query, page = {}) {
      const q = query.trim();
      if (!q) return { tracks: [], artists: [], albums: [] };
      const [t, u, p] = await Promise.all([
        client.get<AudiusTrack[]>('tracks/search', { query: q, limit: page.limit ?? 20 }, page.signal),
        client.get<AudiusUser[]>('users/search', { query: q, limit: 12 }, page.signal),
        client.get<AudiusPlaylist[]>('playlists/search', { query: q, limit: 12 }, page.signal),
      ]);
      return { tracks: playableTracks(t), artists: (u ?? []).map(mapArtist), albums: (p ?? []).map(mapPlaylist) };
    },
    searchByTag(tag, page = {}) {
      return trending({ genre: tag, time: 'month', limit: page.limit ?? 50, offset: page.offset }, page.signal);
    },
    getPopular(page = {}) {
      return trending({ time: 'week', limit: page.limit ?? 20, offset: page.offset }, page.signal);
    },
    getNewReleases(page = {}) {
      // Audius hat keine globale "Neu"-Liste; Underground-Trends zeigen aufstrebende, meist neue Künstler:innen
      return trending({ limit: page.limit ?? 20, offset: page.offset }, page.signal, 'tracks/trending/underground');
    },
    getGenres: () => AUDIUS_GENRES,
    getShelves: () => [
      { id: 'audius-trending', title: 'Trends auf Audius', load: (page) => provider.getPopular!(page) },
      { id: 'audius-underground', title: 'Neue Talente auf Audius', load: (page) => provider.getNewReleases!(page) },
    ],

    async getArtist(nativeId) {
      return mapArtist(await client.get<AudiusUser>(`users/${encodeURIComponent(nativeId)}`));
    },
    async getArtistTracks(nativeId, page = {}) {
      return playableTracks(await client.get<AudiusTrack[]>(`users/${encodeURIComponent(nativeId)}/tracks`, { sort: 'plays', limit: page.limit ?? 20 }, page.signal));
    },
    async getArtistAlbums(nativeId, page = {}) {
      const res = await client.get<AudiusPlaylist[]>(`users/${encodeURIComponent(nativeId)}/albums`, { limit: page.limit ?? 20 }, page.signal);
      return (res ?? []).map(mapPlaylist);
    },

    async getAlbum(nativeId) {
      // Die API liefert je nach Version ein Objekt oder ein Array mit einem Eintrag
      const res = await client.get<AudiusPlaylist | AudiusPlaylist[]>(`playlists/${encodeURIComponent(nativeId)}`);
      const p = Array.isArray(res) ? res[0] : res;
      return p ? mapPlaylist(p) : null;
    },
    async getAlbumTracks(nativeId) {
      return playableTracks(await client.get<AudiusTrack[]>(`playlists/${encodeURIComponent(nativeId)}/tracks`));
    },
  };
  return provider;
}

export const audiusProvider = createAudiusProvider({ appName: 'Tonfluss' });
