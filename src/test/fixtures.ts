import type { Track } from '@/types/music';

export function fakeTrack(n: number): Track {
  return {
    id: `local:t${n}`,
    provider: 'local',
    title: `Track ${n}`,
    artistName: 'Testband',
    duration: 100 + n,
    streamUrl: `/t${n}.wav`,
  };
}

export const fakeTracks = (count: number) => Array.from({ length: count }, (_, i) => fakeTrack(i + 1));

/** Deterministischer Zufallsgenerator für Shuffle-Tests. */
export function seededRng(seed = 1) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}
