/** Gemeinsames Datenmodell, unabhängig von der Musikquelle. */

/** Kennung der Quelle. Neue Quellen (z.B. 'audius') hier ergänzen. */
export type ProviderId = 'demo' | 'jamendo' | 'audius' | 'radio' | 'local';

/** Global eindeutige ID: `${provider}:${nativeId}` */
export type GlobalId = `${ProviderId}:${string}`;

export interface License {
  /** Kurzname, z.B. "CC BY-SA 3.0" */
  name: string;
  url?: string;
}

export interface Track {
  id: GlobalId;
  provider: ProviderId;
  title: string;
  artistName: string;
  artistId?: GlobalId;
  albumName?: string;
  albumId?: GlobalId;
  /** Dauer in Sekunden */
  duration: number;
  coverUrl?: string;
  /**
   * Direkte Audio-URL. Bei lokalen Dateien leer – dann liefert
   * MusicProvider.resolveStreamUrl() eine Blob-URL.
   */
  streamUrl?: string;
  license?: License;
  /** Link zur Originalquelle (Namensnennung) */
  sourceUrl?: string;
  releaseDate?: string;
  /** Live-Stream (Radiosender): keine Dauer, kein Spulen */
  live?: boolean;
  /**
   * Nur gesetzt, wenn die Quelle bzw. die Künstler:innen den Download erlauben (z.B. Audius "downloadable",
   * Jamendo "audiodownload_allowed"). Dann darf der Titel offline gespeichert werden.
   */
  downloadUrl?: string;
}

export interface Artist {
  id: GlobalId;
  provider: ProviderId;
  name: string;
  imageUrl?: string;
  website?: string;
  sourceUrl?: string;
}

export interface Album {
  id: GlobalId;
  provider: ProviderId;
  name: string;
  artistName: string;
  artistId?: GlobalId;
  coverUrl?: string;
  releaseDate?: string;
  sourceUrl?: string;
  /** Manche Quellen (z.B. Audius) liefern auch öffentliche Playlists über dieselbe Detailseite */
  kind?: 'album' | 'playlist';
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: GlobalId[];
  createdAt: number;
  updatedAt: number;
}

export type RepeatMode = 'off' | 'all' | 'one';
