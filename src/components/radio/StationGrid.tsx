import Cover from '@/components/ui/Cover';
import Equalizer from '@/components/ui/Equalizer';
import Icon from '@/components/ui/Icon';
import LikeButton from '@/components/music/LikeButton';
import { usePlayList } from '@/components/music/TrackList';
import type { Track } from '@/types/music';

interface StationGridProps {
  stations: Track[];
  label: string;
}

/**
 * Raster aus Sender-Kacheln. Antippen spielt den Sender; die Liste wird zur Warteschlange,
 * sodass "Weiter"/"Zurück" zwischen den Sendern umschaltet (Zappen).
 */
export default function StationGrid({ stations, label }: StationGridProps) {
  const { currentId, isPlaying, play } = usePlayList(stations);
  return (
    <ul aria-label={label} className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {stations.map((s, i) => {
        const active = currentId === s.id;
        const playing = active && isPlaying;
        return (
          <li key={s.id} className={`group flex items-center gap-3 rounded-lg p-2 pr-1 transition-colors hover:bg-ink-700/60 ${active ? 'bg-ink-700/50' : 'bg-ink-900/60'}`}>
            <button
              type="button"
              onClick={() => play(i)}
              aria-label={playing ? `„${s.title}“ pausieren` : `Sender „${s.title}“ abspielen`}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <span className="relative size-14 shrink-0 overflow-hidden rounded-md bg-white/90">
                <Cover src={s.coverUrl} className="size-14 !object-contain p-1" rounded="" />
                <span className={`absolute inset-0 grid place-items-center bg-ink-950/60 text-mist-100 transition-opacity ${playing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                  {playing ? <Equalizer /> : <Icon name="play" size={18} />}
                </span>
              </span>
              <span className="min-w-0">
                <span className={`block truncate font-semibold ${active ? 'text-ember-400' : ''}`}>{s.title}</span>
                <span className="block truncate text-xs text-mist-500">{s.artistName}</span>
              </span>
            </button>
            <LikeButton track={s} />
          </li>
        );
      })}
    </ul>
  );
}
