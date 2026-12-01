import { describe, expect, it, vi } from 'vitest';
import { createAudiusClient } from './client';
import { createAudiusProvider } from './index';
import { isPlayable, licenseFromAudius, mapPlaylist, mapTrack, type AudiusTrack } from './mappers';
import { ProviderError } from '../types';
import { coverCandidates } from '@/lib/coverMirrors';

const user = { id: '9RzXA', name: 'Raar', handle: 'pimpmyraar', profile_picture: { '480x480': 'https://img.example/u480.jpg' } };
const rawTrack: AudiusTrack = {
  id: 'M2l69g9',
  title: 'Jack Got Jacked',
  duration: 173,
  genre: 'Electronic',
  user,
  artwork: { '150x150': 'https://img.example/150.jpg', '480x480': 'https://img.example/480.jpg' },
  permalink: '/pimpmyraar/jack-got-jacked',
  release_date: '2026-11-23T15:12:40.839263Z',
  license: null,
  is_streamable: true,
  access: { stream: true },
};

const json = (data: unknown, status = 200) => new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } });

async function expectKind(p: Promise<unknown>, kind: string) {
  const err = await p.catch((e) => e);
  expect(err).toBeInstanceOf(ProviderError);
  expect((err as ProviderError).kind).toBe(kind);
}

describe('Audius-Mapper', () => {
  it('bildet einen Track ab (Cover 480, Link zu audius.co, Datum)', () => {
    expect(mapTrack(rawTrack)).toEqual({
      id: 'audius:M2l69g9',
      provider: 'audius',
      title: 'Jack Got Jacked',
      artistName: 'Raar',
      artistId: 'audius:9RzXA',
      duration: 173,
      coverUrl: 'https://img.example/480.jpg',
      license: undefined,
      sourceUrl: 'https://audius.co/pimpmyraar/jack-got-jacked',
      releaseDate: '2026-11-23',
    });
  });

  it('registriert Ersatz-Server für Cover', () => {
    const t = mapTrack({ ...rawTrack, artwork: { '480x480': 'https://slow.example/content/abc/480x480.jpg', mirrors: ['https://m1.example', 'https://m2.example/'] } });
    expect(coverCandidates(t.coverUrl)).toEqual([
      'https://slow.example/content/abc/480x480.jpg',
      'https://m1.example/content/abc/480x480.jpg',
      'https://m2.example/content/abc/480x480.jpg',
    ]);
    expect(coverCandidates('https://unbekannt.example/x.jpg')).toEqual(['https://unbekannt.example/x.jpg']);
    expect(coverCandidates(undefined)).toEqual([]);
  });

  it('setzt eine Download-Adresse nur bei Freigabe durch die Künstler:in', () => {
    expect(mapTrack(rawTrack).downloadUrl).toBeUndefined();
    expect(mapTrack({ ...rawTrack, is_downloadable: true, access: { stream: true, download: true } }).downloadUrl).toBe(
      'https://api.audius.co/v1/tracks/M2l69g9/download?app_name=Tonfluss',
    );
    expect(mapTrack({ ...rawTrack, is_downloadable: true, is_download_gated: true }).downloadUrl).toBeUndefined();
    expect(mapTrack({ ...rawTrack, is_downloadable: true, access: { stream: true, download: false } }).downloadUrl).toBeUndefined();
  });

  it('filtert Bezahl-, gesperrte und gelöschte Titel', () => {
    expect(isPlayable(rawTrack)).toBe(true);
    expect(isPlayable({ ...rawTrack, access: { stream: false } })).toBe(false);
    expect(isPlayable({ ...rawTrack, is_stream_gated: true })).toBe(false);
    expect(isPlayable({ ...rawTrack, is_streamable: false })).toBe(false);
    expect(isPlayable({ ...rawTrack, is_delete: true })).toBe(false);
  });

  it('übernimmt nur Creative-Commons-Lizenzen', () => {
    expect(licenseFromAudius('Attribution-NonCommercial CC BY-NC')?.name).toBe('CC BY-NC');
    expect(licenseFromAudius('CC BY-SA')?.url).toContain('/by-sa/');
    expect(licenseFromAudius('CC0')?.name).toBe('CC0');
    expect(licenseFromAudius('All rights reserved')).toBeUndefined();
    expect(licenseFromAudius(null)).toBeUndefined();
  });

  it('unterscheidet Alben und Playlists', () => {
    const base = { id: 'p1', playlist_name: 'Nachtfahrt', user, permalink: '/raar/album/nachtfahrt' };
    expect(mapPlaylist({ ...base, is_album: true }).kind).toBe('album');
    expect(mapPlaylist({ ...base, is_album: false }).kind).toBe('playlist');
  });
});

