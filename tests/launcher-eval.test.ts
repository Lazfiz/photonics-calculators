import test from "node:test";
import assert from "node:assert/strict";

import { calculators } from "../src/registry";
import { findSchema } from "../src/schemas";
import { fillInputs, launch, parseQuantities } from "../src/launcher/baseline";
import { loadQuestions, scoreOne, type Question } from "../scripts/launcher/score";

// The launcher's evaluation set (scripts/launcher/questions.json) must stay answerable as the site changes: every
// calculator it names exists, and every input it expects is a key of that page's schema, in range. The baseline's
// scores are not asserted: they are the bar a model has to beat, reported by `npx tsx scripts/launcher/score.ts`.

const questions = loadQuestions();
const live = new Set(calculators.filter((c) => !c.hidden).map((c) => c.href.slice(1)));

test("launcher eval set: about 100 questions, unique ids, known tags, some of each kind", () => {
  assert.ok(questions.length >= 100, `${questions.length} questions`);
  assert.equal(new Set(questions.map((q) => q.id)).size, questions.length);
  const tags = new Set(["units", "typo", "vague", "none"]);
  for (const q of questions) for (const tag of q.tags) assert.ok(tags.has(tag), `${q.id}: tag ${tag}`);
  for (const tag of tags) assert.ok(questions.filter((q) => q.tags.includes(tag)).length >= 5, tag);
  for (const q of questions) assert.equal(q.expect === null, q.tags.includes("none"), `${q.id}: "none" tag iff no calculator`);
});

function checkAnswerable(set: Question[]) {
  for (const q of set) {
    for (const slug of [q.expect, ...(q.also ?? [])].filter((s): s is string => s !== null)) {
      assert.ok(live.has(slug), `${q.id}: no calculator ${slug}`);
    }
    if (q.expect === null) {
      assert.deepEqual(q.inputs, {}, q.id);
      continue;
    }
    const schema = findSchema(`/${q.expect}`);
    if (!schema) {
      assert.deepEqual(q.inputs, {}, `${q.id}: ${q.expect} has no schema, so no inputs can be checked`);
      continue;
    }
    for (const [key, value] of Object.entries(q.inputs)) {
      const input = schema.inputs.find((i) => i.key === key);
      const choice = schema.choices?.find((c) => c.key === key);
      assert.ok(input || choice, `${q.id}: ${q.expect} has no input ${key}`);
      if (input) {
        assert.equal(typeof value, "number", `${q.id}: ${key}`);
        assert.ok((value as number) >= input.min && (value as number) <= input.max, `${q.id}: ${key}=${value} outside ${input.min}–${input.max}`);
      } else {
        assert.ok(choice!.options.some((o) => o.value === value), `${q.id}: ${key}=${value} is not an option`);
      }
    }
  }
}

test("launcher eval set: every calculator exists and every input is a key of its schema, in range", () => {
  checkAnswerable(questions);
});

test("held-out set: about 30 new questions, ids apart from the tuning set, OD and eye-safety phrasings, all answerable", () => {
  const heldout = loadQuestions("heldout");
  assert.ok(heldout.length >= 30, `${heldout.length} questions`);
  const ids = new Set(questions.map((q) => q.id));
  assert.equal(new Set(heldout.map((q) => q.id)).size, heldout.length);
  for (const q of heldout) assert.ok(!ids.has(q.id), `${q.id} is also in questions.json`);
  const asked = new Set(questions.map((q) => q.q.toLowerCase()));
  for (const q of heldout) assert.ok(!asked.has(q.q.toLowerCase()), `${q.id} repeats a tuning question`);
  assert.ok(heldout.filter((q) => q.expect === "laser-safety/optical-density" || q.expect === "laser-safety/od-requirements").length >= 4);
  assert.ok(heldout.filter((q) => q.id.startsWith("h-eye-")).length >= 4);
  assert.ok(heldout.filter((q) => q.tags.includes("none")).length >= 3);
  for (const q of heldout) assert.equal(q.expect === null, q.tags.includes("none"), `${q.id}: "none" tag iff no calculator`);
  checkAnswerable(heldout);
});

test("baseline: numbers and units, as people type them", () => {
  const read = (s: string) => parseQuantities(s).map((q) => [q.value, q.unitText ?? null]);
  assert.deepEqual(read("NOHD for a 5 W 532nm laser, 1.2 mrad"), [[5, "W"], [532, "nm"], [1.2, "mrad"]]);
  assert.deepEqual(read("-28 dBm and 0.25 dB/km, 10 uM, 1e-14, 30,000 e-"), [[-28, "dBm"], [0.25, "dB/km"], [10, "uM"], [1e-14, null], [30000, "e-"]]);
  assert.deepEqual(read("at 25C, 300 K, 20x, 2 mirrors"), [[25, "C"], [300, "K"], [20, "x"], [2, null]]);
  const [f] = parseQuantities("NA of an f/2.8 lens");
  assert.deepEqual(f.context, ["f", "number"]);
  const [wave] = parseQuantities("a λ/10 wavefront");
  assert.deepEqual([wave.value, wave.unitText], [0.1, "waves"]);
});

