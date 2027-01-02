const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { ROOT, readRepoFile, extractSection } = require("./_helpers.cjs");

const theme = JSON.parse(readRepoFile("theme.json"));
const prefs = JSON.parse(readRepoFile("preferences.json"));
const EXTERNAL_PREFS = new Set(["zen.view.compact.hide-toolbar"]);

describe("theme.json invariants", () => {
  test("contains valid SemVer without leading zeroes, ISO updatedAt, and existing referenced files", () => {
    for (const key of ["id", "name", "description", "author", "version", "updatedAt", "preferences", "style", "scripts"]) {
      assert.ok(theme[key], `Missing theme.json field: ${key}`);
    }
    assert.match(theme.version, /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/);
    assert.ok(!Number.isNaN(Date.parse(theme.updatedAt)), `Invalid updatedAt: ${theme.updatedAt}`);
    assert.ok(fs.existsSync(path.join(ROOT, theme.style.chrome)), `Missing ${theme.style.chrome}`);
    assert.ok(fs.existsSync(path.join(ROOT, theme.preferences)), `Missing ${theme.preferences}`);
    for (const script of Object.keys(theme.scripts)) {
      assert.ok(fs.existsSync(path.join(ROOT, script)), `Missing script ${script}`);
    }
  });
});

describe("preferences.json schema and cross-file parity", () => {
  const settings = prefs.filter((p) => p.type !== "separator");
  const propSet = new Set(settings.map((p) => p.property));

  test("has unique properties, valid types, matching defaults, and resolvable conditions", () => {
    const seen = new Set();
    for (const entry of settings) {
      assert.ok(entry.property, `Setting missing property: ${JSON.stringify(entry)}`);
      assert.ok(!seen.has(entry.property), `Duplicate property: ${entry.property}`);
      seen.add(entry.property);
      assert.ok(["checkbox", "dropdown", "string"].includes(entry.type), `Unexpected type ${entry.type} for ${entry.property}`);
      if (entry.type === "checkbox") {
        assert.equal(typeof entry.defaultValue, "boolean", `Expected boolean default for ${entry.property}`);
      } else {
        assert.equal(typeof entry.defaultValue, "string", `Expected string default for ${entry.property}`);
      }
      if (entry.type === "dropdown") {
        assert.ok(Array.isArray(entry.options) && entry.options.length > 0, `Empty options for ${entry.property}`);
        const values = entry.options.map((o) => o.value);
        assert.equal(new Set(values).size, values.length, `Duplicate option values in ${entry.property}`);
        assert.ok(values.includes(entry.defaultValue), `defaultValue ${entry.defaultValue} not in options for ${entry.property}`);
      }
    }

    const walk = (conds, owner) => {
      for (const cond of [conds || []].flat()) {
        const ref = cond.if || cond.not;
        if (ref?.property) {
          assert.ok(
            propSet.has(ref.property) || EXTERNAL_PREFS.has(ref.property),
            `Unknown condition property ${ref.property} referenced by ${owner}`
          );
        }
        if (cond.conditions) walk(cond.conditions, owner);
      }
    };
    for (const entry of prefs) {
      walk(entry.conditions, entry.property || entry.id);
    }
  });

  test("SETTING_NAMES in 28u-settings-page.js matches preferences.json properties", () => {
    const settingsJs = readRepoFile("src", "js", "28u-settings-page.js");
    const block = extractSection(settingsJs, "  const SETTING_NAMES = {", "  };");
    const keys = [...block.matchAll(/"([a-z0-9._-]+)":\s*\[/g)].map((m) => m[1]);
    assert.ok(keys.length > 50, "Expected to find SETTING_NAMES entries");
    for (const key of keys) {
      assert.ok(propSet.has(key), `SETTING_NAMES key not in preferences.json: ${key}`);
    }
  });

  // (a stylesheet reads an unset setting as off: -moz-pref() knows nothing of preferences.json)
  test("default-on settings read by a stylesheet are set to on at startup", () => {
    const css = fs
      .readdirSync(path.join(ROOT, "src", "css"))
      .map((file) => readRepoFile("src", "css", file))
      .join("\n");
    const read = new Set([...css.matchAll(/-moz-pref\("([^"]+)"\)/g)].map((match) => match[1]));
    const defaults = readRepoFile("src", "js", "15-zen-defaults.js");
    const options = readRepoFile("src", "js", "18-options.js");
    const onAtStart = new Set([
      ...[...defaults.matchAll(/\bset\("([^"]+)", true\)/g)].map((match) => match[1]),
      ...extractSection(options, "const LUME_OPTIONS = [", "];").match(/lume\.[\w.-]+/g),
      ...[...extractSection(options, "const FEATURES = [", "];").matchAll(/"([^"]+)"/g)].map((match) => `lume.features.${match[1]}`),
    ]);
    for (const { property, type, defaultValue } of settings) {
      if (type === "checkbox" && defaultValue && read.has(property)) {
        assert.ok(onAtStart.has(property), `${property} is on in preferences.json, but unset in a new install`);
      }
    }
  });

  test("LumeApiKeys NAMES in actors/LumeApiKeys.sys.mjs exist in preferences.json", () => {
    const actorSrc = readRepoFile("actors", "LumeApiKeys.sys.mjs");
    const block = extractSection(actorSrc, "const NAMES = {", "};");
    const keys = [...block.matchAll(/`\$\{PREFIX\}([a-z0-9._-]+)`/g)].map((m) => `extensions.downloads.${m[1]}`);
    assert.ok(keys.length >= 6, "Expected at least 6 API key mappings");
    for (const key of keys) {
      assert.ok(propSet.has(key), `LumeApiKeys key not in preferences.json: ${key}`);
    }
  });
});

describe("runtime-required files and Tabler icon pack integrity", () => {
  test("license, notice, and icon-pack files exist and are non-empty", () => {
    const required = [
      "LICENSE",
      "THIRD_PARTY_NOTICES.md",
      "LICENSES/Apache-2.0.txt",
      "LICENSES/libraries-dev-MIT.txt",
      "LICENSES/pip-tuck-away-MIT.txt",
      "icons/tabler-LICENSE",
      "icons/tabler-bundle.js",
      "icons/tabler-names.js",
      "icons/tabler-pack.js",
      "tidy-downloads/NOTICE.md",
    ];
    for (const rel of required) {
      const stat = fs.statSync(path.join(ROOT, rel));
      assert.ok(stat.size > 0, `File is empty: ${rel}`);
    }
  });

  test("icons/tabler-pack.js SHA-256 prefix matches icons/tabler-bundle.js JSON", () => {
    const packSrc = readRepoFile("icons", "tabler-pack.js");
    const packMatch = packSrc.match(/this\.LumeTablerPack\s*=\s*"([0-9a-f]{12})";/);
    assert.ok(packMatch, "Could not parse LumeTablerPack");

    const bundleSrc = readRepoFile("icons", "tabler-bundle.js");
    const eqIdx = bundleSrc.indexOf("this.LumeTablerBundle = ");
    assert.ok(eqIdx >= 0, "Could not find LumeTablerBundle assignment");
    const jsonStart = eqIdx + "this.LumeTablerBundle = ".length;
    const jsonEnd = bundleSrc.lastIndexOf(";");
    const json = bundleSrc.slice(jsonStart, jsonEnd);
    const actual = crypto.createHash("sha256").update(json, "utf8").digest("hex").slice(0, 12);
    assert.equal(actual, packMatch[1]);
  });
});
