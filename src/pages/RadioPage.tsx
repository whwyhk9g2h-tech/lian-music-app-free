import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import ErrorState from '@/components/ui/ErrorState';
import { RowSkeletons } from '@/components/ui/Skeletons';
import StationGrid from '@/components/radio/StationGrid';
import { RADIO_COUNTRIES, RADIO_TAGS, guessCountry, radioProvider } from '@/providers/radio';
import { countryName } from '@/providers/radio/mappers';
import { useAsync, useDebouncedValue, useDocumentTitle } from '@/lib/hooks';
import { useLibraryStore } from '@/store/libraryStore';
import { safeLocalStorage } from '@/lib/storage';
import type { Track } from '@/types/music';

const COUNTRY_KEY = 'tonfluss.radio.country';

function useCountry(): [string, (c: string) => void] {
  const [country, setCountry] = useState(() => safeLocalStorage().getItem(COUNTRY_KEY) as string | null ?? guessCountry());
  const update = (c: string) => {
    setCountry(c);
    safeLocalStorage().setItem(COUNTRY_KEY, c);
  };
  return [country, update];
}

function StationSection({ id, title, load, deps }: { id: string; title: string; load: (signal: AbortSignal) => Promise<Track[]>; deps: unknown[] }) {
  const res = useAsync(load, deps);
  return (
    <section aria-labelledby={id} aria-busy={res.loading || undefined}>
      <h2 id={id} className="mb-3 text-xl font-bold">
        {title}
      </h2>
      {res.error != null ? (
        <ErrorState error={res.error} onRetry={res.reload} compact />
      ) : res.loading ? (
        <RowSkeletons count={4} />
      ) : res.data?.length ? (
        <StationGrid stations={res.data} label={title} />
      ) : (
        <p className="text-sm text-mist-500">Keine Sender gefunden.</p>
      )}
    </section>
  );
}

export default function RadioPage() {
  useDocumentTitle('Radio');
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get('q') ?? '');
  const query = useDebouncedValue(input.trim(), 350);
  const [tag, setTag] = useState<string | null>(null);
  const [country, setCountry] = useCountry();

  useEffect(() => {
    setParams((prev): Record<string, string> | URLSearchParams => ((prev.get('q') ?? '') === query ? prev : query ? { q: query } : {}), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const likedIds = useLibraryStore((s) => s.liked);
  const catalog = useLibraryStore((s) => s.tracks);
  const favorites = likedIds.map((l) => catalog[l.id]).filter((t) => t?.provider === 'radio');

  const filtering = query !== '' || tag !== null;
  const countryLabel = country ? countryName(country) : 'allen Ländern';
  const countries = RADIO_COUNTRIES.includes(country) || !country ? RADIO_COUNTRIES : [country, ...RADIO_COUNTRIES];

  return (
    <div className="space-y-8">
      <header>
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight md:text-4xl">
          <Icon name="radio" size={32} className="text-ember-500" /> Radio
        </h1>
        <p className="mt-1 text-sm text-mist-500">Zehntausende Live-Sender aus aller Welt, kostenlos über das offene Verzeichnis radio-browser.info.</p>
      </header>

      <div className="flex flex-col gap-3 md:flex-row">
        <form role="search" onSubmit={(e) => e.preventDefault()} className="relative flex-1">
          <label htmlFor="radio-search" className="sr-only">
            Radiosender suchen
          </label>
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mist-500" />
          <input
            id="radio-search"
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Sender suchen, z.B. SRF 3, Bayern 3, BBC …"
            autoComplete="off"
            className="w-full rounded-full border border-transparent bg-ink-700 py-3 pl-12 pr-4 placeholder:text-mist-500 hover:bg-ink-600 focus:border-mist-300 focus:outline-none"
          />
        </form>
        <label className="flex items-center gap-2 text-sm text-mist-300">
          <span className="shrink-0">Land</span>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-full border border-ink-600 bg-ink-800 px-4 py-2.5 text-mist-100 focus:border-mist-300 focus:outline-none"
          >
            <option value="">Alle Länder</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0" aria-label="Genres">
        {RADIO_TAGS.map((t) => {
          const on = tag === t.id;
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setTag(on ? null : t.id)}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${on ? 'bg-ember-500 text-ink-950' : 'bg-ink-700 text-mist-100 hover:bg-ink-600'}`}
              >
                {t.label}
              </button>
            </li>
          );
        })}
      </ul>

      {filtering ? (
        // Namenssuche weltweit (wer "SRF 3" sucht, will ihn auch aus Deutschland finden); Genres im gewählten Land
        <StationSection
          id="radio-results"
          title={
            query
              ? `„${query}“${tag ? ` · ${RADIO_TAGS.find((t) => t.id === tag)?.label}` : ''} – weltweit`
              : `${RADIO_TAGS.find((t) => t.id === tag)?.label ?? 'Sender'} in ${countryLabel}`
          }
          load={(signal) => radioProvider.searchStations({ name: query, tag: tag ?? undefined, countrycode: query ? undefined : country || undefined, limit: 45, signal })}
          deps={[query, tag, query ? '' : country]}
        />
      ) : (
        <>
          {favorites.length > 0 && (
            <section aria-labelledby="radio-favs">
              <h2 id="radio-favs" className="mb-3 text-xl font-bold">
                Deine Lieblingssender
              </h2>
              <StationGrid stations={favorites} label="Deine Lieblingssender" />
            </section>
          )}
          {country && (
            <StationSection
              id="radio-country"
              title={`Beliebt in ${countryLabel}`}
              load={(signal) => radioProvider.searchStations({ countrycode: country, limit: 24, signal })}
              deps={[country]}
            />
          )}
          <StationSection id="radio-world" title="Weltweit beliebt" load={(signal) => radioProvider.topStations({ limit: 15, signal })} deps={[]} />
        </>
      )}

      <p className="text-xs text-mist-500">
        Senderdaten von{' '}
        <a href="https://www.radio-browser.info" target="_blank" rel="noopener noreferrer" className="underline hover:text-mist-100">
          radio-browser.info
        </a>
        . Die Sender werden direkt von ihren eigenen Servern gestreamt. Angezeigt werden nur Sender mit verschlüsseltem Stream (HTTPS), die im Browser
        zuverlässig laufen.
      </p>
    </div>
  );
}
