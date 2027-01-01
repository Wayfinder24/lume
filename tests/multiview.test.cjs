const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractSection, extractFunction, runInVm } = require("./_helpers.cjs");

const mvSrc = readRepoFile("src", "js", "17-multiview.js");
const mvHtml = readRepoFile("docs", "multiview", "index.html");

function makeMultiviewContext() {
  const code = [
    extractSection(mvSrc, "  const MULTIVIEW_URL =", "  // A video (the page it's on"),
    extractFunction(mvSrc, "multiviewEntry"),
    extractFunction(mvSrc, "multiviewEntries"),
    extractFunction(mvSrc, "multiviewSpec"),
    extractFunction(mvSrc, "multiviewTitle"),
    extractSection(mvSrc, "  const MULTIVIEW_SITES =", "  function multiviewSite("),
    extractFunction(mvSrc, "multiviewSite"),
    extractFunction(mvSrc, "multiviewLabel"),
  ].join("\n");

  return runInVm(code, {
    URL,
    Set,
    Map,
    Math,
    Number,
    encodeURIComponent,
    decodeURIComponent,
    multiviewColor: () => "5ab9f5",
  });
}

describe("multiviewEntry", () => {
  const { multiviewEntry } = makeMultiviewContext();
  const entry = (...args) => {
    const res = multiviewEntry(...args);
    return res ? [...res] : null;
  };

  test("parses YouTube URLs and rejects spoofed hosts or short IDs", () => {
    assert.deepEqual(entry("https://www.youtube.com/watch?v=dQw4w9WgXcQ", null, 42.9), ["yt", "dQw4w9WgXcQ", 42]);
    assert.deepEqual(entry("https://m.youtube.com/shorts/abcdef123", null, -5), ["yt", "abcdef123", 0]);
    assert.deepEqual(entry("https://music.youtube.com/live/xyz98765", null, NaN), ["yt", "xyz98765", 0]);
    assert.deepEqual(entry("https://www.youtube-nocookie.com/embed/abcdef123"), ["yt", "abcdef123", 0]);
    assert.deepEqual(entry("https://youtu.be/dQw4w9WgXcQ", null, 10), ["yt", "dQw4w9WgXcQ", 10]);

    assert.equal(entry("https://evil-youtube.com/watch?v=dQw4w9WgXcQ"), null);
    assert.equal(entry("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ"), null);
    assert.equal(entry("https://www.youtube.com/watch?v=abc"), null);
  });

  test("parses Twitch, Kick, Vimeo, Dailymotion, and direct video files", () => {
    assert.deepEqual(entry("https://www.twitch.tv/SomeChannel"), ["tw", "somechannel", 0]);
    assert.equal(entry("https://www.twitch.tv/directory"), null);
    assert.equal(entry("https://www.twitch.tv/settings"), null);
    assert.deepEqual(entry("https://www.twitch.tv/videos/123456", null, 90), ["twv", "123456", 90]);
    assert.deepEqual(entry("https://www.twitch.tv/chan/clip/CoolSlug"), ["twc", "CoolSlug", 0]);
    assert.deepEqual(entry("https://clips.twitch.tv/CoolSlug"), ["twc", "CoolSlug", 0]);
    assert.deepEqual(entry("https://player.twitch.tv/?video=v999", null, 12), ["twv", "999", 12]);

    assert.deepEqual(entry("https://kick.com/Streamer"), ["kick", "streamer", 0]);
    assert.equal(entry("https://kick.com/browse"), null);

    assert.deepEqual(entry("https://vimeo.com/123456789", null, 5), ["vm", "123456789", 5]);
    assert.deepEqual(entry("https://player.vimeo.com/video/987654"), ["vm", "987654", 0]);

    assert.deepEqual(entry("https://www.dailymotion.com/video/x8abc_my-title", null, 7), ["dm", "x8abc", 7]);
    assert.deepEqual(entry("https://dai.ly/x8abc_slug"), ["dm", "x8abc", 0]);

    assert.deepEqual(entry("https://example.com/watch", "https://cdn.example.com/video.mp4?sig=1", 3), [
      "file",
      "https://cdn.example.com/video.mp4?sig=1",
      3,
    ]);
    assert.equal(entry("https://example.com/watch", "https://cdn.example.com/playlist.m3u8"), null);
    assert.equal(entry("https://example.com/watch", "https://cdn.example.com/page.html"), null);
  });
});

