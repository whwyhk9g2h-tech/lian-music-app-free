import type { Track } from '@/types/music';
import type { MusicProvider, Page } from '../types';
import { ProviderError } from '../types';
import { createRadioClient, type RadioClientOptions } from './client';
import { mapStations, type RBStation } from './mappers';

/** Beliebte Länder für die Auswahl (ISO-Code); weitere über die Suche. */
export const RADIO_COUNTRIES = ['DE', 'AT', 'CH', 'US', 'GB', 'FR', 'IT', 'ES', 'NL', 'BE', 'PL', 'TR', 'PT', 'SE', 'BR', 'CA', 'AU'];

export const RADIO_TAGS: { id: string; label: string }[] = [
  { id: 'pop', label: 'Pop' },
  { id: 'rock', label: 'Rock' },
  { id: 'news', label: 'Nachrichten' },
  { id: 'hip hop', label: 'Hip-Hop' },
  { id: 'dance', label: 'Dance' },
  { id: 'electronic', label: 'Elektronisch' },
  { id: 'chillout', label: 'Chillout' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'classical', label: 'Klassik' },
  { id: 'schlager', label: 'Schlager' },
  { id: 'oldies', label: 'Oldies' },
  { id: '80s', label: '80er' },
  { id: 'talk', label: 'Talk' },
  { id: 'sport', label: 'Sport' },
];

/** Land aus der Browsersprache, z.B. "de-CH" → "CH", "de" → "DE". */
export function guessCountry(locale = typeof navigator !== 'undefined' ? navigator.language : 'de-DE'): string {
  const region = locale.split('-')[1]?.toUpperCase();
  if (region && /^[A-Z]{2}$/.test(region)) return region;
  const lang = locale.split('-')[0]?.toUpperCase();
  return lang === 'EN' ? 'US' : lang && /^[A-Z]{2}$/.test(lang) ? lang : 'DE';
}

export interface StationQuery extends Page {
  name?: string;
  tag?: string;
  countrycode?: string;
}

export function createRadioProvider(opts: RadioClientOptions = {}) {
  const client = createRadioClient(opts);

  const search = async (q: StationQuery): Promise<Track[]> => {
    const list = await client.get<RBStation[]>(
      'stations/search',
      {
        name: q.name?.trim() || undefined,
        tag: q.tag || undefined,
        countrycode: q.countrycode || undefined,
        order: 'clickcount',
        reverse: true,
        hidebroken: true,
        is_https: true,
        // mehr laden als angezeigt, weil Filter (HTTPS, HLS, Codec) einige aussortieren
        limit: Math.min(200, (q.limit ?? 30) * 2),
        offset: q.offset,
      },
      q.signal,
    );
    return mapStations(list).slice(0, q.limit ?? 30);
  };

  const provider: MusicProvider & {
    searchStations: (q: StationQuery) => Promise<Track[]>;
    topStations: (page?: Page) => Promise<Track[]>;
  } = {
    id: 'radio',
    displayName: 'Radio Browser',
    isAvailable: () => true,

    async getTrack(nativeId) {
      const [s] = mapStations(await client.get<RBStation[]>(`stations/byuuid/${encodeURIComponent(nativeId)}`));
      return s ?? null;
    },

    /**
     * Holt die aktuelle Stream-Adresse über /json/url/<id>. Das zählt laut Radio-Browser-Richtlinien
     * zugleich den Klick (hilft der Community-Datenbank). Fallback: gespeicherte Adresse.
     */
    async resolveStreamUrl(track) {
      const nativeId = track.id.slice('radio:'.length);
      let url = track.streamUrl;
      try {
        const res = await client.get<{ ok?: boolean; url?: string }>(`url/${encodeURIComponent(nativeId)}`, {}, undefined, false);
        if (res.url) url = res.url;
      } catch {
        /* Verzeichnis nicht erreichbar – gespeicherte Adresse versuchen */
      }
      if (!url) throw new ProviderError('radio', 'not-found', 'Für diesen Sender gibt es keinen Stream.');
      if (!url.startsWith('https://')) throw new ProviderError('radio', 'not-found', 'Dieser Sender streamt nur unverschlüsselt (http) und wird vom Browser blockiert.');
      return url;
    },

    search: async (query, page = {}) => ({ tracks: await search({ name: query, limit: page.limit ?? 30, signal: page.signal }), artists: [], albums: [] }),
    searchByTag: (tag, page = {}) => search({ tag, limit: page.limit, signal: page.signal }),

    searchStations: search,
    async topStations(page = {}) {
      const list = await client.get<RBStation[]>(`stations/topclick/${Math.min(200, (page.limit ?? 30) * 2)}`, { hidebroken: true }, page.signal);
      return mapStations(list).slice(0, page.limit ?? 30);
    },
  };
  return provider;
}

export const radioProvider = createRadioProvider();
