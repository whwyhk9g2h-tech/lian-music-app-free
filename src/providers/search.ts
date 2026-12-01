import type { GlobalId } from '@/types/music';
import { availableProviders, getProvider, parseGlobalId } from './registry';
import { ProviderError, type MusicProvider, type SearchResults } from './types';

export interface AggregatedSearch extends SearchResults {
  /** Fehler einzelner Quellen, wenn andere Quellen trotzdem Ergebnisse liefern */
  partialErrors: ProviderError[];
}

/** Durchsucht alle verfügbaren Quellen parallel. Wirft nur, wenn alle Quellen scheitern. */
export async function searchAll(query: string, signal?: AbortSignal): Promise<AggregatedSearch> {
  const sources = availableProviders().filter((p) => p.search);
  const settled = await Promise.allSettled(sources.map((p) => p.search!(query, { signal })));
  const out: AggregatedSearch = { tracks: [], artists: [], albums: [], partialErrors: [] };
  const errors: unknown[] = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') {
      out.tracks.push(...r.value.tracks);
      out.artists.push(...r.value.artists);
      out.albums.push(...r.value.albums);
    } else {
      errors.push(r.reason);
    }
  }
  const abort = errors.find((e) => e instanceof DOMException && e.name === 'AbortError');
  if (abort) throw abort;
  if (errors.length && errors.length === settled.length) throw errors[0];
  out.partialErrors = errors.filter((e): e is ProviderError => e instanceof ProviderError);
  return out;
}

/** Löst eine globale ID (aus der URL) in Provider + native ID auf. */
export function resolveId(id: string | undefined): { provider: MusicProvider; nativeId: string } {
  if (!id || !id.includes(':')) throw new ProviderError('local', 'not-found', 'Ungültige Adresse.');
  const { provider, nativeId } = parseGlobalId(id as GlobalId);
  const p = getProvider(provider);
  if (!p) throw new ProviderError(provider, 'not-found', 'Unbekannte Quelle.');
  if (!p.isAvailable()) throw new ProviderError(provider, 'not-configured', `${p.displayName} ist nicht eingerichtet.`);
  return { provider: p, nativeId };
}
