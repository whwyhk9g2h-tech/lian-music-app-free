import { useParams } from 'react-router-dom';
import DetailHeader, { PlayAllButton } from '@/components/music/DetailHeader';
import TrackList from '@/components/music/TrackList';
import Attribution from '@/components/music/Attribution';
import { AlbumCard, CardGrid } from '@/components/music/Cards';
import ErrorState from '@/components/ui/ErrorState';
import { HeaderSkeleton, RowSkeletons } from '@/components/ui/Skeletons';
import { resolveId } from '@/providers/search';
import { ProviderError } from '@/providers/types';
import { useAsync, useDocumentTitle } from '@/lib/hooks';

export default function ArtistPage() {
  const { id } = useParams();
  const res = useAsync(async (signal) => {
    const { provider, nativeId } = resolveId(id);
    if (!provider.getArtist) throw new ProviderError(provider.id, 'not-found', 'Diese Quelle hat keine Künstlerseiten.');
    const [artist, tracks, albums] = await Promise.all([
      provider.getArtist(nativeId),
      provider.getArtistTracks?.(nativeId, { limit: 10, signal }) ?? [],
      provider.getArtistAlbums?.(nativeId, { limit: 20, signal }) ?? [],
    ]);
    if (!artist) throw new ProviderError(provider.id, 'not-found', 'Diesen Künstler gibt es nicht (mehr).');
    return { artist, tracks, albums };
  }, [id]);
  useDocumentTitle(res.data?.artist.name);

  if (res.error != null) return <ErrorState error={res.error} onRetry={res.reload} />;
  if (!res.data)
    return (
      <div className="space-y-8">
        <HeaderSkeleton round />
        <RowSkeletons count={6} />
      </div>
    );

  const { artist, tracks, albums } = res.data;

  return (
    <div className="space-y-10">
      <DetailHeader
        kind="Künstler"
        title={artist.name}
        image={artist.imageUrl}
        round
        meta={
          artist.website && (
            <a href={artist.website} target="_blank" rel="noopener noreferrer" className="underline hover:text-mist-100">
              Website
            </a>
          )
        }
      />
      <div className="flex items-center gap-4">
        <PlayAllButton tracks={tracks} label={`Beliebte Titel von ${artist.name}`} />
      </div>
      <section aria-labelledby="artist-top">
        <h2 id="artist-top" className="mb-3 text-2xl font-bold">
          Beliebt
        </h2>
        {tracks.length ? <TrackList tracks={tracks} label={`Beliebte Titel von ${artist.name}`} /> : <p className="text-mist-500">Keine Titel verfügbar.</p>}
      </section>
      {albums.length > 0 && (
        <section aria-labelledby="artist-albums">
          <h2 id="artist-albums" className="mb-4 text-2xl font-bold">
            Alben
          </h2>
          <CardGrid>
            {albums.map((a) => (
              <AlbumCard key={a.id} album={a} />
            ))}
          </CardGrid>
        </section>
      )}
      <Attribution tracks={tracks} sourceUrl={artist.sourceUrl} />
    </div>
  );
}
