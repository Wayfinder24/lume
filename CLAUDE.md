# CLAUDE.md — Lume

Lume (`Wayfinder24/lume`) is a [Sine](https://github.com/CosmoCreeper/Sine) mod for **Zen Browser** (Firefox-based) combining a Dia-inspired UI (forked from Zia), Container Rim, and a built-in Tab Sleeper. It runs as privileged browser chrome JS (`chrome://browser/content/browser.xhtml`) and chrome CSS across macOS, Windows, and Linux in all three Zen layouts (`Sidebar and Top Toolbar`, `Only Sidebar`, `Collapsed Sidebar`), with no runtime bundler or npm dependencies.

## Hard Restrictions (Do Not Violate)

1. **Never edit `lume.uc.js` or `chrome.css` directly.** Both are build artifacts concatenated from `src/js/*.js` (wrapped with `src/js/wrapper-start.js.txt` and `src/js/wrapper-end.js.txt` in `LC_ALL=C` sort order) and `src/css/*.css`. Always edit `src/` and rebuild with `scripts/build.sh`. CI fails if built outputs drift from `src/`.
2. **Never bump `theme.json`'s `version` or `updatedAt` in normal changes, and never bump `updatedAt` without cutting a new `version`.** Sine checks `updatedAt` to decide whether to update, so silent bumps desynchronize installed mods from release tags. Leave both fields untouched unless explicitly preparing a release via `scripts/release.sh X.Y.Z`.
3. **Never treat `theme.json` version edits casually on `main`.** Merging a new `version` in `theme.json` to `main` automatically triggers `.github/workflows/publish-release.yml`, which tags `vX.Y.Z` and publishes a GitHub Release using the matching `## [X.Y.Z]` section from `CHANGELOG.md`.
4. **Never move, rename, or delete `icons/tabler-LICENSE`.** `src/js/20-icon-picker.js` loads it at runtime when packing the local icon archive, `scripts/tabler-icons.py` writes directly to it, and tests enforce its presence.
5. **Keep `tidy-downloads/` strictly isolated from MIT-licensed code.** Lume (including the built-in Tab Sleeper) is MIT-licensed, whereas `tidy-downloads/` (`tidy-downloads.js`, `tidy-downloads-models.js`, and its styles in `src/css/26-tidy-downloads.css`) is **not MIT** — it is included with permission from Bxthesda & Zylaah and governed by `tidy-downloads/NOTICE.md`. Do not copy `tidy-downloads/` code into MIT files, keep its `extensions.downloads.*` preference namespace intact, and keep it lazily loaded only when `lume.features.tidy-downloads` is enabled (`src/js/28l-tidy-downloads.js`).
6. **Do not alter or strip third-party notices or vendored Apache-2.0 shaders.** Keep `THIRD_PARTY_NOTICES.md`, `LICENSES/`, and the verbatim Paper Shaders GLSL code/notices inside `welcome/metal.js` intact.
7. **Do not commit README screenshots to `main`.** Screenshots live at the root of the `readme-images` branch and are tracked in `docs/readme-images.md`.
8. **Use LF (`\n`) line endings everywhere.** `.gitattributes` and `.editorconfig` enforce LF so `scripts/build.sh --check` (`cmp -s`) passes identically across Windows, macOS, and Linux.
9. **Respect `.gitattributes` `export-ignore` when adding runtime files.** Sine installs GitHub's zip archive of the repo, which excludes `src/`, `scripts/`, `docs/`, `tests/`, `.github/`, `CHANGELOG.md`, `SECURITY.md`, `CONTRIBUTING.md`, `CLAUDE.md`, etc. Anything loaded at runtime in Zen must live outside excluded paths.

## Repository Layout

| Path | Purpose |
| --- | --- |
| `src/js/`, `src/css/` | Source modules concatenated into `lume.uc.js` and `chrome.css` |
| `lume.uc.js`, `chrome.css` | Built outputs loaded by Zen/Sine (**do not edit directly**) |
| `lume-pip.js`, `lume-pip.css`, `lume-pdf.css`, `lume-sidebar.css`, `lume-screenshots.css` | Standalone chrome/UI scripts and stylesheets loaded at runtime |
| `preferences.json`, `theme.json` | Sine preference schema and mod manifest |
| `actors/` | Firefox `JSWindowActor` modules (API keys, PDF viewer, video, urlbar guard, core child/parent) |
| `tidy-downloads/` | AI download renaming (**not MIT** — see `tidy-downloads/NOTICE.md`) |
| `welcome/` | Interactive welcome tour (`index.html`, `welcome.js`, `welcome.css`, `metal.js`) |
| `icons/` | Loose UI SVGs, bundled Tabler icon pack (`tabler-bundle.js`, `tabler-names.js`, `tabler-pack.js`), and `icons/tabler-LICENSE` |
| `docs/` | GitHub Pages root for Multiview (`docs/multiview/`), README image shot list (`docs/readme-images.md`), and archived 2.x changelog |
| `tests/` | Automated Node.js tests (`node --test`, zero external dependencies) |
| `scripts/` | Build (`build.sh`), release (`release.sh`), and icon-regeneration (`tabler-icons.py`) scripts |
| `LICENSES/` | Full texts of third-party licenses |

## Build & Verification Commands

On Windows, run `.sh` scripts from **Git Bash** or **WSL**.

Rebuild bundles after editing `src/`:
```sh
scripts/build.sh
```

Run the full verification suite before finishing (matches `CONTRIBUTING.md` and `.github/workflows/build-check.yml`):
```sh
scripts/build.sh --check
node --test "tests/*.test.cjs"
sh -n scripts/build.sh
sh -n scripts/release.sh
node -e "for (const f of ['theme.json', 'preferences.json']) JSON.parse(require('fs').readFileSync(f, 'utf8'));"
for file in src/js/*.js lume.uc.js lume-pip.js actors/*.sys.mjs tidy-downloads/*.js welcome/welcome.js welcome/metal.js tests/*.cjs; do
  node --check "$file" || exit 1
done
```

Regenerate Tabler icons from `@tabler/icons`:
```sh
scripts/tabler-icons.py <package-dir>
```
(`tests/schema-and-assets.test.cjs` verifies that `icons/tabler-pack.js`'s 12-char SHA-256 prefix matches `icons/tabler-bundle.js`.)

## Settings, Testing & Code Conventions

- **Formatting (`.editorconfig`):** UTF-8, LF line endings, final newline, 2-space indent (4-space for `.py`), trim trailing whitespace (except `.md`).
- **Settings schema parity:** `preferences.json` is the source of truth.
  - Every property must be unique with type `checkbox` (boolean `defaultValue`), `dropdown` (string `defaultValue` present in `options`), `string` (string `defaultValue`), or `separator`.
  - Every key in `SETTING_NAMES` (`src/js/28u-settings-page.js`) and `NAMES` (`actors/LumeApiKeys.sys.mjs`) must exist in `preferences.json`.
  - Every `conditions` reference must resolve to a property in `preferences.json` or `zen.view.compact.hide-toolbar`.
- **Tests (`tests/*.test.cjs`):** Uses Node's built-in `node:test` and `node:assert/strict` with no `node_modules`. Several tests extract functions/sections from `src/js/*` and `tidy-downloads/*` into `vm` contexts via `tests/_helpers.cjs` — check and update tests if you rename extracted functions or surrounding anchor lines, and add tests for new logic or security fixes.

## Security Invariants (Privileged Browser Chrome)

Lume runs with full browser privileges (`SECURITY.md`):

- Treat all page titles, URLs, space/folder names, bookmarks, custom SVGs, and `postMessage` payloads as untrusted. Never inject unsanitized markup into chrome UI.
- Custom SVGs must go through `svgSourceOf()` (`src/js/00-core.js`) and `cleanSvg()` (`src/js/04-space-label.js`), which strip executable/embedded/media/SMIL elements, event handlers, and unsafe/external URIs, and isolate CSS inside `@scope`.
- Settings strings written through `writeSetting()` / `cssSafe()` (`src/js/28u-settings-page.js`) must remain protected against CSS injection and enforce scalar/list length limits.
- AI download renaming API keys live only in Firefox's Password Manager via `actors/LumeApiKeys.sys.mjs`. Never log keys or surface raw secrets in error messages (`redact()` / `failureReason()`), and never send downloads or read tab titles from Private Browsing windows.
- Multiview (`docs/multiview/index.html`) must strictly validate URL-hash inputs, iframe embeds, and `postMessage` origins/sources.

## Changelog & Release Workflow

1. Add user-facing changes under `## [Unreleased]` in `CHANGELOG.md` (Keep a Changelog format). Do **not** touch `theme.json` in feature/fix PRs.
2. When explicitly cutting a release (on a release branch/PR, via Git Bash/WSL on Windows):
   ```sh
   scripts/release.sh X.Y.Z
   ```
   The script validates strict SemVer (no leading zeroes), requires non-empty `## [Unreleased]`, promotes it to `## [X.Y.Z] — YYYY-MM-DD`, inserts a fresh empty `## [Unreleased]`, updates compare links, bumps `theme.json`'s `version` and `updatedAt`, rebuilds `lume.uc.js`/`chrome.css`, and runs `node --test "tests/*.test.cjs"`.
3. On minor/major releases, verify `TOURS.update` in `welcome/welcome.js` matches the release highlights.
4. Merging the release PR to `main` triggers `.github/workflows/publish-release.yml` to tag `vX.Y.Z` and publish the GitHub Release automatically.
