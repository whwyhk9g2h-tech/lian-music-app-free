import type { ReactNode } from 'react';
import Logo from '@/components/ui/Logo';
import { PrivacyServices, SourcesText } from './about-sources';
import { useDocumentTitle } from '@/lib/hooks';


function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-mist-300">{children}</div>
    </section>
  );
}

const shortcuts: [string, string][] = [
  ['Leertaste', 'Play / Pause'],
  ['← / →', '5 Sekunden zurück / vor'],
  ['Shift + ← / →', 'Vorheriger / nächster Titel'],
  ['↑ / ↓', 'Lautstärke'],
  ['M', 'Stumm an / aus'],
  ['Esc', 'Warteschlange, Menü oder Vollbild-Player schließen'],
];

export default function AboutPage() {
  useDocumentTitle('Über & Lizenzen');
  return (
    <article className="max-w-3xl space-y-10">
      <header className="space-y-3">
        <Logo size={40} />
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Über Tonfluss</h1>
        <p className="text-mist-300">
          Tonfluss ist ein kostenloser Musik-Player: Songs über YouTube, zehntausende Radiosender und deine eigenen
          Audiodateien. Ohne Konto und ohne eigene Werbung oder Tracking. (YouTube kann im eigenen Player Werbung zeigen.)
        </p>
      </header>

      <Section id="about-sources" title="Musikquellen & Lizenzen">
        <SourcesText />
      </Section>

      <Section id="about-privacy" title="Datenschutz">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Kein Konto. Die App selbst setzt keine Cookies und nutzt keine Analyse- oder Werbedienste.</li>
          <li>
            Likes, Playlists, Verlauf und Einstellungen liegen im <em>localStorage</em>, eigene Audiodateien in der <em>IndexedDB</em>{' '}
            deines Browsers. Sie verlassen dein Gerät nicht.
          </li>
          <PrivacyServices />
          <li>Löschst du die Website-Daten im Browser, sind Bibliothek und lokale Dateien weg.</li>
        </ul>
      </Section>

      <Section id="about-keys" title="Tastenkürzel">
        <table className="w-full max-w-md text-left">
          <tbody>
            {shortcuts.map(([k, v]) => (
              <tr key={k} className="border-b border-ink-700 last:border-0">
                <th scope="row" className="py-2 pr-4 font-normal">
                  <kbd className="rounded border border-ink-600 bg-ink-800 px-1.5 py-0.5 font-mono text-xs text-mist-100">{k}</kbd>
                </th>
                <td className="py-2">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section id="about-tech" title="Technik">
        <p>
          React, TypeScript, Vite, Tailwind CSS, Zustand, @dnd-kit, music-metadata und Workbox (vite-plugin-pwa). Installierbar als
          Progressive Web App; App, Radio-Aufnahmen und eigene Dateien funktionieren offline.
        </p>
      </Section>
    </article>
  );
}
