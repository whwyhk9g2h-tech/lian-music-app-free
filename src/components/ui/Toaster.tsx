import { useToastStore } from '@/store/toastStore';
import Icon from './Icon';

export default function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-36 z-50 flex flex-col items-center gap-2 px-4 md:bottom-28"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md animate-toast-in items-center gap-3 rounded-lg px-4 py-2.5 text-sm shadow-xl ${
            t.kind === 'error' ? 'bg-red-900/95 text-red-50' : 'bg-dusk-500 text-ink-950'
          }`}
        >
          <span className="flex-1">{t.message}</span>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Meldung schließen" className="shrink-0 opacity-70 hover:opacity-100">
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
