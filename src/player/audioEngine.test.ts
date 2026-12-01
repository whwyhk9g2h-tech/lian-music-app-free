import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startAudioEngine } from './audioEngine';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useToastStore } from '@/store/toastStore';
import { emptyQueue } from './queue';
import { fakeTracks } from '@/test/fixtures';
import '@/providers'; // registriert die Demo-Quelle (fakeTracks nutzen provider "demo")

/** Minimales HTMLAudioElement für Tests: speichert Zustand und feuert Ereignisse auf Wunsch. */
class FakeAudio extends EventTarget {
  srcAttr: string | null = null;
  paused = true;
  ended = false;
  currentTime = 0;
  duration = NaN;
  volume = 1;
  muted = false;
  preload = '';
  crossOrigin: string | null = null;
  error: { code: number } | null = null;
  playCalls = 0;
  get src() {
    return this.srcAttr ?? '';
  }
  set src(v: string) {
    this.srcAttr = v;
    this.paused = true;
    this.ended = false;
  }
  getAttribute(name: string) {
    return name === 'src' ? this.srcAttr : null;
  }
  removeAttribute(name: string) {
    if (name === 'src') this.srcAttr = null;
  }
  load() {}
  play() {
    this.playCalls += 1;
    this.paused = false;
    this.emit('play');
    this.emit('playing');
    return Promise.resolve();
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.emit('pause');
  }
  emit(type: string) {
    this.dispatchEvent(new Event(type));
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const st = () => usePlayerStore.getState();

let audio: FakeAudio;
let stop: () => void;

beforeEach(() => {
  usePlayerStore.setState({ ...emptyQueue(), isPlaying: false, currentTime: 0, duration: 0, errorStreak: 0, seekRequest: null, volume: 0.8, muted: false });
  useLibraryStore.setState({ tracks: {}, liked: [], playlists: [], history: [] });
  useToastStore.setState({ toasts: [] });
  // Die Engine erzeugt zwei Elemente (normal + Effekte). Ohne Web Audio (Node) bleibt das erste aktiv.
  const created: FakeAudio[] = [];
  stop = startAudioEngine(() => {
    const a = new FakeAudio();
    created.push(a);
    return a as unknown as HTMLAudioElement;
  });
  audio = created[0];
  expect(created[1].crossOrigin).toBe('anonymous');
});
afterEach(() => stop());

describe('Audio-Engine', () => {
  it('lädt den aktuellen Titel und spielt ihn ab', async () => {
    st().playTracks(fakeTracks(2), 0);
    await flush();
    expect(audio.src).toBe('/t1.wav');
    expect(audio.playCalls).toBe(1);
    expect(st().buffering).toBe(false);
  });

  it('überträgt Lautstärke, Stumm und Seek', async () => {
    st().playTracks(fakeTracks(1), 0);
    await flush();
    st().setVolume(0.3);
    st().toggleMute();
    st().seek(42);
    expect(audio.volume).toBeCloseTo(0.3);
    expect(audio.muted).toBe(true);
    expect(audio.currentTime).toBe(42);
  });

  it('meldet Fortschritt und Dauer an den Store', async () => {
    st().playTracks(fakeTracks(1), 0);
    await flush();
    audio.duration = 200;
    audio.emit('durationchange');
    audio.currentTime = 12.5;
    audio.emit('timeupdate');
    expect(st().duration).toBe(200);
    expect(st().currentTime).toBe(12.5);
  });

  it('spielt am Titelende automatisch den nächsten Titel', async () => {
    st().playTracks(fakeTracks(2), 0);
    await flush();
    audio.ended = true;
    audio.emit('ended');
    await flush();
    expect(audio.src).toBe('/t2.wav');
    expect(st().items[st().index].track.title).toBe('Track 2');
  });

  it('springt bei einem defekten Titel zum nächsten und zeigt eine Meldung', async () => {
    st().playTracks(fakeTracks(3), 0);
    await flush();
    audio.error = { code: 4 };
    audio.emit('error');
    await flush();
    expect(audio.src).toBe('/t2.wav');
    expect(useToastStore.getState().toasts[0].message).toContain('Format nicht unterstützt');
  });

  it('Pause von außen (z.B. Kopfhörer abgezogen) wird übernommen', async () => {
    st().playTracks(fakeTracks(1), 0);
    await flush();
    audio.pause();
    expect(st().isPlaying).toBe(false);
  });

  it('trägt gespielte Titel einmal in den Verlauf ein', async () => {
    st().playTracks(fakeTracks(2), 1);
    await flush();
    audio.emit('playing'); // erneutes "playing" (z.B. nach Puffern) zählt nicht doppelt
    expect(useLibraryStore.getState().history.map((h) => h.id)).toEqual(['demo:t2']);
  });

  it('leert die Quelle, wenn die Queue leer wird', async () => {
    st().playTracks(fakeTracks(1), 0);
    await flush();
    st().removeFromQueue(0);
    await flush();
    expect(audio.getAttribute('src')).toBeNull();
  });
});
