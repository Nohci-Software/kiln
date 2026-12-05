import { takeHandoff } from '../lib/handoff.js';
import { icon } from '../lib/icons.js';
import { buildMaterial } from '../lib/normal.js';
import { SpherePreview } from '../lib/preview.js';
import {
  bindRange, downloadCanvas, formatDim, loadImageFile, loadImageURL, makeCanvas, makeInput, setupDrop,
  setupSegmented, setupSwitch, stripExtension, toast,
} from '../lib/util.js';

const DEFAULTS = {
  strength: 1.3,
  detail: 0.45,
  blur: 1.5,
  roughness: 0.55,
  cavity: 0.65,
  size: 1024,
};

const MAP_INFO = [
  { key: 'normal', label: 'Normal', meta: 'Tangent space', suffix: 'normal' },
  { key: 'heightMap', label: 'Height', meta: 'Grayscale', suffix: 'height' },
  { key: 'roughness', label: 'Roughness', meta: 'Grayscale', suffix: 'roughness' },
  { key: 'ao', label: 'Occlusion', meta: 'Grayscale', suffix: 'ao' },
];

export function NormalView() {
  const el = document.createElement('div');
  el.className = 'view tool-page';
  el.innerHTML = `
    <div class="shell">
      <a class="back-link" href="#/">${icon('arrowLeft', 13)} Toolkit</a>

      <header class="tool-head">
        <div>
          <div class="tool-head-title">
            <span class="tool-num">01</span>
            <h1>Normal</h1>
          </div>
        </div>
        <p class="tool-lede">Derive a full material set from a single image. <strong>Height becomes surface.</strong> Fine-tune it, look at it under a moving light, take the maps.</p>
      </header>

      <div class="workspace">
        <aside class="panel">
          <div class="panel-head">
            <span class="panel-title">Material</span>
            <button class="text-button" id="normal-reset" type="button" style="padding:2px 6px;font-size:11px">Reset</button>
          </div>
          <div class="panel-body">
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="normal-strength">Strength</label>
                <span class="control-value" id="normal-strength-value">1.3×</span>
              </div>
              <input id="normal-strength" type="range" min="0.2" max="4" step="0.1" value="1.3">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="normal-detail">Fine detail</label>
                <span class="control-value" id="normal-detail-value">45%</span>
              </div>
              <input id="normal-detail" type="range" min="0" max="1.5" step="0.05" value="0.45">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="normal-blur">Pre-smooth</label>
                <span class="control-value" id="normal-blur-value">1.5 px</span>
              </div>
              <input id="normal-blur" type="range" min="0" max="10" step="0.5" value="1.5">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="normal-roughness">Roughness</label>
                <span class="control-value" id="normal-roughness-value">55%</span>
              </div>
              <input id="normal-roughness" type="range" min="0" max="1" step="0.01" value="0.55">
            </div>
            <div class="control">
              <div class="control-head">
                <label class="control-label" for="normal-cavity">Cavity</label>
                <span class="control-value" id="normal-cavity-value">65%</span>
              </div>
              <input id="normal-cavity" type="range" min="0" max="2" step="0.05" value="0.65">
            </div>

            <div class="panel-section">
              <div class="switch-row">
                <span class="switch-copy">Seamless edges<small>Wrap gradients at the border</small></span>
                <button class="switch" id="normal-tiling" type="button" role="switch" aria-checked="true" aria-label="Seamless edges"></button>
              </div>
              <div class="switch-row">
                <span class="switch-copy">Invert height<small>Turn valleys into peaks</small></span>
                <button class="switch" id="normal-invert" type="button" role="switch" aria-checked="false" aria-label="Invert height"></button>
              </div>
              <div class="switch-row">
                <span class="switch-copy">Flip green<small>DirectX instead of OpenGL</small></span>
                <button class="switch" id="normal-flip" type="button" role="switch" aria-checked="false" aria-label="Flip green channel"></button>
              </div>
            </div>

            <div class="panel-section">
              <div class="control">
                <div class="control-head">
                  <label class="control-label" for="normal-size">Output size</label>
                  <span class="control-value" id="normal-size-value">1024 px</span>
                </div>
                <div class="select-wrap">
                  <select id="normal-size">
                    <option value="512">512 px — draft</option>
                    <option value="1024" selected>1024 px — standard</option>
                    <option value="2048">2048 px — large</option>
                  </select>
                </div>
              </div>
              <p class="panel-note" style="margin-top:10px">The longest side is capped at the selected size. 1024 px is enough for most game textures.</p>
            </div>

            <div class="panel-section" id="normal-maps-section" hidden>
              <p class="panel-title" style="margin-bottom:10px">Outputs</p>
              <div class="maps" id="normal-maps"></div>
            </div>
          </div>
        </aside>

        <section class="stage" id="normal-stage">
          <div class="stage-top">
            <div class="segmented" id="normal-views" role="tablist" aria-label="Preview mode">
              <button type="button" data-value="material" aria-selected="true">Material</button>
              <button type="button" data-value="normal">Normal</button>
              <button type="button" data-value="height">Height</button>
              <button type="button" data-value="roughness">Rough</button>
              <button type="button" data-value="ao">AO</button>
            </div>
            <div class="toolbar-row">
              <span class="stage-label" id="normal-file">No image</span>
              <button class="text-button" id="normal-replace" type="button" hidden style="padding:4px 8px;font-size:11px">Replace</button>
            </div>
          </div>
          <div class="stage-body" id="normal-stage-body">
            <div class="dropzone" id="normal-drop" role="button" tabindex="0" aria-label="Choose a texture image">
              <div class="drop-icon">${icon('image', 20)}</div>
              <h3>Drop a texture here</h3>
              <p>PNG, JPG or WebP. Best results come from an opaque height map or a high-contrast photograph.</p>
              <span class="button button-outline button-small">Choose file</span>
              <span class="stage-empty-note">or paste an image · nothing is uploaded</span>
            </div>
            <canvas class="material-canvas" id="normal-sphere" hidden aria-label="Material preview. Move the pointer to move the light."></canvas>
            <div class="flat-wrap" id="normal-flat" hidden>
              <canvas class="flat-canvas" id="normal-flat-canvas" aria-label="Flat map preview"></canvas>
            </div>
          </div>
          <span class="stage-caption" id="normal-caption">No source loaded</span>
          <span class="stage-caption right" id="normal-stat">—</span>
        </section>
      </div>
    </div>
  `;

  const input = makeInput();
  el.appendChild(input);

  const stage = el.querySelector('#normal-stage');
  const drop = el.querySelector('#normal-drop');
  const sphereCanvas = el.querySelector('#normal-sphere');
  const flatWrap = el.querySelector('#normal-flat');
  const flatCanvas = el.querySelector('#normal-flat-canvas');
  const fileLabel = el.querySelector('#normal-file');
  const replaceButton = el.querySelector('#normal-replace');
  const caption = el.querySelector('#normal-caption');
  const stat = el.querySelector('#normal-stat');
  const mapsSection = el.querySelector('#normal-maps-section');
  const mapsList = el.querySelector('#normal-maps');
  const sizeLabel = el.querySelector('#normal-size-value');

  let sourceImage = null;
  let sourceURL = null;
  let baseName = 'texture';
  let material = null;
  let preview = null;
  let mode = 'material';
  let processTimer = 0;
  let disposed = false;
  let busy = false;
  let pending = false;

  const setMode = setupSegmented(el.querySelector('#normal-views'), 'material', (value) => {
    mode = value;
    if (!material) return;
    showMode();
  });
  const setTiling = setupSwitch(el.querySelector('#normal-tiling'), true, scheduleProcess);
  const setInvert = setupSwitch(el.querySelector('#normal-invert'), false, scheduleProcess);
  const setFlip = setupSwitch(el.querySelector('#normal-flip'), false, scheduleProcess);

  const strength = el.querySelector('#normal-strength');
  const detail = el.querySelector('#normal-detail');
  const blur = el.querySelector('#normal-blur');
  const roughness = el.querySelector('#normal-roughness');
  const cavity = el.querySelector('#normal-cavity');
  const sizeSelect = el.querySelector('#normal-size');

  bindRange(strength, el.querySelector('#normal-strength-value'), scheduleProcess, (v) => `${v.toFixed(1)}×`);
  bindRange(detail, el.querySelector('#normal-detail-value'), scheduleProcess, (v) => `${Math.round(v * 100)}%`);
  bindRange(blur, el.querySelector('#normal-blur-value'), scheduleProcess, (v) => `${v} px`);
  bindRange(roughness, el.querySelector('#normal-roughness-value'), scheduleProcess, (v) => `${Math.round(v * 100)}%`);
  bindRange(cavity, el.querySelector('#normal-cavity-value'), scheduleProcess, (v) => `${Math.round(v * 100)}%`);

  function readOptions() {
    return {
      strength: Number(strength.value),
      detail: Number(detail.value),
      blur: Number(blur.value),
      roughness: Number(roughness.value),
      cavity: Number(cavity.value),
      invert: el.querySelector('#normal-invert').getAttribute('aria-checked') === 'true',
      flipY: el.querySelector('#normal-flip').getAttribute('aria-checked') === 'true',
      tiling: el.querySelector('#normal-tiling').getAttribute('aria-checked') === 'true',
    };
  }

  function setBusy(value) {
    busy = value;
    if (value) {
      fileLabel.textContent = 'Processing…';
      caption.textContent = 'Deriving maps';
    }
  }

  function scheduleProcess() {
    if (!sourceImage || disposed) return;
    clearTimeout(processTimer);
    processTimer = setTimeout(process, 80);
    if (fileLabel.textContent !== 'Processing…') caption.textContent = 'Queued';
  }

  function process() {
    if (!sourceImage || disposed) return;
    if (busy) { pending = true; return; }
    setBusy(true);
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (disposed || !sourceImage) { setBusy(false); return; }
        try {
          const max = Number(sizeSelect.value);
          const scale = Math.min(1, max / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight));
          const width = Math.max(1, Math.round(sourceImage.naturalWidth * scale));
          const height = Math.max(1, Math.round(sourceImage.naturalHeight * scale));
          const sourceCanvas = makeCanvas(width, height);
          const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(sourceImage, 0, 0, width, height);

          material = buildMaterial(sourceCanvas, readOptions());
          sizeLabel.textContent = `${max} px`;
          fileLabel.textContent = baseName + '.png';
          fileLabel.title = baseName;
          stat.textContent = `${formatDim(material.width, material.height)} · 4 maps`;
          caption.textContent = mode === 'material' ? 'Drag to move the light' : 'Flat preview';
          mapsSection.hidden = false;
          renderMapRows();
          showMode();
          if (!preview) {
            preview = new SpherePreview(sphereCanvas, { repeat: 1 });
          }
          preview.setMaps(material.sampling);
        } catch (error) {
          console.error(error);
          toast('Something went wrong while building the material.');
        } finally {
          setBusy(false);
          if (pending) {
            pending = false;
            scheduleProcess();
          }
        }
      }, 16);
    });
  }

  function renderMapRows() {
    mapsList.innerHTML = MAP_INFO.map((info) => `
      <div class="map-row" data-map="${info.key}">
        <canvas class="map-chip" width="52" height="52" data-chip="${info.key}"></canvas>
        <div class="map-info">
          <div class="map-name">${info.label}</div>
          <div class="map-meta">${info.meta}</div>
        </div>
        <button class="map-download" type="button" data-download="${info.key}" aria-label="Download ${info.label} map">${icon('download', 14)}</button>
      </div>
    `).join('');

    for (const info of MAP_INFO) {
      const chip = mapsList.querySelector(`[data-chip="${info.key}"]`);
      const ctx = chip.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(material[info.key], 0, 0, chip.width, chip.height);
    }
    mapsList.querySelectorAll('[data-download]').forEach((button) => {
      button.addEventListener('click', () => {
        if (!material) return;
        const info = MAP_INFO.find((entry) => entry.key === button.dataset.download);
        if (!info) return;
        downloadCanvas(material[info.key], `${baseName}-${info.suffix}.png`);
        toast(`${info.label} map saved.`);
      });
    });
  }

  function drawFlat(key) {
    if (!material) return;
    const canvas = key === 'height' ? material.heightMap : material[key] || material.normal;
    flatCanvas.width = canvas.width;
    flatCanvas.height = canvas.height;
    const ctx = flatCanvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, flatCanvas.width, flatCanvas.height);
    ctx.drawImage(canvas, 0, 0);
  }

  function showMode() {
    drop.hidden = true;
    const materialMode = mode === 'material';
    sphereCanvas.hidden = !materialMode;
    flatWrap.hidden = materialMode;
    if (materialMode) {
      caption.textContent = 'Drag to move the light';
      preview?.resize();
    } else {
      drawFlat(mode);
      caption.textContent = MAP_INFO.find((info) => info.key === mode || (mode === 'height' && info.key === 'heightMap'))?.label || 'Flat preview';
    }
  }

  function applyImage(image, fileName, objectURL) {
    if (disposed) {
      if (objectURL) URL.revokeObjectURL(objectURL);
      return;
    }
    if (sourceURL) URL.revokeObjectURL(sourceURL);
    sourceURL = objectURL || null;
    sourceImage = image;
    baseName = stripExtension(fileName).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'texture';
    drop.hidden = true;
    replaceButton.hidden = false;
    fileLabel.textContent = fileName;
    fileLabel.title = fileName;
    sizeLabel.textContent = `${sizeSelect.value} px`;
    process();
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
      toast('Source loaded. Adjust the surface on the left.', 2200);
    } catch (error) {
      console.error(error);
      toast('That image could not be read.');
    }
  }

  sizeSelect.addEventListener('change', () => {
    sizeLabel.textContent = `${sizeSelect.value} px`;
    if (sourceImage) process();
  });

  el.querySelector('#normal-reset').addEventListener('click', () => {
    strength.value = DEFAULTS.strength;
    detail.value = DEFAULTS.detail;
    blur.value = DEFAULTS.blur;
    roughness.value = DEFAULTS.roughness;
    cavity.value = DEFAULTS.cavity;
    sizeSelect.value = String(DEFAULTS.size);
    strength.dispatchEvent(new Event('input'));
    detail.dispatchEvent(new Event('input'));
    blur.dispatchEvent(new Event('input'));
    roughness.dispatchEvent(new Event('input'));
    cavity.dispatchEvent(new Event('input'));
    setTiling(true);
    setInvert(false);
    setFlip(false);
    if (sourceImage) process();
    toast('Controls reset.');
  });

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

  const handoff = takeHandoff();
  if (handoff) {
    loadImageURL(handoff.src)
      .then((image) => {
        if (disposed) return;
        applyImage(image, handoff.name, null);
        toast('Noise loaded into Normal.');
      })
      .catch(() => toast('The noise field could not be handed over.'));
  }

  return {
    el,
    destroy() {
      disposed = true;
      clearTimeout(processTimer);
      document.removeEventListener('paste', onPaste);
      unbindDrop();
      preview?.dispose();
      preview = null;
      if (sourceURL) URL.revokeObjectURL(sourceURL);
    },
  };
}
