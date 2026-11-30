import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Pure Node 256x256 PNG generator: rounded dark slate icon with cyan-emerald pulse wave
const W = 256;
const H = 256;
const pixels = Buffer.alloc(W * H * 4);

function setPixel(x, y, r, g, b, a) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const idx = (y * W + x) * 4;
  const srcA = a / 255;
  const dstA = pixels[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  pixels[idx] = Math.round((r * srcA + pixels[idx] * dstA * (1 - srcA)) / outA);
  pixels[idx + 1] = Math.round((g * srcA + pixels[idx + 1] * dstA * (1 - srcA)) / outA);
  pixels[idx + 2] = Math.round((b * srcA + pixels[idx + 2] * dstA * (1 - srcA)) / outA);
  pixels[idx + 3] = Math.round(outA * 255);
}

const pad = 16;
const radius = 52;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const cx = Math.max(pad + radius, Math.min(W - pad - radius, x));
    const cy = Math.max(pad + radius, Math.min(H - pad - radius, y));
    const dist = Math.hypot(x - cx, y - cy);
    const alpha = Math.max(0, Math.min(1, radius - dist + 1));
    if (alpha > 0) {
      const t = (x + y) / (W + H);
      const r = Math.round(15 + t * 14);
      const g = Math.round(23 + t * 22);
      const b = Math.round(42 + t * 28);
      setPixel(x, y, r, g, b, Math.round(alpha * 255));
      const rim = Math.abs(dist - (radius - 3));
      if (rim < 3.5) {
        const rimA = Math.max(0, 1 - rim / 3.5) * 0.4 * alpha;
        setPixel(x, y, 56, 189, 248, Math.round(rimA * 255));
      }
    }
  }
}

const pts = [
  [44, 146],
  [84, 146],
  [104, 108],
  [124, 178],
  [148, 78],
  [170, 158],
  [186, 134],
  [212, 134],
];

function drawSegment(x1, y1, x2, y2, thickness) {
  const minX = Math.max(0, Math.floor(Math.min(x1, x2) - thickness - 6));
  const maxX = Math.min(W - 1, Math.ceil(Math.max(x1, x2) + thickness + 6));
  const minY = Math.max(0, Math.floor(Math.min(y1, y2) - thickness - 6));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(y1, y2) + thickness + 6));
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lenSq));
      const px = x1 + t * dx;
      const py = y1 + t * dy;
      const d = Math.hypot(x - px, y - py);
      if (d <= thickness + 5) {
        const glow = Math.max(0, 1 - d / (thickness + 5));
        setPixel(x, y, 34, 211, 238, Math.round(glow * glow * 90));
      }
      if (d <= thickness) {
        const edge = Math.max(0, Math.min(1, thickness - d + 0.8));
        const mix = x / W;
        const r = Math.round(56 * (1 - mix) + 52 * mix);
        const g = Math.round(189 * (1 - mix) + 211 * mix);
        const b = Math.round(248 * (1 - mix) + 153 * mix);
        setPixel(x, y, r, g, b, Math.round(edge * 255));
      }
    }
  }
}

for (let i = 0; i < pts.length - 1; i++) {
  drawSegment(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 9.5);
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const rawRows = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  rawRows[y * (1 + W * 4)] = 0;
  pixels.copy(rawRows, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  makeChunk('IHDR', ihdr),
  makeChunk('IDAT', zlib.deflateSync(rawRows, { level: 9 })),
  makeChunk('IEND', Buffer.alloc(0)),
]);

const outDir = path.resolve('assets');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon.png'), png);
console.log('Generated assets/icon.png');
