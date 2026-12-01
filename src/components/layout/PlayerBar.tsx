import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import Icon, { type IconName } from '@/components/ui/Icon';
import Cover from '@/components/ui/Cover';
import LikeButton from '@/components/music/LikeButton';
import { formatTime } from '@/lib/format';
import { selectCurrent, usePlayerStore } from '@/store/playerStore';
import { getProvider } from '@/providers';
import type { Track } from '@/types/music';

export default function PlayerBar() {
  const current = usePlayerStore(selectCurrent);
  const track = current?.track;

  return (
    <section
      aria-label="Player"
      className="relative grid grid-cols-[1fr_auto] items-center gap-4 glass-strong border-t px-4 py-2.5 md:mx-2 md:mb-2 md:grid-cols-[1fr_2fr_1fr] md:rounded-2xl md:border md:py-3"
    >
      <MobileProgress />

      <div className="relative flex min-w-0 items-center gap-3">
        {/* Mobil: Tippen auf Cover/Titel öffnet den Vollbild-Player */}
        {track && (
          <button
            type="button"
            onClick={() => usePlayerStore.getState().toggleNowPlaying(true)}
            aria-label={`Player öffnen: „${track.title}“ von ${track.artistName}`}
            className="absolute inset-0 z-10 md:hidden"
          />
        )}
        <Cover src={track?.coverUrl} className="size-12 shrink-0 md:size-14" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" aria-live="polite">
            {track?.albumId ? (
              <Link to={`/album/${track.albumId}`} className="hover:underline">
                {track.title}
              </Link>
            ) : (
              (track?.title ?? 'Nichts ausgewählt')
            )}
          </p>
          <p className="flex items-center gap-2 truncate text-xs text-mist-500">
            {track?.artistId ? (
              <Link to={`/artist/${track.artistId}`} className="truncate hover:text-mist-100 hover:underline">
                {track.artistName}
              </Link>
            ) : (
              <span className="truncate">{track ? track.artistName : 'Wähle einen Song aus'}</span>
            )}
{track && <SourceBadge track={track} />}
          </p>
        </div>
        {track && (
          <span className="hidden sm:block">
            <LikeButton track={track} />
          </span>
        )}
      </div>

      <div className="flex flex-col items-center gap-1">
        <Controls disabled={!track} />
        {track?.live ? (
          <div className="hidden md:block">
            <LiveBadge />
          </div>
        ) : (
          <ProgressBar disabled={!track} />
        )}
      </div>

      <div className="hidden items-center justify-end gap-2 md:flex">
        <QueueButton />
        <VolumeControl />
      </div>
    </section>
  );
}

/**
 * Namensnennung im Player: CC-Lizenz (z.B. "CC BY-SA 3.0") oder – ohne CC-Lizenz – die Quelle (z.B. "Audius")
 * als Link zur Originalseite des Titels.
 */
export function SourceBadge({ track, className = 'hidden sm:inline' }: { track: Track; className?: string }) {
  const cls = `${className} shrink-0 rounded border border-ink-600 px-1 text-[10px] leading-4 hover:border-mist-500 hover:text-mist-100`;
  if (track.license) {
    return (
      <a href={track.license.url ?? track.sourceUrl} target="_blank" rel="noopener noreferrer license" title={`Lizenz: ${track.license.name}`} className={cls}>
        {track.license.name}
      </a>
    );
  }
  if (track.sourceUrl) {
    const name = getProvider(track.provider)?.displayName ?? 'Quelle';
    return (
      <a href={track.sourceUrl} target="_blank" rel="noopener noreferrer" title={`„${track.title}“ auf ${name} öffnen`} className={cls}>
        {name}
      </a>
    );
  }
  return null;
}

function Controls({ disabled }: { disabled: boolean }) {
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const buffering = usePlayerStore((s) => s.buffering);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const { togglePlay, next, prev, toggleShuffle, cycleRepeat } = usePlayerStore.getState();

  const repeatLabel = { off: 'Wiederholen: aus', all: 'Wiederholen: alle', one: 'Wiederholen: aktueller Titel' }[repeat];

  return (
    <div className="flex items-center gap-1 md:gap-3">
      <CtrlButton icon="shuffle" label="Zufallswiedergabe" pressed={shuffle} onClick={toggleShuffle} className="hidden md:grid" />
      <CtrlButton icon="prev" label="Vorheriger Titel" onClick={prev} disabled={disabled} className="hidden md:grid" />
      <button
        type="button"
        onClick={togglePlay}
        disabled={disabled}
        aria-label={isPlaying ? 'Pause' : 'Abspielen'}
        className="btn-neon relative grid size-10 place-items-center rounded-full transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 disabled:shadow-none disabled:hover:scale-100"
      >
        <Icon name={isPlaying ? 'pause' : 'play'} />
        {buffering && isPlaying && (
          <span className="absolute -inset-1 animate-spin rounded-full border-2 border-transparent border-t-ember-500" aria-hidden="true" />
        )}
      </button>
      <CtrlButton icon="next" label="Nächster Titel" onClick={next} disabled={disabled} />
      <CtrlButton icon="repeat" label={repeatLabel} pressed={repeat !== 'off'} onClick={cycleRepeat} className="hidden md:grid" badge={repeat === 'one' ? '1' : undefined} />
      <span className="md:hidden">
        <QueueButton />
      </span>
    </div>
  );
}

