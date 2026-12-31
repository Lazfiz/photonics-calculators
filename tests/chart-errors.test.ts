// Every chart of every page is drawn here, by the code that draws it in the browser, at the default inputs and with every
// number field at its lowest and at its highest value. In the browser a chart that throws shows the error box.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { Fragment, createElement, type ComponentType, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import * as chartPanel from "../src/components/chart-panel";
import { useDownload } from "../src/components/chart-download";
import ErrorBoundary from "../src/components/error-boundary";
import { PLOTLY_TRACE_TYPES } from "../src/components/plotly-traces";
import * as urlState from "../src/hooks/use-url-state";
import type { ParamRange } from "../src/lib/url-state-store";

type ChartProps = Parameters<typeof chartPanel.default>[0];
type Mode = "default" | "min" | "max";
const requireModule = createRequire(join(process.cwd(), "tests/chart-errors.test.ts"));

/** Replaces exports of a module for the ones that load after this call. */
function replaceExports(path: string, original: object, exports: object) {
  const file = requireModule.resolve(path);
  const cached = requireModule.cache[file];
  assert.ok(cached, `${path} is not loaded`);
  cached.exports = { ...original, ...exports, __esModule: true };
}

let mode: Mode = "default";
let drawn: ChartProps[] = [];
let width = 700;
replaceExports("../src/components/chart-panel.tsx", chartPanel, { default: (props: ChartProps) => { drawn.push(props); return null; } });
replaceExports("../src/hooks/use-url-state.ts", urlState, {
  useURLState: (_key: string, value: number | string, range?: ParamRange) => [
    typeof value === "number" && mode !== "default" ? range?.[mode] ?? value : value, () => {},
  ],
});
requireModule("../src/hooks/use-element-width.ts");
replaceExports("../src/hooks/use-element-width.ts", {}, { useElementWidth: () => [{ current: null }, width] });
const Chart = (requireModule("../src/components/scoped-simple-chart.tsx") as { default: ComponentType<ChartProps> }).default;

const clients = execFileSync("git", ["ls-files", "src/app/*/*/page-client.tsx"], { encoding: "utf8" }).split("\n").filter(Boolean);

/** The first line of what `render` throws, or null. */
function failure(render: () => unknown): string | null {
  try { render(); return null; } catch (error) { return String(error).split("\n")[0]; }
}

