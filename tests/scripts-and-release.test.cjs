const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { ROOT, readRepoFile, findSh } = require("./_helpers.cjs");

const sh = findSh();
const releaseScript = readRepoFile("scripts", "release.sh");

const FIXTURE_CHANGELOG = `# Changelog

## [Unreleased]

### Fixed

- Sample unreleased fix.

## [3.1.1] — 2026-12-31

### Fixed

- Previous fix.

[Unreleased]: https://github.com/Wayfinder24/lume/compare/v3.1.1...HEAD
[3.1.1]: https://github.com/Wayfinder24/lume/compare/v3.1.0...v3.1.1
`;

const FIXTURE_THEME = JSON.stringify(
  {
    id: "lume",
    version: "3.1.1",
    updatedAt: "2026-12-31T00:00:00Z",
  },
  null,
  2
) + "\n";

const PASSING_TEST = 'const { test } = require("node:test"); test("ok", () => {});\n';
const FAILING_TEST = 'const { test } = require("node:test"); test("bad", () => { throw new Error("bad"); });\n';

function withFixture({ changelog = FIXTURE_CHANGELOG, theme = FIXTURE_THEME, innerTest = PASSING_TEST } = {}, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lume-release-test-"));
  try {
    fs.mkdirSync(path.join(dir, "scripts"), { recursive: true });
    fs.mkdirSync(path.join(dir, "tests"), { recursive: true });
    fs.writeFileSync(path.join(dir, "scripts", "release.sh"), releaseScript, { encoding: "utf8", mode: 0o755 });
    fs.writeFileSync(path.join(dir, "scripts", "build.sh"), "#!/bin/sh\necho built >> built.txt\n", { encoding: "utf8", mode: 0o755 });
    fs.writeFileSync(path.join(dir, "tests", "stub.test.cjs"), innerTest, "utf8");
    fs.writeFileSync(path.join(dir, "CHANGELOG.md"), changelog, "utf8");
    fs.writeFileSync(path.join(dir, "theme.json"), theme, "utf8");
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// (node --test does nothing, and passes, when it finds it's inside another
// test run: without this variable the script's own test step really runs)
function runRelease(dir, version) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(sh, ["scripts/release.sh", version], { cwd: dir, encoding: "utf8", env });
}

describe("scripts/release.sh", () => {
  test("promotes [Unreleased], re-inserts fresh [Unreleased], updates compare links and theme.json", () => {
    withFixture({}, (dir) => {
      const res = runRelease(dir, "3.1.2");
      assert.equal(res.status, 0, res.stderr);
      assert.ok(fs.existsSync(path.join(dir, "built.txt")), "release.sh didn't run build.sh");

      const theme = JSON.parse(fs.readFileSync(path.join(dir, "theme.json"), "utf8"));
      assert.equal(theme.version, "3.1.2");
      assert.notEqual(theme.updatedAt, "2026-12-31T00:00:00Z");

      const ch = fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8");
      assert.match(ch, /^## \[Unreleased\]\r?\n\r?\n## \[3\.1\.2\] — \d{4}-\d{2}-\d{2}\r?\n/m);
      assert.match(ch, /^\[Unreleased\]: https:\/\/github\.com\/Wayfinder24\/lume\/compare\/v3\.1\.2\.\.\.HEAD$/m);
      assert.match(ch, /^\[3\.1\.2\]: https:\/\/github\.com\/Wayfinder24\/lume\/compare\/v3\.1\.1\.\.\.v3\.1\.2$/m);
    });
  });

  test("fails when the tests fail", () => {
    withFixture({ innerTest: FAILING_TEST }, (dir) => {
      const res = runRelease(dir, "3.1.2");
      assert.notEqual(res.status, 0);
      assert.doesNotMatch(res.stdout, /Lume 3\.1\.2, updated/);
    });
  });

  test("rejects leading zeroes, invalid SemVer, and duplicate version without mutating files", () => {
    for (const bad of ["01.0.0", "3.01.0", "3.1.02", "3.1", "v3.1.2", "3.1.1"]) {
      withFixture({}, (dir) => {
        const res = runRelease(dir, bad);
        assert.notEqual(res.status, 0, `Expected failure for version '${bad}'`);
        assert.equal(fs.readFileSync(path.join(dir, "theme.json"), "utf8"), FIXTURE_THEME);
        assert.equal(fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8"), FIXTURE_CHANGELOG);
      });
    }
  });

  test("rejects empty [Unreleased] section and missing compare link without mutating files", () => {
    const emptyUnreleased = FIXTURE_CHANGELOG.replace("### Fixed\n\n- Sample unreleased fix.\n\n", "");
    withFixture({ changelog: emptyUnreleased }, (dir) => {
      const res = runRelease(dir, "3.1.2");
      assert.notEqual(res.status, 0);
      assert.equal(fs.readFileSync(path.join(dir, "theme.json"), "utf8"), FIXTURE_THEME);
      assert.equal(fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8"), emptyUnreleased);
    });

    const missingLink = FIXTURE_CHANGELOG.replace(
      "[Unreleased]: https://github.com/Wayfinder24/lume/compare/v3.1.1...HEAD\n",
      ""
    );
    withFixture({ changelog: missingLink }, (dir) => {
      const res = runRelease(dir, "3.1.2");
      assert.notEqual(res.status, 0);
      assert.equal(fs.readFileSync(path.join(dir, "theme.json"), "utf8"), FIXTURE_THEME);
      assert.equal(fs.readFileSync(path.join(dir, "CHANGELOG.md"), "utf8"), missingLink);
    });
  });
});

describe("publish-release.yml changelog extraction", () => {
  test("extracts only the target release notes from the real CHANGELOG.md", () => {
    const workflow = readRepoFile(".github", "workflows", "publish-release.yml");
    const match = workflow.match(/awk -v v="\$version" '([^']+)' CHANGELOG\.md/);
    assert.ok(match, "Could not find awk extraction command in publish-release.yml");

    const notes = execFileSync(sh, ["-c", `awk -v v="3.1.2" '${match[1]}' CHANGELOG.md`], {
      cwd: ROOT,
      encoding: "utf8",
    });
    assert.ok(notes.trim().length > 0);
    assert.match(notes, /### Changed/);
    assert.doesNotMatch(notes, /## \[3\.1\.1\]/);
    assert.doesNotMatch(notes, /\[Unreleased\]:/);
  });
});
