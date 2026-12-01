import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import DetailHeader, { PlayAllButton, headerArtClass } from '@/components/music/DetailHeader';
import PlaylistCover from '@/components/music/PlaylistCover';
import OfflineBar from '@/components/music/OfflineBar';
import SortableTrackList from '@/components/music/SortableTrackList';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Icon from '@/components/ui/Icon';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { toast } from '@/store/toastStore';
import { useDocumentTitle } from '@/lib/hooks';
import { formatTime } from '@/lib/format';

/** `key` sorgt dafür, dass beim Wechsel zwischen Playlists der lokale Zustand (Umbenennen, Dialog) zurückgesetzt wird. */
export default function PlaylistPage() {
  const { id = '' } = useParams();
  return <PlaylistView key={id} id={id} />;
}

function PlaylistView({ id }: { id: string }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const playlist = useLibraryStore((s) => s.playlists.find((p) => p.id === id));
  const catalog = useLibraryStore((s) => s.tracks);
  const [renaming, setRenaming] = useState(params.get('rename') === '1');
  const [confirmDelete, setConfirmDelete] = useState(false);
  useDocumentTitle(playlist?.name);

  // ?rename=1 nur einmal auswerten
  useEffect(() => {
    if (params.get('rename') === '1') {
      setRenaming(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  if (!playlist) {
    return (
      <section className="py-16 text-center">
        <h1 className="text-2xl font-bold">Playlist nicht gefunden</h1>
        <p className="mt-2 text-mist-500">Vielleicht wurde sie gelöscht.</p>
        <Link to="/library" className="mt-6 inline-block rounded-full bg-mist-100 px-6 py-2.5 font-semibold text-ink-950">
          Zur Bibliothek
        </Link>
      </section>
    );
  }

  const tracks = playlist.trackIds.map((tid) => catalog[tid]).filter(Boolean);
  const total = tracks.reduce((s, t) => s + t.duration, 0);
  const lib = useLibraryStore.getState;

  return (
    <div className="space-y-8">
      <DetailHeader
        kind="Playlist"
        title={playlist.name}
        art={<PlaylistCover covers={tracks.map((t) => t.coverUrl)} className={headerArtClass} />}
        titleSlot={
          renaming ? (
            <RenameField
              initial={playlist.name}
              onDone={(name) => {
                if (name !== null) lib().renamePlaylist(playlist.id, name);
                setRenaming(false);
              }}
            />
          ) : undefined
        }
        meta={`${tracks.length} Titel${tracks.length ? `, ${formatTime(total)}` : ''}`}
      />

      <div className="flex items-center gap-2">
        <PlayAllButton tracks={tracks} label={`Playlist ${playlist.name}`} />
        <button
          type="button"
          onClick={() => {
            if (!tracks.length) return;
            const s = usePlayerStore.getState();
            if (!s.shuffle) s.toggleShuffle();
            s.playTracks(tracks, Math.floor(Math.random() * tracks.length));
          }}
          disabled={!tracks.length}
          aria-label="Zufällig abspielen"
          title="Zufällig abspielen"
          className="ml-2 grid size-10 place-items-center rounded-full text-mist-300 hover:text-mist-100 disabled:opacity-40"
        >
          <Icon name="shuffle" size={22} />
        </button>
        <button
          type="button"
          onClick={() => setRenaming(true)}
          aria-label="Playlist umbenennen"
          title="Umbenennen"
          className="grid size-10 place-items-center rounded-full text-mist-300 hover:text-mist-100"
        >
          <Icon name="edit" size={20} />
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          aria-label="Playlist löschen"
          title="Löschen"
          className="grid size-10 place-items-center rounded-full text-mist-300 hover:text-red-300"
        >
          <Icon name="trash" size={20} />
        </button>
      </div>

      <OfflineBar tracks={tracks} />

      {tracks.length ? (
        <>
          <p className="text-xs text-mist-500">Tipp: Am Griff links ziehen oder per Tastatur mit Leertaste und Pfeiltasten umsortieren.</p>
          <SortableTrackList
            tracks={tracks}
            label={`Titel der Playlist ${playlist.name}`}
            playlistId={playlist.id}
            onMove={(from, to) => lib().movePlaylistTrack(playlist.id, from, to)}
            menuExtra={(t) => [
              {
                label: 'Aus dieser Playlist entfernen',
                danger: true,
                onSelect: () => {
                  lib().removeFromPlaylist(playlist.id, t.id);
                  toast(`„${t.title}“ entfernt`);
                },
              },
            ]}
          />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-ink-600 p-8 text-center">
          <p className="font-semibold">Diese Playlist ist noch leer.</p>
          <p className="mt-1 text-sm text-mist-500">Füge Titel über das „…“-Menü neben einem Song hinzu.</p>
          <Link to="/search" className="mt-4 inline-block rounded-full border border-mist-500 px-5 py-1.5 text-sm font-semibold hover:border-mist-100">
            Musik suchen
          </Link>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Playlist löschen?"
        message={`„${playlist.name}“ wird dauerhaft gelöscht. Die Titel selbst bleiben erhalten.`}
        confirmLabel="Löschen"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          lib().deletePlaylist(playlist.id);
          toast('Playlist gelöscht');
          navigate('/library');
        }}
      />
    </div>
  );
}

/** Inline-Umbenennen: Enter/Blur speichert, Esc bricht ab. */
function RenameField({ initial, onDone }: { initial: string; onDone: (name: string | null) => void }) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (name: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(name);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        finish(value);
      }}
      className="mt-2"
    >
      <label htmlFor="playlist-name" className="sr-only">
        Name der Playlist
      </label>
      <input
        id="playlist-name"
        ref={ref}
        value={value}
        maxLength={100}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => finish(value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            finish(null);
          }
        }}
        className="w-full rounded-md border border-ink-600 bg-ink-800 px-3 py-1 text-3xl font-extrabold tracking-tight focus:border-mist-300 focus:outline-none md:text-5xl"
      />
    </form>
  );
}
