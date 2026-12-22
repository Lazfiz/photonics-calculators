// The defects of docs/audit/review-2026-12-defects.md that unit tests of the physics can't see: what a saved link does
// to a page, and whether a control has a name and a state for a screen reader.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";

import { waistSubtext } from "../src/app/fiber-optics/fiber-taper/page-client";
import { lengthOverB } from "../src/app/imaging/sum-frequency-microscopy/page-client";
import { COLORS } from "../src/app/materials/semiconductor-bandgap/page-client";
import { nm } from "../src/app/spectroscopy/absorption-depth/page-client";
import { seriesColors } from "../src/components/chart-colors";
import { listFrom, toggledList } from "../src/lib/list-param";
import { settledValue } from "../src/lib/number-input";
import { taperSummary } from "../src/physics/fiber-optics/fiber-taper";
import { ABSORBER_MODELS } from "../src/physics/spectroscopy/absorption-depth";

const files = ["src/app", "src/components"]
  .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => `${dir}/${f}`)).sort();
const source = (f: string) => ts.createSourceFile(f, readFileSync(f, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
type Tag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

/** Calls `visit` with every JSX tag of every page and component, and its attributes by name. */
function eachTag(visit: (tag: Tag, name: string, attributes: Map<string, ts.JsxAttribute>, file: string) => void) {
  for (const file of files) {
    const walk = (node: ts.Node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const attributes = new Map(node.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(), a]));
        visit(node, node.tagName.getText(), attributes, file);
      }
      ts.forEachChild(node, walk);
    };
    walk(source(file));
  }
}
const at = (file: string, node: ts.Node) =>
  `${file}:${node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1}`;

test("settledValue: a value from a link is brought inside the field's limits, an in-range one is left alone", () => {
  assert.equal(settledValue(99999999, 0.1, 1e5), 1e5);
  assert.equal(settledValue(-5, 0.1, 1e5), 0.1);
  assert.equal(settledValue(0.1, 0.1, 1e5), null);
  assert.equal(settledValue(1e5, 0.1, 1e5), null);
  assert.equal(settledValue(-5), null); // no limits
  assert.equal(settledValue(NaN, 0, 1), null);
  assert.equal(settledValue(5, 10, 1), null); // crossed limits have no in-range value
});

test("both number fields settle a value that comes from outside", () => {
  for (const f of ["validated-number-input", "input-slider"]) {
    assert.match(readFileSync(`src/components/${f}.tsx`, "utf8"), /useSettleInRange\(value, onChange, min, max\);/, f);
  }
});

test("pages look a link's text up with Object.hasOwn, not `in`, which also finds `constructor`", () => {
  const found: string[] = [];
  for (const file of files) {
    const walk = (node: ts.Node) => {
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.InKeyword &&
        ts.isIdentifier(node.left) && ts.isIdentifier(node.right) && /^[A-Z0-9_]+$/.test(node.right.text)) found.push(at(file, node));
      ts.forEachChild(node, walk);
    };
    walk(source(file));
  }
  assert.deepEqual(found, []);
});

test("every select, input and textarea has a name: a label around it, a label for its id, or aria-label", () => {
  const found: string[] = [];
  const labelled = new Map<string, Set<string>>();
  eachTag((_, name, attributes, file) => {
    const target = attributes.get("htmlFor")?.initializer?.getText();
    if (name === "label" && target) labelled.set(file, (labelled.get(file) ?? new Set()).add(target));
  });
  eachTag((tag, name, attributes, file) => {
    if (!["select", "input", "textarea"].includes(name) || attributes.has("aria-label") || attributes.has("aria-labelledby")) return;
    const id = attributes.get("id")?.initializer?.getText();
    if (id && labelled.get(file)?.has(id)) return;
    // A label names only its first control, so a second one in the same label needs its own name.
    for (let n: ts.Node = tag; n.parent; n = n.parent) {
      if (ts.isJsxElement(n) && n.openingElement.tagName.getText() === "label") {
        const controls: ts.Node[] = [];
        const collect = (c: ts.Node) => {
          if ((ts.isJsxOpeningElement(c) || ts.isJsxSelfClosingElement(c)) && ["select", "input", "textarea"].includes(c.tagName.getText())) controls.push(c);
          ts.forEachChild(c, collect);
        };
        collect(n);
        if (controls[0] === tag) return;
        break;
      }
    }
    found.push(at(file, tag));
  });
  assert.deepEqual(found, []);
});

