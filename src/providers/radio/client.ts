/**
 * HTTP-Client für die offene Radio-Browser-API (https://www.radio-browser.info, kein Key).
 * Radio Browser besteht aus mehreren gleichwertigen Servern; fällt einer aus, wird der nächste versucht.
 */
import { ProviderError } from '../types';

export const FALLBACK_SERVERS = ['de1.api.radio-browser.info', 'de2.api.radio-browser.info', 'fi1.api.radio-browser.info'];

export type Params = Record<string, string | number | boolean | undefined>;

export interface RadioClientOptions {
  fetchFn?: typeof fetch;
  ttl?: number;
  now?: () => number;
  isOnline?: () => boolean;
  /** feste Serverliste (Tests); sonst wird sie einmalig abgefragt */
  servers?: string[];
}

export function createRadioClient(opts: RadioClientOptions = {}) {
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const ttl = opts.ttl ?? 10 * 60 * 1000;
  const now = opts.now ?? Date.now;
  const isOnline = opts.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const cache = new Map<string, { at: number; data: unknown }>();
  let servers: Promise<string[]> | null = opts.servers ? Promise.resolve(opts.servers) : null;

  /** Serverliste einmal laden (zufällige Reihenfolge verteilt die Last), Fallback auf bekannte Server. */
  function getServers(): Promise<string[]> {
    if (!servers) {
      servers = fetchFn('https://all.api.radio-browser.info/json/servers')
        .then((r) => (r.ok ? r.json() : []))
        .then((list: { name?: string }[]) => {
          const names = [...new Set(list.map((s) => s.name).filter((n): n is string => !!n))];
          const shuffled = names.sort(() => Math.random() - 0.5);
          return [...shuffled, ...FALLBACK_SERVERS.filter((f) => !names.includes(f))];
        })
        .catch(() => FALLBACK_SERVERS);
    }
    return servers;
  }

  function query(params: Params): string {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') sp.set(k, String(v));
    const s = sp.toString();
    return s ? `?${s}` : '';
  }

  async function get<T>(path: string, params: Params = {}, signal?: AbortSignal, useCache = true): Promise<T> {
    const rel = `/json/${path.replace(/^\//, '')}${query(params)}`;
    const hit = cache.get(rel);
    if (useCache && hit && now() - hit.at < ttl) return hit.data as T;
    if (!isOnline()) throw new ProviderError('radio', 'offline', 'Keine Internetverbindung.');

    let lastStatus = 0;
    for (const host of await getServers()) {
      let res: Response;
      try {
        res = await fetchFn(`https://${host}${rel}`, { signal });
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') throw e;
        continue; // nächster Server
      }
      if (res.status === 429) throw new ProviderError('radio', 'rate-limit', 'Zu viele Anfragen an Radio Browser. Bitte kurz warten.');
      if (res.status === 404) throw new ProviderError('radio', 'not-found', 'Sender nicht gefunden.');
      if (res.status >= 500) {
        lastStatus = res.status;
        continue;
      }
      if (!res.ok) throw new ProviderError('radio', 'unknown', `Radio Browser antwortet mit HTTP ${res.status}.`);
      let data: T;
      try {
        data = (await res.json()) as T;
      } catch {
        throw new ProviderError('radio', 'unknown', 'Ungültige Antwort von Radio Browser.');
      }
      if (useCache) {
        cache.set(rel, { at: now(), data });
        if (cache.size > 200) cache.delete(cache.keys().next().value!);
      }
      return data;
    }
    throw new ProviderError('radio', lastStatus ? 'unknown' : 'offline', 'Das Radio-Verzeichnis ist gerade nicht erreichbar. Bitte später erneut versuchen.');
  }

  return { get };
}
