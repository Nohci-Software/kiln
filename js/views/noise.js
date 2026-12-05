import { setHandoff } from '../lib/handoff.js';
import { icon } from '../lib/icons.js';
import { fbm, noiseToCanvas } from '../lib/noise.js';
import {
  bindRange, downloadCanvas, formatDim, setupSegmented, setupSwitch, toast,
} from '../lib/util.js';

const PREVIEW_SIZE = 640;

export function NoiseView() {
  const el = document.createElement('div');
  el.className = 'view tool-page';
  el.innerHTML = `
    <div class="shell">
      <a class="back-link" href="#/">${icon('arrowLeft', 13)} Toolkit</a>

      <header class="tool-head">
        <div>
          <div class="tool-head-title">
            <span class="tool-num">02</span>
            <h1>Noise</h1>
          </div>
        </div>
        <p class="tool-lede">A seamless field in seconds. Built from periodic value noise, so the edges meet without a stitch. <strong>Use it as the source for stone, terrain or wear.</strong></p>
      </header>

      <div class="workspace">
        <aside class="panel">
          <div class="panel-head">
            <span class="panel-title">Field</span>
            <span class="label" id="noise-mode-label">fBm</span>
          </div>
          <div class="panel-body">
            <div class="segmented" id="noise-type" role="tablist" aria-label="Noise type" style="margin-bottom:18px;width:100%">
              <button type="button" data-value="clouds" aria-selected="true" style="flex:1">Clouds</button>
              <button type="button" data-value="ridged" aria-selected="false" style="flex:1">Ridged</button>
            </div>

            <div class="control">
              <div class="control-head">
                <label class="control-label" for="noise-scale">Feature scale</label>
                <span class="control-value" id="noise-scale-value">10 cells</span>
              </div>
              <input id="noise-scale" type="range" min="3" max="32" step="1" value="10">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="noise-octaves">Octaves</label>
                <span class="control-value" id="noise-octaves-value">5</span>
              </div>
              <input id="noise-octaves" type="range" min="1" max="8" step="1" value="5">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="noise-persistence">Persistence</label>
                <span class="control-value" id="noise-persistence-value">50%</span>
              </div>
              <input id="noise-persistence" type="range" min="0.2" max="0.8" step="0.01" value="0.5">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="noise-contrast">Contrast</label>
                <span class="control-value" id="noise-contrast-value">1.00×</span>
              </div>
              <input id="noise-contrast" type="range" min="0.4" max="2" step="0.02" value="1">
            </div>

            <div class="panel-section">
              <div class="control-head" style="margin-bottom:8px">
                <label class="control-label" for="noise-seed">Seed</label>
                <span class="control-value">Repeatable</span>
              </div>
              <div class="seed-row">
                <input class="number-input" id="noise-seed" type="number" min="1" max="99999" step="1" value="1977" aria-label="Seed">
                <button class="button button-outline button-small" id="noise-shuffle" type="button" style="flex:none">${icon('refresh', 13)} New</button>
              </div>
            </div>

            <div class="panel-section">
              <div class="switch-row">
                <span class="switch-copy">Invert<small>Swap light and dark</small></span>
                <button class="switch" id="noise-invert" type="button" role="switch" aria-checked="false" aria-label="Invert noise"></button>
              </div>
            </div>

            <div class="panel-section">
              <div class="control">
                <div class="control-head">
                  <label class="control-label" for="noise-size">Export size</label>
                  <span class="control-value" id="noise-size-value">1024 px</span>
                </div>
                <div class="select-wrap">
                  <select id="noise-size">
                    <option value="512">512 px</option>
                    <option value="1024" selected>1024 px</option>
                    <option value="2048">2048 px</option>
                  </select>
                </div>
              </div>
              <p class="panel-note" style="margin-top:10px">The preview stays light. The selected size is rendered only when you export or hand off.</p>
            </div>

            <div class="panel-section">
              <div class="panel-actions stack">
                <button class="button button-solid" id="noise-to-normal" type="button">Use in Normal ${icon('arrowRight', 14)}</button>
                <button class="button button-outline" id="noise-download" type="button">${icon('download', 14)} Download PNG</button>
              </div>
            </div>
          </div>
        </aside>

        <section class="stage" id="noise-stage">
          <div class="stage-top">
            <div class="segmented" id="noise-tiles" role="tablist" aria-label="Tiling preview">
              <button type="button" data-value="1" aria-selected="false">1×</button>
              <button type="button" data-value="2" aria-selected="true">2×</button>
              <button type="button" data-value="3" aria-selected="false">3×</button>
            </div>
            <span class="stage-label" id="noise-seed-label">SEED 1977 · 2×2 TILE</span>
          </div>
          <div class="stage-body">
            <canvas class="noise-canvas" id="noise-canvas" width="640" height="640" aria-label="Seamless noise field preview"></canvas>
          </div>
          <span class="stage-caption">Periodic fBm · seamless</span>
          <span class="stage-caption right" id="noise-stat">640 × 640 preview</span>
        </section>
      </div>
    </div>
  `;

  const canvas = el.querySelector('#noise-canvas');
  const ctx = canvas.getContext('2d');
  const seedInput = el.querySelector('#noise-seed');
  const sizeSelect = el.querySelector('#noise-size');
  const tilesLabel = el.querySelector('#noise-seed-label');
  const stat = el.querySelector('#noise-stat');
  const typeLabel = el.querySelector('#noise-mode-label');

  const scale = el.querySelector('#noise-scale');
  const octaves = el.querySelector('#noise-octaves');
  const persistence = el.querySelector('#noise-persistence');
  const contrast = el.querySelector('#noise-contrast');

  let type = 'clouds';
  let tiles = 2;
  let invert = false;
  let previewCanvas = null;
  let renderTimer = 0;
  let disposed = false;

  const setType = setupSegmented(el.querySelector('#noise-type'), 'clouds', (value) => {
    type = value;
    typeLabel.textContent = value === 'ridged' ? 'Ridged' : 'fBm';
    scheduleRender();
  });
  const setTiles = setupSegmented(el.querySelector('#noise-tiles'), '2', (value) => {
    tiles = Number(value);
    updateLabel();
    paint();
  });
  const setInvert = setupSwitch(el.querySelector('#noise-invert'), false, (value) => {
    invert = value;
    scheduleRender();
  });

  bindRange(scale, el.querySelector('#noise-scale-value'), scheduleRender, (v) => `${v} cells`);
  bindRange(octaves, el.querySelector('#noise-octaves-value'), scheduleRender, (v) => `${v}`);
  bindRange(persistence, el.querySelector('#noise-persistence-value'), scheduleRender, (v) => `${Math.round(v * 100)}%`);
  bindRange(contrast, el.querySelector('#noise-contrast-value'), scheduleRender, (v) => `${v.toFixed(2)}×`);

  function readOptions() {
    return {
      cells: Number(scale.value),
      octaves: Number(octaves.value),
      persistence: Number(persistence.value),
      contrast: Number(contrast.value),
      seed: Math.max(1, Math.min(99999, Math.round(Number(seedInput.value) || 1))),
      ridged: type === 'ridged',
      invert,
    };
  }

  function updateLabel() {
    tilesLabel.textContent = `SEED ${readOptions().seed} · ${tiles}×${tiles} TILE`;
    stat.textContent = `${formatDim(canvas.width, canvas.height)} preview · ${sizeSelect.value} export`;
  }

  function generate(size) {
    const options = readOptions();
    return noiseToCanvas(fbm({ width: size, height: size, ...options }), size, size);
  }

  function paint() {
    if (!previewCanvas) return;
    const size = canvas.width;
    const tileSize = size / tiles;
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, size, size);
    for (let y = 0; y < tiles; y += 1) {
      for (let x = 0; x < tiles; x += 1) {
        ctx.drawImage(previewCanvas, x * tileSize, y * tileSize, tileSize, tileSize);
      }
    }
    updateLabel();
  }

  function renderPreview() {
    if (disposed) return;
    previewCanvas = generate(PREVIEW_SIZE);
    paint();
  }

  function scheduleRender() {
    if (disposed) return;
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 90);
  }

  seedInput.addEventListener('input', scheduleRender);
  seedInput.addEventListener('change', () => {
    seedInput.value = String(readOptions().seed);
    scheduleRender();
  });
  el.querySelector('#noise-shuffle').addEventListener('click', () => {
    seedInput.value = String(Math.floor(Math.random() * 99998) + 1);
    renderPreview();
  });
  sizeSelect.addEventListener('change', () => {
    el.querySelector('#noise-size-value').textContent = `${sizeSelect.value} px`;
    updateLabel();
  });

  function withFullSize(action) {
    const size = Number(sizeSelect.value);
    toast(`Rendering ${size} px field…`, 1400);
    setTimeout(() => {
      if (disposed) return;
      try {
        action(generate(size), size);
      } catch (error) {
        console.error(error);
        toast('The field could not be rendered at that size.');
      }
    }, 40);
  }

  el.querySelector('#noise-download').addEventListener('click', () => {
    withFullSize((field, size) => {
      const options = readOptions();
      downloadCanvas(field, `noise-${options.seed}-${size}.png`);
      toast(`Noise field saved at ${size} px.`);
    });
  });

  el.querySelector('#noise-to-normal').addEventListener('click', () => {
    withFullSize((field) => {
      const options = readOptions();
      setHandoff({
        src: field.toDataURL('image/png'),
        name: `noise-${options.seed}.png`,
      });
      location.hash = '#/normal';
    });
  });

  renderPreview();

  return {
    el,
    destroy() {
      disposed = true;
      clearTimeout(renderTimer);
    },
  };
}
