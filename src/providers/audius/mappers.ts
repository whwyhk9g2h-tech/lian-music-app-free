/** Wandelt Audius-API-Objekte in das gemeinsame Datenmodell um. */
import type { Album, Artist, License, Track } from '@/types/music';
import { registerMirrors } from '@/lib/coverMirrors';

export const AUDIUS_WEB = 'https://audius.co';

export interface AudiusArtwork {
  '150x150'?: string;
  '480x480'?: string;
  '1000x1000'?: string;
  /** andere Server mit denselben Bildern */
  mirrors?: string[];
}

/** Cover-URL (480 px, sonst 150 px) wählen und die Ersatz-Server für die Cover-Komponente registrieren. */
function artworkUrl(art?: AudiusArtwork | null): string | undefined {
  const url = nonEmpty(art?.['480x480']) ?? nonEmpty(art?.['150x150']);
  registerMirrors(url, art?.mirrors);
  return url;
}

export interface AudiusUser {
  id: string;
  name: string;
  handle: string;
  profile_picture?: AudiusArtwork | null;
  website?: string | null;
}

export interface AudiusTrack {
  id: string;
  title: string;
  duration: number;
  genre?: string | null;
  user: AudiusUser;
  artwork?: AudiusArtwork | null;
  permalink?: string | null;
  release_date?: string | null;
  license?: string | null;
  is_streamable?: boolean;
  is_stream_gated?: boolean;
  is_download_gated?: boolean;
  is_downloadable?: boolean;
  is_delete?: boolean;
  is_available?: boolean;
  access?: { stream?: boolean; download?: boolean } | null;
}

export interface AudiusPlaylist {
  id: string;
  playlist_name: string;
  is_album?: boolean;
  artwork?: AudiusArtwork | null;
  user: AudiusUser;
  permalink?: string | null;
  release_date?: string | null;
}

const nonEmpty = (s?: string | null) => (s && s.trim() ? s : undefined);

/** Nur frei streambare Titel (keine Bezahl-/Sperr-Titel, keine gelöschten). */
export function isPlayable(t: AudiusTrack): boolean {
  return t.is_streamable !== false && t.access?.stream !== false && t.is_stream_gated !== true && t.is_delete !== true && t.is_available !== false;
}

/** Audius-Lizenzfeld: nur Creative-Commons-Angaben übernehmen ("All rights reserved" ist keine Lizenz zum Weitergeben). */
export function licenseFromAudius(raw?: string | null): License | undefined {
  if (!raw) return undefined;
  const m = raw.match(/CC[ -]?(0|BY(?:-(?:NC|SA|ND))*)/i);
  if (!m) return undefined;
  const code = m[1].toUpperCase();
  if (code === '0') return { name: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/deed.de' };
  return { name: `CC ${code}`, url: `https://creativecommons.org/licenses/${code.toLowerCase()}/4.0/deed.de` };
}

/** Download nur, wenn die Künstler:in ihn freigegeben hat und er nicht hinter einer Bezahl-/Folgen-Schranke liegt. */
export function isDownloadable(t: AudiusTrack): boolean {
  return t.is_downloadable === true && t.access?.download !== false && t.is_download_gated !== true;
}

const AUDIUS_API_BASE = 'https://api.audius.co/v1';

const absolute = (permalink?: string | null) => (permalink ? `${AUDIUS_WEB}${permalink.startsWith('/') ? '' : '/'}${permalink}` : undefined);

export function mapTrack(t: AudiusTrack): Track {
  return {
    id: `audius:${t.id}`,
    provider: 'audius',
    title: t.title,
    artistName: t.user?.name || t.user?.handle || 'Unbekannt',
    artistId: t.user?.id ? `audius:${t.user.id}` : undefined,
    duration: Number(t.duration) || 0,
    coverUrl: artworkUrl(t.artwork),
    license: licenseFromAudius(t.license),
    sourceUrl: absolute(t.permalink),
    releaseDate: nonEmpty(t.release_date)?.slice(0, 10),
    downloadUrl: isDownloadable(t) ? `${AUDIUS_API_BASE}/tracks/${encodeURIComponent(t.id)}/download?app_name=Tonfluss` : undefined,
  };
}

export function mapArtist(u: AudiusUser): Artist {
  return {
    id: `audius:${u.id}`,
    provider: 'audius',
    name: u.name || u.handle,
    imageUrl: artworkUrl(u.profile_picture),
    website: nonEmpty(u.website),
    sourceUrl: `${AUDIUS_WEB}/${u.handle}`,
  };
}

export function mapPlaylist(p: AudiusPlaylist): Album {
  return {
    id: `audius:${p.id}`,
    provider: 'audius',
    name: p.playlist_name,
    artistName: p.user?.name || p.user?.handle || 'Unbekannt',
    artistId: p.user?.id ? `audius:${p.user.id}` : undefined,
    coverUrl: artworkUrl(p.artwork),
    releaseDate: nonEmpty(p.release_date)?.slice(0, 10),
    sourceUrl: absolute(p.permalink),
    kind: p.is_album ? 'album' : 'playlist',
  };
}
