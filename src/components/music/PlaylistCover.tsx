import Cover from '@/components/ui/Cover';
import Icon from '@/components/ui/Icon';

/** Collage aus bis zu vier Covern; bei weniger als vier das erste Cover; leer = Platzhalter. */
export default function PlaylistCover({ covers, className = '', liked = false }: { covers: (string | undefined)[]; className?: string; liked?: boolean }) {
  if (liked) {
    return (
      <div className={`grid place-items-center rounded-lg bg-gradient-to-br from-dusk-500 to-ember-500 text-white ${className}`} aria-hidden="true">
        <Icon name="heart" size={40} fill="currentColor" />
      </div>
    );
  }
  const unique = [...new Set(covers.filter(Boolean))] as string[];
  if (unique.length >= 4) {
    return (
      <div className={`grid grid-cols-2 overflow-hidden rounded-lg ${className}`} aria-hidden="true">
        {unique.slice(0, 4).map((c) => (
          <Cover key={c} src={c} rounded="" className="aspect-square size-full" />
        ))}
      </div>
    );
  }
  return <Cover src={unique[0]} className={className} rounded="rounded-lg" />;
}
