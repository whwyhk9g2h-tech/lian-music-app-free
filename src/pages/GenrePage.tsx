import { useParams } from 'react-router-dom';
import TrackList from '@/components/music/TrackList';
import { PlayAllButton } from '@/components/music/DetailHeader';
import Attribution from '@/components/music/Attribution';
import ErrorState from '@/components/ui/ErrorState';
import { RowSkeletons } from '@/components/ui/Skeletons';
import { getProvider } from '@/providers';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { ProviderError } from '@/providers/types';
import type { ProviderId } from '@/types/music';

/** "/genre/audius:Hip-Hop%2FRap" → { provider: 'audius', tag: 'Hip-Hop/Rap' }. Alte Adressen ohne Quelle = Jamendo. */
export function parseGenreParam(param: string): { providerId: ProviderId; tag: string } {
  const decoded = decodeURIComponent(param);
  const i = decoded.indexOf(':');
  if (i > 0) return { providerId: decoded.slice(0, i) as ProviderId, tag: decoded.slice(i + 1) };
  return { providerId: 'jamendo', tag: decoded };
}

export default function GenrePage() {
  const { tag: param = '' } = useParams();
  const { providerId, tag } = parseGenreParam(param);
  const provider = getProvider(providerId);
  const genre = provider?.getGenres?.().find((g) => g.id === tag);
  const label = genre?.label ?? tag;
  useDocumentTitle(label);

  const res = useAsync(
    (signal) => {
      if (!provider?.searchByTag) return Promise.reject(new ProviderError(providerId, 'not-found', 'Unbekannte Quelle für dieses Genre.'));
      if (!provider.isAvailable()) return Promise.reject(new ProviderError(providerId, 'not-configured', `${provider.displayName} ist nicht eingerichtet.`));
      return provider.searchByTag(tag, { limit: 50, signal });
    },
    [providerId, tag],
  );
  const colors = genre?.colors ?? ['#8b7cf6', '#2a2338'];

  return (
    <div className="space-y-6">
      <header className="-mx-4 -mt-6 px-4 pb-8 pt-16 md:-mx-8 md:px-8 md:pt-24" style={{ background: `linear-gradient(180deg, ${colors[0]}cc, transparent)` }}>
        <p className="text-xs font-semibold uppercase tracking-wider text-white/80">Genre{provider ? ` · ${provider.displayName}` : ''}</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-tight md:text-6xl">{label}</h1>
      </header>
      {res.error != null ? (
        <ErrorState error={res.error} onRetry={res.reload} />
      ) : res.loading ? (
        <RowSkeletons count={8} />
      ) : res.data && res.data.length > 0 ? (
        <>
          <PlayAllButton tracks={res.data} label={`Genre ${label}`} />
          <TrackList tracks={res.data} label={`Beliebte Titel im Genre ${label}`} />
          <Attribution tracks={res.data} sourceName={provider?.displayName} />
        </>
      ) : (
        <p className="text-mist-500">Für dieses Genre wurden keine Titel gefunden.</p>
      )}
    </div>
  );
}
