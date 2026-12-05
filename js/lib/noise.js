import { clamp, makeCanvas } from './util.js';

function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function quintic(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function addLayer(out, width, height, cells, seed, amplitude, ridged) {
  const xScale = cells / width;
  const yScale = cells / height;
  for (let y = 0; y < height; y += 1) {
    const fy = y * yScale;
    const y0f = Math.floor(fy);
    const ty = quintic(fy - y0f);
    const ya = ((y0f % cells) + cells) % cells;
    const yb = (ya + 1) % cells;
    for (let x = 0; x < width; x += 1) {
      const fx = x * xScale;
      const x0f = Math.floor(fx);
      const tx = quintic(fx - x0f);
      const xa = ((x0f % cells) + cells) % cells;
      const xb = (xa + 1) % cells;

      const v00 = hash2(xa, ya, seed);
      const v10 = hash2(xb, ya, seed);
      const v01 = hash2(xa, yb, seed);
      const v11 = hash2(xb, yb, seed);
      const top = v00 + (v10 - v00) * tx;
      const bottom = v01 + (v11 - v01) * tx;
      let value = top + (bottom - top) * ty;

      if (ridged) {
        value = 1 - Math.abs(value * 2 - 1);
        value *= value;
      }
      out[y * width + x] += value * amplitude;
    }
  }
}

/**
 * A seamless, periodic fBm height field.
 * Every octave uses a periodic lattice, so the result tiles exactly.
 */
export function fbm({
  width = 512,
  height = 512,
  cells = 8,
  octaves = 5,
  persistence = 0.5,
  lacunarity = 2,
  seed = 1,
  ridged = false,
  contrast = 1,
  invert = false,
} = {}) {
  const out = new Float32Array(width * height);
  let amplitude = 1;
  let total = 0;
  let cellCount = Math.max(2, Math.round(cells));

  for (let octave = 0; octave < octaves; octave += 1) {
    addLayer(out, width, height, cellCount, seed + octave * 1013, amplitude, ridged);
    total += amplitude;
    amplitude *= persistence;
    cellCount = Math.max(2, Math.round(cellCount * lacunarity));
    if (cellCount > Math.max(width, height) * 2) break;
  }

  if (total > 0) {
    for (let i = 0; i < out.length; i += 1) out[i] /= total;
  }

  // Normalize the useful range so contrast feels predictable.
  let min = 1;
  let max = 0;
  for (let i = 0; i < out.length; i += 1) {
    if (out[i] < min) min = out[i];
    if (out[i] > max) max = out[i];
  }
  const range = max - min || 1;

  for (let i = 0; i < out.length; i += 1) {
    let value = (out[i] - min) / range;
    value = clamp((value - 0.5) * contrast + 0.5);
    if (invert) value = 1 - value;
    out[i] = value;
  }
  return out;
}

export function noiseToCanvas(values, width, height) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(width, height);
  const data = imageData.data;
  for (let i = 0, p = 0; i < values.length; i += 1, p += 4) {
    const value = Math.round(clamp(values[i]) * 255);
    data[p] = value;
    data[p + 1] = value;
    data[p + 2] = value;
    data[p + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}
