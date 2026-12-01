import TrackCard from '@/components/music/TrackCard';
import Shelf from '@/components/music/Shelf';
import { CardRow, GenreTile } from '@/components/music/Cards';
import ErrorState from '@/components/ui/ErrorState';
import Cover from '@/components/ui/Cover';
import Icon from '@/components/ui/Icon';
import { Link } from 'react-router-dom';
import StationGrid from '@/components/radio/StationGrid';
import { guessCountry, radioProvider } from '@/providers/radio';
import { availableProviders } from '@/providers';
import { ProviderError, type MusicProvider, type ShelfDef } from '@/providers/types';
import { useAsync, useDocumentTitle } from '@/lib/hooks';
import { useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Guten Morgen';
  if (h < 18) return 'Guten Tag';
  return 'Guten Abend';
}

/** Kompakte Kacheln der zuletzt gehörten Titel (aus dem lokalen Verlauf). */
function RecentlyPlayed() {
  const history = useLibraryStore((s) => s.history);
  const catalog = useLibraryStore((s) => s.tracks);
  const tracks = history.map((h) => catalog[h.id]).filter(Boolean).slice(0, 6);
  if (!tracks.length) return null;
  return (
    <section aria-labelledby="recent-heading">
      <h2 id="recent-heading" className="sr-only">
        Zuletzt gehört
      </h2>
      <ul className="relative grid grid-cols-2 gap-2 lg:grid-cols-3">
        {tracks.map((t, i) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => usePlayerStore.getState().playTracks(tracks, i)}
              className="group flex w-full items-center gap-3 overflow-hidden rounded-lg bg-white/[0.06] pr-3 text-left shadow-sm backdrop-blur transition-colors hover:bg-white/[0.12]"
              aria-label={`„${t.title}“ von ${t.artistName} abspielen`}
            >
              <Cover src={t.coverUrl} className="size-12 shrink-0 md:size-14" rounded="" />
              <span className="line-clamp-2 min-w-0 flex-1 text-xs font-semibold leading-tight md:text-sm">{t.title}</span>
              <span className="hidden size-9 shrink-0 place-items-center rounded-full bg-ember-500 text-ink-950 opacity-0 md:grid shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <Icon name="play" size={16} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TrackShelf({ shelf, wide }: { shelf: ShelfDef; wide: boolean }) {
  const res = useAsync((signal) => shelf.load({ limit: 12, signal }), [shelf.id]);
  return (
    <Shelf id={`${shelf.id}-heading`} title={shelf.title} loading={res.loading} error={res.error} onRetry={res.reload} empty={res.data?.length === 0} row wide={wide}>
      <CardRow wide={wide}>
        {res.data?.slice(0, 12).map((t, i) => (
          <TrackCard key={t.id} tracks={res.data!} index={i} />
        ))}
      </CardRow>
    </Shelf>
  );
}

/**
 * Alle Regale einer Quelle. Ist die Quelle grundsätzlich nicht nutzbar (z.B. YouTube-Schlüssel fehlt),
 * erscheint statt mehrerer gleicher Fehlermeldungen nur ein Hinweis.
 */
function ProviderShelves({ provider }: { provider: MusicProvider }) {
  const shelves = provider.getShelves?.() ?? [];
  const probe = useAsync((signal) => shelves[0].load({ limit: 10, signal }), [provider.id]);
  if (probe.error instanceof ProviderError && probe.error.kind === 'not-configured') {
    return (
      <section aria-label={provider.displayName}>
        <ErrorState error={probe.error} compact />
      </section>
    );
  }
  return (
    <>
      {shelves.map((s) => (
        <TrackShelf key={s.id} shelf={s} wide={provider.playback === 'youtube'} />
      ))}
    </>
  );
}

export default function HomePage() {
  useDocumentTitle(undefined);
  const sources = availableProviders().filter((p) => p.getShelves);
  const genreSources = availableProviders().filter((p) => p.getGenres);

  return (
    <div className="space-y-10">
      <header className="relative">
        {/* weicher Farbschimmer hinter der Begrüssung */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-0 h-56 w-full max-w-3xl bg-[radial-gradient(45%_60%_at_15%_40%,rgba(255,138,76,0.22),transparent),radial-gradient(40%_60%_at_60%_30%,rgba(139,124,246,0.28),transparent)] blur-2xl"
        />
        <h1 className="relative text-3xl font-extrabold tracking-tight md:text-5xl">{greeting()}</h1>
        <p className="relative mt-1.5 text-mist-300">Was möchtest du heute hören?</p>
      </header>
      <RecentlyPlayed />

      {sources.map((p) => (
        <ProviderShelves key={p.id} provider={p} />
      ))}

      {genreSources.map((p) => (
        <Shelf key={p.id} id={`genres-${p.id}`} title={genreSources.length > 1 ? `Genres auf ${p.displayName}` : 'Genres'}>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {p.getGenres!().map((g) => (
              <GenreTile key={g.id} genre={g} provider={p.id} />
            ))}
          </div>
        </Shelf>
      ))}

      <RadioTeaser />
    </div>
  );
}

/** Ein paar beliebte Sender aus dem eigenen Land – mit Link zur Radio-Seite. */
function RadioTeaser() {
  const country = guessCountry();
  const res = useAsync((signal) => radioProvider.searchStations({ countrycode: country, limit: 6, signal }), [country]);
  if (res.error != null || (!res.loading && !res.data?.length)) return null;
  return (
    <Shelf
      id="radio-teaser"
      title="Radio live"
      loading={res.loading}
      aside={
        <Link to="/radio" className="text-sm text-mist-500 hover:text-mist-100 hover:underline">
          Alle Sender
        </Link>
      }
    >
      {res.data && <StationGrid stations={res.data} label="Beliebte Radiosender" />}
    </Shelf>
  );
}
