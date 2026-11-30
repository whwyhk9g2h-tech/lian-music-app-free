/**
 * Schlanker HTTP-Client für die Jamendo API v3.0 mit In-Memory-Cache und Fehlerzuordnung.
 * Doku: https://developer.jamendo.com/v3.0
 */
import { ProviderError } from '../types';

export const JAMENDO_BASE = 'https://api.jamendo.com/v3.0';

interface JamendoResponse<T> {
  headers: { status: 'success' | 'failed'; code: number; error_message?: string; results_count?: number };
  results: T[];
}

export type Params = Record<string, string | number | undefined>;

export interface ClientOptions {
  clientId: string;
  fetchFn?: typeof fetch;
  /** Cache-Dauer in ms (Standard 10 min) – schont das Monatskontingent. */
  ttl?: number;
  now?: () => number;
  isOnline?: () => boolean;
}

export function createJamendoClient(opts: ClientOptions) {
  const fetchFn = opts.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const ttl = opts.ttl ?? 10 * 60 * 1000;
  const now = opts.now ?? Date.now;
  const isOnline = opts.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const cache = new Map<string, { at: number; data: unknown[] }>();

  function buildUrl(path: string, params: Params): string {
    const url = new URL(`${JAMENDO_BASE}/${path.replace(/^\/|\/$/g, '')}/`);
    url.searchParams.set('client_id', opts.clientId);
    url.searchParams.set('format', 'json');
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    }
    return url.toString();
  }

  async function get<T>(path: string, params: Params = {}, signal?: AbortSignal): Promise<T[]> {
    if (!opts.clientId) throw new ProviderError('jamendo', 'not-configured', 'Kein Jamendo-API-Key konfiguriert.');
    const url = buildUrl(path, params);
    const hit = cache.get(url);
    if (hit && now() - hit.at < ttl) return hit.data as T[];

    if (!isOnline()) throw new ProviderError('jamendo', 'offline', 'Keine Internetverbindung.');

    let res: Response;
    try {
      res = await fetchFn(url, { signal });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      throw new ProviderError('jamendo', 'offline', 'Jamendo ist nicht erreichbar. Bitte Verbindung prüfen.');
    }

    if (res.status === 429) throw new ProviderError('jamendo', 'rate-limit', 'Zu viele Anfragen an Jamendo. Bitte kurz warten.');
    if (!res.ok) throw new ProviderError('jamendo', 'unknown', `Jamendo antwortet mit HTTP ${res.status}.`);

    let body: JamendoResponse<T>;
    try {
      body = (await res.json()) as JamendoResponse<T>;
    } catch {
      throw new ProviderError('jamendo', 'unknown', 'Ungültige Antwort von Jamendo.');
    }

    if (body.headers?.status !== 'success') {
      const msg = body.headers?.error_message ?? 'Unbekannter Fehler';
      const code = body.headers?.code;
      if (/suspend/i.test(msg))
        throw new ProviderError(
          'jamendo',
          'not-configured',
          'Jamendo hat diese App (Client-ID) gesperrt. Lege im Jamendo-Developer-Portal eine eigene App an und verwende deren Client-ID.',
        );
      if (/rate|limit|too many/i.test(msg)) throw new ProviderError('jamendo', 'rate-limit', 'Das Jamendo-Anfragelimit ist erreicht. Bitte später erneut versuchen.');
      // Code 5 = Authentifizierung fehlgeschlagen (ungültige client_id)
      if (code === 5 || /client_id|auth/i.test(msg)) throw new ProviderError('jamendo', 'not-configured', 'Der Jamendo-API-Key ist ungültig.');
      throw new ProviderError('jamendo', 'unknown', `Jamendo-Fehler: ${msg}`);
    }

    const data = Array.isArray(body.results) ? body.results : [];
    cache.set(url, { at: now(), data });
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
    return data;
  }

  return { get, buildUrl, clearCache: () => cache.clear() };
}

export type JamendoClient = ReturnType<typeof createJamendoClient>;
