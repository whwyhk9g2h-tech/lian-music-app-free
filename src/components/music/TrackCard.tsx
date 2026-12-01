import Icon from '@/components/ui/Icon';
import Cover from '@/components/ui/Cover';
import { selectCurrent, usePlayerStore } from '@/store/playerStore';
import type { Track } from '@/types/music';

interface TrackCardProps {
  tracks: Track[];
  index: number;
}

/**
 * Kachel mit Cover und Play-Button. Die ganze Kachel ist antippbar (wichtig am Handy, wo es kein Hover gibt).
 * YouTube-Titel bekommen ein Video-Format (16:9), alles andere ein quadratisches Cover.
 */
export default function TrackCard({ tracks, index }: TrackCardProps) {
  const t = tracks[index];
  const current = usePlayerStore(selectCurrent);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const active = current?.track.id === t.id;
  const playingThis = active && isPlaying;
  const video = t.provider === 'youtube';

  const onPlay = () => {
    const { playTracks, togglePlay } = usePlayerStore.getState();
    if (active) togglePlay();
    else playTracks(tracks, index);
  };

  return (
    <article
      className={`group relative rounded-xl p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/[0.06] ${active ? 'bg-white/[0.06]' : ''}`}
    >
      <div className="relative overflow-hidden rounded-lg shadow-lg shadow-black/40">
        <Cover
          src={t.coverUrl}
          className={`${video ? 'aspect-video' : 'aspect-square'} w-full transition-transform duration-500 group-hover:scale-105`}
          rounded="rounded-lg"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-2 right-2 grid size-11 place-items-center rounded-full bg-ember-500 text-ink-950 shadow-xl shadow-black/40 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 ${
            playingThis ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <Icon name={playingThis ? 'pause' : 'play'} size={20} />
        </span>
        {video && t.duration > 0 && (
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
            {Math.floor(t.duration / 60)}:{String(Math.floor(t.duration % 60)).padStart(2, '0')}
          </span>
        )}
      </div>
      <h3 className={`mt-2.5 line-clamp-2 text-sm font-semibold leading-snug ${active ? 'text-ember-400' : ''}`}>
        <button
          type="button"
          onClick={onPlay}
          aria-label={playingThis ? `„${t.title}“ pausieren` : `„${t.title}“ von ${t.artistName} abspielen`}
          className="text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-ember-400"
        >
          {t.title}
        </button>
      </h3>
      <p className="mt-0.5 truncate text-xs text-mist-500">{t.artistName}</p>
    </article>
  );
}
