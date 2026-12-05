import { icon } from '../lib/icons.js';
import {
  copyText, downloadBlob, downloadText, imageToCanvas, loadImageFile, makeCanvas, makeInput,
  setupDrop, toast,
} from '../lib/util.js';

const MAX_SAMPLES = 14000;

function extractPalette(image, count) {
  const source = imageToCanvas(image, 480);
  const ctx = source.getContext('2d', { willReadFrequently: true });
  const { data } = ctx.getImageData(0, 0, source.width, source.height);
  const total = source.width * source.height;
  const stride = Math.max(1, Math.floor(total / MAX_SAMPLES));
  const samples = [];

  for (let i = 0; i < total; i += stride) {
    const p = i * 4;
    if (data[p + 3] < 24) continue;
    samples.push([data[p], data[p + 1], data[p + 2]]);
  }

  if (!samples.length) return [];

  let boxes = [{ pixels: samples }];
  const rangeOf = (pixels, channel) => {
    let min = 255;
    let max = 0;
    for (const pixel of pixels) {
      if (pixel[channel] < min) min = pixel[channel];
      if (pixel[channel] > max) max = pixel[channel];
    }
    return max - min;
  };

  while (boxes.length < count) {
    let target = -1;
    let targetRange = -1;
    let targetChannel = 0;
    for (let i = 0; i < boxes.length; i += 1) {
      if (boxes[i].pixels.length < 2) continue;
      const ranges = [rangeOf(boxes[i].pixels, 0), rangeOf(boxes[i].pixels, 1), rangeOf(boxes[i].pixels, 2)];
      const range = Math.max(...ranges);
      if (range > targetRange) {
        targetRange = range;
        target = i;
        targetChannel = ranges.indexOf(range);
      }
    }
    if (target < 0 || targetRange <= 0) break;
    const pixels = boxes[target].pixels;
    pixels.sort((a, b) => a[targetChannel] - b[targetChannel]);
    const middle = Math.floor(pixels.length / 2);
    const first = pixels.slice(0, middle);
    const second = pixels.slice(middle);
    if (!first.length || !second.length) break;
    boxes.splice(target, 1, { pixels: first }, { pixels: second });
  }

  const totalSamples = samples.length;
  const palette = boxes.map((box) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const pixel of box.pixels) {
      r += pixel[0];
      g += pixel[1];
      b += pixel[2];
    }
    const n = box.pixels.length;
    const rgb = [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    const luminance = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    return { r: rgb[0], g: rgb[1], b: rgb[2], hex: toHex(rgb), share: n / totalSamples, luminance };
  });

  // Flat or near-flat regions can produce several boxes with the same average.
  // Fold those together so the palette never repeats a colour.
  const merged = [];
  for (const color of palette) {
    const near = merged.find((entry) => Math.hypot(entry.r - color.r, entry.g - color.g, entry.b - color.b) < 12);
    if (near) {
      const share = near.share + color.share;
      near.r = Math.round((near.r * near.share + color.r * color.share) / share);
      near.g = Math.round((near.g * near.share + color.g * color.share) / share);
      near.b = Math.round((near.b * near.share + color.b * color.share) / share);
      near.hex = toHex([near.r, near.g, near.b]);
      near.share = share;
      near.luminance = (0.2126 * near.r + 0.7152 * near.g + 0.0722 * near.b) / 255;
    } else {
      merged.push({ ...color });
    }
  }
  return merged;
}

