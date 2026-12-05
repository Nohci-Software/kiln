import { clamp, makeCanvas } from './util.js';

function boxBlur(source, width, height, radius, wrap) {
  if (radius <= 0) return source.slice();
  const r = Math.round(radius);
  const size = r * 2 + 1;
  const horizontal = new Float32Array(source.length);
  const result = new Float32Array(source.length);
  const wrapX = (x) => ((x % width) + width) % width;
  const clampX = (x) => (x < 0 ? 0 : x >= width ? width - 1 : x);
  const xIndex = wrap ? wrapX : clampX;

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let sum = 0;
    for (let k = -r; k <= r; k += 1) sum += source[row + xIndex(k)];
    for (let x = 0; x < width; x += 1) {
      horizontal[row + x] = sum / size;
      sum += source[row + xIndex(x + r + 1)] - source[row + xIndex(x - r)];
    }
  }

  const wrapY = (y) => ((y % height) + height) % height;
  const clampY = (y) => (y < 0 ? 0 : y >= height ? height - 1 : y);
  const yIndex = wrap ? wrapY : clampY;

  for (let x = 0; x < width; x += 1) {
    let sum = 0;
    for (let k = -r; k <= r; k += 1) sum += horizontal[yIndex(k) * width + x];
    for (let y = 0; y < height; y += 1) {
      result[y * width + x] = sum / size;
      sum += horizontal[yIndex(y + r + 1) * width + x] - horizontal[yIndex(y - r) * width + x];
    }
  }
  return result;
}

function luminanceData(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const out = new Float32Array(canvas.width * canvas.height);
  for (let i = 0, p = 0; i < out.length; i += 1, p += 4) {
    out[i] = (data[p] * 0.2126 + data[p + 1] * 0.7152 + data[p + 2] * 0.0722) / 255;
  }
  return out;
}

function sobelNormals(heightField, width, imageHeight, strength, flipY, wrap) {
  const data = new Uint8ClampedArray(width * imageHeight * 4);
  const wrapX = (x) => ((x % width) + width) % width;
  const wrapY = (y) => ((y % imageHeight) + imageHeight) % imageHeight;
  const clampX = (x) => (x < 0 ? 0 : x >= width ? width - 1 : x);
  const clampY = (y) => (y < 0 ? 0 : y >= imageHeight ? imageHeight - 1 : y);
  const ix = wrap ? wrapX : clampX;
  const iy = wrap ? wrapY : clampY;
  const scale = strength * 20 * (width / 1024);

  for (let y = 0; y < imageHeight; y += 1) {
    const yPrev = iy(y - 1) * width;
    const yRow = y * width;
    const yNext = iy(y + 1) * width;
    for (let x = 0; x < width; x += 1) {
      const xPrev = ix(x - 1);
      const xNext = ix(x + 1);

      const gx = (
        heightField[yPrev + xNext] + 2 * heightField[yRow + xNext] + heightField[yNext + xNext]
        - heightField[yPrev + xPrev] - 2 * heightField[yRow + xPrev] - heightField[yNext + xPrev]
      ) / 8;
      const gyScreen = (
        heightField[yNext + xPrev] + 2 * heightField[yNext + x] + heightField[yNext + xNext]
        - heightField[yPrev + xPrev] - 2 * heightField[yPrev + x] - heightField[yPrev + xNext]
      ) / 8;

      let nx = -gx * scale;
      let ny = gyScreen * scale;
      if (flipY) ny = -ny;
      const nz = 1;
      const length = Math.hypot(nx, ny, nz) || 1;
      nx /= length;
      ny /= length;
      const nzn = nz / length;

      const p = (yRow + x) * 4;
      data[p] = (nx * 0.5 + 0.5) * 255;
      data[p + 1] = (ny * 0.5 + 0.5) * 255;
      data[p + 2] = (nzn * 0.5 + 0.5) * 255;
      data[p + 3] = 255;
    }
  }
  return data;
}

function rgbaFromGray(values, alpha = 1) {
  const data = new Uint8ClampedArray(values.length * 4);
  for (let i = 0, p = 0; i < values.length; i += 1, p += 4) {
    const value = values[i] * 255;
    data[p] = value;
    data[p + 1] = value;
    data[p + 2] = value;
    data[p + 3] = alpha * 255;
  }
  return data;
}

function canvasFromRGBA(data, width, height) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(width, height);
  imageData.data.set(data);
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export function buildMaterial(sourceCanvas, {
  strength = 1.2,
  detail = 0.45,
  blur = 1.5,
  roughness = 0.55,
  cavity = 0.65,
  invert = false,
  flipY = false,
  tiling = true,
} = {}) {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const source = luminanceData(sourceCanvas);
  const blurred = boxBlur(source, width, height, blur, tiling);
  const detailRadius = Math.max(2, Math.round(width / 220));
  const broad = boxBlur(source, width, height, detailRadius, tiling);

  const heightField = new Float32Array(width * height);
  for (let i = 0; i < heightField.length; i += 1) {
    let value = blurred[i] + (source[i] - broad[i]) * detail;
    value = clamp(value);
    heightField[i] = invert ? 1 - value : value;
  }

  const normalRGBA = sobelNormals(heightField, width, height, strength, flipY, tiling);
  const normalCanvas = canvasFromRGBA(normalRGBA, width, height);

  const heightRGBA = rgbaFromGray(heightField);
  const heightCanvas = canvasFromRGBA(heightRGBA, width, height);

  const roughnessField = new Float32Array(width * height);
  for (let i = 0; i < roughnessField.length; i += 1) {
    roughnessField[i] = clamp(roughness + (0.45 - heightField[i]) * 0.72);
  }
  const roughnessRGBA = rgbaFromGray(roughnessField);
  const roughnessCanvas = canvasFromRGBA(roughnessRGBA, width, height);

  const broadRadius = Math.max(2, Math.round(width / 56));
  const broadHeight = boxBlur(heightField, width, height, broadRadius, true);
  const aoField = new Float32Array(width * height);
  for (let i = 0; i < aoField.length; i += 1) {
    const pit = Math.max(0, broadHeight[i] - heightField[i]);
    aoField[i] = clamp(1 - pit * cavity * 12);
  }
  const aoRGBA = rgbaFromGray(aoField);
  const aoCanvas = canvasFromRGBA(aoRGBA, width, height);

  return {
    width,
    height,
    normal: normalCanvas,
    heightMap: heightCanvas,
    roughness: roughnessCanvas,
    ao: aoCanvas,
    sampling: {
      normal: { data: normalRGBA, width, height },
      roughness: { data: roughnessRGBA, width, height },
      ao: { data: aoRGBA, width, height },
    },
  };
}
