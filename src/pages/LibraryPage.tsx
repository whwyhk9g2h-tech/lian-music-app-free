import { Link, useNavigate } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import PlaylistCover from '@/components/music/PlaylistCover';
import InstallButton from '@/components/pwa/InstallButton';
import TrackList from '@/components/music/TrackList';
import { CardGrid } from '@/components/music/Cards';
import { useLibraryStore } from '@/store/libraryStore';
import { useLocalStore } from '@/store/localStore';
import { useDocumentTitle } from '@/lib/hooks';

export default function LibraryPage() {
  useDocumentTitle('Bibliothek');
  const playlists = useLibraryStore((s) => s.playlists);
  const liked = useLibraryStore((s) => s.liked);
  const history = useLibraryStore((s) => s.history);
  const tracks = useLibraryStore((s) => s.tracks);
  const localCount = useLocalStore((s) => s.items.length);
  const navigate = useNavigate();
  const recent = history.map((h) => tracks[h.id]).filter(Boolean).slice(0, 20);

  const create = () => {
    const id = useLibraryStore.getState().createPlaylist();
    navigate(`/playlist/${id}?rename=1`);
  };

  return (
    <div className="space-y-10">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Bibliothek</h1>
        <button
          type="button"
          onClick={create}
          className="flex items-center gap-2 rounded-full bg-mist-100 px-4 py-2 text-sm font-semibold text-ink-950 transition-transform hover:scale-105"
        >
          <Icon name="plus" size={16} /> Neue Playlist
        </button>
      </div>

      <section aria-labelledby="lib-playlists">
        <h2 id="lib-playlists" className="mb-4 text-2xl font-bold">
          Playlists
        </h2>
        <CardGrid>
          <Link
            to="/library/liked"
            className="group col-span-2 flex flex-col justify-end rounded-lg bg-gradient-to-br from-dusk-500 to-ember-600 p-5 transition-transform duration-200 hover:scale-[1.02]"
          >
            <Icon name="heart" size={32} fill="currentColor" className="mb-auto text-white/90" />
            <h3 className="mt-8 text-2xl font-bold text-white">Lieblingssongs</h3>
            <p className="text-sm text-white/80">{liked.length} Titel</p>
          </Link>
          <Link
            to="/library/local"
            className="group flex flex-col justify-end rounded-lg bg-gradient-to-br from-ember-500/90 to-ink-700 p-4 transition-transform duration-200 hover:scale-[1.02]"
          >
            <Icon name="music" size={28} className="mb-auto text-ink-950" />
            <h3 className="mt-8 font-bold text-white">Lokale Dateien</h3>
            <p className="text-sm text-white/80">{localCount} Titel</p>
          </Link>
          {playlists.map((p) => (
            <Link key={p.id} to={`/playlist/${p.id}`} className="group block rounded-lg bg-ink-900/60 p-3 transition-colors duration-200 hover:bg-ink-700/70">
              <PlaylistCover covers={p.trackIds.map((id) => tracks[id]?.coverUrl)} className="aspect-square w-full shadow-lg shadow-black/40" />
              <h3 className="mt-3 truncate font-semibold">{p.name}</h3>
              <p className="text-sm text-mist-500">{p.trackIds.length} Titel</p>
            </Link>
          ))}
        </CardGrid>
        {playlists.length === 0 && <p className="mt-4 text-sm text-mist-500">Noch keine eigenen Playlists. Erstelle eine oder füge Titel über das „…“-Menü hinzu.</p>}
      </section>

      {/* Auf Mobilgeräten gibt es keine Sidebar – Installieren und Info daher hier anbieten */}
      <div className="space-y-1 md:hidden">
        <InstallButton className="max-w-xs rounded-lg bg-ink-900/60" />
        <Link to="/about" className="inline-block px-3 py-1.5 text-sm text-mist-500 hover:text-mist-100 hover:underline">
          Über Tonfluss, Lizenzen & Datenschutz
        </Link>
      </div>

      <section aria-labelledby="lib-history">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id="lib-history" className="flex items-center gap-2 text-2xl font-bold">
            <Icon name="clock" size={22} className="text-mist-500" /> Zuletzt gehört
          </h2>
          {recent.length > 0 && (
            <button type="button" onClick={() => useLibraryStore.getState().clearHistory()} className="text-sm text-mist-500 hover:text-mist-100 hover:underline">
              Verlauf löschen
            </button>
          )}
        </div>
        {recent.length ? <TrackList tracks={recent} label="Zuletzt gehörte Titel" /> : <p className="text-sm text-mist-500">Hier erscheinen Titel, die du abgespielt hast.</p>}
      </section>
    </div>
  );
}
