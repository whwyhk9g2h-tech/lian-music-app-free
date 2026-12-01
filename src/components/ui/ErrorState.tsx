import { ProviderError } from '@/providers/types';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  compact?: boolean;
}

export function describeError(error: unknown): { title: string; text: string; retry: boolean } {
  if (error instanceof ProviderError) {
    switch (error.kind) {
      case 'rate-limit':
        return { title: 'Kurze Pause nötig', text: error.message, retry: true };
      case 'offline':
        return { title: 'Keine Verbindung', text: `${error.message} Eigene Dateien und Radio-Aufnahmen funktionieren weiterhin.`, retry: true };
      case 'not-configured':
        return {
          title: 'YouTube ist noch nicht eingerichtet',
          text: `${error.message} Der YouTube-API-Schlüssel gehört als Secret YOUTUBE_API_KEY in die Cloudflare-Einstellungen (lokal: Datei .dev.vars), siehe README. Radio und eigene Dateien funktionieren trotzdem.`,
          retry: false,
        };
      case 'not-found':
        return { title: 'Nicht gefunden', text: error.message, retry: false };
      default:
        return { title: 'Etwas ist schiefgelaufen', text: error.message, retry: true };
    }
  }
  return { title: 'Etwas ist schiefgelaufen', text: error instanceof Error ? error.message : 'Unbekannter Fehler.', retry: true };
}

export default function ErrorState({ error, onRetry, compact }: ErrorStateProps) {
  const { title, text, retry } = describeError(error);
  return (
    <div role="alert" className={`rounded-xl border border-ink-600 bg-ink-900/70 ${compact ? 'p-4' : 'p-6 md:p-8'}`}>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-prose text-sm text-mist-300">{text}</p>
      {retry && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-full border border-mist-500 px-5 py-1.5 text-sm font-semibold transition-colors hover:border-mist-100 hover:bg-ink-700"
        >
          Erneut versuchen
        </button>
      )}
    </div>
  );
}
