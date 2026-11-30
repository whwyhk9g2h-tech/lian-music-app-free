/** Metadaten (ID3, Vorbis-Comments, MP4-Tags …) aus Audiodateien lesen – mit Fallback auf den Dateinamen. */

export interface ParsedMeta {
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  trackNo?: number;
  cover?: Blob;
}

export const UNKNOWN_ARTIST = 'Unbekannter Künstler';

export const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'wav', 'weba', 'webm'];

const MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg; codecs=opus',
  flac: 'audio/flac',
  wav: 'audio/wav',
  weba: 'audio/webm',
  webm: 'audio/webm',
};

export function extensionOf(name: string): string {
  const m = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

/** MIME-Typ der Datei, notfalls aus der Endung abgeleitet (manche Systeme liefern einen leeren Typ). */
export function mimeOf(file: { name: string; type: string }): string {
  return file.type || MIME_BY_EXT[extensionOf(file.name)] || '';
}

export function isAudioFile(file: { name: string; type: string }): boolean {
  return file.type.startsWith('audio/') || AUDIO_EXTENSIONS.includes(extensionOf(file.name));
}

/**
 * Leitet Titel/Künstler aus dem Dateinamen ab:
 * "03 - Künstler - Titel.mp3" → { artist: "Künstler", title: "Titel" }
 * "Künstler – Titel.flac"    → { artist: "Künstler", title: "Titel" }
 * "mein_song.wav"            → { title: "mein song" }
 */
export function parseFileName(fileName: string): { title: string; artist?: string } {
  let base = fileName.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  base = base.replace(/^\d{1,3}\s*[-.)]\s*/, ''); // führende Tracknummer
  const parts = base.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    const artist = parts[0].trim();
    const title = parts.slice(1).join(' - ').trim();
    if (artist && title) return { artist, title };
  }
  return { title: base || fileName };
}

const clean = (s?: string | null) => (s && s.trim() ? s.trim() : undefined);

export async function readMetadata(file: Blob & { name: string }): Promise<ParsedMeta> {
  const fallback = parseFileName(file.name);
  try {
    // Erst beim ersten Import laden (eigener Chunk)
    const { parseBlob, selectCover } = await import('music-metadata');
    const m = await parseBlob(file);
    const pic = selectCover(m.common.picture);
    return {
      title: clean(m.common.title) ?? fallback.title,
      artist: clean(m.common.artist) ?? clean(m.common.albumArtist) ?? fallback.artist ?? UNKNOWN_ARTIST,
      album: clean(m.common.album),
      duration: m.format.duration && Number.isFinite(m.format.duration) ? m.format.duration : undefined,
      trackNo: m.common.trackNumber ?? undefined,
      cover: pic ? new Blob([pic.data as BlobPart], { type: pic.format || 'image/jpeg' }) : undefined,
    };
  } catch {
    // Unbekanntes/defektes Format → nur Dateiname. Ob die Datei abspielbar ist, prüft der Importer.
    return { title: fallback.title, artist: fallback.artist ?? UNKNOWN_ARTIST };
  }
}

/** Ermittelt die Dauer über ein Audio-Element (nur im Browser), falls die Tags keine liefern. */
export const canProbe = () => typeof document !== 'undefined';

export function probeDuration(blob: Blob, timeoutMs = 8000): Promise<number | undefined> {
  if (!canProbe()) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    const url = URL.createObjectURL(blob);
    const finish = (d?: number) => {
      clearTimeout(timer);
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      resolve(d && Number.isFinite(d) ? d : undefined);
    };
    const timer = setTimeout(() => finish(undefined), timeoutMs);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(undefined);
    audio.src = url;
  });
}

/** Kann der Browser das Format abspielen? Leerer MIME-Typ → wir versuchen es trotzdem. */
export function canPlay(mime: string): boolean {
  if (typeof document === 'undefined' || !mime) return true;
  return document.createElement('audio').canPlayType(mime) !== '';
}
