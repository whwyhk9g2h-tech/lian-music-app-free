import { Link, useParams } from 'react-router-dom';
import DetailHeader, { PlayAllButton } from '@/components/music/DetailHeader';
import TrackList from '@/components/music/TrackList';
import Attribution from '@/components/music/Attribution';
import ErrorState from '@/components/ui/ErrorState';
import { HeaderSkeleton, RowSkeletons } from '@/components/ui/Skeletons';
import { resolveId } from '@/providers/search';
import { ProviderError } from '@/providers/types';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { formatTime } from '@/lib/format';

export default function AlbumPage() {
  const { id } = useParams();
  const res = useAsync(async () => {
    const { provider, nativeId } = resolveId(id);
    if (!provider.getAlbum || !provider.getAlbumTracks) throw new ProviderError(provider.id, 'not-found', 'Diese Quelle hat keine Alben.');
    const [album, tracks] = await Promise.all([provider.getAlbum(nativeId), provider.getAlbumTracks(nativeId)]);
    if (!album) throw new ProviderError(provider.id, 'not-found', 'Dieses Album gibt es nicht (mehr).');
    return { album, tracks };
  }, [id]);
  useDocumentTitle(res.data?.album.name);

  if (res.error != null) return <ErrorState error={res.error} onRetry={res.reload} />;
  if (!res.data)
    return (
      <div className="space-y-8">
        <HeaderSkeleton />
        <RowSkeletons count={8} />
      </div>
    );

  const { album, tracks } = res.data;
  const total = tracks.reduce((s, t) => s + t.duration, 0);

  return (
    <div className="space-y-8">
      <DetailHeader
        kind={album.kind === 'playlist' ? 'Playlist' : 'Album'}
        title={album.name}
        image={album.coverUrl}
        meta={
          <>
            {album.artistId ? (
              <Link to={`/artist/${album.artistId}`} className="font-semibold text-mist-100 hover:underline">
                {album.artistName}
              </Link>
            ) : (
              <span className="font-semibold text-mist-100">{album.artistName}</span>
            )}
            {album.releaseDate && ` · ${album.releaseDate.slice(0, 4)}`}
            {` · ${tracks.length} Titel, ${formatTime(total)}`}
          </>
        }
      />
      <PlayAllButton tracks={tracks} label={`${album.kind === 'playlist' ? 'Playlist' : 'Album'} ${album.name}`} />
      {tracks.length ? <TrackList tracks={tracks} label={`Titel des Albums ${album.name}`} showAlbum={false} showCover={false} /> : <p className="text-mist-500">Keine Titel verfügbar.</p>}
      <Attribution tracks={tracks} sourceUrl={album.sourceUrl} />
    </div>
  );
}
