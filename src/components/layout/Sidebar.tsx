import { NavLink, useNavigate } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import Logo from '@/components/ui/Logo';
import PlaylistCover from '@/components/music/PlaylistCover';
import InstallButton from '@/components/pwa/InstallButton';
import { useLibraryStore } from '@/store/libraryStore';
import { useLocalStore } from '@/store/localStore';
import { navItems } from './navItems';
import ToolsPanel from '@/components/player/ToolsPanel';
import { usePlayerStore } from '@/store/playerStore';
import { useRecorderStore } from '@/store/recorderStore';
import { useState } from 'react';
import { safeLocalStorage } from '@/lib/storage';

const TOOLS_KEY = 'tonfluss.tools.open';

/** Aufklappbare Karte "Klang & Aufnahme" unten im Seitenmenü. Zustand (offen/zu) wird gemerkt. */
function ToolsCard() {
  const [open, setOpen] = useState(() => safeLocalStorage().getItem(TOOLS_KEY) === '1');
  const eqOn = usePlayerStore((s) => s.eqEnabled);
  const recording = useRecorderStore((s) => s.phase === 'recording');
  const toggle = () => {
    setOpen((o) => {
      safeLocalStorage().setItem(TOOLS_KEY, o ? '0' : '1');
      return !o;
    });
  };
  return (
    <div className="glass max-h-[55%] min-h-[3.25rem] shrink overflow-y-auto rounded-2xl">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="tools-panel"
        className="flex w-full items-center gap-3 px-5 py-3.5 text-left text-sm font-semibold text-mist-300 hover:text-mist-100"
      >
        <Icon name="sliders" size={18} />
        <span className="flex-1">Klang & Aufnahme</span>
        {recording && <span className="size-2 animate-pulse rounded-full bg-red-500" aria-label="Aufnahme läuft" />}
        {eqOn && !recording && <span className="rounded bg-ember-500/20 px-1.5 text-[10px] font-bold text-ember-400">EQ</span>}
        <Icon name="chevronDown" size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <ToolsPanel className="px-5 pb-5" />}
    </div>
  );
}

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
    `flex items-center gap-3 rounded-md p-2 transition-colors ${isActive ? 'bg-white/10 shadow-[inset_2px_0_0_var(--color-ember-400)]' : 'hover:bg-white/5'}`;

  return (
    <aside className="hidden w-64 shrink-0 flex-col gap-2 md:flex lg:w-72" aria-label="Hauptnavigation">
      <div className="glass rounded-2xl p-5">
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
                      isActive ? 'bg-gradient-to-r from-ember-500/20 to-transparent text-ember-400 shadow-[inset_2px_0_0_var(--color-ember-400)]' : 'text-mist-500 hover:bg-white/5 hover:text-mist-100'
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
      <div className="glass flex min-h-[11rem] flex-1 flex-col overflow-hidden rounded-2xl p-3">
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
      <ToolsCard />
    </aside>
  );
}
