import { test } from "node:test";
import assert from "node:assert/strict";
import { hasLabel, limitPhrase, phrase, summary } from "../src/lib/announce-results";

test("phrase: the first line is the label", () => {
  assert.equal(phrase("Bandwidth\n3.0 GHz"), "Bandwidth: 3.0 GHz");
  assert.equal(phrase("Peak power:\n\n 2 kW\nat the focus"), "Peak power: 2 kW, at the focus");
  assert.equal(phrase("sCMOS\t1.5 e⁻\t12.3"), "sCMOS: 1.5 e⁻, 12.3");
  assert.equal(phrase("  Rp at θ:  0.12 "), "Rp at θ: 0.12");
  assert.equal(phrase(" \n "), "");
});

test("hasLabel: a bare number needs the text around it", () => {
  for (const bare of ["3.0", "3.0 GHz", " 12 \n", "—"]) assert.ok(!hasLabel(bare), bare);
  for (const named of ["Bandwidth: 3 GHz", "Bandwidth\n3 GHz", "Finesse = 30"]) assert.ok(hasLabel(named), named);
});

test("limitPhrase and summary", () => {
  assert.equal(limitPhrase("Max: 1000"), "Maximum 1000");
  assert.equal(limitPhrase("Min: -5"), "Minimum -5");
  assert.equal(limitPhrase("Enter a valid number"), "Enter a valid number");
  assert.equal(summary(["a: 1"]), "a: 1.");
  assert.equal(summary(["a: 1", "b: 2", "c: 3", "d: 4", "e: 5"]), "a: 1. b: 2. c: 3. 2 more changed.");
  assert.equal(summary(["The p band is narrower."]), "The p band is narrower.");
  const long = summary([`Row: ${"12.5, ".repeat(60)}`]);
  assert.ok(long.length < 170 && long.endsWith("…."), long);
});
