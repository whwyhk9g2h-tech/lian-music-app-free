/**
 * Erzeugt die PNG-App-Icons aus der Logo-Geometrie (public/logo.svg) – ohne Grafikbibliothek.
 * Aufruf: node scripts/generate-icons.mjs
 *
 * - pwa-192.png / pwa-512.png      abgerundetes Quadrat (wie das Logo)
 * - maskable-512.png               randlos, Welle in der sicheren Zone (Android-Masken)
 * - apple-touch-icon.png (180)     randlos (iOS rundet selbst ab)
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const C1 = [0xff, 0x8a, 0x4c]; // Glut
const C2 = [0x8b, 0x7c, 0xf6]; // Dämmerung
const INK = [0x0e, 0x0b, 0x16];

// Wellenpfad aus logo.svg als kubische Béziers (Koordinaten im 64er-Raster)
const CURVES = [
  [[10, 36], [16, 36], [16, 24], [22, 24]],
  [[22, 24], [28, 24], [28, 44], [34, 44]],
  [[34, 44], [40, 44], [40, 16], [46, 16]],
  [[46, 16], [52, 16], [50, 28], [54, 28]],
];
const STROKE = 5;

function bezierPoints(steps = 48) {
  const pts = [];
  for (const [p0, p1, p2, p3] of CURVES) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
      const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
      pts.push([x, y]);
    }
  }
  return pts;
}
const POLY = bezierPoints();

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function onStroke(x, y) {
  for (let i = 1; i < POLY.length; i++) if (distToSegment(x, y, POLY[i - 1], POLY[i]) <= STROKE / 2) return true;
  return false;
}

function inRoundedRect(x, y, size, r) {
  const cx = Math.min(Math.max(x, r), size - r);
  const cy = Math.min(Math.max(y, r), size - r);
  return Math.hypot(x - cx, y - cy) <= r;
}

/**
 * @param size Pixelgröße
 * @param rounded abgerundete Ecken (sonst randlos)
 * @param waveScale Skalierung der Welle um die Mitte (für maskable kleiner)
 */
function render(size, { rounded, waveScale = 1 }) {
  const SS = 4; // Supersampling pro Achse
  const px = new Uint8Array(size * size * 4);
  const k = 64 / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const ux = (x + (sx + 0.5) / SS) * k;
          const uy = (y + (sy + 0.5) / SS) * k;
          if (rounded && !inRoundedRect(ux, uy, 64, 16)) continue;
          const wx = (ux - 32) / waveScale + 32;
          const wy = (uy - 32) / waveScale + 32;
          let col;
          if (onStroke(wx, wy)) col = INK;
          else {
            const t = (ux + uy) / 128;
            col = [0, 1, 2].map((i) => C1[i] + (C2[i] - C1[i]) * t);
          }
          r += col[0];
          g += col[1];
          b += col[2];
          a += 255;
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      const cover = a / 255; // Anzahl abgedeckter Samples
      px[o] = cover ? Math.round(r / cover) : 0;
      px[o + 1] = cover ? Math.round(g / cover) : 0;
      px[o + 2] = cover ? Math.round(b / cover) : 0;
      px[o + 3] = Math.round(a / n);
    }
  }
  return px;
}

// --- minimaler PNG-Encoder (RGBA, 8 Bit) ---
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // Filter: none
    Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // Bit-Tiefe
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const jobs = [
  ['pwa-192.png', 192, { rounded: true }],
  ['pwa-512.png', 512, { rounded: true }],
  ['maskable-512.png', 512, { rounded: false, waveScale: 0.72 }],
  ['apple-touch-icon.png', 180, { rounded: false, waveScale: 0.85 }],
];
for (const [name, size, opts] of jobs) {
  const png = encodePng(size, render(size, opts));
  writeFileSync(join(OUT, name), png);
  console.log(`${name}  ${size}x${size}  ${(png.length / 1024).toFixed(1)} KB`);
}
