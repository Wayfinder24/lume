  // ---------- Address bar commands: Lume's own actions in Zen's list, and answers
  // Zen lists its actions in the address bar's results (one shared list, matched
  // and learned from by Zen). Lume adds the ones people look for and can't reach
  // in one step (settings pages, this page's tools, moving a tab to a space),
  // drops the ones nobody types (next/previous tab or space, plain reload), and
  // renames a few to the words people use. Commands run with the window they
  // were picked in, never this script's own, since the list outlives windows.
  const ZEN_ICON = "chrome://browser/skin/zen-icons/";

  // "Unload Other Tabs" leaves loaded the tabs in use or meant to stay:
  // essentials and pinned tabs, anything playing or sharing, splits, Glance,
  // and tabs the Tab Sleeper mod has been told to protect
  const KEEP_LOADED = [
    "zen-essential",
    "zen-empty-tab",
    "zen-glance-tab",
    "glance-id",
    "soundplaying",
    "pictureinpicture",
    "sharing",
  ];
  const canUnloadWithOthers = (tab) =>
    !!tab.linkedPanel &&
    !tab.selected &&
    !tab.pinned &&
    !tab.undiscardable &&
    !tab.group?.hasAttribute("split-view-group") &&
    !KEEP_LOADED.some((name) => tab.hasAttribute(name)) &&
    !(tab.hasAttribute("data-zen-sleeper-protected") && tab.getAttribute("data-zen-sleeper-protected") !== "false");

  function lumeAction(label, icon, command, isAvailable = () => true) {
    return {
      label,
      icon: ZEN_ICON + icon + ".svg",
      command,
      commandId: "lume:" + label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      isAvailable,
      extraPayload: {},
      lume: true,
    };
  }

  const isPage = (win) => !win.gBrowser.selectedTab.hasAttribute("zen-empty-tab");
  const isWebPage = (win) => isPage(win) && /^https?$/.test(win.gBrowser.currentURI?.scheme || "");
  // a Firefox command that can be run now (it's there and not disabled)
  const commandReady = (id) => (win) => {
    const el = win.document.getElementById(id);
    return !!el && el.getAttribute("disabled") !== "true";
  };
  const openPane = (pane) => (win) => win.openPreferences(pane);

  // A Settings page that's only just opening doesn't have Sine's page yet, and
  // Firefox shows the last one you looked at instead: once Sine has added its
  // page (up to 4 seconds), go there.
  async function openSineMods(win) {
    win.openPreferences("paneSineMods");
    for (let i = 0; i < 40; i++) {
      await new Promise((resolve) => win.setTimeout(resolve, 100));
      const browser = win.gBrowser.selectedBrowser;
      if (!browser.currentURI?.spec.startsWith("about:preferences")) {
        continue;
      }
      const doc = browser.contentDocument;
      if (doc?.getElementById("category-sine-mods")) {
        if (doc.location.hash.toLowerCase() !== "#sinemods") {
          browser.contentWindow.gotoPref("paneSineMods");
        }
        return;
      }
    }
  }
  const openPage = (url) => (win) => win.openTrustedLinkIn(url, "tab");
  const copyText = (text) => {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
  };

  function cleanLink(uri) {
    try {
      const stripper = Cc["@mozilla.org/url-query-string-stripper;1"].getService(Ci.nsIURLQueryStringStripper);
      return (stripper.stripForCopyOrShare(uri) || uri).spec;
    } catch (err) {
      return uri.spec;
    }
  }

  function clearSiteData(win) {
    const { SiteDataManager } = ChromeUtils.importESModule("resource:///modules/SiteDataManager.sys.mjs");
    const base = SiteDataManager.getBaseDomainFromHost(win.gBrowser.currentURI.host);
    // Firefox's own confirmation first, as from the site's padlock
    if (SiteDataManager.promptSiteDataRemoval(win, [base])) {
      SiteDataManager.remove(base);
    }
  }

  function toggleDevTools(win) {
    try {
      const { require } = ChromeUtils.importESModule("resource://devtools/shared/loader/Loader.sys.mjs");
      const { gDevToolsBrowser } = require("resource://devtools/client/framework/devtools-browser.js");
      gDevToolsBrowser.toggleToolboxCommand(win.gBrowser, Cu.now());
    } catch (err) {
      noteError("address bar commands: developer tools", err);
    }
  }

  function moveTabToSpace(win, uuid) {
    const spaces = win.gZenWorkspaces;
    const tab = win.gBrowser.selectedTab;
    spaces.moveTabsToWorkspace([tab], uuid);
    spaces.lastSelectedWorkspaceTabs[uuid] = tab;
    spaces.changeWorkspace(spaces.getWorkspaces().find((space) => space.uuid === uuid));
  }

  const LUME_ACTIONS = [
    // Settings, straight to the page
    lumeAction("Lume Settings", "settings", openSineMods),
    // (Zen 1.24 moved its shortcuts out of Settings, to Firefox's own page)
    lumeAction("Keyboard Shortcuts", "settings", openPage("about:keyboard")),
    lumeAction("Look and Feel Settings", "palette", openPane("paneZenLooks")),
    lumeAction("Spaces and Tabs Settings", "tab", openPane("paneZenTabManagement")),
    lumeAction("Search Engine Settings", "search-glass", openPane("paneSearch")),
    lumeAction("Privacy and Security Settings", "security", openPane("panePrivacy")),
    lumeAction("Sync Settings", "send-to-device", openPane("paneSync")),
    lumeAction("Passwords", "passwords", openPage("about:logins")),
    lumeAction("Task Manager", "tool-profiler", openPage("about:processes")),
    // This page
    lumeAction("Copy Link as Markdown", "link", (win) => {
      const tab = win.gBrowser.selectedTab;
      copyText(`[${tab.label.replace(/[[\]]/g, "")}](${win.gBrowser.currentURI.spec})`);
    }, isWebPage),
    lumeAction("Copy Clean Link", "link", (win) => copyText(cleanLink(win.gBrowser.currentURI)), isWebPage),
    lumeAction("Mute Tab", "media-mute", (win) => win.gBrowser.selectedTab.toggleMuteAudio(), (win) => isPage(win) && !win.gBrowser.selectedTab.muted),
    lumeAction("Unmute Tab", "media-unmute", (win) => win.gBrowser.selectedTab.toggleMuteAudio(), (win) => isPage(win) && win.gBrowser.selectedTab.muted),
    lumeAction("Picture-in-Picture", "screen", "View:PictureInPicture", (win) => isWebPage(win) && commandReady("View:PictureInPicture")(win)),
    lumeAction("Reader View", "reader-mode", "View:ReaderView", (win) => isWebPage(win) && commandReady("View:ReaderView")(win)),
    lumeAction("Translate Page", "translations", "cmd_translate", (win) => isWebPage(win) && commandReady("cmd_translate")(win)),
    lumeAction("Bookmark Page", "bookmark", "Browser:AddBookmarkAs", isWebPage),
    lumeAction("Reset Zoom", "zoom-out", "cmd_fullZoomReset", (win) => isPage(win) && win.ZoomManager?.zoom !== 1),
    lumeAction("Site Settings", "permissions", (win) => win.BrowserCommands.pageInfo(null, "permTab"), isWebPage),
    lumeAction("Clear Cookies and Site Data", "cookies-fill", clearSiteData, isWebPage),
    lumeAction("Developer Tools", "developer", toggleDevTools, isPage),
    // Tabs
    lumeAction("Move Tab to New Window", "window", (win) => win.gBrowser.replaceTabWithWindow(win.gBrowser.selectedTab), (win) => isPage(win) && win.gBrowser.visibleTabs.length > 1),
    lumeAction("Close Other Tabs", "close", (win) => win.gBrowser.removeAllTabsBut(win.gBrowser.selectedTab), (win) => win.gBrowser.visibleTabs.some((tab) => !tab.pinned && !tab.selected)),
    lumeAction("Unload Other Tabs", "moon-stars", (win) => {
      for (const tab of win.gBrowser.visibleTabs) {
        if (canUnloadWithOthers(tab)) {
          win.gBrowser.discardBrowser(tab);
        }
      }
    }, (win) => win.gBrowser.visibleTabs.some(canUnloadWithOthers)),
    lumeAction("Add to Multiview", "split", (win) => win.LumeCommands?.addToMultiview(), (win) => !!win.LumeCommands?.canAddToMultiview()),
    // History and Lume
    lumeAction("Downloads", "downloads", "Tools:Downloads"),
    lumeAction("Clear Recent History", "history", "Tools:Sanitize"),
    lumeAction("What's New in Lume", "sparkles", () => Services.prefs.setBoolPref("lume.welcome.whats-new-again", true)),
    lumeAction("Toggle Edge to Edge Page", "fullscreen", () => {
      Services.prefs.setBoolPref("lume.page.edge-to-edge", !Services.prefs.getBoolPref("lume.page.edge-to-edge", false));
    }),
  ];

  // Zen's that nobody types (keyboard moves, plain reload) come out; a few are
  // renamed to the words people search with
  const ZEN_DROPPED = ["next-space", "previous-space", "next-tab", "previous-tab", "reload-tab", "new-blank-window"];
  const ZEN_RENAMED = {
    "unsplit-view": "Unsplit View",
    "reload-tab-without-cache": "Hard Refresh",
    "duplicate-tab": "Duplicate Tab",
    "copy-current-url": "Copy Link",
  };

  function addressBarActions() {
    try {
      return ChromeUtils.importESModule("resource:///modules/ZenUBGlobalActions.sys.mjs").globalActions;
    } catch (err) {
      return null;
    }
  }

  // "Move Tab to …", one per other space, kept in step with the spaces each
  // time the address bar is focused
  function refreshSpaceActions(actions, win) {
    for (let i = actions.length - 1; i >= 0; i--) {
      if (actions[i].lumeSpace) {
        actions.splice(i, 1);
      }
    }
    const spaces = win.gZenWorkspaces;
    if (!spaces || spaces.privateWindowOrDisabled) {
      return;
    }
    for (const space of spaces.getWorkspaces() || []) {
      const action = lumeAction(`Move Tab to ${space.name}`, "forward", (w) => moveTabToSpace(w, space.uuid), (w) => isPage(w) && w.gZenWorkspaces.activeWorkspace !== space.uuid);
      action.commandId = `lume:move-to-space-${space.uuid}`;
      action.lumeSpace = true;
      actions.push(action);
    }
  }

  // Zen matches commands loosely ("lume settings" found Sync Settings) and puts
  // one you've used before first, so Enter ran the wrong one. A command now
  // shows only when each word typed starts a word of its name (or of the space
  // or extension it's for). Prefixed searches (Zen's action and space modes)
  // are left as Zen has them.
  const ACTIONS_PROVIDER = "ZenUrlbarProviderGlobalActions";

  function actionsProvider() {
    try {
      const { ProvidersManager } = ChromeUtils.importESModule("moz-src:///browser/components/urlbar/UrlbarProvidersManager.sys.mjs");
      return ProvidersManager.getInstanceForSap("urlbar").getProvider(ACTIONS_PROVIDER);
    } catch (err) {
      return null;
    }
  }

  // (also its initials, so "pip" finds Picture-in-Picture)
  function namesCommand(query, result) {
    const plain = (text) => text.toLowerCase().replace(/['’]/g, "");
    const words = plain(query).trim().split(/\s+/).filter(Boolean);
    const name = plain(`${result.payload.title || ""} ${result.payload.prettyName || ""}`);
    const nameWords = name.split(/[\s\-–:/.()]+/).filter(Boolean);
    const initials = nameWords.map((nameWord) => nameWord[0]).join("");
    return (
      words.every((word) => nameWords.some((nameWord) => nameWord.startsWith(word))) ||
      (words.length === 1 && words[0].length > 1 && initials.startsWith(words[0]))
    );
  }

  function matchCommandsStrictly() {
    const provider = actionsProvider();
    if (!provider) {
      return;
    }
    const original = provider.lumeOriginalStartQuery || provider.startQuery;
    provider.lumeOriginalStartQuery = original;
    provider.startQuery = function (queryContext, addCallback) {
      if (queryContext.searchMode) {
        return original.call(this, queryContext, addCallback);
      }
      return original.call(this, queryContext, (from, result) => {
        if (namesCommand(queryContext.searchString || "", result)) {
          addCallback(from, result);
        }
      });
    };
  }

  function unmatchCommandsStrictly() {
    const provider = actionsProvider();
    if (provider?.lumeOriginalStartQuery) {
      provider.startQuery = provider.lumeOriginalStartQuery;
      delete provider.lumeOriginalStartQuery;
    }
  }

  // One window installs Lume's entries in the shared list (and the colour answer);
  // as it closes, another open window takes over, since functions made in a
  // closed window can't be run.
  let colourProvider = null;

  function installAddressBarCommands(actions) {
    for (let i = actions.length - 1; i >= 0; i--) {
      const key = String(actions[i].l10nId || "").replace("zen-action-", "");
      if (ZEN_DROPPED.includes(key)) {
        actions.splice(i, 1);
      } else if (ZEN_RENAMED[key]) {
        // a plain string, so nothing of this window stays behind in Zen's entry
        Object.defineProperty(actions[i], "label", { value: ZEN_RENAMED[key], configurable: true });
      }
    }
    actions.push(...LUME_ACTIONS);
    actions.lumeOwner = window;
    colourProvider = registerColourAnswer();
    matchCommandsStrictly();
  }

  function removeLumeEntries(actions, spacesOnly) {
    for (let i = actions.length - 1; i >= 0; i--) {
      if (actions[i].lumeSpace || (!spacesOnly && actions[i].lume)) {
        actions.splice(i, 1);
      }
    }
  }

  // Another mod's provider that never answers leaves the bar with no list
  // (#607): those get a second (LumeUrlbarGuard.sys.mjs).
  function guardAddressBarProviders() {
    // (a new address each time Zen starts, the same for every window: the start-up cache
    // otherwise kept the old module after an update)
    const info = Services.startup.getStartupInfo();
    const started = info.process?.getTime() ?? info.main?.getTime() ?? Date.now();
    ChromeUtils.importESModule(`chrome://sine/content/lume/actors/LumeUrlbarGuard.sys.mjs?v=${started}`).guardAddressBarProviders();
  }

  function setupAddressBarCommands() {
    const actions = addressBarActions();
    if (!actions) {
      return;
    }
    // what only this window can do, for commands picked in it
    window.LumeCommands = {
      canAddToMultiview: () => Services.prefs.getBoolPref("lume.multiview", true) && !!tabMultiviewEntry(gBrowser.selectedTab),
      addToMultiview: () => {
        const entry = tabMultiviewEntry(gBrowser.selectedTab);
        if (entry) {
          addToMultiview(entry);
        }
      },
      takeOver: () => {
        installAddressBarCommands(actions);
        refreshSpaceActions(actions, window);
      },
    };
    if (!actions.some((action) => action.lume)) {
      installAddressBarCommands(actions);
    }
    refreshSpaceActions(actions, window);
    gURLBar.inputField?.addEventListener("focus", () => refreshSpaceActions(actions, window));
    window.addEventListener("unload", () => {
      if (actions.lumeOwner !== window) {
        // its "Move Tab to" entries may be this window's: made again on the next focus
        removeLumeEntries(actions, true);
        return;
      }
      removeLumeEntries(actions, false);
      unmatchCommandsStrictly();
      actions.lumeOwner = null;
      try {
        colourProvider?.manager.unregisterProvider(colourProvider.provider);
      } catch (err) {}
      for (const other of Services.wm.getEnumerator("navigator:browser")) {
        if (other !== window && other.LumeCommands) {
          other.LumeCommands.takeOver();
          break;
        }
      }
    });
  }

  // ---------- Colour answers: a hex or rgb() colour, shown with its swatch and
  // its other forms; picking it copies the hex. (Maths, units and time zones are
  // Firefox's own, switched on in applyZenDefaults.)
  function colourOf(text) {
    const s = text.trim();
    let rgb = null;
    let m = s.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i);
    if (m) {
      const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
      rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    } else if ((m = s.match(/^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*(?:[,/][^)]*)?\)$/i))) {
      rgb = [m[1], m[2], m[3]].map(Number);
      if (rgb.some((v) => v > 255)) {
        return null;
      }
    }
    if (!rgb) {
      return null;
    }
    const [r, g, b] = rgb.map((v) => v / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    let h = 0;
    let sat = 0;
    if (d) {
      sat = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = Math.round(h * 60 + 360) % 360;
    }
    return {
      hex: "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase(),
      rgb: `rgb(${rgb.join(" ")})`,
      hsl: `hsl(${h} ${Math.round(sat * 100)}% ${Math.round(l * 100)}%)`,
    };
  }

  function registerColourAnswer() {
    let manager;
    let UrlbarProvider;
    let UrlbarResult;
    let UrlbarShared;
    try {
      ({ ProvidersManager: manager } = ChromeUtils.importESModule("moz-src:///browser/components/urlbar/UrlbarProvidersManager.sys.mjs"));
      manager = manager.getInstanceForSap("urlbar");
      ({ UrlbarProvider } = ChromeUtils.importESModule("moz-src:///browser/components/urlbar/UrlbarUtils.sys.mjs"));
      ({ UrlbarResult } = ChromeUtils.importESModule("chrome://browser/content/urlbar/UrlbarResult.mjs"));
      ({ UrlbarShared } = ChromeUtils.importESModule("chrome://browser/content/urlbar/UrlbarShared.mjs"));
    } catch (err) {
      noteError("address bar commands: colour answer", err);
      return null;
    }
    const existing = manager.getProvider("ProviderLumeColour");
    if (existing) {
      manager.unregisterProvider(existing);
    }
    class ProviderLumeColour extends UrlbarProvider {
      get type() {
        return UrlbarShared.PROVIDER_TYPE.PROFILE;
      }

      async isActive({ searchString }) {
        this.colour = colourOf(searchString || "");
        return !!this.colour;
      }

      getViewTemplate() {
        return {
          attributes: { selectable: true },
          children: [
            {
              name: "content",
              tag: "span",
              classList: ["urlbarView-no-wrap"],
              children: [
                { name: "swatch", tag: "span" },
                { name: "output", tag: "strong" },
                { name: "forms", tag: "span" },
              ],
            },
          ],
        };
      }

      getViewUpdate(result) {
        const { hex, rgb, hsl } = result.payload;
        return {
          swatch: { style: { "background-color": hex } },
          output: { textContent: hex },
          forms: { textContent: `${rgb} · ${hsl}` },
        };
      }

      startQuery(queryContext, addCallback) {
        addCallback(
          this,
          new UrlbarResult({
            type: UrlbarShared.RESULT_TYPE.DYNAMIC,
            source: UrlbarShared.RESULT_SOURCE.OTHER_LOCAL,
            suggestedIndex: 1,
            payload: { dynamicType: "lumeColour", ...this.colour },
          })
        );
      }

      onEngagement(queryContext, controller, details) {
        copyText(details.result.payload.hex);
      }
    }
    const provider = new ProviderLumeColour();
    manager.registerProvider(provider);
    return { manager, provider };
  }

