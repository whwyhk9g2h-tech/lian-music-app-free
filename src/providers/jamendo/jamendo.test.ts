import { describe, expect, it, vi } from 'vitest';
import { createJamendoClient } from './client';
import { createJamendoProvider } from './index';
import { licenseFromUrl, mapTrack, type JamendoTrack } from './mappers';
import { ProviderError } from '../types';

const rawTrack: JamendoTrack = {
  id: '1532',
  name: 'Sonnenlied',
  duration: '215',
  artist_id: '77',
  artist_name: 'Die Beispiele',
  album_id: '900',
  album_name: 'Frühling',
  album_image: 'https://img.example/900.jpg',
  audio: 'https://stream.example/1532.mp3',
  license_ccurl: 'http://creativecommons.org/licenses/by-nc-sa/3.0/',
  shareurl: 'https://www.jamendo.com/track/1532',
  releasedate: '2021-04-01',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
const ok = (results: unknown[]) => jsonResponse({ headers: { status: 'success', code: 0 }, results });
const failed = (code: number, error_message: string) => jsonResponse({ headers: { status: 'failed', code, error_message }, results: [] });

async function expectKind(p: Promise<unknown>, kind: string) {
  const err = await p.catch((e) => e);
  expect(err).toBeInstanceOf(ProviderError);
  expect((err as ProviderError).kind).toBe(kind);
}

describe('Mapper', () => {
  it('liest CC-Lizenzen aus der URL', () => {
    expect(licenseFromUrl('http://creativecommons.org/licenses/by-nc-sa/3.0/')?.name).toBe('CC BY-NC-SA 3.0');
    expect(licenseFromUrl('https://creativecommons.org/licenses/by/4.0/')?.name).toBe('CC BY 4.0');
    expect(licenseFromUrl('https://creativecommons.org/publicdomain/zero/1.0/')?.name).toBe('CC0 1.0');
    expect(licenseFromUrl('https://example.org/x')?.name).toBe('Creative Commons');
    expect(licenseFromUrl(undefined)).toBeUndefined();
  });

  it('bildet einen Track vollständig ab', () => {
    const t = mapTrack(rawTrack);
    expect(t).toMatchObject({
      id: 'jamendo:1532',
      provider: 'jamendo',
      title: 'Sonnenlied',
      artistName: 'Die Beispiele',
      artistId: 'jamendo:77',
      albumId: 'jamendo:900',
      duration: 215,
      coverUrl: 'https://img.example/900.jpg',
      streamUrl: 'https://stream.example/1532.mp3',
      sourceUrl: 'https://www.jamendo.com/track/1532',
    });
    expect(t.license?.name).toBe('CC BY-NC-SA 3.0');
  });

  it('behandelt fehlende Felder robust', () => {
    const t = mapTrack({ ...rawTrack, album_id: '0', album_name: '', album_image: '', image: 'https://img.example/t.jpg', audio: '', duration: 'x' });
    expect(t.albumId).toBeUndefined();
    expect(t.albumName).toBeUndefined();
    expect(t.coverUrl).toBe('https://img.example/t.jpg');
    expect(t.streamUrl).toBeUndefined();
    expect(t.duration).toBe(0);
  });
});

describe('Jamendo-Client', () => {
  it('baut die URL mit client_id und lässt leere Parameter weg', () => {
    const c = createJamendoClient({ clientId: 'abc', fetchFn: vi.fn() });
    const url = new URL(c.buildUrl('tracks', { search: 'rock', tags: undefined, offset: '' }));
    expect(url.origin + url.pathname).toBe('https://api.jamendo.com/v3.0/tracks/');
    expect(url.searchParams.get('client_id')).toBe('abc');
    expect(url.searchParams.get('format')).toBe('json');
    expect(url.searchParams.get('search')).toBe('rock');
    expect(url.searchParams.has('tags')).toBe(false);
    expect(url.searchParams.has('offset')).toBe(false);
  });

  it('ohne Key: not-configured, ohne Netzwerkanfrage', async () => {
    const fetchFn = vi.fn();
    await expectKind(createJamendoClient({ clientId: '', fetchFn }).get('tracks'), 'not-configured');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('HTTP 429 → rate-limit', async () => {
    const c = createJamendoClient({ clientId: 'k', fetchFn: vi.fn().mockResolvedValue(new Response('', { status: 429 })) });
    await expectKind(c.get('tracks'), 'rate-limit');
  });

  it('API-Fehler mit Limit-Meldung → rate-limit', async () => {
    const c = createJamendoClient({ clientId: 'k', fetchFn: vi.fn().mockResolvedValue(failed(11, 'Rate limit exceeded')) });
    await expectKind(c.get('tracks'), 'rate-limit');
  });

  it('ungültiger Key (Code 5) → not-configured', async () => {
    const c = createJamendoClient({ clientId: 'k', fetchFn: vi.fn().mockResolvedValue(failed(5, 'Your credential is not authorized.')) });
    await expectKind(c.get('tracks'), 'not-configured');
  });

  it('gesperrte App → not-configured mit verständlicher Meldung', async () => {
    const c = createJamendoClient({
      clientId: 'k',
      fetchFn: vi.fn().mockResolvedValue(failed(5, 'Jamendo Api Suspended Application Error: Your application has been suspended, please contact Jamendo')),
    });
    const err = (await c.get('tracks').catch((e) => e)) as ProviderError;
    expect(err.kind).toBe('not-configured');
    expect(err.message).toContain('gesperrt');
  });

  it('Netzwerkfehler → offline', async () => {
    const c = createJamendoClient({ clientId: 'k', fetchFn: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) });
    await expectKind(c.get('tracks'), 'offline');
  });

  it('Browser offline → offline, ohne Anfrage', async () => {
    const fetchFn = vi.fn();
    const c = createJamendoClient({ clientId: 'k', fetchFn, isOnline: () => false });
    await expectKind(c.get('tracks'), 'offline');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('Abbruch wird als AbortError durchgereicht', async () => {
    const abort = new DOMException('aborted', 'AbortError');
    const c = createJamendoClient({ clientId: 'k', fetchFn: vi.fn().mockRejectedValue(abort) });
    await expect(c.get('tracks')).rejects.toBe(abort);
  });

  it('cached Antworten bis zum Ablauf der TTL', async () => {
    let time = 0;
    const fetchFn = vi.fn().mockImplementation(async () => ok([rawTrack]));
    const c = createJamendoClient({ clientId: 'k', fetchFn, ttl: 1000, now: () => time });
    await c.get('tracks', { id: 1 });
    await c.get('tracks', { id: 1 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    time = 1500;
    await c.get('tracks', { id: 1 });
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});

describe('Jamendo-Provider', () => {
  it('sucht parallel nach Titeln, Künstlern und Alben', async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path.endsWith('/tracks/')) return ok([rawTrack]);
      if (path.endsWith('/artists/')) return ok([{ id: '77', name: 'Die Beispiele' }]);
      return ok([{ id: '900', name: 'Frühling', artist_id: '77', artist_name: 'Die Beispiele' }]);
    });
    const p = createJamendoProvider({ clientId: 'k', fetchFn });
    const r = await p.search!('beispiel');
    expect(r.tracks[0].id).toBe('jamendo:1532');
    expect(r.artists[0].id).toBe('jamendo:77');
    expect(r.albums[0].id).toBe('jamendo:900');
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('leere Suche fragt die API nicht an', async () => {
    const fetchFn = vi.fn();
    const p = createJamendoProvider({ clientId: 'k', fetchFn });
    expect(await p.search!('   ')).toEqual({ tracks: [], artists: [], albums: [] });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('ist ohne Key nicht verfügbar', () => {
    expect(createJamendoProvider({ clientId: '' }).isAvailable()).toBe(false);
    expect(createJamendoProvider({ clientId: 'x' }).isAvailable()).toBe(true);
  });

  it('Titel ohne Stream-URL werfen beim Abspielen not-found', async () => {
    const p = createJamendoProvider({ clientId: 'k', fetchFn: vi.fn() });
    await expectKind(p.resolveStreamUrl(mapTrack({ ...rawTrack, audio: '' })), 'not-found');
  });
});
