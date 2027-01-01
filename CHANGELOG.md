# Changelog

Every release of Lume, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [3.1.2] — 2027-01-01

### Changed

- Relicensed Lume's built-in tab sleeper files (`src/js/28v-tab-sleeper.js`,
  `src/js/28w-tab-sleeper-menu.js`, `src/css/33-tab-sleeper.css`) from MPL-2.0
  to MIT.
- Consolidated third-party licenses under `LICENSES/` and added
  `THIRD_PARTY_NOTICES.md` (including the full Apache-2.0 license text for Paper
  Shaders vendored in `welcome/metal.js`).
- Archived pre-fork `2.6.0`–`2.122.28` history to `docs/CHANGELOG-2.x.md`.
- Expanded `README.md`, updated `SECURITY.md` and `theme.json` metadata, added
  `docs/README.md`, `CONTRIBUTING.md`, `.editorconfig`, and `.github/` issue and
  PR templates, and tightened `.gitattributes`, `.gitignore`, CI workflows, and
  `scripts/release.sh`.

### Fixed

- Tab sleeper safety checks fail safe when DevTools, WebRTC, or dialog state
  cannot be determined, while still unloading ordinary tabs that have never
  shown a dialog. Added automated tests (`tests/tab-sleeper-safety.test.cjs`).

## [3.1.1] — 2026-12-31

### Added

- Searching Lume Settings for "asleep", "sleeping" or "PiP" finds the settings
  that say "sleep" or "picture-in-picture".
- With several tabs selected, the tab sleeper's Protect and Whitelist act on all
  of them, and say how many.
- Entries in "Never sleep these sites" that aren't sites are named under the
  field. Sites written as `github.com/*` count now.

### Changed

- API keys for AI renaming are kept with Firefox's saved passwords instead of in
  the settings. Saved ones are moved at the next start; with a primary password
  set, once it's typed. They sync if you sync passwords.
- The open essential's drifting colour uses less of the processor: it moves 8
  times a second, and rests behind another window or after 30 seconds without
  input.
- Lume's repeating checks stop while a window is hidden.
- A tab dropped on the middle of a closed folder's name goes into the folder.
- The category you click in Lume Settings is lit at once, and the names down the
  side have the room they need.

### Fixed

- Split essentials are found from any space: clicking the tile moves the split
  to you instead of opening a second one, and it stays together over a restart.
  Second splits left by 3.1.0 go back to their space's tab list.
- Lume Settings: text fields and dropdowns are readable with a light system theme
  and a dark space; clicking either of the last two categories no longer lights
  "Media"; two panels no longer open at once; a closed panel is freed from
  memory; and a field shows what was saved when what you typed was too long.
- A protected tab's amber dot sits on its icon again in the open sidebar, not on
  its name.
- A sleeping muted tab's sound mark is dimmed with its icon and name.
- Container Rim's edge bar no longer runs under the icon in split tabs.
- Tabs that can't be unloaded are marked in every space from the start, not only
  the open one.
- "Add to Multiview" and "Add Split to Essentials" no longer add to the error
  Firefox logs as it sorts the tab menu.
- Multiview reads an address with a stray % in it.

### Removed

- "Also use Zen's excluded list", as Zen no longer has that list. One still saved
  is added to the sleeper's own once, unless the setting was off.

### Security

- Sites visited in private windows are no longer saved with the toolbar colours.
  The colours saved so far are cleared once, as they can't be told apart.
- Saved toolbar colours and hover-card page pictures go when you clear your
  history, and a page's go when you delete it. None are saved if Firefox keeps no
  history or clears it on closing.
- AI renaming only sends the title and address of the page a file came from. It
  could send those of another open tab, a private one included. The settings and
  the README say what is sent.
- API keys and other text settings no longer end up in the CSS of Zen's windows.
  The first window after updating still has the old text until one more restart.
- An API key that a service repeats in its error is hidden in the message and in
  the log.

## [3.1.0] — 2026-12-31

### Added

- Container Rim: tabs and essentials in a container are marked in its colour, as
  a soft wash with a short mark at the edge or with an outline, the mark alone,
  or the outline alone, in place of Zen's thin line. Sleeping tabs keep the
  colour, fainter, and each half of a split essential tile keeps its own site's
  container. Tabs in their space's own container can be left out. On by default,
  under "Tabs and essentials" in Lume Settings.

## [3.0.1] — 2026-12-30

### Added

- The welcome tour's what's new shows the tab sleeper: a protected tab with its
  amber dot, the idle ones dimmed. The update tour runs for 3.0.0, so it shows
  once to anyone who saw the last one.

## [3.0.0] — 2026-12-30

### Added

- The tab sleeper, built in: tabs left idle are unloaded, in every space, with
  the protections, whitelist and right-click menu of Zen Tab Sleeper 1.1.3. It
  has its own section in Lume Settings. Turn off the separate Zen Tab Sleeper
  mod if you have it: its settings and protected tabs don't carry over.

### Changed

- Unloaded tabs are grey and faint by default ("Dim unloaded tabs").
- "Unload Other Tabs" in the address bar also keeps loaded the sites and tabs
  the sleeper has been told to keep, and the tabs of split essentials.

### Fixed

- The welcome page's update tour takes the version from its address only when
  it reads as one, and ignores anything else after `#update-`.
