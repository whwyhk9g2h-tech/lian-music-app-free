import { describe, expect, it } from 'vitest';
import { extensionFor, pickMimeType, recordingTitle, safeFileName } from './recorder';

describe('Aufnahme-Hilfsfunktionen', () => {
  it('wählt das erste unterstützte Format', () => {
    expect(pickMimeType((m) => m.startsWith('audio/webm'))).toBe('audio/webm;codecs=opus');
    expect(pickMimeType((m) => m.startsWith('audio/mp4'))).toBe('audio/mp4;codecs=mp4a.40.2'); // Safari
    expect(pickMimeType(() => false)).toBeNull();
  });

  it('passende Dateiendung', () => {
    expect(extensionFor('audio/webm;codecs=opus')).toBe('webm');
    expect(extensionFor('audio/mp4')).toBe('m4a');
    expect(extensionFor('audio/ogg;codecs=opus')).toBe('ogg');
  });

  it('Titel mit Sender, Datum und Uhrzeit', () => {
    expect(recordingTitle('SWR3', new Date(2026, 11, 1, 9, 5))).toBe('SWR3 – 01.12.2026 09:05');
  });

  it('Dateinamen ohne verbotene Zeichen', () => {
    expect(safeFileName('Radio 7: Hits/Charts? – 01.12.2026 09:05', 'webm')).toBe('Radio 7- Hits-Charts- – 01.12.2026 09-05.webm');
  });
});
