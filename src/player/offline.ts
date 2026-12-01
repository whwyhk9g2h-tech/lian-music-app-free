/**
 * Offline-Kopien von Titeln. Gespeichert wird nur, was die Quelle ausdrücklich zum Download freigibt
 * (Track.downloadUrl). Live-Radio und Titel ohne Freigabe werden übersprungen.
 */
import type { Track } from '@/types/music';

/** Ohne Netz abspielbar: eigene Dateien, Demo-Tracks (im App-Cache) oder gespeicherte Offline-Kopie. */
export function isAvailableOffline(track: Track, offlineIds: ReadonlySet<string>): boolean {
  return track.provider === 'local' || track.provider === 'demo' || offlineIds.has(track.id);
}

/** Darf offline gespeichert werden? */
export function canSaveOffline(track: Track): boolean {
  return !track.live && typeof track.downloadUrl === 'string' && track.downloadUrl.startsWith('https://');
}

export interface SaveResult {
  saved: number;
  alreadyOffline: number;
  notAllowed: number;
  failed: number;
  quotaExceeded: boolean;
}

export interface SaveDeps {
  fetchFn: typeof fetch;
  put: (trackId: string, blob: Blob) => Promise<void>;
  offlineIds: ReadonlySet<string>;
  onProgress?: (done: number, total: number) => void;
  onSaved?: (trackId: string) => void;
}

const isQuota = (e: unknown) => e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');

/** Lädt erlaubte Titel nacheinander herunter (schont Speicher und Verbindung). */
export async function saveTracksOffline(tracks: Track[], deps: SaveDeps): Promise<SaveResult> {
  const r: SaveResult = { saved: 0, alreadyOffline: 0, notAllowed: 0, failed: 0, quotaExceeded: false };
  const unique = [...new Map(tracks.map((t) => [t.id, t])).values()];
  for (let i = 0; i < unique.length; i++) {
    const t = unique[i];
    deps.onProgress?.(i, unique.length);
    if (isAvailableOffline(t, deps.offlineIds)) {
      r.alreadyOffline++;
      continue;
    }
    if (!canSaveOffline(t)) {
      r.notAllowed++;
      continue;
    }
    try {
      const res = await deps.fetchFn(t.downloadUrl!);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      if (!blob.size) throw new Error('leer');
      await deps.put(t.id, blob);
      r.saved++;
      deps.onSaved?.(t.id);
    } catch (e) {
      if (isQuota(e)) {
        r.quotaExceeded = true;
        break;
      }
      r.failed++;
    }
  }
  deps.onProgress?.(unique.length, unique.length);
  return r;
}

/** Kurze deutsche Zusammenfassung für eine Meldung. */
export function describeSaveResult(r: SaveResult): string {
  if (r.quotaExceeded) return 'Der Speicher des Browsers ist voll. Entferne Offline-Kopien oder lokale Dateien.';
  const parts: string[] = [];
  if (r.saved) parts.push(`${r.saved} Titel offline gespeichert`);
  if (r.alreadyOffline) parts.push(`${r.alreadyOffline} schon offline`);
  if (r.notAllowed) parts.push(`${r.notAllowed} ohne Download-Erlaubnis übersprungen`);
  if (r.failed) parts.push(`${r.failed} fehlgeschlagen`);
  return parts.join(', ') || 'Nichts zu speichern.';
}
