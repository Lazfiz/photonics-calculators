/**
 * Every calculator with all its inputs at their lower limits, all at their upper limits, and at random mixes inside the
 * limits (fixed seeds), through the schema that the page and the API share. tests/api-schemas.test.ts and
 * tests/extreme-inputs.test.ts change one or two inputs at a time. The single cases below are the faults a larger run of
 * the same sweep found (docs/audit/review-2026-12-extremes-2.md).
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { countRatePair } from "../src/lib/count-rate";
import { FWM_SPECTRUM_STEPS, fwmGainSpectrum, fwmLinearMismatch, fwmLossySteps, fwmNetGain } from "../src/physics/wave-optics/four-wave-mixing";
import { schemas } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";
import type { CalculatorSchema } from "../src/schemas/types";

type Inputs = Record<string, number | string>;

/** mulberry32: a small seeded generator, so every run checks the same inputs. */
function random(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (text: string) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

const RANDOM_MIXES = 12;

function mixes(schema: CalculatorSchema): Inputs[] {
  const next = random(seedOf(schema.href));
  const choices = schema.choices ?? [];
  const out: Inputs[] = [];
  const add = (value: (x: CalculatorSchema["inputs"][number]) => number, option: (n: number) => number) => {
    const inputs: Inputs = {};
    for (const c of choices) inputs[c.key] = c.options[option(c.options.length)].value;
    for (const x of schema.inputs) inputs[x.key] = value(x);
    out.push(inputs);
  };
  for (let k = 0; k < Math.max(1, ...choices.map((c) => c.options.length)); k++) {
    add((x) => x.min, (n) => k % n);
    add((x) => x.max, (n) => k % n);
  }
  for (let i = 0; i < RANDOM_MIXES; i++) {
    add((x) => {
      const u = next();
      const inside = x.min > 0 && x.max / x.min > 100 ? x.min * (x.max / x.min) ** next() : x.min + next() * (x.max - x.min);
      // By turns: anywhere inside, mostly at the ends, mostly at the defaults.
      if (i % 3 === 0) return inside;
      if (i % 3 === 1) return u < 0.35 ? x.min : u < 0.7 ? x.max : x.default;
      return u < 0.6 ? x.default : u < 0.7 ? x.min : u < 0.8 ? x.max : inside;
    }, (n) => Math.floor(next() * n));
  }
  return out;
}

function run(href: string, inputs: Inputs) {
  const schema = schemas.find((s) => s.href === href);
  assert.ok(schema, href);
  const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
  assert.ok(parsed.ok, `${href}: ${parsed.ok ? "" : parsed.error}`);
  return runSchema(schema, parsed.values);
}

test("all inputs at their limits and random mixes: no exception, no unexplained null, nothing below absolute zero", () => {
  const found = new Map<string, string>();
  for (const schema of schemas) {
    for (const inputs of mixes(schema)) {
      const at = `${schema.href} ${JSON.stringify(inputs)}`;
      const parsed = parseInputs(schema, new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])));
      if (!parsed.ok) {
        if (/NaN|undefined|Infinity/.test(parsed.error)) found.set(`${schema.href} message`, `${at}: ${parsed.error}`);
        continue;
      }
      let result;
      try {
        result = runSchema(schema, parsed.values);
      } catch (e) {
        found.set(`${schema.href} throws`, `${at} throws ${String(e)}`);
        continue;
      }
      for (const w of result.warnings) if (/\bNaN\b|\bInfinity\b/.test(w)) found.set(`${schema.href} warning`, `${at}: ${w}`);
      for (const o of schema.outputs) {
        const v = result.outputs[o.key];
        if (v === null && result.warnings.length === 0) found.set(`${schema.href} ${o.key}`, `${at}: ${o.key} is null without a warning`);
        if (v !== null && ((o.unit === "°C" && v < -273.15) || (o.unit === "K" && v < 0 && !/change|shift|rise|difference/i.test(o.label)))) {
          found.set(`${schema.href} ${o.key}`, `${at}: ${o.key} = ${v} ${o.unit}`);
        }
      }
    }
  }
  assert.deepEqual([...found.values()], []);
});

