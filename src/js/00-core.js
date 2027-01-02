  const isLittleZenWindow = () =>
    document.documentElement?.getAttribute("zen-little-window") === "true" ||
    !!window._zenStartupLittleWindow;

  // Little Zen (a small window of its own, in Zen since 1.25b) gets only the toolbar in the
  // site's colour (#640, start() in 29-start): the rest of Lume is the main window's sidebar,
  // tabs and page card, which it doesn't have (#490).
  window.__lumeLoaded = true;

  const root = document.documentElement;
  const XHTML_NS = "http://www.w3.org/1999/xhtml";

  // Errors Lume can carry on past (a pref that isn't set, a tab that's gone)
  // are logged once per place at debug level instead of vanishing: visible in
  // the Browser Console, but not noisy.
  const notedErrors = new Set();
  function noteError(where, err) {
    if (notedErrors.has(where)) {
      return;
    }
    notedErrors.add(where);
    console.debug(`[Lume] ${where}:`, err);
  }

  // a setting (or several) watched for as long as the window is open
  function watchPrefs(names, fn) {
    for (const name of [names].flat()) {
      Services.prefs.addObserver(name, fn);
    }
    window.addEventListener("unload", () => {
      for (const name of [names].flat()) {
        Services.prefs.removeObserver(name, fn);
      }
    });
  }

  // Something looked at again and again, but only while the window can be seen: minimised or
  // wholly covered, it rests, and looks at once when it's back.
  function everyWhileSeen(fn, ms) {
    let timer = 0;
    const set = () => {
      clearInterval(timer);
      timer = document.hidden ? 0 : setInterval(fn, ms);
    };
    document.addEventListener("visibilitychange", () => {
      set();
      if (!document.hidden) {
        fn();
      }
    });
    set();
  }

  // Lume's items among Firefox's own in the tabs' right-click menu. Firefox sorts that menu as
  // it opens and gives up, with an error, on an item it doesn't know unless it comes after
  // all of its own: Lume's wait there, and take their place once it's sorted.
  function placeInTabMenu(menu, anchor, ...items) {
    menu.append(...items);
    menu.addEventListener("popupshowing", (event) => {
      if (event.target === menu) {
        anchor()?.after(...items);
      }
    });
    menu.addEventListener("popuphidden", (event) => {
      if (event.target === menu) {
        menu.append(...items);
      }
    });
  }

  // What Lume saves about the pages you visit (a site's colour, a page's picture) follows the browsing
  // history. Nothing's saved while Firefox keeps no history, or is set to clear it on
  // closing: that runs once the windows are gone, too late for Lume to tidy up after.
  const HISTORY_KEPT_PREF = "places.history.enabled";
  const CLEAR_ON_CLOSE_PREF = "privacy.sanitize.sanitizeOnShutdown";
  const CLEAR_HISTORY_ON_CLOSE_PREF = "privacy.clearOnShutdown_v2.browsingHistoryAndDownloads";
  function historyKept() {
    const on = (name, fallback) => Services.prefs.getBoolPref(name, fallback);
    return on(HISTORY_KEPT_PREF, true) && !(on(CLEAR_ON_CLOSE_PREF, false) && on(CLEAR_HISTORY_ON_CLOSE_PREF, true));
  }
  const inPrivateWindow = () => !!window.PrivateBrowsingUtils?.isWindowPrivate(window);
  const visitsKept = () => !inPrivateWindow() && historyKept();

  // A setting that lists sites you chose by hand (the sleeper's whitelist, toolbar colours).
  // Kept whatever happens to the history, but a private window never adds a site to one: it
  // would outlive the window in prefs.js. Taking a site out is saved from there too.
  function saveChosenSites(pref, value, { adding }) {
    if (adding && inPrivateWindow()) {
      return false;
    }
    Services.prefs.setStringPref(pref, value);
    return true;
  }

  // The history cleared, all of it or the last hour or one site: Lume doesn't note when a
  // page was seen, so what it saved goes altogether (it's saved again as you browse).
  // It goes too as history stops being kept. Pages deleted on their own (forgetPages gets
  // their addresses) are told of by the history itself, as is all that's cleared or deleted
  // in Zen's Library or by an extension: the topics are only sent by Firefox's own dialogs.
  // (The history letting go of its oldest pages isn't you deleting them.)
  function onHistoryCleared(fn, forgetPages) {
    const topics = ["browser:purge-session-history", "browser:purge-session-history-for-domain"];
    for (const topic of topics) {
      Services.obs.addObserver(fn, topic);
    }
    const events = ["history-cleared", "page-removed"];
    const onEvents = (list) => {
      if (list.some((event) => event.type === "history-cleared")) {
        fn();
        return;
      }
      const deleted = list.filter((event) => event.reason === PlacesVisitRemoved.REASON_DELETED);
      if (deleted.length) {
        forgetPages(deleted.map((event) => event.url));
      }
    };
    PlacesObservers.addListener(events, onEvents);
    window.addEventListener("unload", () => {
      for (const topic of topics) {
        Services.obs.removeObserver(fn, topic);
      }
      PlacesObservers.removeListener(events, onEvents);
    });
    watchPrefs([HISTORY_KEPT_PREF, CLEAR_ON_CLOSE_PREF, CLEAR_HISTORY_ON_CLOSE_PREF], () => {
      if (!historyKept()) {
        fn();
      }
    });
  }

  // an attribute or style property set to a value, or (null) removed
  function setAttr(el, name, value) {
    if (value == null) {
      el.removeAttribute(name);
    } else {
      el.setAttribute(name, value);
    }
  }
  function setStyle(el, name, value) {
    if (value == null) {
      el.style.removeProperty(name);
    } else {
      el.style.setProperty(name, value);
    }
  }

  function setFlag(name, on) {
    if (on === root.hasAttribute(name)) {
      return;
    }
    setAttr(root, name, on ? "true" : null);
  }

  // Address bar position (an option): at the bottom of the page instead of the
  // top. Zen's single toolbar keeps its own layout.
  function urlbarAtBottom() {
    return root.getAttribute("lume-urlbar-position") === "bottom" && root.getAttribute("zen-single-toolbar") !== "true";
  }

  // An SVG file's text, ready to parse, or null if it isn't one. Firefox's
  // own icon sources can open with build lines (#filter, #include) that
  // aren't XML, and anything that isn't an SVG at all made the parser log
  // an XML parsing error to the console.
  function svgSourceOf(text) {
    if (typeof text !== "string") {
      return null;
    }
    const body = text.replace(/^\uFEFF/, "").replace(/^(?:[ \t]*#[^\n]*\n)+/, "").trimStart();
    return /^<(?:\?xml|!--|!DOCTYPE|svg)[\s>]/i.test(body) && /<svg[\s>]/i.test(body) ? body : null;
  }

