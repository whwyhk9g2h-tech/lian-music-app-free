import { addLocal, type LocalMeta } from './repository';
import { canPlay, canProbe, isAudioFile, mimeOf, probeDuration, readMetadata } from './metadata';

export interface ImportResult {
  imported: LocalMeta[];
  skipped: { name: string; reason: string }[];
  /** true, wenn wegen vollem Speicher abgebrochen wurde */
  quotaExceeded: boolean;
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isQuotaError(e: unknown): boolean {
  return e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
}

let persistRequested = false;

/**
 * Importiert Dateien nacheinander (schont Arbeitsspeicher) und meldet den Fortschritt.
 * `existing` dient zur Duplikaterkennung (gleicher Dateiname + gleiche Größe).
 */
export async function importFiles(
  files: File[],
  existing: Pick<LocalMeta, 'fileName' | 'size'>[],
  onProgress?: (done: number, total: number) => void,
): Promise<ImportResult> {
  const result: ImportResult = { imported: [], skipped: [], quotaExceeded: false };
  const seen = new Set(existing.map((e) => `${e.fileName}|${e.size}`));
  const startedAt = Date.now();

  // Browser bitten, die Daten nicht automatisch zu löschen (best effort)
  if (!persistRequested && typeof navigator !== 'undefined' && navigator.storage?.persist) {
    persistRequested = true;
    navigator.storage.persist().catch(() => {});
  }

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress?.(i, files.length);
    const key = `${file.name}|${file.size}`;
    const mime = mimeOf(file);

    if (!isAudioFile(file)) {
      result.skipped.push({ name: file.name, reason: 'keine Audiodatei' });
      continue;
    }
    if (!canPlay(mime)) {
      result.skipped.push({ name: file.name, reason: 'Format wird von diesem Browser nicht unterstützt' });
      continue;
    }
    if (seen.has(key)) {
      result.skipped.push({ name: file.name, reason: 'bereits vorhanden' });
      continue;
    }

    const meta = await readMetadata(file);
    const probed = meta.duration ?? (await probeDuration(file));
    // Keine Dauer aus den Tags und der Browser kann die Datei nicht laden → defekt.
    // (music-metadata "parst" auch Datenmüll ohne Fehler, daher zählt der Browser-Test.)
    if (probed === undefined && canProbe()) {
      result.skipped.push({ name: file.name, reason: 'Datei ist beschädigt oder nicht abspielbar' });
      continue;
    }
    const duration = probed ?? 0;
    const entry: LocalMeta = {
      id: newId(),
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      duration,
      trackNo: meta.trackNo,
      cover: meta.cover,
      fileName: file.name,
      size: file.size,
      mime,
      // Liste ist "neueste zuerst"; innerhalb eines Imports soll die Dateireihenfolge erhalten bleiben
      addedAt: startedAt - i,
    };
    try {
      await addLocal(entry, file);
      result.imported.push(entry);
      seen.add(key);
    } catch (e) {
      if (isQuotaError(e)) {
        result.quotaExceeded = true;
        result.skipped.push(...files.slice(i).map((f) => ({ name: f.name, reason: 'Speicher voll' })));
        break;
      }
      result.skipped.push({ name: file.name, reason: 'konnte nicht gespeichert werden' });
    }
  }
  onProgress?.(files.length, files.length);
  return result;
}
