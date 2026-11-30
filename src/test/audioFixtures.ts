/** Baut kleine Test-Audiodateien im Speicher (WAV mit eingebettetem ID3v2.3-Tag). */

function latin1(s: string): number[] {
  return [...s].map((c) => c.charCodeAt(0) & 0xff);
}

function frame(id: string, body: number[]): number[] {
  const size = body.length;
  return [...latin1(id), (size >>> 24) & 0xff, (size >>> 16) & 0xff, (size >>> 8) & 0xff, size & 0xff, 0, 0, ...body];
}

const textFrame = (id: string, text: string) => frame(id, [0x00, ...latin1(text)]); // 0x00 = ISO-8859-1

export interface Id3Fields {
  title?: string;
  artist?: string;
  album?: string;
  track?: string;
  cover?: { mime: string; data: number[] };
}

export function buildId3v23(f: Id3Fields): Uint8Array {
  const frames: number[] = [];
  if (f.title) frames.push(...textFrame('TIT2', f.title));
  if (f.artist) frames.push(...textFrame('TPE1', f.artist));
  if (f.album) frames.push(...textFrame('TALB', f.album));
  if (f.track) frames.push(...textFrame('TRCK', f.track));
  if (f.cover) frames.push(...frame('APIC', [0x00, ...latin1(f.cover.mime), 0x00, 0x03, 0x00, ...f.cover.data]));
  const size = frames.length;
  // Größe im Header ist "syncsafe" (7 Bit pro Byte)
  const header = [0x49, 0x44, 0x33, 0x03, 0x00, 0x00, (size >> 21) & 0x7f, (size >> 14) & 0x7f, (size >> 7) & 0x7f, size & 0x7f];
  return new Uint8Array([...header, ...frames]);
}

/** Mono-16-Bit-WAV mit `seconds` Stille und optionalem ID3-Chunk. */
export function buildWav(seconds = 1, id3?: Uint8Array, sampleRate = 8000): Uint8Array {
  const dataLen = Math.round(seconds * sampleRate) * 2;
  const id3Len = id3 ? id3.length + (id3.length % 2) : 0;
  const total = 12 + 24 + 8 + dataLen + (id3 ? 8 + id3Len : 0);
  const buf = new Uint8Array(total);
  const view = new DataView(buf.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => (buf[o + i] = c.charCodeAt(0)));
  str(0, 'RIFF');
  view.setUint32(4, total - 8, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, dataLen, true);
  if (id3) {
    const o = 44 + dataLen;
    str(o, 'id3 ');
    view.setUint32(o + 4, id3.length, true);
    buf.set(id3, o + 8);
  }
  return buf;
}

export function fileFrom(bytes: Uint8Array, name: string, type = 'audio/wav'): File {
  return new File([bytes as BlobPart], name, { type });
}
