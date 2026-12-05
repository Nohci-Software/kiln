import { clamp, fract, onThemeChange } from './util.js';

const wrapIndex = (value, size) => ((value % size) + size) % size;

function sampleNormal(map, u, v, out) {
  const width = map.width;
  const heightMap = map.height;
  const data = map.data;
  const x = u * width - 0.5;
  const y = v * heightMap - 0.5;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const ax = x - x0;
  const ay = y - y0;
  const xa = wrapIndex(x0, width);
  const xb = wrapIndex(x0 + 1, width);
  const ya = wrapIndex(y0, heightMap) * width;
  const yb = wrapIndex(y0 + 1, heightMap) * width;

  const p00 = (ya + xa) * 4;
  const p10 = (ya + xb) * 4;
  const p01 = (yb + xa) * 4;
  const p11 = (yb + xb) * 4;

  const w00 = (1 - ax) * (1 - ay);
  const w10 = ax * (1 - ay);
  const w01 = (1 - ax) * ay;
  const w11 = ax * ay;

  const r = data[p00] * w00 + data[p10] * w10 + data[p01] * w01 + data[p11] * w11;
  const g = data[p00 + 1] * w00 + data[p10 + 1] * w10 + data[p01 + 1] * w01 + data[p11 + 1] * w11;
  const b = data[p00 + 2] * w00 + data[p10 + 2] * w10 + data[p01 + 2] * w01 + data[p11 + 2] * w11;

  out[0] = (r / 255) * 2 - 1;
  out[1] = (g / 255) * 2 - 1;
  out[2] = (b / 255) * 2 - 1;
}

function sampleGray(map, u, v) {
  if (!map) return 1;
  const width = map.width;
  const height = map.height;
  const x = Math.floor(u * width);
  const y = Math.floor(v * height);
  const index = (wrapIndex(y, height) * width + wrapIndex(x, width)) * 4;
  return map.data[index] / 255;
}

export class SpherePreview {
  constructor(canvas, { repeat = 1, initialLight = [-0.42, 0.44] } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.repeat = repeat;
    this.maps = null;
    this.light = { x: initialLight[0], y: initialLight[1] };
    this.pixelRatio = 1;
    this._frame = 0;
    this._disposed = false;
    this._normal = [0, 0, 1];
    this._offscreen = document.createElement('canvas');
    this._offContext = this._offscreen.getContext('2d');
    this._imageData = null;
    this._pointerActive = false;

    this._onPointer = (event) => {
      if (event.pointerType === 'touch' && !this._pointerActive) return;
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      this.setLight((x - 0.5) * 2.3, -(y - 0.5) * 2.3);
    };
    this._onDown = (event) => {
      this._pointerActive = true;
      canvas.setPointerCapture?.(event.pointerId);
      this._onPointer(event);
    };
    this._onUp = (event) => {
      this._pointerActive = false;
      canvas.releasePointerCapture?.(event.pointerId);
    };

    canvas.addEventListener('pointermove', this._onPointer);
    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointercancel', this._onUp);
    canvas.addEventListener('pointerleave', () => { this._pointerActive = false; });

    this._resize = () => this.resize();
    if ('ResizeObserver' in window) {
      this._observer = new ResizeObserver(this._resize);
      this._observer.observe(canvas);
    } else {
      window.addEventListener('resize', this._resize);
    }
    this._offTheme = onThemeChange(() => this.render());
    this.resize();
  }

  setMaps(maps) {
    this.maps = maps;
    this.invalidate();
  }

  setLight(x, y) {
    const length = Math.hypot(x, y);
    const limit = 1.35;
    if (length > limit) {
      x = (x / length) * limit;
      y = (y / length) * limit;
    }
    this.light.x = x;
    this.light.y = y;
    this.invalidate();
  }

  resize() {
    if (this._disposed) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const max = 820;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(240, Math.min(max, Math.round(rect.width * ratio)));
    const height = Math.max(240, Math.min(max, Math.round(rect.height * ratio)));
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this._offscreen.width = width;
    this._offscreen.height = height;
    this._imageData = this._offContext.createImageData(width, height);
    this.invalidate();
  }

  invalidate() {
    if (this._disposed || this._frame) return;
    this._frame = requestAnimationFrame(() => {
      this._frame = 0;
      this.render();
    });
  }

  render() {
    if (this._disposed) return;
    const { width, height } = this.canvas;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, width, height);
    if (!this.maps || !this.maps.normal) return;

    const dark = document.documentElement.dataset.theme === 'dark';
    const centerX = width * 0.5;
    const centerY = height * 0.492;
    const radius = Math.min(width, height) * 0.357;

