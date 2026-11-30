import { describe, expect, it } from 'vitest';
import { registerProvider } from './registry';
import { resolveId, searchAll } from './search';
import { ProviderError, type MusicProvider } from './types';
import { demoProvider } from './demo';
import { fakeTrack } from '@/test/fixtures';

function fake(id: 'jamendo' | 'local', impl: Partial<MusicProvider>): MusicProvider {
  return { id, displayName: id, isAvailable: () => true, getTrack: async () => null, resolveStreamUrl: async () => '', ...impl };
}

describe('searchAll', () => {
  it('führt Ergebnisse mehrerer Quellen zusammen und meldet Teilfehler', async () => {
    registerProvider(demoProvider);
    registerProvider(fake('jamendo', { search: async () => Promise.reject(new ProviderError('jamendo', 'rate-limit', 'Limit')) }));
    registerProvider(fake('local', { search: async () => ({ tracks: [fakeTrack(9)], artists: [], albums: [] }) }));

    const r = await searchAll('morgen');
    expect(r.tracks.map((t) => t.title)).toEqual(['Morgenlicht', 'Track 9']);
    expect(r.partialErrors).toHaveLength(1);
    expect(r.partialErrors[0].kind).toBe('rate-limit');
  });

  it('wirft, wenn alle Quellen scheitern', async () => {
    const err = new ProviderError('jamendo', 'offline', 'weg');
    registerProvider({ ...demoProvider, search: async () => Promise.reject(err) });
    registerProvider(fake('jamendo', { search: async () => Promise.reject(err) }));
    registerProvider(fake('local', { search: async () => Promise.reject(err) }));
    await expect(searchAll('x')).rejects.toBe(err);
  });
});

describe('resolveId', () => {
  it('löst globale IDs auf und lehnt ungültige ab', () => {
    registerProvider(demoProvider);
    expect(resolveId('demo:abc').nativeId).toBe('abc');
    expect(() => resolveId('kaputt')).toThrow(ProviderError);
    expect(() => resolveId(undefined)).toThrow(ProviderError);
  });

  it('meldet nicht eingerichtete Quellen', () => {
    registerProvider(fake('jamendo', { isAvailable: () => false }));
    try {
      resolveId('jamendo:1');
      expect.unreachable();
    } catch (e) {
      expect((e as ProviderError).kind).toBe('not-configured');
    }
  });
});
