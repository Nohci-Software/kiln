import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const outDir = resolve(root, 'icons');
mkdirSync(outDir, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundedInside(x, y, size, radius) {
  if (x >= radius && x <= size - radius) return y >= 0 && y <= size;
  if (y >= radius && y <= size - radius) return x >= 0 && x <= size;
  const cx = x < radius ? radius : size - radius;
  const cy = y < radius ? radius : size - radius;
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

function segmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  let t = lengthSquared ? ((px - x1) * dx + (py - y1) * dy) / lengthSquared : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function makeIcon(size, { rounded = true, kScale = 1 } = {}) {
  const ss = 4;
  const n = size * ss;
  const big = Buffer.alloc(n * n * 4);
  const radius = rounded ? n * 0.225 : 0;
  const unit = (n / 32) * kScale;
  const center = n / 2;
  const offset = ((1 - kScale) * n) / 2;
  const kx = (x) => center + (x - center) * kScale;
  const ky = (y) => center + (y - center) * kScale;
  const verticalX = kx(11 * (n / 32));
  const topY = ky(9.2 * (n / 32));
  const bottomY = ky(22.8 * (n / 32));
  const armStartX = kx(11.4 * (n / 32));
  const armEndX = kx(18.7 * (n / 32));
  const midY = ky(16.1 * (n / 32));
  const armTopY = ky(9.2 * (n / 32));
  const armBottomY = ky(22.8 * (n / 32));
  const stroke = Math.max(2, 2.6 * unit);

  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      const inside = rounded ? roundedInside(x, y, n, radius) : true;
      if (!inside) continue;
      const isK = (
        segmentDistance(x, y, verticalX, topY, verticalX, bottomY) <= stroke / 2
        || segmentDistance(x, y, armStartX, midY, armEndX, armTopY) <= stroke / 2
        || segmentDistance(x, y, armStartX, midY, armEndX, armBottomY) <= stroke / 2
      );
      const index = (y * n + x) * 4;
      if (isK) {
        big[index] = 251;
        big[index + 1] = 251;
        big[index + 2] = 250;
      } else {
        big[index] = 11;
        big[index + 1] = 11;
        big[index + 2] = 10;
      }
      big[index + 3] = 255;
    }
  }

  const out = Buffer.alloc(size * size * 4);
  const samples = ss * ss;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy += 1) {
        for (let sx = 0; sx < ss; sx += 1) {
          const i = ((y * ss + sy) * n + (x * ss + sx)) * 4;
          const alpha = big[i + 3] / 255;
          r += big[i] * alpha;
          g += big[i + 1] * alpha;
          b += big[i + 2] * alpha;
          a += alpha;
        }
      }
      const p = (y * size + x) * 4;
      if (a > 0) {
        out[p] = Math.round(r / a);
        out[p + 1] = Math.round(g / a);
        out[p + 2] = Math.round(b / a);
      }
      out[p + 3] = Math.round((a / samples) * 255);
    }
  }
  return encodePNG(size, size, out);
}

const targets = [
  ['icon-192.png', 192, { rounded: true }],
  ['icon-512.png', 512, { rounded: true }],
  ['maskable-512.png', 512, { rounded: false, kScale: 0.68 }],
  ['apple-touch-icon.png', 180, { rounded: false }],
  ['favicon-32.png', 32, { rounded: true }],
];

for (const [name, size, options] of targets) {
  writeFileSync(resolve(outDir, name), makeIcon(size, options));
  console.log(`icons/${name} — ${size}×${size}`);
}

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <style>
    .tile { fill: #0b0b0a; }
    .k { stroke: #fbfbfa; }
    @media (prefers-color-scheme: dark) {
      .tile { fill: #f3f3ef; }
      .k { stroke: #0b0b0a; }
    }
  </style>
  <rect x="1" y="1" width="30" height="30" rx="8.5" class="tile"/>
  <path d="M11 9.2v13.6M11.4 16.1l7.3-6.9M11.4 16.1l7.3 6.9" class="k" fill="none" stroke-width="2.6" stroke-linecap="square"/>
</svg>
`;
writeFileSync(resolve(outDir, 'favicon.svg'), favicon);
console.log('icons/favicon.svg');
