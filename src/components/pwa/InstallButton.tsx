import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import { isIos, useInstallStore } from '@/lib/install';
import { toast } from '@/store/toastStore';

/** Zeigt "App installieren", wenn der Browser es anbietet (oder einen Hinweis für iOS). */
export default function InstallButton({ className = '' }: { className?: string }) {
  const deferred = useInstallStore((s) => s.deferred);
  const installed = useInstallStore((s) => s.installed);
  const [iosHint, setIosHint] = useState(false);

  if (installed) return null;
  if (!deferred && !isIos()) return null;

  const onClick = async () => {
    if (deferred) {
      const ok = await useInstallStore.getState().install();
      if (ok) toast('Tonfluss wird installiert');
    } else {
      setIosHint((v) => !v);
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        aria-expanded={deferred ? undefined : iosHint}
        className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold text-mist-300 transition-colors hover:bg-ink-800 hover:text-mist-100"
      >
        <Icon name="plus" size={18} /> App installieren
      </button>
      {iosHint && (
        <p className="px-3 pb-2 text-xs text-mist-500">
          Tippe in Safari auf „Teilen“ und dann auf „Zum Home-Bildschirm“.
        </p>
      )}
    </div>
  );
}
