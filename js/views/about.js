import { icon } from '../lib/icons.js';

export function AboutView() {
  const el = document.createElement('div');
  el.className = 'view about-page';
  el.innerHTML = `
    <div class="shell">
      <a class="back-link" href="#/">${icon('arrowLeft', 13)} Toolkit</a>

      <section class="about-hero" style="margin-top:26px">
        <div>
          <p class="eyebrow">About Kiln · Nohci Software</p>
          <h1>Tools for the<br>people who<br>build worlds.</h1>
        </div>
        <p>Kiln is a small workshop of browser tools for game makers, made by Nohci Software. No dashboards, no accounts, no upload queue — just the utility, close at hand.</p>
      </section>

      <section class="about-manifesto">
        <h2>A small workshop,<br>not a platform.</h2>
        <div class="body-copy">
          <p>Kiln started with a familiar annoyance: needing four different tools, three browser tabs and an upload queue just to turn one texture into a normal map. So we built the utility we wanted — one quiet workspace, a handful of honest controls, and an export button.</p>
          <p>Every tool runs locally. Files are read by the browser's Canvas API and <strong>never sent anywhere</strong>. After the first visit the site works offline. There is no analytics, no sign-up and no watermark on anything you make.</p>
          <p>The tools are deliberately small. Each one does a narrow job, does it quickly, and gets out of the way. That is the whole product.</p>
          <div class="about-links">
            <a href="#/normal">Open Normal</a>
            <a href="https://github.com/nohci-software/kiln" target="_blank" rel="noreferrer">GitHub ↗</a>
          </div>
        </div>
      </section>

      <section class="about-facts">
        <div class="about-fact">
          <div class="about-fact-value">05</div>
          <div class="about-fact-label">Tools</div>
        </div>
        <div class="about-fact">
          <div class="about-fact-value">100%</div>
          <div class="about-fact-label">On-device</div>
        </div>
        <div class="about-fact">
          <div class="about-fact-value">0</div>
          <div class="about-fact-label">Accounts</div>
        </div>
        <div class="about-fact">
          <div class="about-fact-value">MIT</div>
          <div class="about-fact-label">License</div>
        </div>
      </section>

      <section class="about-colophon">
        <div class="colophon-block">
          <p class="footer-label">Method</p>
          <p>Vanilla web platform — ES modules, Canvas 2D and a service worker. System type, no frameworks, no tracking.</p>
        </div>
        <div class="colophon-block">
          <p class="footer-label">Nohci Software</p>
          <p>We make small, careful tools for people who care about craft. Kiln is the first of them.</p>
        </div>
        <div class="colophon-block">
          <p class="footer-label">Version</p>
          <p>Kiln 1.0 — 2026. Built to be forked. The source is released under the MIT license.</p>
        </div>
      </section>
    </div>
  `;
  return { el };
}
