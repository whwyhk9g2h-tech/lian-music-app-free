/** Registriert alle Quellen. Einmal beim App-Start importieren. Reihenfolge = Reihenfolge auf der Startseite. */
import { registerProvider } from './registry';
import { youtubeProvider } from './youtube';
import { localProvider } from './local';
import { radioProvider } from './radio';

registerProvider(youtubeProvider);
registerProvider(radioProvider);
registerProvider(localProvider);

export * from './registry';
