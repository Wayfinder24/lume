# Tidy Downloads

Renaming finished downloads with AI comes from [Tidy Downloads](https://github.com/Vertex-Mods/Zen-Tidy-Downloads)
by Bxthesda and Zylaah, included in Lume with their permission. This code is
theirs, reworked for Lume, and is not covered by Lume's MIT licence.

- `tidy-downloads.js`: the renaming (its AI services, prompt, rename and
  undo), slimmed to what it does in Lume, with the rename card drawn in
  Lume's look (`src/css/26-tidy-downloads.css`).
- `tidy-downloads-models.js`: fills each service's model list in Lume's
  settings with the models that service offers.

Lume loads both only with "Rename finished downloads with AI"
(`lume.features.tidy-downloads`) on (`src/js/28l-tidy-downloads.js`). The
settings keep Tidy Downloads' names (`extensions.downloads.*`).
