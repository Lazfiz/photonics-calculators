import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import SimpleChart from "../src/components/simple-chart";
import SimpleLineChart from "../src/components/simple-line-chart";
import {
  chartCsv, fileStem, flatRange, formatTick, formatValue, labelStride, niceTicks, plotlyCsv, plotValue, splitAtGaps, tickCount, xCategories,
} from "../src/components/chart-axes";
import ChartPlaceholder from "../src/components/chart-placeholder";
import { hoverRows } from "../src/components/chart-hover";

// The step is 1, 2, 5 or 10 × 10^k, the first ≥ range/count. Before the fix it was the bare multiplier
// (2 instead of 200 for 270–960 nm), which crowded 100 labels onto the x axis ("1.5k5k5k…") and left a
// single y tick at 0 for R/T in [0, 1.05] (ROADMAP Phase 3, session 25).
test("niceTicks: linear step scales with the range", () => {
  assert.deepEqual(niceTicks(270, 960, 6, false), [400, 600, 800]); // 690/6 = 115 → 200
  assert.deepEqual(niceTicks(0, 1.05, 6, false).map((t) => +t.toFixed(10)), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(niceTicks(1500, 1600, 6, false), [1500, 1520, 1540, 1560, 1580, 1600]); // 16.7 → 20
  assert.deepEqual(niceTicks(0, 10, 6, false), [0, 2, 4, 6, 8, 10]); // 1.67 → 2 (worked before too)
  assert.equal(niceTicks(-3e-15, 3e-15, 6, false).length, 7); // 1e-15 steps, −3 … 3 (rounding at both ends)
  assert.deepEqual(niceTicks(5, 5, 6, false), []);
  // A step rounded up past the range would leave one tick: 155/3 = 52 → 100 gives only 0, so it asks for 4: step 50.
  assert.deepEqual(niceTicks(-66, 89, 3, false), [-50, 0, 50]);
  assert.deepEqual(niceTicks(-89, 89, 3, false), [-50, 0, 50]);
});

test("niceTicks: log axis", () => {
  assert.deepEqual(niceTicks(1, 1000, 6, true), [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]);
  // A range that starts mid-decade keeps the 2× and 5× ticks below its first power of ten (they were dropped).
  assert.deepEqual(niceTicks(180, 20000, 6, true), [200, 500, 1000, 2000, 5000, 10000, 20000]);
  assert.deepEqual(niceTicks(0.3, 40, 6, true), [0.5, 1, 2, 5, 10, 20]);
  // Below 10⁻¹⁰ (pulse energies in J, femtosecond limits): the decades continue; they used to stop at 10⁻¹⁰.
  const tiny = niceTicks(3e-14, 2e-6, 6, true);
  assert.equal(tiny.length, 8);
  assert.ok(Math.abs(tiny[0] / 1e-13 - 1) < 1e-12 && Math.abs(tiny[7] / 1e-6 - 1) < 1e-12, tiny.join(", "));
});

// Labels carry the digits the step needs: 20 nm steps near 1.5 µm used to print "1.5k" five times.
test("formatTick: neighbouring labels differ", () => {
  const label = (min: number, max: number) => {
    const t = niceTicks(min, max, 6, false);
    return t.map((v) => formatTick(v, t));
  };
  assert.deepEqual(label(1500, 1600), ["1500", "1520", "1540", "1560", "1580", "1600"]);
  assert.deepEqual(label(270, 960), ["400", "600", "800"]);
  assert.deepEqual(label(0, 4000), ["0", "1.0k", "2.0k", "3.0k", "4.0k"]);
  assert.deepEqual(label(0, 1.05), ["0", "0.2", "0.4", "0.6", "0.8", "1.0"]);
  assert.deepEqual(label(0, 0.003), ["0", "5e-4", "1.0e-3", "1.5e-3", "2.0e-3", "2.5e-3", "3.0e-3"]);
  const log = niceTicks(1, 1e6, 6, true); // > 4 decades: decades only
  assert.deepEqual(log.map((v) => formatTick(v, log)), ["1", "10", "100", "1.0k", "10.0k", "100.0k", "1.0M"]);
});

// Browser run over all pages, 2026-12: 30 decades at phone width printed their labels on top of each other, a value of
// 1e31 read "9.999999999999999e+24M", and a flat line had no ticks or ticks such as "4.257999496094732e-2".
test("wide log axes, huge values and flat lines keep short, separate tick labels", () => {
  const exponents = (min: number, max: number, count: number) => niceTicks(min, max, count, true).map((v) => Math.round(Math.log10(v)));
  assert.deepEqual(exponents(1e-30, 1, 4), [-28, -24, -20, -16, -12, -8, -4, 0]);
  assert.ok(niceTicks(1e-300, 1, 3, true).length <= 7);
  const wide = niceTicks(1, 1e31, 6, true);
  assert.deepEqual(wide.map((v) => formatTick(v, wide)).slice(-2), ["1.0e+27", "1.0e+30"]);
  const huge = niceTicks(0, 1.2e31, 6, false);
  assert.ok(huge.map((v) => formatTick(v, huge)).every((s) => s.length <= 7), huge.map((v) => formatTick(v, huge)).join(" "));
  const near = niceTicks(5e9, 5.004e9, 6, false); // the digits the step needs
  assert.equal(new Set(near.map((v) => formatTick(v, near))).size, near.length);

  assert.deepEqual(flatRange(0, 5, false), [0, 5]);
  assert.deepEqual(flatRange(0, 0, false), [-1, 1]);
  assert.deepEqual(flatRange(10, 10, true).map((v) => +v.toFixed(3)), [3.162, 31.623]);
  const [lo, hi] = flatRange(4.257999496094732e-2, 4.257999496094734e-2, false);
  const flat = niceTicks(lo, hi, 6, false).map((v, _, t) => formatTick(v, t));
  assert.ok(flat.length > 1 && flat.every((s) => s.length <= 7), flat.join(" "));
  const html = renderToStaticMarkup(createElement(SimpleLineChart, {
    title: "Reflectance", xLabel: "Wavelength (nm)", yLabel: "R (%)",
    series: [{ name: "R", color: "#60a5fa", points: [400, 500, 600].map((x, i) => ({ x, y: 4.25799949609473 + i * 1e-15 })) }],
  }));
  assert.doesNotMatch(html, /4\.2579994/);
});

// SimpleChart's `range` is in data units on a log axis too. Attenuation passed Plotly's exponents (−3 …), so its axis
// ran down to 1e-300 and the spectrum was a flat line at the top.
test("no page gives a log axis a range of exponents", () => {
  const files = readdirSync("src/app", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page-client.tsx"));
  assert.ok(files.length > 400);
  for (const f of files) {
    const s = readFileSync(join("src/app", f), "utf8");
    assert.doesNotMatch(s, /range: \[[^\]]*Math\.log10/, f);
  }
});

// Bar charts with category labels (Mueller Stokes S₀–S₃, IR materials, crystals) rendered nothing: x went through
// Number(), every label became NaN and the chart returned null (Codex review, 2026-10-13).
test("xCategories: non-numeric strings make a categorical axis, numeric strings don't", () => {
  const stokes = ["S₀ (I)", "S₁", "S₂", "S₃"];
  assert.deepEqual(xCategories([{ x: stokes }, { x: stokes }]), stokes);
  assert.deepEqual(xCategories([{ x: ["Ge", "ZnSe"] }, { x: ["ZnSe", "CaF₂"] }]), ["Ge", "ZnSe", "CaF₂"]);
  assert.equal(xCategories([{ x: ["10", "40", "100"] }]), null); // fiber-bandwidth's RATES.map(String)
  assert.equal(xCategories([{ x: [1, 2, 3] }]), null);
  assert.deepEqual(xCategories([{ x: [1, 2] }], "category"), ["1", "2"]);
  assert.equal(xCategories([]), null);
});

test("SimpleChart draws grouped bars on a category axis (mueller-matrix Stokes chart)", () => {
  const stokes = ["S₀ (I)", "S₁", "S₂", "S₃"];
  const html = renderToStaticMarkup(createElement(SimpleChart, {
    data: [
      { x: stokes, y: [1, 1, 0, 0], type: "bar", name: "Input Stokes" },
      { x: stokes, y: [0.5, -0.5, 0, 0], type: "bar", name: "Output Stokes" },
    ],
    layout: { width: 700, barmode: "group" },
  }));
  for (const label of stokes) assert.ok(html.includes(`>${label}</text>`), `tick label ${label}`);
  const rects = [...html.split("</svg>")[0].matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)"[^>]*rx="1"/g)] // bars, not the clip rect
    .map((m) => m.slice(1).map(Number));
  assert.equal(rects.length, 8);
  const [inS0, , , , outS0, outS1] = rects;
  assert.ok(inS0[0] + inS0[2] <= outS0[0] + 1e-9, "input and output bars side by side in a slot");
  const zeroLine = inS0[1] + inS0[3]; // bars grow from y = 0
  assert.ok(Math.abs(outS0[1] + outS0[3] - zeroLine) < 1e-6, "a positive bar stands on the zero line");
  assert.ok(Math.abs(outS1[1] - zeroLine) < 1e-6 && outS1[3] > 0, "the negative S₁ bar hangs from the zero line");
  assert.ok(Math.abs(outS1[3] - outS0[3]) <= 0.011, "±0.5 bars have equal heights (coordinates are rounded to 0.01 px)");
});

// Phase 3c: the charts lay out at the container's pixel width, so tick counts follow the pixels (a fixed 900-unit
// viewBox scaled 12 px labels to 4–5 px on phones).
test("tickCount: one tick per spacing px, 3 to 8", () => {
  assert.equal(tickCount(620, 100), 6); // desktop: the 6 ticks the charts always had
  assert.equal(tickCount(250, 100), 3); // phone
  assert.equal(tickCount(5000, 100), 8);
  // A narrow log axis keeps the decades only: 1–1000 at 3 ticks has no 2× / 5× labels.
  assert.deepEqual(niceTicks(1, 1000, 3, true), [1, 10, 100, 1000]);
});

test("labelStride: labels thin out only when they would overlap", () => {
  assert.equal(labelStride([0, 100, 200, 300], [40, 40, 40, 40]), 1);
  assert.equal(labelStride([0, 30, 60, 90, 120], [40, 40, 40, 40, 40]), 2); // 30 < 40 + 6, 60 ≥ 46
  assert.equal(labelStride([0], [40]), 1);
});

test("plotValue and splitAtGaps: null breaks a line instead of plotting 0", () => {
  assert.equal(plotValue(null, false), null); // Number(null) is 0
  assert.equal(plotValue("", false), null);
  assert.equal(plotValue(Infinity, false), null);
  assert.equal(plotValue(0, true), null); // ≤ 0 on a log axis
  assert.equal(plotValue(1e-18, true), 1e-18); // no floor on log axes
  assert.equal(plotValue("2.5", false), 2.5);
  assert.deepEqual(splitAtGaps([1, 2, null, 3, null, null, 4]), [[1, 2], [3], [4]]);
  assert.deepEqual(splitAtGaps([1, null, 2], true), [[1, 2]]); // connectgaps
  assert.deepEqual(splitAtGaps([null, null]), []);
});

test("SimpleChart: gaps, legend below the plot, marker colours", () => {
  const html = renderToStaticMarkup(createElement(SimpleChart, {
    data: [
      { x: [1, 2, 3, 4], y: [1, null, 3, 4], type: "scatter", mode: "lines", name: "A long trace name that Plotly clipped" },
      { x: [1, 2], y: [2, 2], type: "scatter", mode: "markers", name: "Points", marker: { color: "#123456" } },
      { x: [1, 2], y: [0, 1], type: "scatter", mode: "lines", name: "Hidden", showlegend: false },
    ],
    layout: { width: 700, legend: { x: 0.9, y: 0.9 } },
  }));
  const linePath = html.match(/<path d="([^"]+)" fill="none" stroke="#60a5fa"/)?.[1] ?? "";
  assert.equal(linePath.match(/M/g)?.length, 2, `null splits the line in two: ${linePath}`);
  assert.ok(html.includes("<span>A long trace name that Plotly clipped</span>"), "the legend is HTML, never clipped");
  assert.ok(!html.includes(">Hidden<"), "showlegend: false leaves the trace out of the legend");
  assert.equal((html.match(/fill="#123456"/g) ?? []).length, 3, "marker.color colours both markers and the legend swatch");
  assert.equal((html.match(/<circle cx/g) ?? []).length, 2 + 1, "two markers (r = size / 2) plus the legend dot");
});

test("SimpleLineChart: server render at the default width, fixed height, gaps at null", () => {
  const html = renderToStaticMarkup(createElement(SimpleLineChart, {
    xLabel: "x", yLabel: "y",
    series: [{ name: "s", color: "#ff0000", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: null }, { x: 4, y: 3 }, { x: 5, y: 4 }] }],
  }));
  assert.ok(html.includes('viewBox="0 0 900 320"') && html.includes('height="320"'), "default width, 320 px tall");
  const d = html.match(/<path d="([^"]+)" fill="none" stroke="#ff0000"/)?.[1] ?? "";
  assert.equal(d.match(/M/g)?.length, 2, d);
  // Log axis down to 1e-18, non-positive skipped (it used to clamp to 1e-12).
  const log = renderToStaticMarkup(createElement(SimpleLineChart, {
    xLabel: "x", yLabel: "y", yScale: "log",
    series: [{ name: "s", color: "#ff0000", points: [{ x: 0, y: 1e-18 }, { x: 1, y: 0 }, { x: 2, y: 1e-6 }] }],
  }));
  assert.ok(log.includes(">1.0e-18<") || log.includes(">1e-18<"), "a 1e-18 tick");
});

