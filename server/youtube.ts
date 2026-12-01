/**
 * Kern des YouTube-Zwischenservers (läuft als Cloudflare Pages Function, siehe functions/api/youtube.ts).
 *
 * Warum ein Zwischenserver?
 * - Der YouTube-API-Schlüssel bleibt geheim (liegt als Umgebungsvariable bei Cloudflare, nicht im JavaScript).
 * - Antworten werden für ALLE Nutzer:innen gemeinsam zwischengespeichert. Sucht eine Person "Dua Lipa",
 *   bekommen alle anderen das Ergebnis aus dem Cache – ohne die 10.000 Tagespunkte der YouTube-API zu belasten.
 *
 * Verwendet ausschließlich die offizielle YouTube Data API v3 (nur Metadaten, keine Audio-/Videodateien).
 * Abgespielt wird im Browser über den offiziellen YouTube-IFrame-Player.
 *
 * Diese Datei ist bewusst frei von Cloudflare-spezifischen Typen, damit sie mit Vitest testbar ist.
 */

export const YT_API = 'https://www.googleapis.com/youtube/v3';

/** Einheitliches Format für ein Video, das an die App geht. */
export interface YtVideo {
  id: string;
  title: string;
  channelId: string;
  channelTitle: string;
  /** Sekunden */
  duration: number;
  thumbnail: string;
  publishedAt: string;
}

export interface YtResponse {
  items: YtVideo[];
  nextPageToken?: string;
  channel?: { id: string; title: string; thumbnail: string };
}

export type YtOp = 'search' | 'trending' | 'channel' | 'playlist' | 'videos';

/** Cache-Dauer je Abfrage in Sekunden (Suchergebnisse ändern sich selten, Trends öfter). */
export const CACHE_TTL: Record<YtOp, number> = {
  search: 24 * 3600,
  trending: 3600,
  channel: 6 * 3600,
  playlist: 6 * 3600,
  videos: 24 * 3600,
};

export class YtError extends Error {
  constructor(
    public status: number,
    public code: 'not-configured' | 'quota' | 'bad-request' | 'not-found' | 'upstream',
    message: string,
  ) {
    super(message);
  }
}

/** "PT1H2M3S" → 3723 */
export function parseIsoDuration(iso: string | undefined): number {
  const m = iso?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  const [, d, h, min, s] = m.map((x) => Number(x) || 0);
  return d * 86400 + h * 3600 + min * 60 + s;
}

interface ApiThumbs {
  default?: { url: string };
  medium?: { url: string };
  high?: { url: string };
  standard?: { url: string };
  maxres?: { url: string };
}

const bestThumb = (t?: ApiThumbs) => t?.maxres?.url ?? t?.standard?.url ?? t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? '';

interface ApiVideo {
  id: string;
  snippet?: { title?: string; channelId?: string; channelTitle?: string; thumbnails?: ApiThumbs; publishedAt?: string; liveBroadcastContent?: string };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean; privacyStatus?: string };
}

/** Nur Videos, die eingebettet werden dürfen, öffentlich sind und keine laufenden Livestreams sind. */
export function normalizeVideos(list: ApiVideo[] | undefined): YtVideo[] {
  return (list ?? [])
    .filter((v) => v.status?.embeddable !== false && v.status?.privacyStatus !== 'private' && v.snippet?.liveBroadcastContent !== 'live')
    .map((v) => ({
      id: v.id,
      title: v.snippet?.title ?? '',
      channelId: v.snippet?.channelId ?? '',
      channelTitle: v.snippet?.channelTitle ?? '',
      duration: parseIsoDuration(v.contentDetails?.duration),
      thumbnail: bestThumb(v.snippet?.thumbnails),
      publishedAt: v.snippet?.publishedAt ?? '',
    }))
    .filter((v) => v.id && v.title && v.duration > 0);
}

const VIDEO_ID = /^[\w-]{11}$/;
const CHANNEL_ID = /^UC[\w-]{22}$/;
const PLAYLIST_ID = /^[\w-]{10,64}$/;
const REGION = /^[A-Z]{2}$/;
const PAGE_TOKEN = /^[\w-]{1,100}$/;

