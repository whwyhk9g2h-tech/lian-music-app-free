import { describe, expect, it, vi } from 'vitest';
import { cacheKey, handleYouTube, normalizeVideos, parseIsoDuration, parseRequest, type CacheLike } from './youtube';

const vid = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  snippet: { title: `Song ${id}`, channelId: 'UCabcdefghijklmnopqrstuv', channelTitle: 'Kanal', thumbnails: { high: { url: `https://i.ytimg.com/vi/${id}/hq.jpg` } }, publishedAt: '2026-01-02T00:00:00Z' },
  contentDetails: { duration: 'PT3M30S' },
  status: { embeddable: true, privacyStatus: 'public' },
  ...extra,
});

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const req = (qs: string, headers: Record<string, string> = {}) => new Request(`https://app.example/api/youtube?${qs}`, { headers });

function memoryCache(): CacheLike & { store: Map<string, Response> } {
  const store = new Map<string, Response>();
  return { store, match: async (k) => store.get(k)?.clone(), put: async (k, r) => void store.set(k, r) };
}

describe('Hilfsfunktionen', () => {
  it('liest ISO-8601-Dauern', () => {
    expect(parseIsoDuration('PT3M30S')).toBe(210);
    expect(parseIsoDuration('PT1H2M3S')).toBe(3723);
    expect(parseIsoDuration('PT45S')).toBe(45);
    expect(parseIsoDuration('P0D')).toBe(0);
    expect(parseIsoDuration(undefined)).toBe(0);
  });

  it('filtert nicht einbettbare, private und Live-Videos', () => {
    const out = normalizeVideos([
      vid('aaaaaaaaaaa'),
      vid('bbbbbbbbbbb', { status: { embeddable: false } }),
      vid('ccccccccccc', { status: { embeddable: true, privacyStatus: 'private' } }),
      vid('ddddddddddd', { snippet: { title: 'Live', liveBroadcastContent: 'live' } }),
      vid('eeeeeeeeeee', { contentDetails: { duration: 'P0D' } }),
    ]);
    expect(out.map((v) => v.id)).toEqual(['aaaaaaaaaaa']);
    expect(out[0]).toMatchObject({ duration: 210, thumbnail: 'https://i.ytimg.com/vi/aaaaaaaaaaa/hq.jpg' });
  });

  it('prüft Eingaben und normalisiert die Suche für bessere Cache-Treffer', () => {
    expect(parseRequest(new URL('https://x/api/youtube?op=search&q=%20Dua%20%20LIPA%20')).params.q).toBe('dua lipa');
    expect(parseRequest(new URL('https://x/api/youtube?op=trending&region=xx')).params.region).toBe('DE');
    expect(() => parseRequest(new URL('https://x/api/youtube?op=search&q='))).toThrow();
    expect(() => parseRequest(new URL('https://x/api/youtube?op=channel&id=kaputt'))).toThrow();
    expect(() => parseRequest(new URL('https://x/api/youtube?op=boese'))).toThrow();
    expect(parseRequest(new URL('https://x/api/youtube?op=videos&ids=aaaaaaaaaaa,kaputt,bbbbbbbbbbb')).params.ids).toBe('aaaaaaaaaaa,bbbbbbbbbbb');
  });

  it('Cache-Schlüssel ist unabhängig von der Parameter-Reihenfolge', () => {
    expect(cacheKey('https://a', 'search', { q: 'x', page: 'P' })).toBe(cacheKey('https://a', 'search', { page: 'P', q: 'x' }));
  });
});

describe('handleYouTube', () => {
  it('Suche: search.list + videos.list, Reihenfolge bleibt, Ergebnis wird gecacht', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      const u = new URL(url);
      expect(u.searchParams.get('key')).toBe('GEHEIM');
      if (u.pathname.endsWith('/search')) {
        expect(u.searchParams.get('videoCategoryId')).toBe('10');
        return ok({ items: [{ id: { videoId: 'bbbbbbbbbbb' } }, { id: { videoId: 'aaaaaaaaaaa' } }], nextPageToken: 'NEXT' });
      }
      return ok({ items: [vid('aaaaaaaaaaa'), vid('bbbbbbbbbbb')] });
    });
    const cache = memoryCache();
    const res = await handleYouTube(req('op=search&q=Dua+Lipa'), { key: 'GEHEIM', fetchFn, cache });
    const body = (await res.json()) as { items: { id: string }[]; nextPageToken: string };
    expect(res.status).toBe(200);
    expect(body.items.map((i) => i.id)).toEqual(['bbbbbbbbbbb', 'aaaaaaaaaaa']);
    expect(body.nextPageToken).toBe('NEXT');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=86400');
    // Der Schlüssel taucht nie in der Antwort auf
    expect(JSON.stringify(body)).not.toContain('GEHEIM');

    // Zweite (anders geschriebene) Anfrage kommt aus dem Cache – kein weiterer YouTube-Aufruf
    const again = await handleYouTube(req('op=search&q=dua%20lipa'), { key: 'GEHEIM', fetchFn, cache });
    expect(again.status).toBe(200);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('Trends kosten nur einen Aufruf (videos.list chart=mostPopular)', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      const u = new URL(url);
      expect(u.searchParams.get('chart')).toBe('mostPopular');
      expect(u.searchParams.get('regionCode')).toBe('CH');
      return ok({ items: [vid('aaaaaaaaaaa')] });
    });
    const res = await handleYouTube(req('op=trending&region=CH'), { key: 'k', fetchFn });
    expect(((await res.json()) as { items: unknown[] }).items).toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('Kanal: channels.list → Uploads-Playlist → Videos', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      const p = new URL(url).pathname;
      if (p.endsWith('/channels')) return ok({ items: [{ id: 'UCabcdefghijklmnopqrstuv', snippet: { title: 'Künstlerin', thumbnails: { high: { url: 'https://img/c.jpg' } } }, contentDetails: { relatedPlaylists: { uploads: 'UUabcdefghijklmnopqrstuv' } } }] });
      if (p.endsWith('/playlistItems')) return ok({ items: [{ contentDetails: { videoId: 'aaaaaaaaaaa' } }] });
      return ok({ items: [vid('aaaaaaaaaaa')] });
    });
    const body = (await (await handleYouTube(req('op=channel&id=UCabcdefghijklmnopqrstuv'), { key: 'k', fetchFn })).json()) as {
      channel: { title: string };
      items: unknown[];
    };
    expect(body.channel.title).toBe('Künstlerin');
    expect(body.items).toHaveLength(1);
  });

  it('ohne Schlüssel: 503 not-configured (gecachte Antworten gehen trotzdem)', async () => {
    const res = await handleYouTube(req('op=trending&region=DE'), { key: undefined, fetchFn: vi.fn() });
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: string }).error).toBe('not-configured');
  });

  it('Kontingent aufgebraucht → 429 quota', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }), { status: 403 }));
    const res = await handleYouTube(req('op=search&q=x'), { key: 'k', fetchFn });
    expect(res.status).toBe(429);
    expect(((await res.json()) as { error: string }).error).toBe('quota');
  });

  it('lehnt Anfragen fremder Webseiten ab', async () => {
    const res = await handleYouTube(req('op=search&q=x', { 'Sec-Fetch-Site': 'cross-site' }), { key: 'k', fetchFn: vi.fn() });
    expect(res.status).toBe(403);
  });

  it('ungültige Eingaben → 400', async () => {
    const res = await handleYouTube(req('op=search'), { key: 'k', fetchFn: vi.fn() });
    expect(res.status).toBe(400);
  });
});
