import { describe, expect, it, vi } from 'vitest';
import { cleanChannel, cleanTitle, mapVideo, mapVideos, splitArtistTitle, type YtVideo } from './mappers';
import { createYtApi } from './api';
import { createYouTubeProvider } from './index';
import { ProviderError } from '../types';

const video = (over: Partial<YtVideo> = {}): YtVideo => ({
  id: 'abcdefghijk',
  title: 'Dua Lipa - Houdini (Official Music Video)',
  channelId: 'UCabcdefghijklmnopqrstuv',
  channelTitle: 'Dua Lipa',
  duration: 186,
  thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg',
  publishedAt: '2023-11-10T00:00:00Z',
  ...over,
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('Titel aufräumen', () => {
  it.each([
    ['Houdini (Official Music Video)', 'Houdini'],
    ['Flowers [Official Video]', 'Flowers'],
    ['Song (Lyrics)', 'Song'],
    ['Song (Official Audio) | Napalm Records', 'Song'],
    ['Bohemian Rhapsody (Remastered 2011)', 'Bohemian Rhapsody'],
    ['Titel (feat. Jemand)', 'Titel (feat. Jemand)'],
  ])('%s → %s', (raw, clean) => {
    expect(cleanTitle(raw)).toBe(clean);
  });

  it('Kanalnamen', () => {
    expect(cleanChannel('Taylor Swift - Topic')).toBe('Taylor Swift');
    expect(cleanChannel('TaylorSwiftVEVO')).toBe('TaylorSwift');
  });

  it('trennt "Künstler - Titel", sonst Kanal als Künstler', () => {
    expect(splitArtistTitle('Dua Lipa - Houdini (Official Music Video)', 'Dua Lipa')).toEqual({ artist: 'Dua Lipa', title: 'Houdini' });
    expect(splitArtistTitle('Anti-Hero', 'Taylor Swift - Topic')).toEqual({ artist: 'Taylor Swift', title: 'Anti-Hero' });
    // Bindestrich ohne Leerzeichen trennt nicht
    expect(splitArtistTitle('Anti-Hero', 'Kanal').title).toBe('Anti-Hero');
  });
});

describe('Mapping', () => {
  it('bildet ein Video als Track ab', () => {
    expect(mapVideo(video())).toEqual({
      id: 'youtube:abcdefghijk',
      provider: 'youtube',
      title: 'Houdini',
      artistName: 'Dua Lipa',
      artistId: 'youtube:UCabcdefghijklmnopqrstuv',
      duration: 186,
      coverUrl: 'https://i.ytimg.com/vi/abcdefghijk/maxresdefault.jpg',
      sourceUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
      releaseDate: '2023-11-10',
    });
  });

  it('entfernt Dubletten', () => {
    expect(mapVideos([video(), video(), video({ id: 'zzzzzzzzzzz' })])).toHaveLength(2);
  });
});

describe('API-Client (eigener Zwischenserver)', () => {
  it('ruft /api/youtube auf und cached im Browser', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ items: [video()] }));
    const api = createYtApi({ fetchFn });
    await api.search('dua lipa');
    await api.search('dua lipa');
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0][0]).toBe('/api/youtube?op=search&q=dua+lipa');
  });

  it('Tageslimit → rate-limit mit verständlicher Meldung', async () => {
    const api = createYtApi({ fetchFn: vi.fn().mockResolvedValue(json({ error: 'quota', message: 'x' }, 429)) });
    const err = (await api.search('x').catch((e) => e)) as ProviderError;
    expect(err.kind).toBe('rate-limit');
    expect(err.message).toContain('für heute aufgebraucht');
  });

  it('ohne Schlüssel oder ohne Server (z.B. HTML vom Dev-Server) → not-configured', async () => {
    const a = createYtApi({ fetchFn: vi.fn().mockResolvedValue(json({ error: 'not-configured', message: 'Schlüssel fehlt' }, 503)) });
    expect(((await a.trending('DE').catch((e) => e)) as ProviderError).kind).toBe('not-configured');
    const b = createYtApi({ fetchFn: vi.fn().mockResolvedValue(new Response('<!doctype html>', { status: 200 })) });
    expect(((await b.trending('DE').catch((e) => e)) as ProviderError).kind).toBe('not-configured');
  });

  it('Netzwerkfehler → offline', async () => {
    const api = createYtApi({ fetchFn: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) });
    expect(((await api.trending('DE').catch((e) => e)) as ProviderError).kind).toBe('offline');
  });
});

describe('YouTube-Provider', () => {
  it('spielt über den YouTube-Player, nie als Audio-Datei', async () => {
    const p = createYouTubeProvider({ fetchFn: vi.fn() });
    expect(p.playback).toBe('youtube');
    await expect(p.resolveStreamUrl(mapVideo(video()))).rejects.toBeInstanceOf(ProviderError);
  });

  it('Genres suchen mit eigenem Suchbegriff', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ items: [video()] }));
    const p = createYouTubeProvider({ fetchFn });
    await p.searchByTag!('deutschrap');
    expect(fetchFn.mock.calls[0][0]).toBe('/api/youtube?op=search&q=deutschrap');
  });

  it('Trend-Regale je Region (günstig: 1 Punkt)', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ items: [video()] }));
    const shelves = createYouTubeProvider({ fetchFn }).getShelves!();
    expect(shelves.length).toBeGreaterThanOrEqual(2);
    const tracks = await shelves[0].load({});
    expect(tracks[0].title).toBe('Houdini');
    expect(fetchFn.mock.calls[0][0]).toMatch(/^\/api\/youtube\?op=trending&region=[A-Z]{2}$/);
  });

  it('Künstlerseite = Kanal', async () => {
    const fetchFn = vi.fn().mockResolvedValue(json({ items: [video()], channel: { id: 'UCabcdefghijklmnopqrstuv', title: 'Dua Lipa - Topic', thumbnail: 'https://img/c.jpg' } }));
    const p = createYouTubeProvider({ fetchFn });
    expect(await p.getArtist!('UCabcdefghijklmnopqrstuv')).toMatchObject({ name: 'Dua Lipa', imageUrl: 'https://img/c.jpg' });
    expect(await p.getArtistTracks!('UCabcdefghijklmnopqrstuv')).toHaveLength(1);
  });
});
