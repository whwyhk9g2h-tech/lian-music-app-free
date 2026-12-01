import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import BottomNav from './BottomNav';
import PlayerBar from './PlayerBar';
import QueuePanel from '@/components/player/QueuePanel';
import Toaster from '@/components/ui/Toaster';
import OfflineBanner from '@/components/ui/OfflineBanner';
import FileDropOverlay from '@/components/local/FileDropOverlay';
import PwaPrompt from '@/components/pwa/PwaPrompt';
import NowPlaying from '@/components/player/NowPlaying';
import VideoDock from '@/components/player/VideoDock';
import { useVideoStore } from '@/store/videoStore';
import { useLocalStore } from '@/store/localStore';
import { useOfflineStore } from '@/store/offlineStore';
import { startAudioEngine } from '@/player/audioEngine';
import { useKeyboardShortcuts } from '@/player/useKeyboardShortcuts';

/**
 * Grundlayout: Desktop = Sidebar | Hauptbereich | (Warteschlange), Player unten.
 * Mobil (< md): Hauptbereich, darunter Player und Bottom-Navigation.
 */
export default function AppShell() {
  useEffect(() => startAudioEngine(), []);
  useEffect(() => {
    void useLocalStore.getState().load();
    void useOfflineStore.getState().load();
  }, []);
  useKeyboardShortcuts();
  const videoShown = useVideoStore((s) => s.active && !s.closed);

  return (
    <div className="flex h-full flex-col pt-[env(safe-area-inset-top)] md:pt-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ember-500 focus:px-4 focus:py-2 focus:text-ink-950"
      >
        Zum Inhalt springen
      </a>
      <OfflineBanner />
      <div className="flex min-h-0 flex-1 gap-2 p-0 md:p-2">
        <Sidebar />
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 overflow-y-auto bg-gradient-to-b from-ink-800 to-ink-900 md:rounded-xl"
        >
          <div className={`mx-auto max-w-7xl px-4 py-6 md:px-8 ${videoShown ? 'pb-[230px] md:pb-[200px]' : ''}`}>
            <Outlet />
          </div>
        </main>
        <QueuePanel />
      </div>
      <PlayerBar />
      <BottomNav />
      <Toaster />
      <FileDropOverlay />
      <PwaPrompt />
      <NowPlaying />
      <VideoDock />
    </div>
  );
}
