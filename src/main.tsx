import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './providers';
import App from './App';
import { usePlayerStore } from './store/playerStore';
import { useLibraryStore } from './store/libraryStore';
import { useLocalStore } from './store/localStore';
import { useOfflineStore } from './store/offlineStore';
import { fxGraph } from './player/audioGraph';
import '@fontsource-variable/space-grotesk/wght.css';
import './index.css';

// Nur in der Entwicklung: Stores für Debugging in der Konsole verfügbar machen.
if (import.meta.env.DEV) Object.assign(window, { __player: usePlayerStore, __library: useLibraryStore, __local: useLocalStore, __fx: fxGraph, __offline: useOfflineStore });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
