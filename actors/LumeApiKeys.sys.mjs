// Lume: the AI services' API keys (renaming downloads), kept with Firefox's saved passwords.
// As settings, Sine wrote them into the CSS of every window, beside prefs.js where anything
// can read them. A key found in its old setting (from before, from about:config, from the
// Tidy Downloads mod) is moved here, and the setting left empty.
// With a primary password set and not typed yet, a key waits in its setting till it is (its
// only copy, so it's never cleared before it's stored). It's kept out of the CSS meanwhile.
// A module, so the keys are moved once, not once by each window.
// Used by: 28l-tidy-downloads.js and, through its window.lumeApiKeys, tidy-downloads/.

const PREFIX = "extensions.downloads.";
const NAMES = {
  [`${PREFIX}mistral_api_key`]: "Mistral",
  [`${PREFIX}openai_api_key`]: "OpenAI",
  [`${PREFIX}anthropic_api_key`]: "Anthropic",
  [`${PREFIX}google_api_key`]: "Google AI",
  [`${PREFIX}openrouter_api_key`]: "OpenRouter",
  [`${PREFIX}openai_compat_api_key`]: "OpenAI-compatible endpoint",
};
// (no web page has this address, so Firefox never offers a key to one)
const ORIGIN = "chrome://lume";
const REALM = "Rename downloads with AI";

const LoginInfo = Components.Constructor("@mozilla.org/login-manager/loginInfo;1", Ci.nsILoginInfo, "init");
const inSetting = (property) => Services.prefs.getStringPref(property, "").trim();

let started = false;
// (one change at a time, or two at once would each add a login)
let last = Promise.resolve();
const inTurn = (fn) => (last = last.then(fn, fn));

async function locked() {
  await Services.logins.initializationPromise;
  return !Services.logins.isLoggedIn;
}

async function find(property) {
  const logins = await Services.logins.searchLoginsAsync({ origin: ORIGIN, httpRealm: REALM });
  return logins.find((login) => login.username === NAMES[property]);
}

// (what's being changed from here, so Firefox and the settings telling of it is no news)
let storing = null;
let clearing = false;

async function store(property, key) {
  const old = await find(property);
  const login = key && new LoginInfo(ORIGIN, null, REALM, NAMES[property], key, "", "");
  storing = property;
  try {
    if (old && !login) {
      await Services.logins.removeLoginAsync(old);
    } else if (old && old.password !== key) {
      await Services.logins.modifyLoginAsync(old, login);
    } else if (!old && login) {
      await Services.logins.addLoginAsync(login);
    }
  } finally {
    storing = null;
  }
}

function clearSetting(property) {
  clearing = true;
  Services.prefs.clearUserPref(property);
  clearing = false;
}

async function moveKeys() {
  for (const property of Object.keys(NAMES)) {
    const key = inSetting(property);
    if (!key) {
      continue;
    }
    if (await locked()) {
      return;
    }
    await store(property, key);
    if (inSetting(property) === key) {
      clearSetting(property);
    }
  }
}

// Sine gives every chrome document a <style id="theme-Lume-style"> in head with Lume's text
// settings as variables, which nothing uses. A key is taken out of those rules: a key with a }
// in it ends the variable, and the rest would otherwise be read as CSS. The <style> is then
// rewritten from the parsed rules, so a leftover fragment does not stay in its text.
const CSS_NAMES = Object.keys(NAMES).map((property) => `--${property.replaceAll(".", "-")}`);
function hideKeysFromCss(doc) {
  const sheets = [...doc.adoptedStyleSheets];
  const kept = sheets.filter((sheet) => ![...sheet.cssRules].some((rule) => CSS_NAMES.some((name) => rule.style?.getPropertyValue(name))));
  if (kept.length < sheets.length) {
    doc.adoptedStyleSheets = kept;
  }
  for (const sheet of doc.styleSheets || []) {
    let rules;
    try {
      rules = [...sheet.cssRules];
    } catch {
      continue;
    }
    let changed = false;
    for (const rule of rules) {
      if (!rule.style) {
        continue;
      }
      for (const name of CSS_NAMES) {
        if (rule.style.getPropertyValue(name)) {
          rule.style.removeProperty(name);
          changed = true;
        }
      }
    }
    const owner = sheet.ownerNode;
    if (changed && owner?.localName === "style") {
      owner.textContent = [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
    }
  }
}

// (Sine adds the strings element to the body, then the stylesheet to the head: told of either,
// this runs before anything's drawn)
function keepKeysOutOfCss(win) {
  const doc = win.document;
  const start = () => {
    if (!doc.body) {
      return;
    }
    hideKeysFromCss(doc);
    const observer = new win.MutationObserver(() => hideKeysFromCss(doc));
    observer.observe(doc.body, { childList: true });
    if (doc.head) {
      observer.observe(doc.head, { childList: true });
    }
  };
  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
}

const moveSoon = () => inTurn(moveKeys).catch((err) => console.error("[Lume] Couldn't move an API key:", err));
const tell = (property) => Services.obs.notifyObservers(null, LumeApiKeys.CHANGED, property);

// Saved passwords changed in Firefox itself: one of them, or a list. All of them removed, the
// list has no names, and after an import it's empty: it can be any key then, so all are told of.
function onLoginsChanged(subject, _topic, change) {
  if (change === "removeAllLogins" || change === "importLogins") {
    Object.keys(NAMES).forEach(tell);
    return;
  }
  const logins = subject instanceof Ci.nsIArray ? [...subject.enumerate(Ci.nsILoginInfo)] : [subject];
  const names = logins.filter((login) => login instanceof Ci.nsILoginInfo && login.origin === ORIGIN).map((login) => login.username);
  Object.keys(NAMES)
    .filter((property) => property !== storing && names.includes(NAMES[property]))
    .forEach(tell);
}

export const LumeApiKeys = {
  // told to observers with the key's setting name (never the key)
  CHANGED: "lume-api-key-changed",

  handles: (property) => Object.hasOwn(NAMES, property),

  start() {
    if (started) {
      return;
    }
    started = true;
    // (the windows open already, then each chrome document as it's made, as Sine does)
    for (const win of Services.wm.getEnumerator(null)) {
      keepKeysOutOfCss(win);
    }
    Services.obs.addObserver((win) => {
      if (win?.location?.href.startsWith("chrome://")) {
        keepKeysOutOfCss(win);
      }
    }, "chrome-document-global-created");
    Services.prefs.addObserver(PREFIX, (_subject, _topic, property) => {
      if (this.handles(property) && !clearing) {
        moveSoon();
        tell(property);
      }
    });
    // (told once the waiting keys are moved, not before and again after)
    Services.obs.addObserver(async () => {
      await moveSoon();
      Object.keys(NAMES).forEach(tell);
    }, "passwordmgr-crypto-login");
    Services.obs.addObserver(onLoginsChanged, "passwordmgr-storage-changed");
    moveSoon();
  },

  // The key, "" if there's none. Locked behind the primary password: asks for it, or with
  // ask off, null
  async read(property, { ask = false } = {}) {
    const waiting = inSetting(property);
    if (waiting) {
      return waiting;
    }
    if (!ask && (await locked())) {
      return null;
    }
    return (await find(property))?.password || "";
  },

  async save(property, key) {
    await inTurn(async () => {
      await store(property, key.trim());
      clearSetting(property);
    });
    tell(property);
  },
};
