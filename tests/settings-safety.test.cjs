const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractSection, extractFunction, runInVm } = require("./_helpers.cjs");

const settingsSrc = readRepoFile("src", "js", "28u-settings-page.js");
const conditionsSrc = readRepoFile("src", "js", "28n-settings-conditions.js");
const sleeperSrc = readRepoFile("src", "js", "28v-tab-sleeper.js");

function makeSettingsContext({ handledModels = new Set(), prefs = new Map() } = {}) {
  const written = [];
  const Services = {
    prefs: {
      getBoolPref: (k, d) => (prefs.has(k) ? Boolean(prefs.get(k)) : d),
      getIntPref: (k, d) => (prefs.has(k) ? Number(prefs.get(k)) : d),
      getStringPref: (k, d) => (prefs.has(k) ? String(prefs.get(k)) : d),
      setBoolPref: (k, v) => {
        prefs.set(k, v);
        written.push(["bool", k, v]);
      },
      setStringPref: (k, v) => {
        prefs.set(k, v);
        written.push(["string", k, v]);
      },
    },
  };
  const sleeperHelpers = runInVm(extractFunction(sleeperSrc, "normalizeWhitelistRule"), { URL });
  const code = [
    extractFunction(settingsSrc, "writeSetting"),
    extractSection(settingsSrc, "  const CSS_BREAKING =", "  // (wherever it's set from:"),
  ].join("\n");
  const ctx = runInVm(code, {
    Services,
    window: { lumeTidyModels: { handles: (prop) => handledModels.has(prop) } },
    tabSleeper: { siteOf: (item) => sleeperHelpers.normalizeWhitelistRule(item)?.raw || "" },
  });
  return { ...ctx, written, prefs };
}

describe("cssSafe", () => {
  test("percent-encodes CSS-breaking characters in scalar strings", () => {
    const { cssSafe } = makeSettingsContext();
    const entry = { type: "string" };
    assert.equal(cssSafe(entry, "  https://api.example.com/v1  "), "https://api.example.com/v1");
    assert.equal(
      cssSafe(entry, "a;b}c{d\"e'f\\g(h)i/*j"),
      "a%3Bb%7Dc%7Bd%22e%27f%5Cg%28h%29i/%2Aj"
    );
    // Clean scalar values remain untouched after trim
    assert.equal(cssSafe(entry, "30"), "30");
  });

  test("sanitizes list entries and drops pure CSS-injection payloads", () => {
    const { cssSafe } = makeSettingsContext();
    const entry = { type: "string", input: "list" };
    // Clean lists are returned as-is
    const clean = "github.com, *.notion.so, example.org";
    assert.equal(cssSafe(entry, clean), clean);
    // /* triggers CSS_BREAKING, so github.com/* is narrowed to its host
    assert.equal(cssSafe(entry, "github.com/*"), "github.com");
    // Pure CSS breakout payloads are dropped; valid sites survive
    assert.equal(
      cssSafe(entry, "github.com, } * { display: none; }, /*comment*/, url(https://evil.test), *.notion.so"),
      "github.com, *.notion.so"
    );
    assert.equal(
      cssSafe(entry, "https://example.com/path;color:red\nfoo.bar"),
      "example.com, foo.bar"
    );
    assert.equal(cssSafe(entry, "};background:url(evil)"), "");
  });
});

