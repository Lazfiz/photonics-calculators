import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import WorkedExample from "../src/components/worked-example";
import { examples, findExample } from "../src/examples";
import { formatNumber, runExample } from "../src/examples/run";
import { findCalculator } from "../src/registry";
import { parseInputs, runSchema } from "../src/schemas/run";

// Words that pad rather than inform (docs/worked-examples.md, "Voice").
const FILLER = [
  "delve", "crucial", "seamless", "robust", "leverage", "comprehensive", "in conclusion", "it's worth noting",
  "it is worth noting", "it is important to note", "let's", "simply", "easily", "straightforward", "game-changer",
  "unlock", "harness", "elevate", "journey", "navigate", "landscape", "realm", "furthermore", "moreover",
  "in today's", "whether you're", "dive into", "boasts", "cutting-edge", "state-of-the-art", "!",
];

/**
 * Notes an example's run may carry, by page, each given by how it starts (docs/worked-examples.md, "Fixed notes"). They
 * say how the model works or why an output is empty, and the page gives them for every sensible input. A warning about
 * the case itself (a limit exceeded, inputs outside the model, a rough result) never belongs here: pick other inputs.
 */
const FIXED_NOTES: Record<string, readonly string[]> = {
  "/materials/infrared-glass": ["dn/dT: absolute (in vacuum) at 5.5 µm, 295 K"],
  "/materials/semiconductor-bandgap": ["GaP, Si, Ge: indirect gap"],
  "/polarization/birefringent-polarizer": ["Splitter: the Glan-Taylor window outputs do not apply."],
  "/polarization/brewster-polarizer": ["Lossless plane-parallel plates in air, incoherent between surfaces"],
  "/polarization/fresnel-polarization": ["Convention: time factor", "Total internal reflection: no wave propagates into medium 2 (θ₂ is null)"],
  "/polarization/liquid-crystal-polarizer": ["Twisted or planar cell: nₒ and the tilt do not apply.", "Not modelled: pretilt"],
  "/polarization/optical-activity": ["Predict mode: [α] from the measured rotation does not apply."],
  "/polarization/orthoconoscopic": ["The page's interference colour, extinction positions and transmission curves are not part of the API"],
  "/polarization/polarizer-types": ["Catalogue minima for one Thorlabs product family per type"],
  "/wave-optics/self-phase-modulation": ["P₀ < P_cr: no self-focusing collapse, so the self-focusing distance has no value."],
  "/laser-safety/thermal-lens-hazard": ["Checked against a range, not an exact value"],
  "/laser-safety/uv-exposure": ["These are ICNIRP 2004 limits for incoherent UV (lamps, LEDs)."],
  "/laser-safety/uv-hazard": ["These are ICNIRP 2004 limits for incoherent UV (lamps, LEDs)."],
  "/laser-safety/scanning-mpe": ["The eye is taken on the centre of the scan line", "Not modelled: the turning points at the ends of the scan line"],
  "/spectroscopy/spectral-deconvolution": ["The vibronic-model outputs are empty in bands mode."],
  "/spectroscopy/spectral-resolution": ["The Airy FWHM applies to the Fabry-Pérot mode only."],
  "/thin-film/adhesion-testing": ["Only the outputs of the chosen method are filled"],
  "/thin-film/emissivity-control": ["The substrate is taken as opaque (ε = 1 − R)"],
  "/thin-film/heat-mirror": ["Normal (not hemispherical) emittance over 2.5–50 µm"],
  "/thin-film/ion-assisted-deposition": ["Singly charged ions; the current density is the one measured at the substrate"],
  "/thin-film/metal-dielectric": ["n and k are held constant"],
  "/thin-film/phase-shift-coating": ["Phases use e^(−iωt) (Born & Wolf)"],
  "/thin-film/plasma-deposition": ["Argon carrier gas only; floating wall"],
  "/thin-film/protected-silver": ["Ag is the template-stripped silver of Yang et al. (2015), the best case"],
  "/thin-film/spectrophotometry": ["n and k are constant in wavelength"],
  "/thin-film/wedge-film": ["Small-wedge model: the film thickness grows linearly"],
  "/fiber-optics/fiber-optic-sensor": [
    "Only the outputs of the chosen sensor type are computed", "Mach-Zehnder outputs apply only to", "EFPI outputs apply only to", "Evanescent outputs apply only to",
  ],
  "/fiber-optics/fiber-taper": ["The waist guide is multimode (V_clad above 2.405); an adiabatic taper still keeps the light in the fundamental mode."],
  "/detectors/cooling-benefit": ["Si dark current is modelled as ideal depletion generation", "InGaAs dark current is modelled as pure diffusion"],
  "/detectors/photodiode-speed": ["The drift share is at least 70.7 %, so the diffusion tail never pulls the response below −3 dB"],
  "/imaging/afocal": ["The system is afocal (spacing within 1 µm of f₁ + f₂)"],
  "/imaging/pupil-matching": ["The exit pupil is not larger than the eye pupil"],
};

