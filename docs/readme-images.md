# README images: shot list

Every image the README uses, what it shows, and its size. Deliver each file
with the exact name given.

**Where the files live:** on the `readme-images` branch, at its root, not on
`main`. The README points to each one by its raw URL there:
`https://raw.githubusercontent.com/Wayfinder24/lume/readme-images/hero.webp`.
A new version pushed to that branch shows up in the README within minutes,
without a change on `main`. `theme.json` uses the same `hero.webp` as the mod's
picture.

## For every image

- **Zen with Lume**, dark mode, **Sidebar and Top Toolbar** layout (macOS,
  Linux, or Windows captures are fine when they keep the same visual baseline).
- **The same setup throughout:** one space, the same essentials and folders,
  and the same wallpaper where possible, so the images read as one product.
- **Real, recognisable sites** (YouTube, GitHub, Twitch, Reddit…), nothing
  personal: no email, account names, notifications or private tabs.
- **Captures:** stills as **WebP**, motion as **GIF under 5MB** or **MP4**
  (GitHub plays uploaded MP4s inline).
- **Loops:** short (3–6s), start and end on the same frame, no cursor
  jumping in from nowhere.
- **Containers:** Firefox's own defaults, so the colours match everywhere:
  Personal (blue), Work (orange), Banking (green), Shopping (pink).
- Leave a little breathing room around crops; no drop shadows or device
  frames unless they're used on every image.

## In the README

Ten of the 11 files on the `readme-images` branch are used in `README.md`; the
other is listed below the table. The hero and five feature captures were shot in
Zen Twilight on **Windows** with live `nemini.ai`; the four Container Rim and
Tab Sleeper captures remain from 3.1.0 in Zen Twilight 1.29t on **Linux**.

| File | Size | Shown at | What it shows |
| --- | --- | --- | --- |
| `hero.webp` | 1600×870 | 800 | Live `nemini.ai` with site-coloured toolbar, coloured folders, split essentials, music card at bottom left, and a sleeping tab dimmed |
| `sidebar-panels.webp` | 1600×875 | 800 | The Bookmarks sidebar panel styled full-height beside `nemini.ai` |
| `icon-picker.webp` | 403×472 | 403 | Lume's searchable Tabler icon picker open on the Nemini folder |
| `music-card.webp` | 206×811 | 206 | Sidebar crop showing sound bars on the playing tab and two expanded music player cards at the bottom, the active one lit by its artwork glow |
| `pip-controls.webp` | 1600×869 | 800 | Picture-in-picture video popped out in the corner with Lume's controls showing |
| `multiview-wall.webp` | 1600×868 | 800 | Multiview tiling four videos in a single tab |
| `container-rim.webp` | 580×2370 | 290 | The same essentials and tabs five times, stacked: Zen Default, then the four Container Rim styles |
| `container-rim-split.webp` | 1160×400 | 580 | A split essential tile among ordinary essentials, its halves in Work and Personal. Captured at 4× |
| `container-rim-sleep.webp` | 580×700 | 290 | Two tabs in Work side by side, one loaded and one asleep with its colour fainter. `nemini.ai` is the open tab |
| `tab-sleeper.webp` | 1540×1240 | 770 | The **Tab Sleeper** right-click menu on a protected tab with its amber dot, with sleeping tabs in the sidebar and `nemini.ai` open |

`pdf-view.webp` (1280×696) is on the branch but left out of the README: a PDF
open in Lume's quieter Dia-styled PDF viewer.

All legacy Zia-era captures have been purged from the `readme-images` branch.

## Not in the README yet (ideas for future captures)

| File | Size | What it shows |
| --- | --- | --- |
| `logo.svg` | ~96px tall | The Lume mark or wordmark, readable on GitHub's dark and light backgrounds |
| `nav-buttons.gif` | 800×200 | The toolbar's back, forward and reload animating: hover back, click it, hover reload, load a page |
| `address-bar.webp` | 1600×900 | The address pop-up open with an address half typed, the site's icon in place of the magnifier |
| `tab-drag.gif` | 600×900 | A tab dragged through the list into a folder (the folder opening up), then up onto the essentials where it turns into a tile |
| `split-essential.webp` | 800×500 | A split essential tile (two sites in halves) among ordinary essentials, selected |
| `pip-tuck.gif` | 1200×700 | Picture-in-picture thrown at the screen edge, tucking into the frosted strip, then pulled back out |
| `folder-naming.gif` | 600×400 | Three shopping tabs made into a folder; the name **Clothing** and its icon filling in |

## Handing them over

Push the files to the `readme-images` branch, and add each new one to the README
by its raw URL, with an `alt` text and the width it's shown at.
