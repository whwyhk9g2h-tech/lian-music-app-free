/** Radio Browser (radio-browser.info) → gemeinsames Datenmodell. */
import type { Track } from '@/types/music';

export interface RBStation {
  stationuuid: string;
  name: string;
  url?: string;
  url_resolved?: string;
  homepage?: string;
  favicon?: string;
  tags?: string;
  country?: string;
  countrycode?: string;
  codec?: string;
  bitrate?: number;
  hls?: number;
  lastcheckok?: number;
}

/** Formate, die alle aktuellen Browser direkt abspielen. */
const SUPPORTED_CODECS = new Set(['MP3', 'AAC', 'AAC+', 'OGG', 'OPUS']);

/**
 * Nur Sender, die im Browser zuverlässig laufen:
 * - zuletzt erreichbar (lastcheckok)
 * - HTTPS (http-Streams blockieren Browser auf HTTPS-Seiten als "Mixed Content")
 * - kein HLS (.m3u8 braucht in Chrome eine Zusatzbibliothek)
 * - bekannter Codec (leerer Codec = unbekannt, wird trotzdem versucht)
 */
export function isPlayableStation(s: RBStation): boolean {
  const url = s.url_resolved || s.url || '';
  const codec = (s.codec ?? '').toUpperCase().trim();
  return s.lastcheckok !== 0 && url.startsWith('https://') && s.hls !== 1 && (codec === '' || codec === 'UNKNOWN' || SUPPORTED_CODECS.has(codec));
}

const COUNTRY_NAMES = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['de'], { type: 'region' }) : null;

export function countryName(code?: string, fallback?: string): string | undefined {
  if (!code) return fallback || undefined;
  try {
    return COUNTRY_NAMES?.of(code.toUpperCase()) ?? fallback ?? code;
  } catch {
    return fallback ?? code;
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Untertitel: "Schweiz · Pop · Rock" */
export function stationSubtitle(s: RBStation): string {
  const tags = (s.tags ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t && t.length <= 20)
    .slice(0, 2)
    .map(cap);
  return [countryName(s.countrycode, s.country), ...tags].filter(Boolean).join(' · ') || 'Radio';
}

export function mapStation(s: RBStation): Track {
  const favicon = s.favicon?.trim();
  return {
    id: `radio:${s.stationuuid}`,
    provider: 'radio',
    title: s.name.trim().replace(/\s+/g, ' '),
    artistName: stationSubtitle(s),
    duration: 0,
    coverUrl: favicon && favicon.startsWith('https://') ? favicon : undefined,
    streamUrl: s.url_resolved || s.url,
    sourceUrl: s.homepage?.trim() || undefined,
    live: true,
  };
}

/**
 * Abspielbare Sender ohne Dubletten. Radio Browser führt viele Sender mehrfach (z.B. je Bitrate);
 * gleiche Namen werden zusammengefasst – der erste Eintrag bleibt (Listen sind nach Beliebtheit sortiert).
 */
export function mapStations(list: RBStation[] | undefined): Track[] {
  const seen = new Set<string>();
  const out: Track[] = [];
  for (const s of list ?? []) {
    if (!isPlayableStation(s)) continue;
    const key = s.name.trim().toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(mapStation(s));
  }
  return out;
}
