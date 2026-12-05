import { isStandalone, toast } from './lib/util.js';

const DISMISS_KEY = 'kiln:install-dismissed';
const OFFERED_KEY = 'kiln:install-offered';
const COOLDOWN = 1000 * 60 * 60 * 24 * 30;
const IOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

export function initPwa() {
  const headerButton = document.getElementById('install-button');
  const banner = document.getElementById('install-banner');
  const acceptButton = document.getElementById('install-accept');
  const dismissButton = document.getElementById('install-dismiss');
  const footerTriggers = [...document.querySelectorAll('[data-install-trigger]')];

  let deferredPrompt = null;
  let bannerTimer = 0;
  let lastFocus = null;

  const standalone = () => isStandalone();
  const dismissedRecently = () => {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - at < COOLDOWN;
  };

  function updateButtons() {
    const available = !standalone() && (Boolean(deferredPrompt) || IOS);
    if (headerButton) headerButton.hidden = !available;
    footerTriggers.forEach((trigger) => { trigger.hidden = standalone(); });
  }

  function hideBanner() {
    clearTimeout(bannerTimer);
    banner.hidden = true;
    document.body.classList.remove('has-install-banner');
    lastFocus?.focus?.({ preventScroll: true });
    lastFocus = null;
  }

  function showBanner() {
    if (!banner || banner.hidden === false || standalone()) return;
    if (dismissedRecently() || sessionStorage.getItem(OFFERED_KEY)) return;
    sessionStorage.setItem(OFFERED_KEY, '1');
    banner.hidden = false;
    document.body.classList.add('has-install-banner');
    lastFocus = document.activeElement;
  }

  function scheduleBanner() {
    if (!deferredPrompt || standalone() || dismissedRecently()) return;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(showBanner, 5200);
  }

  async function promptInstall() {
    if (deferredPrompt) {
      hideBanner();
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
      deferredPrompt = null;
      updateButtons();
      if (choice.outcome === 'accepted') toast('Kiln is installing.');
      return;
    }
    if (IOS) {
      toast('On iPhone or iPad: Share → Add to Home Screen.', 4800);
      return;
    }
    toast('Open your browser menu and choose “Install app”.', 4200);
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    updateButtons();
    scheduleBanner();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    hideBanner();
    updateButtons();
    toast('Kiln is installed. It works offline.');
  });

  window.addEventListener('load', () => {
    updateButtons();
    if (IOS && !standalone() && !dismissedRecently()) {
      bannerTimer = setTimeout(showBanner, 7000);
    }
  });

  headerButton?.addEventListener('click', promptInstall);
  acceptButton?.addEventListener('click', promptInstall);
  footerTriggers.forEach((trigger) => trigger.addEventListener('click', promptInstall));
  dismissButton?.addEventListener('click', () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    hideBanner();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && banner && !banner.hidden) {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
      hideBanner();
    }
  });

  registerServiceWorker();
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('sw.js');
      registration.update().catch(() => {});
    } catch (_) {
      // A failed registration only means the site runs without offline support.
    }
  });
}
