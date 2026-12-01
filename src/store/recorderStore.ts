import { create } from 'zustand';

/** Zustand der Radio-Aufnahme. Die eigentliche Aufnahme steuert player/recorder.ts. */
interface RecorderState {
  /** true = Aufnahme angefordert/läuft → die Engine schaltet auf die Effekt-Kette */
  active: boolean;
  /** 'starting' bis der Stream über die Effekt-Kette läuft */
  phase: 'idle' | 'starting' | 'recording' | 'saving';
  startedAt: number | null;
  stationTitle: string | null;
  bytes: number;
}

export const useRecorderStore = create<RecorderState>(() => ({
  active: false,
  phase: 'idle',
  startedAt: null,
  stationTitle: null,
  bytes: 0,
}));
