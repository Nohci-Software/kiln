export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const fract = (v) => v - Math.floor(v);

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatDim(width, height) {
  return `${width} × ${height}`;
}

export function stripExtension(name) {
  return name.replace(/\.[^.]+$/, '');
}

export function uniqueName(base, used) {
  let name = base;
  let n = 2;
  while (used.has(name)) name = `${base}-${n++}`;
  used.add(name);
  return name;
}

export async function loadImageFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImageURL(url);
    return { image, url };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function loadImageURL(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be decoded.'));
    image.src = src;
  });
}

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function canvasContext(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** Draw an image onto a canvas, capped on its longest side. */
export function imageToCanvas(image, maxSize = 1024) {
  const sw = image.naturalWidth || image.width;
  const sh = image.naturalHeight || image.height;
  const scale = Math.min(1, maxSize / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  const canvas = makeCanvas(width, height);
  const ctx = canvasContext(canvas);
  ctx.drawImage(image, 0, 0, width, height);
  return canvas;
}

export function fitCanvas(image, width, height) {
  const canvas = makeCanvas(width, height);
  const ctx = canvasContext(canvas);
  const scale = Math.max(width / image.width, height / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
  return canvas;
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode the image.'));
    }, type, quality);
  });
}

export async function downloadCanvas(canvas, filename, type = 'image/png') {
  const blob = await canvasToBlob(canvas, type);
  downloadBlob(blob, filename);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text, filename, type = 'text/plain') {
  downloadBlob(new Blob([text], { type }), filename);
}

export function downloadDataURL(dataURL, filename) {
  const a = document.createElement('a');
  a.href = dataURL;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function toast(message, duration = 2600) {
  const stack = document.getElementById('toasts');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 280);
  }, duration);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }
}

export function bindRange(input, output, onChange, format = (value) => String(value)) {
  const update = () => {
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const value = Number(input.value);
    const pct = ((value - min) / (max - min)) * 100;
    input.style.setProperty('--pct', `${pct}%`);
    if (output) output.textContent = format(value);
    onChange(value);
  };
  input.addEventListener('input', update);
  update();
  return update;
}

export function setupSwitch(button, initial, onChange) {
  const set = (value, notify = false) => {
    button.setAttribute('aria-checked', value ? 'true' : 'false');
    if (notify) onChange(value);
  };
  set(initial);
  button.addEventListener('click', () => {
    set(button.getAttribute('aria-checked') !== 'true', true);
  });
  return set;
}

export function setupSegmented(container, initial, onChange) {
  const buttons = $$('button', container);
  buttons.forEach((button) => button.setAttribute('role', 'tab'));
  const set = (value, notify = false) => {
    buttons.forEach((button) => {
      button.setAttribute('aria-selected', button.dataset.value === value ? 'true' : 'false');
    });
    if (notify) onChange(value);
  };
  buttons.forEach((button) => {
    button.addEventListener('click', () => set(button.dataset.value, true));
  });
  set(initial);
  return set;
}

export function setupDrop(target, onFiles, options = {}) {
  let depth = 0;
  const { className = 'is-over' } = options;
  const hasFiles = (event) => event.dataTransfer && [...(event.dataTransfer.types || [])].includes('Files');

  const over = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };
  const enter = (event) => {
    if (!hasFiles(event)) return;
    depth += 1;
    target.classList.add(className);
  };
  const leave = (event) => {
    if (!hasFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (depth === 0) target.classList.remove(className);
  };
  const drop = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    depth = 0;
    target.classList.remove(className);
    const files = [...(event.dataTransfer.files || [])].filter((file) => file.type.startsWith('image/'));
    if (files.length) onFiles(files);
  };

  target.addEventListener('dragenter', enter);
  target.addEventListener('dragover', over);
  target.addEventListener('dragleave', leave);
  target.addEventListener('drop', drop);
  return () => {
    target.removeEventListener('dragenter', enter);
    target.removeEventListener('dragover', over);
    target.removeEventListener('dragleave', leave);
    target.removeEventListener('drop', drop);
  };
}

export function makeInput(accept = 'image/*', multiple = false) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.multiple = multiple;
  input.hidden = true;
  return input;
}

export function once(target, event, handler, options) {
  target.addEventListener(event, handler, { ...options, once: true });
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function onThemeChange(callback) {
  const handler = () => callback();
  window.addEventListener('kiln:theme', handler);
  return () => window.removeEventListener('kiln:theme', handler);
}

export function canvasHasTransparency(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4 * 16) {
    if (data[i] < 250) return true;
  }
  return false;
}

export function grayscaleCanvas(data, width, height) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const imageData = ctx.createImageData(width, height);
  for (let i = 0, p = 0; i < data.length; i += 1, p += 4) {
    const value = data[i];
    imageData.data[p] = value;
    imageData.data[p + 1] = value;
    imageData.data[p + 2] = value;
    imageData.data[p + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}
