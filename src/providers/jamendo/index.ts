import type { Genre, MusicProvider } from '../types';
import { ProviderError } from '../types';
import { createJamendoClient, type ClientOptions } from './client';
import { mapAlbum, mapArtist, mapTrack, type JamendoAlbum, type JamendoArtist, type JamendoTrack } from './mappers';

/** Kuratierte Genre-Tags (Jamendo-Tags) mit eigenen Kachelfarben. */
export const JAMENDO_GENRES: Genre[] = [
  { id: 'pop', label: 'Pop', colors: ['#ff6b9a', '#b8306b'] },
  { id: 'rock', label: 'Rock', colors: ['#e85d3f', '#7a1f12'] },
  { id: 'electronic', label: 'Elektronisch', colors: ['#6c5cf0', '#2a1c8a'] },
  { id: 'hiphop', label: 'Hip-Hop', colors: ['#f5b83d', '#8a5a00'] },
  { id: 'jazz', label: 'Jazz', colors: ['#3fb8c9', '#145a66'] },
  { id: 'classical', label: 'Klassik', colors: ['#c9a66b', '#5e4520'] },
  { id: 'ambient', label: 'Ambient', colors: ['#5c9ef0', '#1c3f7a'] },
  { id: 'lounge', label: 'Lounge', colors: ['#d07cf0', '#5c2080'] },
  { id: 'acoustic', label: 'Akustisch', colors: ['#8bc34a', '#33561a'] },
  { id: 'folk', label: 'Folk', colors: ['#c47a4a', '#5a2e14'] },
  { id: 'metal', label: 'Metal', colors: ['#8e8e9e', '#2a2a36'] },
  { id: 'reggae', label: 'Reggae', colors: ['#4caf50', '#a88a00'] },
  { id: 'soundtrack', label: 'Soundtrack', colors: ['#ff8a4c', '#7a2e8a'] },
  { id: 'world', label: 'Weltmusik', colors: ['#26a69a', '#7a4a12'] },
  { id: 'funk', label: 'Funk', colors: ['#ff5252', '#6c2a9e'] },
  { id: 'chillout', label: 'Chillout', colors: ['#4dd0e1', '#3a3a9e'] },
];

const TRACK_DEFAULTS = { audioformat: 'mp32', imagesize: 300 } as const;

export function createJamendoProvider(opts: ClientOptions): MusicProvider {
  const client = createJamendoClient(opts);

  const tracks = async (params: Record<string, string | number | undefined>, signal?: AbortSignal) =>
    (await client.get<JamendoTrack>('tracks', { ...TRACK_DEFAULTS, ...params }, signal)).map(mapTrack);

  const provider: MusicProvider = {
    id: 'jamendo',
    displayName: 'Jamendo',
    isAvailable: () => Boolean(opts.clientId),

    async getTrack(nativeId) {
      const [t] = await tracks({ id: nativeId });
      return t ?? null;
    },
    async resolveStreamUrl(track) {
      if (!track.streamUrl) throw new ProviderError('jamendo', 'not-found', 'Für diesen Titel gibt es keinen Stream');
      return track.streamUrl;
    },

    async search(query, page = {}) {
      const q = query.trim();
      if (!q) return { tracks: [], artists: [], albums: [] };
      const limit = page.limit ?? 20;
      const [t, ar, al] = await Promise.all([
        tracks({ search: q, limit, order: 'relevance' }, page.signal),
        client.get<JamendoArtist>('artists', { namesearch: q, limit: 12, order: 'popularity_total' }, page.signal),
        client.get<JamendoAlbum>('albums', { namesearch: q, limit: 12, order: 'popularity_total', imagesize: 300 }, page.signal),
      ]);
      return { tracks: t, artists: ar.map(mapArtist), albums: al.map(mapAlbum) };
    },
    searchByTag(tag, page = {}) {
      return tracks({ tags: tag, order: 'popularity_month', limit: page.limit ?? 30, offset: page.offset }, page.signal);
    },
    getPopular(page = {}) {
      return tracks({ order: 'popularity_week', limit: page.limit ?? 20, offset: page.offset }, page.signal);
    },
    getNewReleases(page = {}) {
      return tracks({ order: 'releasedate_desc', limit: page.limit ?? 20, offset: page.offset }, page.signal);
    },
    getGenres: () => JAMENDO_GENRES,
    getShelves: () => [
      { id: 'jamendo-popular', title: 'Beliebt auf Jamendo', load: (page) => provider.getPopular!(page) },
      { id: 'jamendo-new', title: 'Neu auf Jamendo', load: (page) => provider.getNewReleases!(page) },
    ],

    async getArtist(nativeId) {
      const [a] = await client.get<JamendoArtist>('artists', { id: nativeId });
      return a ? mapArtist(a) : null;
    },
    getArtistTracks(nativeId, page = {}) {
      return tracks({ artist_id: nativeId, order: 'popularity_total', limit: page.limit ?? 20 }, page.signal);
    },
    async getArtistAlbums(nativeId, page = {}) {
      const res = await client.get<JamendoAlbum>('albums', { artist_id: nativeId, order: 'releasedate_desc', limit: page.limit ?? 20, imagesize: 300 }, page.signal);
      return res.map(mapAlbum);
    },

    async getAlbum(nativeId) {
      const [a] = await client.get<JamendoAlbum>('albums', { id: nativeId, imagesize: 600 });
      return a ? mapAlbum(a) : null;
    },
    getAlbumTracks(nativeId) {
      return tracks({ album_id: nativeId, order: 'releasedate_asc', limit: 100 });
    },
  };
  return provider;
}

export const jamendoProvider = createJamendoProvider({
  clientId: (import.meta.env.VITE_JAMENDO_CLIENT_ID ?? '').trim(),
});
