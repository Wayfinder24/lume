# Third-Party Notices

Lume itself is licensed under the MIT License (see [LICENSE](LICENSE)). This file summarizes third-party and upstream works included in or adapted by Lume, along with the licenses that govern them.

| Work | Author(s) | License | License / Notice File | Files Covered |
| --- | --- | --- | --- | --- |
| [Zia](https://github.com/z1n-k/zia) | z1n-k | MIT | [LICENSE](LICENSE) | Foundation for Lume's chrome, styles, settings, and core features |
| [Zen Tab Sleeper](https://github.com/Wayfinder24/zen-tab-sleeper) | Wayfinder24 | MIT in Lume (originally MPL-2.0 standalone; relicensed by sole author) | [LICENSE](LICENSE) | `src/js/28v-tab-sleeper.js`, `src/js/28w-tab-sleeper-menu.js`, `src/css/33-tab-sleeper.css` |
| [Libraries.dev](https://libraries.dev) (`thinking-orbs`, `voice-glow`, `metal-fx`) | Jakub Antalik | MIT | [LICENSES/libraries-dev-MIT.txt](LICENSES/libraries-dev-MIT.txt) | `src/js/28r-ultra-orb-engine.js`, `src/js/28t-ultra-glow-engine.js`, `src/css/28b-ultra-glow.css`, `welcome/metal.js` |
| [Paper Shaders](https://github.com/paper-design/shaders) (`@paper-design/shaders`) | Paper Design, Inc. | Apache License 2.0 | [LICENSES/Apache-2.0.txt](LICENSES/Apache-2.0.txt) | `liquidMetal` fragment shader and sizing vertex shader (`vertex-shader.ts @ 0.0.80`) vendored verbatim in `welcome/metal.js` via `metal-fx` |
| PiP Tuck Away | Apostol Apostolov | MIT | [LICENSES/pip-tuck-away-MIT.txt](LICENSES/pip-tuck-away-MIT.txt) | Edge-tucking Picture-in-Picture logic in `lume-pip.js` |
| [Tabler Icons](https://tabler.io/icons) | Paweł Kuna | MIT | [icons/tabler-LICENSE](icons/tabler-LICENSE) | `icons/tabler-bundle.js`, `icons/tabler-names.js`, `icons/ui/*.svg` |
| [Tidy Downloads](https://github.com/Vertex-Mods/Zen-Tidy-Downloads) | Bxthesda & Zylaah | **Not MIT** (included with authors' permission) | [tidy-downloads/NOTICE.md](tidy-downloads/NOTICE.md) | `tidy-downloads/tidy-downloads.js`, `tidy-downloads/tidy-downloads-models.js`, `src/css/26-tidy-downloads.css` |

> **Runtime note:** `icons/tabler-LICENSE` intentionally remains inside `icons/` because `src/js/20-icon-picker.js` loads it at runtime when packing the local icon archive and `scripts/tabler-icons.py` writes directly to it.

## Verbatim Upstream NOTICE — Paper Shaders (via `metal-fx`)

The following `NOTICE` applies to the two GLSL shaders embedded verbatim in `welcome/metal.js`:

```text
metal-fx
Copyright (c) Jakub Antalik

This product includes software developed by Paper Design, Inc.

  Paper Shaders (https://github.com/paper-design/shaders)
  Copyright (c) Paper Design, Inc.
  Licensed under the Apache License, Version 2.0
  http://www.apache.org/licenses/LICENSE-2.0

The `liquidMetal` fragment shader is consumed unmodified from the
`@paper-design/shaders` npm package; the sizing vertex shader is copied
verbatim from `packages/shaders/src/vertex-shader.ts` @ 0.0.80. No changes
were made to either shader's source (nor are any made here).
```

## Minor Acknowledgements

- **Floaty UI** — backdrop-blur layer compositing technique noted in `src/css/11-find-bar.css`.
- **Zylaah** — compact-mode window-button hover styling tip noted in `src/css/16-compact-mode.css`.
