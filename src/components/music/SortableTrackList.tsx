import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { restrictToVerticalAxis } from './dndModifiers';
import Icon from '@/components/ui/Icon';
import type { Track } from '@/types/music';
import TrackRow from './TrackRow';
import { usePlayList } from './TrackList';
import type { ExtraMenuItem } from './TrackMenu';

interface SortableTrackListProps {
  tracks: Track[];
  label: string;
  playlistId: string;
  onMove: (from: number, to: number) => void;
  menuExtra?: (track: Track, index: number) => ExtraMenuItem[];
}

/** Trackliste mit Drag & Drop (Maus, Touch über den Griff, Tastatur: Leertaste + Pfeiltasten). */
export default function SortableTrackList({ tracks, label, playlistId, onMove, menuExtra }: SortableTrackListProps) {
  const { currentId, isPlaying, play } = usePlayList(tracks);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = tracks.map((t) => t.id);
  const titleOf = (id: string | number) => tracks.find((t) => t.id === id)?.title ?? 'Titel';
  const pos = (id: string | number) => ids.indexOf(id as Track['id']) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) => `„${titleOf(active.id)}“ aufgenommen, Position ${pos(active.id)} von ${ids.length}.`,
    onDragOver: ({ active, over }) => (over ? `„${titleOf(active.id)}“ über Position ${pos(over.id)}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `„${titleOf(active.id)}“ auf Position ${pos(over.id)} abgelegt.` : `„${titleOf(active.id)}“ abgelegt.`),
    onDragCancel: ({ active }) => `Verschieben abgebrochen. „${titleOf(active.id)}“ bleibt an Position ${pos(active.id)}.`,
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(ids.indexOf(active.id as Track['id']), ids.indexOf(over.id as Track['id']));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: 'Zum Verschieben Leertaste drücken, mit den Pfeiltasten bewegen, mit Leertaste ablegen oder mit Escape abbrechen.',
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ol aria-label={label} className="space-y-0.5">
          {tracks.map((t, i) => (
            <SortableRow
              key={t.id}
              track={t}
              index={i}
              active={currentId === t.id}
              playing={currentId === t.id && isPlaying}
              onPlay={() => play(i)}
              playlistId={playlistId}
              menuExtra={menuExtra?.(t, i)}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

interface SortableRowProps {
  track: Track;
  index: number;
  active: boolean;
  playing: boolean;
  onPlay: () => void;
  playlistId: string;
  menuExtra?: ExtraMenuItem[];
}

function SortableRow({ track, index, active, playing, onPlay, playlistId, menuExtra }: SortableRowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: track.id });
  const handle = (
    <button
      ref={setActivatorNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      onClick={(e) => e.stopPropagation()}
      aria-label={`„${track.title}“ verschieben`}
      aria-roledescription="verschiebbar"
      data-shortcuts="off"
      className="grid h-8 w-5 cursor-grab touch-none place-items-center text-mist-500 hover:text-mist-100 active:cursor-grabbing"
    >
      <Icon name="grip" size={18} strokeWidth={3} />
    </button>
  );
  return (
    <TrackRow
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      dragging={isDragging}
      track={track}
      index={index}
      active={active}
      playing={playing}
      onPlay={onPlay}
      handle={handle}
      currentPlaylistId={playlistId}
      menuExtra={menuExtra}
    />
  );
}
