/**
 * "App installieren": fängt das beforeinstallprompt-Ereignis (Chromium) ab, damit wir einen eigenen
 * Button anbieten können. Safari/iOS kennt das Ereignis nicht – dort zeigt die UI einen Hinweis.
 */
import { create } from 'zustand';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  deferred: BeforeInstallPromptEvent | null;
  installed: boolean;
  install: () => Promise<boolean>;
}

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export const useInstallStore = create<InstallState>((set, get) => ({
  deferred: null,
  installed: isStandalone(),
  install: async () => {
    const e = get().deferred;
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    set({ deferred: null });
    return outcome === 'accepted';
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // eigenen Button statt Mini-Infoleiste
    useInstallStore.setState({ deferred: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstallStore.setState({ deferred: null, installed: true }));
}

export const isIos = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
