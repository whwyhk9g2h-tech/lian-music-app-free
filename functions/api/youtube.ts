/**
 * Cloudflare Pages Function: GET /api/youtube?op=search&q=…
 * Den API-Schlüssel bei Cloudflare unter Settings → Variables and Secrets als YOUTUBE_API_KEY (Typ "Secret") eintragen.
 * Die eigentliche Logik steht in server/youtube.ts.
 */
import { handleYouTube, type CacheLike } from '../../server/youtube';

interface Env {
  YOUTUBE_API_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
  waitUntil: (p: Promise<unknown>) => void;
}

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  // caches.default ist der gemeinsame Edge-Cache von Cloudflare
  const cache = (globalThis.caches as unknown as { default?: CacheLike }).default;
  return handleYouTube(context.request, {
    key: context.env.YOUTUBE_API_KEY,
    fetchFn: (input) => fetch(input),
    cache,
    waitUntil: (p) => context.waitUntil(p),
  });
};
