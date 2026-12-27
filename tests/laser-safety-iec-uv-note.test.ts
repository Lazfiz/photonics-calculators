import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { iecUvNote, iecUvNotes } from "../src/physics/laser-safety/iec-uv-note";
import { schemas } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";
import type { CalculatorSchema } from "../src/schemas/types";

// Limits: IEC 60825-1:2014, Tables 9 (C₁, C₂), A.1, A.5 and A.6; ICNIRP, Health Phys. 105(3), 271–295 (2013), Tables 5 and 8.

const nm = (x: number) => x * 1e-9;

function run(s: CalculatorSchema, inputs: Record<string, number | string>) {
  const parsed = parseInputs(s, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  assert.ok(parsed.ok, `${s.href}: ${!parsed.ok && parsed.error}`);
  return runSchema(s, parsed.values);
}

test("the note states both limits: C₂ against ICNIRP's step, 1 mm against 3.5 mm", () => {
  // 308 nm, 10 s: 10^(0.2·13) = 398 J/m² against 630; × π/4 (1 mm)² / 10 s = 31.3 µW against 63 W/m² × 9.621 mm² = 606 µW.
  const at308 = iecUvNote(nm(308), 10) ?? "";
  assert.match(at308, /^At 308 nm IEC 60825-1:2014 \(Annex A\) is stricter/);
  assert.match(at308, /398 J\/m² instead of 630 J\/m²/);
  assert.match(at308, /31\.3 µW instead of 606 µW \(averaged over 1 mm, not 3\.5 mm\)/);
  // The skin (3.5 mm in both) and diffuse reflections: the radiant exposure only.
  assert.doesNotMatch(iecUvNote(nm(308), 10, "exposure") ?? "", /beam/);
  // 355 nm: 10⁴ J/m² in both, so only the stop differs, by (3.5/1)² = 12.25: 785 µW against 9.62 mW.
  assert.match(iecUvNote(nm(355), 10) ?? "", /Over 10 s a narrow beam held on the eye may carry 785 µW instead of 9\.62 mW/);
  assert.equal(iecUvNote(nm(355), 10, "exposure"), undefined);
});

test("no note where the limits agree or outside the ultraviolet", () => {
  assert.equal(iecUvNote(nm(355), 1e-8), undefined);
  assert.equal(iecUvNote(nm(308), 1e-8), undefined);
  for (const l of [170, 400, 532, 1550]) assert.equal(iecUvNote(nm(l), 10), undefined, `${l} nm`);
  assert.equal(iecUvNote(nm(310), NaN), undefined);
  assert.equal(iecUvNote(nm(310), Infinity), iecUvNote(nm(310), 3e4), "the limits end at 30 000 s");
  assert.equal(iecUvNotes([nm(308), nm(532), nm(308), nm(355)], 10).length, 2, "one for each ultraviolet line");
});

// The calculators on the ICNIRP eye or skin limits, with a 308 nm beam and 10 s where they ask for a time.
const TIMES = ["exposure", "exposureTime", "eyeExposure"];
const PAGES: Record<string, Record<string, number | string>> = {
  "/free-space-comms/eye-safety-fso": {}, "/laser-safety/corneal-vs-retinal": {}, "/laser-safety/diffuse-reflection": {},
  "/laser-safety/diode-laser-safety": {}, "/laser-safety/exposure-duration": { power: 0.01 }, "/laser-safety/fiber-laser-safety": {},
  "/laser-safety/green-laser-pointer": {}, "/laser-safety/industrial-laser-safety": {}, "/laser-safety/infrared-hazard": {},
  "/laser-safety/interlock-design": { laserPower: 0.01 }, "/laser-safety/lidar-safety": {}, "/laser-safety/medical-laser-safety": {},
  "/laser-safety/mpe": {}, "/laser-safety/nohd": {},
  "/laser-safety/optical-density": {}, "/laser-safety/pulsed-mpe": {}, "/laser-safety/research-lab-safety": {},
  "/laser-safety/scanning-mpe": {}, "/laser-safety/skin-mpe": {}, "/laser-safety/ultrafast-laser-safety": {},
};

test("every page on the ICNIRP limits shows the note, and so does its API", () => {
  for (const [href, more] of Object.entries(PAGES)) {
    const schema = schemas.find((s) => s.href === href);
    assert.ok(schema, href);
    const keys = schema.inputs.map((i) => i.key);
    const base: Record<string, number | string> = { ...more };
    for (const k of TIMES) if (keys.includes(k)) base[k] = 10;
    const notes = (input: Record<string, number | string>) =>
      (run(schema, input).warnings ?? []).filter((w) => w.includes("IEC 60825-1:2014 (Annex A)"));
    assert.equal(notes({ ...base, wavelength: 308 }).length, 1, href);
    assert.equal(notes({ ...base, wavelength: 532 }).length, 0, `${href} at 532 nm`);
  }
  // The multiple-wavelength API has no ultraviolet preset, so only its page shows it.
  for (const href of [...Object.keys(PAGES), "/laser-safety/multiple-wavelength"]) {
    assert.ok(readFileSync(`src/app${href}/page-client.tsx`, "utf8").includes("<IecUvNote "), href);
  }
});

test("a single pulse is compared over its own length", () => {
  const schema = schemas.find((s) => s.href === "/laser-safety/pulsed-mpe")!;
  const notes = (prf: number) =>
    (run(schema, { wavelength: 355, pulseDuration: 10, prf, exposureTime: 10 }).warnings ?? []).filter((w) => w.includes("Annex A"));
  assert.equal(notes(0).length, 0, "10 ns: the two limits agree");
  assert.equal(notes(1000).length, 1, "a train of 10 s");
});
