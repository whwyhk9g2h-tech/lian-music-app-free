/**
 * YouTube-Videos → gemeinsames Track-Modell.
 * Musikvideos heißen oft "Künstler – Song (Official Video)". Wir trennen Künstler und Titel und entfernen
 * typische Zusätze, damit die Bibliothek aufgeräumt aussieht.
 */
import type { Track } from '@/types/music';

/** Format vom eigenen Zwischenserver (server/youtube.ts). */
export interface YtVideo {
  id: string;
  title: string;
  channelId: string;
  channelTitle: string;
  duration: number;
  thumbnail: string;
  publishedAt: string;
}

const NOISE = [
  'official\\s+(music\\s+)?video',
  'official\\s+audio',
  'official\\s+lyric\\s+video',
  'official\\s+visuali[sz]er',
  'official\\s+video\\s+clip',
  'lyric\\s+video',
  'lyrics?',
  'audio',
  'visuali[sz]er',
  'video\\s*clip',
  'clip\\s+officiel',
  'videoclip',
  'musikvideo',
  'hd|hq|4k|8k',
  'remastered(\\s+\\d{4})?',
  '\\d{4}\\s+remaster(ed)?',
];

const NOISE_IN_BRACKETS = new RegExp(`\\s*[(\\[]\\s*(?:${NOISE.join('|')})\\s*[)\\]]`, 'gi');

/** Entfernt "(Official Video)", "[Lyrics]", "| Napalm Records" usw. */
export function cleanTitle(raw: string): string {
  let t = raw.replace(NOISE_IN_BRACKETS, '');
  t = t.replace(/\s*\|\s*.*$/, ''); // "Song | Label" → "Song"
  t = t.replace(/\s*\/\/\s*.*$/, '');
  t = t.replace(/\s+/g, ' ').trim();
  return t || raw.trim();
}

/** "Taylor Swift - Topic" → "Taylor Swift", "TaylorSwiftVEVO" → "TaylorSwift" */
export function cleanChannel(channel: string): string {
  return channel
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\s+official$/i, '')
    .trim();
}

/** Teilt "Künstler - Titel" auf; sonst Kanalname als Künstler. */
export function splitArtistTitle(rawTitle: string, channel: string): { artist: string; title: string } {
  const title = cleanTitle(rawTitle);
  const m = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m && m[1].length <= 60) return { artist: m[1].trim(), title: m[2].trim() };
  return { artist: cleanChannel(channel) || 'YouTube', title };
}

export function mapVideo(v: YtVideo): Track {
  const { artist, title } = splitArtistTitle(v.title, v.channelTitle);
  return {
    id: `youtube:${v.id}`,
    provider: 'youtube',
    title,
    artistName: artist,
    artistId: v.channelId ? `youtube:${v.channelId}` : undefined,
    duration: v.duration,
    // mqdefault (320×180): klein, lädt schnell, immer vorhanden und ohne schwarze Balken (anders als hq/sd)
    coverUrl: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
    sourceUrl: `https://www.youtube.com/watch?v=${v.id}`,
    releaseDate: v.publishedAt?.slice(0, 10) || undefined,
  };
}

/** Ohne Dubletten (gleiches Video mehrfach in Ergebnissen). */
export function mapVideos(list: YtVideo[] | undefined): Track[] {
  const seen = new Set<string>();
  return (list ?? []).filter((v) => !seen.has(v.id) && seen.add(v.id)).map(mapVideo);
}
