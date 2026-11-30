import type { StateStorage } from 'zustand/middleware';

/** In-Memory-Ersatz, falls localStorage fehlt (Tests, Privatmodus, Speicher voll). */
function memoryStorage(): StateStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

let cached: StateStorage | null = null;

/** localStorage, wenn nutzbar – sonst ein flüchtiger Speicher. Schreibfehler werden geschluckt. */
export function safeLocalStorage(): StateStorage {
  if (cached) return cached;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const ls = window.localStorage;
      const probe = '__tonfluss_probe__';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      cached = {
        getItem: (k) => ls.getItem(k),
        setItem: (k, v) => {
          try {
            ls.setItem(k, v);
          } catch {
            /* Quota überschritten – ignorieren */
          }
        },
        removeItem: (k) => ls.removeItem(k),
      };
      return cached;
    }
  } catch {
    /* fällt auf Memory zurück */
  }
  cached = memoryStorage();
  return cached;
}