describe("writeSetting", () => {
  const list = [
    { type: "separator", label: "General", property: "lume.sep" },
    { type: "checkbox", property: "lume.flag", defaultValue: false },
    {
      type: "dropdown",
      property: "lume.mode",
      defaultValue: "a",
      options: [{ value: "a" }, { value: "b" }],
    },
    {
      type: "dropdown",
      property: "extensions.downloads.openai_model",
      defaultValue: "gpt-6-luna",
      options: [{ value: "gpt-6-luna" }],
    },
    { type: "string", property: "lume.text", defaultValue: "" },
    { type: "string", property: "lume.list", input: "list", defaultValue: "" },
  ];

  test("writes valid values and rejects unknown properties, separators, and wrong types", () => {
    const { writeSetting, written } = makeSettingsContext();
    writeSetting(list, "lume.flag", true);
    writeSetting(list, "lume.mode", "b");
    writeSetting(list, "lume.text", "hello");
    writeSetting(list, "lume.unknown", "nope");
    writeSetting(list, "lume.sep", "nope");
    writeSetting(list, "lume.flag", "true");
    writeSetting(list, "lume.mode", "c");
    writeSetting(list, "lume.text", 42);

    assert.deepEqual(written, [
      ["bool", "lume.flag", true],
      ["string", "lume.mode", "b"],
      ["string", "lume.text", "hello"],
    ]);
  });

  test("enforces length limits on scalar and list string settings", () => {
    const { writeSetting, written } = makeSettingsContext();
    writeSetting(list, "lume.text", "a".repeat(4096));
    writeSetting(list, "lume.text", "a".repeat(4097));
    writeSetting(list, "lume.list", "a".repeat(65536));
    writeSetting(list, "lume.list", "a".repeat(65537));

    assert.equal(written.length, 2);
    assert.equal(written[0][1], "lume.text");
    assert.equal(written[0][2].length, 4096);
    assert.equal(written[1][1], "lume.list");
    assert.equal(written[1][2].length, 65536);
  });

  test("allows live AI model IDs only for handled model dropdowns matching the safe regex", () => {
    const { writeSetting, written } = makeSettingsContext({
      handledModels: new Set(["extensions.downloads.openai_model"]),
    });
    writeSetting(list, "extensions.downloads.openai_model", "openai/gpt-6-luna:free");
    writeSetting(list, "extensions.downloads.openai_model", "bad model with spaces");
    writeSetting(list, "extensions.downloads.openai_model", "bad;model");
    writeSetting(list, "extensions.downloads.openai_model", "m".repeat(201));
    writeSetting(list, "lume.mode", "custom-model");

    assert.deepEqual(written, [["string", "extensions.downloads.openai_model", "openai/gpt-6-luna:free"]]);
  });
});

describe("settings condition evaluator (holds)", () => {
  function makeHolds(prefsObj = {}, defaultsObj = {}) {
    const defaults = new Map(Object.entries(defaultsObj));
    const Services = {
      prefs: {
        getBoolPref: (k, d) => (Object.hasOwn(prefsObj, k) ? Boolean(prefsObj[k]) : d),
        getIntPref: (k, d) => (Object.hasOwn(prefsObj, k) ? Number(prefsObj[k]) : d),
        getStringPref: (k, d) => (Object.hasOwn(prefsObj, k) ? String(prefsObj[k]) : d),
      },
    };
    const code = extractSection(conditionsSrc, "    const prefValue =", "    const keyInput =");
    return runInVm(code + "\nthis.holds = holds;", { Services, defaults }).holds;
  }

  test("evaluates if, not, OR (default), AND, and defaults fallback", () => {
    const holds = makeHolds(
      { a: true, b: false, mode: "openai" },
      { fallbackOn: true, count: 5 }
    );
    assert.equal(holds({ if: { property: "a", value: true } }), true);
    assert.equal(holds({ not: { property: "a", value: true } }), false);
    assert.equal(holds({ not: { property: "b", value: true } }), true);
    assert.equal(holds([{ if: { property: "a", value: false } }, { if: { property: "b", value: false } }], "OR"), true);
    assert.equal(holds([{ if: { property: "a", value: true } }, { if: { property: "b", value: true } }], "AND"), false);
    assert.equal(holds({ if: { property: "fallbackOn", value: true } }), true);
    assert.equal(holds({ if: { property: "count", value: 5 } }), true);
  });

  test("evaluates nested condition groups", () => {
    const holds = makeHolds({ enabled: true, provider: "ollama", flag: false });
    const nested = [
      { if: { property: "enabled", value: true } },
      {
        operator: "OR",
        conditions: [
          { if: { property: "provider", value: "ollama" } },
          { if: { property: "flag", value: true } },
        ],
      },
    ];
    assert.equal(holds(nested, "AND"), true);
    assert.equal(holds([{ conditions: [{ if: { property: "flag", value: true } }], operator: "AND" }], "AND"), false);
  });
});
