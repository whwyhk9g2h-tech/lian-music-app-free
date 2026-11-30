/** Kleine animierte Balken als "läuft gerade"-Anzeige. */
export default function Equalizer({ playing = true }: { playing?: boolean }) {
  return (
    <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
      {[0, 0.2, 0.4].map((delay) => (
        <span
          key={delay}
          className={`w-[3px] origin-bottom rounded-sm bg-ember-500 ${playing ? 'animate-eq' : 'scale-y-50'}`}
          style={{ height: '100%', animationDelay: `${delay}s` }}
        />
      ))}
    </span>
  );
}
