const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractFunction, runInVm, createFakeSvgTree } = require("./_helpers.cjs");

const coreSrc = readRepoFile("src", "js", "00-core.js");
const spaceLabelSrc = readRepoFile("src", "js", "04-space-label.js");

const { svgSourceOf } = runInVm(extractFunction(coreSrc, "svgSourceOf"));
const { cleanSvg } = runInVm(extractFunction(spaceLabelSrc, "cleanSvg"));

describe("svgSourceOf", () => {
  test("accepts valid SVGs and strips UTF-8 BOM and Firefox build directives", () => {
    assert.equal(svgSourceOf('<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>'), '<svg viewBox="0 0 24 24"><path d="M0 0"/></svg>');
    assert.equal(
      svgSourceOf('\uFEFF#filter substitution\n#include foo\n<?xml version="1.0"?><svg></svg>'),
      '<?xml version="1.0"?><svg></svg>'
    );
  });

  test("rejects non-strings, HTML documents, and plain text", () => {
    assert.equal(svgSourceOf(null), null);
    assert.equal(svgSourceOf(123), null);
    assert.equal(svgSourceOf("<html><body><svg></svg></body></html>"), null);
    assert.equal(svgSourceOf("hello world"), null);
    assert.equal(svgSourceOf("<?xml version=\"1.0\"?><note/>"), null);
  });
});

describe("cleanSvg", () => {
  test("removes executable, embedded, media, and SMIL animation elements", () => {
    const dangerousTags = [
      "script",
      "foreignObject",
      "iframe",
      "embed",
      "object",
      "audio",
      "video",
      "animate",
      "animateTransform",
      "animateMotion",
      "set",
    ];
    const svg = createFakeSvgTree({
      tag: "svg",
      attrs: { viewBox: "0 0 24 24" },
      children: [
        { tag: "path", attrs: { d: "M0 0h10", fill: "currentColor" } },
        ...dangerousTags.map((tag) => ({ tag, attrs: {} })),
      ],
    });
    cleanSvg(svg);
    assert.deepEqual(
      svg.children.map((c) => c.localName),
      ["path"]
    );
    assert.equal(svg.children[0].getAttr("d"), "M0 0h10");
  });

  test("strips event handlers, external links, and javascript/data/vbscript URIs while keeping #refs", () => {
    const svg = createFakeSvgTree({
      tag: "svg",
      attrs: { OnLoad: "alert(1)", xmlns: "http://www.w3.org/2000/svg" },
      children: [
        {
          tag: "use",
          attrs: {
            href: "#clip1",
            "xlink:href": "https://evil.test/x.svg#a",
            onclick: "boom()",
            onmouseover: "boom()",
          },
        },
        {
          tag: "path",
          attrs: {
            d: "M1 1",
            src: "https://evil.test/tracker.png",
            fill: "  JaVaScRiPt:alert(1)",
            stroke: "data:text/html,<script>",
            filter: "vbscript:msgbox(1)",
          },
        },
      ],
    });
    cleanSvg(svg);

    assert.equal(svg.getAttr("OnLoad"), undefined);
    assert.equal(svg.getAttr("xmlns"), "http://www.w3.org/2000/svg");

    const [use, path] = svg.children;
    assert.equal(use.getAttr("href"), "#clip1");
    assert.equal(use.getAttr("xlink:href"), undefined);
    assert.equal(use.getAttr("onclick"), undefined);
    assert.equal(use.getAttr("onmouseover"), undefined);

    assert.equal(path.getAttr("d"), "M1 1");
    assert.equal(path.getAttr("src"), undefined);
    assert.equal(path.getAttr("fill"), undefined);
    assert.equal(path.getAttr("stroke"), undefined);
    assert.equal(path.getAttr("filter"), undefined);
  });
});
