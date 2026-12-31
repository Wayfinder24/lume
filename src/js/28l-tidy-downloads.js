  // ---------- Rename finished downloads with AI (Tidy Downloads, by Bxthesda and
  // Zylaah, in tidy-downloads/ with their permission). Loaded here, only with the
  // option on: as the mod's own scripts, they ran only after Sine installed Lume.
  const TIDY_DOWNLOADS_SCRIPTS = ["tidy-downloads", "tidy-downloads-models"];

  function loadTidyDownloads() {
    if (!Services.prefs.getBoolPref("lume.features.tidy-downloads", false) || window.__lumeTidyDownloads) {
      return;
    }
    for (const name of TIDY_DOWNLOADS_SCRIPTS) {
      try {
        Services.scriptloader.loadSubScript(`chrome://sine/content/lume/tidy-downloads/${name}.js`, window);
      } catch (err) {
        console.error(`[Lume] Couldn't load Tidy Downloads (${name}):`, err);
        return;
      }
    }
  }

  // ---------- The AI services' API keys (actors/LumeApiKeys.sys.mjs), kept with Firefox's saved
  // passwords. Run with renaming off too: a key saved before is moved out of its setting
  const apiKeys = () => ChromeUtils.importESModule("chrome://sine/content/lume/actors/LumeApiKeys.sys.mjs").LumeApiKeys;

  function keepApiKeys() {
    window.lumeApiKeys = apiKeys();
    window.lumeApiKeys.start();
  }

  // A key's field in settings (Lume's, 28u, and Sine's, 28n): shows the saved key, unless
  // it's being typed. Both follow apiKeys().CHANGED too, to fill it again
  async function fillKeyField(input, property, { typing = false } = {}) {
    const key = await apiKeys().read(property);
    if (typing || input.ownerDocument.activeElement !== input) {
      input.value = key ?? "";
    }
    input.lumeKeyLocked = key === null;
    input.placeholder = key === null ? "Locked by your primary password" : input.dataset.lumePlaceholder;
  }

  function keepKeyField(input, property) {
    input.dataset.lumePlaceholder = input.placeholder;
    const fill = (options) => fillKeyField(input, property, options).catch((err) => noteError("settings: API key", err));
    // (caught on its way in: Sine's own listener would put the key in the setting)
    input.addEventListener(
      "change",
      (event) => {
        event.stopImmediatePropagation();
        // (a locked key's field is empty as it is: left empty, it's no wish to delete the key)
        if (input.lumeKeyLocked && !input.value.trim()) {
          return;
        }
        apiKeys()
          .save(property, input.value)
          .catch((err) => {
            noteError("settings: save API key", err);
            // (the primary password's prompt cancelled: what was typed isn't saved, so it goes)
            fill({ typing: true });
          });
      },
      true
    );
    fill();
  }