interface CtrlButtonProps {
  icon: IconName;
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  className?: string;
  badge?: string;
}

function CtrlButton({ icon, label, onClick, pressed, disabled, className = 'grid', badge }: CtrlButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`${className} relative size-9 place-items-center rounded-full transition-colors disabled:opacity-40 ${
        pressed ? 'text-ember-500 hover:text-ember-400' : 'text-mist-300 hover:text-mist-100'
      }`}
    >
      <Icon name={icon} size={18} />
      {badge && <span className="absolute right-1 top-0.5 text-[9px] font-bold">{badge}</span>}
      {pressed && <span className="absolute bottom-0.5 size-1 rounded-full bg-ember-500" aria-hidden="true" />}
    </button>
  );
}

function ProgressBar({ disabled }: { disabled: boolean }) {
  return (
    <div className="hidden w-full max-w-xl md:block">
      <SeekBar disabled={disabled} />
    </div>
  );
}

/** Fortschrittsbalken mit Zeiten; Ziehen springt erst beim Loslassen (kein Ruckeln). */
export function SeekBar({ disabled, className = '' }: { disabled: boolean; className?: string }) {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const seek = usePlayerStore((s) => s.seek);
  const [drag, setDrag] = useState<number | null>(null);

  const value = drag ?? currentTime;
  const fill = duration > 0 ? (value / duration) * 100 : 0;
  const commit = () => {
    if (drag !== null) seek(drag);
    setDrag(null);
  };

  return (
    <div className={`flex w-full items-center gap-2 text-xs tabular-nums text-mist-500 ${className}`}>
      <span className="w-10 text-right">{formatTime(value)}</span>
      <input
        type="range"
        className="range flex-1"
        min={0}
        max={duration || 0}
        step={0.1}
        value={Math.min(value, duration || 0)}
        disabled={disabled || duration <= 0}
        aria-label="Wiedergabeposition"
        aria-valuetext={`${formatTime(value)} von ${formatTime(duration)}`}
        style={{ '--fill': `${fill}%` } as CSSProperties}
        onChange={(e) => setDrag(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      <span className="w-10">{formatTime(duration)}</span>
    </div>
  );
}

/** Anzeige statt Fortschrittsbalken bei Live-Streams (Radio). */
export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-bold tracking-wider text-red-300" aria-label="Live-Übertragung">
      <span className="size-1.5 animate-pulse rounded-full bg-red-400" aria-hidden="true" /> LIVE
    </span>
  );
}

function MobileProgress() {
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const live = usePlayerStore((s) => s.items[s.index]?.track.live);
  if (live) return null;
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  return (
    <div className="absolute inset-x-0 top-0 h-0.5 bg-ink-700 md:hidden" aria-hidden="true">
      <div className="h-full bg-gradient-to-r from-ember-500 to-dusk-500 shadow-[0_0_8px_var(--color-ember-500)]" style={{ width: `${pct}%` }} />
    </div>
  );
}

function QueueButton() {
  const open = usePlayerStore((s) => s.queueOpen);
  const toggle = usePlayerStore((s) => s.toggleQueue);
  return (
    <CtrlButton icon="queue" label={open ? 'Warteschlange schließen' : 'Warteschlange öffnen'} pressed={open} onClick={() => toggle()} />
  );
}

function VolumeControl() {
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const { setVolume, toggleMute } = usePlayerStore.getState();
  const effective = muted ? 0 : volume;
  const icon: IconName = effective === 0 ? 'mute' : effective < 0.5 ? 'volumeLow' : 'volume';

  return (
    <div className="flex items-center gap-1">
      <CtrlButton icon={icon} label={muted ? 'Ton einschalten' : 'Stummschalten'} onClick={toggleMute} />
      <input
        type="range"
        className="range w-24"
        min={0}
        max={1}
        step={0.01}
        value={effective}
        aria-label="Lautstärke"
        aria-valuetext={`${Math.round(effective * 100)} %`}
        style={{ '--fill': `${effective * 100}%` } as CSSProperties}
        onChange={(e) => setVolume(Number(e.target.value))}
      />
    </div>
  );
}
