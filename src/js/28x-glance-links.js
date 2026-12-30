  // ---------- Links in Glance (lume.glance.links, #592): with it on, a plain click on a link
  // opens it in Glance, every link or only those to another site, and Shift+click opens it in
  // a new tab. LumeChild takes the click in the page; here it's checked again (the setting, a web
  // address, one the page itself may open) and opened. The setting and Glance's own tabs (a
  // glance can't open another: links inside one go on as usual) are shared with the pages.
  // Little Zen has no Glance: its pages are listed for LumeChild to leave their links alone.
  // Used elsewhere: watchGlanceLinks, listLittleZenPages.
  const GLANCE_LINKS_PREF = "lume.glance.links";

  function watchGlanceLinks() {
    window.lumeOpenLink = (browser, data) => {
      const mode = Services.prefs.getStringPref(GLANCE_LINKS_PREF, "off");
      if ((mode !== "other" && mode !== "all") || !browser?.isConnected || typeof data?.url !== "string") {
        return;
      }
      try {
        const uri = Services.io.newURI(data.url);
        if (!uri.schemeIs("http") && !uri.schemeIs("https")) {
          return;
        }
        const principal = browser.contentPrincipal;
        Services.scriptSecurityManager.checkLoadURIWithPrincipal(principal, uri, Ci.nsIScriptSecurityManager.STANDARD);
        if (data.tab) {
          const referrerInfo = Cc["@mozilla.org/referrer-info;1"].createInstance(Ci.nsIReferrerInfo);
          referrerInfo.init(Ci.nsIReferrerInfo.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, true, browser.currentURI);
          openLinkIn(uri.spec, "tab", {
            triggeringPrincipal: principal,
            referrerInfo,
            relatedToCurrent: true,
            inBackground: false,
            userContextId: Number(browser.getAttribute("usercontextid")) || 0,
          });
        } else {
          window.gZenGlanceManager?.openGlance({ url: uri.spec, triggeringPrincipal: principal });
        }
      } catch (err) {
        noteError("links in glance: open", err);
      }
    };

    // the setting, for the pages to read (a website's process isn't shown Lume's own settings)
    const shareMode = () => {
      Services.ppmm.sharedData.set("lume:glance-links", Services.prefs.getStringPref(GLANCE_LINKS_PREF, "off"));
      Services.ppmm.sharedData.flush();
    };
    watchPrefs(GLANCE_LINKS_PREF, shareMode);
    shareMode();

    // the browsers showing a glance, in every window, for the pages to read
    const listGlances = () => {
      const ids = [];
      for (const win of Services.wm.getEnumerator("navigator:browser")) {
        for (const tab of win.gBrowser?.tabs || []) {
          if (tab.hasAttribute("zen-glance-tab") && tab.linkedBrowser?.browserId) {
            ids.push(tab.linkedBrowser.browserId);
          }
        }
      }
      Services.ppmm.sharedData.set("lume:glance-browsers", ids);
      Services.ppmm.sharedData.flush();
    };
    new MutationObserver(listGlances).observe(gBrowser.tabContainer, { subtree: true, attributes: true, attributeFilter: ["zen-glance-tab"] });
    gBrowser.tabContainer.addEventListener("TabClose", () => setTimeout(listGlances, 0));
    window.addEventListener("unload", () => setTimeout(listGlances, 0), { once: true });
    listGlances();
  }

  // Run in each Little Zen window, where lumeOpenLink isn't: a link taken there went nowhere.
  // By browser id, which stays with a page moved on into a main window, so the list is made
  // again as tabs leave and as the window closes.
  function listLittleZenPages() {
    const list = (closing) => {
      const ids = [];
      for (const win of Services.wm.getEnumerator("navigator:browser")) {
        const little = win.document.documentElement?.getAttribute("zen-little-window") === "true" || !!win._zenStartupLittleWindow;
        if (win === closing || !little) {
          continue;
        }
        for (const tab of win.gBrowser?.tabs || []) {
          if (tab.linkedBrowser?.browserId) {
            ids.push(tab.linkedBrowser.browserId);
          }
        }
      }
      Services.ppmm.sharedData.set("lume:little-browsers", ids);
      Services.ppmm.sharedData.flush();
    };
    gBrowser.tabContainer.addEventListener("TabOpen", () => list());
    gBrowser.tabContainer.addEventListener("TabClose", () => setTimeout(list, 0));
    window.addEventListener("unload", () => list(window), { once: true });
    list();
  }
