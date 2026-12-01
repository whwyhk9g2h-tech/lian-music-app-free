import { beforeEach, describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, dropRemovedSources, moveItem, useLibraryStore } from './libraryStore';
import { fakeTrack, fakeTracks } from '@/test/fixtures';
import type { Track } from '@/types/music';

const lib = () => useLibraryStore.getState();
const pl = (id: string) => lib().playlists.find((p) => p.id === id)!;

beforeEach(() => useLibraryStore.setState({ tracks: {}, liked: [], playlists: [], history: [] }));

describe('moveItem', () => {
  it('verschiebt nach vorne und hinten', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
  });
  it('ignoriert ungültige Indizes', () => {
    const a = ['a', 'b'];
    expect(moveItem(a, 0, 5)).toBe(a);
    expect(moveItem(a, 1, 1)).toBe(a);
  });
});

describe('Likes', () => {
  it('liked und entliked einen Titel, neueste zuerst', () => {
    const [a, b] = fakeTracks(2);
    expect(lib().toggleLike(a)).toBe(true);
    lib().toggleLike(b);
    expect(lib().liked.map((l) => l.id)).toEqual([b.id, a.id]);
    expect(lib().isLiked(a.id)).toBe(true);
    expect(lib().toggleLike(a)).toBe(false);
    expect(lib().isLiked(a.id)).toBe(false);
  });
  it('entfernt den Schnappschuss, wenn der Titel nirgends mehr gebraucht wird', () => {
    const a = fakeTrack(1);
    lib().toggleLike(a);
    expect(lib().tracks[a.id]).toBeDefined();
    lib().toggleLike(a);
    expect(lib().tracks[a.id]).toBeUndefined();
  });
});

describe('Playlists', () => {
  it('erstellt mit Standardnamen und mit Titeln (ohne Duplikate)', () => {
    const t = fakeTrack(1);
    const id1 = lib().createPlaylist();
    const id2 = lib().createPlaylist('  Roadtrip ', [t, t]);
    expect(pl(id1).name).toBe('Meine Playlist #1');
    expect(pl(id2).name).toBe('Roadtrip');
    expect(pl(id2).trackIds).toEqual([t.id]);
  });

  it('benennt um, ignoriert leere Namen', () => {
    const id = lib().createPlaylist('Alt');
    lib().renamePlaylist(id, 'Neu');
    expect(pl(id).name).toBe('Neu');
    lib().renamePlaylist(id, '   ');
    expect(pl(id).name).toBe('Neu');
  });

  it('fügt hinzu und überspringt bereits enthaltene Titel', () => {
    const [a, b, c] = fakeTracks(3);
    const id = lib().createPlaylist('P', [a]);
    expect(lib().addToPlaylist(id, [a, b, c])).toBe(2);
    expect(pl(id).trackIds).toEqual([a.id, b.id, c.id]);
    expect(lib().addToPlaylist(id, [a])).toBe(0);
    expect(lib().addToPlaylist('gibt-es-nicht', [a])).toBe(0);
  });

  it('sortiert um (Drag & Drop) und entfernt Titel', () => {
    const [a, b, c] = fakeTracks(3);
    const id = lib().createPlaylist('P', [a, b, c]);
    lib().movePlaylistTrack(id, 2, 0);
    expect(pl(id).trackIds).toEqual([c.id, a.id, b.id]);
    lib().removeFromPlaylist(id, a.id);
    expect(pl(id).trackIds).toEqual([c.id, b.id]);
    expect(lib().tracks[a.id]).toBeUndefined();
  });

  it('löscht Playlists, behält aber anderweitig genutzte Titel', () => {
    const [a, b] = fakeTracks(2);
    lib().toggleLike(a);
    const id = lib().createPlaylist('P', [a, b]);
    lib().deletePlaylist(id);
    expect(lib().playlists).toHaveLength(0);
    expect(lib().tracks[a.id]).toBeDefined();
    expect(lib().tracks[b.id]).toBeUndefined();
  });

  it('resolve liefert Titel in Reihenfolge und überspringt fehlende', () => {
    const [a, b] = fakeTracks(2);
    const id = lib().createPlaylist('P', [a, b]);
    expect(lib().resolve([...pl(id).trackIds, 'local:fehlt']).map((t) => t.title)).toEqual(['Track 1', 'Track 2']);
  });
});

describe('Lokale Dateien in der Bibliothek', () => {
  it('purgeTrack entfernt einen Titel aus Likes, Playlists und Verlauf', () => {
    const [a, b] = fakeTracks(2);
    lib().toggleLike(a);
    lib().recordPlay(a);
    const id = lib().createPlaylist('P', [a, b]);
    lib().purgeTrack(a.id);
    expect(lib().liked).toEqual([]);
    expect(lib().history).toEqual([]);
    expect(pl(id).trackIds).toEqual([b.id]);
    expect(lib().tracks[a.id]).toBeUndefined();
  });
  it('patchTracks aktualisiert nur vorhandene Schnappschüsse', () => {
    const [a, b] = fakeTracks(2);
    lib().toggleLike(a);
    lib().patchTracks([{ ...a, coverUrl: 'blob:neu' }, { ...b, coverUrl: 'blob:x' }]);
    expect(lib().tracks[a.id].coverUrl).toBe('blob:neu');
    expect(lib().tracks[b.id]).toBeUndefined();
  });
});

describe('Verlauf', () => {
  it('neueste zuerst, ohne Duplikate', () => {
    const [a, b] = fakeTracks(2);
    lib().recordPlay(a);
    lib().recordPlay(b);
    lib().recordPlay(a);
    expect(lib().history.map((h) => h.id)).toEqual([a.id, b.id]);
  });
  it(`ist auf ${HISTORY_LIMIT} Einträge begrenzt`, () => {
    for (const t of fakeTracks(HISTORY_LIMIT + 5)) lib().recordPlay(t);
    expect(lib().history).toHaveLength(HISTORY_LIMIT);
    expect(Object.keys(lib().tracks)).toHaveLength(HISTORY_LIMIT);
  });
  it('kann gelöscht werden', () => {
    lib().recordPlay(fakeTrack(1));
    lib().clearHistory();
    expect(lib().history).toEqual([]);
    expect(lib().tracks).toEqual({});
  });
});

describe('Migration auf Version 2 (entfernte Quellen)', () => {
  it('löscht Jamendo-, Audius- und Demo-Einträge, behält Playlists und aktuelle Quellen', () => {
    const t = (id: string) => ({ ...fakeTrack(1), id: id as Track['id'] });
    const out = dropRemovedSources({
      tracks: { 'jamendo:1': t('jamendo:1'), 'local:a': t('local:a'), 'radio:r': t('radio:r') },
      liked: [{ id: 'jamendo:1' as Track['id'], at: 1 }, { id: 'local:a', at: 2 }],
      history: [{ id: 'audius:x' as Track['id'], at: 1 }, { id: 'radio:r', at: 2 }],
      playlists: [{ id: 'p', name: 'Mix', trackIds: ['demo:1' as Track['id'], 'local:a'], createdAt: 1, updatedAt: 1 }],
    });
    expect(out.liked.map((l) => l.id)).toEqual(['local:a']);
    expect(out.history.map((h) => h.id)).toEqual(['radio:r']);
    expect(out.playlists[0].trackIds).toEqual(['local:a']);
    expect(Object.keys(out.tracks).sort()).toEqual(['local:a', 'radio:r']);
  });
});
