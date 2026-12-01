import { useEffect, useRef, useState } from 'react';
import DetailHeader, { PlayAllButton } from '@/components/music/DetailHeader';
import TrackList from '@/components/music/TrackList';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Icon from '@/components/ui/Icon';
import { RowSkeletons } from '@/components/ui/Skeletons';
import { AUDIO_EXTENSIONS } from '@/providers/local/metadata';
import { saveLocalFileToDevice, useLocalStore } from '@/store/localStore';
import { toast } from '@/store/toastStore';
import { useDocumentTitle } from '@/lib/hooks';
import { formatTime } from '@/lib/format';
import type { Track } from '@/types/music';

const ACCEPT = ['audio/*', ...AUDIO_EXTENSIONS.map((e) => `.${e}`)].join(',');

function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
  return `${(n / 1024 ** 3).toFixed(2).replace('.', ',')} GB`;
}

function useStorageEstimate(dep: unknown) {
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setEst({ usage: e.usage ?? 0, quota: e.quota ?? 0 }), () => {});
  }, [dep]);
  return est;
}

export default function LocalFilesPage() {
  useDocumentTitle('Lokale Dateien');
  const { tracks, items, loaded, error, progress } = useLocalStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [toDelete, setToDelete] = useState<Track | null>(null);
  const storage = useStorageEstimate(items.length);
  const total = tracks.reduce((s, t) => s + t.duration, 0);
  const bytes = items.reduce((s, m) => s + m.size, 0);

  const pick = () => inputRef.current?.click();

  return (
    <div className="space-y-8">
      <DetailHeader
        kind="Auf diesem Gerät"
        title="Lokale Dateien"
        art={
          <div className="grid size-48 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-ember-500 to-ink-700 text-ink-950 shadow-2xl md:size-56" aria-hidden="true">
            <Icon name="music" size={72} />
          </div>
        }
        meta={`${tracks.length} Titel${tracks.length ? `, ${formatTime(total)} · ${formatBytes(bytes)}` : ''}`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <PlayAllButton tracks={tracks} label="Lokale Dateien" />
        <button
          type="button"
          onClick={pick}
          disabled={!!progress}
          className="ml-2 flex items-center gap-2 rounded-full bg-mist-100 px-5 py-2.5 text-sm font-semibold text-ink-950 transition-transform hover:scale-105 disabled:opacity-50"
        >
          <Icon name="plus" size={16} /> Dateien hinzufügen
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (files.length) void useLocalStore.getState().addFiles(files);
          }}
        />
        {storage && storage.quota > 0 && (
          <span className="text-xs text-mist-500">
            Browser-Speicher: {formatBytes(storage.usage)} von {formatBytes(storage.quota)} belegt
          </span>
        )}
      </div>

      {progress && (
        <div role="status" className="rounded-lg bg-ink-900 p-4">
          <p className="text-sm">
            Importiere {Math.min(progress.done + 1, progress.total)} von {progress.total} …
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-700">
            <div className="h-full bg-ember-500 transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
          </div>
        </div>
      )}

      {error ? (
        <p role="alert" className="rounded-lg border border-ink-600 bg-ink-900 p-4 text-sm text-mist-300">
          {error}
        </p>
      ) : !loaded ? (
        <RowSkeletons count={4} />
      ) : tracks.length ? (
        <TrackList
          tracks={tracks}
          label="Lokale Dateien"
          menuExtra={(t) => [
            {
              label: 'Als Datei speichern',
              onSelect: () => {
                void saveLocalFileToDevice(t.id.slice('local:'.length)).then((ok) => !ok && toast('Datei nicht gefunden.', 'error'));
              },
            },
            { label: 'Vom Gerät löschen', danger: true, onSelect: () => setToDelete(t) },
          ]}
        />
      ) : (
        <button
          type="button"
          onClick={pick}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-ink-600 p-10 text-center transition-colors hover:border-ember-500 hover:bg-ink-900/50"
        >
          <Icon name="music" size={32} className="text-mist-500" />
          <span className="font-semibold">Eigene Musik hinzufügen</span>
          <span className="max-w-md text-sm text-mist-500">
            Klicke hier oder ziehe Audiodateien (MP3, M4A, FLAC, OGG, WAV …) irgendwo auf die App. Sie bleiben nur in diesem Browser auf
            deinem Gerät und werden nirgendwohin hochgeladen.
          </span>
        </button>
      )}

      <p className="text-xs text-mist-500">
        Hinweis: Die Dateien liegen in der IndexedDB dieses Browsers. Wenn du die Website-Daten löschst, sind sie weg. Bitte nur Musik
        hinzufügen, die du besitzt oder nutzen darfst.
      </p>

      <ConfirmDialog
        open={toDelete !== null}
        title="Vom Gerät löschen?"
        message={toDelete ? `„${toDelete.title}“ wird aus dem Browser-Speicher entfernt, auch aus Playlists, Lieblingssongs und Verlauf.` : ''}
        confirmLabel="Löschen"
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const t = toDelete;
          setToDelete(null);
          if (t) void useLocalStore.getState().remove(t.id.slice('local:'.length));
        }}
      />
    </div>
  );
}
