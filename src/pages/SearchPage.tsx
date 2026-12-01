import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import ErrorState, { describeError } from '@/components/ui/ErrorState';
import { RowSkeletons, CardSkeletons } from '@/components/ui/Skeletons';
import TrackList from '@/components/music/TrackList';
import StationGrid from '@/components/radio/StationGrid';
import { AlbumCard, ArtistCard, CardGrid, GenreTile, genrePath } from '@/components/music/Cards';
import { availableProviders } from '@/providers';
import { searchAll } from '@/providers/search';
import { useAsync, useDocumentTitle } from '@/lib/hooks';

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get('q') ?? '');
  // Gesucht wird erst mit Enter: Jede YouTube-Suche kostet 100 von 10.000 Tagespunkten (ca. 100 Suchen/Tag für alle).
  const [query, setQuery] = useState(params.get('q') ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  useDocumentTitle(query ? `Suche: ${query}` : 'Suche');

  // Suchbegriff in der URL halten (teilbar) …
  useEffect(() => {
    setParams(
      (prev): Record<string, string> | URLSearchParams => {
        if ((prev.get('q') ?? '') === query) return prev;
        return query ? { q: query } : {};
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // … und Änderungen von außen (Zurück-Taste, Links) ins Eingabefeld übernehmen.
  const urlQuery = params.get('q') ?? '';
  useEffect(() => {
    if (urlQuery !== query) {
      setInput(urlQuery);
      setQuery(urlQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery]);

  useEffect(() => inputRef.current?.focus(), []);

  const genreSources = availableProviders().filter((p) => p.getGenres);
  const genres = genreSources.flatMap((p) => p.getGenres!().map((g) => ({ ...g, provider: p.id, providerName: p.displayName })));
  const ql = query.toLowerCase();
  const matchingGenres = query ? genres.filter((g) => g.label.toLowerCase().includes(ql) || g.id.toLowerCase().includes(ql)) : [];

  const result = useAsync((signal) => (query ? searchAll(query, signal) : Promise.resolve(null)), [query], true);
  const typing = input.trim() !== query;
  const busy = result.loading;
  const data = result.data;
  // Radiosender (Live) bekommen einen eigenen Abschnitt
  const songs = data?.tracks.filter((t) => !t.live) ?? [];
  const stations = data?.tracks.filter((t) => t.live) ?? [];
  const nothing = data && !data.tracks.length && !data.artists.length && !data.albums.length && !matchingGenres.length;

  return (
    <div className="space-y-8">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(input.trim());
          inputRef.current?.blur(); // Tastatur auf dem Handy schließen
        }}
        className="sticky top-0 z-20 -mx-4 bg-ink-800/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:max-w-xl md:bg-transparent md:p-0 md:backdrop-blur-none"
      >
        <div className="relative">
        <label htmlFor="search-input" className="sr-only">
          Nach Titeln, Künstlern, Alben oder Genres suchen
        </label>
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mist-500" />
        <input
          ref={inputRef}
          id="search-input"
          type="search"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (!e.target.value.trim()) setQuery('');
          }}
          enterKeyHint="search"
          placeholder="Song, Künstler oder Genre"
          autoComplete="off"
          className="w-full rounded-full border border-transparent bg-ink-700 py-3 pl-12 pr-12 text-base placeholder:text-mist-500 transition-colors hover:bg-ink-600 focus:border-mist-300 focus:outline-none"
        />
        {typing && input.trim() !== '' && !busy && (
          <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-ember-500 px-3 py-1.5 text-sm font-semibold text-ink-950 hover:bg-ember-400">
            Suchen
          </button>
        )}
        {busy && query !== '' && (
          <span className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin rounded-full border-2 border-mist-500 border-t-ember-500" role="status" aria-label="Suche läuft" />
        )}
        </div>
      </form>

      {!query && (
        <>
          {genreSources.map((p) => (
            <section key={p.id} aria-labelledby={`browse-${p.id}`}>
              <h2 id={`browse-${p.id}`} className="mb-3 text-xl font-bold md:mb-4 md:text-2xl">
                {genreSources.length > 1 ? `Genres auf ${p.displayName}` : 'Genres'}
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
                {p.getGenres!().map((g) => (
                  <GenreTile key={g.id} genre={g} provider={p.id} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      {query && result.error != null && <ErrorState error={result.error} onRetry={result.reload} />}

      {query && !data && busy && !result.error && (
        <div className="space-y-8">
          <RowSkeletons count={5} />
          <CardSkeletons />
        </div>
      )}

      {query && data && (
        <div className={`space-y-10 transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
          {data.partialErrors.map((e, i) => (
            <p key={i} className="rounded-md bg-ink-900 px-4 py-2 text-sm text-mist-300">
              {describeError(e).text}
            </p>
          ))}
          {nothing && (
            <div className="py-10 text-center">
              <p className="text-xl font-bold">Keine Ergebnisse für „{query}“</p>
              <p className="mt-2 text-mist-500">Prüfe die Schreibweise oder versuche einen anderen Suchbegriff.</p>
            </div>
          )}
          {matchingGenres.length > 0 && (
            <section aria-labelledby="res-genres">
              <h2 id="res-genres" className="mb-3 text-xl font-bold">
                Genres
              </h2>
              <ul className="flex flex-wrap gap-2">
                {matchingGenres.map((g) => (
                  <li key={`${g.provider}:${g.id}`}>
                    <Link
                      to={genrePath(g.provider, g.id)}
                      className="inline-block rounded-full px-4 py-1.5 text-sm font-semibold text-white transition-transform hover:scale-105"
                      style={{ background: `linear-gradient(135deg, ${g.colors[0]}, ${g.colors[1]})` }}
                    >
                      {g.label}
                      {genreSources.length > 1 && <span className="ml-1.5 text-xs font-normal opacity-80">{g.providerName}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {songs.length > 0 && (
            <section aria-labelledby="res-tracks">
              <h2 id="res-tracks" className="mb-3 text-xl font-bold">
                Songs
              </h2>
              <TrackList tracks={songs.slice(0, 25)} label="Gefundene Songs" />
            </section>
          )}
          {stations.length > 0 && (
            <section aria-labelledby="res-stations">
              <div className="mb-3 flex items-baseline justify-between gap-4">
                <h2 id="res-stations" className="text-xl font-bold">
                  Radiosender
                </h2>
                <Link to={`/radio?q=${encodeURIComponent(query)}`} className="text-sm text-mist-500 hover:text-mist-100 hover:underline">
                  Alle im Radio anzeigen
                </Link>
              </div>
              <StationGrid stations={stations.slice(0, 6)} label="Gefundene Radiosender" />
            </section>
          )}
          {data.artists.length > 0 && (
            <section aria-labelledby="res-artists">
              <h2 id="res-artists" className="mb-3 text-xl font-bold">
                Künstler
              </h2>
              <CardGrid>
                {data.artists.slice(0, 10).map((a) => (
                  <ArtistCard key={a.id} artist={a} />
                ))}
              </CardGrid>
            </section>
          )}
          {data.albums.length > 0 && (
            <section aria-labelledby="res-albums">
              <h2 id="res-albums" className="mb-3 text-xl font-bold">
                Alben & Playlists
              </h2>
              <CardGrid>
                {data.albums.slice(0, 10).map((a) => (
                  <AlbumCard key={a.id} album={a} />
                ))}
              </CardGrid>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
