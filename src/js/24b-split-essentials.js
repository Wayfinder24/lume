  // Split essentials: a split of two sites kept as one essential, as Dia
  // can. Zen 1.27 has split essentials of its own, so there are two kinds,
  // and lume.essentials.split picks which one a split added to the essentials
  // becomes: on, Lume's tile (two sites only; a split of three or four still
  // becomes Zen's); off, Zen's own. Lume keeps its tile like this:
  //
  //  - The essential is an ordinary Zen essential for the left site, which
  //    Lume draws as a split tile (both sites' icons side by side, the glow a
  //    blend of the two) and never shows by itself.
  //  - The split it opens is an ordinary Zen split of two ordinary tabs,
  //    tagged lume-split-of and hidden from the tab list. Clicking the tile
  //    selects it (making it first if there's none), in the space you're in;
  //    clicking a half of the tile goes to that half of the split.
  //  - While it's showing, the tile looks selected, its colour leaning
  //    towards whichever half you're in.
  //
  // Everything is kept in the session (the essential's "lume-split" value,
  // each split tab's "lume-split-of" and "lume-split-side"), so it survives a
  // restart. Take the essential out of the essentials, or close it, and its
  // split becomes an ordinary one in the tab list again; close either tab
  // of the split and both go, until the tile is clicked again. It's all
  // behind lume.essentials.split, and turned off, every split essential of
  // Lume's goes back to being a plain essential and its split an ordinary one.
  const SPLIT_PREF = "lume.essentials.split";
  const SPLIT_DATA = "lume-split";
  const SPLIT_OF = "lume-split-of";
  const SPLIT_SIDE = "lume-split-side";

  const splitEssentialsOn = () => Services.prefs.getBoolPref(SPLIT_PREF, true);

  // gBrowser.tabs covers only the space you're in and its essentials. A split
  // can be open in another space, so every space's tabs are looked through.
  const everyTab = () => [...new Set([...(window.gZenWorkspaces?.allStoredTabs || []), ...gBrowser.tabs])];

  function sessionValue(tab, key) {
    try {
      return window.SessionStore?.getCustomTabValue(tab, key) || "";
    } catch (err) {
      return "";
    }
  }

  function setSessionValue(tab, key, value) {
    try {
      if (value) {
        window.SessionStore?.setCustomTabValue(tab, key, value);
      } else {
        window.SessionStore?.deleteCustomTabValue(tab, key);
      }
    } catch (err) {
      noteError("split essentials: session", err);
    }
  }

  function splitDataOf(tab) {
    if (!tab?.hasAttribute?.("zen-essential")) {
      return null;
    }
    if (tab.lumeSplit === undefined) {
      try {
        tab.lumeSplit = JSON.parse(sessionValue(tab, SPLIT_DATA) || "null");
      } catch (err) {
        tab.lumeSplit = null;
      }
    }
    return tab.lumeSplit?.id ? tab.lumeSplit : null;
  }

  function saveSplitData(tab, data) {
    tab.lumeSplit = data;
    setSessionValue(tab, SPLIT_DATA, data ? JSON.stringify(data) : "");
  }

  const splitEssentials = () => everyTab().filter((tab) => splitDataOf(tab));

  function pairOf(id) {
    const pair = {};
    for (const tab of everyTab()) {
      if (!tab.closing && tab.getAttribute(SPLIT_OF) === id) {
        pair[tab.getAttribute(SPLIT_SIDE) === "b" ? "b" : "a"] = tab;
      }
    }
    return pair;
  }

  function essentialFor(tab) {
    const id = tab?.getAttribute?.(SPLIT_OF);
    return id ? splitEssentials().find((essential) => splitDataOf(essential).id === id) || null : null;
  }

  function tagPairTab(tab, id, side) {
    tab.setAttribute(SPLIT_OF, id);
    tab.setAttribute(SPLIT_SIDE, side);
    setSessionValue(tab, SPLIT_OF, id);
    setSessionValue(tab, SPLIT_SIDE, side);
  }

  function untagPairTab(tab) {
    tab.removeAttribute(SPLIT_OF);
    tab.removeAttribute(SPLIT_SIDE);
    setSessionValue(tab, SPLIT_OF, "");
    setSessionValue(tab, SPLIT_SIDE, "");
  }

  const tabIcon = (tab) => tab?.getAttribute("image") || "";
  const tabUrl = (tab) => tab?.linkedBrowser?.currentURI?.spec || "";

  const DEFAULT_ICON = "chrome://sine/content/lume/icons/tab-default.svg";
  const cssUrl = (url) => `url("${url.replace(/"/g, "%22")}")`;

  // The tile: both sites' icons, each in an upright half of its own (the
  // essential's own icon is hidden; it never loads, so it would only be
  // Zen's placeholder).
  function drawSplitTile(essential) {
    const data = splitDataOf(essential);
    const content = essential.querySelector(".tab-content");
    const halves = content ? [...content.querySelectorAll(":scope > .lume-split-half")] : [];
    if (!data || !splitEssentialsOn()) {
      halves.forEach((half) => half.remove());
      essential.removeAttribute("lume-split-tile");
      essential.style.removeProperty("--lume-split-glow");
      return;
    }
    if (!content) {
      return;
    }
    fillSplitHalves(content, [data.a, data.b]);
    essential.setAttribute("lume-split-tile", "true");
    paintSplitGlow(essential);
    paintSplitContainers(essential);
  }

  // The two halves (icon and title each) inside a tab's content: the tile
  // shows just the icons; as a row, while dragged off, the titles too
  function fillSplitHalves(content, sites) {
    ["a", "b"].forEach((side, i) => {
      let half = content.querySelector(`:scope > .lume-split-half[side="${side}"]`);
      if (!half) {
        half = document.createXULElement("hbox");
        half.className = "lume-split-half";
        half.setAttribute("side", side);
        const title = document.createXULElement("label");
        title.className = "lume-split-title";
        title.setAttribute("crop", "end");
        half.append(document.createXULElement("image"), title);
        content.append(half);
      }
      const icon = sites[i]?.icon || DEFAULT_ICON;
      const image = half.querySelector("image");
      if (image.getAttribute("src") !== icon) {
        image.setAttribute("src", icon);
      }
      half.querySelector(".lume-split-title").setAttribute("value", sites[i]?.title || "");
    });
  }

  // Tab dragging's stand-ins are copies of a tab, which Firefox fills
  // afresh once they're in the page, so the halves go in after that.
  // The tile a split turns into while it's dragged over the essentials:
  function dressSplitProxy(proxy, tab) {
    const tabs = [...(tab?.group?.tabs || [])].filter((t) => !t.closing);
    const content = proxy.querySelector(".tab-content");
    if (tabs.length !== 2 || !content) {
      return;
    }
    // looks as it will once it lands: in colour (of the half being dragged)
    // if the split's the one showing, plain if not
    proxy.removeAttribute("lume-split-focus");
    if (tabs.some((t) => t.selected)) {
      proxy.setAttribute("visuallyselected", "true");
      proxy.setAttribute("selected", "true");
      // the half you're in outlined, as it will be (the split's first tab
      // is its left half)
      const shown = tabs.find((t) => t.selected);
      proxy.setAttribute("lume-split-focus", shown === tabs[0] ? "a" : "b");
      const icon = tabIcon(shown) || tabIcon(tab);
      if (icon) {
        proxy.style.setProperty("--lume-split-glow", cssUrl(icon));
      }
    } else {
      proxy.removeAttribute("visuallyselected");
      proxy.removeAttribute("selected");
      proxy.style.removeProperty("--lume-split-glow");
    }
    fillSplitHalves(content, tabs.map((t) => ({ icon: tabIcon(t), title: t.label })));
    ["a", "b"].forEach((side, i) => {
      const half = content.querySelector(`:scope > .lume-split-half[side="${side}"]`);
      if (half) {
        applyHalfContainer(half, containerClassOf(tabs[i]), isTabAsleep(tabs[i]));
      }
    });
    proxy.setAttribute("lume-split-tile", "true");
  }

  // ...and a split essential dragged off it, tile then row:
  function dressSplitCopy(copy, essential) {
    const data = splitDataOf(essential);
    const content = copy.querySelector(".tab-content");
    if (!data || !content) {
      return;
    }
    fillSplitHalves(content, [data.a, data.b]);
    const pair = pairOf(data.id);
    for (const side of ["a", "b"]) {
      const half = content.querySelector(`:scope > .lume-split-half[side="${side}"]`);
      const tab = pair[side];
      if (half) {
        applyHalfContainer(half, containerClassOf(tab, data[side]?.userContextId), !!(tab && isTabAsleep(tab)));
      }
    }
    copy.setAttribute("lume-split-tile", "true");
    // the copy's styles were cleared: keep the tile's colour
    const glow = essential.style.getPropertyValue("--lume-split-glow");
    if (glow) {
      copy.style.setProperty("--lume-split-glow", glow);
    }
  }

  // The selected look takes the colour of the half you're in, over the
  // whole tile
  function paintSplitGlow(essential) {
    const data = splitDataOf(essential);
    const side = essential.getAttribute("lume-split-focus") || essential.lumeLastSide || "a";
    const icon = data?.[side]?.icon;
    setStyle(essential, "--lume-split-glow", icon ? cssUrl(icon) : null);
  }

  // Container Rim (34-container-rim.css): each half takes the container of its
  // own tab, falling back to the id saved with the split essential when closed or
  // after a restart. The tile's own tab never loads, so its own container means nothing.
  function tabContextId(tab) {
    const id = Number(tab?.getAttribute?.("usercontextid"));
    return id > 0 ? id : 0;
  }

  function colorClassForContext(id) {
    if (!(id > 0)) {
      return "";
    }
    try {
      const color = window.ContextualIdentityService?.getPublicIdentityFromId?.(id)?.color;
      return color ? `identity-color-${color}` : "";
    } catch (err) {
      return "";
    }
  }

  function containerClassOf(tab, savedContextId = 0) {
    if (tab) {
      const fromClass = [...tab.classList].find((name) => name.startsWith("identity-color-"));
      return fromClass || colorClassForContext(tabContextId(tab));
    }
    return colorClassForContext(Number(savedContextId) || 0);
  }

  function isTabAsleep(tab) {
    if (!tab || tab.selected) {
      return false;
    }
    const page = tab.getAttribute("data-lume-sleeper-page");
    return page === "unloaded" || ((tab.hasAttribute("pending") || tab.hasAttribute("discarded")) && page !== "loaded");
  }

  function applyHalfContainer(half, color, asleep = false) {
    for (const old of [...half.classList]) {
      if (old.startsWith("identity-color-") && old !== color) {
        half.classList.remove(old);
      }
    }
    if (color) {
      half.classList.add(color);
    }
    setAttr(half, "lume-container", color ? "true" : null);
    setAttr(half, "lume-container-asleep", color && asleep ? "true" : null);
  }

  function paintSplitContainers(essential) {
    const data = splitDataOf(essential);
    if (!data) {
      return;
    }
    const pair = pairOf(data.id);
    let next = null;
    for (const half of essential.querySelectorAll(":scope > .tab-stack > .tab-content > .lume-split-half")) {
      const side = half.getAttribute("side") === "b" ? "b" : "a";
      const tab = pair[side];
      if (tab && data[side]) {
        const contextId = tabContextId(tab);
        if (data[side].userContextId !== contextId) {
          next = next || { ...data };
          next[side] = { ...data[side], userContextId: contextId };
        }
      }
      applyHalfContainer(half, containerClassOf(tab, data[side]?.userContextId), !!(tab && isTabAsleep(tab)));
    }
    if (next) {
      saveSplitData(essential, next);
    }
  }

  // Selected look while its split is showing
  function syncSplitSelection() {
    const selected = gBrowser.selectedTab;
    const showing = essentialFor(selected);
    for (const essential of splitEssentials()) {
      const on = essential === showing;
      if (on) {
        const side = selected.getAttribute(SPLIT_SIDE) === "b" ? "b" : "a";
        essential.setAttribute("lume-split-focus", side);
        essential.lumeLastSide = side;
      } else {
        essential.removeAttribute("lume-split-focus");
      }
      paintSplitGlow(essential);
      paintSplitContainers(essential);
      if (on !== essential.hasAttribute("visuallyselected")) {
        essential._visuallySelected = on;
      }
    }
  }

  // The hover card shows the half you're in (or were last in)
  function splitCardSource(tab) {
    const data = splitDataOf(tab);
    if (!data) {
      return null;
    }
    const side = tab.getAttribute("lume-split-focus") || tab.lumeLastSide || "a";
    return pairOf(data.id)[side] || null;
  }

  function addTabFor(url, userContextId) {
    const options = {
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      inBackground: true,
      skipAnimation: true,
    };
    // Named, so Zen's "force container tabs to their space" can't send a half elsewhere
    const space = window.gZenWorkspaces?.activeWorkspace;
    if (space) {
      options.zenWorkspaceId = space;
    }
    // A saved 0 is "no container", and is passed as one or Zen gives the tab the
    // space's. Splits saved before containers were kept have no id: Zen's choice.
    if (userContextId !== undefined) {
      const id = Number(userContextId);
      try {
        if (id === 0 || window.ContextualIdentityService?.getPublicIdentityFromId?.(id)) {
          options.userContextId = id;
        }
      } catch (err) {
        noteError("split essentials: container", err);
      }
    }
    return gBrowser.addTab(url || "about:blank", options);
  }

  // Shows an essential's split, making it first if it's gone
  function openSplitEssential(essential, side = "a") {
    const data = splitDataOf(essential);
    if (!data) {
      return;
    }
    let { a, b } = pairOf(data.id);
    const space = window.gZenWorkspaces?.activeWorkspace;
    if (a && b && a.group && a.group === b.group) {
      if (space && a.getAttribute("zen-workspace-id") !== space) {
        try {
          window.gZenWorkspaces.moveTabsToWorkspace([a, b], space);
        } catch (err) {
          noteError("split essentials: move split", err);
        }
      }
    } else {
      for (const leftover of [a, b]) {
        if (leftover) {
          untagPairTab(leftover);
          gBrowser.removeTab(leftover, { animate: false });
        }
      }
      a = addTabFor(data.a?.url, data.a?.userContextId);
      b = addTabFor(data.b?.url, data.b?.userContextId);
      tagPairTab(a, data.id, "a");
      tagPairTab(b, data.id, "b");
      window.gZenViewSplitter?.splitTabs([a, b], "vsep", side === "b" ? 1 : 0);
    }
    gBrowser.selectedTab = side === "b" ? b : a;
    syncSplitSelection();
  }

  // Why a tab's split can't become a split essential ("" when it can): a
  // two-site split, not already a split essential's, with the setting on
  function splitEssentialRefusal(tab) {
    if (!splitEssentialsOn()) {
      return "the Split essentials setting is off";
    }
    const group = tab?.group;
    if (!group?.hasAttribute("split-view-group")) {
      return "the tab isn't in a split";
    }
    const tabs = [...(group.tabs || group.querySelectorAll(".tabbrowser-tab"))].filter((t) => !t.closing);
    if (tabs.length !== 2) {
      return `the split has ${tabs.length} tabs, not two`;
    }
    if (tabs.some((t) => t.hasAttribute(SPLIT_OF) || t.hasAttribute("zen-essential"))) {
      return "it's already a split essential's";
    }
    return "";
  }

  const canBecomeSplitEssential = (tab) => !splitEssentialRefusal(tab);

  // Whether a split added to the essentials becomes Zen's own split essential
  // rather than Lume's tile: with the setting off, or a split of three or four
  // (Lume's tile holds two)
  const zenKeepsSplit = (tab) => !splitEssentialsOn() || (tab?.group?.tabs?.length || 0) > 2;

  // Whether a split can go in the essentials, either way
  function canSplitBeEssential(tab) {
    if (!zenKeepsSplit(tab)) {
      return canBecomeSplitEssential(tab);
    }
    const group = tab?.group;
    if (!group?.hasAttribute("split-view-group") || group.hasAttribute("zen-essential")) {
      return false;
    }
    try {
      return !!window.gZenPinnedTabManager?.canEssentialBeAdded?.(tab);
    } catch (err) {
      return false;
    }
  }

  // Adds it, and returns what now sits in the essentials for it: Lume's
  // essential, or Zen's split group
  function addSplitAsEssential(tab) {
    if (!zenKeepsSplit(tab)) {
      return addSplitToEssentials(tab);
    }
    window.gZenPinnedTabManager?.addToEssentials?.(tab);
    return zenSplitTileOf(tab);
  }

  // Turns a two-site split into a split essential: the split itself stays
  // (hidden from the tab list) and becomes the essential's. From its tab's
  // right-click menu, or dragging it onto the essentials.
  function addSplitToEssentials(tab) {
    const refusal = splitEssentialRefusal(tab);
    if (refusal) {
      console.warn(`[Lume] Split essentials: can't add that split: ${refusal}`);
      return;
    }
    const tabs = [...(tab.group.tabs || tab.group.querySelectorAll(".tabbrowser-tab"))].filter((t) => !t.closing);
    const [a, b] = tabs;
    const id = `lume-split-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    const essential = gBrowser.addTab(tabUrl(a) || "about:blank", {
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      inBackground: true,
      skipAnimation: true,
      createLazyBrowser: true,
      title: a.label,
    });
    if (tabIcon(a)) {
      try {
        gBrowser.setIcon(essential, tabIcon(a), null, Services.scriptSecurityManager.getSystemPrincipal());
      } catch (err) {
        noteError("split essentials: icon", err);
      }
    }
    try {
      window.gZenPinnedTabManager?.addToEssentials(essential);
    } catch (err) {
      noteError("split essentials: add", err);
    }
    if (!essential.hasAttribute("zen-essential")) {
      console.warn("[Lume] Split essentials: Zen didn't take the new essential (the essentials may be full)");
      gBrowser.removeTab(essential, { animate: false });
      return;
    }
    saveSplitData(essential, {
      id,
      a: { url: tabUrl(a), title: a.label, icon: tabIcon(a), userContextId: tabContextId(a) },
      b: { url: tabUrl(b), title: b.label, icon: tabIcon(b), userContextId: tabContextId(b) },
    });
    tagPairTab(a, id, "a");
    tagPairTab(b, id, "b");
    drawSplitTile(essential);
    syncSplitSelection();
    return essential;
  }

  // The split essential is gone (closed, or taken out of the essentials):
  // its split is an ordinary one again.
  function releaseSplit(essential) {
    const data = essential.lumeSplit;
    if (!data?.id) {
      return;
    }
    for (const tab of Object.values(pairOf(data.id))) {
      untagPairTab(tab);
    }
    if (essential.isConnected && !essential.closing) {
      saveSplitData(essential, null);
      drawSplitTile(essential);
      essential.removeAttribute("lume-split-focus");
    }
  }

  // place(group), if given, puts the split where it was dropped
  function splitBackToList(essential, place = null) {
    const data = essential.lumeSplit;
    if (!data?.id || essential.closing || !essential.isConnected) {
      return;
    }
    let { a, b } = pairOf(data.id);
    releaseSplit(essential);
    try {
      if (!(a && b && a.group && a.group === b.group)) {
        for (const leftover of [a, b]) {
          if (leftover) {
            gBrowser.removeTab(leftover, { animate: false });
          }
        }
        a = addTabFor(data.a?.url, data.a?.userContextId);
        b = addTabFor(data.b?.url, data.b?.userContextId);
        window.gZenViewSplitter?.splitTabs([a, b], "vsep", -1, { activate: false });
      }
      const space = essential.getAttribute("zen-workspace-id") || window.gZenWorkspaces?.activeWorkspace;
      if (space && a.getAttribute("zen-workspace-id") !== space) {
        window.gZenWorkspaces?.moveTabsToWorkspace([a, b], space);
      }
      // dropped among the pinned tabs: the split's pinned too
      if (essential.pinned) {
        for (const tab of [a, b]) {
          if (!tab.pinned) {
            gBrowser.pinTab(tab);
          }
        }
      }
      if (a.group) {
        if (place) {
          place(a.group, [a, b]);
        } else {
          gBrowser.moveTabBefore(a.group, essential);
        }
      }
    } catch (err) {
      noteError("split essentials: back to the list", err);
    }
    const wasSelected = essential.selected;
    if (wasSelected && a && !a.closing) {
      gBrowser.selectedTab = a;
    }
    // Not removed mid-drop: Firefox's own drop still moves the dragged tab
    // afterwards, which would put a removed one back as a dead, unclosable
    // row. Hidden now, gone once the drop's done.
    essential.setAttribute("lume-split-gone", "true");
    goneEssentials.add(essential);
    setTimeout(() => {
      if (essential.isConnected && !essential.closing) {
        gBrowser.removeTab(essential, { animate: false });
      }
      setTimeout(clearDeadRows, 0);
    }, 0);
  }

  // A removed essential put back as a row (see above) can't be closed: it goes
  const goneEssentials = new Set();
  function clearDeadRows() {
    for (const row of goneEssentials) {
      // removed without animation, so one still showing after that is dead
      if (row.closing || !row.isConnected || !everyTab().includes(row)) {
        goneEssentials.delete(row);
        if (row.isConnected) {
          row.remove();
        }
      }
    }
  }

  function watchSplitEssentials() {
    const container = gBrowser.tabContainer;

    // Clicking the tile shows its split, at the half that was clicked. The
    // press itself only keeps Zen from selecting the essential (so it can
    // still be dragged); the split opens on the click.
    const tileUnder = (event) => {
      if (event.button !== 0 || !splitEssentialsOn()) {
        return null;
      }
      const essential = event.target.closest?.(".tabbrowser-tab[zen-essential][lume-split-tile]");
      if (!essential || event.target.closest(".tab-close-button, .tab-reset-button, .tab-icon-overlay, .tab-audio-button")) {
        return null;
      }
      return essential;
    };
    container.addEventListener("mousedown", (event) => {
      if (tileUnder(event)) {
        event.stopPropagation();
      }
    }, true);
    container.addEventListener("click", (event) => {
      const essential = tileUnder(event);
      if (!essential) {
        return;
      }
      event.stopPropagation();
      const box = essential.getBoundingClientRect();
      openSplitEssential(essential, event.clientX > box.left + box.width / 2 ? "b" : "a");
    }, true);

    // Reached some other way (a shortcut, a restored selection): the split
    // shows instead of the essential by itself.
    container.addEventListener("TabSelect", (event) => {
      const tab = event.target;
      setTimeout(sweepReleased, 0);
      if (splitEssentialsOn() && splitDataOf(tab)) {
        setTimeout(() => {
          if (gBrowser.selectedTab === tab) {
            openSplitEssential(tab, "a");
          }
        }, 0);
        return;
      }
      syncSplitSelection();
    });

    container.addEventListener("TabClose", (event) => {
      const tab = event.target;
      if (tab.lumeSplit?.id) {
        releaseSplit(tab);
        return;
      }
      // One half closed: the whole split goes, until the tile's clicked again
      const id = tab.getAttribute(SPLIT_OF);
      if (id) {
        const { a, b } = pairOf(id);
        for (const other of [a, b]) {
          if (other && other !== tab) {
            untagPairTab(other);
            gBrowser.removeTab(other, { animate: false });
          }
        }
        setTimeout(syncSplitSelection, 0);
      }
    });

    // Taken out of the essentials (dragged back to the list, or Remove from
    // Essentials): its split takes its place there, and the essential goes.
    // A drag places the essential first, so this waits a moment for that;
    // and after any drag, or on switching tabs, anything missed is tidied.
    const sweepReleased = () => {
      clearDeadRows();
      for (const tab of everyTab()) {
        if (tab.lumeSplit?.id && !tab.closing && !tab.hasAttribute("zen-essential")) {
          splitBackToList(tab);
        }
      }
    };
    new MutationObserver((records) => {
      const changed = new Set();
      for (const { target } of records) {
        if (target.lumeSplit?.id && !target.hasAttribute("zen-essential")) {
          setTimeout(() => splitBackToList(target), 120);
        }
        if (target.hasAttribute?.(SPLIT_OF)) {
          const essential = essentialFor(target);
          if (essential) {
            changed.add(essential);
          }
        }
      }
      for (const essential of changed) {
        paintSplitContainers(essential);
      }
    }).observe(container, {
      subtree: true,
      attributes: true,
      attributeFilter: ["zen-essential", "pinned", "pending", "discarded", "data-lume-sleeper-page", "usercontextid"],
    });
    window.addEventListener("dragend", () => setTimeout(sweepReleased, 400), true);
    window.addEventListener("drop", () => setTimeout(sweepReleased, 400), true);

    // Each half's icon follows its site
    container.addEventListener("TabAttrModified", (event) => {
      const tab = event.target;
      const side = tab.getAttribute(SPLIT_SIDE);
      if (!side || !event.detail?.changed?.includes("image")) {
        return;
      }
      const essential = essentialFor(tab);
      const data = essential && splitDataOf(essential);
      if (data && tabIcon(tab) && data[side]?.icon !== tabIcon(tab)) {
        saveSplitData(essential, { ...data, [side]: { ...data[side], icon: tabIcon(tab) } });
        drawSplitTile(essential);
      }
    });

    // Right-click a tab in a two-site split: Add Split to Essentials
    const menu = document.getElementById("tabContextMenu");
    if (menu) {
      const item = document.createXULElement("menuitem");
      item.id = "lume-context-split-essential";
      item.setAttribute("label", "Add Split to Essentials");
      item.addEventListener("command", () => addSplitToEssentials(window.TabContextMenu?.contextTab));
      placeInTabMenu(menu, () => document.getElementById("context_zen-add-essential"), item);
      menu.addEventListener("popupshowing", (event) => {
        if (event.target !== menu) {
          return;
        }
        const tab = window.TabContextMenu?.contextTab;
        item.hidden = zenKeepsSplit(tab) || !canBecomeSplitEssential(tab);
        // With Lume's tile on, only Lume's is offered for a two-site split;
        // otherwise Zen's own Add to Essentials is left as Zen set it
        if (!zenKeepsSplit(tab) && tab?.group?.hasAttribute?.("split-view-group")) {
          const zens = document.getElementById("context_zen-add-essential");
          if (zens) {
            zens.hidden = true;
          }
        }
      });
    }

    // After a restart: tags back on from the session; orphans let go
    const restore = () => {
      const on = splitEssentialsOn();
      const ids = new Set();
      for (const tab of everyTab()) {
        const data = splitDataOf(tab);
        if (data && on) {
          ids.add(data.id);
        } else if (data) {
          releaseSplit(tab);
        }
        drawSplitTile(tab);
      }
      // Lume 3.1.0 could open a second split of the same essential in another space,
      // hidden there with no way to it: one stays the essential's (the space you're in
      // comes first), and any other is an ordinary split in its space's tab list
      const pairs = new Map();
      for (const tab of everyTab()) {
        const id = tab.getAttribute(SPLIT_OF) || sessionValue(tab, SPLIT_OF);
        if (!id) {
          continue;
        }
        if (!ids.has(id)) {
          untagPairTab(tab);
          continue;
        }
        const side = sessionValue(tab, SPLIT_SIDE) || tab.getAttribute(SPLIT_SIDE) || "a";
        // (told apart by their split, or two in one space passed for one: a half duplicated
        // from its page takes the tag along, and was hidden from the tab list with it)
        const split = tab.group?.id || tab.getAttribute("zen-workspace-id") || "";
        const splits = pairs.get(id) || pairs.set(id, new Map()).get(id);
        const halves = splits.get(split) || splits.set(split, []).get(split);
        halves.push({ tab, side });
      }
      for (const [id, splits] of pairs) {
        const found = [...splits.values()];
        const kept = found.find((halves) => new Set(halves.map(({ side }) => side)).size === 2) || found[0];
        for (const halves of found) {
          for (const { tab, side } of halves) {
            if (halves === kept) {
              tab.setAttribute(SPLIT_OF, id);
              tab.setAttribute(SPLIT_SIDE, side);
            } else {
              untagPairTab(tab);
            }
          }
        }
      }
      syncSplitSelection();
    };
    window.SessionStore?.promiseAllWindowsRestored?.then(restore, restore);
    container.addEventListener("TabAddedToEssentials", (event) => drawSplitTile(event.target));
    watchPrefs(SPLIT_PREF, restore);
  }

