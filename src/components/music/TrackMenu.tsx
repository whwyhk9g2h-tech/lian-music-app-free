import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { toast } from '@/store/toastStore';
import type { Track } from '@/types/music';

export interface ExtraMenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

interface TrackMenuProps {
  track: Track;
  /** Playlist, in der der Titel gerade angezeigt wird (wird in "Zur Playlist" ausgeblendet) */
  currentPlaylistId?: string;
  extra?: ExtraMenuItem[];
}

/**
 * "…"-Menü pro Titel: Warteschlange, Playlists, Künstler/Album.
 * Tastatur: Pfeiltasten, Pos1/Ende, Esc schließt und gibt den Fokus zurück.
 */
export default function TrackMenu({ track, currentPlaylistId, extra = [] }: TrackMenuProps) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const navigate = useNavigate();
  const playlists = useLibraryStore((s) => s.playlists);

  const close = (focusTrigger = true) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node) && !triggerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const toggle = (e: MouseEvent) => {
    e.stopPropagation();
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setUp(window.innerHeight - rect.bottom < 340);
    }
    setOpen((o) => !o);
  };

  const onMenuKey = (e: KeyboardEvent) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const focus = (n: number) => items[(n + items.length) % items.length]?.focus();
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        focus(i + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        focus(i - 1);
        break;
      case 'Home':
        e.preventDefault();
        focus(0);
        break;
      case 'End':
        e.preventDefault();
        focus(items.length - 1);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close();
        break;
      case 'Tab':
        close(false);
        break;
    }
    // Globale Player-Kürzel nicht auslösen
    e.stopPropagation();
  };

  const run = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
    close();
  };

  const addTo = (playlistId: string, name: string) => {
    const n = useLibraryStore.getState().addToPlaylist(playlistId, [track]);
    toast(n ? `Zu „${name}“ hinzugefügt` : `„${track.title}“ ist bereits in „${name}“`);
  };

  const others = playlists.filter((p) => p.id !== currentPlaylistId);
  const item = 'flex w-full items-center gap-3 rounded px-3 py-2 text-left text-sm hover:bg-ink-600 focus:bg-ink-600 focus:outline-none';

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Weitere Optionen für „${track.title}“`}
        className={`grid size-8 place-items-center rounded-full text-mist-300 transition-opacity hover:bg-ink-600 hover:text-mist-100 focus-visible:opacity-100 group-hover:opacity-100 ${
          open ? 'opacity-100' : 'md:opacity-0'
        }`}
      >
        <Icon name="more" size={20} strokeWidth={3} />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`Optionen für „${track.title}“`}
          onKeyDown={onMenuKey}
          className={`absolute right-0 z-30 max-h-80 w-64 overflow-y-auto rounded-lg border border-ink-600 bg-ink-700 p-1 shadow-2xl shadow-black/60 ${
            up ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          <button role="menuitem" type="button" className={item} onClick={run(() => usePlayerStore.getState().addToQueue([track], 'next'))}>
            Als Nächstes spielen
          </button>
          <button role="menuitem" type="button" className={item} onClick={run(() => usePlayerStore.getState().addToQueue([track], 'end'))}>
            Zur Warteschlange hinzufügen
          </button>
          <div role="separator" className="my-1 border-t border-ink-600" />
          <p className="px-3 pb-1 pt-1.5 text-xs font-semibold uppercase tracking-wider text-mist-500" aria-hidden="true">
            Zur Playlist hinzufügen
          </p>
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={run(() => {
              const id = useLibraryStore.getState().createPlaylist(undefined, [track]);
              toast('Neue Playlist erstellt');
              navigate(`/playlist/${id}?rename=1`);
            })}
          >
            <Icon name="plus" size={16} /> Neue Playlist
          </button>
          {others.map((p) => (
            <button key={p.id} role="menuitem" type="button" className={item} onClick={run(() => addTo(p.id, p.name))}>
              <span className="truncate">{p.name}</span>
            </button>
          ))}
          {(track.artistId || track.albumId || extra.length > 0) && <div role="separator" className="my-1 border-t border-ink-600" />}
          {track.artistId && (
            <button role="menuitem" type="button" className={item} onClick={run(() => navigate(`/artist/${track.artistId}`))}>
              Zum Künstler
            </button>
          )}
          {track.albumId && (
            <button role="menuitem" type="button" className={item} onClick={run(() => navigate(`/album/${track.albumId}`))}>
              Zum Album
            </button>
          )}
          {extra.map((x) => (
            <button key={x.label} role="menuitem" type="button" className={`${item} ${x.danger ? 'text-red-300' : ''}`} onClick={run(x.onSelect)}>
              {x.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