const textOf = (example: (typeof examples)[number]) => {
  const run = runExample(example);
  return [example.title, example.scenario, ...run.steps, run.check.text].join("\n");
};

test("worked examples: at least ten, one per page, each on a live calculator page with a schema", () => {
  assert.ok(examples.length >= 10);
  assert.equal(new Set(examples.map((e) => e.href)).size, examples.length, "one example per page");
  for (const example of examples) {
    assert.ok(findCalculator(example.href), `${example.href} is not a calculator page`);
    assert.equal(findExample(example.href), example);
  }
});

test("worked examples: the shared link reproduces the inputs through the same parser as the API, within range", () => {
  for (const example of examples) {
    const run = runExample(example);
    const query = new URL(run.url, "https://example.org").searchParams;
    assert.deepEqual(Object.fromEntries(query), Object.fromEntries(Object.entries(example.inputs).map(([k, v]) => [k, String(v)])));
    const parsed = parseInputs(run.schema, query);
    assert.ok(parsed.ok, `${example.href}: ${!parsed.ok && parsed.error}`);
    assert.deepEqual(runSchema(run.schema, parsed.values).outputs, run.run.outputs, `${example.href}: the link gives other results`);
  }
});

test("worked examples: every quoted result is finite, nothing warns beyond the fixed notes, and the sanity check passes", () => {
  for (const example of examples) {
    const run = runExample(example);
    const notes = FIXED_NOTES[example.href] ?? [];
    assert.deepEqual(run.run.warnings.filter((w) => !notes.some((note) => w.startsWith(note))), [], `${example.href} warns`);
    assert.deepEqual(notes.filter((note) => !run.run.warnings.some((w) => w.startsWith(note))), [], `${example.href}: a fixed note it no longer gives`);
    assert.ok(example.results.length >= 1, example.href);
    for (const { key } of run.results) assert.ok(Number.isFinite(run.context.out(key)), `${example.href} ${key}`);
    assert.ok(run.steps.length >= 2 && run.steps.length <= 5, `${example.href}: 2 to 5 steps`);
    assert.ok(run.check.pass, `${example.href}: sanity check fails: ${run.check.text}`);
  }
});

test("worked examples: fixed notes are allowed only on pages that have an example", () => {
  for (const href of Object.keys(FIXED_NOTES)) assert.ok(findExample(href), href);
});

test("worked examples: the rendered section shows each result as the calculator computes it", () => {
  for (const example of examples) {
    const run = runExample(example);
    const html = renderToStaticMarkup(createElement(WorkedExample, { run }));
    for (const result of run.results) {
      const expected = formatNumber(run.run.outputs[result.key] as number, result.digits);
      assert.ok(result.value.startsWith(expected), `${example.href} ${result.key}: ${result.value} vs ${expected}`);
      assert.ok(html.includes(result.value.replaceAll("&", "&amp;")), `${example.href}: ${result.value} not shown`);
    }
    assert.ok(html.includes(`href="${run.url.replaceAll("&", "&amp;")}"`), `${example.href}: no link with the inputs`);
  }
});