/** Inputs that gave a null output whose reason was not stated (or an unrelated warning). */
const UNEXPLAINED: [href: string, inputs: Inputs, output: string][] = [
  ["/wave-optics/sum-frequency", { lambda1: 20000, lambda2: 20000, n1: 5, n2: 5, n3: 5 }, "qpmPeriod"],
  ["/wave-optics/difference-frequency", { lambdaPump: 500, lambdaSignal: 1000, nPump: 1.5, nSignal: 1.5, nIdler: 1.5 }, "qpmPeriod"],
  ["/wave-optics/optical-parametric-amplifier", { pumpWavelength: 500, signalWavelength: 1000, nPump: 1.5, nSignal: 1.5, nIdler: 1.5 }, "qpmPeriod"],
  ["/wave-optics/diode-laser-resonator", { A: 0, B: 0, C: 0 }, "carrierLifetime"],
  ["/wave-optics/diode-laser-resonator", { A: 0, B: 0, C: 0 }, "radiativeShare"],
  ["/wave-optics/diode-laser-resonator", { mirrorR1: 1, mirrorR2: 1, alpha_i: 0 }, "differentialEfficiency"],
  ["/wave-optics/diode-laser-resonator", { mirrorR1: 1, mirrorR2: 1, alpha_i: 0 }, "slopeEfficiency"],
  ["/wave-optics/four-wave-mixing", { wavelengthPump: 1550, wavelengthSignal: 700, pumpPower: 1e7, fiberLength: 1e5 }, "peakGain"],
  ["/wave-optics/four-wave-mixing", { pumpPower: 0, fiberLoss: 10000, fiberLength: 1e5 }, "peakGain"],
  ["/wave-optics/four-wave-mixing", { pumpPower: 0, fiberLoss: 10000, fiberLength: 1e5 }, "signalGain"],
  ["/wave-optics/four-wave-mixing", { pumpPower: 0, fiberLoss: 10000, fiberLength: 1e5 }, "idlerPower"],
  ["/fiber-optics/coupling-efficiency", { sourceNa: 0.5, mfd: 2, lateralOffset: 20, angularMisalign: 5, wavelength: 400 }, "lossDb"],
  ["/fiber-optics/fiber-taper", { initialDia: 10, coreDia: 8.2, na: 0.4, nClad: 1.3, wavelength: 2500, heaterWidth: 0.1, elongation: 500, alpha: 0 }, "taperRatio"],
  ["/free-space-comms/receiver-fov", { qe: 0, ampNoise: 0, dark: 0 }, "backgroundShare"],
  ["/free-space-comms/receiver-fov", { qe: 0, ampNoise: 0, dark: 0 }, "amplifierShare"],
  ["/spectroscopy/pump-probe", { fluence: 100000, epsilonPump: 1000000, pumpAbsorbance: 0.01, groundAbsorbance: 5 }, "deltaTOverT"],
  ["/spectroscopy/terahertz-spectroscopy", { model: "constant", refractiveIndex: 1.5, absorptionCoeff: 100000, thicknessMm: 50 }, "extractedN"],
  ["/spectroscopy/terahertz-spectroscopy", { model: "constant", refractiveIndex: 1.5, absorptionCoeff: 100000, thicknessMm: 50 }, "extractedAlpha"],
];

for (const [href, inputs, output] of UNEXPLAINED) {
  test(`${href} says why ${output} has no value at ${JSON.stringify(inputs)}`, () => {
    const result = run(href, inputs);
    assert.equal(result.outputs[output], null, "this case should have no value");
    assert.ok(result.reasons[output], `no reason; warnings: ${result.warnings.join(" | ")}`);
  });
}

test("a crossover or breakdown temperature below absolute zero is not reported", () => {
  const dark = run("/detectors/dark-current", { darkCurrent25: 1e9, tempFactor: 20, readNoise: 5, exposureTime: 100000 });
  assert.equal(dark.outputs.crossoverTemp, null);
  assert.match(dark.reasons.crossoverTemp, /absolute zero/);
  const apd = run("/detectors/gain-temperature", { detector: "apd", breakdownVoltage: 40, margin: 32, vbrCoeff: 0.02, tempMin: -90, tempMax: 140 });
  assert.equal(apd.outputs.breakdownTemp, null);
  assert.match(apd.reasons.breakdownTemp, /absolute zero/);
});

test("a fibre amplifier that gives out more power than it takes in says so", () => {
  // The two-level model conserves photons, so photons moved to a shorter wavelength bring energy of their own.
  const inputs = { pumpPower: 5000, inputPower: 20, dopantConc: 1e27, overlapSignal: 0.2, pumpWavelength: 2200, signalWavelength: 400, sigmaAPump: 92, sigmaESignal: 60 };
  const amp = run("/fiber-optics/fiber-amplifier", inputs);
  assert.ok(10 ** ((amp.outputs.outputPower as number) / 10) > 5100, "more than the 5100 mW put in");
  assert.ok(amp.warnings.some((w) => /more power than/.test(w)), amp.warnings.join(" | "));
  const doped = run("/fiber-optics/rare-earth-doped", {
    pumpPower: 5000, signalPower: 20, coreRadius: 3, pumpWavelength: 1900, signalWavelength: 900, sigmaAPump: 50, sigmaEPump: 0, sigmaASignal: 0, sigmaESignal: 60,
    dopantConcentration: 5000, fiberLength: 20,
  });
  assert.ok(doped.warnings.some((w) => /more power than/.test(w)), doped.warnings.join(" | "));
  for (const href of ["/fiber-optics/fiber-amplifier", "/fiber-optics/rare-earth-doped"]) {
    assert.ok(!run(href, {}).warnings.some((w) => /more power than/.test(w)), `${href} at its defaults`);
  }
});

