/** Hinweis, wenn kein Jamendo-Key konfiguriert ist. */
export default function SetupNotice() {
  return (
    <section className="rounded-xl border border-dusk-500/40 bg-gradient-to-br from-dusk-500/15 to-ember-500/10 p-6">
      <h2 className="text-lg font-bold">Jamendo verbinden</h2>
      <p className="mt-2 max-w-prose text-sm text-mist-300">
        Für tausende freie Creative-Commons-Titel brauchst du eine kostenlose Jamendo Client-ID. Registriere eine App auf{' '}
        <a href="https://devportal.jamendo.com/" target="_blank" rel="noopener noreferrer" className="text-ember-400 underline hover:text-ember-500">
          devportal.jamendo.com
        </a>
        , trage die ID als <code className="rounded bg-ink-800 px-1.5 py-0.5 text-xs">VITE_JAMENDO_CLIENT_ID</code> in die Datei{' '}
        <code className="rounded bg-ink-800 px-1.5 py-0.5 text-xs">.env.local</code> ein und starte die App neu. Bis dahin kannst du die
        Demo-Tracks hören.
      </p>
    </section>
  );
}
