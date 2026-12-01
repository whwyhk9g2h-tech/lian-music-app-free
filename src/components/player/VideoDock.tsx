import { useEffect, useRef } from 'react';
import Icon from '@/components/ui/Icon';
import { getVideoHost } from '@/player/youtubeBackend';
import { usePlayerStore, selectCurrent } from '@/store/playerStore';
import { useVideoStore } from '@/store/videoStore';

/**
 * Sichtbares Fenster für den YouTube-Player (Pflicht laut YouTube-Richtlinien: mind. 200 × 200 px, nicht verdeckt).
 * Das Element bleibt dauerhaft im DOM, nur Position/Sichtbarkeit ändern sich – sonst lädt das iframe neu.
 * Schließen pausiert die Wiedergabe (kein Abspielen ohne Bild).
 *
 * Desktop: unten rechts über der Player-Leiste. Mobil: volle Breite über Player-Leiste und Navigation.
 * Im mobilen Vollbild-Player sitzt es oben an der Stelle des Covers.
 */
export default function VideoDock() {
  const ref = useRef<HTMLDivElement>(null);
  const active = useVideoStore((s) => s.active);
  const closed = useVideoStore((s) => s.closed);
  const nowPlaying = usePlayerStore((s) => s.nowPlayingOpen);
  const current = usePlayerStore(selectCurrent);
  const visible = active && !closed && !!current;

  useEffect(() => {
    const host = getVideoHost();
    if (ref.current && host.parentElement !== ref.current) ref.current.appendChild(host);
  }, []);

  const close = () => {
    usePlayerStore.getState().setPlaying(false);
    useVideoStore.getState().setClosed(true);
  };

  const place = nowPlaying
    ? 'inset-x-6 top-[calc(max(1rem,env(safe-area-inset-top))+3.5rem)] mx-auto max-w-sm'
    : 'inset-x-2 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-24 md:right-4 md:w-[356px]';

  return (
    <div
      className={`fixed z-[45] overflow-hidden rounded-xl bg-black shadow-2xl shadow-black/70 ring-1 ring-white/15 transition-opacity duration-200 ${place} ${visible ? '' : 'pointer-events-none invisible'}`}
      aria-hidden={!visible}
    >
      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-ink-900 to-ink-800 px-2.5 py-1.5 text-xs text-mist-300">
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <span className="size-1.5 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
          <span className="truncate">
            YouTube{current?.track.title ? <span className="text-mist-100"> · {current.track.title}</span> : null}
          </span>
        </span>
        <span className="flex shrink-0 items-center">
          {current?.track.sourceUrl && (
            <a
              href={current.track.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded px-1.5 py-0.5 hover:bg-white/10 hover:text-mist-100"
              title="Auf YouTube öffnen"
            >
              YouTube ↗
            </a>
          )}
          <button
            type="button"
            onClick={close}
            aria-label="Video schließen und pausieren"
            title="Schließen (pausiert)"
            className="grid size-6 place-items-center rounded hover:bg-white/10 hover:text-mist-100"
          >
            <Icon name="close" size={14} />
          </button>
        </span>
      </div>
      {/* 200 px hoch, mindestens 200 px breit (Mobil: volle Breite) */}
      <div ref={ref} className="h-[200px] min-w-[200px]" />
    </div>
  );
}
