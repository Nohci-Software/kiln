import { initPwa } from './pwa.js';
import { AboutView } from './views/about.js';
import { AtlasView } from './views/atlas.js';
import { ChannelsView } from './views/channels.js';
import { HomeView } from './views/home.js';
import { NoiseView } from './views/noise.js';
import { NormalView } from './views/normal.js';
import { PaletteView } from './views/palette.js';
import { icon } from './lib/icons.js';

const routes = {
  '/': { view: HomeView, title: 'Kiln — A quiet toolkit for game makers' },
  '/normal': { view: NormalView, title: 'Normal maps — Kiln', tool: true },
  '/noise': { view: NoiseView, title: 'Tileable noise — Kiln', tool: true },
  '/channels': { view: ChannelsView, title: 'Channel packing — Kiln', tool: true },
  '/palette': { view: PaletteView, title: 'Palette extraction — Kiln', tool: true },
  '/atlas': { view: AtlasView, title: 'Sprite atlas — Kiln', tool: true },
  '/about': { view: AboutView, title: 'About — Kiln' },
};

const main = document.getElementById('main');
const header = document.querySelector('.site-header');
const root = document.documentElement;
const themeButton = document.getElementById('theme-toggle');
const themeMeta = document.querySelector('meta[name="theme-color"]');

let activeView = null;

function currentPath() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const path = raw.split('?')[0].replace(/\/+$/, '');
  return path || '/';
}

function notFoundView() {
  const el = document.createElement('div');
  el.className = 'view tool-page';
  el.innerHTML = `
    <div class="shell" style="padding-top:60px">
      <p class="eyebrow">404 — Out of range</p>
      <h1 style="font-size:clamp(54px,9vw,120px);line-height:.92;letter-spacing:-.05em;font-weight:500;margin-top:22px">This page left<br>the kiln.</h1>
      <p class="tool-lede" style="margin-top:22px;max-width:380px">The tool you were looking for is not here. The toolkit still is.</p>
      <div class="hero-actions">
        <a class="button button-solid" href="#/">Back to the toolkit ${icon('arrowRight', 15)}</a>
      </div>
    </div>
  `;
  return { el };
}

function updateNav(path) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const target = link.dataset.nav;
    const isActive = target === 'home' ? path === '/' || routes[path]?.tool : target === 'about' && path === '/about';
    link.classList.toggle('is-active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function render() {
  const path = currentPath();
  const route = routes[path];
  const factory = route?.view || notFoundView;

  if (activeView?.destroy) activeView.destroy();
  activeView = null;

  try {
    const view = factory();
    main.replaceChildren(view.el);
    view.mount?.();
    activeView = view;
  } catch (error) {
    console.error(error);
    main.replaceChildren();
    const fallback = document.createElement('div');
    fallback.className = 'shell tool-page';
    fallback.innerHTML = `
      <p class="eyebrow">Something broke</p>
      <h1 style="margin-top:20px;font-size:clamp(38px,5vw,60px);letter-spacing:-.04em;font-weight:500">This tool did not start.</h1>
      <p class="tool-lede" style="margin-top:14px">Reload the page to try again. Your files never left the browser.</p>
      <div class="hero-actions"><button class="button button-solid" type="button" onclick="location.reload()">Reload</button></div>
    `;
    main.appendChild(fallback);
  }

  document.title = route?.title || 'Page not found — Kiln';
  updateNav(path);
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
}

function applyTheme(theme, persist = false) {
  root.dataset.theme = theme;
  if (persist) {
    root.dataset.themeSource = theme;
    localStorage.setItem('kiln:theme', theme);
  }
  const lightIcon = themeButton?.querySelector('[data-theme-icon="light"]');
  const darkIcon = themeButton?.querySelector('[data-theme-icon="dark"]');
  if (lightIcon) lightIcon.hidden = theme !== 'dark';
  if (darkIcon) darkIcon.hidden = theme !== 'light';
  themeButton?.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
  themeButton?.setAttribute('title', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
  if (themeMeta) {
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (bg) themeMeta.setAttribute('content', bg);
  }
  window.dispatchEvent(new Event('kiln:theme'));
}

themeButton?.addEventListener('click', () => {
  applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
});

function onScroll() {
  header?.classList.toggle('is-scrolled', window.scrollY > 6);
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

window.addEventListener('hashchange', render);
applyTheme(root.dataset.theme || 'light');
render();

initPwa();
