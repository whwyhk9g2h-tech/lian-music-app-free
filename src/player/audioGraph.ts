/**
 * Gemeinsamer Zustand der Web-Audio-Kette (von der Audio-Engine befüllt, vom Recorder gelesen).
 * Kette: Audio-Element → Bass → Mitten → Höhen ─┬→ Aufnahme-Abgriff (MediaStream)
 *                                                └→ Lautstärke → Lautsprecher
 */
export const fxGraph: {
  /** Abgriff für die Aufnahme (mit EQ, ohne Lautstärkeregler) */
  stream: MediaStream | null;
  /** true, solange gerade das Effekt-Element spielt */
  active: boolean;
} = { stream: null, active: false };

export function webAudioSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) === 'function';
}

/** Filter-Einstellungen der drei Bänder. */
export const EQ_BANDS = {
  bass: { type: 'lowshelf' as BiquadFilterType, frequency: 150 },
  mid: { type: 'peaking' as BiquadFilterType, frequency: 1000, Q: 0.9 },
  treble: { type: 'highshelf' as BiquadFilterType, frequency: 4500 },
};
