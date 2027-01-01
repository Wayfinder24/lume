const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractFunction, runInVm } = require("./_helpers.cjs");

const src = readRepoFile("src", "js", "28v-tab-sleeper.js");

function makeSleeperContext(overrides = {}) {
  const lastActive = overrides.lastActive || new WeakMap();
  const declinedUntil = overrides.declinedUntil || new WeakMap();
  const code = [
    extractFunction(src, "currentSpec"),
    extractFunction(src, "hostnameFromSpec"),
    extractFunction(src, "hostnameFor"),
    extractFunction(src, "normalizeWhitelistRule"),
    extractFunction(src, "parseWhitelistRules"),
    extractFunction(src, "matchWhitelistRules"),
    extractFunction(src, "updateWhitelistString"),
    extractFunction(src, "workspaceIdFor"),
    extractFunction(src, "isLocalBackgroundWorkspace"),
    extractFunction(src, "isBackgroundWorkspace"),
    extractFunction(src, "getLastActiveTimestamp"),
    extractFunction(src, "isDeclinedOnCooldown"),
    extractFunction(src, "formatDuration"),
    extractFunction(src, "adjustTimestampsForSleepGap"),
    extractFunction(src, "evaluateTab"),
    extractFunction(src, "evaluateUnit"),
  ].join("\n");

  const defaultGlobals = {
    URL,
    WeakMap,
    Set,
    Math,
    Number,
    String,
    Boolean,
    Array,
    lastActive,
    declinedUntil,
    lastTickAt: 0,
    gapIntervalMs: 60_000,
    activeIntervalMs: 60_000,
    window: { gZenWorkspaces: { activeWorkspace: "ws-1" } },
    gBrowser: { selectedTab: null },
    getTabCopies: () => [],
    isPlaceholderOrGlance: () => false,
    isLoaded: (tab) => tab.loaded !== false,
    touchTab: (tab, now) => lastActive.set(tab, now),
    isProtectedTab: (tab) => Boolean(tab.protected),
    isEssential: (tab) => Boolean(tab.essential),
    isPlainPinned: (tab) => Boolean(tab.pinned),
    splitGroup: (tab) => tab.splitGroup || null,
    splitGroupTabs: (tab) => tab.splitMembers || [tab],
    hasActiveWebRTC: (tab) => (tab.webrtc === undefined ? false : tab.webrtc),
    hasDevToolsOpen: (tab) => (tab.devtools === undefined ? false : tab.devtools),
    otherWindows: () => [],
    findWhitelistMatch: (host, compiled) => defaultGlobals._match(host, compiled?.ownRules || []),
    countLoadedForMinimum: (tabs) => tabs.filter((t) => t.loaded !== false && !t.essential && !t.pinned).length,
    reportOnce() {},
    debug() {},
    readEvalConfig: () => ({
      prefVersion: 0,
      protectEssentials: true,
      protectPinned: true,
      protectMultiselected: true,
      protectMedia: true,
      protectDevtools: true,
      protectSynced: false,
      persistProtection: true,
      backgroundEnabled: true,
      activeTimeout: 30,
      backgroundTimeout: 10,
      forceDiscard: false,
      whitelist: { ownRules: [] },
    }),
  };

  const ctx = runInVm(code, { ...defaultGlobals, ...overrides });
  defaultGlobals._match = ctx.matchWhitelistRules;
  if (!overrides.findWhitelistMatch) {
    ctx.findWhitelistMatch = (host, compiled) => ctx.matchWhitelistRules(host, compiled?.ownRules || []);
  }
  return ctx;
}

describe("hostnameFromSpec", () => {
  test("accepts http/https and rejects internal or unsupported schemes", () => {
    const { hostnameFromSpec } = makeSleeperContext();
    assert.equal(hostnameFromSpec("https://GitHub.com./Wayfinder24/lume"), "github.com");
    assert.equal(hostnameFromSpec("http://example.com:8080/a"), "example.com");
    for (const bad of [
      "",
      "not a url",
      "about:blank",
      "chrome://browser/content/browser.xhtml",
      "moz-extension://abc/page.html",
      "view-source:https://example.com",
      "file:///tmp/a.html",
      "data:text/html,hi",
      "blob:https://example.com/123",
      "javascript:alert(1)",
    ]) {
      assert.equal(hostnameFromSpec(bad), null, `Expected null for ${bad}`);
    }
  });
});

