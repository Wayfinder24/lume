  const URLBAR_POSITION_PREF = "lume.urlbar.position";

  function watchUrlbarPosition() {
    const apply = () => {
      let position = "top";
      try {
        position = Services.prefs.getStringPref(URLBAR_POSITION_PREF, "top");
      } catch (err) {
        noteError("options: apply", err);
      }
      root.setAttribute("lume-urlbar-position", position === "bottom" ? "bottom" : "top");
      requestAnimationFrame(() => {
        rememberClosedText();
        schedulePanes();
      });
    };
    apply();
    watchPrefs(URLBAR_POSITION_PREF, apply);
  }

  // Options in Sine's settings that are on by default (the rest are set
  // one by one in applyZenDefaults), and the ones watched as they change.
  const LUME_OPTIONS = [
    "lume.urlbar.dia-style",
    "lume.newtab.real-tab",
    "lume.tabs.sound-bars",
    "lume.toolbar.site-color",
    "lume.split.drop-cards",
    "lume.page.rounding",
  ];
  const WATCHED_OPTIONS = ["lume.urlbar.lume-look", "lume.urlbar.dia-style", "lume.newtab.real-tab", "lume.toolbar.site-color", "lume.split.drop-cards"];

  function watchOptions() {
    const urlbar = gURLBar?.textbox || document.getElementById("urlbar");
    const apply = () => {
      // (Zen's own address bar takes Zen's pop-up with it)
      urlbar?.toggleAttribute(
        "lume-classic",
        !Services.prefs.getBoolPref("lume.urlbar.dia-style", true) || !Services.prefs.getBoolPref("lume.urlbar.lume-look", true)
      );
      // Off gives Cmd/Ctrl+T back to Zen's floating address bar, and tab
      // drops on the page back to Zen's own split.
      try {
        const defaults = Services.prefs.getDefaultBranch("");
        defaults.setBoolPref("zen.urlbar.replace-newtab", !Services.prefs.getBoolPref("lume.newtab.real-tab", true));
        // (a value of Zen's own saved for it outranked the setting, and new tabs kept opening
        // with it off: Lume's setting decides, #618)
        Services.prefs.clearUserPref("zen.urlbar.replace-newtab");
        defaults.setBoolPref("zen.splitView.enable-tab-drop", !Services.prefs.getBoolPref("lume.split.drop-cards", true));
      } catch (err) {
        noteError("options: apply (2)", err);
      }
    };
    const onChange = () => {
      apply();
      appliedColorKey = null;
      updateColor();
    };
    apply();
    watchPrefs(WATCHED_OPTIONS, onChange);
  }

  const FEATURES = ["media-player", "find-bar", "icon-picker", "undo-close", "folder-icon-suggest", "tab-hover-cards", "tab-numbers"];

  function featureOn(name) {
    try {
      return Services.prefs.getBoolPref(`lume.features.${name}`, true);
    } catch (err) {
      return true;
    }
  }

  function ifOn(feature, name, fn) {
    if (featureOn(feature)) {
      safely(name, fn);
    }
  }
