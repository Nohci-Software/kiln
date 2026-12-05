import { icon } from '../lib/icons.js';
import { fbm, noiseToCanvas } from '../lib/noise.js';
import { buildMaterial } from '../lib/normal.js';
import { SpherePreview } from '../lib/preview.js';

const tools = [
  {
    id: 'normal',
    name: 'Normal',
    description: 'Turn a height map or photograph into normal, height, roughness and ambient occlusion maps.',
    meta: 'Texture',
  },
  {
    id: 'noise',
    name: 'Noise',
    description: 'Generate seamless fBm fields for stone, cloud, sand, wear and everything between.',
    meta: 'Source',
  },
  {
    id: 'channels',
    name: 'Channels',
    description: 'Pack four grayscale maps into one RGBA texture. Built for the ORM workflow.',
    meta: 'Pipeline',
  },
  {
    id: 'palette',
    name: 'Palette',
    description: 'Pull a disciplined colour set out of a reference image. Export hex, GPL or CSS.',
    meta: 'Colour',
  },
  {
    id: 'atlas',
    name: 'Atlas',
    description: 'Pack sprites into a clean atlas and export frames your engine can read.',
    meta: 'Sprite',
  },
];

export function HomeView() {
  const el = document.createElement('div');
  el.className = 'view';
  el.innerHTML = `
    <section class="home-hero">
      <div class="shell hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">Kiln — tools for game makers</p>
          <h1 class="hero-headline">Make the details<br><em>feel right.</em></h1>
          <p class="hero-lede">A small, local-first toolkit for the textures, colours and sprites behind your game. Everything runs in your browser — nothing is uploaded.</p>
          <div class="hero-actions">
            <a class="button button-solid" href="#/normal">Open the toolkit ${icon('arrowRight', 15)}</a>
            <a class="button button-outline" href="#/about">About Kiln</a>
          </div>
          <div class="hero-foot">
            <span>No account</span>
            <span>No uploads</span>
            <span>Works offline</span>
          </div>
        </div>

        <div class="specimen" aria-label="Interactive material preview">
          <span class="specimen-corner tl">Material 001</span>
          <span class="specimen-corner tr">Live</span>
          <span class="specimen-corner bl">Drag to light</span>
          <span class="specimen-corner br">Normal / AO</span>
          <span class="specimen-tick tl"></span>
          <span class="specimen-tick tr"></span>
          <span class="specimen-tick bl"></span>
          <span class="specimen-tick br"></span>
          <canvas id="hero-sphere" aria-label="A sphere shaded with a generated normal map. Move the pointer to change the light."></canvas>
        </div>
      </div>
    </section>

    <section class="shell home-section" id="tools">
      <div class="section-head">
        <div>
          <p class="eyebrow">The toolkit</p>
          <h2 class="section-title" style="margin-top:14px">Five tools. One quiet workspace.</h2>
        </div>
        <p class="section-note">01 — 05</p>
      </div>
      <nav class="tool-index" aria-label="Tools">
        ${tools.map((tool, index) => `
          <a class="tool-row" href="#/${tool.id}">
            <span class="tool-index-num">${String(index + 1).padStart(2, '0')}</span>
            <span class="tool-index-name">${tool.name}</span>
            <span class="tool-index-desc">${tool.description}</span>
            <span class="tool-index-meta">${tool.meta}</span>
            <span class="tool-row-arrow">${icon('arrowRight', 15)}</span>
          </a>
        `).join('')}
      </nav>
    </section>

    <section class="shell home-section">
      <div class="principles">
        <div>
          <p class="eyebrow" style="margin-bottom:22px">Principles</p>
          <h2 class="principles-statement">No uploads.<br>No accounts.<br><span>No telemetry.</span></h2>
        </div>
        <div class="principles-body">
          <p>Most tools ask you to hand over a file before they do anything. Kiln does the work on your machine with Canvas and a little math. Close the tab and nothing follows you.</p>
          <ul class="fact-list">
            <li><span>Processing</span><span>On-device</span></li>
            <li><span>Framework</span><span>None</span></li>
            <li><span>Outputs</span><span>PNG · JSON · GPL</span></li>
            <li><span>Source</span><span>MIT</span></li>
          </ul>
        </div>
      </div>
    </section>

    <section class="shell home-section">
      <div class="section-head">
        <div>
          <p class="eyebrow">How it works</p>
          <h2 class="section-title" style="margin-top:14px">Three steps, no ceremony.</h2>
        </div>
      </div>
      <div class="workflow">
        <div class="workflow-step">
          <p class="workflow-num">01</p>
          <h3 class="workflow-title">Drop</h3>
          <p class="workflow-text">Start with a photo, a height map, or a noise field. Drag it straight into the stage.</p>
        </div>
        <div class="workflow-step">
          <p class="workflow-num">02</p>
          <h3 class="workflow-title">Shape</h3>
          <p class="workflow-text">Use a handful of physical controls. Every preview updates as you work, in place.</p>
        </div>
        <div class="workflow-step">
          <p class="workflow-num">03</p>
          <h3 class="workflow-title">Take</h3>
          <p class="workflow-text">Download production-ready files. No export queue, no watermark, no sign-up.</p>
        </div>
      </div>
    </section>

    <section class="shell">
      <div class="closing">
        <div class="closing-inner">
          <div>
            <h2>Open a tool.<br>Close the tab.</h2>
            <p>Everything stays on your machine — and everything you make is yours.</p>
            <p class="closing-meta">Free / MIT / Offline-ready</p>
          </div>
          <a class="button button-solid" href="#/normal">Start with Normal ${icon('arrowRight', 15)}</a>
        </div>
      </div>
    </section>
  `;

  let preview = null;
  let disposed = false;

  return {
    el,
    mount() {
      const canvas = el.querySelector('#hero-sphere');
      if (!canvas) return;
      preview = new SpherePreview(canvas, { repeat: 1, initialLight: [-0.38, 0.42] });

      const build = () => {
        if (disposed) return;
        const size = 512;
        const field = fbm({
          width: size,
          height: size,
          cells: 5,
          octaves: 6,
          persistence: 0.52,
          seed: 1977,
          contrast: 1.08,
        });
        const height = noiseToCanvas(field, size, size);
        const material = buildMaterial(height, {
          strength: 1.45,
          detail: 0.38,
          blur: 1.4,
          roughness: 0.48,
          cavity: 0.5,
          tiling: true,
        });
        preview.setMaps(material.sampling);
      };

      if ('requestIdleCallback' in window) {
        requestIdleCallback(build, { timeout: 900 });
      } else {
        setTimeout(build, 60);
      }
    },
    destroy() {
      disposed = true;
      preview?.dispose();
      preview = null;
    },
  };
}