test("baseline: fills a page's inputs in its own units, and declines nothing it finds", () => {
  const nohd = findSchema("/laser-safety/nohd")!;
  assert.deepEqual(fillInputs(nohd, "NOHD for a 5 W 532 nm laser with 1.2 mrad divergence"), { power: 5000, wavelength: 532, divergence: 1.2 });
  const result = launch("free spectral range of a 2 mm etalon");
  assert.equal(result.candidates[0], "spectroscopy/etalon-fsr");
  assert.equal(result.url, "/spectroscopy/etalon-fsr?d=2000");
  assert.ok(result.candidates.length <= 3);
});

test("scorer: top 1 / top 3, also-accepted pages, inputs against defaults, declining", () => {
  const q = { id: "t", q: "", expect: "laser-safety/nohd", also: ["laser-safety/mpe"], inputs: { power: 5000 }, tags: [] };
  const right = scoreOne(q, { candidates: ["laser-safety/nohd"], inputs: { power: 5000, wavelength: 1064 }, url: null });
  assert.deepEqual([right.top1, right.allInputs, right.inputsWrong], [true, false, ["wavelength=1064 (not asked)"]]);
  // Setting an input to the page default is not an error: the URL drops it anyway.
  const wl = findSchema("/laser-safety/nohd")!.inputs.find((i) => i.key === "wavelength")!.default;
  assert.equal(scoreOne(q, { candidates: ["laser-safety/nohd"], inputs: { power: 5000, wavelength: wl }, url: null }).allInputs, true);
  const third = scoreOne(q, { candidates: ["a/b", "c/d", "laser-safety/mpe"], inputs: {}, url: null });
  assert.deepEqual([third.top1, third.top3], [false, true]);
  const none = { id: "n", q: "", expect: null, inputs: {}, tags: ["none"] };
  assert.equal(scoreOne(none, { candidates: [], inputs: {}, url: null }).allInputs, true);
  assert.equal(scoreOne(none, { candidates: ["a/b"], inputs: {}, url: "/a/b" }).top1, false);
});

test("baseline: powers of ten as people and this site write them, in one number", () => {
  const read = (s: string) => parseQuantities(s).map((q) => [q.value, q.unitText ?? null]);
  assert.deepEqual(read("1.2 × 10^3 W, 1.2 × 10³ W, 1x10^-14, 1 × 10⁻¹⁴, 10^-14"), [[1200, "W"], [1200, "W"], [1e-14, null], [1e-14, null], [1e-14, null]]);
  // Two numbers with a × between them stay two.
  assert.deepEqual(parseQuantities("2 × 100, 2 x 10 mm").map((q) => q.value), [2, 100, 2, 10]);
  const nohd = findSchema("/laser-safety/nohd")!;
  for (const power of ["1.2 × 10^3 W", "1.2 × 10³ W", "1200 W"]) {
    assert.deepEqual(fillInputs(nohd, `NOHD of a ${power} laser at 1064 nm, 2 mm beam, 1 mrad divergence`),
      { power: 1.2e6, wavelength: 1064, beamDia: 2, divergence: 1 }, power);
  }
});

test("baseline: a digit inside a unit is part of the unit", () => {
  const read = (s: string) => parseQuantities(s).map((q) => [q.value, q.unit?.dim, q.unit?.factor]);
  assert.deepEqual(read("1000 cm-1, 1000 cm⁻¹, 1000 cm^-1"), [1, 2, 3].map(() => [1000, "wavenumber", 100]));
  assert.deepEqual(read("5 W/cm^2, 3 mm^2"), [[5, "irradiance", 1e4], [3, "area", 1e-6]]);
  // A compound unit the table doesn't list is not its first half.
  assert.deepEqual(read("30 pm/V, 0.5 dB/m, 500 MHz·km").map(([, dim]) => dim), ["other", "other", "other"]);
  const raman = findSchema("/spectroscopy/raman-shift")!;
  assert.deepEqual(fillInputs(raman, "Raman shift of 1000 cm-1 with a 785 nm laser"), { ramanShiftCm: 1000, laserWavelength: 785 });
  const scintillation = findSchema("/free-space-comms/scintillation")!;
  for (const cn2 of ["1e-14 m^-2/3", "1 × 10⁻¹⁴ m^(−2/3)", "10^-14"]) {
    assert.deepEqual(fillInputs(scintillation, `Scintillation over 2 km at 1550 nm with Cn2 = ${cn2}`), { cz: 1e-14, wavelength: 1550, distance: 2 }, cn2);
  }
});

test("baseline: everyday words don't pick an option of the same spelling", () => {
  const dmd = findSchema("/spatial-light-modulators/dmd-diffraction")!;
  assert.deepEqual(fillInputs(dmd, "DMD at 532 nm off blaze"), { wavelength: 532 });
  assert.deepEqual(fillInputs(dmd, "DMD at 532 nm, off state"), { wavelength: 532, state: "off" });
  // "in" is indium and "be" beryllium.
  for (const slug of ["thin-film/thermal-evaporation", "materials/x-ray-optics"]) {
    const schema = findSchema(`/${slug}`)!;
    const filled = fillInputs(schema, "what would it be in vacuum");
    for (const { key } of schema.choices ?? []) assert.ok(!(key in filled), `${slug} ${key}=${filled[key]}`);
  }
});
