const ext = 'text-ember-400 underline hover:text-ember-500';

/** Abschnitt "Musikquellen & Lizenzen" der Über-Seite. */
export function SourcesText() {
  return (
    <>
      <p>
        <strong className="text-mist-100">YouTube:</strong> Songs werden über den{' '}
        <a href="https://developers.google.com/youtube/iframe_api_reference" target="_blank" rel="noopener noreferrer" className={ext}>
          offiziellen YouTube-Player
        </a>{' '}
        abgespielt, gesucht wird über die offizielle YouTube Data API. Deshalb ist bei YouTube-Songs immer das Video sichtbar, die Musik
        stoppt, wenn das Gerät gesperrt wird, und YouTube kann Werbung zeigen. Equalizer, Aufnahme und Offline-Speichern gibt es für
        YouTube-Songs nicht – das erlauben die{' '}
        <a href="https://developers.google.com/youtube/terms/developer-policies" target="_blank" rel="noopener noreferrer" className={ext}>
          YouTube-Richtlinien
        </a>{' '}
        nicht. Es gelten die{' '}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer" className={ext}>
          Nutzungsbedingungen von YouTube
        </a>
        . Die Rechte liegen bei den Künstler:innen und Rechteinhabern.
      </p>
      <p>
        <strong className="text-mist-100">Radio:</strong> Das Senderverzeichnis stammt von{' '}
        <a href="https://www.radio-browser.info" target="_blank" rel="noopener noreferrer" className={ext}>
          radio-browser.info
        </a>
        , einer freien, von der Community gepflegten Datenbank. Tonfluss spielt die öffentlichen Live-Streams der Sender direkt von deren
        eigenen Servern ab. Die Rechte an den Programmen liegen bei den jeweiligen Sendern. Aufnahmen sind nur für private Zwecke erlaubt.
      </p>
      <p>
        <strong className="text-mist-100">Eigene Dateien:</strong> Werden nur in deinem Browser gespeichert und abgespielt. Bitte füge nur
        Musik hinzu, die du besitzt oder nutzen darfst.
      </p>
    </>
  );
}

/** Datenschutz-Hinweis zu externen Diensten. */
export function PrivacyServices() {
  return (
    <li>
      Für Suche und Musik nutzt die App YouTube (Suche über den eigenen Server der App, Wiedergabe im YouTube-Player direkt von YouTube) und
      Radio Browser (api.radio-browser.info); Radiosender werden direkt von den Servern der Sender gestreamt. Dabei werden Suchbegriffe und deine
      IP-Adresse an diese Dienste übertragen, und YouTube kann im Player Cookies setzen. Es gelten deren Datenschutzerklärungen, z.B. die{' '}
      <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className={ext}>
        Datenschutzerklärung von Google
      </a>
      .
    </li>
  );
}
