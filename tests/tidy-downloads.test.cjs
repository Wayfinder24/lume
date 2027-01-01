const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractSection, extractFunction, runInVm } = require("./_helpers.cjs");

const src = readRepoFile("tidy-downloads", "tidy-downloads.js");

function makeTidyContext({ isWindows = true, maxFilenameLength = 70, windows = [] } = {}) {
  const code = [
    extractFunction(src, "redact"),
    extractSection(src, "  const RETIRED_CLAUDE =", "  async function provider("),
    extractFunction(src, "failureReason"),
    extractFunction(src, "pageAddress"),
    extractFunction(src, "sourceTab"),
    extractFunction(src, "pageContext"),
    extractSection(src, "  const RESERVED =", "  function splitPath("),
    extractFunction(src, "splitPath"),
    extractFunction(src, "extensionOf"),
  ].join("\n");

  return runInVm(
    code + "\nthis.currentClaude = currentClaude; this.currentOpenAI = currentOpenAI; this.currentGemini = currentGemini; this.currentRoutedModel = currentRoutedModel;",
    {
    URL,
    IS_WINDOWS: isWindows,
    SEP: isWindows ? "\\" : "/",
    pref: (name, fallback) => (name === "max_filename_length" ? maxFilenameLength : fallback),
    Ci: { nsIReferrerInfo: function NsIReferrerInfo() {} },
    Services: {
      wm: {
        getEnumerator: () => windows,
      },
    },
  });
}

describe("redact and failureReason", () => {
  test("redacts Bearer tokens, api_key, token, and secret values", () => {
    const { redact } = makeTidyContext();
    assert.equal(redact("Authorization: Bearer sk-abc.123-xyz"), "Authorization: Bearer [hidden]");
    assert.equal(redact('{"api_key":"sk-secret-999"}'), '{"api_key":"[hidden]"}');
    assert.equal(redact("token=tok_12345"), "token=[hidden]");
    assert.equal(redact("secret: my-secret"), "secret: [hidden]");
  });

  test("failureReason hides raw keys echoed verbatim, handles 429, fallback, and length cap", () => {
    const { failureReason } = makeTidyContext();
    assert.equal(failureReason(429, "{}", "sk-123"), "the AI service is busy; try again shortly");
    assert.equal(
      failureReason(401, JSON.stringify({ error: { message: "API key provided: sk-live-999 is invalid" } }), "sk-live-999"),
      "API key provided: [hidden] is invalid"
    );
    assert.equal(
      failureReason(400, JSON.stringify({ error: { metadata: { raw: "bad key sk-raw-1" } } }), "sk-raw-1"),
      "bad key [hidden]"
    );
    assert.equal(failureReason(500, "not-json", ""), "the AI service answered 500");
    const longMsg = "x".repeat(300);
    assert.equal(failureReason(400, JSON.stringify({ error: { message: longMsg } }), "").length, 160);
  });
});

describe("cleanName, extensionOf, and splitPath", () => {
  test("strips path traversal and invalid characters, collapses spaces/dashes, deduplicates extension", () => {
    const { cleanName, extensionOf, splitPath } = makeTidyContext({ isWindows: true });
    assert.equal(extensionOf("report.PDF"), ".pdf");
    assert.equal(extensionOf(".gitignore"), "");
    assert.deepEqual({ ...splitPath("C:\\Users\\a\\doc.pdf") }, { dir: "C:\\Users\\a", name: "doc.pdf" });
    assert.equal(cleanName("../../evil\\path/Report  Final.pdf", ".pdf"), "evilpathreport-final.pdf");
    assert.equal(cleanName("  My -- Cool   File! ", ".png"), "my-cool-file.png");
    assert.equal(cleanName("a", ".txt"), "");
    assert.equal(cleanName("---", ".txt"), "");
  });

  test("prefixes Windows reserved device names only on Windows", () => {
    const win = makeTidyContext({ isWindows: true });
    const posix = makeTidyContext({ isWindows: false });
    for (const name of ["CON", "PRN", "AUX", "NUL", "COM1", "LPT9"]) {
      assert.equal(win.cleanName(name, ".txt"), `file-${name.toLowerCase()}.txt`);
      assert.equal(posix.cleanName(name, ".txt"), `${name.toLowerCase()}.txt`);
    }
  });

  test("truncates base name to respect max_filename_length", () => {
    const { cleanName } = makeTidyContext({ maxFilenameLength: 20 });
    const result = cleanName("this is a very long suggested filename here", ".webp");
    assert.ok(result.length <= 20);
    assert.ok(result.endsWith(".webp"));
  });
});

