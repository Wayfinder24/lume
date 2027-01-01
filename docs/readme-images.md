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

- **Zen with Lume**, dark mode, **Sidebar and Top Toolbar** layout (macOS
  preferred; Linux and Windows captures are fine when they keep the same visual
  baseline).
- **The same setup throughout:** one space, the same essentials and folders,
  and the same wallpaper where possible, so the images read as one product.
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

## In the README

The five images below were shot for 3.1.0 in Zen Twilight 1.29t on
**Linux** (with a Windows screenshot of nemini.ai's public landing page shown
inside the window).

| File | Size | Shown at | What it shows |
| --- | --- | --- | --- |
| `hero.webp` | 1600×1000 | 800 | The whole window on nemini.ai: the toolbar coloured by the site, essentials, container colours and two sleeping tabs. First thing anyone sees |
| `container-rim.webp` | 580×2370 | 290 | The same essentials and tabs five times, stacked: Zen Default, then the four Container Rim styles |
| `container-rim-split.webp` | 1160×400 | 580 | A split essential tile among ordinary essentials, its halves in Work and Personal. Captured at 4× |
| `container-rim-sleep.webp` | 580×700 | 290 | Two tabs in Work side by side, one loaded and one asleep with its colour fainter. nemini.ai is the open tab |
| `tab-sleeper.webp` | 1540×1240 | 770 | The **Tab Sleeper** right-click menu on a protected tab with its amber dot, with sleeping tabs in the sidebar and nemini.ai open |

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

## Also on the branch (not currently shown in the README)

All 26 remaining files currently present on `origin/readme-images`. The six
listed last are from before 3.1.0, on an older macOS setup, and need reshooting
before they go in the README:

| File | Size | What it shows |
| --- | --- | --- |
| `folder-empty.png` | 550×184 | A tinted empty folder with its *Drag tabs here* slot |
| `folder-icon-empty.png` | 574×184 | Glass folder icon (empty) |
| `folder-icon-one.png` | 568×176 | Glass folder icon (one sheet) |
| `folder-icon-tinted.png` | 574×252 | Glass folder icon (tinted) |
| `folder-icon-two.png` | 562×228 | Glass folder icon (two sheets) |
| `glance-essential.png` | 550×228 | A glance card springing from an essential |
| `glance-tab.png` | 548×238 | A glance tile at the end of a tab |
| `glance-tab-picture.png` | 410×155 | A glance page picture tucked inside a tab |
| `glass-address-pop-up.webp` | 2000×1256 | The address pop-up frosted over a photo |
| `glass-compact-sidebar.webp` | 2000×1253 | The compact sidebar frosted over a photo |
| `glass-hover-card.png` | 1050×240 | A tab's hover card, frosted |
| `multiview-menu.webp` | 970×1298 | **Add to Multiview** in a video's right-click menu |
| `multiview-tile.webp` | 1448×820 | A Multiview tile's hover buttons |
| `pip-tucked.png` | 538×1378 | Picture-in-picture tucked into the side of the screen |
| `sidebar.png` | 518×322 | Lume sidebar overview |
| `space-colour.png` | 1600×1082 | Space colour theming in the sidebar |
| `split-drag.png` | 1600×1002 | Dragging a tab onto the page to split it |
| `tab-numbers.webp` | 984×1824 | Tab numbers displayed while holding `Cmd`/`Ctrl` |
| `toolbar-dark.webp` | 2000×778 | The toolbar coloured by a dark site |
| `toolbar-light.webp` | 2000×761 | The toolbar coloured by a light site |
| `sidebar-panels.webp` | 2000×1353 | The Bookmarks sidebar panel in Lume's look |
| `icon-picker.png` | 474×506 | The Tabler icon picker, solid icons (its tab still says Zia) |
| `music-card.png` | 506×560 | The now-playing music player card |
| `pip-controls.webp` | 2000×1481 | Picture-in-picture with Lume's controls showing |
| `multiview-wall.webp` | 2000×1353 | Multiview with four videos in one tab (the address still says `z1n-k.github.io`) |
| `pdf-view.webp` | 2000×1353 | A PDF in Lume's viewer |

## Handing them over

Push the files to the `readme-images` branch, and add each new one to the README
by its raw URL, with an `alt` text and the width it's shown at.
