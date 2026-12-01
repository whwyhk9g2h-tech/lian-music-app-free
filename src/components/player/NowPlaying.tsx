import { useEffect, useRef, useState } from 'react';
import ToolsPanel from './ToolsPanel';
import { Link, useLocation } from 'react-router-dom';
import Cover from '@/components/ui/Cover';
import Icon, { type IconName } from '@/components/ui/Icon';
import LikeButton from '@/components/music/LikeButton';
import { LiveBadge, SeekBar, SourceBadge } from '@/components/layout/PlayerBar';
import { selectCurrent, usePlayerStore } from '@/store/playerStore';

/**
 * Vollbild-Player für Mobilgeräte: großes Cover, Fortschritt, alle Steuerelemente.
 * Öffnet per Tipp auf die mobile Player-Leiste; schließt mit ⌄, Esc oder bei Navigation.
 */
export default function NowPlaying() {
  const open = usePlayerStore((s) => s.nowPlayingOpen);
  const current = usePlayerStore(selectCurrent);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const buffering = usePlayerStore((s) => s.buffering);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const s = usePlayerStore.getState();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [showTools, setShowTools] = useState(false);
  const location = useLocation();

  // Bei Navigation (z.B. Künstler-Link) schließen
  useEffect(() => {
    usePlayerStore.getState().toggleNowPlaying(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') usePlayerStore.getState().toggleNowPlaying(false);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [open]);

  // Schließen, wenn die Queue leer wird
  useEffect(() => {
    if (open && !current) usePlayerStore.getState().toggleNowPlaying(false);
  }, [open, current]);

  if (!open || !current) return null;
  const t = current.track;
  const repeatLabel = { off: 'Wiederholen: aus', all: 'Wiederholen: alle', one: 'Wiederholen: aktueller Titel' }[repeat];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Läuft gerade"
      className="fixed inset-0 z-40 flex animate-toast-in flex-col bg-gradient-to-b from-dusk-500/40 via-ink-900 to-ink-950 bg-ink-950 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]"
    >
      <header className="flex items-center justify-between">
        <button
          ref={closeRef}
          type="button"
          onClick={() => s.toggleNowPlaying(false)}
          aria-label="Player schließen"
          className="grid size-10 place-items-center rounded-full text-mist-100 hover:bg-white/10"
        >
          <Icon name="chevronDown" size={26} />
        </button>
        <p className="text-xs font-semibold uppercase tracking-wider text-mist-300">{showTools ? 'Klang & Aufnahme' : 'Läuft gerade'}</p>
        <div className="flex">
          <button
            type="button"
            onClick={() => setShowTools((v) => !v)}
            aria-pressed={showTools}
            aria-label="Klang & Aufnahme"
            title="Equalizer und Aufnahme"
            className={`grid size-10 place-items-center rounded-full hover:bg-white/10 ${showTools ? 'text-ember-400' : 'text-mist-100'}`}
          >
            <Icon name="sliders" size={20} />
          </button>
          <button
            type="button"
            onClick={() => s.toggleQueue(true)}
            aria-label="Warteschlange öffnen"
            className="grid size-10 place-items-center rounded-full text-mist-100 hover:bg-white/10"
          >
            <Icon name="queue" size={22} />
          </button>
        </div>
      </header>

      {showTools ? (
        <div className="mx-auto my-4 min-h-0 w-full max-w-sm flex-1 overflow-y-auto rounded-xl bg-ink-900/80 p-4">
          <ToolsPanel />
        </div>
      ) : t.provider === 'youtube' ? (
        // Platz für das YouTube-Video (VideoDock legt sich hierüber)
        <div className="min-h-[232px] flex-1" aria-hidden />
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center py-6">
          <Cover src={t.coverUrl} alt={t.albumName ? `Cover von ${t.albumName}` : ''} className="aspect-square max-h-full w-full max-w-sm shadow-2xl shadow-black/60" rounded="rounded-xl" />
        </div>
      )}

      <div className="mx-auto w-full max-w-sm space-y-5">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-bold">
              {t.albumId ? (
                <Link to={`/album/${t.albumId}`} className="hover:underline">
                  {t.title}
                </Link>
              ) : (
                t.title
              )}
            </h2>
            <p className="truncate text-mist-300">
              {t.artistId ? (
                <Link to={`/artist/${t.artistId}`} className="hover:underline">
                  {t.artistName}
                </Link>
              ) : (
                t.artistName
              )}
            </p>
          </div>
          <LikeButton track={t} size={24} />
        </div>

        {t.live ? (
          <div className="flex justify-center">
            <LiveBadge />
          </div>
        ) : (
          <SeekBar disabled={false} />
        )}

        <div className="flex items-center justify-between">
          <BigButton icon="shuffle" label="Zufallswiedergabe" pressed={shuffle} onClick={s.toggleShuffle} />
          <BigButton icon="prev" label="Vorheriger Titel" onClick={s.prev} size={28} />
          <button
            type="button"
            onClick={s.togglePlay}
            aria-label={isPlaying ? 'Pause' : 'Abspielen'}
            className="relative grid size-16 place-items-center rounded-full bg-mist-100 text-ink-950 transition-transform active:scale-95"
          >
            <Icon name={isPlaying ? 'pause' : 'play'} size={28} />
            {buffering && isPlaying && <span className="absolute -inset-1 animate-spin rounded-full border-2 border-transparent border-t-ember-500" aria-hidden="true" />}
          </button>
          <BigButton icon="next" label="Nächster Titel" onClick={s.next} size={28} />
          <BigButton icon="repeat" label={repeatLabel} pressed={repeat !== 'off'} onClick={s.cycleRepeat} badge={repeat === 'one' ? '1' : undefined} />
        </div>

        {(t.license || t.sourceUrl) && (
          <p className="flex items-center justify-center gap-2 text-xs text-mist-500">
            {t.license ? 'Lizenz:' : 'Quelle:'} <SourceBadge track={t} className="inline" />
          </p>
        )}
      </div>
    </div>
  );
}

function BigButton({ icon, label, onClick, pressed, size = 22, badge }: { icon: IconName; label: string; onClick: () => void; pressed?: boolean; size?: number; badge?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className={`relative grid size-12 place-items-center rounded-full ${pressed ? 'text-ember-500' : 'text-mist-100'} active:scale-95`}
    >
      <Icon name={icon} size={size} />
      {badge && <span className="absolute right-2 top-1.5 text-[10px] font-bold">{badge}</span>}
      {pressed && <span className="absolute bottom-1 size-1 rounded-full bg-ember-500" aria-hidden="true" />}
    </button>
  );
}
