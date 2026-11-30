import { describe, expect, it } from 'vitest';
import {
  currentItem,
  cycleRepeat,
  emptyQueue,
  enqueue,
  jumpTo,
  loadQueue,
  move,
  next,
  prev,
  removeAt,
  setShuffle,
  upcoming,
  type QueueState,
} from './queue';
import { fakeTracks, seededRng } from '@/test/fixtures';

const titles = (s: QueueState) => s.items.map((i) => i.track.title);
const cur = (s: QueueState) => currentItem(s)?.track.title ?? null;

describe('loadQueue', () => {
  it('lädt Titel und startet beim gewünschten Index', () => {
    const s = loadQueue(emptyQueue(), fakeTracks(3), 1);
    expect(titles(s)).toEqual(['Track 1', 'Track 2', 'Track 3']);
    expect(cur(s)).toBe('Track 2');
  });
  it('begrenzt ungültige Startindizes', () => {
    expect(cur(loadQueue(emptyQueue(), fakeTracks(3), 99))).toBe('Track 3');
    expect(cur(loadQueue(emptyQueue(), fakeTracks(3), -5))).toBe('Track 1');
  });
  it('leere Liste ergibt leere Queue', () => {
    const s = loadQueue(emptyQueue(), [], 0);
    expect(s.index).toBe(-1);
    expect(currentItem(s)).toBeNull();
  });
  it('bei aktivem Shuffle steht der gewählte Titel vorne, alle Titel bleiben enthalten', () => {
    const s = loadQueue({ ...emptyQueue(), shuffle: true }, fakeTracks(6), 3, seededRng(7));
    expect(s.index).toBe(0);
    expect(cur(s)).toBe('Track 4');
    expect([...titles(s)].sort()).toEqual(titles(loadQueue(emptyQueue(), fakeTracks(6))).sort());
  });
  it('vergibt eindeutige uids, auch für doppelte Tracks', () => {
    const t = fakeTracks(1)[0];
    const s = loadQueue(emptyQueue(), [t, t, t]);
    expect(new Set(s.items.map((i) => i.uid)).size).toBe(3);
  });
});

describe('next', () => {
  const base = loadQueue(emptyQueue(), fakeTracks(3), 0);

  it('geht zum nächsten Titel', () => {
    expect(cur(next(base).state)).toBe('Track 2');
  });
  it('endet am Schluss ohne Repeat', () => {
    const r = next(jumpTo(base, 2));
    expect(r.ended).toBe(true);
  });
  it('springt bei Repeat "alle" an den Anfang', () => {
    const r = next({ ...jumpTo(base, 2), repeat: 'all' });
    expect(r.ended).toBe(false);
    expect(cur(r.state)).toBe('Track 1');
  });
  it('wiederholt bei Repeat "einer" nur automatisch denselben Titel', () => {
    const s: QueueState = { ...base, repeat: 'one' };
    expect(cur(next(s, true).state)).toBe('Track 1');
    expect(cur(next(s, false).state)).toBe('Track 2');
  });
  it('leere Queue endet sofort', () => {
    expect(next(emptyQueue()).ended).toBe(true);
  });
});

describe('prev', () => {
  const base = loadQueue(emptyQueue(), fakeTracks(3), 1);

  it('springt nach mehr als 3 s an den Titelanfang', () => {
    const r = prev(base, 10);
    expect(r.restart).toBe(true);
    expect(cur(r.state)).toBe('Track 2');
  });
  it('geht in den ersten 3 s zum vorherigen Titel', () => {
    const r = prev(base, 1);
    expect(r.restart).toBe(false);
    expect(cur(r.state)).toBe('Track 1');
  });
  it('startet am Anfang ohne Repeat den Titel neu', () => {
    expect(prev(jumpTo(base, 0), 0).restart).toBe(true);
  });
  it('springt am Anfang mit Repeat zum letzten Titel', () => {
    const r = prev({ ...jumpTo(base, 0), repeat: 'all' }, 0);
    expect(cur(r.state)).toBe('Track 3');
  });
});

describe('Shuffle', () => {
  it('behält den aktuellen Titel und stellt beim Ausschalten die Reihenfolge wieder her', () => {
    const s0 = loadQueue(emptyQueue(), fakeTracks(8), 4);
    const on = setShuffle(s0, true, seededRng(3));
    expect(on.shuffle).toBe(true);
    expect(cur(on)).toBe('Track 5');
    expect(on.index).toBe(0);
    expect(on.items).toHaveLength(8);

    const off = setShuffle(jumpTo(on, 3), false);
    expect(titles(off)).toEqual(titles(s0));
    expect(cur(off)).toBe(cur(jumpTo(on, 3)));
  });
  it('ist idempotent', () => {
    const s0 = loadQueue(emptyQueue(), fakeTracks(3));
    expect(setShuffle(s0, false)).toBe(s0);
  });
});

