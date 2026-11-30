import { selectCurrent, usePlayerStore } from '@/store/playerStore';
import type { Track } from '@/types/music';
import TrackRow from './TrackRow';
import type { ExtraMenuItem } from './TrackMenu';

interface TrackListProps {
  tracks: Track[];
  /** Beschriftung für Screenreader, z.B. "Demo-Tracks" */
  label: string;
  showAlbum?: boolean;
  showCover?: boolean;
  /** zusätzliche Menüeinträge pro Titel */
  menuExtra?: (track: Track, index: number) => ExtraMenuItem[];
}

/** Hilfsfunktion: Liste ab Index abspielen bzw. aktuellen Titel pausieren. */
export function usePlayList(tracks: Track[]) {
  const current = usePlayerStore(selectCurrent);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const play = (i: number) => {
    const { playTracks, togglePlay } = usePlayerStore.getState();
    if (current?.track.id === tracks[i].id) togglePlay();
    else playTracks(tracks, i);
  };
  return { currentId: current?.track.id, isPlaying, play };
}

/** Trackliste. Klick auf eine Zeile spielt die ganze Liste ab diesem Titel; Klick auf den aktuellen Titel pausiert. */
export default function TrackList({ tracks, label, showAlbum = true, showCover = true, menuExtra }: TrackListProps) {
  const { currentId, isPlaying, play } = usePlayList(tracks);
  return (
    <ol aria-label={label} className="space-y-0.5">
      {tracks.map((t, i) => (
        <TrackRow
          key={`${t.id}-${i}`}
          track={t}
          index={i}
          active={currentId === t.id}
          playing={currentId === t.id && isPlaying}
          onPlay={() => play(i)}
          showAlbum={showAlbum}
          showCover={showCover}
          menuExtra={menuExtra?.(t, i)}
        />
      ))}
    </ol>
  );
}
