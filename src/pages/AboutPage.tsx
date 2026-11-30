import type { ReactNode } from 'react';
import Logo from '@/components/ui/Logo';
import { jamendoProvider } from '@/providers/jamendo';
import { useDocumentTitle } from '@/lib/hooks';

const ext = 'text-ember-400 underline hover:text-ember-500';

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
          Tonfluss ist ein kostenloser Musik-Player für Musik unabhängiger Künstler:innen (Audius, Jamendo) und deine eigenen
          Audiodateien. Ohne Konto, ohne Werbung, ohne Tracking.
        </p>
      </header>

      <Section id="about-sources" title="Musikquellen & Lizenzen">
        <p>
          <strong className="text-mist-100">Jamendo:</strong> Die Online-Musik stammt von{' '}
          <a href="https://www.jamendo.com" target="_blank" rel="noopener noreferrer" className={ext}>
            Jamendo
          </a>{' '}
          und steht unter{' '}
          <a href="https://creativecommons.org/licenses/?lang=de" target="_blank" rel="noopener noreferrer" className={ext}>
            Creative-Commons-Lizenzen
          </a>
          . Die Rechte bleiben bei den Künstler:innen. Die jeweilige Lizenz (z.B. CC BY-NC-SA 3.0) steht in der Player-Leiste und auf
          Album-, Künstler- und Genreseiten, zusammen mit der Namensnennung und einem Link zur Quelle. Viele Titel sind nur für die
          nicht-kommerzielle Nutzung freigegeben (NC).
          {!jamendoProvider.isAvailable() && ' (In dieser Installation ist Jamendo noch nicht eingerichtet.)'}
        </p>
        <p>
          <strong className="text-mist-100">Audius:</strong> Aktuelle Musik unabhängiger Künstler:innen von{' '}
          <a href="https://audius.co" target="_blank" rel="noopener noreferrer" className={ext}>
            Audius
          </a>
          , abgespielt über die offizielle, öffentliche Audius-Schnittstelle. Diese Titel stehen meist <em>nicht</em> unter
          Creative Commons: Alle Rechte bleiben bei den Künstler:innen, die das Streamen über Audius erlauben. Tonfluss nennt deshalb bei
          jedem Titel die Künstler:in und verlinkt die Originalseite auf Audius. Bezahl- oder gesperrte Titel werden nicht angezeigt,
          heruntergeladen wird nichts.
        </p>
        <p>
          <strong className="text-mist-100">Radio:</strong> Das Senderverzeichnis stammt von{' '}
          <a href="https://www.radio-browser.info" target="_blank" rel="noopener noreferrer" className={ext}>
            radio-browser.info
          </a>
          , einer freien, von der Community gepflegten Datenbank. Tonfluss spielt die öffentlichen Live-Streams der Sender direkt von deren
          eigenen Servern ab, nimmt nichts auf und speichert nichts. Die Rechte an den Programmen liegen bei den jeweiligen Sendern.
        </p>
        <p>
          <strong className="text-mist-100">Demo-Tracks:</strong> „Morgenlicht“, „Neonpuls“ und „Kupferwald“ wurden für Tonfluss
          vollständig synthetisch erzeugt und stehen unter{' '}
          <a href="https://creativecommons.org/publicdomain/zero/1.0/deed.de" target="_blank" rel="noopener noreferrer" className={ext}>
            CC0 1.0
          </a>
          .
        </p>
        <p>
          <strong className="text-mist-100">Eigene Dateien:</strong> Werden nur in deinem Browser gespeichert und abgespielt. Bitte füge
          nur Musik hinzu, die du besitzt oder nutzen darfst.
        </p>
      </Section>

      <Section id="about-privacy" title="Datenschutz">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Kein Konto, keine Cookies, keine Analyse- oder Werbedienste.</li>
          <li>
            Likes, Playlists, Verlauf und Einstellungen liegen im <em>localStorage</em>, eigene Audiodateien in der <em>IndexedDB</em>{' '}
            deines Browsers. Sie verlassen dein Gerät nicht.
          </li>
          <li>
            Für Suche und Musik fragt die App die Schnittstellen von Audius (api.audius.co und deren Content-Server), Radio Browser
            (api.radio-browser.info) sowie – falls eingerichtet – Jamendo (api.jamendo.com) an; Radiosender werden direkt von den Servern der
            Sender gestreamt. Dabei werden Suchbegriffe und deine IP-Adresse an diese Dienste übertragen; es
            gelten deren Datenschutzerklärungen (verlinkt auf{' '}
            <a href="https://audius.co" target="_blank" rel="noopener noreferrer" className={ext}>
              audius.co
            </a>{' '}
            bzw.{' '}
            <a href="https://www.jamendo.com" target="_blank" rel="noopener noreferrer" className={ext}>
              jamendo.com
            </a>
            ).
          </li>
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
          Progressive Web App, App und Demo-Tracks funktionieren offline.
        </p>
      </Section>
    </article>
  );
}
