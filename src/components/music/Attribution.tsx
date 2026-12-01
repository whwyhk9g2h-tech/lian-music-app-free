import type { Track } from '@/types/music';
import { getProvider } from '@/providers';

const SOURCE_HOME: Record<string, string> = {
  YouTube: 'https://www.youtube.com',
  'Radio Browser': 'https://www.radio-browser.info',
};

interface AttributionProps {
  tracks: Track[];
  /** Link zur Quelle (Album-/Künstlerseite beim Anbieter) */
  sourceUrl?: string;
  /** Anzeigename der Quelle; Standard: aus den Tracks abgeleitet */
  sourceName?: string;
}

/**
 * Namensnennung für eine Trackliste: Künstler:innen, Quelle und – falls vorhanden – Creative-Commons-Lizenzen.
 * Lokale Dateien brauchen keine Zeile.
 */
export default function Attribution({ tracks, sourceUrl, sourceName }: AttributionProps) {
  const external = tracks.filter((t) => t.provider !== 'local');
  if (external.length === 0) return null;
  const name = sourceName ?? getProvider(external[0].provider)?.displayName ?? 'der Quelle';
  const href = sourceUrl ?? SOURCE_HOME[name];
  const licenses = [...new Map(external.filter((t) => t.license).map((t) => [t.license!.name, t.license!])).values()];
  const artists = [...new Set(external.map((t) => t.artistName))];
  const link = 'underline hover:text-mist-100';

  return (
    <footer className="mt-8 border-t border-ink-700 pt-4 text-xs leading-relaxed text-mist-500">
      Musik von {artists.slice(0, 5).join(', ')}
      {artists.length > 5 && ' u. a.'} über{' '}
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
          {name}
        </a>
      ) : (
        name
      )}
      {licenses.length > 0 ? (
        <>
          , lizenziert unter{' '}
          {licenses.map((l, i) => (
            <span key={l.name}>
              {i > 0 && ', '}
              {l.url ? (
                <a href={l.url} target="_blank" rel="noopener noreferrer license" className={link}>
                  {l.name}
                </a>
              ) : (
                l.name
              )}
            </span>
          ))}
          .
        </>
      ) : (
        '. Alle Rechte liegen bei den Künstler:innen bzw. Rechteinhabern. Abgespielt über den offiziellen Player der Quelle.'
      )}
    </footer>
  );
}
