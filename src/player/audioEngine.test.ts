import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startAudioEngine } from './audioEngine';
import { usePlayerStore } from '@/store/playerStore';
import { useLibraryStore } from '@/store/libraryStore';
import { useToastStore } from '@/store/toastStore';
import { emptyQueue } from './queue';
import { fakeTracks } from '@/test/fixtures';
import { registerProvider } from '@/providers';
import { useVideoStore } from '@/store/videoStore';
import type { VideoBackend, VideoHandlers } from './youtubeBackend';
import type { Track } from '@/types/music';

registerProvider({
  id: 'youtube',
  displayName: 'YouTube',
  playback: 'youtube',
  isAvailable: () => true,
  getTrack: async () => null,
  resolveStreamUrl: async () => Promise.reject(new Error('nie als Audio')),
});

/** Fake des YouTube-Players: protokolliert Aufrufe, Handler zum Auslösen von Ereignissen. */
const calls: string[] = [];
let vh: VideoHandlers;
const fakeVideo = (h: VideoHandlers): VideoBackend => {
  vh = h;
  return {
    load: (id, autoplay) => calls.push(`load:${id}:${autoplay}`),
    play: () => calls.push('play'),
    pause: () => calls.push('pause'),
    seek: (t) => calls.push(`seek:${t}`),
    setVolume: (v, m) => calls.push(`vol:${v}:${m}`),
    stop: () => calls.push('stop'),
    destroy: () => calls.push('destroy'),
  };
};
const ytTrack = (n: number): Track => ({ id: `youtube:vid${n}xxxxxxx`, provider: 'youtube', title: `Video ${n}`, artistName: 'K', duration: 100 });

// Test-Quelle: fakeTracks nutzen provider "local" mit fester Audio-Adresse (ohne IndexedDB)
registerProvider({
  id: 'local',
  displayName: 'Test',
  isAvailable: () => true,
  getTrack: async () => null,
  resolveStreamUrl: async (t) => t.streamUrl ?? '',
});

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
  }, fakeVideo);
  calls.length = 0;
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
    expect(useLibraryStore.getState().history.map((h) => h.id)).toEqual(['local:t2']);
  });

  it('leert die Quelle, wenn die Queue leer wird', async () => {
    st().playTracks(fakeTracks(1), 0);
    await flush();
    st().removeFromQueue(0);
    await flush();
    expect(audio.getAttribute('src')).toBeNull();
  });
});

describe('YouTube-Titel', () => {
  it('laufen über den YouTube-Player statt über Audio, Effekte gesperrt', async () => {
    st().playTracks([ytTrack(1)], 0);
    await flush();
    expect(calls).toContain('load:vid1xxxxxxx:true');
    expect(audio.getAttribute('src')).toBeNull();
    expect(useVideoStore.getState().active).toBe(true);
    expect(st().fxUnavailable).toBe(true);
  });

  it('Steuerung wird an den Player weitergegeben', async () => {
    st().playTracks([ytTrack(1)], 0);
    await flush();
    st().togglePlay();
    st().togglePlay();
    st().seek(30);
    st().setVolume(0.5);
    // nach seek folgt "play", weil die Wiedergabe läuft
    expect(calls.slice(-5)).toEqual(['pause', 'play', 'seek:30', 'play', 'vol:0.5:false']);
  });

  it('Player-Ereignisse aktualisieren den Store, Ende → nächster Titel', async () => {
    st().playTracks([ytTrack(1), ytTrack(2)], 0);
    await flush();
    vh.onState('playing');
    vh.onProgress(12, 180);
    expect(st().currentTime).toBe(12);
    expect(st().duration).toBe(180);
    expect(useLibraryStore.getState().history.map((h) => h.id)).toEqual(['youtube:vid1xxxxxxx']);
    vh.onState('ended');
    await flush();
    expect(calls.at(-1)).toBe('load:vid2xxxxxxx:true');
  });

  it('Pause im Video (oder Schließen) wird übernommen, Fehler → nächster Titel', async () => {
    st().playTracks([ytTrack(1), ytTrack(2)], 0);
    await flush();
    vh.onState('playing');
    vh.onState('paused');
    expect(st().isPlaying).toBe(false);
    vh.onError('Der Rechteinhaber erlaubt dieses Video nicht in anderen Apps');
    await flush();
    expect(useToastStore.getState().toasts[0].message).toContain('Rechteinhaber');
    expect(calls.at(-1)).toBe('load:vid2xxxxxxx:true');
  });

  it('Wechsel zurück zu Audio stoppt das Video', async () => {
    st().playTracks([ytTrack(1), ...fakeTracks(1)], 0);
    await flush();
    st().next();
    await flush();
    expect(calls).toContain('stop');
    expect(audio.src).toBe('/t1.wav');
    expect(useVideoStore.getState().active).toBe(false);
  });
});
