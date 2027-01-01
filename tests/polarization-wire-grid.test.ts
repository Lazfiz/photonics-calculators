import test from "node:test";
import assert from "node:assert/strict";

import { abs2, add, complex, div, mul, sqrt } from "../src/physics/complex";
import { epsilon_0, c } from "../src/physics/constants";
import { fieldDepth, freeElectronPermittivity, wireGridResponse, wireGridSpectrum } from "../src/physics/polarization/wire-grid";
import { findSchema } from "../src/schemas";
import { parseInputs, runSchema } from "../src/schemas/run";

const um = 1e-6;
function near(actual: number, expected: number, relative: number, label: string) {
  assert.ok(Math.abs(actual / expected - 1) <= relative, `${label}: ${actual} vs ${expected}`);
}
const aluminium = (lambda: number) => freeElectronPermittivity(3.77e7, 10.83, lambda);

/*
 * Reference values from a coupled-wave program written separately (Fourier series of the grating with the inverse rule for E
 * across the strips, after Moharam et al., J. Opt. Soc. Am. A 12, 1068 (1995), doi 10.1364/JOSAA.12.001068), 161 to 321
 * plane waves. E across the strips converges slowly there: about 0.1 % of the transmittance is left.
 */
test("every fill factor against a coupled-wave program: aluminium at 10.6 µm, p 0.83 µm, h 0.1 µm", () => {
  const table: [number, number, number][] = [
    [0.02, 0.15308, 0.99997], [0.05, 0.078318, 0.99979], [0.1, 0.043769, 0.99949], [0.2, 0.018245, 0.99874],
    [0.3, 0.0080958, 0.99724], [0.4, 0.0034742, 0.99419], [0.6, 4.4531e-4, 0.97658], [0.7, 1.0872e-4, 0.95304],
    [0.8, 1.5243e-5, 0.89989], [0.9, 7.2502e-7, 0.74168], [0.95, 1.2661e-7, 0.50199], [0.98, 6.6513e-8, 0.19479],
  ];
  for (const [fill, along, across] of table) {
    const g = wireGridResponse({ period: 0.83 * um, width: fill * 0.83 * um, thickness: 0.1 * um, substrateIndex: 1 }, 10.6 * um, aluminium(10.6 * um));
    near(g.parallel.T, along, 6e-3, `T along, fill ${fill}`);
    near(g.perpendicular.T, across, 4e-3, `T across, fill ${fill}`);
  }
});

test("metals and substrates against the coupled-wave program: infrared, visible, telecom", () => {
  const schema = findSchema("/polarization/wire-grid")!;
  const cases: [Record<string, string>, number, number, number, number][] = [
    // inputs, then T and R along the strips, T and R across them
    [{ metal: "Al", substrateIndex: "1.5", wavelength: "0.55", wireSpacing: "0.144", stripWidth: "0.065", stripThickness: "0.14" }, 3.11805e-4, 0.882679, 0.861052, 0.0507762],
    [{ metal: "Ag", substrateIndex: "1.5", wavelength: "0.7", wireSpacing: "0.15", stripWidth: "0.05", stripThickness: "0.1" }, 0.0863085, 0.86074, 0.959483, 0.0289068],
    [{ metal: "Au", substrateIndex: "1.6953", wavelength: "3.5", wireSpacing: "0.4", stripWidth: "0.2", stripThickness: "0.05" }, 0.0289323, 0.934978, 0.913645, 0.0831597],
  ];
  for (const [inputs, tPar, rPar, tPerp, rPerp] of cases) {
    const parsed = parseInputs(schema, new URLSearchParams(inputs));
    assert.ok(parsed.ok);
    const r = runSchema(schema, parsed.values).outputs as Record<string, number>;
    const label = `${inputs.metal} at ${inputs.wavelength} µm`;
    near(r.tPar, tPar, 1e-3, `${label}: T along`);
    near(r.rPar, rPar, 1e-3, `${label}: R along`);
    near(r.tPerp, tPerp, 1e-3, `${label}: T across`);
    near(r.rPerp, rPerp, 4e-3, `${label}: R across`);
  }
});

test("flat strips of a near-perfect metal: the thin-sheet formulas of Marcuvitz and Ulrich", () => {
  // Along: x = (p/λ) ln csc(πw/2p), T = 4x²/(1 + 4x²). Across, by Babinet: y with the gap in place of w, R = 4y²/(1 + 4y²).
  for (const [p, fill] of [[0.02, 0.5], [0.05, 0.3], [0.05, 0.7]]) {
    const g = wireGridResponse({ period: p * um, width: fill * p * um, thickness: 5e-5 * p * um, substrateIndex: 1 }, um, complex(-1e12));
    const sheet = (f: number) => { const x = p * Math.log(1 / Math.sin((Math.PI * f) / 2)); return (4 * x * x) / (1 + 4 * x * x); };
    near(g.parallel.T, sheet(fill), 4e-3, `T along, p ${p}, fill ${fill}`);
    near(g.perpendicular.R, sheet(1 - fill), 8e-3, `R across, p ${p}, fill ${fill}`);
  }
});