test("the check sees a chart that throws, and draws a good one", () => {
  const props = { data: [{ x: [1, 2], y: [1, 3], name: "T" }] };
  assert.match(renderToStaticMarkup(createElement(Chart, props)), /<svg[^>]*viewBox="0 0 700 /);
  assert.ok(failure(() => renderToStaticMarkup(createElement(Chart, { data: [{ x: 5 as unknown as number[], y: [1] }] }))));
});

/** Runs `render` with React's useState answered by `answer`, to see a component in a state it reaches in the browser. */
function withState<T>(answer: (initial: unknown) => [unknown, (next: unknown) => void], render: () => T): T {
  const react = requireModule("react") as { useState: unknown };
  const { useState } = react;
  react.useState = answer;
  try { return render(); } finally { react.useState = useState; }
}

test("a chart that fails says so in its place, with a way to try again", () => {
  const boundary = new ErrorBoundary({ what: "The chart “Loss”", children: null });
  const shown = (error: Error, offline = false) => {
    boundary.state = ErrorBoundary.getDerivedStateFromError(error);
    return withState(() => [offline, () => {}], () => renderToStaticMarkup(boundary.render() as ReactElement));
  };
  assert.match(shown(new Error("no x")), /<p role="alert"[^>]*>The chart “Loss” stopped with an error: no x\.<\/p><button type="button"[^>]*>Try again<\/button>/);
  const load = Object.assign(new Error("Failed to load chunk /a.js"), { name: "ChunkLoadError" });
  assert.match(shown(load), />The chart “Loss” could not be loaded\.<.*Try again/);
  assert.match(shown(load, true), />The chart “Loss” could not be loaded: no connection\.<.*Try again/);
  // One boundary around both renderers, and no second renderer behind the first.
  assert.match(readFileSync("src/components/chart-panel.tsx", "utf8"), /<ErrorBoundary what=[^\n]*>\s*\{needsPlotly\(props\.data\) \? <PlotlyPanel \{\.\.\.props\} \/> : <LazySimpleChart/);
  assert.doesNotMatch(readFileSync("src/components/simple-chart.tsx", "utf8"), /PlotlyPanel/);
});

test("the site search says when its list didn't load, and offers to try again", () => {
  const source = readFileSync("src/components/home/site-search.tsx", "utf8");
  assert.match(source, /if \(!r\.ok\) throw/);
  assert.match(source, /\.catch\(\(\) => setFailed\(true\)\)/);
  assert.match(source, /\{failed && \([\s\S]*could not be loaded\.[\s\S]*Try again/);
});

test("a chart download that fails says so, and a new try clears the message", async () => {
  let state: unknown = null;
  const hook = () => withState(() => [state, (next) => { state = next; }], useDownload);
  const shown = () => renderToStaticMarkup(createElement(Fragment, null, hook().failure));
  const missing = Object.assign(new Error("Failed to load chunk 5"), { name: "ChunkLoadError" });

  await hook().download("PNG", () => Promise.reject(missing));
  assert.match(shown(), /role="alert"[^>]*>The PNG download could not be loaded\.<.*Try again/);
  await hook().download("CSV", () => Promise.reject(new Error("disk full")));
  assert.match(shown(), /The CSV download stopped with an error: disk full\.<.*Try again/);
  await hook().download("CSV", async () => {});
  assert.equal(shown(), "");

  // Both chart kinds show it, and neither starts a download outside it.
  for (const file of ["simple-chart", "simple-line-chart", "plotly-panel"]) {
    assert.match(readFileSync(`src/components/${file}.tsx`, "utf8"), /\{failure\}/, file);
  }
  for (const file of ["chart-hover", "plotly-panel"]) {
    assert.doesNotMatch(readFileSync(`src/components/${file}.tsx`, "utf8"), /(onClick=\{|click: )async/, file);
  }
});

test("the solar control page says when the solar spectrum didn't load", () => {
  const { default: Page } = requireModule("../src/app/thin-film/solar-protection/page-client.tsx") as { default: ComponentType };
  const missing = Object.assign(new Error("Failed to load chunk 5"), { name: "ChunkLoadError" });
  let nulls = 0;
  const page = (error: Error | null) => {
    nulls = 0;
    // The page's own states are the two that start as null: the table, then the error.
    return withState((initial) => [initial === null && ++nulls === 2 ? error : typeof initial === "function" ? initial() : initial, () => {}],
      () => renderToStaticMarkup(createElement(Page)));
  };
  assert.match(page(missing), /role="alert"[^>]*>The solar spectrum \(ASTM G173\)[^<]*could not be loaded\.<.*Try again/);
  assert.doesNotMatch(page(null), /could not be loaded/);
});

test("no page's chart ends in the chart error box", () => {
  const failures: string[] = [];
  let charts = 0;
  for (const file of clients) {
    const Page = (requireModule(`../${file}`) as { default: ComponentType }).default;
    for (mode of ["default", "min", "max"] as const) {
      drawn = [];
      const page = failure(() => renderToStaticMarkup(createElement(Page)));
      if (page) failures.push(`${file} (${mode}): the page: ${page}`);
      for (const props of drawn) {
        charts++;
        if (chartPanel.needsPlotly(props.data)) {
          // The Plotly bundle draws these and scatter; a bar beside a heatmap would be missing without a word.
          const other = props.data.map((t) => String(t.type ?? "scatter")).filter((t) => t !== "scatter" && !PLOTLY_TRACE_TYPES.includes(t));
          if (other.length > 0) failures.push(`${file} (${mode}): Plotly can't draw ${other.join()}`);
          continue;
        }
        for (width of [700, 300]) {
          const chart = failure(() => renderToStaticMarkup(createElement(Chart, props)));
          if (chart) failures.push(`${file} (${mode}, ${width} px): ${props.title ?? "chart"}: ${chart}`);
        }
      }
    }
  }
  assert.ok(charts > 900, `only ${charts} charts`);
  assert.deepEqual(failures, []);
});