test("a button drawn differently while its option is chosen also says so (aria-pressed)", () => {
  const states = ["aria-pressed", "aria-expanded", "aria-selected", "aria-checked", "aria-current", "role"];
  const found: string[] = [];
  eachTag((tag, name, attributes, file) => {
    const className = attributes.get("className")?.initializer;
    if (name !== "button" || states.some((s) => attributes.has(s)) || !className || !ts.isJsxExpression(className)) return;
    const expression = className.expression;
    if (expression && ts.isTemplateExpression(expression) && expression.templateSpans.some((s) => ts.isConditionalExpression(s.expression))) {
      found.push(at(file, tag));
    }
  });
  assert.deepEqual(found, []);
});

test("a button that shows only a cross has a name", () => {
  const found: string[] = [];
  eachTag((tag, name, attributes, file) => {
    if (name === "button" && !attributes.has("aria-label") && ts.isJsxElement(tag.parent) && /^[✕×]$/.test(tag.parent.children.map((c) => c.getText()).join("").trim())) found.push(at(file, tag));
  });
  assert.deepEqual(found, []);
});

test("fiber-taper: a pull that closes its hot zone shows no ratio, not NaN", () => {
  const pull = { initialDia: 125e-6, coreDia: 8.2e-6, na: 0.1246, nClad: 1.444, nExt: 1, lambda: 1550e-9, hotZone: 5e-3, elongation: 15e-3 };
  const closed = taperSummary({ ...pull, alpha: -0.9 }); // L₀ + αx = 5 − 13.5 mm < 0
  assert.equal(waistSubtext(closed.ratio, closed.coreWaist * 1e6), undefined);
  const open = taperSummary({ ...pull, alpha: 0 }); // r₀/r_w = e^(x/2L₀) = e^1.5 = 4.48
  assert.match(waistSubtext(open.ratio, open.coreWaist * 1e6) ?? "", /^taper ratio r₀\/r_w = 4\.48\d*; core Ø there 1\.83 µm$/);
});

test("absorption-depth: the wavelength limits are the printed ones, so a typed 250 nm is accepted", () => {
  assert.deepEqual(Object.values(ABSORBER_MODELS).map((m) => [nm(m.min), nm(m.max)]), [[250, 1450], [200, 2500]]);
});

test("sum-frequency-microscopy: no L/b, not NaN, when NA ≥ n leaves no focus", () => {
  assert.equal(lengthOverB(NaN), "");
  assert.equal(lengthOverB(0.1234), " (L/b = 0.123)");
});

test("a comma list from a link: unknown names are ignored, and one selection always gives one link", () => {
  const ids = ["Be", "Si", "Au"] as const;
  assert.deepEqual(listFrom("Au,constructor,Be", ids), ["Be", "Au"]);
  assert.deepEqual(listFrom("", ids), []);
  assert.equal(toggledList("Au,Be", ids, "Si"), "Be,Si,Au");
  assert.equal(toggledList("Au,Be", ids, "Be"), "Au");
  assert.equal(toggledList("Be", ids, "Be"), "");
});

test("semiconductor-bandgap: any selection of up to seven materials draws every curve in its own colour", () => {
  const all = Object.values(COLORS);
  for (let mask = 1; mask < 2 ** all.length; mask++) {
    const shown = all.filter((_, i) => (mask >> i) & 1);
    if (shown.length <= 7) assert.equal(new Set(seriesColors(shown)).size, shown.length, shown.join());
  }
});

test("a scrolling box with content on a page is a ScrollRegion, which the keyboard reaches while it scrolls", () => {
  const found: string[] = [];
  eachTag((tag, name, attributes, file) => {
    if (name === "div" && /overflow-[xy]-auto/.test(attributes.get("className")?.getText() ?? "")) found.push(at(file, tag));
  });
  // The search results scroll with their links, which take the focus themselves.
  assert.deepEqual(found.filter((f) => !f.startsWith("src/components/home/site-search.tsx")), []);
});

test("no page starts its headings below the title with an h3", () => {
  const first = new Map<string, string>();
  eachTag((tag, name, attributes, file) => { if (/^h[2-6]$/.test(name) && !first.has(file)) first.set(file, name); });
  assert.deepEqual([...first].filter(([file, name]) => file.endsWith("page-client.tsx") && name !== "h2"), []);
  for (const f of ["chart-placeholder", "plotly-panel", "simple-chart"]) assert.equal(first.get(`src/components/${f}.tsx`), "h2", f);
});