test("a terahertz slab transmission above 100 % is flagged", () => {
  const inputs = { model: "constant", freqStart: 0.01, freqEnd: 0.02, freq: 0.01, thicknessMm: 0.1, refractiveIndex: 1, absorptionCoeff: 5 };
  const r = run("/spectroscopy/terahertz-spectroscopy", inputs);
  assert.ok((r.outputs.transmission as number) > 100);
  assert.ok(r.warnings.some((w) => /above 100 %/.test(w)), r.warnings.join(" | "));
  assert.ok(!run("/spectroscopy/terahertz-spectroscopy", {}).warnings.some((w) => /above 100 %/.test(w)));
});

test("film stress: a strain beyond 100 % or a substrate rolled tighter than its thickness is flagged", () => {
  const film = run("/thin-film/stress-measurement", { radius: 0.1, substrateThickness: 100, youngsModulus: 1500, thickness: 100, filmModulus: 0.1, deflectionBeforeUm: 10000, deflectionUm: -10000 });
  assert.ok(Math.abs(film.outputs.strain as number) > 1e6);
  assert.ok(film.warnings.some((w) => /100 %/.test(w)), film.warnings.join(" | "));
  const coating = run("/thin-film/coating-stress", { sigmaFilm: -10000, dFilm: 500, eSub: 0.1, nuSub: 0.5, tSub: 0.01, numLayers: 1 });
  assert.ok(coating.warnings.some((w) => /radius of curvature/.test(w)), coating.warnings.join(" | "));
  assert.deepEqual(run("/thin-film/stress-measurement", {}).warnings, []);
  assert.deepEqual(run("/thin-film/coating-stress", {}).warnings, []);
});

test("a Geiger-mode diode with more dark counts than it can record says so", () => {
  const r = run("/detectors/geiger-mode-avalanche", { darkCountRate: 1e8, temperature: 40, deadTime: 1000 });
  assert.ok((r.si.darkCountRate as number) > (r.si.maxCountRate as number)); // both in 1/s
  assert.ok(r.warnings.some((w) => /dark count rate is above/.test(w)), r.warnings.join(" | "));
  assert.ok(!run("/detectors/geiger-mode-avalanche", {}).warnings.some((w) => /dark count rate is above/.test(w)));
});

test("four-wave mixing: the gain spectrum of a long lossy fibre stays affordable and close to the full result", () => {
  // The chart took 401 points of up to 10⁶ segments: 12.7 s for the first fibre.
  const span = 2 * Math.PI * 1e12;
  for (const [gamma, pump, alpha, length] of [[6e-3, 0.856, 0.5, 566], [6e-3, 5, 0.23, 1500], [0.01, 100, 0.05, 1000], [0.01, 1, 7e-5, 1e5]]) {
    const needed = fwmLossySteps(gamma, pump, alpha, length);
    assert.ok(needed > 2 * FWM_SPECTRUM_STEPS, `${needed} segments`);
    const spectrum = fwmGainSpectrum(gamma, pump, -1e-28, 0, alpha, length, span);
    assert.equal(spectrum.length, 401);
    for (const i of [0, 90, 200, 260, 330]) {
      const full = fwmNetGain(gamma, pump, fwmLinearMismatch(-1e-28, spectrum[i].omega), alpha, length);
      assert.ok(Math.abs(10 * Math.log10(spectrum[i].gain / full)) < 0.05, `${spectrum[i].gain} against ${full}`);
    }
  }
  // Without loss, or with an ordinary one, every point is the full result.
  for (const alpha of [0, 5e-5]) {
    const usual = fwmGainSpectrum(6e-3, 0.856, -1e-28, 1e-55, alpha, 566, span);
    for (const i of [0, 77, 200, 333, 400]) {
      const omega = ((i - 200) / 200) * span;
      assert.equal(usual[i].omega, omega);
      assert.equal(usual[i].gain, fwmNetGain(6e-3, 0.856, fwmLinearMismatch(-1e-28, omega, 1e-55), alpha, 566));
    }
  }
});

test("four-wave mixing: no peak gain where no detuning phase-matches", () => {
  // Normal dispersion (β₂ > 0, β₄ = 0): κ = 0 is never reached, so cosh²(γPL) is not the gain at any wavelength.
  const r = run("/wave-optics/four-wave-mixing", { beta2: 0.1, beta4: 0 });
  assert.equal(r.outputs.peakGain, null);
  assert.match(r.reasons.peakGain, /No detuning phase-matches/);
});

test("an oscillator pumped far above threshold says that its single-pass gain is the small-signal value", () => {
  const r = run("/wave-optics/optical-parametric-oscillator", { pumpPower: 1e6, dEff: 100 });
  assert.ok((r.outputs.thresholdRatio as number) > 10);
  assert.ok(r.warnings.some((w) => /above threshold/.test(w)), r.warnings.join(" | "));
  assert.deepEqual(run("/wave-optics/optical-parametric-oscillator", {}).warnings, []);
});

test("photon counting: a low count rate is shown in a unit that does not round it to zero", () => {
  assert.equal(countRatePair(1e6 / 1.05, 1e6), "0.952 of 1.000 Mcps");
  assert.equal(countRatePair(999.95, 1000), "1.000 of 1.000 kcps");
  assert.equal(countRatePair(0.5, 1), "0.500 of 1.000 cps");
});
