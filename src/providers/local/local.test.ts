import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isAudioFile, mimeOf, parseFileName, readMetadata, UNKNOWN_ARTIST } from './metadata';
import { addLocal, closeDbForTests, deleteLocal, getAudio, listLocal, type LocalMeta } from './repository';
import { importFiles } from './importer';
import { buildId3v23, buildWav, fileFrom } from '@/test/audioFixtures';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4];

async function resetDb() {
  await closeDbForTests();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('tonfluss');
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

describe('parseFileName', () => {
  it.each([
    ['03 - Lina Ostwald - Sternenstaub.mp3', { artist: 'Lina Ostwald', title: 'Sternenstaub' }],
    ['Die Kometen – Nachtfahrt.flac', { artist: 'Die Kometen', title: 'Nachtfahrt' }],
    ['mein_lieblings_song.wav', { title: 'mein lieblings song' }],
    ['12. Intro.m4a', { title: 'Intro' }],
    ['A - B - C.ogg', { artist: 'A', title: 'B - C' }],
    ['Bindestrich-ohne-Leerzeichen.mp3', { title: 'Bindestrich-ohne-Leerzeichen' }],
  ])('%s', (name, expected) => {
    expect(parseFileName(name)).toEqual(expected);
  });
});

describe('Dateityp', () => {
  it('erkennt Audio über MIME-Typ oder Endung', () => {
    expect(isAudioFile({ name: 'x.bin', type: 'audio/mpeg' })).toBe(true);
    expect(isAudioFile({ name: 'song.FLAC', type: '' })).toBe(true);
    expect(isAudioFile({ name: 'bild.png', type: 'image/png' })).toBe(false);
    expect(mimeOf({ name: 'song.mp3', type: '' })).toBe('audio/mpeg');
  });
});

describe('readMetadata', () => {
  it('liest ID3-Titel, Künstler, Album, Tracknummer, Cover und Dauer', async () => {
    const id3 = buildId3v23({ title: 'Frühlingslied', artist: 'Die Beispiele', album: 'Testalbum', track: '4/10', cover: { mime: 'image/png', data: PNG } });
    const meta = await readMetadata(fileFrom(buildWav(2, id3), 'egal.wav'));
    expect(meta.title).toBe('Frühlingslied');
    expect(meta.artist).toBe('Die Beispiele');
    expect(meta.album).toBe('Testalbum');
    expect(meta.trackNo).toBe(4);
    expect(meta.duration).toBeCloseTo(2, 1);
    expect(meta.cover?.type).toBe('image/png');
    expect(meta.cover?.size).toBe(PNG.length);
  });

  it('fällt ohne Tags auf den Dateinamen zurück', async () => {
    const meta = await readMetadata(fileFrom(buildWav(1), 'Echo Park Trio - Wellenspiel.wav'));
    expect(meta).toMatchObject({ title: 'Wellenspiel', artist: 'Echo Park Trio' });
  });

  it('übersteht defekte Dateien (Dateiname, keine Dauer)', async () => {
    const meta = await readMetadata(fileFrom(new Uint8Array([1, 2, 3]), 'kaputt.mp3', 'audio/mpeg'));
    expect(meta).toMatchObject({ title: 'kaputt', artist: UNKNOWN_ARTIST });
    expect(meta.duration).toBeUndefined();
  });
});

describe('IndexedDB-Ablage', () => {
  beforeEach(resetDb);
  afterEach(resetDb);

  const meta = (id: string, addedAt: number): LocalMeta => ({ id, title: id, artist: 'A', duration: 1, fileName: `${id}.wav`, size: 10, mime: 'audio/wav', addedAt });

  it('speichert, listet (neueste zuerst), liest und löscht', async () => {
    await addLocal(meta('alt', 1), new Blob(['aaa']));
    await addLocal(meta('neu', 2), new Blob(['bbbb']));
    expect((await listLocal()).map((m) => m.id)).toEqual(['neu', 'alt']);
    expect((await getAudio('neu'))?.size).toBe(4);
    await deleteLocal('neu');
    expect((await listLocal()).map((m) => m.id)).toEqual(['alt']);
    expect(await getAudio('neu')).toBeUndefined();
  });
});

describe('importFiles', () => {
  beforeEach(resetDb);
  afterEach(resetDb);

  it('importiert Audio, überspringt Nicht-Audio und Duplikate, meldet Fortschritt', async () => {
    const song = fileFrom(buildWav(1, buildId3v23({ title: 'Eins', artist: 'Band' })), 'eins.wav');
    const bild = new File([new Uint8Array([1])], 'cover.png', { type: 'image/png' });
    const progress: number[] = [];

    const r1 = await importFiles([song, bild], [], (d) => progress.push(d));
    expect(r1.imported.map((m) => m.title)).toEqual(['Eins']);
    expect(r1.skipped).toEqual([{ name: 'cover.png', reason: 'keine Audiodatei' }]);
    expect(progress.at(-1)).toBe(2);
    expect(await getAudio(r1.imported[0].id)).toBeDefined();

    const r2 = await importFiles([song], await listLocal());
    expect(r2.imported).toHaveLength(0);
    expect(r2.skipped[0].reason).toBe('bereits vorhanden');
  });
});
