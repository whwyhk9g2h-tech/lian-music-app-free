import { forwardRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import Cover from '@/components/ui/Cover';
import Equalizer from '@/components/ui/Equalizer';
import { formatTime } from '@/lib/format';
import type { Track } from '@/types/music';
import LikeButton from './LikeButton';
import { useOfflineStore } from '@/store/offlineStore';
import TrackMenu, { type ExtraMenuItem } from './TrackMenu';

export interface TrackRowProps {
  track: Track;
  index: number;
  active: boolean;
  playing: boolean;
  onPlay: () => void;
  showAlbum?: boolean;
  showCover?: boolean;
  /** Drag-Griff (nur in Playlists) */
  handle?: ReactNode;
  currentPlaylistId?: string;
  menuExtra?: ExtraMenuItem[];
  style?: CSSProperties;
  dragging?: boolean;
}

const stop = (e: MouseEvent) => e.stopPropagation();

/** Eine Zeile in Tracklisten. Klick auf die Zeile spielt ab. */
const TrackRow = forwardRef<HTMLLIElement, TrackRowProps>(function TrackRow(
  { track: t, index, active, playing, onPlay, showAlbum = true, showCover = true, handle, currentPlaylistId, menuExtra, style, dragging },
  ref,
) {
  const offline = useOfflineStore((s) => s.ids.has(t.id));
  const cols = handle
    ? showAlbum
      ? 'grid-cols-[1.25rem_2rem_1fr_auto] md:grid-cols-[1.25rem_2rem_2fr_1fr_auto]'
      : 'grid-cols-[1.25rem_2rem_1fr_auto]'
    : showAlbum
      ? 'grid-cols-[2rem_1fr_auto] md:grid-cols-[2rem_2fr_1fr_auto]'
      : 'grid-cols-[2rem_1fr_auto]';

  return (
    <li
      ref={ref}
      style={style}
      onClick={onPlay}
      className={`group grid cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-ink-700/60 md:gap-4 md:px-3 ${cols} ${
        active ? 'bg-ink-700/40' : ''
      } ${dragging ? 'relative z-10 bg-ink-600 shadow-xl' : ''}`}
    >
      {handle}
      <span className="relative grid size-8 place-items-center text-sm tabular-nums text-mist-500">
        <span className="group-focus-within:invisible group-hover:invisible">
          {playing ? <Equalizer /> : <span className={active ? 'text-ember-400' : ''}>{index + 1}</span>}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPlay();
          }}
          aria-label={playing ? `„${t.title}“ pausieren` : `„${t.title}“ von ${t.artistName} abspielen`}
          className="absolute inset-0 grid place-items-center text-mist-100 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
        >
          <Icon name={playing ? 'pause' : 'play'} size={16} />
        </button>
      </span>
      <span className="flex min-w-0 items-center gap-3">
        {showCover && <Cover src={t.coverUrl} className="size-10 shrink-0" rounded="rounded" />}
        <span className="min-w-0">
          <span className={`block truncate font-medium ${active ? 'text-ember-400' : ''}`}>{t.title}</span>
          <span className="block truncate text-sm text-mist-500">
            {t.artistId ? (
              <Link to={`/artist/${t.artistId}`} onClick={stop} className="hover:text-mist-100 hover:underline">
                {t.artistName}
              </Link>
            ) : (
              t.artistName
            )}
          </span>
        </span>
      </span>
      {showAlbum && (
        <span className="hidden truncate text-sm text-mist-500 md:block">
          {t.albumId ? (
            <Link to={`/album/${t.albumId}`} onClick={stop} className="hover:text-mist-100 hover:underline">
              {t.albumName}
            </Link>
          ) : (
            t.albumName
          )}
        </span>
      )}
      <span className="flex items-center gap-1 md:gap-2">
        {offline && t.provider !== 'local' && t.provider !== 'demo' && (
          <span title="Offline verfügbar" aria-label="Offline verfügbar" className="text-emerald-400">
            <Icon name="offline" size={16} />
          </span>
        )}
        <LikeButton track={t} hoverOnly />
        <span className="hidden w-10 text-right text-sm tabular-nums text-mist-500 sm:block">{formatTime(t.duration)}</span>
        <TrackMenu track={t} currentPlaylistId={currentPlaylistId} extra={menuExtra} />
      </span>
    </li>
  );
});

export default TrackRow;
