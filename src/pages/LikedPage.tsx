import DetailHeader, { PlayAllButton, headerArtClass } from '@/components/music/DetailHeader';
import PlaylistCover from '@/components/music/PlaylistCover';
import TrackList from '@/components/music/TrackList';
import { useLibraryStore } from '@/store/libraryStore';
import { useDocumentTitle } from '@/lib/hooks';
import { formatTime } from '@/lib/format';

export default function LikedPage() {
  useDocumentTitle('Lieblingssongs');
  const liked = useLibraryStore((s) => s.liked);
  const catalog = useLibraryStore((s) => s.tracks);
  // Radiosender haben ihren eigenen Bereich ("Deine Lieblingssender" auf der Radio-Seite)
  const tracks = liked.map((l) => catalog[l.id]).filter((t) => t && !t.live);
  const total = tracks.reduce((s, t) => s + t.duration, 0);

  return (
    <div className="space-y-8">
      <DetailHeader
        kind="Playlist"
        title="Lieblingssongs"
        art={<PlaylistCover liked covers={[]} className={`${headerArtClass} [&_svg]:size-20`} />}
        meta={`${tracks.length} Titel${tracks.length ? `, ${formatTime(total)}` : ''}`}
      />
      <PlayAllButton tracks={tracks} label="Lieblingssongs" />
      {tracks.length ? (
        <TrackList tracks={tracks} label="Lieblingssongs" />
      ) : (
        <p className="text-mist-500">Tippe bei einem Titel auf das Herz, um ihn hier zu sammeln.</p>
      )}
    </div>
  );
}
