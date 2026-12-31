  // ---------- API keys in settings: dots until the eye is clicked
  // Used by Lume Settings (28u) and, below, by Sine's list, which draws them as plain text.
  // Styled inline: Lume's stylesheet doesn't reach about:preferences.
  // Firefox draws a reveal eye of its own inside password fields, in its windows and its
  // settings pages: a second one beside Lume's. Only an agent sheet may style it
  // (::-moz-reveal), so one is loaded into each window that has a key field.
  const ownRevealHidden = new WeakSet();
  function hideOwnReveal(doc) {
    if (ownRevealHidden.has(doc)) {
      return;
    }
    const utils = doc.defaultView?.windowUtils;
    if (!utils) {
      return;
    }
    try {
      const css = "input[data-lume-key]::-moz-reveal { display: none !important; }";
      utils.loadSheetUsingURIString(`data:text/css,${encodeURIComponent(css)}`, utils.AGENT_SHEET);
      ownRevealHidden.add(doc);
    } catch (err) {
      noteError("settings: key field", err);
    }
  }

  function addKeyToggle(input, name) {
    const doc = input.ownerDocument;
    const box = doc.createElementNS(XHTML_NS, "span");
    const button = doc.createElementNS(XHTML_NS, "button");
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    const eye = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    const slash = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    eye.setAttribute("d", "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z");
    slash.setAttribute("d", "M4 4l16 16");
    for (const [key, value] of Object.entries({
      viewBox: "0 0 24 24",
      width: "16",
      height: "16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "aria-hidden": "true",
    })) {
      svg.setAttribute(key, value);
    }
    svg.append(eye, slash);
    Object.assign(box.style, { display: "inline-flex", alignItems: "center", gap: "4px", flex: "none" });
    Object.assign(button.style, {
      appearance: "none",
      display: "inline-flex",
      margin: "0",
      padding: "4px",
      minWidth: "0",
      minHeight: "0",
      border: "none",
      background: "none",
      color: "inherit",
      cursor: "pointer",
    });
    button.type = "button";
    button.className = "lume-key-toggle";
    button.append(svg);

    const show = (shown) => {
      input.type = shown ? "text" : "password";
      button.setAttribute("aria-pressed", String(shown));
      button.setAttribute("aria-label", `Show ${name}`);
      button.title = shown ? "Hide key" : "Show key";
      slash.style.display = shown ? "" : "none";
    };
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      show(input.type === "password");
    });
    // (Sine keeps its dialog around when closed: the key goes back to dots)
    input.closest("dialog")?.addEventListener("close", () => show(false));
    hideOwnReveal(doc);
    box.className = "lume-key";
    input.dataset.lumeKey = "true";
    input.setAttribute("autocomplete", "off");
    input.spellcheck = false;
    show(false);
    input.before(box);
    box.append(input, button);
  }

  // ---------- Lume's settings in Sine: rows shown only with the setting they belong to,
  // and API keys hidden
  // Sine's first check of a row's conditions (preferences.json) runs before the row
  // is on the page, so every row showed; Lume applies them as its rows arrive.
  function fixSettingsConditions() {
    let rows = null;
    let keys = [];
    let defaults = new Map();
    const watched = new WeakSet();
    const cleanups = new Set();
    const loadRows = async () => {
      if (!rows) {
        const prefs = await (await fetch("chrome://sine/content/lume/preferences.json")).json();
        keys = prefs.filter((pref) => pref.type === "string" && /api_key/i.test(pref.property));
        rows = new Map(prefs.filter((pref) => pref.conditions).map((pref) => [(pref.id ?? pref.property).replaceAll(".", "-"), pref]));
        defaults = new Map(
          prefs
            .filter((pref) => pref.property && pref.defaultValue !== undefined)
            .map((pref) => [pref.property, pref.defaultValue])
        );
      }
      return rows;
    };

    const prefValue = ({ property, value }) => {
      const fallback = defaults.get(property);
      if (typeof value === "boolean") {
        return Services.prefs.getBoolPref(property, typeof fallback === "boolean" ? fallback : false);
      }
      if (typeof value === "number") {
        return Services.prefs.getIntPref(property, typeof fallback === "number" ? fallback : 0);
      }
      return Services.prefs.getStringPref(property, typeof fallback === "string" ? fallback : "");
    };
    // (Sine's rules: "if" or "not", nested lists with their own "operator",
    // and a row's own list "OR" unless it says otherwise)
    const holds = (conditions, operator) => {
      const list = Array.isArray(conditions) ? conditions : [conditions];
      const results = list.map((cond) => {
        if (cond.if || cond.not) {
          const test = cond.if || cond.not;
          return (prefValue(test) === test.value) === !cond.not;
        }
        return cond.conditions ? holds(cond.conditions, cond.operator || "AND") : false;
      });
      return operator === "OR" ? results.some(Boolean) : results.every(Boolean);
    };

    const keyInput = (doc, property) => doc.getElementById(property.replaceAll(".", "-"))?.querySelector("input");
    const apply = async (doc) => {
      const known = await loadRows();
      for (const pref of keys) {
        const input = keyInput(doc, pref.property);
        if (input && !input.dataset.lumeKey) {
          addKeyToggle(input, pref.label);
          keepKeyField(input, pref.property);
        }
      }
      for (const [id, pref] of known) {
        const row = doc.getElementById(id);
        if (row) {
          row.style.display = holds(pref.conditions, pref.operator || "OR") ? "flex" : "none";
        }
      }
    };

    const watch = (doc) => {
      if (!doc || watched.has(doc)) {
        return;
      }
      watched.add(doc);
      const page = doc.defaultView;
      let frame = 0;
      const soon = () => {
        if (!frame) {
          frame = page?.requestAnimationFrame(() => {
            frame = 0;
            apply(doc).catch((err) => noteError("settings: conditions", err));
          });
        }
      };
      const observer = new MutationObserver(soon);
      observer.observe(doc, { childList: true, subtree: true });
      // (a key saved elsewhere, or unlocked)
      const onKeySaved = (_subject, _topic, property) => {
        const input = keyInput(doc, property);
        if (input?.dataset.lumeKey) {
          fillKeyField(input, property).catch((err) => noteError("settings: API key", err));
        }
      };
      Services.obs.addObserver(onKeySaved, apiKeys().CHANGED);
      // Release when the settings page closes, or this window, whichever is first
      const release = () => {
        cleanups.delete(release);
        page?.removeEventListener("unload", release);
        if (frame) {
          page?.cancelAnimationFrame(frame);
          frame = 0;
        }
        observer.disconnect();
        Services.obs.removeObserver(onKeySaved, apiKeys().CHANGED);
        watched.delete(doc);
      };
      cleanups.add(release);
      page?.addEventListener("unload", release, { once: true });
      soon();
    };

    const onDocument = (doc) => {
      if (!/^about:(preferences|settings)/.test(doc?.documentURI || "") || doc.defaultView?.browsingContext?.topChromeWindow !== window) {
        return;
      }
      doc.defaultView.addEventListener("DOMContentLoaded", () => watch(doc), { once: true });
    };
    Services.obs.addObserver(onDocument, "document-element-inserted");
    // (a settings tab already loaded when Lume starts: never a tab still unloaded, which
    // asking for its document would wake)
    for (const tab of window.gBrowser?.tabs ?? []) {
      const browser = tab.linkedPanel ? tab.linkedBrowser : null;
      if (/^about:(preferences|settings)/.test(browser?.currentURI?.spec || "") && browser.contentDocument) {
        watch(browser.contentDocument);
      }
    }
    window.addEventListener(
      "unload",
      () => {
        Services.obs.removeObserver(onDocument, "document-element-inserted");
        for (const cleanup of [...cleanups]) {
          try {
            cleanup();
          } catch (err) {
            noteError("settings: cleanup", err);
          }
        }
      },
      { once: true }
    );
  }

