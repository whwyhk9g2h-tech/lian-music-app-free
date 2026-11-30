import { NavLink, useNavigate } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import Logo from '@/components/ui/Logo';
import PlaylistCover from '@/components/music/PlaylistCover';
import InstallButton from '@/components/pwa/InstallButton';
import { useLibraryStore } from '@/store/libraryStore';
import { useLocalStore } from '@/store/localStore';
import { navItems } from './navItems';

export default function Sidebar() {
  const playlists = useLibraryStore((s) => s.playlists);
  const likedCount = useLibraryStore((s) => s.liked.filter((l) => !l.id.startsWith('radio:')).length);
  const tracks = useLibraryStore((s) => s.tracks);
  const localCount = useLocalStore((s) => s.items.length);
  const navigate = useNavigate();

  const create = () => {
    const id = useLibraryStore.getState().createPlaylist();
    navigate(`/playlist/${id}?rename=1`);
  };

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-md p-2 transition-colors ${isActive ? 'bg-ink-700' : 'hover:bg-ink-800'}`;

  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-2 md:flex lg:w-72" aria-label="Hauptnavigation">
      <div className="rounded-xl bg-ink-900 p-5">
        <Logo />
        <nav className="mt-6">
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-4 rounded-md px-3 py-2.5 font-semibold transition-colors ${
                      isActive ? 'bg-ink-700 text-mist-100' : 'text-mist-500 hover:text-mist-100'
                    }`
                  }
                >
                  <Icon name={item.icon} size={22} />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="flex min-h-0 flex-1 flex-col rounded-xl bg-ink-900 p-3">
        <div className="flex items-center justify-between px-2 pb-2 pt-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-mist-500">Playlists</h2>
          <button
            type="button"
            onClick={create}
            className="rounded-full p-1.5 text-mist-500 transition-colors hover:bg-ink-700 hover:text-mist-100"
            aria-label="Neue Playlist erstellen"
            title="Neue Playlist erstellen"
          >
            <Icon name="plus" size={18} />
          </button>
        </div>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="Deine Playlists">
          <li>
            <NavLink to="/library/liked" className={itemClass}>
              <PlaylistCover liked covers={[]} className="size-11 shrink-0 [&_svg]:size-5" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">Lieblingssongs</span>
                <span className="block text-xs text-mist-500">{likedCount} Titel</span>
              </span>
            </NavLink>
          </li>
          <li>
            <NavLink to="/library/local" className={itemClass}>
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-ember-500 to-ink-700 text-ink-950" aria-hidden="true">
                <Icon name="music" size={20} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">Lokale Dateien</span>
                <span className="block text-xs text-mist-500">{localCount} Titel</span>
              </span>
            </NavLink>
          </li>
          {playlists.map((p) => (
            <li key={p.id}>
              <NavLink to={`/playlist/${p.id}`} className={itemClass}>
                <PlaylistCover covers={p.trackIds.map((id) => tracks[id]?.coverUrl)} className="size-11 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-mist-500">Playlist · {p.trackIds.length} Titel</span>
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t border-ink-700 pt-2">
          <InstallButton />
          <NavLink to="/about" className="block px-3 py-1.5 text-xs text-mist-500 hover:text-mist-100 hover:underline">
            Über & Lizenzen
          </NavLink>
        </div>
      </div>
    </aside>
  );
}