// Phase 3d (session 160): hover readout and PNG/CSV export.
test("formatValue: 5 significant digits, exponent outside [1e-3, 1e5)", () => {
  assert.equal(formatValue(1550), "1550");
  assert.equal(formatValue(1550.123), "1550.1");
  assert.equal(formatValue(0.123456), "0.12346");
  assert.equal(formatValue(0.001), "0.001");
  assert.equal(formatValue(123456), "1.2346e5");
  assert.equal(formatValue(99999.9), "1e5"); // rounds up across the threshold
  assert.equal(formatValue(-0.0005), "-5e-4");
  assert.equal(formatValue(3e-7), "3e-7");
  assert.equal(formatValue(0), "0");
  assert.equal(formatValue(NaN), "—");
});

test("chartCsv: shared x gives one column per series, else one row per point", () => {
  assert.equal(
    chartCsv([{ name: "R", x: [1, 2], y: [0.5, null] }, { name: "T, total", x: [1, 2], y: [0.5, NaN] }], "λ (nm)", "y"),
    'λ (nm),R,"T, total"\r\n1,0.5,0.5\r\n2,,\r\n',
  );
  // A series one point shorter (finite-difference GDD next to its phase) still shares the x column.
  assert.equal(chartCsv([{ name: "GDD", x: [1], y: [7] }, { name: "φ", x: [1, 2], y: [3, 4] }], "x", "y"), "x,GDD,φ\r\n1,7,3\r\n2,,4\r\n");
  assert.equal(
    chartCsv([{ name: 'say "hi"', x: [1, 2], y: [3, 4] }, { name: "b", x: ["S₁"], y: [6] }], "", ""),
    'series,x,y\r\n"say ""hi""",1,3\r\n"say ""hi""",2,4\r\nb,S₁,6\r\n',
  );
});

