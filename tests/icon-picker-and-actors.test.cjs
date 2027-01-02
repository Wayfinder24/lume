const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractSection, extractFunction, runInVm } = require("./_helpers.cjs");

const iconSrc = readRepoFile("src", "js", "20-icon-picker.js");
const guardSrc = readRepoFile("actors", "LumeUrlbarGuard.sys.mjs");
const keysSrc = readRepoFile("actors", "LumeApiKeys.sys.mjs");

describe("icon picker crc32, zipOf, and searchIcons", () => {
  const code = [
    extractSection(iconSrc, "  let crcTable = null;", "  function zipOf("),
    extractFunction(iconSrc, "zipOf"),
    extractFunction(iconSrc, "searchIcons"),
  ].join("\n");
  const ctx = runInVm(code + "\nthis.crc32 = crc32;", { TextEncoder, Uint8Array, Uint32Array, DataView });

  test("crc32 matches standard 123456789 vector", () => {
    const bytes = new TextEncoder().encode("123456789");
    assert.equal(ctx.crc32(bytes), 0xcbf43926);
  });

  test("zipOf writes valid stored ZIP headers, EOCD, UTF-8 names, and payloads", () => {
    const entries = [
      ["outline/home.svg", "<svg/>"],
      ["LICENSE", "MIT"],
      ["utf8/café.svg", "<svg id='c'/>"],
    ];
    const zip = ctx.zipOf(entries);
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const decoder = new TextDecoder();

    // Walk local file headers
    let offset = 0;
    const seen = [];
    while (view.getUint32(offset, true) === 0x04034b50) {
      const dataLen = view.getUint32(offset + 18, true);
      const nameLen = view.getUint16(offset + 26, true);
      const extraLen = view.getUint16(offset + 28, true);
      const name = decoder.decode(zip.subarray(offset + 30, offset + 30 + nameLen));
      const data = decoder.decode(zip.subarray(offset + 30 + nameLen + extraLen, offset + 30 + nameLen + extraLen + dataLen));
      seen.push([name, data]);
      offset += 30 + nameLen + extraLen + dataLen;
    }
    assert.deepEqual(seen, entries);

    // Central directory entries
    let cdCount = 0;
    while (view.getUint32(offset, true) === 0x02014b50) {
      const nameLen = view.getUint16(offset + 28, true);
      offset += 46 + nameLen;
      cdCount++;
    }
    assert.equal(cdCount, entries.length);

    // End of central directory record
    assert.equal(view.getUint32(offset, true), 0x06054b50);
    assert.equal(view.getUint16(offset + 10, true), entries.length);
  });

  test("searchIcons ranks exact > whole word > prefix > substring/tag and drops non-matches", () => {
    const icons = [
      { name: "my-home-alt", words: "" },
      { name: "homepage", words: "" },
      { name: "house", words: "home residence" },
      { name: "home", words: "" },
      { name: "car", words: "vehicle" },
    ];
    const ranked = [...ctx.searchIcons(icons, "home")].map((i) => i.name);
    assert.deepEqual(ranked, ["home", "my-home-alt", "homepage", "house"]);
    assert.deepEqual([...ctx.searchIcons(icons, "zzzz")], []);
  });
});

describe("LumeUrlbarGuard", () => {
  function makeGuard({ locations = new Map() } = {}) {
    const timers = new Map();
    let nextTimer = 1;
    const manager = { providers: [], registerProvider(p) { this.providers.push(p); } };
    const code = guardSrc
      .replace(/^import .*$/gm, "")
      .replace(/^export /gm, "");
    const ctx = runInVm(code, {
      Promise,
      Cu: { getFunctionSourceLocation: (fn) => ({ filename: locations.get(fn) || "" }) },
      ChromeUtils: { importESModule: () => ({ ProvidersManager: { getInstanceForSap: () => manager } }) },
      setTimeout: (fn) => {
        const id = nextTimer++;
        timers.set(id, fn);
        return id;
      },
      clearTimeout: (id) => timers.delete(id),
    });
    const fireAllTimers = () => {
      for (const [id, fn] of [...timers]) {
        timers.delete(id);
        fn();
      }
    };
    return { ctx, manager, fireAllTimers };
  }

  test("leaves built-in providers unwrapped and wraps third-party mod providers", async () => {
    const locations = new Map();
    const { ctx, manager, fireAllTimers } = makeGuard({ locations });

    const builtins = [
      "moz-src:///browser/components/urlbar/UrlbarProvider.sys.mjs",
      "resource://app/modules/BuiltIn.sys.mjs",
      "chrome://browser/content/browser.js",
      "chrome://global/content/global.js",
    ].map((file) => {
      const p = { isActive: () => true };
      locations.set(p.isActive, file);
      return p;
    });

    let calls = 0;
    let resolveHang;
    const modProvider = {
      isActive: () => {
        calls++;
        if (calls === 1) return Promise.resolve(true);
        if (calls === 2) return new Promise((r) => { resolveHang = r; });
        return Promise.resolve(true);
      },
    };
    locations.set(modProvider.isActive, "chrome://sine/content/other-mod/mod.uc.js");

    manager.providers.push(...builtins, modProvider);
    ctx.guardAddressBarProviders();

    for (const b of builtins) assert.equal(b.lumeGuarded, undefined);
    assert.equal(modProvider.lumeGuarded, true);

    // Fast call resolves normally
    assert.equal(await modProvider.isActive(), true);

    // Hanging call times out to false
    const p2 = modProvider.isActive();
    fireAllTimers();
    assert.equal(await p2, false);

    // While still pending, subsequent call returns false without re-invoking
    assert.equal(await modProvider.isActive(), false);
    assert.equal(calls, 2);

    // Once hanging promise settles, future calls resume invoking isActive
    resolveHang(true);
    await new Promise((r) => setImmediate(r));
    assert.equal(await modProvider.isActive(), true);
    assert.equal(calls, 3);
  });
});