describe('Audius-Client', () => {
  it('hängt app_name an und lässt leere Parameter weg', () => {
    const c = createAudiusClient({ appName: 'Tonfluss', fetchFn: vi.fn() });
    const url = new URL(c.buildUrl('tracks/trending', { time: 'week', genre: undefined }));
    expect(url.origin + url.pathname).toBe('https://api.audius.co/v1/tracks/trending');
    expect(url.searchParams.get('app_name')).toBe('Tonfluss');
    expect(url.searchParams.get('time')).toBe('week');
    expect(url.searchParams.has('genre')).toBe(false);
  });

  it('ordnet Fehler zu: 429, 404, Netzwerk, offline', async () => {
    const mk = (fetchFn: typeof fetch, isOnline = () => true) => createAudiusClient({ appName: 'T', fetchFn, isOnline });
    await expectKind(mk(vi.fn().mockResolvedValue(new Response('', { status: 429 }))).get('x'), 'rate-limit');
    await expectKind(mk(vi.fn().mockResolvedValue(new Response('', { status: 404 }))).get('x'), 'not-found');
    await expectKind(mk(vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))).get('x'), 'offline');
    const fetchFn = vi.fn();
    await expectKind(mk(fetchFn, () => false).get('x'), 'offline');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('cached Antworten', async () => {
    const fetchFn = vi.fn().mockImplementation(async () => json([rawTrack]));
    const c = createAudiusClient({ appName: 'T', fetchFn });
    await c.get('tracks/trending');
    await c.get('tracks/trending');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});

describe('Audius-Provider', () => {
  it('liefert Trends ohne nicht abspielbare Titel', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json([rawTrack, { ...rawTrack, id: 'x', access: { stream: false } }]));
    const p = createAudiusProvider({ appName: 'T', fetchFn });
    const tracks = await p.getPopular!({ limit: 5 });
    expect(tracks.map((t) => t.id)).toEqual(['audius:M2l69g9']);
    expect(new URL(fetchFn.mock.calls[0][0]).searchParams.get('time')).toBe('week');
  });

  it('erzeugt die Stream-URL erst beim Abspielen (signierte URLs laufen ab)', async () => {
    const p = createAudiusProvider({ appName: 'Tonfluss', fetchFn: vi.fn() });
    expect(await p.resolveStreamUrl(mapTrack(rawTrack))).toBe('https://api.audius.co/v1/tracks/M2l69g9/stream?app_name=Tonfluss');
  });

  it('sucht Titel, Künstler und Playlists parallel', async () => {
    const fetchFn = vi.fn().mockImplementation(async (url: string) => {
      const path = new URL(url).pathname;
      if (path.endsWith('/tracks/search')) return json([rawTrack]);
      if (path.endsWith('/users/search')) return json([user]);
      return json([{ id: 'p1', playlist_name: 'Nachtfahrt', is_album: true, user }]);
    });
    const r = await createAudiusProvider({ appName: 'T', fetchFn }).search!('raar');
    expect(r.tracks).toHaveLength(1);
    expect(r.artists[0]).toMatchObject({ id: 'audius:9RzXA', sourceUrl: 'https://audius.co/pimpmyraar' });
    expect(r.albums[0].kind).toBe('album');
  });

  it('getAlbum versteht Objekt- und Array-Antworten', async () => {
    const pl = { id: 'p1', playlist_name: 'Nachtfahrt', user };
    for (const data of [pl, [pl]]) {
      const p = createAudiusProvider({ appName: 'T', fetchFn: vi.fn().mockResolvedValue(json(data)) });
      expect((await p.getAlbum!('p1'))?.name).toBe('Nachtfahrt');
    }
  });

  it('bietet Regale für die Startseite an', () => {
    const shelves = createAudiusProvider({ appName: 'T', fetchFn: vi.fn() }).getShelves!();
    expect(shelves.map((s) => s.id)).toEqual(['audius-trending', 'audius-underground']);
  });
});
