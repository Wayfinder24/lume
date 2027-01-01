const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractFunction, runInVm } = require("./_helpers.cjs");

const sidebarPanelsSrc = readRepoFile("src", "js", "28h-sidebar-panels.js");
const SIDEBAR_BESIDE_PREF = "lume.sidebar-panels.beside";

function createStyle(onChange) {
  const props = new Map();
  const writes = [];
  const style = {
    writes,
    getPropertyValue(name) {
      return props.get(name)?.value || "";
    },
    getPropertyPriority(name) {
      return props.get(name)?.priority || "";
    },
    setProperty(name, value, priority = "") {
      const normalized = String(value);
      const prio = priority === "important" ? "important" : "";
      props.set(name, { value: normalized, priority: prio });
      writes.push(["set", name, normalized, prio]);
      onChange();
    },
    removeProperty(name) {
      const prev = props.get(name)?.value || "";
      props.delete(name);
      writes.push(["remove", name]);
      onChange();
      return prev;
    },
    get width() {
      return style.getPropertyValue("width");
    },
    set width(value) {
      if (value === "" || value == null) {
        style.removeProperty("width");
      } else {
        style.setProperty("width", value);
      }
    },
    get maxWidth() {
      return style.getPropertyValue("max-width");
    },
    set maxWidth(value) {
      if (value === "" || value == null) {
        style.removeProperty("max-width");
      } else {
        style.setProperty("max-width", value);
      }
    },
  };
  return style;
}

function createHarness({ initialBeside = true, initialPositionEnd = false, initialCardTransform = "" } = {}) {
  const observers = new Map();
  const prefs = new Map([[SIDEBAR_BESIDE_PREF, initialBeside]]);
  const prefListeners = new Map();
  const flags = new Map();

  function notify(target, attrName) {
    const list = observers.get(target);
    if (!list) return;
    for (const obs of list) {
      if (!obs.filter || obs.filter.includes(attrName)) {
        obs.cb([{ target, attributeName: attrName }]);
      }
    }
  }

  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
    }
    observe(target, options = {}) {
      const list = observers.get(target) || [];
      list.push({ cb: this.cb, filter: options.attributeFilter || null });
      observers.set(target, list);
    }
  }

  function createElement(id, initialAttrs = {}) {
    const attrs = new Map(Object.entries(initialAttrs));
    const el = {
      id,
      hidden: false,
      parentNode: null,
      children: [],
      style: null,
      hasAttribute(name) {
        return attrs.has(name);
      },
      getAttribute(name) {
        return attrs.has(name) ? attrs.get(name) : null;
      },
      setAttribute(name, value) {
        attrs.set(name, String(value));
        notify(el, name);
      },
      removeAttribute(name) {
        attrs.delete(name);
        notify(el, name);
      },
      getBoundingClientRect() {
        return { width: 240, height: 600, top: 0, left: 0, right: 240, bottom: 600 };
      },
      appendChild(child) {
        detach(child);
        child.parentNode = el;
        el.children.push(child);
        return child;
      },
      insertBefore(node, ref) {
        detach(node);
        node.parentNode = el;
        if (!ref) {
          el.children.push(node);
          return node;
        }
        const idx = el.children.indexOf(ref);
        if (idx >= 0) {
          el.children.splice(idx, 0, node);
        } else {
          el.children.push(node);
        }
        return node;
      },
      before(...nodes) {
        if (!el.parentNode) return;
        for (const node of nodes) {
          el.parentNode.insertBefore(node, el);
        }
      },
      after(...nodes) {
        if (!el.parentNode) return;
        let ref = el.nextSibling;
        for (const node of nodes) {
          el.parentNode.insertBefore(node, ref);
          ref = node.nextSibling;
        }
      },
      get nextSibling() {
        if (!el.parentNode) return null;
        const idx = el.parentNode.children.indexOf(el);
        return idx >= 0 && idx + 1 < el.parentNode.children.length ? el.parentNode.children[idx + 1] : null;
      },
      get previousElementSibling() {
        if (!el.parentNode) return null;
        const idx = el.parentNode.children.indexOf(el);
        return idx > 0 ? el.parentNode.children[idx - 1] : null;
      },
      get nextElementSibling() {
        return el.nextSibling;
      },
    };
    el.style = createStyle(() => notify(el, "style"));
    return el;
  }

  function detach(node) {
    if (!node.parentNode) return;
    const idx = node.parentNode.children.indexOf(node);
    if (idx >= 0) {
      node.parentNode.children.splice(idx, 1);
    }
    node.parentNode = null;
  }

  const root = createElement("root");
  const browser = createElement("browser");
  const card = createElement("zen-appcontent-wrapper");
  const home = createElement("tabbrowser-tabbox");
  const box = createElement("sidebar-box", initialPositionEnd ? { "sidebar-positionend": "" } : {});
  const splitter = createElement("sidebar-splitter", { resizebefore: "sibling", resizeafter: "none" });
  const tabpanels = createElement("tabbrowser-tabpanels");
  const gNavToolbox = createElement("navigator-toolbox");

  browser.appendChild(card);
  card.appendChild(home);
  home.appendChild(box);
  home.appendChild(splitter);
  home.appendChild(tabpanels);

  if (initialCardTransform) {
    card.style.setProperty("transform", initialCardTransform);
  }

  const byId = new Map([
    ["sidebar-box", box],
    ["sidebar-splitter", splitter],
    ["zen-appcontent-wrapper", card],
  ]);

  const Services = {
    prefs: {
      getBoolPref: (k, d) => (prefs.has(k) ? Boolean(prefs.get(k)) : d),
      getIntPref: (k, d) => (prefs.has(k) ? Number(prefs.get(k)) : d),
    },
  };

  function watchPrefs(names, fn) {
    for (const name of [names].flat()) {
      const list = prefListeners.get(name) || [];
      list.push(fn);
      prefListeners.set(name, list);
    }
  }

  function setBoolPref(name, value) {
    prefs.set(name, Boolean(value));
    for (const fn of prefListeners.get(name) || []) {
      fn();
    }
  }

  const code = [
    `const SIDEBAR_BESIDE_PREF = ${JSON.stringify(SIDEBAR_BESIDE_PREF)};`,
    extractFunction(sidebarPanelsSrc, "placeSidebarPanel"),
    "placeSidebarPanel();",
  ].join("\n");

  runInVm(code, {
    document: { getElementById: (id) => byId.get(id) || null },
    window: { SidebarController: null, gZenUIManager: null },
    Services,
    MutationObserver: FakeMutationObserver,
    gNavToolbox,
    root,
    setFlag: (name, on) => flags.set(name, Boolean(on)),
    watchPrefs,
    noteError: () => {},
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ maxWidth: "" }),
    setTimeout,
  });

  return { browser, card, home, box, splitter, flags, setBoolPref };
}

