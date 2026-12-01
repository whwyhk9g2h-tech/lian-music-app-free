import type { Genre, MusicProvider, ShelfDef } from '../types';
import { ProviderError } from '../types';
import { guessCountry } from '../radio';
import { countryName } from '../radio/mappers';
import { createYtApi, type YtApiOptions } from './api';
import { mapVideos } from './mappers';

/**
 * Genres als Suchbegriffe. Eine Genre-Seite kostet einmalig eine Suche (≈100 Punkte) und wird danach
 * 24 Stunden für alle aus dem gemeinsamen Cache geliefert.
 */
export const YOUTUBE_GENRES: (Genre & { query: string })[] = [
  { id: 'pop', label: 'Pop', query: 'pop hits', colors: ['#ff6b9a', '#9e2a5c'] },
  { id: 'hiphop', label: 'Hip-Hop', query: 'hip hop hits', colors: ['#f5b83d', '#7a4a00'] },
  { id: 'deutschrap', label: 'Deutschrap', query: 'deutschrap', colors: ['#e85d3f', '#4a1f12'] },
  { id: 'rock', label: 'Rock', query: 'rock classics', colors: ['#c0392b', '#3a0f0a'] },
  { id: 'electronic', label: 'Elektronisch', query: 'electronic dance music', colors: ['#6c5cf0', '#1f1a6e'] },
  { id: 'latin', label: 'Latin', query: 'reggaeton latin hits', colors: ['#ffb347', '#a8323c'] },
  { id: 'rnb', label: 'R&B', query: 'r&b soul', colors: ['#c47ae0', '#4a1f6e'] },
  { id: 'schlager', label: 'Schlager', query: 'schlager hits', colors: ['#ff8a4c', '#7a2e8a'] },
  { id: 'lofi', label: 'Lo-Fi', query: 'lofi hip hop', colors: ['#7fb8a4', '#2c4a52'] },
  { id: 'techno', label: 'Techno', query: 'techno', colors: ['#58e6ff', '#1c2a6e'] },
  { id: 'jazz', label: 'Jazz', query: 'jazz classics', colors: ['#3fb8c9', '#123f4a'] },
  { id: 'classical', label: 'Klassik', query: 'classical music', colors: ['#c9a66b', '#5e4520'] },
];

/** Regionen für die Trend-Regale (je 1 Punkt pro Abruf). */
function trendRegions(home: string): string[] {
  return [...new Set([home, 'US', 'GB'])];
}

export function createYouTubeProvider(opts: YtApiOptions = {}): MusicProvider {
  const api = createYtApi(opts);

  const provider: MusicProvider = {
    id: 'youtube',
    displayName: 'YouTube',
    playback: 'youtube',
    // Verfügbar heißt hier: die App kann es versuchen. Fehlt der Schlüssel, meldet der Server "not-configured".
    isAvailable: () => true,

    async getTrack(nativeId) {
      const [t] = mapVideos((await api.videos([nativeId])).items);
      return t ?? null;
    },

    /** YouTube wird nie als Audio-Datei abgespielt, sondern über den offiziellen Player (playback: 'youtube'). */
    async resolveStreamUrl() {
      throw new ProviderError('youtube', 'unknown', 'YouTube-Titel laufen über den YouTube-Player.');
    },

    async search(query, page = {}) {
      const q = query.trim();
      if (!q) return { tracks: [], artists: [], albums: [] };
      const res = await api.search(q, undefined, page.signal);
      return { tracks: mapVideos(res.items), artists: [], albums: [] };
    },

    async searchByTag(tag, page = {}) {
      const genre = YOUTUBE_GENRES.find((g) => g.id === tag);
      return mapVideos((await api.search(genre?.query ?? tag, undefined, page.signal)).items);
    },

    async getPopular(page = {}) {
      return mapVideos((await api.trending(guessCountry(), undefined, page.signal)).items);
    },

    getGenres: () => YOUTUBE_GENRES,

    getShelves: (): ShelfDef[] =>
      trendRegions(guessCountry()).map((region) => ({
        id: `yt-trending-${region}`,
        title: `Musik-Trends ${region === 'US' ? 'USA' : region === 'GB' ? 'Großbritannien' : (countryName(region) ?? region)}`,
        load: async (page) => mapVideos((await api.trending(region, undefined, page.signal)).items),
      })),

    /** Künstlerseite = YouTube-Kanal (günstig: 3 Punkte). */
    async getArtist(channelId) {
      const res = await api.channel(channelId);
      if (!res.channel) return null;
      return {
        id: `youtube:${res.channel.id}`,
        provider: 'youtube',
        name: res.channel.title.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, ''),
        imageUrl: res.channel.thumbnail || undefined,
        sourceUrl: `https://www.youtube.com/channel/${res.channel.id}`,
      };
    },
    async getArtistTracks(channelId, page = {}) {
      return mapVideos((await api.channel(channelId, undefined, page.signal)).items);
    },
  };
  return provider;
}

export const youtubeProvider = createYouTubeProvider();
