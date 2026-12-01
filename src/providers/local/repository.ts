/**
 * IndexedDB-Ablage für eigene Audiodateien (ohne Zusatzbibliothek).
 * Zwei Object Stores: `localMeta` (Metadaten + kleines Cover) und `localAudio` (die Datei als Blob),
 * damit das Auflisten nicht alle Audiodaten anfasst.
 */
export interface LocalMeta {
  id: string;
  title: string;
  artist: string;
  album?: string;
  /** Sekunden */
  duration: number;
  trackNo?: number;
  cover?: Blob;
  fileName: string;
  size: number;
  mime: string;
  addedAt: number;
}

const DB_NAME = 'tonfluss';
/** v2: Speicher für Offline-Kopien erlaubter Titel (offlineAudio) */
const DB_VERSION = 2;
const META = 'localMeta';
const AUDIO = 'localAudio';
const OFFLINE = 'offlineAudio';

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) return reject(new Error('IndexedDB ist in diesem Browser nicht verfügbar.'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(AUDIO)) db.createObjectStore(AUDIO);
      if (!db.objectStoreNames.contains(OFFLINE)) db.createObjectStore(OFFLINE);
    };
    req.onsuccess = () => {
      const db = req.result;
      // Andere Tabs dürfen die DB aktualisieren
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('IndexedDB konnte nicht geöffnet werden.'));
    };
  });
  return dbPromise;
}

/** Nur für Tests: Verbindung schließen, damit die DB gelöscht werden kann. */
export async function closeDbForTests(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise.catch(() => null);
  db?.close();
  dbPromise = null;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new DOMException('Transaktion abgebrochen', 'AbortError'));
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function addLocal(meta: LocalMeta, audio: Blob): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([META, AUDIO], 'readwrite');
  tx.objectStore(META).put(meta);
  tx.objectStore(AUDIO).put(audio, meta.id);
  await done(tx);
}

export async function listLocal(): Promise<LocalMeta[]> {
  const db = await openDb();
  const all = await request(db.transaction(META, 'readonly').objectStore(META).getAll() as IDBRequest<LocalMeta[]>);
  return all.sort((a, b) => b.addedAt - a.addedAt);
}

export async function getAudio(id: string): Promise<Blob | undefined> {
  const db = await openDb();
  return request(db.transaction(AUDIO, 'readonly').objectStore(AUDIO).get(id) as IDBRequest<Blob | undefined>);
}

export async function deleteLocal(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([META, AUDIO], 'readwrite');
  tx.objectStore(META).delete(id);
  tx.objectStore(AUDIO).delete(id);
  await done(tx);
}

/* ---------- Offline-Kopien (nur Titel mit Download-Erlaubnis) ---------- */

/** Speichert die Audiodaten eines Titels unter seiner globalen ID (z.B. "audius:abc"). */
export async function putOffline(trackId: string, audio: Blob): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(OFFLINE, 'readwrite');
  tx.objectStore(OFFLINE).put(audio, trackId);
  await done(tx);
}

export async function getOffline(trackId: string): Promise<Blob | undefined> {
  const db = await openDb();
  return request(db.transaction(OFFLINE, 'readonly').objectStore(OFFLINE).get(trackId) as IDBRequest<Blob | undefined>);
}

export async function deleteOffline(trackId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(OFFLINE, 'readwrite');
  tx.objectStore(OFFLINE).delete(trackId);
  await done(tx);
}

export async function listOfflineIds(): Promise<string[]> {
  const db = await openDb();
  const keys = await request(db.transaction(OFFLINE, 'readonly').objectStore(OFFLINE).getAllKeys());
  return keys.map(String);
}
