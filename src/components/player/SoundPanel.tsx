import type { CSSProperties } from 'react';
import { EQ_LIMIT, EQ_PRESETS, usePlayerStore, type EqPresetId, type EqSettings } from '@/store/playerStore';
import { webAudioSupported } from '@/player/audioGraph';

const BANDS: { id: keyof EqSettings; label: string; hint: string }[] = [
  { id: 'bass', label: 'Bass', hint: 'Tiefen, ca. 150 Hz' },
  { id: 'mid', label: 'Mitten', hint: 'Stimmen, ca. 1 kHz' },
  { id: 'treble', label: 'Höhen', hint: 'Brillanz, ca. 4,5 kHz' },
];

/** Equalizer mit drei Bändern (Bass, Mitten, Höhen) und Voreinstellungen. */
export default function SoundPanel() {
  const enabled = usePlayerStore((s) => s.eqEnabled);
  const eq = usePlayerStore((s) => s.eq);
  const fxUnavailable = usePlayerStore((s) => s.fxUnavailable);
  const isYouTube = usePlayerStore((s) => s.items[s.index]?.track.provider === 'youtube');
  const { toggleEq, setEqBand, applyEqPreset } = usePlayerStore.getState();
  const supported = webAudioSupported();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span id="eq-label" className="text-sm font-semibold">
          Equalizer
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="eq-label"
          disabled={!supported}
          onClick={() => toggleEq()}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40 ${enabled ? 'bg-ember-500' : 'bg-ink-600'}`}
        >
          <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>

      {!supported && <p className="text-xs text-mist-500">Dein Browser unterstützt keinen Equalizer (Web Audio).</p>}
      {supported && enabled && fxUnavailable && isYouTube && (
        <p className="rounded-md bg-ink-700/60 px-2 py-1.5 text-xs text-mist-300">
          YouTube-Titel laufen im offiziellen YouTube-Player. Dessen Ton darf die App nicht verändern – der Equalizer wirkt nur bei Radio und eigenen Dateien.
        </p>
      )}
      {supported && enabled && fxUnavailable && !isYouTube && (
        <p className="rounded-md bg-amber-500/10 px-2 py-1.5 text-xs text-amber-200">
          Für diesen Titel nicht verfügbar: Die Quelle erlaubt keinen Zugriff aus dem Browser. Er spielt ohne Equalizer.
        </p>
      )}

      <div className={`space-y-2.5 ${enabled ? '' : 'opacity-50'}`}>
        {BANDS.map((b) => {
          const v = eq[b.id];
          const pct = ((v + EQ_LIMIT) / (EQ_LIMIT * 2)) * 100;
          return (
            <label key={b.id} className="block">
              <span className="flex items-baseline justify-between text-xs">
                <span className="font-medium text-mist-100" title={b.hint}>
                  {b.label}
                </span>
                <span className="tabular-nums text-mist-500">
                  {v > 0 ? '+' : ''}
                  {v} dB
                </span>
              </span>
              <input
                type="range"
                className="range w-full"
                min={-EQ_LIMIT}
                max={EQ_LIMIT}
                step={1}
                value={v}
                disabled={!supported}
                aria-label={`${b.label} (${b.hint})`}
                aria-valuetext={`${v > 0 ? 'plus ' : v < 0 ? 'minus ' : ''}${Math.abs(v)} Dezibel`}
                style={{ '--fill': `${pct}%` } as CSSProperties}
                onChange={(e) => setEqBand(b.id, Number(e.target.value))}
              />
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Voreinstellungen">
        {(Object.keys(EQ_PRESETS) as EqPresetId[]).map((id) => {
          const p = EQ_PRESETS[id].eq;
          const active = enabled && p.bass === eq.bass && p.mid === eq.mid && p.treble === eq.treble;
          return (
            <button
              key={id}
              type="button"
              disabled={!supported}
              aria-pressed={active}
              onClick={() => applyEqPreset(id)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
                active ? 'bg-ember-500 text-ink-950' : 'bg-ink-700 text-mist-300 hover:bg-ink-600 hover:text-mist-100'
              }`}
            >
              {EQ_PRESETS[id].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
