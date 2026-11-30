import type { ReactNode } from 'react';
import Cover from '@/components/ui/Cover';
import Icon from '@/components/ui/Icon';
import type { Track } from '@/types/music';
import { usePlayerStore } from '@/store/playerStore';

interface DetailHeaderProps {
  kind: string;
  title: string;
  image?: string;
  round?: boolean;
  meta?: ReactNode;
  /** eigenes Artwork statt `image` (z.B. Playlist-Collage) */
  art?: ReactNode;
  /** ersetzt die Überschrift (z.B. Eingabefeld beim Umbenennen) */
  titleSlot?: ReactNode;
}

export const headerArtClass = 'size-48 shrink-0 shadow-2xl shadow-black/50 md:size-56';

/** Kopfbereich für Album-, Künstler-, Genre- und Playlist-Seiten. */
export default function DetailHeader({ kind, title, image, round, meta, art, titleSlot }: DetailHeaderProps) {
  return (
    <header className="flex flex-col items-center gap-6 text-center md:flex-row md:items-end md:text-left">
      {art ?? <Cover src={image} alt="" className={headerArtClass} rounded={round ? 'rounded-full' : 'rounded-lg'} />}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-mist-300">{kind}</p>
        {titleSlot ?? <h1 className="mt-2 text-3xl font-extrabold tracking-tight [overflow-wrap:anywhere] md:text-5xl lg:text-6xl">{title}</h1>}
        {meta && <div className="mt-3 text-sm text-mist-300">{meta}</div>}
      </div>
    </header>
  );
}

/** Großer Abspiel-Button für eine Liste. Spielt sie ab bzw. pausiert, wenn sie gerade läuft. */
export function PlayAllButton({ tracks, label }: { tracks: Track[]; label: string }) {
  const currentId = usePlayerStore((s) => s.items[s.index]?.track.id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const listPlaying = isPlaying && tracks.some((t) => t.id === currentId);

  return (
    <button
      type="button"
      disabled={tracks.length === 0}
      onClick={() => {
        const s = usePlayerStore.getState();
        if (listPlaying) s.pause();
        else s.playTracks(tracks, 0);
      }}
      aria-label={listPlaying ? `${label} pausieren` : `${label} abspielen`}
      className="grid size-14 place-items-center rounded-full bg-ember-500 text-ink-950 shadow-lg transition-transform hover:scale-105 hover:bg-ember-400 active:scale-95 disabled:opacity-40"
    >
      <Icon name={listPlaying ? 'pause' : 'play'} size={24} />
    </button>
  );
}
