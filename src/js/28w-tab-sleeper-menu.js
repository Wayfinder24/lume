  // ---------- Tab sleeper's place in the tabs' right-click menu, and its switch
  // (Lume Settings > Tab sleeper). The sleeping itself is 28v.
  //
  // Ported from Zen Tab Sleeper 1.1.3, Copyright (c) 2026 Wayfinder24.
  // This Source Code Form is subject to the terms of the Mozilla Public
  // License, v. 2.0. If a copy of the MPL was not distributed with this
  // file, You can obtain one at https://mozilla.org/MPL/2.0/.
  function createTabSleeperMenu() {
    const contextMenu = document.getElementById("tabContextMenu");
    let separator = null;
    let menu = null;
    let items = null;

    const contextTab = () => window.TabContextMenu?.contextTab ?? null;
    // every selected tab, when the one clicked is among them
    const contextTabs = () => window.TabContextMenu?.contextTabs ?? [contextTab()].filter(Boolean);
    const protectable = () => contextTabs().filter((tab) => !tabSleeper.isPlaceholderOrGlance(tab));

    // What the whitelist item does for those tabs' sites: adds the ones not covered yet or,
    // with none left to add, takes out the ones listed by name.
    const whitelistChange = (windows) => {
      const sites = [...new Set(contextTabs().map((tab) => tabSleeper.hostnameOf(tab, windows)).filter(Boolean))];
      const add = sites.filter((site) => !tabSleeper.whitelistMatch(site));
      const remove = sites.filter((site) => {
        const match = tabSleeper.whitelistMatch(site);
        return match?.source === "own" && !match.rule.isWildcard;
      });
      return { sites, add, remove };
    };
    const whitelistLabel = ({ sites, add, remove }) => {
      const named = (list) => (list.length === 1 ? list[0] : `${list.length} Domains`);
      if (!sites.length) {
        return "Whitelist Domain (unavailable)";
      }
      if (add.length) {
        return `Whitelist ${named(add)}`;
      }
      if (remove.length) {
        return `Remove ${named(remove)} from Whitelist`;
      }
      const match = tabSleeper.whitelistMatch(sites[0]);
      return `${match.source === "zen" ? "Excluded by Zen" : "Whitelisted by"} ${match.rule.raw}`;
    };

    const updateLabel = () => {
      menu?.setAttribute("label", tabSleeper.isPaused() ? "Tab Sleeper (Paused)" : "Tab Sleeper");
    };

    const onContextMenuShowing = (event) => {
      if (event.target === contextMenu) {
        updateLabel();
      }
    };

    const onSubmenuShowing = (event) => {
      if (event.target !== event.currentTarget) {
        return;
      }
      const tab = contextTab();
      const others = tabSleeper.otherWindows();
      items.status.setAttribute("label", tabSleeper.statusOf(tab, others));
      const tabs = protectable();
      items.protect.disabled = !tabs.length;
      items.protect.setAttribute("label", `Protect ${tabs.length > 1 ? `${tabs.length} Tabs` : "Tab"} from Auto-Unload`);
      // Presence, not value: menuitem[checked] > .menu-icon draws the tick for checked="false" too.
      items.protect.toggleAttribute(
        "checked",
        !!tabs.length && tabs.every((one) => tabSleeper.isProtectedTab(one, { mutate: false, windows: others }))
      );
      items.pause.toggleAttribute("checked", tabSleeper.isPaused());

      const change = whitelistChange(others);
      items.whitelist.disabled = !change.add.length && !change.remove.length;
      items.whitelist.setAttribute("label", whitelistLabel(change));
    };

    const item = (popup, id, label, command, type) => {
      const el = document.createXULElement("menuitem");
      el.id = `lume-sleeper-${id}`;
      el.setAttribute("label", label);
      if (type) {
        el.setAttribute("type", type);
      }
      if (command) {
        el.addEventListener("command", command);
      }
      popup.append(el);
      return el;
    };

    function add() {
      if (menu || !contextMenu) {
        return;
      }
      separator = document.createXULElement("menuseparator");
      separator.id = "lume-sleeper-separator";
      menu = document.createXULElement("menu");
      menu.id = "lume-sleeper-menu";
      const popup = document.createXULElement("menupopup");
      popup.id = "lume-sleeper-popup";

      const status = item(popup, "status", "Status: Checking...", null);
      status.disabled = true;
      popup.append(document.createXULElement("menuseparator"));
      const protect = item(
        popup,
        "protect",
        "Protect Tab from Auto-Unload",
        () => {
          const tabs = protectable();
          const protect = !tabs.every((tab) => tabSleeper.isProtectedTab(tab));
          for (const tab of tabs) {
            tabSleeper.setTabProtected(tab, protect);
          }
        },
        "checkbox"
      );
      const whitelist = item(popup, "whitelist", "Whitelist Domain", () => {
        const { add: adding, remove: removing } = whitelistChange();
        for (const site of adding.length ? adding : removing) {
          tabSleeper.toggleWhitelist(site);
        }
      });
      popup.append(document.createXULElement("menuseparator"));
      const pause = item(
        popup,
        "pause",
        "Pause Auto-Unloading",
        () => {
          tabSleeper.setPaused(!tabSleeper.isPaused());
          tabSleeper.debug(tabSleeper.isPaused() ? "Auto-unloading paused" : "Auto-unloading resumed");
        },
        "checkbox"
      );
      item(popup, "sweep", "Sweep Idle Tabs Now", () => tabSleeper.sweep({ manual: true }));
      item(popup, "unload-space", "Unload Other Tabs in Space", () =>
        tabSleeper.sweep({ manual: true, ignoreTimeout: true, activeWorkspaceOnly: true })
      );
      items = { status, protect, whitelist, pause };

      popup.addEventListener("popupshowing", onSubmenuShowing);
      contextMenu.addEventListener("popupshowing", onContextMenuShowing);
      menu.append(popup);
      contextMenu.append(separator, menu);
      // (Pause covers every window: the one that sets it relabels the others' menus)
      window.lumeSleeperUpdateMenuLabel = updateLabel;
      updateLabel();
    }

    function remove() {
      contextMenu?.removeEventListener("popupshowing", onContextMenuShowing);
      separator?.remove();
      menu?.remove();
      separator = menu = items = null;
      delete window.lumeSleeperUpdateMenuLabel;
    }

    return { add, remove };
  }

  function watchTabSleeper() {
    const menu = createTabSleeperMenu();
    // on or off as the setting changes, no restart needed
    const apply = () => {
      if (Services.prefs.getBoolPref(TAB_SLEEPER_PREF, true)) {
        tabSleeper.start();
        menu.add();
      } else {
        menu.remove();
        tabSleeper.stop();
      }
    };
    window.addEventListener("unload", () => tabSleeper.stop({ windowClosing: true }), { once: true });
    watchPrefs(TAB_SLEEPER_PREF, apply);
    apply();
  }
