import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { splitChartPair } from "../src/components/chart-pair-split";

test("splitChartPair: each chart keeps its own traces and axes", () => {
  const [left, right] = splitChartPair(
    [
      { x: [1], y: [2], name: "a" },
      { x: [3], y: [4], name: "b", xaxis: "x2", yaxis: "y2" },
      { x: [5], y: [6], name: "c", xaxis: "x", yaxis: "y" },
    ],
    {
      xaxis: { title: "Length", type: "log", domain: [0, 0.45] }, yaxis: { title: "ARW" },
      xaxis2: { title: "Rate", anchor: "y2", domain: [0.55, 1] }, yaxis2: { title: "Phase", range: [0, 1], anchor: "x2" },
      margin: { t: 30 },
    },
  );
  assert.deepEqual(left.data, [{ x: [1], y: [2], name: "a" }, { x: [5], y: [6], name: "c" }]);
  assert.deepEqual(right.data, [{ x: [3], y: [4], name: "b" }]);
  assert.deepEqual(left.layout, { margin: { t: 30 }, xaxis: { title: "Length", type: "log" }, yaxis: { title: "ARW" } });
  assert.deepEqual(right.layout, { margin: { t: 30 }, xaxis: { title: "Rate" }, yaxis: { title: "Phase", range: [0, 1] } });
});

test("pages with a second x axis use ChartPair: ChartPanel would draw both charts on the first axis", () => {
  const files = (readdirSync("src/app", { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => join("src/app", f));
  const second = files.filter((f) => /xaxis2|"x2"/.test(readFileSync(f, "utf8")));
  assert.ok(second.length >= 5);
  for (const f of second) assert.doesNotMatch(readFileSync(f, "utf8"), /<ChartPanel/, f);
});
