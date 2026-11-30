import { useNavigate } from 'react-router-dom';
import Icon from '@/components/ui/Icon';
import { useLocalStore } from '@/store/localStore';
import { useWindowFileDrop } from './useFileDrop';

/** Dateien irgendwo auf die App ziehen → Import in "Lokale Dateien". */
export default function FileDropOverlay() {
  const navigate = useNavigate();
  const active = useWindowFileDrop(async (files) => {
    const result = await useLocalStore.getState().addFiles(files);
    if (result?.imported.length) navigate('/library/local');
  });
  if (!active) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink-950/80 p-6 backdrop-blur-sm" aria-hidden="true">
      <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-ember-500 px-12 py-10 text-center">
        <Icon name="music" size={40} className="text-ember-500" />
        <p className="text-xl font-bold">Dateien hier ablegen</p>
        <p className="text-sm text-mist-300">MP3, M4A, FLAC, OGG, WAV … werden auf diesem Gerät gespeichert.</p>
      </div>
    </div>
  );
}
