import type { ReactNode } from 'react';
import { CardSkeletons } from './Skeletons';

interface PlaceholderProps {
  title: string;
  stage: number;
  children?: ReactNode;
}

/** Platzhalterseite für noch nicht umgesetzte Etappen, mit Skeleton-Vorschau. */
export default function Placeholder({ title, stage, children }: PlaceholderProps) {
  return (
    <section>
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
      <p className="mt-2 text-mist-500">Wird in Etappe {stage} umgesetzt.</p>
      {children}
      <div className="mt-8">
        <CardSkeletons />
      </div>
    </section>
  );
}
