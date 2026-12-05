import { icon } from '../lib/icons.js';
import {
  downloadCanvas, formatDim, imageToCanvas, loadImageFile, makeCanvas, makeInput, setupDrop, toast,
} from '../lib/util.js';

const SLOTS = [
  { key: 'r', letter: 'R', label: 'Red', hint: 'Occlusion' },
  { key: 'g', letter: 'G', label: 'Green', hint: 'Roughness' },
  { key: 'b', letter: 'B', label: 'Blue', hint: 'Metalness' },
  { key: 'a', letter: 'A', label: 'Alpha', hint: 'Opacity' },
];

export function ChannelsView() {
  const el = document.createElement('div');
  el.className = 'view tool-page';
  el.innerHTML = `
    <div class="shell">
      <a class="back-link" href="#/">${icon('arrowLeft', 13)} Toolkit</a>

      <header class="tool-head">
        <div>
          <div class="tool-head-title">
            <span class="tool-num">03</span>
            <h1>Channels</h1>
          </div>
        </div>
        <p class="tool-lede">Four grayscale maps, one texture. Pack occlusion, roughness and metalness the way engines expect. <strong>No repacking in an image editor.</strong></p>
      </header>

      <div class="workspace">
        <aside class="panel">
          <div class="panel-head">
            <span class="panel-title">Pack</span>
            <button class="text-button" id="channels-clear" type="button" style="padding:2px 6px;font-size:11px" disabled>Clear all</button>
          </div>
          <div class="panel-body">
            <p class="panel-note" style="margin-bottom:12px">Click a channel to load a map. Grayscale luminance becomes the channel value.</p>

            <div class="channel-grid" id="channel-grid">
              ${SLOTS.map((slot) => `
                <div class="channel-slot" data-slot="${slot.key}" role="button" tabindex="0" aria-label="Load ${slot.label} channel">
                  <canvas width="112" height="112" hidden data-thumb="${slot.key}"></canvas>
                  <span class="channel-letter">${slot.letter}</span>
                  <span class="channel-empty" data-empty="${slot.key}">${slot.hint}</span>
                  <span class="channel-name" data-name="${slot.key}"></span>
                  <button class="channel-remove" type="button" data-remove="${slot.key}" aria-label="Remove ${slot.label} map" hidden>${icon('close', 11)}</button>
                </div>
              `).join('')}
            </div>

            <div class="orm-note">
              <span>ORM</span>
              <p>Occlusion → R<br>Roughness → G<br>Metalness → B</p>
            </div>

            <div class="panel-section">
              <div class="control">
                <div class="control-head">
                  <label class="control-label" for="channels-size">Output size</label>
                  <span class="control-value" id="channels-size-value">1024 px</span>
                </div>
                <div class="select-wrap">
                  <select id="channels-size">
                    <option value="512">512 px</option>
                    <option value="1024" selected>1024 px</option>
                    <option value="2048">2048 px</option>
                  </select>
                </div>
              </div>
              <p class="panel-note" style="margin-top:10px">Maps are resized to the output. Missing channels are black; missing alpha is opaque.</p>
            </div>

            <div class="panel-section">
              <button class="button button-solid" id="channels-download" type="button" style="width:100%" disabled>${icon('download', 14)} Download RGBA</button>
            </div>
          </div>
        </aside>

        <section class="stage" id="channels-stage">
          <div class="stage-top">
            <span class="stage-label">RGBA composite</span>
            <span class="stage-label" id="channels-count">0 of 4 channels</span>
          </div>
          <div class="stage-body">
            <div class="dropzone" id="channels-drop" role="button" tabindex="0" aria-label="Choose grayscale channel maps">
              <div class="drop-icon">${icon('layers', 20)}</div>
              <h3>Drop grayscale maps</h3>
              <p>Add up to four. They fill Red, Green, Blue and Alpha in order. Or click a channel on the left.</p>
              <span class="button button-outline button-small">Choose files</span>
              <span class="stage-empty-note">PNG, JPG or WebP · processed locally</span>
            </div>
            <div class="channel-preview-wrap" id="channels-preview-wrap" hidden>
              <canvas class="channel-preview" id="channels-preview" aria-label="Packed RGBA texture preview"></canvas>
            </div>
          </div>
          <span class="stage-caption" id="channels-caption">Waiting for maps</span>
          <span class="stage-caption right" id="channels-stat">—</span>
        </section>
      </div>
    </div>
  `;

  const input = makeInput('image/*', true);
  el.appendChild(input);

  const stage = el.querySelector('#channels-stage');
  const drop = el.querySelector('#channels-drop');
  const previewWrap = el.querySelector('#channels-preview-wrap');
  const previewCanvas = el.querySelector('#channels-preview');
  const countLabel = el.querySelector('#channels-count');
  const caption = el.querySelector('#channels-caption');
  const stat = el.querySelector('#channels-stat');
  const clearButton = el.querySelector('#channels-clear');
  const downloadButton = el.querySelector('#channels-download');
  const sizeSelect = el.querySelector('#channels-size');
  const sizeValue = el.querySelector('#channels-size-value');

  const state = Object.fromEntries(SLOTS.map((slot) => [slot.key, { canvas: null, name: '' }]));
  let pendingSlot = null;
  let disposed = false;
  let previewToken = 0;

  function anyLoaded() {
    return SLOTS.some((slot) => state[slot.key].canvas);
  }

  function updateUI() {
    for (const slot of SLOTS) {
      const item = state[slot.key];
      const slotEl = el.querySelector(`[data-slot="${slot.key}"]`);
      const thumb = el.querySelector(`[data-thumb="${slot.key}"]`);
      const empty = el.querySelector(`[data-empty="${slot.key}"]`);
      const name = el.querySelector(`[data-name="${slot.key}"]`);
      const remove = el.querySelector(`[data-remove="${slot.key}"]`);
      const loaded = Boolean(item.canvas);
      slotEl.classList.toggle('has-file', loaded);
      thumb.hidden = !loaded;
      empty.hidden = loaded;
      remove.hidden = !loaded;
      name.textContent = loaded ? item.name : '';
      name.title = item.name;
      if (loaded) drawThumb(slot.key);
    }
    const loaded = anyLoaded();
    clearButton.disabled = !loaded;
    downloadButton.disabled = !loaded;
    drop.hidden = loaded;
    previewWrap.hidden = !loaded;
    countLabel.textContent = `${SLOTS.filter((slot) => state[slot.key].canvas).length} of 4 channels`;
    if (!loaded) stat.textContent = '—';
    caption.textContent = loaded ? 'RGBA composite · alpha preserved' : 'Waiting for maps';
  }

  function drawThumb(key) {
    const source = state[key].canvas;
    const thumb = el.querySelector(`[data-thumb="${key}"]`);
    if (!source || !thumb) return;
    const ctx = thumb.getContext('2d');
    ctx.clearRect(0, 0, thumb.width, thumb.height);
    const scale = Math.max(thumb.width / source.width, thumb.height / source.height);
    const w = source.width * scale;
    const h = source.height * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, (thumb.width - w) / 2, (thumb.height - h) / 2, w, h);
  }

  function renderComposite() {
    if (!anyLoaded()) {
      updateUI();
      return;
    }
    const token = ++previewToken;
    const size = Number(sizeSelect.value);
    const canvases = {};
    for (const slot of SLOTS) {
      const source = state[slot.key].canvas;
      if (!source) continue;
      const scaled = makeCanvas(size, size);
      const ctx = scaled.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, size, size);
      canvases[slot.key] = ctx.getImageData(0, 0, size, size).data;
    }

    if (token !== previewToken) return;

    previewCanvas.width = size;
    previewCanvas.height = size;
    const ctx = previewCanvas.getContext('2d');
    const imageData = ctx.createImageData(size, size);
    const out = imageData.data;
    for (let i = 0; i < out.length; i += 4) {
      const r = canvases.r ? canvases.r[i] * 0.2126 + canvases.r[i + 1] * 0.7152 + canvases.r[i + 2] * 0.0722 : 0;
      const g = canvases.g ? canvases.g[i] * 0.2126 + canvases.g[i + 1] * 0.7152 + canvases.g[i + 2] * 0.0722 : 0;
      const b = canvases.b ? canvases.b[i] * 0.2126 + canvases.b[i + 1] * 0.7152 + canvases.b[i + 2] * 0.0722 : 0;
      const a = canvases.a ? canvases.a[i] * 0.2126 + canvases.a[i + 1] * 0.7152 + canvases.a[i + 2] * 0.0722 : 255;
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = a;
    }
    ctx.putImageData(imageData, 0, 0);
    if (token !== previewToken) return;
    updateUI();
    stat.textContent = `${formatDim(size, size)} · ${SLOTS.filter((slot) => state[slot.key].canvas).length} channels`;
  }

  function assignFiles(files, startKey = null) {
    const images = files.filter((file) => file.type.startsWith('image/'));
    if (!images.length) {
      toast('Those files are not images.');
      return;
    }
    let startIndex = startKey ? SLOTS.findIndex((slot) => slot.key === startKey) : SLOTS.findIndex((slot) => !state[slot.key].canvas);
    if (startIndex < 0) startIndex = 0;
    let assigned = 0;

    const loadOne = async (file, key) => {
      try {
        const loaded = await loadImageFile(file);
        const canvas = imageToCanvas(loaded.image, 2048);
        URL.revokeObjectURL(loaded.url);
        if (disposed) return;
        state[key] = { canvas, name: file.name };
        updateUI();
        renderComposite();
        assigned += 1;
      } catch (error) {
        console.error(error);
        toast(`Could not read ${file.name}.`);
      }
    };

    (async () => {
      for (let i = 0; i < images.length && i < SLOTS.length; i += 1) {
        const index = startIndex + i;
        if (index >= SLOTS.length) break;
        await loadOne(images[i], SLOTS[index].key);
      }
      if (assigned) toast(`${assigned} map${assigned > 1 ? 's' : ''} packed.`);
    })();
  }

  function openPicker(key = null) {
    pendingSlot = key;
    input.click();
  }

  for (const slot of SLOTS) {
    const slotEl = el.querySelector(`[data-slot="${slot.key}"]`);
    slotEl.addEventListener('click', (event) => {
      if (event.target.closest('[data-remove]')) return;
      openPicker(slot.key);
    });
    slotEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openPicker(slot.key);
      }
    });
    el.querySelector(`[data-remove="${slot.key}"]`).addEventListener('click', (event) => {
      event.stopPropagation();
      state[slot.key] = { canvas: null, name: '' };
      updateUI();
      renderComposite();
      toast(`${slot.label} channel cleared.`);
    });
  }

  drop.addEventListener('click', () => openPicker(null));
  drop.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker(null);
    }
  });
  input.addEventListener('change', () => {
    const files = input.files ? [...input.files] : [];
    if (files.length) assignFiles(files, pendingSlot);
    pendingSlot = null;
    input.value = '';
  });

  clearButton.addEventListener('click', () => {
    for (const slot of SLOTS) state[slot.key] = { canvas: null, name: '' };
    updateUI();
    renderComposite();
    toast('All channels cleared.');
  });

  sizeSelect.addEventListener('change', () => {
    sizeValue.textContent = `${sizeSelect.value} px`;
    renderComposite();
  });

  downloadButton.addEventListener('click', () => {
    if (!anyLoaded()) return;
    downloadCanvas(previewCanvas, `channels-${sizeSelect.value}.png`);
    toast('RGBA texture saved.');
  });

  const unbindDrop = setupDrop(stage, (files) => assignFiles(files));
  updateUI();

  return {
    el,
    destroy() {
      disposed = true;
      unbindDrop();
    },
  };
}