describe('Repeat-Zyklus', () => {
  it('aus → alle → einer → aus', () => {
    expect(cycleRepeat('off')).toBe('all');
    expect(cycleRepeat('all')).toBe('one');
    expect(cycleRepeat('one')).toBe('off');
  });
});

describe('enqueue', () => {
  const extra = fakeTracks(5).slice(3); // Track 4, Track 5

  it('fügt "als Nächstes" direkt nach dem aktuellen Titel ein', () => {
    const s = enqueue(loadQueue(emptyQueue(), fakeTracks(3), 0), extra, 'next');
    expect(titles(s)).toEqual(['Track 1', 'Track 4', 'Track 5', 'Track 2', 'Track 3']);
    expect(cur(s)).toBe('Track 1');
  });
  it('hängt ans Ende an', () => {
    const s = enqueue(loadQueue(emptyQueue(), fakeTracks(2), 0), extra, 'end');
    expect(titles(s)).toEqual(['Track 1', 'Track 2', 'Track 4', 'Track 5']);
  });
  it('macht bei leerer Queue den ersten neuen Titel aktuell', () => {
    const s = enqueue(emptyQueue(), extra, 'next');
    expect(cur(s)).toBe('Track 4');
  });
  it('übernimmt neue Titel bei Shuffle auch in die Original-Reihenfolge', () => {
    const shuffledQ = setShuffle(loadQueue(emptyQueue(), fakeTracks(3), 0), true, seededRng(2));
    const s = enqueue(shuffledQ, extra, 'next');
    expect(upcoming(s).slice(0, 2).map((i) => i.track.title)).toEqual(['Track 4', 'Track 5']);
    const off = setShuffle(s, false);
    expect(titles(off)).toEqual(['Track 1', 'Track 4', 'Track 5', 'Track 2', 'Track 3']);
  });
});

describe('removeAt', () => {
  const base = loadQueue(emptyQueue(), fakeTracks(4), 2); // aktuell: Track 3

  it('entfernt einen späteren Titel ohne den aktuellen zu ändern', () => {
    const s = removeAt(base, 3);
    expect(titles(s)).toEqual(['Track 1', 'Track 2', 'Track 3']);
    expect(cur(s)).toBe('Track 3');
  });
  it('passt den Index an, wenn ein früherer Titel entfernt wird', () => {
    const s = removeAt(base, 0);
    expect(cur(s)).toBe('Track 3');
    expect(s.index).toBe(1);
  });
  it('lässt beim Entfernen des aktuellen Titels den nächsten nachrücken', () => {
    expect(cur(removeAt(base, 2))).toBe('Track 4');
  });
  it('fällt beim Entfernen des letzten aktuellen Titels auf den vorherigen zurück', () => {
    const s = removeAt(jumpTo(base, 3), 3);
    expect(cur(s)).toBe('Track 3');
  });
  it('ergibt nach dem Entfernen aller Titel eine leere Queue', () => {
    const one = loadQueue(emptyQueue(), fakeTracks(1));
    expect(removeAt(one, 0).index).toBe(-1);
  });
  it('ignoriert ungültige Indizes', () => {
    expect(removeAt(base, 10)).toBe(base);
  });
});

describe('move', () => {
  it('sortiert um und behält den aktuellen Titel', () => {
    const base = loadQueue(emptyQueue(), fakeTracks(4), 1); // Track 2
    const s = move(base, 3, 0);
    expect(titles(s)).toEqual(['Track 4', 'Track 1', 'Track 2', 'Track 3']);
    expect(cur(s)).toBe('Track 2');
    expect(s.index).toBe(2);
  });
  it('verschiebt den aktuellen Titel selbst', () => {
    const base = loadQueue(emptyQueue(), fakeTracks(3), 0);
    const s = move(base, 0, 2);
    expect(cur(s)).toBe('Track 1');
    expect(s.index).toBe(2);
  });
  it('ignoriert ungültige Positionen', () => {
    const base = loadQueue(emptyQueue(), fakeTracks(3), 0);
    expect(move(base, 0, 5)).toBe(base);
  });
});
