// The pages with a keyboard and a screen reader: which option is chosen, which chart a button belongs to, typed numbers.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import SimpleLineChart from "../src/components/simple-line-chart";
import { chartName } from "../src/components/chart-axes";

const pages = readdirSync("src/app", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page-client.tsx"));

/** The opening tags of `name` in `source`; braces are matched, so `=>` in a handler doesn't end a tag. */
function openingTags(source: string, name: string): string[] {
  const tags: string[] = [];
  for (let at = source.indexOf(`<${name}`); at >= 0; at = source.indexOf(`<${name}`, at + 1)) {
    let depth = 0, end = at;
    while (end < source.length && !(source[end] === ">" && depth === 0)) {
      if (source[end] === "{") depth++;
      if (source[end] === "}") depth--;
      end++;
    }
    tags.push(source.slice(at, end + 1));
  }
  return tags;
}

test("an option button that looks chosen also says so", () => {
  assert.ok(pages.length > 400);
  let checked = 0;
  for (const file of pages) {
    for (const tag of openingTags(readFileSync(join("src/app", file), "utf8"), "button")) {
      const className = /className=\{([\s\S]*)\}/.exec(tag)?.[1] ?? "";
      // The style depends on a comparison: `chip(mode === m)`, `${solve === s ? … : …}`, `tab(p.S.every(…))`.
      if (!/===|\.every\(/.test(className)) continue;
      checked++;
      assert.match(tag, /aria-(pressed|selected|checked|current|expanded)=/, `${file}: ${tag}`);
    }
  }
  assert.ok(checked > 50, `${checked} buttons`);
});

test("a page uses the shared number fields, which keep a half-typed minus sign", () => {
  // A plain controlled field turned a typed "-0.5" into "00.5" on /polarization/mueller-matrix: the sign was lost.
  for (const file of pages) {
    assert.ok(!readFileSync(join("src/app", file), "utf8").includes('type="number"'), `${file}: use ValidatedNumberInput or InputSlider`);
  }
});

test("a table row that takes a click has a button or a field for the same choice", () => {
  for (const file of pages) {
    const source = readFileSync(join("src/app", file), "utf8");
    if (!openingTags(source, "tr").some((tag) => tag.includes("onClick"))) continue;
    assert.ok(/<select|aria-pressed=/.test(source), `${file}: the rows work with a mouse only`);
  }
});

test("chartName: the title, else the axes, without markup", () => {
  assert.equal(chartName("Loss vs Λ", "Λ (mm)", "Loss"), "Loss vs Λ");
  assert.equal(chartName(undefined, "λ (nm)", "n<sub>2</sub>"), "n2 versus λ (nm)");
  assert.equal(chartName("", "", "Gain (dB)"), "Gain (dB)");
  assert.equal(chartName(undefined, "", ""), "Chart");
});

test("a chart, its reader and its two buttons carry the chart's name", () => {
  const html = renderToStaticMarkup(createElement(SimpleLineChart, {
    xLabel: "λ (nm)", yLabel: "T", series: [{ name: "T", color: "#60a5fa", points: [{ x: 1, y: 1 }, { x: 2, y: 3 }] }],
  }));
  assert.equal(html.match(/aria-label="[^"]*T versus λ \(nm\)[^"]*"/g)?.length, 4, html.slice(0, 600));
});
