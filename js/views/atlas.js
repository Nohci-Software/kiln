import { icon } from '../lib/icons.js';
import {
  downloadBlob, downloadCanvas, downloadText, escapeHTML, imageToCanvas, loadImageFile, makeCanvas,
  makeInput, setupDrop, setupSegmented, setupSwitch, stripExtension, toast, uniqueName,
} from '../lib/util.js';

function nextPowerOfTwo(value) {
  let size = 1;
  while (size < value) size *= 2;
  return size;
}

function alphaBounds(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let minX = canvas.width;
  let minY = canvas.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      if (data[(y * canvas.width + x) * 4 + 3] > 4) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, width: canvas.width, height: canvas.height };
  return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function thumbnail(canvas) {
  const thumb = makeCanvas(64, 64);
  const ctx = thumb.getContext('2d');
  const scale = Math.min(64 / canvas.width, 64 / canvas.height);
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, (64 - w) / 2, (64 - h) / 2, w, h);
  return thumb.toDataURL('image/png');
}

export function AtlasView() {
  const el = document.createElement('div');
  el.className = 'view tool-page';
  el.innerHTML = `
    <div class="shell">
      <a class="back-link" href="#/">${icon('arrowLeft', 13)} Toolkit</a>

      <header class="tool-head">
        <div>
          <div class="tool-head-title">
            <span class="tool-num">05</span>
            <h1>Atlas</h1>
          </div>
        </div>
        <p class="tool-lede">Pack a stack of sprites into one texture and a frame map your engine can read. <strong>Trim, pad, choose a format.</strong> The JSON comes with it.</p>
      </header>

      <div class="workspace">
        <aside class="panel">
          <div class="panel-head">
            <span class="panel-title">Sprites</span>
            <span class="label" id="atlas-count">0 frames</span>
          </div>
          <div class="panel-body">
            <button class="button button-outline button-small" id="atlas-add" type="button" style="width:100%">${icon('plus', 13)} Add sprites</button>
            <div class="atlas-files" id="atlas-files">
              <p class="empty-line" style="padding:16px 0" id="atlas-empty">No frames yet. Add a few PNGs or drop them on the stage.</p>
            </div>

            <div class="panel-section">
              <div class="control">
                <div class="control-head">
                  <label class="control-label" for="atlas-width">Max width</label>
                  <span class="control-value" id="atlas-width-value">2048 px</span>
                </div>
                <div class="select-wrap">
                  <select id="atlas-width">
                    <option value="512">512 px</option>
                    <option value="1024">1024 px</option>
                    <option value="2048" selected>2048 px</option>
                    <option value="4096">4096 px</option>
                  </select>
                </div>
              </div>
              <div class="control">
                <div class="control-head">
                  <label class="control-label" for="atlas-padding">Padding</label>
                  <span class="control-value" id="atlas-padding-value">2 px</span>
                </div>
                <input id="atlas-padding" type="range" min="0" max="16" step="1" value="2">
              </div>
              <div class="switch-row">
                <span class="switch-copy">Trim transparent edges<small>Keeps offsets in the JSON</small></span>
                <button class="switch" id="atlas-trim" type="button" role="switch" aria-checked="true" aria-label="Trim transparent edges"></button>
              </div>
              <div class="switch-row">
                <span class="switch-copy">Power of two<small>Round the atlas to 2ⁿ</small></span>
                <button class="switch" id="atlas-pot" type="button" role="switch" aria-checked="true" aria-label="Power of two"></button>
              </div>
              <div class="control" style="margin-top:16px">
                <div class="control-head">
                  <label class="control-label" for="atlas-format">JSON format</label>
                </div>
                <div class="select-wrap">
                  <select id="atlas-format">
                    <option value="hash" selected>Hash — TexturePacker</option>
                    <option value="array">Array</option>
                  </select>
                </div>
              </div>
            </div>

            <div class="panel-section">
              <div class="panel-actions stack">
                <button class="button button-solid" id="atlas-download" type="button" disabled>${icon('download', 14)} Download atlas</button>
                <button class="button button-outline" id="atlas-json" type="button" disabled>${icon('file', 14)} Download JSON</button>
              </div>
            </div>
          </div>
        </aside>

        <section class="stage" id="atlas-stage">
          <div class="stage-top">
            <div class="segmented" id="atlas-view" role="tablist" aria-label="Preview overlay">
              <button type="button" data-value="frames" aria-selected="true">Frames</button>
              <button type="button" data-value="clean" aria-selected="false">Clean</button>
            </div>
            <span class="stage-label" id="atlas-summary">No atlas</span>
          </div>
          <div class="stage-body">
            <div class="dropzone" id="atlas-drop" role="button" tabindex="0" aria-label="Choose sprite images">
              <div class="drop-icon">${icon('grid', 20)}</div>
              <h3>Drop sprite frames</h3>
              <p>PNG or WebP with transparency. They will be shelf-packed and labelled automatically.</p>
              <span class="button button-outline button-small">Choose sprites</span>
              <span class="stage-empty-note">Multiple files welcome · nothing is uploaded</span>
            </div>
            <div class="atlas-preview-wrap" id="atlas-preview-wrap" hidden>
              <canvas class="atlas-preview" id="atlas-preview" aria-label="Packed sprite atlas preview"></canvas>
            </div>
          </div>
          <span class="stage-caption" id="atlas-caption">Add frames to begin</span>
          <span class="stage-caption right" id="atlas-hint">Shelf packing</span>
        </section>
      </div>

      <div class="atlas-stats" id="atlas-stats" hidden>
        <div class="atlas-stat">
          <div class="atlas-stat-value" id="atlas-stat-frames">0</div>
          <div class="atlas-stat-label">Frames</div>
        </div>
        <div class="atlas-stat">
          <div class="atlas-stat-value" id="atlas-stat-size" style="font-size:16px;line-height:1.9">—</div>
          <div class="atlas-stat-label">Atlas size</div>
        </div>
        <div class="atlas-stat">
          <div class="atlas-stat-value" id="atlas-stat-fill">—</div>
          <div class="atlas-stat-label">Filled</div>
        </div>
      </div>
    </div>
  `;

  const input = makeInput('image/*', true);
  el.appendChild(input);

  const stage = el.querySelector('#atlas-stage');
  const drop = el.querySelector('#atlas-drop');
  const previewWrap = el.querySelector('#atlas-preview-wrap');
  const previewCanvas = el.querySelector('#atlas-preview');
  const filesList = el.querySelector('#atlas-files');
  const emptyNote = el.querySelector('#atlas-empty');
  const countLabel = el.querySelector('#atlas-count');
  const summary = el.querySelector('#atlas-summary');
  const stats = el.querySelector('#atlas-stats');
  const statFrames = el.querySelector('#atlas-stat-frames');
  const statSize = el.querySelector('#atlas-stat-size');
  const statFill = el.querySelector('#atlas-stat-fill');
  const caption = el.querySelector('#atlas-caption');
  const hint = el.querySelector('#atlas-hint');
  const addButton = el.querySelector('#atlas-add');
  const downloadButton = el.querySelector('#atlas-download');
  const jsonButton = el.querySelector('#atlas-json');
  const widthSelect = el.querySelector('#atlas-width');
  const widthValue = el.querySelector('#atlas-width-value');
  const paddingInput = el.querySelector('#atlas-padding');
  const paddingValue = el.querySelector('#atlas-padding-value');
  const formatSelect = el.querySelector('#atlas-format');

  let entries = [];
  let nextId = 1;
  let packed = null;
  let viewMode = 'frames';
  let trim = true;
  let pot = true;
  let disposed = false;
  let packToken = 0;

  const setView = setupSegmented(el.querySelector('#atlas-view'), 'frames', (value) => {
    viewMode = value;
    if (packed) drawPreview();
  });
  const setTrim = setupSwitch(el.querySelector('#atlas-trim'), true, (value) => {
    trim = value;
    repack();
  });
  const setPot = setupSwitch(el.querySelector('#atlas-pot'), true, (value) => {
    pot = value;
    repack();
  });

  paddingInput.addEventListener('input', () => {
    paddingValue.textContent = `${paddingInput.value} px`;
    const pct = (Number(paddingInput.value) / 16) * 100;
    paddingInput.style.setProperty('--pct', `${pct}%`);
    repack();
  });
  paddingInput.style.setProperty('--pct', '12.5%');

  widthSelect.addEventListener('change', () => {
    widthValue.textContent = `${widthSelect.value} px`;
    repack();
  });

  function renderFiles() {
    countLabel.textContent = `${entries.length} frame${entries.length === 1 ? '' : 's'}`;
    emptyNote.hidden = entries.length > 0;
    filesList.querySelectorAll('.atlas-file').forEach((node) => node.remove());
    if (!entries.length) {
      drop.hidden = false;
      previewWrap.hidden = true;
      stats.hidden = true;
      summary.textContent = 'No atlas';
      caption.textContent = 'Add frames to begin';
      downloadButton.disabled = true;
      jsonButton.disabled = true;
      filesList.classList.remove('is-scrollable');
      packed = null;
      return;
    }
    for (const entry of entries) {
      const row = document.createElement('div');
      row.className = 'atlas-file';
      row.innerHTML = `
        <img class="atlas-thumb" src="${entry.thumb}" alt="">
        <div class="atlas-file-info">
          <div class="atlas-file-name">${escapeHTML(entry.name)}</div>
          <div class="atlas-file-dim">${entry.width} × ${entry.height}</div>
        </div>
        <button class="atlas-file-remove" type="button" aria-label="Remove ${escapeHTML(entry.name)}">${icon('close', 11)}</button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        entries = entries.filter((item) => item.id !== entry.id);
        renderFiles();
        repack();
      });
      filesList.appendChild(row);
    }
    requestAnimationFrame(() => {
      filesList.classList.toggle('is-scrollable', filesList.scrollHeight > filesList.clientHeight + 2);
    });
  }

  function repack() {
    if (disposed) return;
    const token = ++packToken;
    if (!entries.length) {
      renderFiles();
      return;
    }
    const padding = Number(paddingInput.value);
    const requestedWidth = Number(widthSelect.value);
    const items = entries.map((entry) => {
      const bounds = trim ? entry.bounds : { x: 0, y: 0, width: entry.width, height: entry.height };
      return {
        entry,
        srcX: bounds.x,
        srcY: bounds.y,
        w: bounds.width,
        h: bounds.height,
        trimmed: trim && (bounds.width !== entry.width || bounds.height !== entry.height || bounds.x !== 0 || bounds.y !== 0),
      };
    });

    const widest = Math.max(...items.map((item) => item.w));
    const packWidth = Math.max(requestedWidth, widest);
    const order = items.slice().sort((a, b) => b.h - a.h || b.w - a.w);

    let x = 0;
    let y = 0;
    let shelfHeight = 0;
    let usedWidth = 0;
    let usedHeight = 0;

    for (const item of order) {
      if (x > 0 && x + item.w > packWidth) {
        y += shelfHeight + padding;
        x = 0;
        shelfHeight = 0;
      }
      item.x = x;
      item.y = y;
      x += item.w + padding;
      usedWidth = Math.max(usedWidth, item.x + item.w);
      shelfHeight = Math.max(shelfHeight, item.h);
      usedHeight = Math.max(usedHeight, item.y + item.h);
    }

    const width = pot ? nextPowerOfTwo(packWidth) : Math.max(1, usedWidth);
    const height = pot ? nextPowerOfTwo(Math.max(1, usedHeight)) : Math.max(1, usedHeight);

    const atlas = makeCanvas(width, height);
    const ctx = atlas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    for (const item of order) {
      ctx.drawImage(item.entry.canvas, item.srcX, item.srcY, item.w, item.h, item.x, item.y, item.w, item.h);
    }

    const usedNames = new Set();
    const frames = order.map((item) => {
      const key = uniqueName(stripExtension(item.entry.name) || 'frame', usedNames);
      return {
        name: key,
        x: item.x,
        y: item.y,
        w: item.w,
        h: item.h,
        trimmed: item.trimmed,
        sourceWidth: item.entry.width,
        sourceHeight: item.entry.height,
        sourceX: item.srcX,
        sourceY: item.srcY,
      };
    });

    const area = frames.reduce((sum, frame) => sum + frame.w * frame.h, 0);
    packed = { atlas, frames, width, height, fill: area / (width * height) };

    if (token !== packToken) return;

    countLabel.textContent = `${entries.length} frame${entries.length === 1 ? '' : 's'}`;
    drop.hidden = true;
    previewWrap.hidden = false;
    stats.hidden = false;
    statFrames.textContent = String(frames.length);
    statSize.textContent = `${width} × ${height}`;
    statSize.style.fontSize = '16px';
    statFill.textContent = `${Math.round(packed.fill * 100)}%`;
    summary.textContent = `${frames.length} frames · ${width} × ${height}`;
    caption.textContent = `${frames.length} frames packed locally`;
    hint.textContent = `${widthSelect.value} max · ${paddingInput.value} px padding`;
    downloadButton.disabled = false;
    jsonButton.disabled = false;
    drawPreview();
  }

  function drawPreview() {
    if (!packed) return;
    const { atlas, frames, width, height } = packed;
    const scale = Math.min(1, 1000 / width, 720 / height);
    const displayWidth = Math.max(1, Math.round(width * scale));
    const displayHeight = Math.max(1, Math.round(height * scale));
    previewCanvas.width = displayWidth;
    previewCanvas.height = displayHeight;
    const ctx = previewCanvas.getContext('2d');
    ctx.clearRect(0, 0, displayWidth, displayHeight);
    ctx.imageSmoothingEnabled = scale >= 0.98;
    ctx.drawImage(atlas, 0, 0, displayWidth, displayHeight);

    if (viewMode !== 'frames') return;

    ctx.save();
    ctx.lineWidth = 1;
    for (const frame of frames) {
      const x = frame.x * scale;
      const y = frame.y * scale;
      const w = frame.w * scale;
      const h = frame.h * scale;
      ctx.strokeStyle = 'rgba(0,0,0,.45)';
      ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
      if (w > 34 && h > 18) {
        const label = frame.name.length > 20 ? `${frame.name.slice(0, 19)}…` : frame.name;
        ctx.font = '10px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
        const textWidth = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(251,251,250,.92)';
        ctx.fillRect(x + 1, y + 1, Math.min(w - 2, textWidth + 10), 15);
        ctx.fillStyle = 'rgba(11,11,10,.88)';
        ctx.fillText(label, x + 6, y + 12);
      }
    }
    ctx.restore();
  }

  function buildJSON() {
    if (!packed) return null;
    const meta = {
      app: 'Kiln',
      version: '1.0',
      image: 'atlas.png',
      format: 'RGBA8888',
      size: { w: packed.width, h: packed.height },
      scale: '1',
    };
    if (formatSelect.value === 'array') {
      return {
        frames: packed.frames.map((frame) => ({
          filename: frame.name,
          frame: { x: frame.x, y: frame.y, w: frame.w, h: frame.h },
          rotated: false,
          trimmed: frame.trimmed,
          spriteSourceSize: { x: frame.sourceX, y: frame.sourceY, w: frame.w, h: frame.h },
          sourceSize: { w: frame.sourceWidth, h: frame.sourceHeight },
        })),
        meta,
      };
    }
    const frames = {};
    for (const frame of packed.frames) {
      frames[frame.name] = {
        frame: { x: frame.x, y: frame.y, w: frame.w, h: frame.h },
        rotated: false,
        trimmed: frame.trimmed,
        spriteSourceSize: { x: frame.sourceX, y: frame.sourceY, w: frame.w, h: frame.h },
        sourceSize: { w: frame.sourceWidth, h: frame.sourceHeight },
      };
    }
    return { frames, meta };
  }

  async function addFiles(files) {
    const images = files.filter((file) => file.type.startsWith('image/'));
    if (!images.length) {
      toast('Those files are not images.');
      return;
    }
    let added = 0;
    for (const file of images) {
      try {
        const loaded = await loadImageFile(file);
        const canvas = imageToCanvas(loaded.image, 4096);
        URL.revokeObjectURL(loaded.url);
        if (disposed) return;
        entries.push({
          id: nextId++,
          name: file.name,
          canvas,
          width: canvas.width,
          height: canvas.height,
          bounds: alphaBounds(canvas),
          thumb: thumbnail(canvas),
        });
        added += 1;
      } catch (error) {
        console.error(error);
        toast(`Could not read ${file.name}.`);
      }
    }
    if (!added) return;
    renderFiles();
    repack();
    toast(`${added} sprite${added === 1 ? '' : 's'} added.`);
  }

  function openPicker() {
    input.click();
  }

  addButton.addEventListener('click', openPicker);
  drop.addEventListener('click', openPicker);
  drop.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  });
  input.addEventListener('change', () => {
    if (input.files?.length) addFiles([...input.files]);
    input.value = '';
  });

  downloadButton.addEventListener('click', () => {
    if (!packed) return;
    downloadCanvas(packed.atlas, 'atlas.png');
    toast('Atlas saved. JSON is one click away.');
  });
  jsonButton.addEventListener('click', () => {
    const json = buildJSON();
    if (!json) return;
    downloadText(JSON.stringify(json, null, 2), 'atlas.json', 'application/json');
    toast('Frame map saved.');
  });

  const unbindDrop = setupDrop(stage, addFiles);
  renderFiles();

  return {
    el,
    destroy() {
      disposed = true;
      unbindDrop();
    },
  };
}
