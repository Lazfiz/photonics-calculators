// Independent review of the 30 examples added in December 2026: each fault found there, as a test. The references are
// computed here from the formulas, not from the page's own functions.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { findExample } from "../src/examples";
import { formatNumber, runExample } from "../src/examples/run";
import { gaussianMicrobendLoss, sinusoidalMicrobendLoss } from "../src/physics/fiber-optics/microbend";
import { incoherentLosslessFaces } from "../src/physics/thin-film/edge-filter";
import { stackReflectance } from "../src/examples/quarter-waves";
import { findSchema } from "../src/schemas";

const pageSource = (href: string) => readFileSync(join(process.cwd(), "src", "app", href, "page-client.tsx"), "utf8");

function told(href: string) {
  const run = runExample(findExample(href)!);
  return { run, out: run.context.out, text: [findExample(href)!.scenario, ...run.steps, run.check.text].join(" ").replace(/\s/g, " ") };
}

// The page's ±σ is that of a share x/Σx. Without overlap the counts are multinomial: σ = √(p(1 − p)/N), not √(p/N).
test("spectral unmixing: the example's floor is the counting noise of a share", () => {
  const { text } = told("/imaging/spectral-unmixing");
  for (const p of [0.6, 0.3, 0.1]) {
    const floor = `${formatNumber(100 * Math.sqrt((p * (1 - p)) / 5000))} %`;
    assert.ok(text.includes(floor), `${floor} missing: ${text}`);
  }
  assert.ok(!text.includes("√(share/5000)"), text);
});

// 16QAM levels ±a, ±3a: E_s = 10a², noise σ² = N₀/2 per axis, so a/σ = √(SNR/5). That is the way to the border; the neighbour is 2a off.
test("channel capacity: √(SNR/5) is the distance to the decision border, not to the neighbour", () => {
  const { text } = told("/free-space-comms/channel-capacity");
  assert.doesNotMatch(text, /neighbours lie √\(SNR\/5\)/);
  assert.match(text, /border .*√\(SNR\/5\) = 2\.82/);
});

// A sech² pulse has Δν·Δt = 0.3148 (4 ln²(1 + √2)/π²); a soliton laser gives that shape. 200 fs at 800 nm is 3.36 nm wide.
test("Gires-Tournois: the example's pulse width follows from the time-bandwidth product", () => {
  const product = (2 * Math.log(1 + Math.SQRT2) / Math.PI) ** 2;
  assert.ok(Math.abs(product - 0.3148) < 1e-4);
  const width = ((product / 200e-15) * 800e-9 ** 2 / 299792458) * 1e9;
  const { text } = told("/wave-optics/gires-tournois");
  assert.ok(text.includes(`${formatNumber(width, 2)} nm wide`), text);
});

test("cold mirror and injection locking: a count and a yes/no show no decimals", () => {
  const shown = (href: string, key: string) => told(href).run.results.find((r) => r.key === key)!.value;
  assert.equal(shown("/thin-film/cold-mirror", "layerCount"), "41");
  assert.equal(shown("/wave-optics/injection-locking", "locked"), "1");
});

// Between its two outer 50 % points the filter falls below 50 % once more, at 570 nm (47.7 %).
test("wide bandpass: the example says that a ripple dips below one half inside the band", () => {
  const { out, text } = told("/thin-film/wide-bandpass");
  const H = 2.35, L = 1.45;
  const period = (outer: number, inner: number) => Array.from({ length: 12 }, () => [[outer, 0.5], [inner, 1], [outer, 0.5]] as const).flat();
  const T = (nm: number) => incoherentLosslessFaces(
    stackReflectance(period(H, L), 1.52, out("frontLambda0") / nm), stackReflectance(period(L, H), 1.52, out("backLambda0") / nm),
  ).T;
  assert.ok(Math.abs(T(out("passbandShort")) - 0.5) < 1e-4 && Math.abs(T(out("passbandLong")) - 0.5) < 1e-4);
  assert.ok(T(570.14) < 0.478 && T(570.14) > 0.476, `${T(570.14)}`);
  assert.match(text, /dips just below one half/);
});

test("microbend: the step-fibre loss against Petermann's formula, as the page states it", () => {
  const smf = { a: 4.1e-6, n1: 1.4494, NA: 0.1246 }, lambda = 1550e-9;
  const ratio = (mm: number) => gaussianMicrobendLoss(smf, lambda, 20e-9, mm * 1e-3) / sinusoidalMicrobendLoss(smf, lambda, 20e-9, mm * 1e-3);
  assert.ok(Math.abs(1 / ratio(0.5) - 4.18) < 0.02, `0.5 mm: ${1 / ratio(0.5)}`);
  assert.ok(Math.abs(ratio(0.2) - 33.2) < 0.2, `0.2 mm: ${ratio(0.2)}`);
  assert.match(pageSource("/fiber-optics/micro-bend").replace(/\s+/g, " "), /4 times too low at Λ = 0\.5 mm and 33 times too high at 0\.2 mm/);
});

// 1e300 in these fields reached the formulas and printed "Infinity fs²" and "NaN fs"; the tool on the same page refuses it.
test("pages: a field has the upper limit that the page's tool has", () => {
  for (const href of [
    "/wave-optics/gires-tournois", "/thin-film/gradient-index", "/fiber-optics/nonzero-dispersion",
    "/laser-safety/infrared-hazard", "/laser-safety/eye-safe-wavelength", "/laser-safety/thermal-lens-hazard",
  ]) {
    const page = pageSource(href);
    const constants: Record<string, number> = { BAND_MIN: 1460, BAND_MAX: 1625 };
    const num = (s: string | undefined) => (s === undefined ? undefined : constants[s] ?? Number(s));
    for (const input of findSchema(href)!.inputs) {
      const state = new RegExp(`\\[\\w+, (\\w+)\\] = useURLState\\("${input.key}", [^{]*\\{ min: ([\\w.-]+)(?:, max: ([\\w.-]+))? \\}`).exec(page);
      assert.ok(state, `${href} ${input.key}`);
      assert.equal(num(state[3]), input.max, `${href} ${input.key}: limit of the address`);
      const field = page.split("<ValidatedNumberInput").find((s) => s.includes(`onChange={${state[1]}}`))!;
      assert.equal(num(/ max=\{([^}]+)\}/.exec(field.split("/>").find((s) => s.includes("onChange"))!)?.[1]), input.max, `${href} ${input.key}: limit of the field`);
    }
  }
});
