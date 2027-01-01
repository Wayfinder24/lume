const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");

function readRepoFile(...parts) {
  return fs.readFileSync(path.join(ROOT, ...parts), "utf8");
}

function extractSection(source, start, end) {
  const first = source.indexOf(start);
  assert.ok(first >= 0, `Missing section start: ${JSON.stringify(start)}`);
  const last = source.indexOf(end, first + start.length);
  assert.ok(last > first, `Missing section end: ${JSON.stringify(end)}`);
  return source.slice(first, last);
}

// Walks JS source from `startIdx` returning the index immediately after the
// matching closing `}`, skipping comments, strings, template literals, and
// common regex literals (including character classes).
function findMatchingBrace(source, openBraceIdx) {
  assert.equal(source[openBraceIdx], "{", "Expected '{' at openBraceIdx");
  let depth = 0;
  let i = openBraceIdx;
  let prevNonWs = "{";
  const regexPrevChars = new Set(["(", "[", "{", ",", ";", "=", "!", "&", "|", "?", ":", "+", "-", "*", "%", "^", "~", "<", ">"]);

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    // Line comment
    if (ch === "/" && next === "/") {
      i = source.indexOf("\n", i + 2);
      if (i === -1) break;
      i++;
      continue;
    }
    // Block comment
    if (ch === "/" && next === "*") {
      const close = source.indexOf("*/", i + 2);
      assert.ok(close >= 0, "Unterminated block comment");
      i = close + 2;
      continue;
    }
    // Single / double quoted string
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      while (i < source.length) {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (source[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      prevNonWs = quote;
      continue;
    }
    // Template literal (tracks ${ ... } nesting)
    if (ch === "`") {
      i++;
      while (i < source.length) {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (source[i] === "$" && source[i + 1] === "{") {
          const endExpr = findMatchingBrace(source, i + 1);
          i = endExpr;
          continue;
        }
        if (source[i] === "`") {
          i++;
          break;
        }
        i++;
      }
      prevNonWs = "`";
      continue;
    }
    // Regex literal heuristic
    if (ch === "/" && regexPrevChars.has(prevNonWs)) {
      i++;
      let inClass = false;
      while (i < source.length) {
        if (source[i] === "\\") {
          i += 2;
          continue;
        }
        if (source[i] === "[") {
          inClass = true;
        } else if (source[i] === "]") {
          inClass = false;
        } else if (source[i] === "/" && !inClass) {
          i++;
          while (i < source.length && /[a-z]/i.test(source[i])) i++;
          break;
        }
        i++;
      }
      prevNonWs = "/";
      continue;
    }

    if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return i + 1;
      }
    }
    if (!/\s/.test(ch)) {
      prevNonWs = ch;
    }
    i++;
  }
  throw new Error("Unbalanced braces while extracting function");
}

function extractFunction(source, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|\\n)([ \\t]*(?:async[ \\t]+)?function[ \\t]+${escaped}[ \\t]*\\()`);
  const match = re.exec(source);
  assert.ok(match, `Function not found: ${name}`);
  const start = match.index + (source[match.index] === "\n" ? 1 : 0);
  // Find parameter list end, then opening brace of function body
  const parenStart = source.indexOf("(", start);
  let pDepth = 0;
  let i = parenStart;
  while (i < source.length) {
    if (source[i] === "(") pDepth++;
    else if (source[i] === ")") {
      pDepth--;
      if (pDepth === 0) {
        i++;
        break;
      }
    }
    i++;
  }
  const braceStart = source.indexOf("{", i);
  assert.ok(braceStart >= 0, `Opening brace not found for function: ${name}`);
  const end = findMatchingBrace(source, braceStart);
  return source.slice(start, end);
}

function runInVm(code, globals = {}) {
  const context = vm.createContext(globals);
  vm.runInContext(code, context);
  return context;
}

function findSh() {
  if (process.platform !== "win32") {
    return "sh";
  }
  const gitSh = "C:\\Program Files\\Git\\bin\\sh.exe";
  return fs.existsSync(gitSh) ? gitSh : "sh";
}

// (names keep their case, and selectors match it, as in a real SVG document)
function createFakeSvgTree(spec) {
  function build(nodeSpec, parent) {
    const node = {
      tagName: nodeSpec.tag,
      localName: nodeSpec.tag,
      attributes: Object.entries(nodeSpec.attrs || {}).map(([name, value]) => ({ name, value: String(value) })),
      children: [],
      parent,
      textContent: nodeSpec.text || "",
      append(child) {
        child.remove();
        child.parent = node;
        node.children.push(child);
      },
      removeAttributeNode(attr) {
        const idx = node.attributes.indexOf(attr);
        if (idx >= 0) node.attributes.splice(idx, 1);
      },
      remove() {
        if (node.parent) {
          const idx = node.parent.children.indexOf(node);
          if (idx >= 0) node.parent.children.splice(idx, 1);
          node.parent = null;
        }
      },
      getAttr(name) {
        return node.attributes.find((a) => a.name === name)?.value;
      },
      querySelectorAll(selector) {
        const all = selector.trim() === "*";
        const tags = all ? null : new Set(selector.split(",").map((s) => s.trim()).filter(Boolean));
        const out = [];
        function walk(current) {
          for (const child of current.children) {
            if (all || tags.has(child.localName)) out.push(child);
            walk(child);
          }
        }
        walk(node);
        return out;
      },
    };
    for (const childSpec of nodeSpec.children || []) {
      node.children.push(build(childSpec, node));
    }
    return node;
  }
  return build(spec, null);
}

module.exports = {
  ROOT,
  readRepoFile,
  extractSection,
  extractFunction,
  runInVm,
  findSh,
  createFakeSvgTree,
};
