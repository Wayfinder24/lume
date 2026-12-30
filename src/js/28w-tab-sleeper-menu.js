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
      items.protect.disabled = !tab || tabSleeper.isPlaceholderOrGlance(tab);
      // Presence, not value: menuitem[checked] > .menu-icon draws the tick for checked="false" too.
      items.protect.toggleAttribute("checked", tabSleeper.isProtectedTab(tab, { mutate: false, windows: others }));
      items.pause.toggleAttribute("checked", tabSleeper.isPaused());

      const hostname = tab ? tabSleeper.hostnameOf(tab, others) : null;
      const match = hostname ? tabSleeper.whitelistMatch(hostname) : null;
      const own = match?.source === "own" && !match.rule.isWildcard;
      items.whitelist.disabled = !hostname || (!!match && !own);
      items.whitelist.setAttribute(
        "label",
        !hostname
          ? "Whitelist Domain (unavailable)"
          : own
            ? `Remove ${hostname} from Whitelist`
            : match
              ? `${match.source === "zen" ? "Excluded by Zen" : "Whitelisted by"} ${match.rule.raw}`
              : `Whitelist ${hostname}`
      );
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
          const tab = contextTab();
          if (tab) {
            tabSleeper.setTabProtected(tab, !tabSleeper.isProtectedTab(tab));
          }
        },
        "checkbox"
      );
      const whitelist = item(popup, "whitelist", "Whitelist Domain", () => {
        const tab = contextTab();
        const hostname = tab && tabSleeper.hostnameOf(tab);
        if (hostname) {
          tabSleeper.toggleWhitelist(hostname);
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
