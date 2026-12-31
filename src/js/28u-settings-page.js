  // ---------- Lume Settings: Lume's settings in a panel of their own, over a dimmed window as
  // the welcome tour is (29-settings-page.css), from the ⋯ menu. Built from
  // preferences.json, the list Sine shows too, and drawn in the window itself: as a page in
  // a frame, nothing passed between it and Lume got through inside Zen (every switch showed
  // off, and it couldn't be closed). Only settings in that list are written, each with a
  // value of the kind it takes.
  let settingsList = null;
  const loadSettingsList = async () =>
    (settingsList ??= await (await fetch("chrome://sine/content/lume/preferences.json")).json());

  // every setting the panel shows or decides a row by (its conditions), by name
  function settingValues(list) {
    const kinds = new Map();
    for (const entry of list) {
      if (entry.property && entry.type !== "separator") {
        kinds.set(entry.property, entry.type === "checkbox" ? "boolean" : "string");
      }
      const walk = (conditions) => {
        for (const cond of [conditions || []].flat()) {
          const test = cond.if || cond.not;
          if (test?.property && !kinds.has(test.property)) {
            kinds.set(test.property, typeof test.value);
          }
          walk(cond.conditions);
        }
      };
      walk(entry.conditions);
    }
    const values = {};
    for (const [property, kind] of kinds) {
      const entry = list.find((one) => one.property === property);
      try {
        values[property] =
          kind === "boolean"
            ? Services.prefs.getBoolPref(property, entry?.defaultValue ?? false)
            : kind === "number"
              ? Services.prefs.getIntPref(property, 0)
              : Services.prefs.getStringPref(property, entry?.defaultValue ?? "");
      } catch (err) {
        values[property] = entry?.defaultValue ?? null;
      }
    }
    return values;
  }

  function writeSetting(list, property, value) {
    const entry = list.find((one) => one.property === property && one.type !== "separator");
    if (!entry) {
      return;
    }
    if (entry.type === "checkbox" && typeof value === "boolean") {
      Services.prefs.setBoolPref(property, value);
    } else if (
      entry.type === "dropdown" &&
      typeof value === "string" &&
      (entry.options?.some((option) => option.value === value) ||
        // (an AI service's model: its list is fetched live, beyond the few in preferences.json)
        (window.lumeTidyModels?.handles(property) && /^[\w.:/@+-]{1,200}$/.test(value)))
    ) {
      Services.prefs.setStringPref(property, value);
    } else if (entry.type === "string" && typeof value === "string" && value.length <= (entry.input === "list" ? 65536 : 4096)) {
      Services.prefs.setStringPref(property, value);
    }
  }

  // Sine writes every text setting as it stands into the CSS of each new window (a variable
  // nothing uses), where a } or ; ended the variable and the rest was read as CSS. So a
  // text setting never holds what could: in a list, such an entry is cut down to its site, or
  // dropped if it's none; elsewhere the character is written as %7D, as addresses are.
  const CSS_BREAKING = /[;{}"'\\()]|\/\*/;
  function cssSafe(entry, value) {
    if (entry.input === "list") {
      const items = value.split(/[,\n]+/).map((item) => item.trim());
      if (!items.some((item) => CSS_BREAKING.test(item))) {
        return value;
      }
      return items
        .map((item) => (CSS_BREAKING.test(item) ? tabSleeper.siteOf(item) : item))
        .filter((item) => item && !CSS_BREAKING.test(item))
        .join(", ");
    }
    return value.trim().replace(new RegExp(CSS_BREAKING, "g"), (found) =>
      [...found].map((char) => (char === "/" ? char : `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`)).join("")
    );
  }

  // (wherever it's set from: here, Sine's list, the tab menu, about:config)
  async function keepSettingsOutOfCss() {
    const texts = (await loadSettingsList()).filter((entry) => entry.type === "string" && !apiKeys().handles(entry.property));
    const tidy = () => {
      for (const entry of texts) {
        const value = Services.prefs.getStringPref(entry.property, "");
        const safe = cssSafe(entry, value);
        if (safe !== value) {
          Services.prefs.setStringPref(entry.property, safe);
        }
      }
    };
    tidy();
    watchPrefs(texts.map((entry) => entry.property), tidy);
  }

  // Short names for the panel, each with its detail in grey under it (Sine's list keeps the
  // full labels). A setting not named here splits its own label: what's in brackets goes
  // grey.
  const SETTING_NAMES = {
    "lume.toolbar.site-color": ["Site-coloured toolbar", "Off: the theme's colour."],
    "lume.loading-bar.accent-color": ["Accent-coloured loading bar", "Uses Zen's accent colour. Off: Lume blue."],
    "lume.tabs.no-glow": ["Hide selected-tab glow", ""],
    "lume.tabs.favicon-glow": ["Site-tinted glow", "The selected tab's glow and sound bars take the site's colours."],
    "lume.tabs.no-pin-slash": ["Hide pinned-tab slash", "In a pinned tab that's moved off its page. Its icon still takes it back."],
    "lume.glass": ["Glass edges", "Essentials, cards and Library buttons edged like macOS Tahoe's glass, lighting up where pressed. Off: Lume's fine shine."],
    "lume.glass.blur-over-video": ["Blur over video", "See-through surfaces keep blurring a video behind them. The video comes out duller, and HDR video loses its HDR."],
    "lume.page.rounding": ["Lume page corners", "Off: Zen's."],
    "lume.page.edge-to-edge": ["Edge-to-edge page", "No gap or rounded corners around the page."],
    "lume.ultra": ["Ultra effects", "A loading orb, the open essential's colour drifting, the music player glowing in its artwork's colours, a springy Library and a metal welcome logo."],
    "lume.features.tab-hover-cards": ["Hover cards", "For tabs and folders."],
    "lume.cards.blur": ["See-through hover cards", "What's behind is blurred. Solid while a video shows, which keeps its colours."],
    "lume.cards.page-picture": ["Page pictures", "A picture of the tab's page at the top of its hover card."],
    "lume.folders.tint-card": ["Folder-coloured cards", "A coloured folder's hover card takes its colour."],
    "lume.tabs.sound-bars": ["Sound bars", "On playing tabs. Off: Zen's speaker."],
    "lume.sound-bars.color": ["Sound bars' colour", "As the glow, the music's artwork, or plain."],
    "lume.sound-bars.always-move": ["Always animate sound bars", "Even when your system asks for less motion."],
    "lume.features.tab-sleeper": ["Tab sleeper", "Unloads tabs you haven't used for a while, in every space. Right-click a tab for its status and more."],
    "lume.sleeper.active-timeout": ["Timeout in this space", "Minutes a tab sits idle before it sleeps, in the space you're in. 0: never."],
    "lume.sleeper.background-enabled": ["Sleep tabs in other spaces", "The spaces you're not in."],
    "lume.sleeper.background-timeout": ["Timeout in other spaces", "Minutes. 0: never."],
    "lume.sleeper.sweep-interval": ["Check for idle tabs every", "Seconds."],
    "lume.sleeper.minimum-loaded": ["Keep at least", "Loaded regular tabs, across all spaces."],
    "lume.sleeper.max-loaded": ["Keep at most", "Loaded regular tabs. Over this, the longest idle sleep early. 0: no limit."],
    "lume.sleeper.protect-essentials": ["Keep essentials loaded", ""],
    "lume.sleeper.protect-pinned": ["Keep pinned tabs loaded", "Tabs in folders are pinned too."],
    "lume.sleeper.protect-multiselected": ["Keep split views loaded", "And tabs you've selected together."],
    "lume.sleeper.protect-media": ["Keep media and calls loaded", "Sound, picture-in-picture, screen or camera sharing and WebRTC."],
    "lume.sleeper.protect-devtools": ["Keep tabs with DevTools open", ""],
    "lume.sleeper.protect-synced": ["Keep synced tabs loaded", "With several windows open. Only for Zen builds with bug #17633."],
    "lume.sleeper.ignore-private": ["Leave private windows alone", ""],
    "lume.sleeper.persist-protection": ["Remember protected tabs", "Across restarts."],
    "lume.sleeper.whitelist": ["Never sleep these sites", "Domains, separated by commas or new lines. *.notion.so covers its subdomains."],
    "lume.sleeper.dim-unloaded": ["Dim unloaded tabs", "Grey and faint until you open them."],
    "lume.sleeper.force-discard": ["Unload tabs with open dialogs", "May lose unsaved work. Leave-page warnings are still respected."],
    "lume.sleeper.debug": ["Sleeper log", "Writes each check's decisions to the Browser Console."],
    "lume.features.tab-numbers": ["Tab numbers", "Hold Cmd/Ctrl (or Option/Alt) to number your tabs, then type one to go to it."],
    "lume.tab-numbers.key": ["Key to hold", "Option/Alt leaves Cmd/Ctrl and a number to Zen."],
    "lume.tab-numbers.always": ["Always show tab numbers", ""],
    "lume.tab-numbers.color": ["Typed number colour", ""],
    "lume.features.undo-close": ["Cmd/Ctrl+Z reopens tabs", "Brings back the last closed tab."],
    "lume.glance.thumbnail": ["Glance thumbnails", "A glance shows on its tab as a small picture of the page."],
    "lume.glance.links": ["Links open in Glance", "Cmd/Ctrl+click or middle-click opens a tab instead. Other sites: links within a site open as usual."],
    "lume.glance.genie": ["Genie opening", "Glance pages grow out of the link, as a genie."],
    "lume.essentials.lume-width": ["Narrower essentials", "Off: Zen's widths."],
    "lume.essentials.two-per-row": ["Two essentials per row", "For a narrower sidebar."],
    "lume.essentials.fill-row": ["Stretch the last essential", "It fills the rest of its row."],
    "lume.essentials.split": ["Lume's split essentials", "A split added to the essentials gets Lume's tile. Off: Zen's own split essential."],
    "lume.containers.highlight": ["Container Rim", "Tabs and essentials in a container are marked in its colour. Sleeping ones keep it, fainter."],
    "lume.containers.style": ["Container Rim style", ""],
    "lume.containers.skip-space-default": ["Leave out a space's own container", "No colour on tabs in the container their space opens new tabs in. Essentials keep theirs."],
    "lume.sidebar.text-size": ["Sidebar text size", ""],
    "lume.sidebar.space-label": ["Space name and icon", "Where the open space's name and icon show. Hidden, or the icon only, the spaces at the foot of the sidebar keep their icons."],
    "lume.spaces.collapse-icons": ["Space switcher as dots", "The spaces at the foot of the sidebar show as dots, with the open space's icon. Each icon shows as you point at it."],
    "lume.folders.lume-look": ["Lume folders", "Off: Zen's own."],
    "lume.folders.bounce": ["Springy folders", "Folders open and close with a spring."],
    "lume.folders.tint-when-open": ["Folder colour on hover only", "Coloured folders show their colour when hovered or open."],
    "lume.features.icon-picker": ["Icon picker", "For folders and spaces, with 5,166 icons."],
    "lume.features.folder-icon-suggest": ["Smart folder names", "Names new folders and picks their icons with a local model. A one-time ~25 MB download."],
    "lume.sidebar-panels.style": ["Lume-style panels", "Bookmarks, History and Synced Tabs."],
    "lume.sidebar-panels.beside": ["Panels beside the page", "Full height, as a second sidebar."],
    "lume.library.zen-look": ["Zen's Library look", "Off: Lume's."],
    "lume.compact.sidebar-blur": ["See-through compact sidebar", "The page is blurred behind it. Solid while a video shows, which keeps its colours."],
    "lume.compact.hide-toolbar": ["Hide toolbar with sidebar out", "In compact mode, while the sidebar is showing."],
    "lume.compact.toolbar-over-page": ["Toolbar over the page", "The hidden toolbar fades in over the page. Off: it opens in the gap above, as Zen's does."],
    "lume.urlbar.lume-look": ["Lume address bar", "Off: Zen's own."],
    "lume.urlbar.dia-style": ["Lume address pop-up", "Off: Zen's."],
    "lume.urlbar.pop-up-blur": ["See-through pop-up", "The page is blurred behind it. Solid while a video shows, which keeps its colours."],
    "lume.urlbar.site-color": ["Site-coloured pop-up", "Takes the toolbar's colour as it opens."],
    "lume.urlbar.title-only": ["Title only", "Shows the page's title in the domain's colour until clicked."],
    "lume.urlbar.full-url": ["Full address", "Rather than the domain and title."],
    "lume.urlbar.center-text": ["Centred address", ""],
    "lume.urlbar.center-bar": ["Centred address bar", "As much room before it as after: the buttons either side balanced."],
    "lume.urlbar.center-text.pop-up-left": ["Pop-up text from the left", "When the address bar is opened."],
    "lume.urlbar.position": ["Address bar position", ""],
    "lume.features.find-bar": ["Lume find bar", "For finding in the page."],
    "lume.newtab.real-tab": ["Real new tabs", "Cmd/Ctrl+T and + New Tab open a tab. Off: Zen's floating address bar."],
    "lume.newtab.search-engine": ["Search page in new tabs", "Your search engine's page, unless an extension has its own. Off: Zen's new tab page."],
    "lume.newtab.focus-address-bar": ["New tabs start in the address bar", "Ready to type."],
    "lume.swipe.dia-arrow": ["Swipe arrow", "Dia's round arrow when swiping back or forward. Hold it to list the pages."],
    "lume.split.pane-bars": ["Address bar on each pane", "In split view. Off: one address bar, for the pane you're in."],
    "lume.split.drop-cards": ["Split drop cards", "When dragging a tab onto the page to split it. Off: Zen's."],
    "lume.pdf.dia-style": ["Lume PDF viewer", "Reopen a PDF to see it."],
    "lume.status-bar": ["Link previews", "Shows where a link goes, at the foot of the page, as you hover it."],
    "lume.window-buttons.hide": ["Hide window buttons", "For keyboard users."],
    "lume.window-buttons.dim": ["Dimmed window buttons", "They just dim on hover. Off: Windows' own."],
    "lume.toolbar.menu-button": ["⋯ menu", "At the end of the toolbar."],
    "lume.features.media-player": ["Music player card", ""],
    "lume.media.keep-with-pip": ["Keep player with picture-in-picture", "The music player stays when its video pops out."],
    "lume.media.youtube-channel-art": ["YouTube channel art", "The player shows the channel's picture, not the video's."],
    "lume.media.hide-emoji": ["No emoji in the player", "Titles and artist names leave out their emoji."],
    "lume.pip.dia-style": ["Lume picture-in-picture controls", "Off: Firefox's."],
    "lume.pip.tuck": ["Tuck picture-in-picture", "Push it against a screen edge, or right-click it."],
    "lume.pip.tuck-spot": ["Tuck into", ""],
    "lume.pip.tuck-peek": ["Full peek", "Pointing at tucked picture-in-picture shows all of it until the pointer leaves. Off: it nudges out."],
    "lume.pip.auto-on-tab-switch": ["Auto picture-in-picture", "A playing video pops out as you leave its tab. Firefox's own."],
    "lume.multiview": ["Multiview", "\"Add to Multiview\" on videos and tabs: one tab that grids up videos and streams."],
    "lume.multiview.icon-color": ["Multiview icon colour", ""],
    "lume.features.tidy-downloads": ["Rename downloads with AI", "Finished downloads get clear names, with an undo. The AI service is sent the file's name, the title and address of the page it came from and, for a picture, a small copy. Restart after turning on."],
    "extensions.downloads.ai_provider": ["AI service", ""],
    "extensions.downloads.mistral_api_key": ["Mistral API key", ""],
    "extensions.downloads.mistral_model": ["Mistral model", ""],
    "extensions.downloads.openai_api_key": ["OpenAI API key", ""],
    "extensions.downloads.openai_model": ["OpenAI model", ""],
    "extensions.downloads.anthropic_api_key": ["Anthropic API key", ""],
    "extensions.downloads.anthropic_model": ["Anthropic model", ""],
    "extensions.downloads.google_api_key": ["Google AI API key", ""],
    "extensions.downloads.google_model": ["Gemini model", ""],
    "extensions.downloads.ollama_base_url": ["Ollama address", ""],
    "extensions.downloads.ollama_model": ["Ollama model", ""],
    "extensions.downloads.openrouter_api_key": ["OpenRouter API key", ""],
    "extensions.downloads.openrouter_model": ["OpenRouter model", ""],
    "extensions.downloads.openai_compat_api_key": ["Endpoint API key", ""],
    "extensions.downloads.openai_compat_base_url": ["Endpoint address", ""],
    "extensions.downloads.openai_compat_model": ["Endpoint model", ""],
    "extensions.downloads.enable_debug": ["Renaming log", ""],
    "lume.welcome.show": ["Tour after updates", "Shows the welcome tour when an update brings something new."],
    "lume.welcome.again": ["Show the welcome tour", "Turns itself back off."],
    "lume.welcome.whats-new-again": ["Show what's new", "For this version. Turns itself back off."],
  };
  // Words people search by, and what the settings say instead
  const SEARCH_WORDS = new Map([
    ["asleep", "sleep"],
    ["sleeping", "sleep"],
    ["pip", "picture-in-picture"],
  ]);
  function settingName(entry) {
    const [name, detail] = SETTING_NAMES[entry.property] || [];
    if (name) {
      return [name, detail || entry.description || ""];
    }
    const bracket = entry.label.match(/^(.*?)\s*\((.*)\)\s*$/);
    const rest = bracket ? bracket[2].charAt(0).toUpperCase() + bracket[2].slice(1) : "";
    return [bracket ? bracket[1] : entry.label, [rest, entry.description].filter(Boolean).join(". ")];
  }

  // A setting added lately carries "since" in preferences.json, the release that brought it:
  // those from the newest three feature releases show "New" till they've been on screen here
  // once. ponytail: "newest" is the newest stamp, not the running version; stamps on old
  // settings can be dropped at release time.
  const NEW_SEEN_PREF = "lume.settings.seen-new";
  function newSettings(list) {
    const parse = (version) => {
      const [major = 0, minor = 0] = String(version).split(".").map(Number);
      return [major, minor];
    };
    const stamped = list.filter((entry) => entry.since && entry.type !== "separator");
    let newestMajor = 0;
    let newestMinor = 0;
    for (const entry of stamped) {
      const [major, minor] = parse(entry.since);
      if (major > newestMajor || (major === newestMajor && minor > newestMinor)) {
        newestMajor = major;
        newestMinor = minor;
      }
    }
    const seen = Services.prefs.getStringPref(NEW_SEEN_PREF, "").split(",");
    const fresh = new Set();
    for (const entry of stamped) {
      const [major, minor] = parse(entry.since);
      if (major === newestMajor && newestMinor - minor < 3 && !seen.includes(entry.property)) {
        fresh.add(entry.property);
      }
    }
    return { fresh, seen, stamped };
  }

  // (its fade switched off first: hidden or taken out with that still on, Firefox kept the
  // whole panel in memory)
  function removeSettingsPanel(overlay) {
    overlay.style.setProperty("transition", "none", "important");
    overlay.getBoundingClientRect();
    try {
      overlay.hidePopover?.();
    } catch (err) {}
    overlay.remove();
  }

  let settingsOpening = false;
  async function showLumeSettings() {
    // (asked for twice before the list was read, two panels opened, one over the other)
    if (settingsOpening) {
      return;
    }
    const open = document.getElementById("lume-settings");
    if (open && !open.hasAttribute("closing")) {
      return;
    }
    // (one still fading out goes at once: opened again then, nothing opened)
    if (open) {
      removeSettingsPanel(open);
    }
    let list;
    settingsOpening = true;
    try {
      list = await loadSettingsList();
    } finally {
      settingsOpening = false;
    }
    const platform = { macosx: "macos", win: "windows" }[AppConstants.platform] || "linux";
    let values = settingValues(list);
    const news = newSettings(list);

    const make = (tag, className, parent, text) => {
      const el = document.createElementNS(XHTML_NS, tag);
      if (className) {
        el.className = className;
      }
      if (text != null) {
        el.textContent = text;
      }
      parent?.append(el);
      return el;
    };
    const setOptions = (select, options) => {
      select.replaceChildren();
      for (const option of options) {
        make("option", null, select, option.label).value = option.value;
      }
    };
    const icon = (parent, d) => {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      svg.append(path);
      parent.append(svg);
    };

    // ---------- the frame of it: card, head (title, search, close), sections beside the list
    const overlay = make("div");
    overlay.id = "lume-settings";
    overlay.setAttribute("popover", "manual");
    const scrim = make("div", "lume-set-scrim", overlay);
    const card = make("div", "lume-set-card", scrim);
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "Lume settings");
    const head = make("div", "lume-set-head", card);
    make("div", "lume-set-title", head, "Lume");
    const searchBox = make("label", "lume-set-search", head);
    icon(searchBox, "M10 4a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM20 20l-5.5-5.5");
    const search = make("input", null, searchBox);
    search.type = "search";
    search.placeholder = "Search settings";
    search.setAttribute("autocomplete", "off");
    search.spellcheck = false;
    const closeButton = make("button", "lume-set-close", head);
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close");
    icon(closeButton, "M6 6l12 12M18 6L6 18");
    const body = make("div", "lume-set-body", card);
    const nav = make("div", "lume-set-nav", body);
    const listEl = make("div", "lume-set-list", body);

    // Sine's rules for a row's conditions: "if" or "not", nested lists with their own
    // "operator", and a row's own list "OR" unless it says otherwise
    const holds = (conditions, operator) => {
      const results = [conditions].flat().map((cond) => {
        if (cond.if || cond.not) {
          const test = cond.if || cond.not;
          return (values[test.property] === test.value) === !cond.not;
        }
        return cond.conditions ? holds(cond.conditions, cond.operator || "AND") : false;
      });
      return operator === "OR" ? results.some(Boolean) : results.every(Boolean);
    };

    // ---------- sections and rows
    const sections = [];
    const rows = [];
    let section = null;
    const newSection = (label) => {
      const el = make("div", "lume-set-section", listEl);
      make("div", "lume-set-section-title", el, label);
      const group = make("div", "lume-set-group", el);
      const link = make("button", "lume-set-nav-item", nav, label);
      link.type = "button";
      const part = { el, group, link, rows: [], heads: [] };
      link.addEventListener("click", () => goTo(part));
      section = part;
      sections.push(section);
      heading = null;
    };
    // a heading inside a section ("subsection" in preferences.json), shown with its rows
    let heading = null;
    const newHeading = (label) => {
      heading = { el: make("div", "lume-set-subtitle", section.group, label), label, rows: [] };
      section.heads.push(heading);
    };
    for (const entry of list) {
      if (entry.type === "separator") {
        if (entry.subsection && section) {
          newHeading(entry.label);
        } else {
          newSection(entry.label);
        }
        continue;
      }
      if (!section) {
        newSection("General");
      }
      if (entry.disabledOn?.includes(platform)) {
        continue;
      }
      const row = make("div", "lume-set-row", section.group);
      row.classList.toggle("sub", !!entry.conditions);
      const text = make("div", "lume-set-text", row);
      const [name, detail] = settingName(entry);
      const label = make("div", "lume-set-label", text, name);
      const isNew = news.fresh.has(entry.property);
      if (isNew) {
        make("span", "lume-set-new", label, "New");
        row.dataset.property = entry.property;
        section.link.classList.add("new");
      }
      if (detail) {
        make("div", "lume-set-desc", text, detail);
      }
      let control;
      let flagSites = null;
      if (entry.type === "checkbox") {
        control = make("button", "lume-set-switch", row);
        control.type = "button";
        control.setAttribute("role", "switch");
        control.addEventListener("click", (event) => {
          event.stopPropagation();
          writeSetting(list, entry.property, control.getAttribute("aria-checked") !== "true");
        });
        row.addEventListener("click", () => control.click());
      } else if (entry.type === "dropdown") {
        control = make("select", "lume-set-select", row);
        setOptions(control, entry.options || []);
        control.addEventListener("change", () => writeSetting(list, entry.property, control.value));
      } else if (entry.type === "string" && entry.input === "number") {
        // a number kept as a string pref: only one within its range is saved
        control = make("input", "lume-set-field lume-set-number", row);
        control.type = "number";
        control.min = entry.min;
        control.max = entry.max;
        control.step = entry.step ?? "any";
        control.addEventListener("change", () => {
          const number = control.value.trim() === "" ? NaN : Number(control.value);
          const integerOk = entry.step !== 1 || Number.isInteger(number);
          if (integerOk && number >= entry.min && number <= entry.max) {
            writeSetting(list, entry.property, String(number));
          } else {
            control.value = values[entry.property];
          }
        });
      } else if (entry.type === "string" && entry.input === "list") {
        // a list, typed with commas or one to a line, saved comma-separated
        row.classList.add("wide");
        control = make("textarea", "lume-set-field", row);
        control.rows = 3;
        control.placeholder = entry.placeholder || "";
        control.spellcheck = false;
        // Entries that name no site do nothing, so they're named under the field: the ones
        // in the list, and the ones just typed that couldn't be kept in it (cssSafe).
        const note = make("div", "lume-set-warning", row);
        note.id = "lume-set-warning";
        note.setAttribute("role", "status");
        control.setAttribute("aria-describedby", note.id);
        const split = (text) => text.split(/[,\n]+/).map((item) => item.trim()).filter(Boolean);
        const notSites = (items) =>
          items.filter((item) => {
            const site = tabSleeper.siteOf(item);
            // (Firefox takes a quote or a bracket in a site's name; cssSafe doesn't)
            return !site || CSS_BREAKING.test(site);
          });
        // (those just typed, for as long as the list is as this field saved it: changed since,
        // from another window say, they went on being named after they were gone)
        let typed = [];
        let savedAs = null;
        flagSites = (value) => {
          if (value !== savedAs) {
            typed = [];
          }
          const kept = notSites(split(value));
          const wrong = [...new Set([...kept, ...typed])];
          note.hidden = !wrong.length;
          note.textContent = `${wrong.length === 1 ? "Not a site, so it does" : "Not sites, so they do"} nothing: ${wrong.join(", ")}`;
          // (the field itself is only wrong for what's still in it)
          setAttr(control, "aria-invalid", kept.length ? "true" : null);
        };
        control.addEventListener("change", () => {
          const items = split(control.value);
          typed = notSites(items);
          writeSetting(list, entry.property, items.join(", "));
          // (read back: what can't be kept is taken out as it's saved, and a list too long to
          // save isn't saved at all)
          savedAs = Services.prefs.getStringPref(entry.property, "");
          control.value = savedAs;
          flagSites(savedAs);
        });
      } else if (entry.type === "string") {
        control = make("input", "lume-set-field", row);
        // (an API key is a secret: not shown as it's typed or read off the screen)
        control.type = /api_key/i.test(entry.property) ? "password" : "text";
        control.placeholder = entry.placeholder || "";
        control.spellcheck = false;
        control.setAttribute("autocomplete", "off");
        if (control.type === "password") {
          addKeyToggle(control, name);
          keepKeyField(control, entry.property);
        } else {
          control.addEventListener("change", () => {
            writeSetting(list, entry.property, control.value);
            // (what was saved: text too long isn't)
            control.value = settingValues(list)[entry.property] ?? "";
          });
        }
      } else {
        row.remove();
        continue;
      }
      control.setAttribute("aria-label", name);
      // (found by its short name and detail, and by its full label too)
      // (and the new ones by "new")
      const words = `${name} ${detail} ${entry.label} ${entry.description || ""} ${section.el.firstChild.textContent} ${heading?.label || ""}${isNew ? " new" : ""}`.toLowerCase();
      const one = { entry, row, control, words, flagSites };
      rows.push(one);
      section.rows.push(one);
      heading?.rows.push(one);
    }
    make("div", "lume-set-none", listEl, "No settings match");

    // ---------- the section in view, lit in the side list: the last one to have come up past
    // a line 30% down the list. The last sections can't be scrolled that far, so over the last
    // stretch the line moves down to the foot. The one clicked is lit on the way to it, and
    // for as long as the list stays there, though another may be nearer the line.
    let picked = null;
    let going = false;
    const topOf = (part) => part.el.offsetTop - listEl.offsetTop;
    const scrollEnd = () => listEl.scrollHeight - listEl.clientHeight;
    const isAt = (part) => Math.abs(Math.min(topOf(part), scrollEnd()) - listEl.scrollTop) < 2;
    const light = () => {
      const shown = sections.filter((part) => !part.el.hidden);
      let cur = picked;
      if (!shown.includes(picked) || (!going && !isAt(picked))) {
        const height = listEl.clientHeight;
        const left = scrollEnd() - listEl.scrollTop;
        const stretch = Math.min(scrollEnd(), height * 0.7);
        const along = stretch ? Math.max(0, 1 - left / stretch) : 0;
        const line = listEl.scrollTop + height * (0.3 + 0.7 * along);
        picked = null;
        cur = shown.findLast((part) => topOf(part) <= line);
      }
      for (const part of sections) {
        part.link.classList.toggle("cur", part === cur);
      }
    };
    const goTo = (part) => {
      picked = part;
      // (already there, nothing scrolls and no "scrollend" comes)
      going = !isAt(part);
      light();
      part.el.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    listEl.addEventListener("scroll", light);
    listEl.addEventListener("scrollend", () => {
      going = false;
      light();
    });

    // ---------- what shows: each row's value, its conditions, then the search
    const show = () => {
      const query = search.value.trim().toLowerCase();
      const wanted = query.split(/\s+/).map((word) => SEARCH_WORDS.get(word) || word);
      let any = false;
      for (const one of rows) {
        const allowed = !one.entry.conditions || holds(one.entry.conditions, one.entry.operator || "OR");
        // (searching, a matching row shows even if its condition hides it, so it can be found)
        one.row.hidden = query ? !wanted.every((word) => one.words.includes(word)) : !allowed;
        one.row.classList.toggle("off", !!query && !allowed);
      }
      for (const part of sections) {
        for (const group of part.heads) {
          group.el.hidden = !group.rows.some((one) => !one.row.hidden);
        }
        const visible = part.rows.some((one) => !one.row.hidden);
        part.el.hidden = !visible;
        part.link.hidden = !visible;
        any ||= visible;
      }
      listEl.classList.toggle("empty", !any);
      light();
    };
    const fill = () => {
      values = settingValues(list);
      for (const one of rows) {
        const value = values[one.entry.property];
        if (one.control.dataset.lumeKey) {
          // (an API key isn't in its setting: see onKeySaved)
          continue;
        }
        if (one.entry.type === "checkbox") {
          one.control.setAttribute("aria-checked", String(!!value));
          continue;
        }
        // (a saved choice that isn't in the list, a model fetched in Sine's page say, is added
        // to it: the dropdown showed empty)
        if (one.entry.type === "dropdown" && value && ![...one.control.options].some((option) => option.value === value)) {
          make("option", null, one.control, value).value = value;
        }
        if (document.activeElement !== one.control) {
          one.control.value = value ?? "";
        }
        one.flagSites?.(value ?? "");
      }
      show();
      fillModels();
    };
    // The AI services' model dropdowns with the models each service actually offers, as
    // Sine's page has them (tidy-downloads-models.js, read live, cached a few minutes):
    // the list in preferences.json is only a fallback
    const fillModels = () => {
      const lists = window.lumeTidyModels;
      for (const one of rows) {
        if (one.entry.type !== "dropdown" || one.row.hidden || !lists?.handles(one.entry.property)) {
          continue;
        }
        lists
          .modelsFor(one.entry.property)
          .then((models) => {
            if (!models?.length || !one.control.isConnected || document.activeElement === one.control) {
              return;
            }
            const value = values[one.entry.property];
            setOptions(one.control, models);
            if (value && !models.some((model) => model.value === value)) {
              make("option", null, one.control, value).value = value;
            }
            one.control.value = value ?? "";
          })
          .catch((err) => noteError("settings page: models", err));
      }
    };
    fill();
    search.addEventListener("input", () => {
      show();
      listEl.scrollTop = 0;
    });

    // a "New" row once on screen counts as seen, from the next opening
    const seenNow = new Set();
    const spotted = new IntersectionObserver(
      (seen) => {
        for (const item of seen) {
          if (item.isIntersecting) {
            seenNow.add(item.target.dataset.property);
          }
        }
      },
      { root: listEl }
    );
    for (const one of rows) {
      if (one.row.dataset.property) {
        spotted.observe(one.row);
      }
    }

    // ---------- a change anywhere shows at once (this panel, Sine's list, another window, one
    // that turns itself back off), till it's closed
    let refresh = 0;
    const onPref = () => {
      refresh ||= requestAnimationFrame(() => {
        refresh = 0;
        fill();
      });
    };
    const watched = Object.keys(values);
    for (const property of watched) {
      Services.prefs.addObserver(property, onPref);
    }
    const onKeySaved = (_subject, _topic, property) => {
      const one = rows.find((row) => row.entry.property === property);
      if (one) {
        fillKeyField(one.control, property).catch((err) => noteError("settings page: API key", err));
        fillModels();
      }
    };
    Services.obs.addObserver(onKeySaved, apiKeys().CHANGED);

    // ---------- closing: the ✕, Esc (which first clears a search) or a click outside the card
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (search.value) {
          search.value = "";
          show();
        } else {
          close();
        }
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        event.stopPropagation();
        search.focus();
      }
    };
    const close = () => {
      if (overlay.hasAttribute("closing")) {
        return;
      }
      overlay.setAttribute("closing", "");
      window.removeEventListener("keydown", onKey, true);
      // (left on, it kept every panel ever opened in memory till the window closed)
      window.removeEventListener("unload", close);
      spotted.disconnect();
      if (seenNow.size) {
        // (kept to the stamped settings, so the list never outgrows them)
        const seen = news.stamped
          .map((entry) => entry.property)
          .filter((property) => seenNow.has(property) || news.seen.includes(property));
        Services.prefs.setStringPref(NEW_SEEN_PREF, seen.join(","));
      }
      for (const property of watched) {
        Services.prefs.removeObserver(property, onPref);
      }
      Services.obs.removeObserver(onKeySaved, apiKeys().CHANGED);
      setTimeout(() => removeSettingsPanel(overlay), 260);
      gBrowser.selectedBrowser?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    closeButton.addEventListener("click", close);
    scrim.addEventListener("mousedown", (event) => {
      if (event.target === scrim) {
        close();
      }
    });
    window.addEventListener("unload", close);

    document.documentElement.appendChild(overlay);
    try {
      overlay.showPopover();
    } catch (err) {
      noteError("settings page: top layer", err);
    }
    light();
    requestAnimationFrame(() => {
      overlay.setAttribute("shown", "");
      search.focus();
    });
  }

  // "Lume Settings" in the ⋯ menu, under Firefox's own Settings (the menu is built the
  // first time it opens)
  function addSettingsMenuItem() {
    const popup = document.getElementById("appMenu-popup");
    popup?.addEventListener("popupshowing", () => {
      const settings = document.getElementById("appMenu-settings-button");
      if (!settings || document.getElementById("lume-settings-menu-button")) {
        return;
      }
      const item = document.createXULElement("toolbarbutton");
      item.id = "lume-settings-menu-button";
      item.className = "subviewbutton";
      item.setAttribute("label", "Lume Settings");
      item.addEventListener("command", () => {
        PanelUI.hide();
        showLumeSettings().catch((err) => noteError("settings page: open", err));
      });
      settings.after(item);
    });
  }

