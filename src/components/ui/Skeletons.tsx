export function CardSkeletons({ count = 5, round = false, row = false, wide = false }: { count?: number; round?: boolean; row?: boolean; wide?: boolean }) {
  const layout = row
    ? `no-scrollbar -mx-4 flex gap-1 overflow-hidden px-4 md:mx-0 md:grid md:px-0 [&>*]:shrink-0 md:[&>*]:w-auto ${wide ? '[&>*]:w-60 md:grid-cols-3 xl:grid-cols-4' : '[&>*]:w-40 md:grid-cols-4 lg:grid-cols-5'}`
    : 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5';
  return (
    <div className={layout} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`space-y-2 rounded-lg p-3 ${row ? 'p-2.5' : 'bg-ink-900/60'}`}>
          <div className={`skeleton ${wide ? 'aspect-video' : 'aspect-square'} w-full ${round ? '!rounded-full' : ''}`} />
          <div className="skeleton h-3.5 w-3/4" />
          <div className="skeleton h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function RowSkeletons({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-1" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-3 py-2">
          <div className="skeleton size-4" />
          <div className="skeleton size-10" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-1/3" />
            <div className="skeleton h-3 w-1/5" />
          </div>
          <div className="skeleton h-3 w-8" />
        </div>
      ))}
    </div>
  );
}

export function HeaderSkeleton({ round = false }: { round?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:items-end" aria-hidden="true">
      <div className={`skeleton size-48 shrink-0 md:size-56 ${round ? '!rounded-full' : ''}`} />
      <div className="w-full space-y-3">
        <div className="skeleton h-3 w-16" />
        <div className="skeleton h-10 w-2/3" />
        <div className="skeleton h-3.5 w-1/3" />
      </div>
    </div>
  );
}
