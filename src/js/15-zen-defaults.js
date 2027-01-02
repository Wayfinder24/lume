  function applyZenDefaults() {
    const defaults = Services.prefs.getDefaultBranch("");
    const set = (name, value) => {
      try {
        defaults.setBoolPref(name, value);
      } catch (err) {
        console.error(`[Lume] Could not set default for ${name}:`, err);
      }
    };
    // The icon names cached for the Phosphor icons (before 2.42.0) aren't
    // used any more; the Tabler ones have their own file.
    IOUtils.remove(PathUtils.join(PathUtils.profileDir, "lume-icon-vectors.json"), { ignoreAbsent: true }).catch(() => {});
    set("zen.widget.mac.mono-window-controls", false);
    set("zen.urlbar.replace-newtab", !Services.prefs.getBoolPref("lume.newtab.real-tab", true));
    // (Lume's "Real new tabs" decides, over a value of Zen's own saved for it, #618)
    try {
      Services.prefs.clearUserPref("zen.urlbar.replace-newtab");
    } catch (err) {
      noteError("zen defaults: replace-newtab", err);
    }
    set("zen.splitView.enable-tab-drop", !Services.prefs.getBoolPref("lume.split.drop-cards", true));
    // (not with "Full address" on, which shows the address as it is, #519; a choice of your own
    // in about:config stays)
    const trimHttps = () => set("browser.urlbar.trimHttps", !Services.prefs.getBoolPref("lume.urlbar.full-url", false));
    trimHttps();
    watchPrefs("lume.urlbar.full-url", trimHttps);
    // answers in the address bar: maths, and units and time zones (Firefox's own)
    set("browser.urlbar.suggest.calculator", true);
    set("browser.urlbar.unitConversion.enabled", true);
    set("browser.urlbar.untrimOnUserInteraction.featureGate", false);
    set("browser.urlbar.untrimOnUserInteraction", false);
    try {
      // (it was written over your own choice at every start: put back once, then only
      // the default is set)
      if (!Services.prefs.getBoolPref("lume.untrim-reset", false)) {
        Services.prefs.clearUserPref("browser.urlbar.untrimOnUserInteraction");
        Services.prefs.setBoolPref("lume.untrim-reset", true);
      }
      // (trimHttps was written as your own choice at every start, which outranked the default
      // above, "Full address" included, and any choice of yours: put back once, it's left to
      // the default from then on, #519)
      if (!Services.prefs.getBoolPref("lume.trim-https-reset", false)) {
        Services.prefs.clearUserPref("browser.urlbar.trimHttps");
        Services.prefs.setBoolPref("lume.trim-https-reset", true);
      }
    } catch (err) {
      noteError("zen defaults: set", err);
    }
    for (const feature of FEATURES) {
      set(`lume.features.${feature}`, true);
    }
    // Ultra's effects, on unless switched off (the stylesheet reads it too)
    set("lume.ultra", true);
    // Downloads a model the first time, so it's something to opt into
    set("lume.features.folder-icon-suggest", false);

    for (const name of LUME_OPTIONS) {
      set(name, true);
    }
    set("lume.tabs.favicon-glow", false);
    set("lume.tabs.no-pin-slash", false);
    set("lume.swipe.dia-arrow", true);
    // Zen 1.23 turned its see-through "acrylic" sidebar on for everyone, under Lume's own:
    // off once for anyone who hadn't chosen it (from the next start; zen.theme.acrylic-elements).
    try {
      if (!Services.prefs.getBoolPref("lume.acrylic-reset", false)) {
        if (!Services.prefs.prefHasUserValue("zen.theme.acrylic-elements")) {
          Services.prefs.setBoolPref("zen.theme.acrylic-elements", false);
        }
        Services.prefs.setBoolPref("lume.acrylic-reset", true);
      }
    } catch (err) {
      noteError("zen defaults: acrylic", err);
    }
    // Lume 2.104–2.106's "Wallpaper tint" setting switched Zen's see-through window off
    // (zen.widget.macos.window-vibrancy), and 2.107 took the setting away, leaving it off
    // with nothing to turn it back on: back to Zen's own once (from the next start).
    try {
      if (!Services.prefs.getBoolPref("lume.vibrancy-reset", false)) {
        Services.prefs.clearUserPref("zen.widget.macos.window-vibrancy");
        Services.prefs.setBoolPref("lume.vibrancy-reset", true);
      }
    } catch (err) {
      noteError("zen defaults: vibrancy", err);
    }
    // Optional: a playing video goes picture-in-picture as its tab is left (Firefox's own).
    // Lume's setting starts as Firefox's is and passes on a change made in Lume's settings,
    // so one made in Firefox's own stays.
    const FIREFOX_FOR_LUME = {
      "lume.pip.auto-on-tab-switch": ["media.videocontrols.picture-in-picture.enable-when-switching-tabs.enabled", false],
    };
    for (const [lume, [firefox, fallback]] of Object.entries(FIREFOX_FOR_LUME)) {
      set(lume, Services.prefs.getBoolPref(firefox, fallback));
    }
    watchPrefs(Object.keys(FIREFOX_FOR_LUME), (_subject, _topic, lume) => {
      Services.prefs.setBoolPref(FIREFOX_FOR_LUME[lume][0], Services.prefs.getBoolPref(lume));
    });
    set("lume.urlbar.lume-look", true);
    set("lume.folders.lume-look", true);
    set("lume.split.pane-bars", true);
    set("lume.glass", false);
    // (only the stylesheet reads these, or reads them too, and there an unset setting is off:
    // they were off in a new install, though shown as on)
    set("lume.cards.blur", true);
    set("lume.essentials.lume-width", true);
    set("lume.folders.bounce", true);
    set("lume.compact.sidebar-blur", true);
    set("lume.urlbar.pop-up-blur", true);
    // 2.95.11's "Zen's own address bar" is now "Lume's address bar", the other
    // way round, as the other options are: anyone who'd turned Zen's on
    // keeps it
    try {
      if (Services.prefs.getBoolPref("lume.urlbar.zen-look", false)) {
        Services.prefs.setBoolPref("lume.urlbar.lume-look", false);
      }
      Services.prefs.clearUserPref("lume.urlbar.zen-look");
    } catch (err) {
      noteError("zen defaults: address bar look", err);
    }
    // the ⋯ menu at the end of the toolbar, shown unless it's been switched off
    set("lume.toolbar.menu-button", true);
    set("lume.essentials.fill-row", false);
    set("lume.essentials.split", true);
    set("lume.containers.highlight", true);
    set("lume.pip.dia-style", true);
    set("lume.pip.tuck", true);
    set("lume.multiview", true);
    set("lume.features.tab-sleeper", true);
    set("lume.sleeper.background-enabled", true);
    // Dia's picture-in-picture has skip buttons and a progress line, which
    // Firefox only shows with its improved controls.
    set("media.videocontrols.picture-in-picture.improved-video-controls.enabled", true);
    try {
      defaults.setStringPref("lume.urlbar.position", "top");
    } catch (err) {
      noteError("zen defaults: set (2)", err);
    }
  }

  // Zen's gap round the page followed once it's been set (zen.theme.content-element-separation):
  // Lume keeps its own 6px over Zen's default, and 0 was already followed (zen-no-padding)
  function followZenGap() {
    const name = "zen.theme.content-element-separation";
    const update = () => setFlag("lume-zen-gap", Services.prefs.prefHasUserValue(name));
    watchPrefs(name, update);
    update();
  }

  // The toolbar's right-click menu without a separator next to another, or at either end:
  // Zen hides Set Profile with no profiles to pick, but not the separator after it, so the
  // sidebar's foot showed two in a row (thanks Poumpky). Run once Zen and Firefox have
  // shown and hidden their items (the event bubbles to the window after them).
  function tidyMenuSeparators() {
    window.addEventListener("popupshowing", (event) => {
      const menu = event.target;
      if (menu.id !== "toolbar-context-menu") {
        return;
      }
      for (const el of menu.querySelectorAll(":scope > menuseparator[lume-tidied]")) {
        el.hidden = false;
        el.removeAttribute("lume-tidied");
      }
      const shown = [...menu.children].filter((el) => !el.hidden && !el.collapsed && getComputedStyle(el).display !== "none");
      let last = null;
      for (const el of shown) {
        if (el.localName === "menuseparator" && (!last || last.localName === "menuseparator")) {
          el.hidden = true;
          el.setAttribute("lume-tidied", "true");
          continue;
        }
        last = el;
      }
      if (last?.localName === "menuseparator") {
        last.hidden = true;
        last.setAttribute("lume-tidied", "true");
      }
    });
  }
