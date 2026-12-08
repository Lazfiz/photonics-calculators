import test from "node:test";
import assert from "node:assert/strict";

import { calculators, calculatorsIn } from "../src/registry";
import { RELATED_COUNT, relatedCalculators } from "../src/registry/related";

// Every calculator links RELATED_COUNT others (fewer only in a category that small), so crawlers reach each page from
// its neighbours and not only from its category index (Search Console 2026-12-08: 140 pages never crawled).
test("every calculator links its related calculators: hand-picked first, then similar pages in its category", () => {
  for (const calculator of calculators) {
    const links = relatedCalculators(calculator).map((link) => link.calculator.href);
    const expected = Math.min(RELATED_COUNT, calculatorsIn(calculator.category).length - 1);
    assert.ok(links.length >= expected, `${calculator.href}: ${links.length} links`);
    assert.ok(!links.includes(calculator.href), `${calculator.href} links itself`);
    assert.equal(new Set(links).size, links.length, `${calculator.href} repeats a link`);
    const handPicked = (calculator.related ?? []).map((link) => link.href).slice(0, RELATED_COUNT);
    assert.deepEqual(links.slice(0, handPicked.length), handPicked, `${calculator.href}: hand-picked links first`);
  }
});

test("similar pages share the topic: the MPE page links other laser-safety exposure limits", () => {
  const mpe = calculators.find((calculator) => calculator.href === "/laser-safety/mpe")!;
  const links = relatedCalculators(mpe).map((link) => link.calculator.href);
  assert.ok(links.every((href) => href.startsWith("/laser-safety/")), links.join(" "));
  assert.ok(links.includes("/laser-safety/skin-mpe"), links.join(" "));
});
