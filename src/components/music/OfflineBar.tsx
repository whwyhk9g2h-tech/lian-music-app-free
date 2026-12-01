import Icon from '@/components/ui/Icon';
import { canSaveOffline, isAvailableOffline } from '@/player/offline';
import { useOfflineStore } from '@/store/offlineStore';
import type { Track } from '@/types/music';

/**
 * Offline-Leiste einer Playlist: zeigt, wie viele Titel ohne Internet laufen, und speichert erlaubte Titel.
 * Titel ohne Download-Erlaubnis der Künstler:innen werden nicht gespeichert.
 */
export default function OfflineBar({ tracks }: { tracks: Track[] }) {
  const ids = useOfflineStore((s) => s.ids);
  const progress = useOfflineStore((s) => s.progress);
  const songs = tracks.filter((t) => !t.live);
  if (songs.length === 0) return null;

  const offline = songs.filter((t) => isAvailableOffline(t, ids));
  const savable = songs.filter((t) => !isAvailableOffline(t, ids) && canSaveOffline(t));
  const youtube = songs.filter((t) => t.provider === 'youtube').length;
  const blocked = songs.length - offline.length - savable.length - youtube;
  const removable = songs.filter((t) => ids.has(t.id));
  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <section aria-label="Offline hören" className="rounded-xl bg-ink-900/70 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Icon name="offline" size={22} className={offline.length === songs.length ? 'text-emerald-400' : 'text-mist-500'} />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold">
            {offline.length} von {songs.length} Titeln offline verfügbar
          </span>
          {youtube > 0 && (
            <span className="block text-xs text-mist-500">
              {youtube} YouTube-{youtube === 1 ? 'Titel braucht' : 'Titel brauchen'} Internet – YouTube erlaubt kein Herunterladen.
            </span>
          )}
          {blocked > 0 && (
            <span className="block text-xs text-mist-500">
              {blocked} Titel {blocked === 1 ? 'kann' : 'können'} nicht offline gespeichert werden – die Künstler:innen erlauben keinen Download.
            </span>
          )}
        </p>
        {progress ? (
          <span className="text-sm text-mist-300" role="status">
            Lade {Math.min(progress.done + 1, progress.total)} von {progress.total} …
          </span>
        ) : (
          <>
            {savable.length > 0 && (
              <button
                type="button"
                onClick={() => void useOfflineStore.getState().save(savable)}
                className="flex items-center gap-2 rounded-full bg-mist-100 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-white"
              >
                <Icon name="download" size={16} /> {savable.length} Titel offline speichern
              </button>
            )}
            {removable.length > 0 && (
              <button
                type="button"
                onClick={() => void useOfflineStore.getState().remove(removable)}
                className="rounded-full px-3 py-2 text-sm text-mist-500 hover:text-mist-100 hover:underline"
              >
                Offline-Kopien entfernen
              </button>
            )}
          </>
        )}
      </div>
      {progress && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-700">
          <div className="h-full bg-ember-500 transition-all" style={{ width: `${pct}%` }} />
        </div>
      )}
    </section>
  );
}
