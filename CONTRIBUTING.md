# Contributing to Lume

Thanks for helping improve Lume. Keep changes focused, preserve the mod's style, and follow the workflow below so builds and releases stay reliable.

## Repository layout

| Path | Purpose |
| --- | --- |
| `src/js/`, `src/css/` | Source modules concatenated into `lume.uc.js` and `chrome.css` |
| `lume.uc.js`, `chrome.css` | Built outputs loaded by Zen/Sine (**do not edit directly**) |
| `actors/` | Firefox `JSWindowActor` modules (e.g., API keys, PDF viewer, video, urlbar guard) |
| `tidy-downloads/` | AI download renaming (**not MIT** — see [tidy-downloads/NOTICE.md](tidy-downloads/NOTICE.md)) |
| `welcome/` | Interactive welcome tour (`index.html`, `welcome.js`, `welcome.css`, `metal.js`) |
| `icons/` | Loose UI SVGs, bundled Tabler icon pack, and `icons/tabler-LICENSE` |
| `docs/` | GitHub Pages root for Multiview (`docs/multiview/`), image shot list, and archived 2.x changelog |
| `tests/` | Automated Node.js tests (`node --test`) |
| `scripts/` | Build, release, and icon-regeneration scripts |
| `LICENSES/` | Full texts of third-party licenses |

## Local development

- **Edit `src/`, not the built bundles.** `lume.uc.js` and `chrome.css` are generated from `src/js/` and `src/css/`.
- **Rebuild after edits** (on Windows, run from Git Bash or WSL):
  ```sh
  scripts/build.sh
  ```
- **Verify your changes** before opening a PR:
  ```sh
  scripts/build.sh --check
  node --test "tests/*.test.cjs"
  sh -n scripts/build.sh
  sh -n scripts/release.sh
  ```
- **Line endings:** `.gitattributes` and `.editorconfig` enforce LF (`\n`) so `scripts/build.sh --check` (`cmp -s`) passes across macOS, Linux, and Windows.

## Assets & icons

- **Tabler icons:** Rebuild from `@tabler/icons` using `scripts/tabler-icons.py <package-dir>`.
- **Do not move `icons/tabler-LICENSE`:** `src/js/20-icon-picker.js` loads it at runtime when packing the local icon zip, and `scripts/tabler-icons.py` writes directly to it.
- **README screenshots:** Stored on the `readme-images` branch (not `main`) and tracked in [docs/readme-images.md](docs/readme-images.md).

## Changelog & release workflow

1. Add user-facing changes under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md).
2. **Never bump `theme.json`'s `updatedAt` without cutting a new `version`.** Sine checks `updatedAt` to decide whether to update, so silent bumps desynchronize installed mods from release tags. If you're contributing, leave both `updatedAt` and `version` as they are in your PR: the maintainer decides on the bump and the release after reviewing it.
3. To prepare a release (on a release branch/PR, using Git Bash/WSL on Windows):
   ```sh
   scripts/release.sh X.Y.Z
   ```
   The script validates SemVer format, ensures `## [Unreleased]` has content, promotes it to `## [X.Y.Z] — YYYY-MM-DD`, re-inserts an empty `## [Unreleased]` section, updates `theme.json`'s `version` and `updatedAt`, rebuilds `lume.uc.js`/`chrome.css`, and runs `node --test`.
4. On minor/major releases, check `TOURS.update` in `welcome/welcome.js` so the in-app *What's new* tour matches the release highlights.
5. Merge the release PR to `main`. `.github/workflows/publish-release.yml` automatically tags `vX.Y.Z` and publishes the GitHub Release using the matching `CHANGELOG.md` section.

## Licensing

- Lume itself (including the built-in tab sleeper) is licensed under the **MIT License** ([LICENSE](LICENSE)). By contributing, you agree your contributions are licensed under MIT.
- Keep `tidy-downloads/` isolated from MIT-licensed code — it is included with permission and governed by [tidy-downloads/NOTICE.md](tidy-downloads/NOTICE.md).
- For third-party notices and vendored shader licenses, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