describe("whitelist parsing, matching, and updating", () => {
  test("normalizes URLs, wildcards, paths, trailing dots, and bare IPv6", () => {
    const { normalizeWhitelistRule, parseWhitelistRules, matchWhitelistRules, updateWhitelistString } =
      makeSleeperContext();
    assert.deepEqual({ ...normalizeWhitelistRule("https://GitHub.com/user/repo") }, {
      raw: "github.com",
      isWildcard: false,
      base: "github.com",
    });
    assert.deepEqual({ ...normalizeWhitelistRule("*://*.notion.so/*") }, {
      raw: "*.notion.so",
      isWildcard: true,
      base: "notion.so",
    });
    assert.deepEqual({ ...normalizeWhitelistRule("github.com/*") }, {
      raw: "github.com",
      isWildcard: false,
      base: "github.com",
    });
    assert.equal(normalizeWhitelistRule("::1")?.raw, "[::1]");
    assert.equal(normalizeWhitelistRule("fe80::1")?.raw, "[fe80::1]");
    assert.equal(normalizeWhitelistRule("*"), null);
    assert.equal(normalizeWhitelistRule("foo*bar.com"), null);

    const rules = parseWhitelistRules("github.com, github.com\n*.notion.so, invalid *");
    assert.equal(rules.length, 2);
    assert.ok(matchWhitelistRules("github.com", rules));
    assert.equal(matchWhitelistRules("gist.github.com", rules), null);
    assert.ok(matchWhitelistRules("app.notion.so", rules));
    assert.ok(matchWhitelistRules("a.b.notion.so", rules));
    assert.equal(matchWhitelistRules("notion.so", rules), null);
    assert.equal(matchWhitelistRules("evilnotion.so", rules), null);

    assert.equal(updateWhitelistString("github.com", "notion.so", "add"), "github.com, notion.so");
    assert.equal(updateWhitelistString("github.com, notion.so", "GITHUB.COM.", "add"), "github.com, notion.so");
    assert.equal(updateWhitelistString("github.com, notion.so", "github.com", "remove"), "notion.so");
  });
});

describe("formatDuration, cooldowns, and OS-sleep gap", () => {
  test("formats durations and clears expired or navigated decline cooldowns", () => {
    const declinedUntil = new WeakMap();
    const { formatDuration, isDeclinedOnCooldown } = makeSleeperContext({ declinedUntil });
    assert.equal(formatDuration(Infinity), "∞");
    assert.equal(formatDuration(30_000), "<1m");
    assert.equal(formatDuration(120_000), "2m");
    assert.equal(formatDuration(3_600_000), "1h");
    assert.equal(formatDuration(5_400_000), "1h 30m");

    const tab = { linkedBrowser: { currentURI: { spec: "https://example.com" } } };
    declinedUntil.set(tab, { until: 1000, spec: "https://example.com" });
    assert.equal(isDeclinedOnCooldown(tab, 500), true);
    assert.equal(isDeclinedOnCooldown(tab, 1000), false);

    declinedUntil.set(tab, { until: 5000, spec: "https://other.example" });
    assert.equal(isDeclinedOnCooldown(tab, 500), false);
    assert.equal(declinedUntil.has(tab), false);
  });

  test("adjustTimestampsForSleepGap shifts loaded tabs across OS sleep but not on normal ticks", () => {
    const lastActive = new WeakMap();
    const ctx = makeSleeperContext({ lastActive });
    const loaded = { loaded: true, lumeSleeperLastActive: 10_000 };
    const unloaded = { loaded: false };
    lastActive.set(loaded, 10_000);
    lastActive.set(unloaded, 10_000);

    // First tick sets baseline
    ctx.adjustTimestampsForSleepGap([loaded, unloaded], 100_000, 60_000);
    assert.equal(lastActive.get(loaded), 10_000);

    // Normal 60s tick: no shift
    ctx.adjustTimestampsForSleepGap([loaded, unloaded], 160_000, 60_000);
    assert.equal(lastActive.get(loaded), 10_000);

    // 30-minute sleep jump: shifted by (1_800_000 - 60_000) = 1_740_000
    const wakeAt = 160_000 + 1_800_000;
    ctx.adjustTimestampsForSleepGap([loaded, unloaded], wakeAt, 60_000);
    assert.equal(lastActive.get(loaded), 10_000 + 1_740_000);
    assert.equal(loaded.lumeSleeperLastActive, 10_000 + 1_740_000);
    assert.equal(lastActive.get(unloaded), 10_000);
  });
});

