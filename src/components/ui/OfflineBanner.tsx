import { useOnlineStatus } from '@/lib/hooks';

export default function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div role="status" className="bg-amber-500/15 px-4 py-2 text-center text-sm text-amber-200">
      Du bist offline. Eigene Dateien und Radio-Aufnahmen funktionieren weiterhin.
    </div>
  );
}