describe("retired model migration", () => {
  test("migrates Claude, OpenAI, Gemini, and routed models cleanly", () => {
    const { currentClaude, currentOpenAI, currentGemini, currentRoutedModel } = makeTidyContext();
    assert.equal(currentClaude("claude-sonnet-4"), "claude-sonnet-5-6");
    assert.equal(currentClaude("claude-sonnet-4-20250514"), "claude-sonnet-5-6");
    assert.equal(currentClaude("claude-opus-4-0"), "claude-opus-5-6");
    assert.equal(currentClaude("claude-3-5-haiku-latest"), "claude-haiku-5-5");
    assert.equal(currentClaude("claude-custom-x"), "claude-custom-x");

    assert.equal(currentOpenAI("gpt-4.1-mini-2025-04-14"), "gpt-6-luna");
    assert.equal(currentOpenAI("gpt-4o-mini"), "gpt-6-luna");
    assert.equal(currentOpenAI("gpt-4o"), "gpt-4o");

    assert.equal(currentGemini("gemini-2.0-flash-lite-001"), "gemini-3.5-flash-lite");
    assert.equal(currentGemini("gemini-2.5-flash"), "gemini-3.5-flash-lite");
    assert.equal(currentGemini("gemini-3.8-flash"), "gemini-3.8-flash");

    assert.equal(currentRoutedModel("anthropic/claude-sonnet-4", true), "anthropic/claude-sonnet-5.6");
    assert.equal(currentRoutedModel("anthropic/claude-sonnet-4", false), "anthropic/claude-sonnet-5-6");
    assert.equal(currentRoutedModel("openai/gpt-4.1", true), "openai/gpt-6-luna");
    assert.equal(currentRoutedModel("google/gemini-2.5-flash", true), "google/gemini-3.5-flash-lite");
    assert.equal(currentRoutedModel("meta-llama/llama-3", true), "meta-llama/llama-3");
    assert.equal(currentRoutedModel("gpt-4o-mini", true), "gpt-6-luna");
  });
});

describe("pageContext and sourceTab", () => {
  test("never reads titles from private windows and strips queries from page", () => {
    const privateWin = {
      closed: false,
      PrivateBrowsingUtils: { isWindowPrivate: () => true },
      gBrowser: { tabs: [{ label: "Secret Private Tab", linkedBrowser: { currentURI: { spec: "https://example.com/file" } } }] },
    };
    const publicWin = {
      closed: false,
      PrivateBrowsingUtils: { isWindowPrivate: () => false },
      gBrowser: { tabs: [{ label: "Public Page", linkedBrowser: { currentURI: { spec: "https://example.com/post#frag" } } }] },
    };
    const ctx = makeTidyContext({ windows: [privateWin, publicWin] });

    const fromPrivate = ctx.pageContext(
      { source: { url: "https://cdn.example.com/a.jpg?token=abc", referrerInfo: "https://example.com/file" } },
      "a.jpg"
    );
    assert.equal(fromPrivate.title, "unknown");
    assert.equal(fromPrivate.domain, "cdn.example.com");
    assert.equal(fromPrivate.page, "example.com/file");

    const fromPublic = ctx.pageContext(
      { source: { url: "https://cdn.example.com/b.jpg", referrerInfo: "https://example.com/post#top" } },
      "b.jpg"
    );
    assert.equal(fromPublic.title, "Public Page");
  });

  test("extracts search queries into header and does not leak data:/blob:/file: paths", () => {
    const ctx = makeTidyContext({ windows: [] });
    const search = ctx.pageContext(
      { source: { url: "https://images.example.com/pic.png", referrerInfo: "https://www.google.com/search?q=zen+browser" } },
      "pic.png"
    );
    assert.equal(search.header, "Search Query: zen browser");
    assert.equal(search.title, "zen browser - Search");

    const dataCtx = ctx.pageContext({ source: { url: "data:image/png;base64,AAA", referrerInfo: "" } }, "pic.png");
    assert.equal(dataCtx.domain, "unknown");
    assert.equal(dataCtx.page, "unknown");

    const fileCtx = ctx.pageContext({ source: { url: "file:///C:/Users/secret/doc.pdf", referrerInfo: "" } }, "doc.pdf");
    assert.equal(fileCtx.page, "unknown");
  });
});
