/** Registriert alle Quellen. Einmal beim App-Start importieren. Reihenfolge = Reihenfolge auf der Startseite. */
import { registerProvider } from './registry';
import { demoProvider } from './demo';
import { audiusProvider } from './audius';
import { jamendoProvider } from './jamendo';
import { localProvider } from './local';

registerProvider(audiusProvider);
registerProvider(jamendoProvider);
registerProvider(demoProvider);
registerProvider(localProvider);

export * from './registry';
