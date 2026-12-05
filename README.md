<div align="center">
  <a href="https://nohci-software.github.io/kiln/">
    <img src="docs/banner.png" alt="Kiln — a quiet toolkit for game makers" width="100%">
  </a>
</div>

<br>

<div align="center">
  <a href="https://nohci-software.github.io/kiln/"><img alt="Open Kiln" src="https://img.shields.io/badge/open-kiln-0b0b0a?style=flat-square&labelColor=0b0b0a"></a>
  <img alt="PWA" src="https://img.shields.io/badge/PWA-offline--ready-0b0b0a?style=flat-square">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-none-0b0b0a?style=flat-square">
  <img alt="MIT License" src="https://img.shields.io/badge/license-MIT-0b0b0a?style=flat-square">
  <a href="https://github.com/nohci-software"><img alt="Nohci Software" src="https://img.shields.io/badge/by-Nohci%20Software-0b0b0a?style=flat-square"></a>
</div>

<br>

**Kiln is a small, local-first toolkit for game makers.** It turns source images into production-ready material maps, generates seamless noise, packs RGBA channels, extracts deliberate palettes, and builds sprite atlases with frame maps. Everything runs in the browser. Nothing is uploaded.

No accounts. No analytics. No watermark. Just the work.

<p align="center">
  <a href="https://nohci-software.github.io/kiln/"><strong>Open Kiln →</strong></a>
</p>

---

## The toolkit

| | Tool | What it does | Output |
|---|---|---|---|
| **01** | **[Normal](https://nohci-software.github.io/kiln/#/normal)** | Derives tangent-space normal, height, roughness and ambient-occlusion maps from a height map or photograph, with a lit sphere preview. | 4 × PNG |
| **02** | **[Noise](https://nohci-software.github.io/kiln/#/noise)** | Generates seamless periodic value-noise fields with clouds or ridged types, octaves, persistence and a repeatable seed. Hands off directly to Normal. | PNG |
| **03** | **[Channels](https://nohci-software.github.io/kiln/#/channels)** | Packs four grayscale maps into one RGBA texture. Purpose-built for the occlusion / roughness / metalness workflow. | PNG |
| **04** | **[Palette](https://nohci-software.github.io/kiln/#/palette)** | Extracts a disciplined colour set with median-cut clustering. Click to copy, or take it away as CSS, GPL or a reference PNG. | CSS · GPL · PNG |
| **05** | **[Atlas](https://nohci-software.github.io/kiln/#/atlas)** | Shelf-packs sprites into an atlas with trimming, padding, power-of-two sizing, frame outlines and engine-ready JSON. | PNG + JSON |

## A look inside

<table>
<tr>
<td width="50%"><a href="docs/kiln-home-light.jpg"><img src="docs/kiln-home-light.jpg" alt="Kiln home page in light theme" width="100%"></a></td>
<td width="50%"><a href="docs/kiln-home-dark.jpg"><img src="docs/kiln-home-dark.jpg" alt="Kiln home page in dark theme" width="100%"></a></td>
</tr>
<tr>
<td align="center"><sub>Light</sub></td>
<td align="center"><sub>Dark</sub></td>
</tr>
</table>

<br>

<a href="docs/kiln-normal.jpg"><img src="docs/kiln-normal.jpg" alt="Normal map tool with a live material preview" width="100%"></a>
<p align="center"><sub>Normal — height becomes surface. Drag the sphere to move the light.</sub></p>

<table>
<tr>
<td width="50%"><a href="docs/kiln-palette.jpg"><img src="docs/kiln-palette.jpg" alt="Palette tool extracting colours from a reference image" width="100%"></a></td>
<td width="50%"><a href="docs/kiln-atlas.jpg"><img src="docs/kiln-atlas.jpg" alt="Sprite atlas tool with packed frames and export controls" width="100%"></a></td>
</tr>
<tr>
<td align="center"><sub>Palette</sub></td>
<td align="center"><sub>Atlas</sub></td>
</tr>
</table>

## Install it

Kiln is a full PWA. When your browser offers installation, a quiet prompt appears with **Install** and **Not now**. Dismiss it and it stays out of the way for 30 days — the footer keeps the door open whenever you change your mind.

Installed, Kiln launches in its own window and works offline. On iOS, use **Share → Add to Home Screen**.

The service worker caches only the app shell — your images and outputs never touch a server.

## Local by default

Every file is decoded and processed in the tab with the Canvas API. There is no upload endpoint, no account, no analytics script and no third-party runtime.

- Source images never leave the machine.
- Maps, palettes and atlases are generated on-device.
- The app shell is cached for offline use.
- No build step. No framework. No dependencies.

## Run locally

You need Node.js 18 or newer. There is nothing to install.

```bash
git clone https://github.com/nohci-software/kiln.git
cd kiln
npm start
```

The site runs at [http://localhost:4173](http://localhost:4173). Any static file server works; `server.mjs` is included only to make local development painless.

```bash
npm run icons   # regenerate the PWA icons from scripts/make-icons.mjs
```

## Deploy

The repository ships with a GitHub Pages workflow. Once Pages is set to **GitHub Actions** under **Settings → Pages**, every push to `main` publishes the site. (Change the branch in the workflow if your default branch is different.)

```
https://nohci-software.github.io/kiln/
```

All asset paths are relative, so Kiln also works from any subdirectory or static host. A service worker requires HTTPS (or `localhost`).

## Under the hood

- **Vanilla ES modules** — no framework, no bundler, no npm runtime dependencies.
- **Canvas 2D** — all image processing, from Sobel normals to median-cut palettes.
- **Service worker + web manifest** — opt-in installation and offline support.
- **System typography** — SF Pro on Apple devices, Segoe UI on Windows, with a monospace voice for technical labels.
- **Monochrome design system** — light and dark themes, hairline geometry, fluid type, `prefers-reduced-motion` respected.

```
.
├── index.html               # shell, header, footer, install banner
├── css/app.css              # the whole visual system
├── js/
│   ├── app.js               # hash router, theme, navigation
│   ├── pwa.js               # install flow and service-worker registration
│   ├── lib/                 # canvas, noise, normals, sphere preview, utilities
│   └── views/               # home, about and five tools
├── icons/                   # generated PWA + favicon assets
├── sw.js                    # offline cache
├── manifest.webmanifest
├── server.mjs               # zero-dependency local server
└── scripts/make-icons.mjs   # PNG icons from code
```

## Browser support

Kiln targets current Chrome, Edge, Firefox and Safari. Installation is native in Chromium browsers; on iOS it is available through **Add to Home Screen**. All processing relies on Canvas 2D, so it works anywhere the modern web does.

## Contributing

The toolkit is deliberately small. If you find a bug or want to propose a tool, open an issue with a reproduction and keep the scope tight.

## License

MIT © 2026 [Nohci Software](https://github.com/nohci-software).

Made for the people who build worlds.