test("plotlyCsv: a z grid in long format, other traces one row per point", () => {
  // Heatmap: x from the column, y from the row.
  assert.equal(plotlyCsv([{ type: "heatmap", x: [1, 2], y: [10, 20], z: [[1, 2], [3, NaN]] }]), "x,y,z\r\n1,10,1\r\n2,10,2\r\n1,20,3\r\n2,20,\r\n");
  // Surface without x and y: indices; a typed-array row.
  assert.equal(plotlyCsv([{ type: "surface", z: [new Float64Array([5, 6])] }]), "x,y,z\r\n0,0,5\r\n1,0,6\r\n");
  // Two traces: a series column; polar r/θ next to a 3-D scatter's x/y/z.
  assert.equal(
    plotlyCsv([{ type: "scatter3d", name: "path", x: [1], y: [2], z: [3] }, { type: "scatterpolar", r: [4, 5], theta: [0, 90] }]),
    "series,x,y,z,r,theta\r\npath,1,2,3,,\r\nTrace 2,,,,4,0\r\nTrace 2,,,,5,90\r\n",
  );
});

test("fileStem: ASCII slug of a title", () => {
  assert.equal(fileStem("Reflectance vs λ (nm)"), "reflectance-vs-nm");
  assert.equal(fileStem("Gires–Tournois phase"), "gires-tournois-phase");
  assert.equal(fileStem("Crème brûlée"), "creme-brulee");
  assert.equal(fileStem("λ"), "chart");
});

