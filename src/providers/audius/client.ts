/**
 * HTTP-Client für die öffentliche Audius-API (https://api.audius.co/v1). Kein Key nötig, nur ein App-Name.
 * Mit In-Memory-Cache und derselben Fehlerzuordnung wie bei Jamendo.
 */
import { ProviderError } from '../types';

export const AUDIUS_API = 'https://api.audius.co/v1';

export type Params = Record<string, string | number | undefined>;

export interface AudiusClientOptions {
  appName: string;
  fetchFn?: typeof fetch;
  ttl?: number;
  now?: () => number;
  isOnline?: () => boolean;
}

export function createAudiusClient(opts: AudiusClientOptions) {
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const ttl = opts.ttl ?? 5 * 60 * 1000;
  const now = opts.now ?? Date.now;
  const isOnline = opts.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const cache = new Map<string, { at: number; data: unknown }>();

  function buildUrl(path: string, params: Params = {}): string {
    const url = new URL(`${AUDIUS_API}/${path.replace(/^\//, '')}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    }
    url.searchParams.set('app_name', opts.appName);
    return url.toString();
  }

  /** Liefert das Feld `data` der Antwort. */
  async function get<T>(path: string, params: Params = {}, signal?: AbortSignal): Promise<T> {
    const url = buildUrl(path, params);
    const hit = cache.get(url);
    if (hit && now() - hit.at < ttl) return hit.data as T;
    if (!isOnline()) throw new ProviderError('audius', 'offline', 'Keine Internetverbindung.');

    let res: Response;
    try {
      res = await fetchFn(url, { signal });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      throw new ProviderError('audius', 'offline', 'Audius ist nicht erreichbar. Bitte Verbindung prüfen.');
    }
    if (res.status === 429) throw new ProviderError('audius', 'rate-limit', 'Zu viele Anfragen an Audius. Bitte kurz warten.');
    if (res.status === 404) throw new ProviderError('audius', 'not-found', 'Bei Audius nicht gefunden.');
    if (!res.ok) throw new ProviderError('audius', 'unknown', `Audius antwortet mit HTTP ${res.status}.`);

    let body: { data?: T };
    try {
      body = (await res.json()) as { data?: T };
    } catch {
      throw new ProviderError('audius', 'unknown', 'Ungültige Antwort von Audius.');
    }
    if (body.data === undefined || body.data === null) throw new ProviderError('audius', 'not-found', 'Bei Audius nicht gefunden.');
    cache.set(url, { at: now(), data: body.data });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return body.data;
  }

  return { get, buildUrl };
}
