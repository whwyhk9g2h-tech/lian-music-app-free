import { beforeEach, describe, expect, it } from 'vitest';
import { usePlayerStore } from './playerStore';
import { useToastStore } from './toastStore';
import { emptyQueue } from '@/player/queue';
import { fakeTracks } from '@/test/fixtures';

const st = () => usePlayerStore.getState();
const curTitle = () => st().items[st().index]?.track.title ?? null;

beforeEach(() => {
  usePlayerStore.setState({ ...emptyQueue(), isPlaying: false, currentTime: 0, duration: 0, errorStreak: 0, seekRequest: null, volume: 0.8, muted: false });
  useToastStore.setState({ toasts: [] });
});

describe('playerStore', () => {
  it('playTracks lädt die Queue und startet die Wiedergabe', () => {
    st().playTracks(fakeTracks(3), 1);
    expect(curTitle()).toBe('Track 2');
    expect(st().isPlaying).toBe(true);
    expect(st().duration).toBe(102);
  });

  it('play ohne Queue tut nichts', () => {
    st().play();
    expect(st().isPlaying).toBe(false);
  });

  it('next am Ende stoppt die Wiedergabe', () => {
    st().playTracks(fakeTracks(2), 1);
    st().next();
    expect(st().isPlaying).toBe(false);
    expect(st().seekRequest).toEqual({ time: 0 });
  });

  it('Repeat "einer": Titelende startet denselben Titel neu', () => {
    st().playTracks(fakeTracks(3), 0);
    st().cycleRepeat();
    st().cycleRepeat();
    expect(st().repeat).toBe('one');
    const uid = st().items[0].uid;
    st().setProgress(50);
    st().onEnded();
    expect(st().items[st().index].uid).toBe(uid);
    expect(st().seekRequest).toEqual({ time: 0 });
    expect(st().isPlaying).toBe(true);
  });

  it('Titelende geht automatisch zum nächsten Titel', () => {
    st().playTracks(fakeTracks(3), 0);
    st().onEnded();
    expect(curTitle()).toBe('Track 2');
    expect(st().isPlaying).toBe(true);
  });

  it('prev nach mehr als 3 s springt an den Anfang', () => {
    st().playTracks(fakeTracks(3), 1);
    st().setProgress(42);
    st().prev();
    expect(curTitle()).toBe('Track 2');
    expect(st().seekRequest).toEqual({ time: 0 });
  });

  it('seek wird auf die Titellänge begrenzt', () => {
    st().playTracks(fakeTracks(1));
    st().seek(9999);
    expect(st().currentTime).toBe(101);
    st().seekBy(-500);
    expect(st().currentTime).toBe(0);
  });

  it('defekter Titel: Meldung und Sprung zum nächsten', () => {
    st().playTracks(fakeTracks(3), 0);
    st().onTrackError();
    expect(curTitle()).toBe('Track 2');
    expect(st().isPlaying).toBe(true);
    expect(useToastStore.getState().toasts[0].kind).toBe('error');
  });

  it('überspringt defekte Titel auch bei Repeat "einer"', () => {
    st().playTracks(fakeTracks(3), 0);
    usePlayerStore.setState({ repeat: 'one' });
    st().onTrackError();
    expect(curTitle()).toBe('Track 2');
  });

  it('stoppt, wenn alle Titel defekt sind (keine Endlosschleife)', () => {
    st().playTracks(fakeTracks(3), 0);
    usePlayerStore.setState({ repeat: 'all' });
    st().onTrackError();
    st().onTrackError();
    st().onTrackError();
    expect(st().isPlaying).toBe(false);
  });

  it('erfolgreiche Wiedergabe setzt den Fehlerzähler zurück', () => {
    st().playTracks(fakeTracks(3), 0);
    st().onTrackError();
    st().onPlaybackStarted();
    expect(st().errorStreak).toBe(0);
  });

  it('Lautstärke wird begrenzt, Stumm-Umschaltung funktioniert', () => {
    st().setVolume(1.7);
    expect(st().volume).toBe(1);
    st().toggleMute();
    expect(st().muted).toBe(true);
    st().setVolume(0);
    st().toggleMute();
    expect(st().muted).toBe(false);
    expect(st().volume).toBe(0.5);
  });

  it('addToQueue bei leerer Queue macht den Titel aktuell, ohne abzuspielen', () => {
    st().addToQueue(fakeTracks(1));
    expect(curTitle()).toBe('Track 1');
    expect(st().isPlaying).toBe(false);
  });

  it('Live-Streams: kein Spulen, "Zurück" wechselt immer zum vorherigen Sender', () => {
    const stations = fakeTracks(3).map((t) => ({ ...t, live: true, duration: 0 }));
    st().playTracks(stations, 1);
    st().setProgress(120);
    st().seek(10);
    st().seekBy(5);
    expect(st().seekRequest).toBeNull();
    st().prev();
    expect(curTitle()).toBe('Track 1');
  });

  it('Equalizer: Bänder begrenzen, Voreinstellungen, Einschalten beim Verstellen', () => {
    usePlayerStore.setState({ eqEnabled: false, eq: { bass: 0, mid: 0, treble: 0 } });
    st().setEqBand('bass', 30);
    expect(st().eq.bass).toBe(12);
    expect(st().eqEnabled).toBe(true);
    st().setEqBand('treble', -7.6);
    expect(st().eq.treble).toBe(-8);
    st().applyEqPreset('vocal');
    expect(st().eq).toEqual({ bass: -2, mid: 5, treble: 2 });
    st().toggleEq(false);
    st().applyEqPreset('flat');
    expect(st().eqEnabled).toBe(false);
  });

  it('Entfernen des letzten Titels stoppt die Wiedergabe', () => {
    st().playTracks(fakeTracks(1));
    st().removeFromQueue(0);
    expect(st().index).toBe(-1);
    expect(st().isPlaying).toBe(false);
  });
});