test("a period far below the wavelength: both polarizations see a uniform film of the averaged permittivity", () => {
  // Along the strips ε = fε₁ + (1 − f); across, 1/ε = f/ε₁ + (1 − f) (layers much thinner than λ and than the field depth).
  const film = (e: ReturnType<typeof complex>, h: number, lambda: number, n: number) => {
    const N = sqrt(e), k = (2 * Math.PI * h) / lambda;
    const a = mul(N, complex(k)); // phase; cos and sin of a complex number
    const cos = complex(Math.cos(a.re) * Math.cosh(a.im), -Math.sin(a.re) * Math.sinh(a.im));
    const sin = complex(Math.sin(a.re) * Math.cosh(a.im), Math.cos(a.re) * Math.sinh(a.im));
    const mi = complex(0, -1);
    const B = add(cos, mul(mul(mi, div(sin, N)), complex(n))), C = add(mul(mi, mul(N, sin)), mul(cos, complex(n)));
    return (4 * n) / abs2(add(B, C));
  };
  const lambda = 3 * um, e1 = aluminium(lambda), f = 0.3, n = 1.5, h = 0.03 * um;
  const g = wireGridResponse({ period: 0.2e-9, width: f * 0.2e-9, thickness: h, substrateIndex: n }, lambda, e1);
  near(g.parallel.T, film(add(mul(e1, complex(f)), complex(1 - f)), h, lambda, n), 2e-3, "along");
  near(g.perpendicular.T, film(div(complex(1), add(div(complex(f), e1), complex(1 - f))), h, lambda, n), 2e-3, "across");
});

test("T, R and A stay between 0 and 1 for strips of any height, and higher strips block more where the layer acts as a metal", () => {
  for (const lambda of [0.45, 1.5, 10.6, 100].map((l) => l * um)) {
    for (const fill of [0.01, 0.1, 0.5, 0.9, 0.99]) {
      let last = 1;
      const metallic = lambda > 5 * 0.2 * um && fill * aluminium(lambda).re + 1 - fill < 0; // averaged permittivity, period ≪ λ
      for (const h of [0.002, 0.02, 0.1, 0.5]) {
        const g = wireGridResponse({ period: 0.2 * um, width: fill * 0.2 * um, thickness: h * um, substrateIndex: 1.5 }, lambda, aluminium(lambda));
        for (const s of [g.parallel, g.perpendicular]) {
          for (const v of [s.T, s.R, s.A]) assert.ok(v > 0 && v < 1, `${lambda}, ${fill}, ${h}: ${v}`);
          assert.ok(Math.abs(s.T + s.R + s.A - 1) < 1e-12);
        }
        // Otherwise the layer is a transparent film, and T swings with its height (the coupled-wave program gives the same swings).
        if (metallic) assert.ok(g.parallel.T < last, `higher strips block more: ${lambda}, ${fill}, ${h}`);
        last = g.parallel.T;
      }
    }
  }
});

test("free-electron metal: the DC conductivity at long waves, and the field depth √(2/(ωμ₀σ))", () => {
  const sigma = 3.77e7, lambda = 0.03, w = (2 * Math.PI * c) / lambda;
  near(freeElectronPermittivity(sigma, 10.83, lambda).im * epsilon_0 * w, sigma, 1e-3, "σ");
  near(fieldDepth(freeElectronPermittivity(sigma, 10.83, lambda), lambda), Math.sqrt((2 * epsilon_0 * c * c) / (w * sigma)), 1e-2, "depth");
});

test("a spectrum gives the same values as single wavelengths", () => {
  const g = { period: 0.3 * um, width: 0.1 * um, thickness: 0.1 * um, substrateIndex: 1.5 };
  const points = [0.5, 1, 5].map((l) => ({ lambda: l * um, permittivity: aluminium(l * um) }));
  assert.deepEqual(wireGridSpectrum(g, points), points.map((p) => wireGridResponse(g, p.lambda, p.permittivity)));
});

test("no result for p ≥ λ or a strip width outside 1 % to 99 % of the period", () => {
  const at = (period: number, width: number) => wireGridResponse({ period, width, thickness: 1e-7, substrateIndex: 1 }, 1.55e-6, aluminium(1.55e-6));
  for (const [p, w] of [[1.6e-6, 0.8e-6], [2e-7, 2e-7], [2e-7, 0], [2e-7, 1e-9], [2e-7, 1.99e-7]]) {
    assert.ok(Number.isNaN(at(p, w).parallel.T) && Number.isNaN(at(p, w).extinction), `${p}, ${w}`);
  }
  assert.ok(at(2e-7, 2e-9).parallel.T > 0);
});

test("the page's definition: diffraction into the substrate, and metal data outside their range, are said", () => {
  const schema = findSchema("/polarization/wire-grid")!;
  const run = (q: Record<string, string>) => {
    const parsed = parseInputs(schema, new URLSearchParams(q));
    assert.ok(parsed.ok);
    return runSchema(schema, parsed.values);
  };
  const split = run({ wavelength: "1", wireSpacing: "0.4", stripWidth: "0.2", substrateIndex: "3.5" });
  assert.match(split.warnings.join(" "), /substrate at an angle/);
  assert.equal(split.outputs.aPar, null);
  assert.ok((split.outputs.tPar as number) > 0);
  assert.match(run({ wavelength: "300", wireSpacing: "20", stripWidth: "10" }).warnings.join(" "), /extrapolated/);
  assert.deepEqual(run({}).warnings, []);
});
