// Lume: the AI services' API keys (renaming downloads), kept with Firefox's saved passwords.
// As settings, Sine wrote them into the CSS of every window, beside prefs.js where anything
// can read them. A key found in its old setting (from before, from about:config, from the
// Tidy Downloads mod) is moved here, and the setting left empty.
// With a primary password set and not typed yet, a key waits in its setting till it is.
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

async function store(property, key) {
  const old = await find(property);
  const login = key && new LoginInfo(ORIGIN, null, REALM, NAMES[property], key, "", "");
  if (old && !login) {
    await Services.logins.removeLoginAsync(old);
  } else if (old && old.password !== key) {
    await Services.logins.modifyLoginAsync(old, login);
  } else if (!old && login) {
    await Services.logins.addLoginAsync(login);
  }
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
      Services.prefs.clearUserPref(property);
    }
  }
}

const moveSoon = () => inTurn(moveKeys).catch((err) => console.error("[Lume] Couldn't move an API key:", err));
const tell = (property) => Services.obs.notifyObservers(null, LumeApiKeys.CHANGED, property);

export const LumeApiKeys = {
  // told to observers with the key's setting name (never the key)
  CHANGED: "lume-api-key-changed",

  handles: (property) => Object.hasOwn(NAMES, property),

  start() {
    if (started) {
      return;
    }
    started = true;
    Services.prefs.addObserver(PREFIX, (_subject, _topic, property) => {
      if (this.handles(property)) {
        moveSoon();
        tell(property);
      }
    });
    Services.obs.addObserver(() => {
      moveSoon();
      Object.keys(NAMES).forEach(tell);
    }, "passwordmgr-crypto-login");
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
      Services.prefs.clearUserPref(property);
    });
    tell(property);
  },
};