describe("multiviewEntries, multiviewSpec, titles, and prototype safety", () => {
  const mv = makeMultiviewContext();

  test("round-trips entries with special characters and ignores stray % and ~colour tokens", () => {
    const original = [
      ["yt", "dQw4w9WgXcQ", 42, "Hello, World; Test"],
      ["tw", "somechannel", 0, ""],
    ];
    const spec = mv.multiviewSpec(original);
    assert.ok(spec.includes("#~5ab9f5,"));
    const parsed = Array.from(mv.multiviewEntries(spec), (e) => [...e]);
    assert.deepEqual(parsed, original);

    const malformed = mv.multiviewEntries("https://wayfinder24.github.io/lume/multiview/#~00ff00,yt:abc123@5;100%");
    assert.deepEqual([...malformed[0]], ["yt", "abc123", 5, "100%"]);
  });

  test("avoids prototype pollution lookup and formats titles/labels cleanly", () => {
    assert.equal(mv.multiviewSite(["constructor", "https://example.com/v.mp4"]), "example.com");
    assert.equal(mv.multiviewTitle({ label: "(3+) Cool Video - YouTube" }), "Cool Video");
    const longTitle = "A".repeat(70);
    const label = mv.multiviewLabel(["yt", "dQw4w9WgXcQ", 0, longTitle]);
    assert.equal(label, `${"A".repeat(59)}… — YouTube`);
  });
});

describe("docs/multiview/index.html postMessage origin validation", () => {
  function makeKinds() {
    const script = extractSection(mvHtml, "  const KINDS =", "  // ---------- Tiles");
    const frame = { contentWindow: { postMessage() {} }, addEventListener() {} };
    const ctx = runInVm(script + "\nthis.KINDS = KINDS;", {
      URL,
      Set,
      JSON,
      setInterval: () => 1,
      clearInterval() {},
      location: { origin: "https://wayfinder24.github.io" },
      HOST: "wayfinder24.github.io",
      hms: (s) => `${s}s`,
      iframe: () => frame,
      reloading: () => () => ({}),
    });
    return { KINDS: ctx.KINDS, frame };
  }

  test("YouTube onMessage accepts only official YouTube origins and matching tile key", () => {
    const { KINDS } = makeKinds();
    const ended = [];
    const tile = { key: "yt:abc", entry: { id: "abc", at: 0 }, player: { append() {} }, showEnded: (v) => ended.push(v) };
    KINDS.yt.make(tile);

    assert.equal(tile.onMessage("https://evil-youtube.com", JSON.stringify({ id: "yt:abc", info: { playerState: 0 } })), false);
    assert.equal(tile.onMessage("https://youtube.com.attacker.com", JSON.stringify({ id: "yt:abc", info: { playerState: 0 } })), false);
    assert.equal(tile.onMessage("not-a-url", JSON.stringify({ id: "yt:abc", info: { playerState: 0 } })), false);
    assert.equal(tile.onMessage("https://www.youtube.com", "{bad-json"), false);
    assert.equal(tile.onMessage("https://www.youtube.com", JSON.stringify({ id: "yt:other", info: { playerState: 0 } })), false);
    assert.deepEqual(ended, []);

    assert.equal(tile.onMessage("https://www.youtube.com", JSON.stringify({ id: "yt:abc", info: { playerState: 0 } })), true);
    assert.equal(tile.onMessage("https://www.youtube-nocookie.com", JSON.stringify({ id: "yt:abc", info: { playerState: 1 } })), true);
    assert.deepEqual(ended, ["Ended", null]);
  });

  test("Vimeo onMessage accepts only player.vimeo.com from the matching iframe window", () => {
    const { KINDS, frame } = makeKinds();
    const ended = [];
    const tile = {
      key: "vm:123",
      entry: { id: "123", at: 0 },
      player: { append() {} },
      lastSource: null,
      showEnded: (v) => ended.push(v),
    };
    KINDS.vm.make(tile);

    tile.lastSource = {};
    assert.equal(tile.onMessage("https://player.vimeo.com", JSON.stringify({ event: "ended" })), false);
    tile.lastSource = frame.contentWindow;
    assert.equal(tile.onMessage("https://evil.vimeo.com", JSON.stringify({ event: "ended" })), false);
    assert.deepEqual(ended, []);

    assert.equal(tile.onMessage("https://player.vimeo.com", JSON.stringify({ event: "ended" })), true);
    assert.deepEqual(ended, ["Ended"]);
  });
});