test("worked examples: plain voice, no filler, no hyphen for a minus sign", () => {
  for (const example of examples) {
    const text = textOf(example).toLowerCase();
    for (const word of FILLER) assert.ok(!text.includes(word), `${example.href}: "${word}"`);
    assert.ok(!/(^|[\s(=])-\d/.test(text), `${example.href}: a hyphen used as a minus sign`);
    // "I" only as a capital word on its own: symbols such as θi are not first person.
    const raw = textOf(example);
    assert.ok(!/(^|[\s"(])I\b/.test(raw) && !/\b(we|our|my)\b/.test(text), `${example.href}: first person`);
  }
});

test("formatNumber: significant figures, grouping, powers of ten and the minus sign", () => {
  assert.equal(formatNumber(0.0781234), "0.0781");
  assert.equal(formatNumber(588.6), "589");
  assert.equal(formatNumber(13624.1, 5), "13\u2009624");
  assert.equal(formatNumber(406000), "4.06 × 10⁵");
  assert.equal(formatNumber(-13.2), "−13.2");
  assert.equal(formatNumber(2e-5), "2.00 × 10⁻⁵");
  assert.equal(formatNumber(0), "0");
});

/** A run of one page's example, and everything it says. */
function told(href: string) {
  const run = runExample(findExample(href)!);
  return { out: run.context.out, inputs: run.context.inputs, text: [findExample(href)!.scenario, ...run.steps, run.check.text].join(" ").replace(/\s/g, " ") };
}

// docs/audit/review-2026-12.md: a number in the text that didn't follow from the formula or the case it stands with.
test("worked examples: the numbers in the text follow from the formula beside them", () => {
  const airy = told("/imaging/airy-disk");
  const coefficient = Number(/\(([\d.]+) λ \/ NA\)/.exec(airy.text)![1]);
  assert.equal(formatNumber((coefficient * 488) / 0.9), formatNumber(airy.out("fwhm")));

  // 8/θ² is 75.1 dBi for the 0.5 mrad half-angle, not for the 1 mrad full angle entered.
  const link = told("/free-space-comms/link-budget");
  const half = Number(/half-angle of ([\d.]+) mrad/.exec(link.text)![1]);
  assert.ok(Math.abs(10 * Math.log10(8 / (half * 1e-3) ** 2) - link.out("txGain")) < 1e-9);

  // One sample per 633 nm fringe: Nyquist is 1/(2 × 633 nm) = 7899 cm⁻¹. Both zero crossings would give twice that.
  const ftir = told("/spectroscopy/ftir-resolution");
  assert.match(ftir.text, /one sample per fringe of its 633 nm HeNe/);
  assert.ok(Math.abs(1 / (2 * 633e-7) - (ftir.inputs.spectralRange as number)) < 1);
  assert.match(ftir.text, /half the 20\.0 kHz sample rate/);

  // 3.50 is halfway between orders in both grating directions (tests/spatial-light-modulators-dmd-diffraction: 23, 23, 16, 16 %).
  assert.match(told("/spatial-light-modulators/dmd-diffraction").text, /splits among the four orders/);

  const oval = told("/fiber-optics/birefringence-fiber");
  const times = Number(/about (\d+) times more birefringent/.exec(oval.text)![1]);
  assert.ok(Math.abs(times / (4e-4 / oval.out("geometricB")) - 1) < 0.02, `${times}`);
});

test("worked examples: bend-insensitive compares the two mode fields at one wavelength, where both are single-mode", () => {
  const { out, inputs, text } = told("/fiber-optics/bend-insensitive");
  assert.ok((inputs.wavelength as number) > out("designCutoff") && (inputs.wavelength as number) > out("smfCutoff"));
  assert.ok(text.includes(`at 1550 nm is ${formatNumber(out("designMfd1550"))} µm, against ${formatNumber(out("smfMfd1550"))} µm`), text);
  assert.ok(!text.includes("1310 nm"));
});
