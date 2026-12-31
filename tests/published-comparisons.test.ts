import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { COMPARISON_STATS_FILE, countComparisons } from "../scripts/comparison-stats";
import { calculators } from "../src/registry";

const text = readFileSync("docs/published-comparisons.md", "utf8");
const STATUSES = ["measurement", "published calculation", "not compared yet", "definition"];
const rows = [...text.matchAll(/^\| `(\/[^`]+)` \|(.*)\|$/gm)].map((m) => {
  const [status, source, file] = m[2].split("|").map((cell) => cell.trim());
  return { href: m[1], status, source, file };
});
const count = (list: typeof rows, status: string) => list.filter((r) => r.status === status).length;

test("docs/published-comparisons.md lists every calculator once", () => {
  assert.deepEqual(rows.map((r) => r.href).sort(), calculators.map((c) => c.href).sort());
});

test("each row has a known status, and a source with its test file or a reason", () => {
  for (const { href, status, source, file } of rows) {
    assert.ok(STATUSES.includes(status), `${href}: ${status}`);
    // A page not compared yet may say why the source that was read could not be used.
    if (status !== "not compared yet") assert.notEqual(source, "", `${href}: source or reason`);
    const compared = status === "measurement" || status === "published calculation";
    assert.equal(file !== "", compared, `${href}: test file`);
    if (compared) assert.ok(existsSync(`tests/${file}.test.ts`), `${href}: tests/${file}.test.ts`);
  }
});

test("the totals match the rows", () => {
  const line = (name: string, list: typeof rows) => `| ${[name, ...STATUSES.map((s) => count(list, s)), list.length].join(" | ")} |`;
  for (const category of new Set(rows.map((r) => r.href.split("/")[1]))) {
    assert.ok(text.includes(line(category, rows.filter((r) => r.href.startsWith(`/${category}/`)))), category);
  }
  assert.ok(text.includes(line("all", rows)));
  const [measured, calculated, open, definitions] = STATUSES.map((s) => count(rows, s));
  assert.ok(text.includes(`**${measured + calculated} of ${rows.length - definitions}** calculators`));
  assert.ok(text.includes(`${measured} with a measurement and ${calculated} with a published calculation`));
  assert.ok(text.includes(`${open} are not compared yet. The other ${definitions} are definitions`));
});

test("comparison-stats.json, quoted on the About page and in llms.txt, matches the list", () => {
  const [measured, calculated, notCompared, definitions] = STATUSES.map((s) => count(rows, s));
  assert.deepEqual(countComparisons(text), { measured, calculated, notCompared, definitions });
  assert.deepEqual(JSON.parse(readFileSync(COMPARISON_STATS_FILE, "utf8")), countComparisons(text),
    "the comparisons changed: run `npx tsx scripts/comparison-stats.ts`");
});