describe("LumeApiKeys", () => {
  function makeApiKeys({ isLoggedIn = true } = {}) {
    const prefs = new Map();
    const logins = [];
    const notices = [];
    let loggedIn = isLoggedIn;
    const code = keysSrc.replace(/^export /gm, "");

    function FakeLoginInfo(origin, _form, realm, username, password) {
      this.origin = origin;
      this.httpRealm = realm;
      this.username = username;
      this.password = password;
    }

    const Services = {
      prefs: {
        getStringPref: (k, d) => (prefs.has(k) ? String(prefs.get(k)) : d),
        clearUserPref: (k) => prefs.delete(k),
        addObserver() {},
      },
      logins: {
        initializationPromise: Promise.resolve(),
        get isLoggedIn() { return loggedIn; },
        searchLoginsAsync: async ({ origin, httpRealm }) =>
          logins.filter((l) => l.origin === origin && l.httpRealm === httpRealm),
        addLoginAsync: async (l) => { logins.push(l); },
        modifyLoginAsync: async (oldL, newL) => {
          const i = logins.indexOf(oldL);
          if (i >= 0) logins[i] = newL;
        },
        removeLoginAsync: async (oldL) => {
          const i = logins.indexOf(oldL);
          if (i >= 0) logins.splice(i, 1);
        },
      },
      obs: {
        addObserver() {},
        notifyObservers: (_s, topic, data) => notices.push({ topic, data }),
      },
    };

    const ctx = runInVm(code + "\nthis.LumeApiKeys = LumeApiKeys;", {
      Promise,
      Object,
      console: { error() {} },
      Ci: { nsILoginInfo: FakeLoginInfo, nsIArray: function NsIArray() {} },
      Components: { Constructor: () => FakeLoginInfo },
      Services,
    });
    return {
      api: ctx.LumeApiKeys,
      moveKeys: ctx.moveKeys,
      keepKeysOutOfCss: ctx.keepKeysOutOfCss,
      prefs,
      logins,
      notices,
      setLoggedIn: (v) => { loggedIn = v; },
    };
  }

  test("handles only the 6 AI API key properties", () => {
    const { api } = makeApiKeys();
    assert.equal(api.handles("extensions.downloads.mistral_api_key"), true);
    assert.equal(api.handles("extensions.downloads.openai_api_key"), true);
    assert.equal(api.handles("extensions.downloads.anthropic_api_key"), true);
    assert.equal(api.handles("extensions.downloads.google_api_key"), true);
    assert.equal(api.handles("extensions.downloads.openrouter_api_key"), true);
    assert.equal(api.handles("extensions.downloads.openai_compat_api_key"), true);
    assert.equal(api.handles("extensions.downloads.ai_provider"), false);
    assert.equal(api.handles("toString"), false);
  });

  test("save serializes concurrent writes, stores under chrome://lume, clears pref, and never leaks key in notices", async () => {
    const { api, prefs, logins, notices } = makeApiKeys();
    const prop = "extensions.downloads.openai_api_key";
    prefs.set(prop, "old-plain-key");

    await Promise.all([api.save(prop, "sk-first"), api.save(prop, "sk-second")]);
    assert.equal(logins.length, 1);
    assert.equal(logins[0].origin, "chrome://lume");
    assert.equal(logins[0].password, "sk-second");
    assert.equal(prefs.has(prop), false);
    assert.ok(notices.every((n) => n.topic === api.CHANGED && n.data === prop));
  });

  test("read and moveKeys respect primary password lock state", async () => {
    const { api, moveKeys, prefs, logins, setLoggedIn } = makeApiKeys({ isLoggedIn: false });
    const prop = "extensions.downloads.google_api_key";
    prefs.set(prop, "g-waiting");

    // Waiting plain-text pref is readable even when locked and stays put until unlocked
    assert.equal(await api.read(prop, { ask: false }), "g-waiting");
    await moveKeys();
    assert.equal(prefs.get(prop), "g-waiting");
    assert.equal(logins.length, 0);

    // Once unlocked, moveKeys migrates it and clears the plain-text pref
    setLoggedIn(true);
    await moveKeys();
    assert.equal(prefs.has(prop), false);
    assert.equal(logins.length, 1);
    assert.equal(await api.read(prop, { ask: false }), "g-waiting");

    // Locked again without waiting pref returns null when ask is false
    setLoggedIn(false);
    assert.equal(await api.read(prop, { ask: false }), null);
  });

  test("a waiting key is taken out of a window's CSS as Sine adds it, and left in its setting", async () => {
    const { keepKeysOutOfCss, moveKeys, prefs } = makeApiKeys({ isLoggedIn: false });
    const prop = "extensions.downloads.openai_api_key";
    prefs.set(prop, "sk-waiting");
    const sheet = (vars) => ({
      cssRules: [{ style: { getPropertyValue: (name) => vars[name] ?? "" } }, {}],
    });
    const withKey = () => sheet({ "--extensions-downloads-openai_api_key": "sk-waiting" });
    const other = sheet({ "--another-mod": "1" });
    let changed;
    const doc = { readyState: "complete", body: {}, adoptedStyleSheets: [withKey(), other] };
    keepKeysOutOfCss({
      document: doc,
      MutationObserver: function MutationObserver(fn) {
        this.observe = () => { changed = fn; };
      },
    });
    assert.deepEqual([...doc.adoptedStyleSheets], [other]);
    doc.adoptedStyleSheets.push(withKey());
    changed();
    assert.deepEqual([...doc.adoptedStyleSheets], [other]);
    await moveKeys();
    assert.equal(prefs.get(prop), "sk-waiting");
  });

  test("a waiting key is stripped from Sine's head stylesheet, including a key with a }", async () => {
    const { keepKeysOutOfCss, prefs } = makeApiKeys({ isLoggedIn: false });
    const prop = "extensions.downloads.openai_api_key";
    const cssName = "--extensions-downloads-openai_api_key";
    prefs.set(prop, "sk-wait}ing");

    const parseRules = (css) => {
      const rules = [];
      const re = /([^{}]+)\{([^{}]*)\}/g;
      let match;
      while ((match = re.exec(css))) {
        const props = new Map();
        for (const part of match[2].split(";")) {
          const colon = part.indexOf(":");
          if (colon < 0) continue;
          const name = part.slice(0, colon).trim();
          const value = part.slice(colon + 1).trim();
          if (name) props.set(name, value);
        }
        const selector = match[1].trim();
        const rule = {
          style: {
            getPropertyValue: (name) => props.get(name) ?? "",
            removeProperty: (name) => { props.delete(name); },
          },
        };
        Object.defineProperty(rule, "cssText", {
          get() {
            const body = [...props].map(([name, value]) => `${name}: ${value};`).join(" ");
            return `${selector} { ${body} }`.replace(" {  }", " { }");
          },
        });
        rules.push(rule);
      }
      return rules;
    };

    const makeStyle = (doc) => {
      const el = {
        localName: "style",
        tagName: "style",
        className: "sine-theme-styles",
        parentNode: null,
        sheet: null,
      };
      Object.defineProperty(el, "textContent", {
        get() { return el._text || ""; },
        set(value) {
          el._text = String(value);
          el.sheet = { ownerNode: el, cssRules: parseRules(el._text) };
          doc.styleSheets = doc.head.children.map((child) => child.sheet).filter(Boolean);
        },
      });
      return el;
    };

    const head = { children: [], append(child) { child.parentNode = head; head.children.push(child); } };
    const body = {};
    const doc = {
      readyState: "complete",
      head,
      body,
      adoptedStyleSheets: [],
      styleSheets: [],
    };
    const style = makeStyle(doc);
    head.append(style);
    style.textContent = `:root {\n  --lume-sleeper-active-timeout: 30;\n  ${cssName}: sk-wait}ing;\n  --lume-sleeper-background-timeout: 10;\n}`;

    const observed = [];
    keepKeysOutOfCss({
      document: doc,
      MutationObserver: function MutationObserver(fn) {
        this.observe = (target) => { observed.push({ target, fn }); };
      },
    });

    assert.equal(style.textContent.includes("sk-wait"), false);
    assert.equal(style.textContent.includes(cssName), false);
    assert.equal(style.textContent.includes("ing"), false);
    assert.match(style.textContent, /--lume-sleeper-active-timeout:\s*30/);
    assert.equal(prefs.get(prop), "sk-wait}ing");
    assert.equal(observed.some((entry) => entry.target === head), true);

    style.textContent = `:root { --lume-sleeper-active-timeout: 30; ${cssName}: sk-plain; --lume-sleeper-whitelist: keep.test; }`;
    observed.find((entry) => entry.target === head).fn();
    assert.equal(style.textContent.includes("sk-plain"), false);
    assert.equal(style.textContent.includes(cssName), false);
    assert.match(style.textContent, /--lume-sleeper-active-timeout:\s*30/);
    assert.match(style.textContent, /--lume-sleeper-whitelist:\s*keep\.test/);
  });
});