/** Prüft und normalisiert die Anfrage (z.B. Kleinschreibung der Suche → bessere Cache-Treffer). */
export function parseRequest(url: URL): { op: YtOp; params: Record<string, string> } {
  const op = url.searchParams.get('op') as YtOp | null;
  const p = (k: string) => url.searchParams.get(k)?.trim() ?? '';
  const params: Record<string, string> = {};
  switch (op) {
    case 'search': {
      const q = p('q').toLowerCase().replace(/\s+/g, ' ');
      if (!q || q.length > 100) throw new YtError(400, 'bad-request', 'Suchbegriff fehlt oder ist zu lang.');
      params.q = q;
      break;
    }
    case 'trending':
      params.region = REGION.test(p('region')) ? p('region') : 'DE';
      break;
    case 'channel':
      if (!CHANNEL_ID.test(p('id'))) throw new YtError(400, 'bad-request', 'Ungültige Kanal-ID.');
      params.id = p('id');
      break;
    case 'playlist':
      if (!PLAYLIST_ID.test(p('id'))) throw new YtError(400, 'bad-request', 'Ungültige Playlist-ID.');
      params.id = p('id');
      break;
    case 'videos': {
      const ids = p('ids').split(',').filter((id) => VIDEO_ID.test(id)).slice(0, 50);
      if (!ids.length) throw new YtError(400, 'bad-request', 'Keine gültigen Video-IDs.');
      params.ids = ids.join(',');
      break;
    }
    default:
      throw new YtError(400, 'bad-request', 'Unbekannte Abfrage.');
  }
  const page = p('page');
  if (page && PAGE_TOKEN.test(page)) params.page = page;
  return { op, params };
}

/** Eindeutiger Cache-Schlüssel (sortierte Parameter). */
export function cacheKey(origin: string, op: YtOp, params: Record<string, string>): string {
  const sp = new URLSearchParams({ op, ...params });
  sp.sort();
  return `${origin}/api/youtube?${sp.toString()}`;
}

type FetchFn = (input: string) => Promise<Response>;

