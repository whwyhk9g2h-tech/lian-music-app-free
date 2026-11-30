/**
 * Erzeugt drei kurze, selbst synthetisierte Demo-Tracks (CC0) als WAV nach public/demo/.
 * Aufruf: node scripts/generate-demo-audio.mjs
 * Deterministisch (Seed), damit die Dateien bei jedem Lauf identisch sind.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 22050;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'demo');

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

function osc(type, p) {
  switch (type) {
    case 'sine':
      return Math.sin(2 * Math.PI * p);
    case 'tri':
      return 1 - 4 * Math.abs(p - 0.5);
    case 'saw': {
      let v = 0;
      for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * p * h) / h;
      return v * 0.55;
    }
    case 'square': {
      let v = 0;
      for (let h = 1; h <= 7; h += 2) v += Math.sin(2 * Math.PI * p * h) / h;
      return v * 0.8;
    }
  }
  return 0;
}

function tone(buf, start, dur, freq, { type = 'sine', gain = 0.2, a = 0.01, d = 0.1, s = 0.7, r = 0.2 } = {}) {
  const i0 = Math.floor(start * SR);
  const total = Math.floor((dur + r) * SR);
  const inc = freq / SR;
  let phase = 0;
  for (let k = 0; k < total; k++) {
    const i = i0 + k;
    if (i >= buf.length) break;
    const t = k / SR;
    let env;
    if (t < a) env = t / a;
    else if (t < a + d) env = 1 - (1 - s) * ((t - a) / d);
    else if (t < dur) env = s;
    else env = s * Math.max(0, 1 - (t - dur) / r);
    buf[i] += osc(type, phase % 1) * env * gain;
    phase += inc;
  }
}

function kick(buf, start, gain = 0.55) {
  const i0 = Math.floor(start * SR);
  let ph = 0;
  for (let k = 0; k < 0.35 * SR; k++) {
    const i = i0 + k;
    if (i >= buf.length) break;
    const t = k / SR;
    ph += (48 + 95 * Math.exp(-t * 32)) / SR;
    buf[i] += Math.sin(2 * Math.PI * ph) * Math.exp(-t * 9) * gain;
  }
}

function noiseHit(buf, start, rnd, { gain = 0.05, decay = 60, len = 0.12, hp = true } = {}) {
  const i0 = Math.floor(start * SR);
  let prev = 0;
  for (let k = 0; k < len * SR; k++) {
    const i = i0 + k;
    if (i >= buf.length) break;
    const n = rnd() * 2 - 1;
    const v = hp ? n - prev : n;
    prev = n;
    buf[i] += v * Math.exp((-k / SR) * decay) * gain;
  }
}

function snare(buf, start, rnd, gain = 0.18) {
  noiseHit(buf, start, rnd, { gain, decay: 18, len: 0.25, hp: false });
  tone(buf, start, 0.05, 185, { gain: gain * 0.6, a: 0.001, d: 0.05, s: 0, r: 0.05 });
}

function pluck(buf, start, freq, rnd, { gain = 0.25, dur = 1.6, damp = 0.996 } = {}) {
  const N = Math.max(2, Math.round(SR / freq));
  const ring = new Float32Array(N).map(() => rnd() * 2 - 1);
  const i0 = Math.floor(start * SR);
  let idx = 0;
  for (let k = 0; k < dur * SR; k++) {
    const i = i0 + k;
    if (i >= buf.length) break;
    const out = ring[idx];
    ring[idx] = damp * 0.5 * (out + ring[(idx + 1) % N]);
    buf[i] += out * gain;
    idx = (idx + 1) % N;
  }
}

function master(buf, { delay = 0.3, feedback = 0.28, lp = 0.35 } = {}) {
  const dl = Math.floor(delay * SR);
  for (let i = dl; i < buf.length; i++) buf[i] += buf[i - dl] * feedback;
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    y += lp * (buf[i] - y);
    buf[i] = y;
  }
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? 0.89 / peak : 1;
  const fadeIn = 0.05 * SR;
  const fadeOut = 2.5 * SR;
  for (let i = 0; i < buf.length; i++) {
    let f = 1;
    if (i < fadeIn) f = i / fadeIn;
    if (i > buf.length - fadeOut) f = Math.min(f, (buf.length - i) / fadeOut);
    buf[i] = Math.tanh(buf[i] * g * f * 1.1);
  }
}

function writeWav(path, buf) {
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([h, data]));
}

/* ---------- Track 1: Morgenlicht (ruhig, 84 BPM) ---------- */
function morgenlicht() {
  const rnd = mulberry32(11);
  const beat = 60 / 84;
  const bar = beat * 4;
  const bars = 10;
  const buf = new Float32Array(Math.ceil((bars * bar + 1.5) * SR));
  const chords = [
    [48, 52, 55],
    [45, 48, 52],
    [41, 45, 48],
    [43, 47, 50],
  ];
  const penta = [72, 74, 76, 79, 81];
  for (let b = 0; b < bars; b++) {
    const c = chords[b % 4];
    const t0 = b * bar;
    tone(buf, t0, bar * 0.95, midi(c[0] - 12), { gain: 0.16, a: 0.05, s: 0.8, r: 0.4 });
    for (const n of c) tone(buf, t0, bar, midi(n + 12), { gain: 0.045, a: 0.6, s: 0.9, r: 0.8 });
    const arp = [0, 1, 2, 1, 0, 1, 2, 1];
    arp.forEach((ai, k) => tone(buf, t0 + k * beat * 0.5, 0.25, midi(c[ai] + 24), { type: 'tri', gain: 0.07, d: 0.15, s: 0.3, r: 0.3 }));
    if (b >= 2) {
      for (let q = 0; q < 4; q++) {
        if (rnd() < 0.3) continue;
        const n = penta[Math.floor(rnd() * penta.length)];
        tone(buf, t0 + q * beat, beat * 0.8, midi(n), { gain: 0.06, a: 0.03, s: 0.6, r: 0.4 });
      }
      for (let e = 0; e < 8; e++) noiseHit(buf, t0 + e * beat * 0.5, rnd, { gain: e % 2 ? 0.025 : 0.015 });
    }
  }
  master(buf, { delay: beat * 0.75, feedback: 0.3, lp: 0.3 });
  return buf;
}