function toHex([r, g, b]) {
  return `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

function paletteCanvas(palette) {
  const scale = 1;
  const pad = 16;
  const block = 122;
  const gap = 10;
  const width = pad * 2 + palette.length * block + (palette.length - 1) * gap;
  const height = 190;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbfbfa';
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'top';
  palette.forEach((color, index) => {
    const x = pad + index * (block + gap);
    ctx.fillStyle = color.hex;
    ctx.fillRect(x, pad, block, block);
    ctx.strokeStyle = 'rgba(11,11,10,.12)';
    ctx.strokeRect(x + 0.5, pad + 0.5, block - 1, block - 1);
    ctx.fillStyle = '#0b0b0a';
    ctx.font = '600 11px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillText(color.hex, x, pad + block + 13);
    ctx.fillStyle = '#73736b';
    ctx.font = '10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    ctx.fillText(`${Math.round(color.share * 100)}%`, x, pad + block + 30);
  });
  return canvas;
}

export function PaletteView() {
  const el = document.createElement('div');
  el.className = 'view tool-page';
  el.innerHTML = `
    <div class="shell">
      <a class="back-link" href="#/">${icon('arrowLeft', 13)} Toolkit</a>

      <header class="tool-head">
        <div>
          <div class="tool-head-title">
            <span class="tool-num">04</span>
            <h1>Palette</h1>
          </div>
        </div>
        <p class="tool-lede">A disciplined colour set from any reference. Extracted on your machine and handed back as hex, CSS, GPL or a flat PNG. <strong>No colour picker, no guesswork.</strong></p>
      </header>

      <div class="workspace">
        <aside class="panel">
          <div class="panel-head">
            <span class="panel-title">Extract</span>
            <span class="label">Median cut</span>
          </div>
          <div class="panel-body">
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="palette-count">Colours</label>
                <span class="control-value" id="palette-count-value">6</span>
              </div>
              <input id="palette-count" type="range" min="3" max="12" step="1" value="6">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="palette-order">Order</label>
              </div>
              <div class="select-wrap">
                <select id="palette-order">
                  <option value="luminance">Light to dark</option>
                  <option value="dark">Dark to light</option>
                  <option value="dominance">Dominance</option>
                </select>
              </div>
            </div>
            <p class="panel-note" style="margin-top:2px">Colours are averaged from the visible pixels of the image. Click any swatch to copy its hex.</p>

            <div class="panel-section">
              <div class="panel-actions stack">
                <button class="button button-solid" id="palette-copy" type="button" disabled>${icon('copy', 14)} Copy CSS</button>
                <button class="button button-outline" id="palette-gpl" type="button" disabled>${icon('download', 14)} Download .gpl</button>
                <button class="button button-outline" id="palette-png" type="button" disabled>${icon('download', 14)} Download .png</button>
              </div>
            </div>

            <div class="panel-section">
              <p class="panel-note">GPL opens in GIMP, Krita and Inkscape. The PNG is a flat reference card, useful for briefs and moodboards.</p>
            </div>
          </div>
        </aside>

        <section class="stage" id="palette-stage">
          <div class="stage-top">
            <span class="stage-label" id="palette-file">No reference</span>
            <button class="text-button" id="palette-replace" type="button" hidden style="padding:4px 8px;font-size:11px">Replace</button>
          </div>
          <div class="stage-body" id="palette-stage-body">
            <div class="dropzone" id="palette-drop" role="button" tabindex="0" aria-label="Choose a reference image">
              <div class="drop-icon">${icon('image', 20)}</div>
              <h3>Drop a reference image</h3>
              <p>A screenshot, a painting, a photograph. Kiln will find the colours that carry it.</p>
              <span class="button button-outline button-small">Choose file</span>
              <span class="stage-empty-note">or paste an image · nothing is uploaded</span>
            </div>
            <img class="palette-image" id="palette-image" alt="Palette source image" hidden>
          </div>
          <span class="stage-caption" id="palette-caption">Waiting for a reference</span>
          <span class="stage-caption right" id="palette-stat">—</span>
        </section>
      </div>

      <section class="palette-section" id="palette-section" hidden>
        <div class="section-head" style="margin-bottom:16px">
          <div>
            <p class="eyebrow">Extracted palette</p>
            <h2 class="section-title" style="margin-top:10px" id="palette-title">Six colours</h2>
          </div>
          <p class="section-note">Click to copy</p>
        </div>
        <div class="palette-strip" id="palette-strip"></div>
      </section>
    </div>
  `;

  const input = makeInput();
  el.appendChild(input);

  const stage = el.querySelector('#palette-stage');
  const drop = el.querySelector('#palette-drop');
  const imageEl = el.querySelector('#palette-image');
  const fileLabel = el.querySelector('#palette-file');
  const replaceButton = el.querySelector('#palette-replace');
  const caption = el.querySelector('#palette-caption');
  const stat = el.querySelector('#palette-stat');
  const section = el.querySelector('#palette-section');
  const strip = el.querySelector('#palette-strip');
  const title = el.querySelector('#palette-title');
  const countInput = el.querySelector('#palette-count');
  const countValue = el.querySelector('#palette-count-value');
  const orderSelect = el.querySelector('#palette-order');
  const copyButton = el.querySelector('#palette-copy');
  const gplButton = el.querySelector('#palette-gpl');
  const pngButton = el.querySelector('#palette-png');

  let sourceImage = null;
  let sourceURL = null;
  let baseName = 'palette';
  let palette = [];
  let extracted = [];
  let extractTimer = 0;
  let disposed = false;

  countInput.addEventListener('input', () => {
    countValue.textContent = countInput.value;
    countInput.style.setProperty('--pct', `${((Number(countInput.value) - 3) / 9) * 100}%`);
    if (sourceImage) scheduleExtract();
  });
  countInput.style.setProperty('--pct', '33.33%');

  orderSelect.addEventListener('change', () => {
    if (extracted.length) applyOrder();
  });

  function scheduleExtract() {
    clearTimeout(extractTimer);
    extractTimer = setTimeout(() => {
      if (!sourceImage || disposed) return;
      extractNow();
    }, 100);
  }

  function extractNow() {
    try {
      extracted = extractPalette(sourceImage, Number(countInput.value));
      applyOrder();
    } catch (error) {
      console.error(error);
      toast('The palette could not be extracted.');
    }
  }

  function applyOrder() {
    const order = orderSelect.value;
    palette = extracted.slice();
    if (order === 'luminance') palette.sort((a, b) => b.luminance - a.luminance);
    else if (order === 'dark') palette.sort((a, b) => a.luminance - b.luminance);
    else palette.sort((a, b) => b.share - a.share);
    renderSwatches();
  }

  function renderSwatches() {
    strip.innerHTML = palette.map((color, index) => `
      <button class="palette-tile" type="button" data-hex="${color.hex}" aria-label="Copy ${color.hex}">
        <span class="palette-block" style="background:${color.hex}"></span>
        <span class="palette-info">
          <span class="palette-hex">${color.hex}</span>
          <span class="palette-share">${Math.round(color.share * 100)}%</span>
        </span>
      </button>
    `).join('');
    strip.querySelectorAll('[data-hex]').forEach((tile) => {
      tile.addEventListener('click', async () => {
        const ok = await copyText(tile.dataset.hex);
        toast(ok ? `${tile.dataset.hex} copied.` : 'Could not copy to the clipboard.');
      });
    });
    const count = palette.length;
    title.textContent = `${count} colour${count === 1 ? '' : 's'}`;
    section.hidden = false;
    const ready = count > 0;
    copyButton.disabled = !ready;
    gplButton.disabled = !ready;
    pngButton.disabled = !ready;
  }

  function cssText() {
    return `:root {\n${palette.map((color, index) => `  --palette-${index + 1}: ${color.hex};`).join('\n')}\n}`;
  }

  function gplText() {
    return [
      'GIMP Palette',
      `Name: Kiln — ${baseName}`,
      `Columns: ${Math.min(palette.length, 6)}`,
      '# Generated locally with Kiln',
      ...palette.map((color) => `${String(color.r).padStart(3, ' ')} ${String(color.g).padStart(3, ' ')} ${String(color.b).padStart(3, ' ')}\t${color.hex}`),
    ].join('\n');
  }

  function applyImage(image, fileName, objectURL) {
    if (disposed) {
      if (objectURL) URL.revokeObjectURL(objectURL);
      return;
    }
    if (sourceURL) URL.revokeObjectURL(sourceURL);
    sourceURL = objectURL || null;
    sourceImage = image;
    baseName = fileName.replace(/\.[^.]+$/, '');
    imageEl.src = objectURL || image.src;
    imageEl.hidden = false;
    drop.hidden = true;
    replaceButton.hidden = false;
    fileLabel.textContent = fileName;
    fileLabel.title = fileName;
    caption.textContent = 'Colours extracted locally';
    stat.textContent = `${image.naturalWidth} × ${image.naturalHeight}`;
    extractNow();
    toast('Reference loaded. Click a swatch to copy.', 2400);
  }

  async function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('That file is not an image.');
      return;
    }
    try {
      const loaded = await loadImageFile(file);
      if (disposed) {
        URL.revokeObjectURL(loaded.url);
        return;
      }
      applyImage(loaded.image, file.name, loaded.url);
    } catch (error) {
      console.error(error);
      toast('That image could not be read.');
    }
  }

  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });
  replaceButton.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    if (input.files?.length) handleFiles([...input.files]);
    input.value = '';
  });

  copyButton.addEventListener('click', async () => {
    if (!palette.length) return;
    const ok = await copyText(cssText());
    toast(ok ? 'CSS variables copied.' : 'Could not copy to the clipboard.');
  });
  gplButton.addEventListener('click', () => {
    if (!palette.length) return;
    downloadText(gplText(), `${baseName}.gpl`, 'text/plain');
    toast('GPL palette saved.');
  });
  pngButton.addEventListener('click', () => {
    if (!palette.length) return;
    paletteCanvas(palette).toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `${baseName}-palette.png`);
        toast('Palette card saved.');
      }
    }, 'image/png');
  });

  const unbindDrop = setupDrop(stage, handleFiles);
  const onPaste = (event) => {
    const items = [...(event.clipboardData?.items || [])];
    const file = items.find((item) => item.type.startsWith('image/'))?.getAsFile();
    if (file) {
      event.preventDefault();
      handleFiles([file]);
    }
  };
  document.addEventListener('paste', onPaste);

  return {
    el,
    destroy() {
      disposed = true;
      clearTimeout(extractTimer);
      document.removeEventListener('paste', onPaste);
      unbindDrop();
      if (sourceURL) URL.revokeObjectURL(sourceURL);
    },
  };
}
