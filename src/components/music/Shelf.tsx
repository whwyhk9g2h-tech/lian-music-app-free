import type { ReactNode } from 'react';
import ErrorState from '@/components/ui/ErrorState';
import { CardSkeletons } from '@/components/ui/Skeletons';

interface ShelfProps {
  id: string;
  title: string;
  aside?: ReactNode;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  empty?: boolean;
  emptyText?: string;
  round?: boolean;
  /** Skeletons als wischbares Regal (passend zu CardRow) */
  row?: boolean;
  wide?: boolean;
  children?: ReactNode;
}

/** Abschnitt mit Überschrift; zeigt Skeletons, Fehler oder Inhalt. */
export default function Shelf({ id, title, aside, loading, error, onRetry, empty, emptyText = 'Nichts gefunden.', round, row, wide, children }: ShelfProps) {
  return (
    <section aria-labelledby={id} aria-busy={loading || undefined}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id={id} className="text-xl font-bold tracking-tight md:text-2xl">
          {title}
        </h2>
        {aside}
      </div>
      {loading ? (
        <CardSkeletons round={round} row={row} wide={wide} />
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} compact />
      ) : empty ? (
        <p className="text-sm text-mist-500">{emptyText}</p>
      ) : (
        children
      )}
    </section>
  );
}