describe("evaluateTab and evaluateUnit", () => {
  const makeTab = (over = {}) => ({
    loaded: true,
    selected: false,
    lastAccessed: 0,
    linkedBrowser: { currentURI: { spec: "https://example.com/page" }, isRemoteBrowser: true },
    hasAttribute: (attr) => Boolean(over.attrs?.[attr]),
    getAttribute: (attr) => over.getAttrs?.[attr] ?? null,
    ...over,
  });

  test("enforces protections, timeouts, whitelist, and protectSynced", () => {
    const now = 60 * 60_000; // 60m
    const ctx = makeSleeperContext({
      getTabCopies: (tab) => (tab.copies || []),
    });
    const baseCfg = {
      ...ctx.readEvalConfig(),
      whitelist: { ownRules: ctx.parseWhitelistRules("keep.example") },
    };

    assert.equal(ctx.evaluateTab(makeTab({ selected: true }), now, {}, baseCfg).reason, "selected");
    assert.equal(
      ctx.evaluateTab(makeTab({ copies: [{ selected: true }] }), now, {}, baseCfg).reason,
      "selected in another window"
    );
    assert.equal(ctx.evaluateTab(makeTab({ attrs: { busy: true } }), now, {}, baseCfg).reason, "loading");
    assert.equal(ctx.evaluateTab(makeTab({ protected: true }), now, {}, baseCfg).reason, "protected");
    assert.equal(ctx.evaluateTab(makeTab({ undiscardable: true }), now, {}, baseCfg).reason, "not discardable");
    assert.equal(ctx.evaluateTab(makeTab({ essential: true }), now, {}, baseCfg).reason, "essential");
    assert.equal(ctx.evaluateTab(makeTab({ pinned: true }), now, {}, baseCfg).reason, "pinned");
    assert.equal(ctx.evaluateTab(makeTab({ webrtc: null }), now, {}, baseCfg).reason, "media or sharing");
    assert.equal(ctx.evaluateTab(makeTab({ devtools: null }), now, {}, baseCfg).reason, "devtools open");
    assert.equal(
      ctx.evaluateTab(makeTab({ copies: [{}] }), now, {}, { ...baseCfg, protectSynced: true }).reason,
      "synced across windows"
    );
    assert.equal(
      ctx.evaluateTab(makeTab({ linkedBrowser: { currentURI: { spec: "about:config" } } }), now, {}, baseCfg).reason,
      "internal or unsupported URL"
    );
    assert.equal(
      ctx.evaluateTab(makeTab({ linkedBrowser: { currentURI: { spec: "https://keep.example/x" } } }), now, {}, baseCfg)
        .reason,
      "whitelisted"
    );
    // Timeout disabled (0m)
    assert.equal(
      ctx.evaluateTab(makeTab({ lastAccessed: 1 }), now, {}, { ...baseCfg, activeTimeout: 0 }).reason,
      "timeout disabled"
    );
    // Not idle long enough (10m idle < 30m active timeout)
    assert.equal(
      ctx.evaluateTab(makeTab({ lastAccessed: now - 10 * 60_000 }), now, {}, baseCfg).reason,
      "not idle long enough"
    );
    // Eligible after 35m in active workspace
    assert.equal(
      ctx.evaluateTab(makeTab({ lastAccessed: now - 35 * 60_000 }), now, {}, baseCfg).eligible,
      true
    );
    // Background workspace: eligible after 15m (>10m), rejected if background disabled or activeWorkspaceOnly
    const bgTab = makeTab({ lastAccessed: now - 15 * 60_000, getAttrs: { "zen-workspace-id": "ws-2" } });
    assert.equal(ctx.evaluateTab(bgTab, now, {}, baseCfg).eligible, true);
    assert.equal(
      ctx.evaluateTab(bgTab, now, {}, { ...baseCfg, backgroundEnabled: false }).reason,
      "background workspaces disabled"
    );
    assert.equal(
      ctx.evaluateTab(bgTab, now, { activeWorkspaceOnly: true }, baseCfg).reason,
      "other workspace"
    );
  });

  test("evaluateUnit treats split views atomically and uses the newest idle timestamp", () => {
    const now = 60 * 60_000;
    const ctx = makeSleeperContext();
    const cfg = { ...ctx.readEvalConfig(), protectMultiselected: false };
    const paneA = makeTab({ lastAccessed: now - 50 * 60_000 });
    const paneB = makeTab({ lastAccessed: now - 40 * 60_000, protected: true });
    paneA.splitMembers = [paneA, paneB];
    paneB.splitMembers = [paneA, paneB];

    const blocked = ctx.evaluateUnit(paneA, now, {}, cfg);
    assert.equal(blocked.eligible, false);
    assert.match(blocked.reason, /split with a tab that must stay loaded/);

    paneB.protected = false;
    const allowed = ctx.evaluateUnit(paneA, now, {}, cfg);
    assert.equal(allowed.eligible, true);
    assert.equal(allowed.lastActive, paneB.lastAccessed);
    assert.equal(allowed.countedSize, 2);
  });
});