describe("placeSidebarPanel card slide syncing", () => {
  test("mirrors card transform onto box and splitter when beside, updates priority, clears on close, and skips unrelated style changes", () => {
    const { browser, card, box, splitter } = createHarness({ initialBeside: true });

    assert.equal(box.parentNode, browser);
    assert.equal(splitter.parentNode, browser);
    assert.equal(card.previousElementSibling, splitter);
    assert.equal(splitter.previousElementSibling, box);

    // Opening the Library slides the page right (pinned sidebar)
    card.style.setProperty("transform", "translateX(200px)");
    assert.equal(box.style.getPropertyValue("transform"), "translateX(200px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(200px)");

    // Compact mode / resize update with !important priority
    card.style.setProperty("transform", "translateX(380px)", "important");
    assert.equal(box.style.getPropertyValue("transform"), "translateX(380px)");
    assert.equal(box.style.getPropertyPriority("transform"), "important");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(380px)");
    assert.equal(splitter.style.getPropertyPriority("transform"), "important");

    // Unrelated style change on card must not cause redundant transform writes
    const boxWritesBefore = box.style.writes.length;
    const splitterWritesBefore = splitter.style.writes.length;
    card.style.setProperty("opacity", "0.95");
    assert.equal(box.style.writes.length, boxWritesBefore);
    assert.equal(splitter.style.writes.length, splitterWritesBefore);

    // Closing the Library removes the transform from card
    card.style.removeProperty("transform");
    assert.equal(box.style.getPropertyValue("transform"), "");
    assert.equal(splitter.style.getPropertyValue("transform"), "");
  });

  test("clears transform and stops mirroring when beside is toggled off, and re-applies immediately when toggled back on", () => {
    const { browser, card, home, box, splitter, setBoolPref } = createHarness({ initialBeside: true });

    card.style.setProperty("transform", "translateX(240px)");
    assert.equal(box.style.getPropertyValue("transform"), "translateX(240px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(240px)");

    // Disable beside: elements move back into home and transforms are cleared
    setBoolPref(SIDEBAR_BESIDE_PREF, false);
    assert.equal(box.parentNode, home);
    assert.equal(splitter.parentNode, home);
    assert.equal(box.style.getPropertyValue("transform"), "");
    assert.equal(splitter.style.getPropertyValue("transform"), "");

    // Further card transforms while nested must not be mirrored (no double translation)
    card.style.setProperty("transform", "translateX(180px)");
    assert.equal(box.style.getPropertyValue("transform"), "");
    assert.equal(splitter.style.getPropertyValue("transform"), "");

    // Re-enable beside while card is already transformed: mirrored immediately
    setBoolPref(SIDEBAR_BESIDE_PREF, true);
    assert.equal(box.parentNode, browser);
    assert.equal(splitter.parentNode, browser);
    assert.equal(box.style.getPropertyValue("transform"), "translateX(180px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(180px)");
  });

  test("keeps transform synced when sidebar-positionend moves the panel between left and right sides", () => {
    const { card, box, splitter } = createHarness({
      initialBeside: true,
      initialPositionEnd: false,
      initialCardTransform: "translateX(150px)",
    });

    assert.equal(card.previousElementSibling, splitter);
    assert.equal(splitter.previousElementSibling, box);
    assert.equal(box.style.getPropertyValue("transform"), "translateX(150px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(150px)");

    // Move panel to the right side while translated
    box.setAttribute("sidebar-positionend", "");
    assert.equal(card.nextElementSibling, splitter);
    assert.equal(splitter.nextElementSibling, box);
    assert.equal(box.style.getPropertyValue("transform"), "translateX(150px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(150px)");

    // Update transform on the right side (e.g., Library on right slides left)
    card.style.setProperty("transform", "translateX(-150px)");
    assert.equal(box.style.getPropertyValue("transform"), "translateX(-150px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(-150px)");

    // Move back to the left side while translated
    box.removeAttribute("sidebar-positionend");
    assert.equal(card.previousElementSibling, splitter);
    assert.equal(splitter.previousElementSibling, box);
    assert.equal(box.style.getPropertyValue("transform"), "translateX(-150px)");
    assert.equal(splitter.style.getPropertyValue("transform"), "translateX(-150px)");
  });
});
