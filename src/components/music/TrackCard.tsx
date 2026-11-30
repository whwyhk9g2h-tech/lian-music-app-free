import Icon from '@/components/ui/Icon';
import Cover from '@/components/ui/Cover';
import { selectCurrent, usePlayerStore } from '@/store/playerStore';
import type { Track } from '@/types/music';

interface TrackCardProps {
  tracks: Track[];
  index: number;
}

/** Große Kachel mit Cover und Hover-Play-Button. Spielt `tracks` ab `index`. */
export default function TrackCard({ tracks, index }: TrackCardProps) {
  const t = tracks[index];
  const current = usePlayerStore(selectCurrent);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const active = current?.track.id === t.id;
  const playingThis = active && isPlaying;

  const onPlay = () => {
    const { playTracks, togglePlay } = usePlayerStore.getState();
    if (active) togglePlay();
    else playTracks(tracks, index);
  };

  return (
    <article className="group relative rounded-lg bg-ink-900/60 p-3 transition-colors duration-200 hover:bg-ink-700/70">
      <div className="relative">
        <Cover src={t.coverUrl} className="aspect-square w-full shadow-lg shadow-black/40" />
        <button
          type="button"
          onClick={onPlay}
          aria-label={playingThis ? `„${t.title}“ pausieren` : `„${t.title}“ von ${t.artistName} abspielen`}
          className={`absolute bottom-2 right-2 grid size-12 place-items-center rounded-full bg-ember-500 text-ink-950 shadow-xl transition-all duration-200 hover:scale-105 hover:bg-ember-400 focus-visible:translate-y-0 focus-visible:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 ${
            playingThis ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <Icon name={playingThis ? 'pause' : 'play'} />
        </button>
      </div>
      <h3 className={`mt-3 truncate font-semibold ${active ? 'text-ember-400' : ''}`}>{t.title}</h3>
      <p className="truncate text-sm text-mist-500">{t.artistName}</p>
    </article>
  );
}
