import { describe, expect, it } from 'vitest';
import { registerProvider } from './registry';
import { resolveId, searchAll } from './search';
import { ProviderError, type MusicProvider } from './types';
import { fakeTrack } from '@/test/fixtures';
import type { ProviderId } from '@/types/music';

function fake(id: ProviderId, impl: Partial<MusicProvider>): MusicProvider {
  return { id, displayName: id, isAvailable: () => true, getTrack: async () => null, resolveStreamUrl: async () => '', ...impl };
}

describe('searchAll', () => {
  it('führt Ergebnisse mehrerer Quellen zusammen und meldet Teilfehler', async () => {
    registerProvider(fake('youtube', { search: async () => Promise.reject(new ProviderError('youtube', 'rate-limit', 'Limit')) }));
    registerProvider(fake('radio', { search: async () => ({ tracks: [{ ...fakeTrack(1), title: 'Sender', live: true }], artists: [], albums: [] }) }));
    registerProvider(fake('local', { search: async () => ({ tracks: [fakeTrack(9)], artists: [], albums: [] }) }));

    const r = await searchAll('x');
    expect(r.tracks.map((t) => t.title)).toEqual(['Sender', 'Track 9']);
    expect(r.partialErrors).toHaveLength(1);
    expect(r.partialErrors[0].kind).toBe('rate-limit');
  });

  it('wirft, wenn alle Quellen scheitern', async () => {
    const err = new ProviderError('youtube', 'offline', 'weg');
    for (const id of ['youtube', 'radio', 'local'] as ProviderId[]) registerProvider(fake(id, { search: async () => Promise.reject(err) }));
    await expect(searchAll('x')).rejects.toBe(err);
  });
});

describe('resolveId', () => {
  it('löst globale IDs auf und lehnt ungültige ab', () => {
    registerProvider(fake('local', {}));
    expect(resolveId('local:abc').nativeId).toBe('abc');
    expect(() => resolveId('kaputt')).toThrow(ProviderError);
    expect(() => resolveId(undefined)).toThrow(ProviderError);
  });

  it('meldet nicht eingerichtete Quellen', () => {
    registerProvider(fake('youtube', { isAvailable: () => false }));
    try {
      resolveId('youtube:1');
      expect.unreachable();
    } catch (e) {
      expect((e as ProviderError).kind).toBe('not-configured');
    }
  });
});