test("hoverRows: each series' nearest point within 24 px of the crosshair", () => {
  const pts = (xs: number[]) => xs.map((x) => ({ x, y: 0, xText: String(x), yText: "" }));
  const series = [{ name: "A", color: "#f00", points: pts([0, 10, 20]) }, { name: "B", color: "#0f0", points: pts([5, 100]) }];
  assert.deepEqual(hoverRows(series, 10).map((r) => [r.s.name, r.p.x]), [["A", 10], ["B", 5]]);
  assert.deepEqual(hoverRows(series, 100).map((r) => [r.s.name, r.p.x]), [["B", 100]]);
});

test("Both charts render the export buttons and a focusable hover layer", () => {
  const simple = renderToStaticMarkup(createElement(SimpleChart, {
    data: [{ x: [1, 2], y: [1, 2], type: "scatter", mode: "lines", name: "a" }], layout: { width: 500 }, title: "T",
  }));
  const line = renderToStaticMarkup(createElement(SimpleLineChart, {
    xLabel: "x", yLabel: "y", series: [{ name: "s", color: "#ff0000", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }],
  }));
  for (const html of [simple, line]) {
    assert.ok(html.includes(">PNG</button>") && html.includes(">CSV</button>"), "PNG and CSV buttons");
    assert.ok(/<svg[^>]*data-export="skip"[^>]*tabindex="0"/.test(html), "hover layer, skipped by the PNG export");
  }
});