/* ---------- Track 2: Neonpuls (treibend, 112 BPM) ---------- */
function neonpuls() {
  const rnd = mulberry32(22);
  const beat = 60 / 112;
  const bar = beat * 4;
  const bars = 13;
  const buf = new Float32Array(Math.ceil((bars * bar + 1.5) * SR));
  const chords = [
    [45, 48, 52],
    [41, 45, 48],
    [48, 52, 55],
    [43, 47, 50],
  ];
  for (let b = 0; b < bars; b++) {
    const c = chords[b % 4];
    const t0 = b * bar;
    for (let e = 0; e < 8; e++) {
      tone(buf, t0 + e * beat * 0.5, beat * 0.35, midi(c[0] - 12), { type: 'saw', gain: 0.11, a: 0.005, d: 0.08, s: 0.5, r: 0.05 });
    }
    for (const n of c) tone(buf, t0, bar, midi(n + 12), { type: 'square', gain: 0.022, a: 0.3, s: 0.8, r: 0.5 });
    for (let q = 0; q < 4; q++) {
      kick(buf, t0 + q * beat, 0.5);
      noiseHit(buf, t0 + q * beat + beat / 2, rnd, { gain: 0.05 });
      if (b >= 1 && q % 2 === 1) snare(buf, t0 + q * beat, rnd, 0.14);
    }
    if (b >= 5) {
      for (let s = 0; s < 16; s++) {
        const n = c[s % 3] + 24 + (s % 6 === 5 ? 12 : 0);
        tone(buf, t0 + s * beat * 0.25, beat * 0.18, midi(n), { type: 'saw', gain: 0.035, a: 0.003, d: 0.06, s: 0.4, r: 0.05 });
      }
    }
  }
  master(buf, { delay: beat * 0.5, feedback: 0.22, lp: 0.42 });
  return buf;
}

/* ---------- Track 3: Kupferwald (akustisch, 96 BPM) ---------- */
function kupferwald() {
  const rnd = mulberry32(33);
  const beat = 60 / 96;
  const bar = beat * 4;
  const bars = 11;
  const buf = new Float32Array(Math.ceil((bars * bar + 1.5) * SR));
  const chords = [
    [50, 53, 57],
    [46, 50, 53],
    [53, 57, 60],
    [48, 52, 55],
  ];
  const melody = [74, 72, 69, 72, 74, 77, 76, 72];
  for (let b = 0; b < bars; b++) {
    const c = chords[b % 4];
    const t0 = b * bar;
    pluck(buf, t0, midi(c[0] - 12), rnd, { gain: 0.3, dur: bar, damp: 0.998 });
    const pattern = [0, 2, 1, 2, 0, 2, 1, 2];
    pattern.forEach((pi, k) => pluck(buf, t0 + k * beat * 0.5, midi(c[pi] + 12), rnd, { gain: 0.16, dur: 1.2 }));
    kick(buf, t0, 0.35);
    kick(buf, t0 + 2 * beat, 0.3);
    if (b >= 2) {
      snare(buf, t0 + beat, rnd, 0.08);
      snare(buf, t0 + 3 * beat, rnd, 0.08);
    }
    if (b >= 4 && b < bars - 1) {
      const n = melody[(b * 2) % melody.length];
      const n2 = melody[(b * 2 + 1) % melody.length];
      tone(buf, t0, beat * 1.8, midi(n), { gain: 0.05, a: 0.08, s: 0.7, r: 0.3 });
      tone(buf, t0 + beat * 2, beat * 1.8, midi(n2), { gain: 0.05, a: 0.08, s: 0.7, r: 0.3 });
    }
  }
  master(buf, { delay: beat * 0.75, feedback: 0.25, lp: 0.38 });
  return buf;
}

mkdirSync(OUT, { recursive: true });
for (const [name, fn] of [
  ['morgenlicht', morgenlicht],
  ['neonpuls', neonpuls],
  ['kupferwald', kupferwald],
]) {
  const buf = fn();
  writeWav(join(OUT, `${name}.wav`), buf);
  console.log(`${name}.wav  ${(buf.length / SR).toFixed(1)}s`);
}