    // Soft contact shadow.
    ctx.save();
    ctx.translate(centerX, centerY + radius * 1.14);
    ctx.scale(1, 0.24);
    const gradient = ctx.createRadialGradient(0, 0, radius * 0.05, 0, 0, radius * 1.05);
    gradient.addColorStop(0, dark ? 'rgba(0,0,0,0.5)' : 'rgba(26,26,24,0.16)');
    gradient.addColorStop(0.55, dark ? 'rgba(0,0,0,0.18)' : 'rgba(26,26,24,0.05)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const image = this._imageData;
    const pixels = image.data;
    pixels.fill(0);

    const lightX = this.light.x;
    const lightY = this.light.y;
    let lx = lightX;
    let ly = lightY;
    let lz = 0.82;
    const lightLength = Math.hypot(lx, ly, lz) || 1;
    lx /= lightLength;
    ly /= lightLength;
    lz /= lightLength;

    let hx = lx;
    let hy = ly;
    let hz = lz + 1;
    const halfLength = Math.hypot(hx, hy, hz) || 1;
    hx /= halfLength;
    hy /= halfLength;
    hz /= halfLength;

    const base = dark ? 178 : 218;
    const normalMap = this.maps.normal;
    const roughMap = this.maps.roughness;
    const aoMap = this.maps.ao;
    const normal = this._normal;

    const minX = Math.max(0, Math.floor(centerX - radius - 2));
    const maxX = Math.min(width - 1, Math.ceil(centerX + radius + 2));
    const minY = Math.max(0, Math.floor(centerY - radius - 2));
    const maxY = Math.min(height - 1, Math.ceil(centerY + radius + 2));

    for (let y = minY; y <= maxY; y += 1) {
      const dy = (y + 0.5 - centerY) / radius;
      for (let x = minX; x <= maxX; x += 1) {
        const dx = (x + 0.5 - centerX) / radius;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;

        const z = Math.sqrt(1 - d2);
        const longitude = Math.atan2(dx, z) / (Math.PI * 2);
        const latitude = Math.asin(dy) / Math.PI;
        const u = fract((longitude + 0.5) * this.repeat);
        const v = clamp(0.5 - latitude, 0, 0.9999);

        sampleNormal(normalMap, u, v, normal);
        const rough = roughMap ? sampleGray(roughMap, u, v) : 0.55;
        const ao = aoMap ? sampleGray(aoMap, u, v) : 1;

        const tangentLength = Math.hypot(z, dx) || 1;
        const tx = z / tangentLength;
        const tz = -dx / tangentLength;
        const bx = dy * tz;
        const by = z * tx - dx * tz;
        const bz = -dy * tx;

        let nx = tx * normal[0] + bx * normal[1] + dx * normal[2];
        let ny = by * normal[1] + dy * normal[2];
        let nz = tz * normal[0] + bz * normal[1] + z * normal[2];
        const nLength = Math.hypot(nx, ny, nz) || 1;
        nx /= nLength;
        ny /= nLength;
        nz /= nLength;

        const diffuse = Math.max(0, nx * lx + ny * ly + nz * lz);
        const ambient = 0.13 + 0.1 * (ny * 0.5 + 0.5);
        let shade = (ambient + 0.72 * diffuse) * (0.42 + 0.58 * ao);

        const specularDot = Math.max(0, nx * hx + ny * hy + nz * hz);
        const specularPower = 8 + (1 - rough) * (1 - rough) * 130;
        const specular = Math.pow(specularDot, specularPower) * (0.12 + (1 - rough) * 0.4);
        const fresnel = Math.pow(1 - Math.max(0, nz), 4) * 0.08;
        shade = clamp(shade, 0, 1.06);

        let value = base * shade + specular * 125 + fresnel * 100;
        value = clamp(value, 0, 255);
        const edge = clamp(radius - Math.sqrt(d2) * radius + 0.5, 0, 1);
        const index = (y * width + x) * 4;
        pixels[index] = value;
        pixels[index + 1] = value;
        pixels[index + 2] = value * 0.998;
        pixels[index + 3] = edge * 255;
      }
    }

    this._offContext.putImageData(image, 0, 0);
    ctx.drawImage(this._offscreen, 0, 0);
  }

  dispose() {
    this._disposed = true;
    cancelAnimationFrame(this._frame);
    this._observer?.disconnect();
    this.canvas.removeEventListener('pointermove', this._onPointer);
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointerup', this._onUp);
    this.canvas.removeEventListener('pointercancel', this._onUp);
    this._offTheme?.();
    if (!this._observer) window.removeEventListener('resize', this._resize);
  }
}