async function api<T>(fetchFn: FetchFn, key: string, path: string, params: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(`${YT_API}/${path}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  url.searchParams.set('key', key);
  const res = await fetchFn(url.toString());
  if (res.ok) return (await res.json()) as T;
  let reason = '';
  try {
    const body = (await res.json()) as { error?: { errors?: { reason?: string }[] } };
    reason = body.error?.errors?.[0]?.reason ?? '';
  } catch {
    /* ignorieren */
  }
  if (res.status === 403 && /quota|rateLimit|dailyLimit/i.test(reason)) {
    throw new YtError(429, 'quota', 'Das tägliche YouTube-Kontingent ist aufgebraucht.');
  }
  if (res.status === 400 && /keyInvalid|badRequest/i.test(reason)) throw new YtError(503, 'not-configured', 'Der YouTube-API-Schlüssel ist ungültig.');
  if (res.status === 403 && /accessNotConfigured|forbidden|ipRefererBlocked/i.test(reason)) {
    throw new YtError(503, 'not-configured', 'Der YouTube-API-Schlüssel ist nicht für diese Abfrage freigegeben.');
  }
  if (res.status === 404) throw new YtError(404, 'not-found', 'Bei YouTube nicht gefunden.');
  throw new YtError(502, 'upstream', `YouTube antwortet mit HTTP ${res.status}.`);
}

const VIDEO_PARTS = 'snippet,contentDetails,status';

async function videosByIds(fetchFn: FetchFn, key: string, ids: string[]): Promise<YtVideo[]> {
  if (!ids.length) return [];
  const res = await api<{ items?: ApiVideo[] }>(fetchFn, key, 'videos', { part: VIDEO_PARTS, id: ids.join(','), maxResults: 50 });
  // Reihenfolge der Eingabe beibehalten (z.B. Relevanz der Suche)
  const byId = new Map(normalizeVideos(res.items).map((v) => [v.id, v]));
  return ids.map((id) => byId.get(id)).filter((v): v is YtVideo => !!v);
}

async function playlistVideos(fetchFn: FetchFn, key: string, playlistId: string, page?: string): Promise<YtResponse> {
  const res = await api<{ items?: { contentDetails?: { videoId?: string } }[]; nextPageToken?: string }>(fetchFn, key, 'playlistItems', {
    part: 'contentDetails',
    playlistId,
    maxResults: 25,
    pageToken: page,
  });
  const ids = (res.items ?? []).map((i) => i.contentDetails?.videoId).filter((id): id is string => !!id);
  return { items: await videosByIds(fetchFn, key, ids), nextPageToken: res.nextPageToken };
}

/**
 * Führt eine Abfrage aus. Kosten laut YouTube: search ≈ 101 Punkte (Suche + Videodetails),
 * trending 1, playlist 2, channel 3, videos 1.
 */
export async function runQuery(op: YtOp, params: Record<string, string>, key: string, fetchFn: FetchFn): Promise<YtResponse> {
  switch (op) {
    case 'search': {
      const res = await api<{ items?: { id?: { videoId?: string } }[]; nextPageToken?: string }>(fetchFn, key, 'search', {
        part: 'id',
        type: 'video',
        videoCategoryId: '10', // Kategorie "Musik"
        videoEmbeddable: 'true',
        maxResults: 25,
        q: params.q,
        pageToken: params.page,
      });
      const ids = (res.items ?? []).map((i) => i.id?.videoId).filter((id): id is string => !!id);
      return { items: await videosByIds(fetchFn, key, ids), nextPageToken: res.nextPageToken };
    }
    case 'trending': {
      const res = await api<{ items?: ApiVideo[]; nextPageToken?: string }>(fetchFn, key, 'videos', {
        part: VIDEO_PARTS,
        chart: 'mostPopular',
        videoCategoryId: '10',
        regionCode: params.region,
        maxResults: 25,
        pageToken: params.page,
      });
      return { items: normalizeVideos(res.items), nextPageToken: res.nextPageToken };
    }
    case 'videos':
      return { items: await videosByIds(fetchFn, key, params.ids.split(',')) };
    case 'playlist':
      return playlistVideos(fetchFn, key, params.id, params.page);
    case 'channel': {
      const ch = await api<{ items?: { id: string; snippet?: { title?: string; thumbnails?: ApiThumbs }; contentDetails?: { relatedPlaylists?: { uploads?: string } } }[] }>(
        fetchFn,
        key,
        'channels',
        { part: 'snippet,contentDetails', id: params.id },
      );
      const c = ch.items?.[0];
      if (!c) throw new YtError(404, 'not-found', 'Kanal nicht gefunden.');
      const uploads = c.contentDetails?.relatedPlaylists?.uploads;
      const list = uploads ? await playlistVideos(fetchFn, key, uploads, params.page) : { items: [] };
      return { ...list, channel: { id: c.id, title: c.snippet?.title ?? '', thumbnail: bestThumb(c.snippet?.thumbnails) } };
    }
  }
}

/** Minimale Cache-Schnittstelle (in Cloudflare: caches.default). */
export interface CacheLike {
  match(key: string): Promise<Response | undefined>;
  put(key: string, res: Response): Promise<void>;
}

export interface HandlerDeps {
  key: string | undefined;
  fetchFn: FetchFn;
  cache?: CacheLike;
  /** Hintergrundaufgabe (in Cloudflare: context.waitUntil) */
  waitUntil?: (p: Promise<unknown>) => void;
}

const json = (status: number, body: unknown, maxAge = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? `public, max-age=${Math.min(maxAge, 3600)}, s-maxage=${maxAge}` : 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });

/** Beantwortet GET /api/youtube?op=… – mit gemeinsamem Cache. */
export async function handleYouTube(request: Request, deps: HandlerDeps): Promise<Response> {
  const url = new URL(request.url);
  // Grundschutz gegen fremde Webseiten, die unser Kontingent verbrauchen wollen
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'none') return json(403, { error: 'forbidden', message: 'Nur für die App selbst.' });

  let op: YtOp, params: Record<string, string>;
  try {
    ({ op, params } = parseRequest(url));
  } catch (e) {
    const err = e as YtError;
    return json(err.status ?? 400, { error: err.code ?? 'bad-request', message: err.message });
  }

  const ck = cacheKey(url.origin, op, params);
  const hit = await deps.cache?.match(ck);
  if (hit) return hit;

  if (!deps.key) return json(503, { error: 'not-configured', message: 'Der YouTube-API-Schlüssel ist noch nicht eingerichtet.' });

  try {
    const data = await runQuery(op, params, deps.key, deps.fetchFn);
    const res = json(200, data, CACHE_TTL[op]);
    if (deps.cache) {
      const put = deps.cache.put(ck, res.clone());
      if (deps.waitUntil) deps.waitUntil(put);
      else await put;
    }
    return res;
  } catch (e) {
    if (e instanceof YtError) return json(e.status, { error: e.code, message: e.message });
    return json(502, { error: 'upstream', message: 'YouTube ist gerade nicht erreichbar.' });
  }
}
