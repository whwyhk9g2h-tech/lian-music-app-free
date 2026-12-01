/** Wandelt Jamendo-API-Objekte (v3.0) in das gemeinsame Datenmodell um. */
import type { Album, Artist, License, Track } from '@/types/music';

export interface JamendoTrack {
  id: string;
  name: string;
  duration: number | string;
  artist_id: string;
  artist_name: string;
  album_id?: string;
  album_name?: string;
  album_image?: string;
  image?: string;
  audio?: string;
  audiodownload?: string;
  audiodownload_allowed?: boolean;
  license_ccurl?: string;
  shareurl?: string;
  releasedate?: string;
}

export interface JamendoArtist {
  id: string;
  name: string;
  image?: string;
  website?: string;
  shareurl?: string;
}

export interface JamendoAlbum {
  id: string;
  name: string;
  artist_id: string;
  artist_name: string;
  image?: string;
  releasedate?: string;
  shareurl?: string;
}

/** "https://creativecommons.org/licenses/by-nc-sa/3.0/" → { name: "CC BY-NC-SA 3.0", url } */
export function licenseFromUrl(url?: string): License | undefined {
  if (!url) return undefined;
  const m = url.match(/creativecommons\.org\/(licenses|publicdomain)\/([a-z-]+)\/([\d.]+)/i);
  if (!m) return { name: 'Creative Commons', url };
  const [, kind, code, version] = m;
  if (kind.toLowerCase() === 'publicdomain') return { name: `CC0 ${version}`, url };
  return { name: `CC ${code.toUpperCase()} ${version}`, url };
}

const nonEmpty = (s?: string) => (s && s.trim() ? s : undefined);

export function mapTrack(t: JamendoTrack): Track {
  return {
    id: `jamendo:${t.id}`,
    provider: 'jamendo',
    title: t.name,
    artistName: t.artist_name,
    artistId: t.artist_id ? `jamendo:${t.artist_id}` : undefined,
    albumName: nonEmpty(t.album_name),
    albumId: t.album_id && t.album_id !== '0' ? `jamendo:${t.album_id}` : undefined,
    duration: Number(t.duration) || 0,
    coverUrl: nonEmpty(t.album_image) ?? nonEmpty(t.image),
    streamUrl: nonEmpty(t.audio),
    // CC-Titel, bei denen Jamendo den Download freigibt
    downloadUrl: t.audiodownload_allowed ? nonEmpty(t.audiodownload) : undefined,
    license: licenseFromUrl(t.license_ccurl),
    sourceUrl: nonEmpty(t.shareurl),
    releaseDate: nonEmpty(t.releasedate),
  };
}

export function mapArtist(a: JamendoArtist): Artist {
  return {
    id: `jamendo:${a.id}`,
    provider: 'jamendo',
    name: a.name,
    imageUrl: nonEmpty(a.image),
    website: nonEmpty(a.website),
    sourceUrl: nonEmpty(a.shareurl),
  };
}

export function mapAlbum(a: JamendoAlbum): Album {
  return {
    id: `jamendo:${a.id}`,
    provider: 'jamendo',
    name: a.name,
    artistName: a.artist_name,
    artistId: a.artist_id ? `jamendo:${a.artist_id}` : undefined,
    coverUrl: nonEmpty(a.image),
    releaseDate: nonEmpty(a.releasedate),
    sourceUrl: nonEmpty(a.shareurl),
  };
}
