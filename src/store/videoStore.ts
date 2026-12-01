import { create } from 'zustand';

interface VideoState {
  /** aktueller Titel läuft über den YouTube-Player */
  active: boolean;
  /** Nutzer hat das Video-Fenster geschlossen (Wiedergabe ist dann pausiert) */
  closed: boolean;
  setActive: (active: boolean) => void;
  setClosed: (closed: boolean) => void;
}

export const useVideoStore = create<VideoState>((set, get) => ({
  active: false,
  closed: false,
  setActive: (active) => {
    if (get().active !== active) set({ active });
  },
  setClosed: (closed) => {
    if (get().closed !== closed) set({ closed });
  },
}));
