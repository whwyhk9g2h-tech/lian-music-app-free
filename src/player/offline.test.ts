import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canSaveOffline, describeSaveResult, isAvailableOffline, saveTracksOffline } from './offline';
import { closeDbForTests, deleteOffline, getOffline, listOfflineIds, putOffline } from '@/providers/local/repository';
import { fakeTrack } from '@/test/fixtures';
import type { Track } from '@/types/music';

const audius = (n: number, download = true): Track => ({
  ...fakeTrack(n),
  id: `audius:t${n}`,
  provider: 'audius',
  downloadUrl: download ? `https://api.audius.co/v1/tracks/t${n}/download?app_name=Tonfluss` : undefined,
});

describe('Offline-Regeln', () => {
  it('erlaubt nur Titel mit Download-Freigabe, nie Live-Radio', () => {
    expect(canSaveOffline(audius(1))).toBe(true);
    expect(canSaveOffline(audius(2, false))).toBe(false);
    expect(canSaveOffline({ ...audius(3), live: true })).toBe(false);
    expect(canSaveOffline({ ...audius(4), downloadUrl: 'http://unsicher.example/x.mp3' })).toBe(false);
  });

  it('eigene Dateien und Demo-Tracks gelten immer als offline verfügbar', () => {
    const ids = new Set<string>();
    expect(isAvailableOffline({ ...fakeTrack(1), provider: 'local', id: 'local:x' }, ids)).toBe(true);
    expect(isAvailableOffline(fakeTrack(1), ids)).toBe(true); // demo
    expect(isAvailableOffline(audius(1), ids)).toBe(false);
    expect(isAvailableOffline(audius(1), new Set(['audius:t1']))).toBe(true);
  });
});

describe('saveTracksOffline', () => {
  const okFetch = () => vi.fn().mockImplementation(async () => new Response(new Blob(['mp3-daten']), { status: 200 }));

  it('speichert erlaubte Titel, überspringt verbotene und schon gespeicherte', async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    const fetchFn = okFetch();
    const r = await saveTracksOffline([audius(1), audius(2, false), audius(3), fakeTrack(9), audius(1)], {
      fetchFn,
      put,
      offlineIds: new Set(['audius:t3']),
    });
    expect(r).toEqual({ saved: 1, alreadyOffline: 2, notAllowed: 1, failed: 0, quotaExceeded: false });
    expect(put).toHaveBeenCalledTimes(1);
    expect(put.mock.calls[0][0]).toBe('audius:t1');
    expect(fetchFn).toHaveBeenCalledWith('https://api.audius.co/v1/tracks/t1/download?app_name=Tonfluss');
  });

  it('zählt Fehler und bricht bei vollem Speicher ab', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(new Response('', { status: 404 })).mockImplementation(async () => new Response(new Blob(['x'])));
    const put = vi.fn().mockRejectedValue(new DOMException('voll', 'QuotaExceededError'));
    const r = await saveTracksOffline([audius(1), audius(2), audius(3)], { fetchFn, put, offlineIds: new Set() });
    expect(r.failed).toBe(1);
    expect(r.quotaExceeded).toBe(true);
    expect(put).toHaveBeenCalledTimes(1);
    expect(describeSaveResult(r)).toContain('Speicher');
  });

  it('beschreibt das Ergebnis auf Deutsch', () => {
    expect(describeSaveResult({ saved: 2, alreadyOffline: 1, notAllowed: 3, failed: 0, quotaExceeded: false })).toBe(
      '2 Titel offline gespeichert, 1 schon offline, 3 ohne Download-Erlaubnis übersprungen',
    );
  });
});

describe('Offline-Ablage in IndexedDB', () => {
  afterEach(async () => {
    await closeDbForTests();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('tonfluss');
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    });
  });

  it('speichert, listet und löscht Offline-Kopien', async () => {
    await putOffline('audius:t1', new Blob(['abc']));
    await putOffline('jamendo:5', new Blob(['defg']));
    expect((await listOfflineIds()).sort()).toEqual(['audius:t1', 'jamendo:5']);
    expect((await getOffline('jamendo:5'))?.size).toBe(4);
    await deleteOffline('audius:t1');
    expect(await listOfflineIds()).toEqual(['jamendo:5']);
  });
});
