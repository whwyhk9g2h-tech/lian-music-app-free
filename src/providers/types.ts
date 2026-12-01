import type { Album, Artist, ProviderId, Track } from '@/types/music';

export interface SearchResults {
  tracks: Track[];
  artists: Artist[];
  albums: Album[];
}

export interface Genre {
  /** Tag, wie ihn die Quelle versteht (z.B. "rock") */
  id: string;
  label: string;
  /** zwei Farben für die Kachel */
  colors: [string, string];
}

export interface Page {
  limit?: number;
  offset?: number;
  /** Abbruch, z.B. wenn die Suchanfrage sich ändert */
  signal?: AbortSignal;
}

/** Ein Regal auf der Startseite, z.B. "Trends diese Woche". */
export interface ShelfDef {
  id: string;
  title: string;
  load: (page: Page) => Promise<Track[]>;
}

/** Fehlerarten, die die UI unterschiedlich behandelt. */
export type ProviderErrorKind = 'rate-limit' | 'offline' | 'not-configured' | 'not-found' | 'unknown';

export class ProviderError extends Error {
  readonly kind: ProviderErrorKind;
  readonly provider: ProviderId;
  constructor(provider: ProviderId, kind: ProviderErrorKind, message: string) {
    super(message);
    this.name = 'ProviderError';
    this.provider = provider;
    this.kind = kind;
  }
}

/**
 * Gemeinsames Interface für alle Musikquellen.
 * Optionale Methoden darf eine Quelle weglassen (z.B. hat "local" keine Genres).
 * Neue Quelle hinzufügen: Interface implementieren und in providers/registry.ts registrieren.
 */
export interface MusicProvider {
  readonly id: ProviderId;
  readonly displayName: string;
  /**
   * Wie der Player die Titel abspielt: 'audio' (Standard) = direkte Audio-Adresse über resolveStreamUrl,
   * 'youtube' = offizieller, sichtbarer YouTube-IFrame-Player (Track-ID ist die Video-ID).
   */
  readonly playback?: 'audio' | 'youtube';

  /** false, wenn z.B. der API-Key fehlt. Die UI blendet die Quelle dann aus. */
  isAvailable(): boolean;

  getTrack(nativeId: string): Promise<Track | null>;
  /** Liefert eine abspielbare URL (z.B. Blob-URL für lokale Dateien). */
  resolveStreamUrl(track: Track): Promise<string>;

  search?(query: string, page?: Page): Promise<SearchResults>;
  searchByTag?(tag: string, page?: Page): Promise<Track[]>;
  getPopular?(page?: Page): Promise<Track[]>;
  getNewReleases?(page?: Page): Promise<Track[]>;
  getGenres?(): Genre[];
  /** Regale für die Startseite (Reihenfolge = Anzeige) */
  getShelves?(): ShelfDef[];

  getArtist?(nativeId: string): Promise<Artist | null>;
  getArtistTracks?(nativeId: string, page?: Page): Promise<Track[]>;
  getArtistAlbums?(nativeId: string, page?: Page): Promise<Album[]>;

  getAlbum?(nativeId: string): Promise<Album | null>;
  getAlbumTracks?(nativeId: string): Promise<Track[]>;
}