test("An untitled chart's buttons sit over its top margin; bare drops the chart's card", () => {
  const data = [{ x: [1, 2], y: [1, 2], type: "scatter", mode: "lines" }];
  const untitled = renderToStaticMarkup(createElement(SimpleChart, { data, layout: { width: 500 }, bare: true }));
  assert.ok(untitled.startsWith("<div><div><div class=\"relative\"><div class=\"absolute right-0 top-0 z-10\">"), untitled.slice(0, 120));
  const titled = renderToStaticMarkup(createElement(SimpleChart, { data, layout: { width: 500 }, title: "T" }));
  assert.ok(titled.startsWith("<div class=\"bg-gray-900 border border-gray-800 rounded-lg p-4\"><div><div class=\"mb-2 flex"), titled.slice(0, 120));
  const line = renderToStaticMarkup(createElement(SimpleLineChart, {
    xLabel: "x", yLabel: "y", bare: true, series: [{ name: "s", color: "#ff0000", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }],
  }));
  assert.ok(line.startsWith("<div><div class=\"relative\"><div class=\"absolute right-0 top-0 z-10\">"), line.slice(0, 120));
  // The placeholder takes the same space: no button row for an untitled chart.
  assert.equal(renderToStaticMarkup(createElement(ChartPlaceholder, { bare: true, className: "mb-6" })).slice(0, 47), "<div class=\"mb-6\"><div aria-hidden=\"true\"><div ");
  assert.ok(!renderToStaticMarkup(createElement(ChartPlaceholder, {})).includes("mb-2"));
});
