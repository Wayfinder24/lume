# README images: shot list

Every image made for the README, what it should show, and its size. Deliver
each file with the exact name given.

**Where the files live:** the images the README shows are in `docs/images/`, in
the repo itself, and the README points to them by relative path
(`docs/images/hero.webp`). `docs/` is left out of the zip Sine installs, so they
don't add to the mod. The older set, from before 3.1.0, is still on the
`readme-images` branch. The README doesn't use it, but `theme.json` takes the
mod's picture from there (that branch's own `hero.webp`).

## For every image

- **Zen with Lume**, dark mode, **Sidebar and Top Toolbar** layout, macOS.
- **The same setup throughout:** one space, the same essentials and folders,
  the same wallpaper, so the images read as one product.
- **Real, recognisable sites** (YouTube, GitHub, Twitch, Reddit…), nothing
  personal: no email, account names, notifications or private tabs.
- **Retina captures, shown at half size:** export at the size given (that's
  the 2× size). Stills as **WebP** (or PNG for small crops), motion as **GIF
  under 5MB** or **MP4** (GitHub plays uploaded MP4s inline).
- **Loops:** short (3–6s), start and end on the same frame, no cursor
  jumping in from nowhere.
- **Containers:** Firefox's own defaults, so the colours match everywhere:
  Personal (blue), Work (orange), Banking (green), Shopping (pink).
- Leave a little breathing room around crops; no drop shadows or device
  frames unless they're used on every image.

## In the README (`docs/images/`)

Shot for 3.1.0 in Zen Twilight 1.29t. These were taken on **Linux**, not macOS;
the rest of the rules above hold. All five have the same space, essentials
(YouTube, Reddit, Twitch, and Figma and Spotify as a split) and tabs.

| File | Size | Shown at | What it shows |
| --- | --- | --- | --- |
| `hero.webp` | 1600×1000 | 800 | The whole window: the toolbar coloured by the site, essentials, container colours and two sleeping tabs. First thing anyone sees |
| `container-rim.webp` | 580×2370 | 290 | The same essentials and tabs five times, stacked: Zen Default, then the four Container Rim styles. Five Zen windows in one capture; the space's name says which style each has |
| `container-rim-split.webp` | 1160×400 | 580 | A split essential tile among ordinary essentials, its halves in Work and Personal. Captured at 4×, so the tile shows at twice its real size |
| `container-rim-sleep.webp` | 580×700 | 290 | Two tabs in Work side by side, one loaded and one asleep with its colour fainter |
| `tab-sleeper.webp` | 1540×1240 | 770 | The **Tab Sleeper** right-click menu on a protected tab with its amber dot, with sleeping tabs in the sidebar |

## Not in the README yet

| File | Size | What it shows |
| --- | --- | --- |
| `logo.svg` | ~96px tall | The Lume mark or wordmark, readable on GitHub's dark and light backgrounds |
| `nav-buttons.gif` | 800×200 | The toolbar's back, forward and reload animating: hover back, click it, hover reload, load a page |
| `address-bar.webp` | 1600×900 | The address pop-up open with an address half typed, the site's icon in place of the magnifier |
| `tab-drag.gif` | 600×900 | A tab dragged through the list into a folder (the folder opening up), then up onto the essentials where it turns into a tile |
| `split-essential.webp` | 800×500 | A split essential tile (two sites in halves) among ordinary essentials, selected |
| `pip-tuck.gif` | 1200×700 | Picture-in-picture thrown at the screen edge, tucking into the frosted strip, then pulled back out |
| `folder-naming.gif` | 600×400 | Three shopping tabs made into a folder; the name **Clothing** and its icon filling in |

## On the `readme-images` branch (replace if you redo the set)

| File | Size (approx.) | What it shows |
| --- | --- | --- |
| `toolbar-light.webp` | 1600×400 | The toolbar coloured by a light site |
| `toolbar-dark.webp` | 1600×400 | The toolbar coloured by a dark site |
| `folder-empty.png` | 720×300 | A tinted empty folder with its *Drag tabs here* slot |
| `icon-picker.png` | 948×800 | The icon picker, solid icons |
| `glance-essential.png` | 720×400 | A glance card springing from an essential |
| `glance-tab.png` | 720×400 | A glance tile at the end of a tab |
| `glass-compact-sidebar.webp` | 1600×1000 | The compact sidebar frosted over a photo |
| `glass-hover-card.png` | 1040×500 | A tab's hover card, frosted |
| `glass-address-pop-up.webp` | 1600×900 | The address pop-up frosted over a photo |
| `pip-controls.webp` | 1200×700 | Picture-in-picture with its controls showing |
| `pip-tucked.png` | 360×700 | Picture-in-picture tucked into the side of the screen |
| `multiview-menu.webp` | 720×500 | **Add to Multiview** in a video's right-click menu |
| `multiview-wall.webp` | 1600×1000 | Multiview with four videos |
| `multiview-tile.webp` | 720×500 | A Multiview tile's hover buttons |
| `pdf-view.webp` | 1600×1000 | A PDF in Lume's viewer |

These are still GitHub uploads, and would become files too if redone: the split-view drag and split view, the sidebar, the coloured space
and the music card. Suggested names: `split-drag.gif`, `split-view.webp`,
`sidebar.webp`, `space-colour.webp`, `music-card.webp`.

## Handing them over

Put the files in `docs/images/` and add each one to the README by relative path,
with an `alt` text and the width it's shown at.
