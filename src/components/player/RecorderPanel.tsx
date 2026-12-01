import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import { formatTime } from '@/lib/format';
import { recordingSupported, startRecording, stopRecording } from '@/player/recorder';
import { selectCurrent, usePlayerStore } from '@/store/playerStore';
import { useRecorderStore } from '@/store/recorderStore';

function formatMb(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/** Aufnahme des laufenden Radiosenders (private Nutzung). */
export default function RecorderPanel() {
  const current = usePlayerStore(selectCurrent);
  const fxUnavailable = usePlayerStore((s) => s.fxUnavailable);
  const { phase, startedAt, stationTitle, bytes } = useRecorderStore();
  const [now, setNow] = useState(Date.now());
  const supported = recordingSupported();
  const isLive = !!current?.track.live;

  useEffect(() => {
    if (phase !== 'recording') return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [phase]);

  const recording = phase === 'recording';
  const busy = phase === 'starting' || phase === 'saving';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">Aufnahme</span>
        {recording && (
          <span className="flex items-center gap-1.5 text-xs font-bold text-red-300" role="status">
            <span className="size-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
            REC {formatTime((now - (startedAt ?? now)) / 1000)}
          </span>
        )}
      </div>

      {recording || busy ? (
        <div className="space-y-2">
          <p className="truncate text-xs text-mist-300">
            {phase === 'starting' ? 'Verbinde …' : phase === 'saving' ? 'Speichere …' : `${stationTitle} · ${formatMb(bytes)}`}
          </p>
          <button
            type="button"
            onClick={() => void stopRecording()}
            disabled={phase === 'saving'}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-mist-100 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-white disabled:opacity-50"
          >
            <Icon name="stop" size={14} fill="currentColor" /> {phase === 'starting' ? 'Abbrechen' : 'Stopp & speichern'}
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => void startRecording()}
            disabled={!supported || !isLive || fxUnavailable}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-red-500 px-4 py-2 text-sm font-semibold text-white hover:bg-red-400 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-mist-500"
          >
            <Icon name="record" size={14} fill="currentColor" /> Sender aufnehmen
          </button>
          <p className="text-xs text-mist-500">
            {!supported
              ? 'Dein Browser unterstützt keine Aufnahmen.'
              : !isLive
                ? 'Aufnehmen geht nur bei Radiosendern. YouTube-Titel dürfen nicht aufgenommen oder heruntergeladen werden.'
                : fxUnavailable
                  ? 'Dieser Sender erlaubt keine Aufnahme im Browser.'
                  : `Nimmt „${current?.track.title}“ auf.`}
          </p>
        </>
      )}

      <p className="text-[11px] leading-snug text-mist-500">
        Nur für private Zwecke. Aufnahmen nicht weitergeben oder veröffentlichen. Gespeichert unter{' '}
        <Link to="/library/local" className="underline hover:text-mist-100">
          Lokale Dateien
        </Link>
        .
      </p>
    </div>
  );
}
