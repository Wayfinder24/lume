const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "..", "src", "js", "28v-tab-sleeper.js"), "utf8");
function section(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first, `Missing source section: ${start}`);
  return source.slice(first, last);
}

function probes(shim, ui) {
  const context = { getDevToolsShim: () => shim, getWebRTCUI: () => ui, reportOnce() {} };
  vm.createContext(context);
  vm.runInContext(
    section("    function hasDevToolsOpen(", "    // In Zen, gBrowser.tabs") +
      section("    function inspectDialogManager(", "    const TIMEOUT_SENTINEL"),
    context
  );
  return context;
}

test("DevTools only permits discard for recognized closed state", () => {
  assert.equal(probes(null).hasDevToolsOpen({}), null);
  assert.equal(probes({ isInitialized: () => false }).hasDevToolsOpen({}), false);
  assert.equal(probes({ isInitialized: () => true, hasToolboxForTab: () => false }).hasDevToolsOpen({}), false);
  assert.equal(probes({ isInitialized: () => true, hasToolboxForTab: () => true }).hasDevToolsOpen({}), true);
  assert.equal(probes({ isInitialized: () => true, hasToolboxForTab: () => undefined }).hasDevToolsOpen({}), null);
  assert.equal(probes({ isInitialized() { throw Error("unavailable"); } }).hasDevToolsOpen({}), null);
});

test("WebRTC requires both probes to report no activity", () => {
  const tab = value => ({ linkedBrowser: { browsingContext: { currentWindowGlobal: { hasActivePeerConnections: () => value } } } });
  assert.equal(probes(null, { browserHasStreams: () => false }).hasActiveWebRTC(tab(false)), false);
  assert.equal(probes(null, { browserHasStreams: () => false }).hasActiveWebRTC(tab(true)), true);
  assert.equal(probes(null, { browserHasStreams: () => true }).hasActiveWebRTC(tab(false)), true);
  assert.equal(probes(null, null).hasActiveWebRTC(tab(false)), null);
  assert.equal(probes(null, { browserHasStreams() { throw Error("unavailable"); } }).hasActiveWebRTC(tab(false)), null);
});

test("dialog managers that exist must be recognized and closed", () => {
  const { hasOpenTabDialogs } = probes();
  const box = (a, b) => ({ tabDialogBox: { _tabDialogManager: a, _contentDialogManager: b } });
  assert.equal(hasOpenTabDialogs(box({ hasDialogs: false }, { _dialogs: [] })), false);
  assert.equal(hasOpenTabDialogs(box({ hasDialogs: false }, { _dialogs: [{}] })), true);
  assert.equal(hasOpenTabDialogs(box({ hasDialogs: false }, {})), null);
  assert.equal(hasOpenTabDialogs(box({}, { hasDialogs: false })), null);
  assert.equal(hasOpenTabDialogs(box(undefined, undefined)), null);
  // Firefox makes the box with the first dialog, and its content manager with the first page alert
  assert.equal(hasOpenTabDialogs({}), false);
  assert.equal(hasOpenTabDialogs(box({ hasDialogs: false }, undefined)), false);
  assert.equal(hasOpenTabDialogs(box({ hasDialogs: true }, undefined)), true);
  assert.equal(hasOpenTabDialogs({ get tabDialogBox() { throw Error("unavailable"); } }), null);
});

test("discard rechecks split membership after flushing and honors force-discard", async () => {
  const tabs = [{ linkedBrowser: {}, isConnected: true }, { linkedBrowser: {}, isConnected: true }];
  const unit = { tabs, primaryTab: tabs[0] };
  let discarded = 0;
  let dialog = false;
  let current = tabs;
  let afterFlush = () => {};
  const context = {
    run: 1, prefVersion: 0, FLUSH_TIMEOUT_MS: 100, TIMEOUT_SENTINEL: Symbol(),
    window: {}, Date, WeakMap, splitUnloadStarted: new WeakMap(), debug() {}, reportOnce() {}, backOff() {},
    hasOpenTabDialogs: () => dialog,
    withTimeout: promise => promise,
    canUnloadQuietly: async () => true,
    otherWindows: () => [],
    evaluateUnit: () => ({ tabs: current, eligible: true, countedSize: 0 }),
    countLoadedForMinimum: () => 0,
    gBrowser: {
      prepareDiscardBrowser: async () => { afterFlush(); },
      discardBrowser: () => { discarded++; return true; },
    },
  };
  vm.createContext(context);
  vm.runInContext(section("    async function discardUnit(", "    async function sweep("), context);
  const config = { forceDiscard: false, prefVersion: 0 };
  dialog = null;
  await context.discardUnit(unit, {}, 0, config);
  assert.equal(discarded, 0);
  dialog = false;
  afterFlush = () => { dialog = null; };
  await context.discardUnit(unit, {}, 0, config);
  assert.equal(discarded, 0);
  afterFlush = () => {};
  dialog = false;
  current = [...tabs, { linkedBrowser: {}, isConnected: true }];
  await context.discardUnit(unit, {}, 0, config);
  assert.equal(discarded, 0);
  current = tabs;
  dialog = null;
  await context.discardUnit(unit, {}, 0, { ...config, forceDiscard: true });
  assert.equal(discarded, 1);
});
