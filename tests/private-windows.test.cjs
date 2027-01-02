const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractSection, extractFunction, runInVm } = require("./_helpers.cjs");

const coreSrc = readRepoFile("src", "js", "00-core.js");
const colourSrc = readRepoFile("src", "js", "01b-toolbar-colour-pick.js");
const sleeperSrc = readRepoFile("src", "js", "28v-tab-sleeper.js");
const menuSrc = readRepoFile("src", "js", "28w-tab-sleeper-menu.js");

const COLORS = "lume.toolbar.manual-colors";
const WHITELIST = "lume.sleeper.whitelist";

// One window's copy of the code; windows share `prefs`, as they do in the browser
function openWindow(prefs, { isPrivate = false, tabs = [] } = {}) {
  const code = [
    extractSection(coreSrc, "  const inPrivateWindow =", "  const visitsKept ="),
    extractFunction(coreSrc, "saveChosenSites"),
    extractSection(colourSrc, "  const MANUAL_COLORS_PREF =", "  function manualSiteColor("),
    extractFunction(colourSrc, "setManualSiteColor"),
    'const PREF = "lume.sleeper.";',
    extractFunction(sleeperSrc, "normalizeWhitelistRule"),
    extractFunction(sleeperSrc, "parseWhitelistRules"),
    extractFunction(sleeperSrc, "matchWhitelistRules"),
    extractFunction(sleeperSrc, "updateWhitelistString"),
    extractFunction(sleeperSrc, "toggleWhitelist"),
    extractSection(menuSrc, "    const whitelistChange =", "    const updateLabel ="),
    "Object.assign(globalThis, { whitelistChange, whitelistLabel });",
  ].join("\n");
  const findWhitelistMatch = (site) => ctx.matchWhitelistRules(site, ctx.parseWhitelistRules(prefs.get(WHITELIST) ?? ""));
  const ctx = runInVm(code, {
    URL,
    window: { PrivateBrowsingUtils: { isWindowPrivate: () => isPrivate } },
    Services: {
      prefs: {
        getStringPref: (name, fallback) => prefs.get(name) ?? fallback,
        setStringPref: (name, value) => prefs.set(name, value),
      },
    },
    noteError: (_what, err) => { throw err; },
    stringPref: (name) => prefs.get(`lume.sleeper.${name}`) ?? "",
    findWhitelistMatch,
    whitelistCache: null,
    contextTabs: () => tabs,
    tabSleeper: { hostnameOf: (tab) => tab, whitelistMatch: findWhitelistMatch },
  });
  return ctx;
}
const colorsIn = (prefs) => JSON.parse(prefs.get(COLORS) ?? "{}");

describe("sites chosen by hand in a private window", () => {
  test("a toolbar colour is used there but never saved, not even by a later reset", () => {
    const prefs = new Map([[COLORS, '{"old.test":"1,2,3"}']]);
    const win = openWindow(prefs, { isPrivate: true });
    win.setManualSiteColor("secret.test", [9, 9, 9]);
    assert.equal(win.loadManualColors()["secret.test"], "9,9,9");
    assert.deepEqual(colorsIn(prefs), { "old.test": "1,2,3" });
    win.setManualSiteColor("old.test", null);
    assert.deepEqual(colorsIn(prefs), {});
    assert.equal(win.loadManualColors()["secret.test"], "9,9,9");
  });

  test("a toolbar colour is saved and reset as ever in a normal window", () => {
    const prefs = new Map();
    const win = openWindow(prefs);
    win.setManualSiteColor("a.test", [1, 2, 3]);
    assert.deepEqual(colorsIn(prefs), { "a.test": "1,2,3" });
    win.setManualSiteColor("a.test", null);
    assert.deepEqual(colorsIn(prefs), {});
  });

  test("the whitelist takes sites out there, but never in", () => {
    const prefs = new Map([[WHITELIST, "old.test"]]);
    const win = openWindow(prefs, { isPrivate: true });
    win.toggleWhitelist("secret.test");
    assert.equal(prefs.get(WHITELIST), "old.test");
    win.toggleWhitelist("old.test");
    assert.equal(prefs.get(WHITELIST), "");

    const normal = openWindow(prefs);
    normal.toggleWhitelist("a.test");
    assert.equal(prefs.get(WHITELIST), "a.test");
  });

  test("the whitelist's menu item says what it can do", () => {
    const label = (tabs, isPrivate, list = "old.test, *.wild.test") => {
      const win = openWindow(new Map([[WHITELIST, list]]), { isPrivate, tabs });
      const change = win.whitelistChange();
      return [win.whitelistLabel(change), !!(change.add.length || change.remove.length)];
    };
    assert.deepEqual(label(["secret.test"], true), ["Whitelist Domain (not in a private window)", false]);
    assert.deepEqual(label(["old.test"], true), ["Remove old.test from Whitelist", true]);
    assert.deepEqual(label(["secret.test", "old.test"], true), ["Remove old.test from Whitelist", true]);
    assert.deepEqual(label(["secret.test", "a.wild.test"], true), ["Whitelisted by *.wild.test", false]);
    assert.deepEqual(label(["secret.test"], false), ["Whitelist secret.test", true]);
  });
});
