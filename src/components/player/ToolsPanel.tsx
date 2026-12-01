import SoundPanel from './SoundPanel';
import RecorderPanel from './RecorderPanel';

/** "Klang & Aufnahme": Equalizer und Radio-Aufnahme – im Seitenmenü und im Vollbild-Player. */
export default function ToolsPanel({ className = '' }: { className?: string }) {
  return (
    <div className={`space-y-5 ${className}`}>
      <SoundPanel />
      <div className="border-t border-ink-700" />
      <RecorderPanel />
    </div>
  );
}
