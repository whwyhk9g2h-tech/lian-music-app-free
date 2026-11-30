import { describe, expect, it } from 'vitest';
import { formatTime } from './format';
import { parseGlobalId, toGlobalId } from '@/providers/registry';

describe('formatTime', () => {
  it('formatiert Minuten und Sekunden', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(65)).toBe('1:05');
    expect(formatTime(599.9)).toBe('9:59');
  });
  it('formatiert Stunden', () => {
    expect(formatTime(3725)).toBe('1:02:05');
  });
  it('fängt ungültige Werte ab', () => {
    expect(formatTime(NaN)).toBe('0:00');
    expect(formatTime(-3)).toBe('0:00');
    expect(formatTime(Infinity)).toBe('0:00');
  });
});

describe('GlobalId', () => {
  it('baut und zerlegt IDs, auch mit Doppelpunkt in der nativen ID', () => {
    const id = toGlobalId('local', 'abc:1');
    expect(id).toBe('local:abc:1');
    expect(parseGlobalId(id)).toEqual({ provider: 'local', nativeId: 'abc:1' });
  });
});