- Multiview tells YouTube by the address's host — youtube.com, youtu.be and
  youtube-nocookie.com — so a site whose name merely ends in youtube.com no
  longer counts as one.
- SVG icons are cleaned of data: and vbscript: links as well as javascript:,
  and the check no longer depends on capitalisation.

### Removed

- "Dim asleep tabs". Folder names no longer fade when all their tabs are asleep.

## [2.124.4] — 2026-12-30

### Fixed

- A split dropped on the essentials no longer stays hidden, and lands where it
  was dropped beside Zen's own split essentials.
- Zen's own split essentials follow Lume's essential widths, row stretching and
  fine edge.
- Bookmarks and History: the icons are as bright as the rest of the sidebar's,
  and dark in light spaces.
- The toolbar no longer keeps an old video state after a tab moves to another
  window.
- AI renaming with OpenRouter: the Claude and Gemini choices are current
  models, and saved choices of retired ones move to their successors.
- AI renaming: the Gemini key is sent in a header, never in an address, and
  keys are kept out of error messages.
- Lume lets go of a settings page's listeners and timers when it closes.

## 2.124.3 — 2026-12-29

### Fixed

- Picture-in-picture: the subtitles panel has Lume's look again with Firefox's
  current switch and text size controls.
- A video is still noticed after its tab moves to another window, or after
  going back to its page.
- Sidebar panels: the icons, buttons and lines are dark in light spaces.
- Lume no longer writes over your own "untrim the address" choice at every start.
- The address bar guard is loaded fresh after an update.

### Removed

- Hooks and styles for parts of Zen that no longer exist.

## 2.124.2 — 2026-12-29

### Fixed

- Closing a window no longer leaves it held in memory by Lume's download,
  toolbar, extension icon and AI renaming listeners.
- AI renaming adds its listeners to a settings page once, not on every visit.
- AI renaming with Google or OpenAI: the defaults and the request now suit
  current models. Saved choices of retired models move to their successors.

## 2.124.1 — 2026-12-29

### Fixed

- Hovering a pinned or essential Gmail, Calendar or Notion tab shows only Zen's
  card, not Lume's on top of it.
- "Unload Other Tabs" leaves essentials, pinned tabs, splits, Glance, tabs
  playing or sharing and tabs protected by the Tab Sleeper mod loaded.
- Lume's folder bounce no longer looks at animations outside the sidebar's
  spaces.

## 2.124.0 — 2026-12-29

### Added

- Zen's own split essentials work in Lume's sidebar. With the split essentials
  setting off, the tab's right-click menu, the hover card and dragging a split
  onto the essentials all make Zen's split essential, drawn as one of Lume's
  tiles. A split of three or four tabs becomes Zen's even with the setting on.

### Fixed

- A split essential made by Zen (two essentials split together) is drawn as one
  tile, not as separate tiles inside a box, and Lume's own dragging and tile
  counting treat it as one.

## 2.123.4 — 2026-12-29

### Fixed

- API key fields show one eye, not two: Firefox's own, drawn inside the field,
  is hidden, and Lume's beside it stays. In Lume Settings a key field and its eye
  now line up with the other fields.

## 2.123.3 — 2026-12-29

### Fixed

- With links opening in Glance, Lume now reads Zen's current key settings:
  Shift+click is left to Zen when Zen uses it (its default for Glance), and
  links open as usual when Zen's Glance key is set to none.
- Links in a Little Zen window work again with links opening in Glance. They
  are left to the page there, as Little Zen has no Glance.

## 2.123.2 — 2026-12-29

### Fixed

- API keys no longer show as plain text in Sine's list of Lume's settings. They
  are dots there and in Lume Settings, with an eye button beside each that shows
  the key while you need to read it.

## 2.123.1 — 2026-12-29

### Fixed

- The Google API key no longer shows up in the browser console when listing Gemini models
  fails on the network: the error message carried the request URL, key and all.
- AI download renaming with Anthropic works again: the models Lume offered were retired. A
  saved choice of one moves to its successor.
- Picture-in-picture's captions button shows whether subtitles are on.
- One failing listener at startup no longer stops the rest of Lume from starting.

## 2.123.0 — 2026-12-29

### Removed

- The daily install count: its setting, its code and the workflow that recorded it.
- The app name and address sent to OpenRouter with AI download renaming.

### Changed

- Links and the manifest's author now point to Wayfinder24/lume.
- The Multiview page is loaded from wayfinder24.github.io (GitHub Pages must be on).

---

For pre-fork history (`2.6.0`–`2.122.28`), see [docs/CHANGELOG-2.x.md](docs/CHANGELOG-2.x.md).

[Unreleased]: https://github.com/Wayfinder24/lume/compare/v3.1.2...HEAD
[3.1.2]: https://github.com/Wayfinder24/lume/compare/v3.1.1...v3.1.2
[3.1.1]: https://github.com/Wayfinder24/lume/compare/v3.1.0...v3.1.1
[3.1.0]: https://github.com/Wayfinder24/lume/compare/v3.0.1...v3.1.0
[3.0.1]: https://github.com/Wayfinder24/lume/compare/v3.0.0...v3.0.1
[3.0.0]: https://github.com/Wayfinder24/lume/compare/v2.124.4...v3.0.0
[2.124.4]: https://github.com/Wayfinder24/lume/releases/tag/v2.124.4
