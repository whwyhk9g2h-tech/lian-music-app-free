import { useEffect, useRef } from 'react';
import Icon from '@/components/ui/Icon';
import Cover from '@/components/ui/Cover';
import Equalizer from '@/components/ui/Equalizer';
import { formatTime } from '@/lib/format';
import { usePlayerStore } from '@/store/playerStore';
import type { QueueItem } from '@/player/queue';

/** Warteschlange: Desktop als Seitenleiste rechts, mobil als Vollbild-Overlay. Esc schließt. */
export default function QueuePanel() {
  const open = usePlayerStore((s) => s.queueOpen);
  const items = usePlayerStore((s) => s.items);
  const index = usePlayerStore((s) => s.index);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const { toggleQueue, jumpTo, removeFromQueue } = usePlayerStore.getState();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && toggleQueue(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, toggleQueue]);

  if (!open) return null;

  const current = items[index];
  const next = items.slice(index + 1);

  return (
    <aside
      aria-label="Warteschlange"
      className="fixed inset-0 z-40 flex flex-col bg-ink-900 md:static md:z-auto md:w-80 md:shrink-0 md:rounded-xl"
    >
      <header className="flex items-center justify-between px-5 pb-2 pt-5">
        <h2 className="text-lg font-bold">Warteschlange</h2>
        <button
          ref={closeRef}
          type="button"
          onClick={() => toggleQueue(false)}
          aria-label="Warteschlange schließen"
          className="grid size-8 place-items-center rounded-full text-mist-300 hover:bg-ink-700 hover:text-mist-100"
        >
          <Icon name="close" size={18} />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {!current ? (
          <p className="px-2 py-6 text-sm text-mist-500">Die Warteschlange ist leer. Spiele einen Titel ab, um zu starten.</p>
        ) : (
          <>
            <h3 className="px-2 pb-2 pt-3 text-sm font-semibold text-mist-500">Läuft gerade</h3>
            <QueueRow item={current} active playing={isPlaying} onPlay={() => jumpTo(index)} />
            <h3 className="px-2 pb-2 pt-5 text-sm font-semibold text-mist-500">Als Nächstes</h3>
            {next.length === 0 ? (
              <p className="px-2 text-sm text-mist-500">Keine weiteren Titel.</p>
            ) : (
              <ol>
                {next.map((item, k) => {
                  const i = index + 1 + k;
                  return (
                    <li key={item.uid}>
                      <QueueRow item={item} onPlay={() => jumpTo(i)} onRemove={() => removeFromQueue(i)} />
                    </li>
                  );
                })}
              </ol>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

interface RowProps {
  item: QueueItem;
  active?: boolean;
  playing?: boolean;
  onPlay: () => void;
  onRemove?: () => void;
}

function QueueRow({ item, active, playing, onPlay, onRemove }: RowProps) {
  const { track } = item;
  return (
    <div className="group flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-ink-800">
      <button type="button" onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`„${track.title}“ von ${track.artistName} abspielen`}>
        <Cover src={track.coverUrl} className="size-10 shrink-0" rounded="rounded" />
        <span className="min-w-0 flex-1">
          <span className={`flex items-center gap-2 truncate text-sm font-medium ${active ? 'text-ember-400' : ''}`}>
            {active && <Equalizer playing={playing} />}
            <span className="truncate">{track.title}</span>
          </span>
          <span className="block truncate text-xs text-mist-500">{track.artistName}</span>
        </span>
        <span className="text-xs tabular-nums text-mist-500">{formatTime(track.duration)}</span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`„${track.title}“ aus der Warteschlange entfernen`}
          className="grid size-7 place-items-center rounded-full text-mist-500 opacity-0 hover:text-mist-100 focus-visible:opacity-100 group-hover:opacity-100 max-md:opacity-100"
        >
          <Icon name="close" size={16} />
        </button>
      )}
    </div>
  );
}
