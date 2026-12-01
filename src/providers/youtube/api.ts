/**
 * Ruft den eigenen Zwischenserver /api/youtube auf (nie die YouTube-API direkt – der Schlüssel bleibt geheim).
 * Zusätzlich ein kleiner Cache im Browser, damit z.B. Zurück-Navigation keine neue Anfrage auslöst.
 */
import { ProviderError } from '../types';
import type { YtVideo } from './mappers';

export interface YtResult {
  items: YtVideo[];
  nextPageToken?: string;
  channel?: { id: string; title: string; thumbnail: string };
}

export interface YtApiOptions {
  base?: string;
  fetchFn?: typeof fetch;
  ttl?: number;
  now?: () => number;
  isOnline?: () => boolean;
}

export function createYtApi(opts: YtApiOptions = {}) {
  const base = opts.base ?? '/api/youtube';
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const ttl = opts.ttl ?? 15 * 60 * 1000;
  const now = opts.now ?? Date.now;
  const isOnline = opts.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const cache = new Map<string, { at: number; data: YtResult }>();

  async function get(params: Record<string, string | undefined>, signal?: AbortSignal): Promise<YtResult> {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    const url = `${base}?${sp.toString()}`;
    const hit = cache.get(url);
    if (hit && now() - hit.at < ttl) return hit.data;
    if (!isOnline()) throw new ProviderError('youtube', 'offline', 'Keine Internetverbindung.');

    let res: Response;
    try {
      res = await fetchFn(url, { signal });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      throw new ProviderError('youtube', 'offline', 'Der Musik-Server ist nicht erreichbar. Bitte Verbindung prüfen.');
    }

    let body: (YtResult & { error?: string; message?: string }) | null = null;
    try {
      body = await res.json();
    } catch {
      /* z.B. Vite-Dev-Server ohne Functions liefert HTML */
    }
    if (!res.ok || !body || !Array.isArray(body.items)) {
      const code = body?.error;
      if (res.status === 429 || code === 'quota')
        throw new ProviderError('youtube', 'rate-limit', 'Die YouTube-Suche ist für heute aufgebraucht. Ab etwa 9 Uhr geht es wieder. Trends, Radio und eigene Dateien funktionieren weiter.');
      if (res.status === 503 || code === 'not-configured' || !body)
        throw new ProviderError('youtube', 'not-configured', body?.message ?? 'YouTube ist noch nicht eingerichtet (API-Schlüssel fehlt).');
      if (res.status === 404) throw new ProviderError('youtube', 'not-found', body?.message ?? 'Nicht gefunden.');
      throw new ProviderError('youtube', 'unknown', body?.message ?? `Fehler ${res.status}`);
    }
    const data: YtResult = { items: body.items, nextPageToken: body.nextPageToken, channel: body.channel };
    cache.set(url, { at: now(), data });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return data;
  }

  return {
    search: (q: string, page?: string, signal?: AbortSignal) => get({ op: 'search', q, page }, signal),
    trending: (region: string, page?: string, signal?: AbortSignal) => get({ op: 'trending', region, page }, signal),
    channel: (id: string, page?: string, signal?: AbortSignal) => get({ op: 'channel', id, page }, signal),
    playlist: (id: string, page?: string, signal?: AbortSignal) => get({ op: 'playlist', id, page }, signal),
    videos: (ids: string[], signal?: AbortSignal) => get({ op: 'videos', ids: ids.join(',') }, signal),
  };
}

export type YtApi = ReturnType<typeof createYtApi>;
