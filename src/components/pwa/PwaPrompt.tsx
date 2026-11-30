import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from '@/store/toastStore';

/**
 * Registriert den Service Worker (nur im Produktions-Build vorhanden) und bietet Updates an.
 * Neue Versionen werden nicht ungefragt aktiviert, damit die Wiedergabe nicht abreißt.
 */
export default function PwaPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Stündlich nach Updates schauen, solange die App offen ist
      if (registration) setInterval(() => registration.update().catch(() => {}), 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    if (offlineReady) {
      toast('Tonfluss ist jetzt auch offline verfügbar.');
      setOfflineReady(false);
    }
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh) return null;

  return (
    <div
      role="alertdialog"
      aria-labelledby="pwa-update-title"
      className="fixed right-4 top-4 z-50 flex max-w-sm animate-toast-in items-center gap-3 rounded-xl border border-ink-600 bg-ink-800 p-4 shadow-2xl"
    >
      <p id="pwa-update-title" className="flex-1 text-sm">
        Eine neue Version von Tonfluss ist verfügbar.
      </p>
      <button type="button" onClick={() => setNeedRefresh(false)} className="text-sm text-mist-500 hover:text-mist-100">
        Später
      </button>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="rounded-full bg-ember-500 px-4 py-1.5 text-sm font-semibold text-ink-950 hover:bg-ember-400"
      >
        Aktualisieren
      </button>
    </div>
  );
}
