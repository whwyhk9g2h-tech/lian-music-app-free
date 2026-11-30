import type { GlobalId, ProviderId } from '@/types/music';
import type { MusicProvider } from './types';

/** Zentrale Liste aller Quellen. Konkrete Provider registrieren sich in den Etappen 2, 3 und 5. */
const providers = new Map<ProviderId, MusicProvider>();

export function registerProvider(provider: MusicProvider): void {
  providers.set(provider.id, provider);
}

export function getProvider(id: ProviderId): MusicProvider | undefined {
  return providers.get(id);
}

export function availableProviders(): MusicProvider[] {
  return [...providers.values()].filter((p) => p.isAvailable());
}

export function toGlobalId(provider: ProviderId, nativeId: string | number): GlobalId {
  return `${provider}:${nativeId}`;
}

export function parseGlobalId(id: GlobalId): { provider: ProviderId; nativeId: string } {
  const idx = id.indexOf(':');
  return { provider: id.slice(0, idx) as ProviderId, nativeId: id.slice(idx + 1) };
}
