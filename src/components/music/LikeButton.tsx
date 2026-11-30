import type { MouseEvent } from 'react';
import Icon from '@/components/ui/Icon';
import { useLibraryStore } from '@/store/libraryStore';
import { toast } from '@/store/toastStore';
import type { Track } from '@/types/music';

interface LikeButtonProps {
  track: Track;
  size?: number;
  /** nur bei Hover sichtbar, wenn nicht geliked (für Listen) */
  hoverOnly?: boolean;
}

export default function LikeButton({ track, size = 18, hoverOnly = false }: LikeButtonProps) {
  const liked = useLibraryStore((s) => s.liked.some((l) => l.id === track.id));
  const onClick = (e: MouseEvent) => {
    e.stopPropagation();
    const nowLiked = useLibraryStore.getState().toggleLike(track);
    toast(nowLiked ? 'Zu Lieblingssongs hinzugefügt' : 'Aus Lieblingssongs entfernt');
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={liked}
      aria-label={liked ? `„${track.title}“ aus Lieblingssongs entfernen` : `„${track.title}“ zu Lieblingssongs hinzufügen`}
      title={liked ? 'Aus Lieblingssongs entfernen' : 'Zu Lieblingssongs hinzufügen'}
      className={`grid size-8 shrink-0 place-items-center rounded-full transition-all hover:scale-110 ${
        liked ? 'text-ember-500' : 'text-mist-500 hover:text-mist-100'
      } ${hoverOnly && !liked ? 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100 max-md:hidden' : ''}`}
    >
      <Icon name="heart" size={size} fill={liked ? 'currentColor' : 'none'} />
    </button>
  );
}
