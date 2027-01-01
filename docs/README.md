# Documentation & GitHub Pages

This directory serves two roles:

1. **GitHub Pages root (`https://wayfinder24.github.io/lume/`)** — **must remain enabled** in repository settings (**Settings → Pages → Deploy from branch: `main`, `/docs`**). Lume's **Multiview** feature (`lume.multiview`, on by default) opens `https://wayfinder24.github.io/lume/multiview/` because YouTube and Twitch only allow embeds on a real HTTPS origin. Disabling GitHub Pages breaks Multiview for all users.
2. **Project documentation & archives** (excluded from Sine's install zip via `.gitattributes`).

## Contents

- [index.html](index.html) — Redirect from the GitHub Pages root to `multiview/`.
- [multiview/index.html](multiview/index.html) — The hosted Multiview web app (grids up to 4 videos/streams from YouTube, Twitch, Kick, Vimeo, Dailymotion, or direct video files).
- [readme-images.md](readme-images.md) — Shot list and inventory of images stored on the `readme-images` branch.
- [CHANGELOG-2.x.md](CHANGELOG-2.x.md) — Archived changelog covering `2.6.0` through `2.124.3` (see [CHANGELOG.md](../CHANGELOG.md) for tagged releases `2.124.4` onward).
