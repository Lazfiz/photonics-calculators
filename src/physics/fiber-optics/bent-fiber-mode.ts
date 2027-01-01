/**
 * Bend loss of the fundamental (LP01) mode of a step-index, weakly guiding fibre bent to a constant radius R, from the
 * mode of the bent fibre. SI units in and out: lengths in m, loss coefficients in 1/m (power, P(z) = P₀ e^(−αz)).
 * Model tier: numerical solution of the scalar wave equation.
 *
 * A bent fibre guides like a straight one whose index rises outwards, n'(x, y) = n(x, y)(1 + x/R_eff), with x towards
 * the outside of the bend (Schermer & Cole, IEEE J. Quantum Electron. 43, 899 (2007), doi:10.1109/JQE.2007.903364,
 * eqs. 3 and 4). With lengths in units of the core radius a and λ = a²(β² − k²n₂²):
 *   ∇²U + [V² f(r) + t x] U = λ U,   f = 1 in the core and 0 outside,   t = 2 β² a³ / R_eff.
 * Beyond the caustic x_c = λ/t the tilted cladding is denser than the mode and the field radiates.
 *
 * 1. Bound mode: the tilt is held constant beyond x_m, half-way between the core edge and the caustic, as Schermer &
 *    Cole do for their mode solver. The field is expanded in cos(mθ) with a finite-volume grid in r, and the largest
 *    eigenvalue is found by shifted inverse iteration. The bend moves the field outwards and changes λ; Marcuse's
 *    formula (J. Opt. Soc. Am. 66, 216 (1976)) keeps the straight fibre's field and λ, which is why it gives far too
 *    much loss for cores well above 10 µm.
 * 2. Loss by the golden rule, from that mode into the continuum Ai[(λ + q² − t x)/t^(2/3)] e^(iqy) of the tilted cladding:
 *   |Im λ| = V⁴ / (2 t^(1/3) ∬U²) ∫dq |∬_core U Ai[(λ + q² − t x)/t^(2/3)] cos(qy) dx dy|²,   α = |Im λ| / (β a²).
 *
 * Checked in tests/fiber-bent-mode.test.ts against the beam-propagation results of Schermer & Cole (cores of 6 to
 * 25 µm, within 10 %) and against a separate two-dimensional finite-difference solution with an absorbing edge (within 5 %).
 * Not included: reflections from the cladding/coating boundary (ripples in R and λ) and the transition loss where a
 * bend starts and ends.
 */
import { DB_PER_E_FOLD } from "../math";
import { MIN_V, elastoOpticBendRadius, lp01Mode, vNumber, type Lp01Mode, type StepIndexFiber } from "./macro-bending-loss";

/** Largest V solved: a fibre with a larger one guides more than a hundred modes, and its LP01 loss says little about it. */
export const MAX_BENT_V = 20;

/** Smallest caustic distance from the axis, in core radii: closer than this the mode is no longer bound by the core. */
export const MIN_CAUSTIC = 1.05;

/** Largest |Im λ|/λ accepted: a mode that leaks faster than this is not a bound mode with a small loss any more. */
export const MAX_LEAKAGE = 0.1;

/** Airy function Ai(z)·exp(⅔ z^(3/2)) for z ≥ 0. */
export function airyAiScaled(z: number): number {
  if (z > 6) {
    // Asymptotic series in 1/ζ (DLMF 9.7.5), ζ = ⅔ z^(3/2) > 9.8: the first term left out is below 1e-6.
    const s = 1 / ((2 / 3) * z * Math.sqrt(z));
    return (1 - s * (5 / 72 - s * (385 / 10368 - s * (0.037993059127800640 - s * (0.057649190412669721 - s * 0.11609906402551541))))) /
      (2 * Math.sqrt(Math.PI) * Math.sqrt(Math.sqrt(z)));
  }
  // Maclaurin series (DLMF 9.4.1): Ai(z) = c₁ f(z) − c₂ g(z).
  const z3 = z * z * z;
  let f = 1, g = z, tf = 1, tg = z;
  for (let k = 1; k < 60; k++) {
    tf *= z3 / ((3 * k - 1) * (3 * k));
    tg *= z3 / ((3 * k) * (3 * k + 1));
    f += tf;
    g += tg;
    if (tf + tg < 1e-17 * f) break;
  }
  return (0.355028053887817239 * f - 0.258819403792806798 * g) * Math.exp((2 / 3) * z * Math.sqrt(z));
}

/** Invert the G×G symmetric positive-definite matrix stored at m[o…], in place (Gauss–Jordan without pivoting). */
function invertInPlace(m: Float64Array, o: number, G: number) {
  for (let p = 0; p < G; p++) {
    const d = 1 / m[o + p * G + p];
    m[o + p * G + p] = 1;
    for (let j = 0; j < G; j++) m[o + p * G + j] *= d;
    for (let i = 0; i < G; i++) {
      if (i === p) continue;
      const f = m[o + i * G + p];
      m[o + i * G + p] = 0;
      for (let j = 0; j < G; j++) m[o + i * G + j] -= f * m[o + p * G + j];
    }
  }
}

interface Grid {
  /** Cell centres and areas r dr (units of a), number of cells inside the core. */
  r: Float64Array; area: Float64Array; core: number;
  /** Diagonal flux term and coupling to the next cell, of the matrix made symmetric with √area. */
  flux: Float64Array; off: Float64Array;
}

/** Cells of equal width in the core, growing by a constant factor outside it up to rMax. */
function radialGrid(core: number, outer: number, rMax: number): Grid {
  const h = 1 / core;
  let lo = 1, hi = 3;
  for (let i = 0; i < 60; i++) {
    const q = (lo + hi) / 2;
    if ((h * q * (q ** outer - 1)) / (q - 1) < rMax - 1) lo = q;
    else hi = q;
  }
  const N = core + outer;
  const face = new Float64Array(N + 1);
  for (let i = 1, dr = h; i <= N; i++) {
    if (i > core) dr *= hi;
    face[i] = i <= core ? i * h : face[i - 1] + dr;
  }
  const r = new Float64Array(N), area = new Float64Array(N), flux = new Float64Array(N), off = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    r[i] = (face[i] + face[i + 1]) / 2;
    area[i] = r[i] * (face[i + 1] - face[i]);
  }
  for (let i = 0; i < N; i++) {
    const g = face[i + 1] / ((i + 1 < N ? r[i + 1] : face[N]) - r[i]); // the field is zero at rMax
    flux[i] += g / area[i];
    if (i + 1 < N) {
      flux[i + 1] += g / area[i + 1];
      off[i] = g / Math.sqrt(area[i] * area[i + 1]);
    }
  }
  return { r, area, core, flux, off };
}

/**
 * Largest eigenvalue of ∇² + V² f(r) + t·min(x, xm) with G cosine harmonics; `u` (cells × harmonics, scaled by √area)
 * holds the start vector and returns the normalised mode. The shift ρ + |residual| stays above the eigenvalue it
 * converges to, so the iteration cannot settle on a higher-order mode.
 */
function groundState(grid: Grid, V: number, t: number, xm: number, G: number, u: Float64Array, warm: boolean): number {
  const { r, core, flux, off } = grid;
  const N = r.length;
  const A = new Float64Array(N * G * G); // diagonal blocks
  const s = new Float64Array(2 * G + 1);
  for (let i = 0; i < N; i++) {
    const o = i * G * G;
    // ⟨m|x|n⟩ with the normalised angular functions 1/√(2π), cos(mθ)/√π.
    for (let m = 0; m < G; m++) {
      A[o + m * G + m] = (i < core ? V * V : 0) - (m / r[i]) ** 2 - flux[i];
      if (m + 1 < G) A[o + m * G + m + 1] = A[o + (m + 1) * G + m] = t * r[i] * (m === 0 ? Math.SQRT1_2 : 0.5);
    }
    if (t > 0 && r[i] > xm) {
      // Take away t (r cos θ − xm) where it is positive, |θ| < θc; s[k] = ∫ cos kθ dθ over that arc.
      const c = Math.acos(xm / r[i]);
      s[0] = 2 * c;
      for (let k = 1; k <= 2 * G; k++) s[k] = (2 * Math.sin(k * c)) / k;
      const part = (k: number) => (r[i] * (s[k + 1] + s[Math.abs(k - 1)])) / 2 - xm * s[k];
      for (let m = 0; m < G; m++) {
        for (let n = m; n < G; n++) {
          const norm = (m === 0 ? Math.SQRT1_2 : 1) * (n === 0 ? Math.SQRT1_2 : 1);
          const d = ((t * norm) / (2 * Math.PI)) * (part(m + n) + part(n - m));
          A[o + m * G + n] -= d;
          if (n > m) A[o + n * G + m] -= d;
        }
      }
    }
  }
  const multiply = (x: Float64Array, y: Float64Array) => {
    for (let i = 0; i < N; i++) {
      for (let m = 0; m < G; m++) {
        let v = (i > 0 ? off[i - 1] * x[(i - 1) * G + m] : 0) + (i + 1 < N ? off[i] * x[(i + 1) * G + m] : 0);
        for (let n = 0; n < G; n++) v += A[i * G * G + m * G + n] * x[i * G + n];
        y[i * G + m] = v;
      }
    }
  };
  const normalise = (x: Float64Array) => {
    let n = 0;
    for (let i = 0; i < x.length; i++) n += x[i] * x[i];
    n = 1 / Math.sqrt(n);
    for (let i = 0; i < x.length; i++) x[i] *= n;
  };
  const inv = new Float64Array(A.length), y = new Float64Array(N * G), w = new Float64Array(G);
  let sigma = V * V + t; // above the whole potential, so above every eigenvalue
  let rho = NaN;
  for (let iteration = warm ? 1 : 0; iteration < 60; iteration++) {
    if (iteration > 0) {
      multiply(u, y);
      rho = 0;
      for (let i = 0; i < u.length; i++) rho += u[i] * y[i];
      let res = 0;
      for (let i = 0; i < u.length; i++) res += (y[i] - rho * u[i]) ** 2;
      res = Math.sqrt(res);
      if (res < 1e-7 * Math.max(Math.abs(rho), 1e-3)) return rho;
      sigma = Math.min(rho + res, V * V + t);
    }
    // Block elimination of (σ − A) u_new = u: the couplings between cells are multiples of the identity.
    for (let i = 0; i < N; i++) {
      const o = i * G * G, p = o - G * G;
      for (let k = 0; k < G * G; k++) inv[o + k] = -A[o + k] - (i > 0 ? off[i - 1] * off[i - 1] * inv[p + k] : 0);
      for (let m = 0; m < G; m++) inv[o + m * G + m] += sigma;
      invertInPlace(inv, o, G);
      for (let m = 0; m < G; m++) w[m] = u[i * G + m] + (i > 0 ? off[i - 1] * u[(i - 1) * G + m] : 0);
      for (let m = 0; m < G; m++) {
        let v = 0;
        for (let n = 0; n < G; n++) v += inv[o + m * G + n] * w[n];
        u[i * G + m] = v;
      }
    }
    for (let i = N - 2; i >= 0; i--) {
      const o = i * G * G;
      for (let m = 0; m < G; m++) {
        let v = 0;
        for (let n = 0; n < G; n++) v += inv[o + m * G + n] * u[(i + 1) * G + n];
        y[m] = off[i] * v;
      }
      for (let m = 0; m < G; m++) u[i * G + m] += y[m];
    }
    normalise(u);
  }
  return NaN;
}

/** Number of cells in the core and outside it, harmonics, and points in the azimuth and in q; finer for larger V. */
function resolution(V: number, rMax: number, refine: number) {
  const s = Math.max(1, V / 6);
  return {
    core: Math.round(24 * s * refine), outer: Math.round((16 + 12 * Math.log(rMax)) * Math.sqrt(s) * refine),
    G: Math.round((5 + 0.6 * V * Math.min(1, V / 6)) * (refine > 1 ? 1.3 : 1)), azimuth: Math.round((10 + 2 * V) * refine), q: Math.round(16 * refine),
  };
}

/**
 * LP01 bend-loss coefficient (1/m, power) at effective bend radius Reff (m). `W` is the straight fibre's cladding
 * parameter at V. NaN when there is no bound mode (caustic within MIN_CAUSTIC core radii), for V outside
 * MIN_V…MAX_BENT_V, or for a non-positive radius; 0 when the loss is too small for a floating-point number.
 * `refine` scales the grid, for convergence tests.
 */
export function bentModeLossCoefficient(f: StepIndexFiber, lambda: number, Reff: number, W: number, refine = 1): number {
  const V = vNumber(f, lambda);
  if (!(Reff > 0) || !(V >= MIN_V) || !(W > 0)) return NaN;
  const k = (2 * Math.PI) / lambda;
  const kn2 = k * Math.sqrt(f.n1 * f.n1 - f.NA * f.NA);
  const t = (2 * ((kn2 * f.a) ** 2 + W * W) * f.a) / Reff;
  // The bend only raises λ above W², so exp[−(4/3)(W² − t)^(3/2)/t] is an upper limit of the decay from the core edge
  // to the caustic: below the smallest floating-point number the loss is zero at any V.
  if (((4 / 3) * Math.max(0, W * W - t) ** 1.5) / t > 800) return 0;
  if (V > MAX_BENT_V) return NaN;
  const rMax = 1 + 9 / Math.sqrt(Math.max(0.5 * (W * W - t), 0.1 * W * W));
  const size = resolution(V, rMax, refine);
  const grid = radialGrid(size.core, size.outer, rMax);
  const { r, area, core } = grid;
  const N = r.length;

  // Straight fibre on the same grid: its known eigenvalue W² removes most of the grid error from the bent one.
  const straight = new Float64Array(N);
  for (let i = 0; i < N; i++) straight[i] = Math.sqrt(area[i]) * (i < core ? 1 : Math.exp(-W * (r[i] - 1)));
  const gridError = groundState(grid, V, 0, Infinity, 1, straight, false) - W * W;

  const G = size.G;
  const u = new Float64Array(N * G);
  for (let i = 0; i < N; i++) u[i * G] = straight[i];
  let lam = Math.max(W * W, t * MIN_CAUSTIC);
  for (let pass = 0; ; pass++) {
    const xm = 1 + 0.5 * (lam / t - 1);
    const next = groundState(grid, V, t, xm, G, u, pass > 0) - gridError;
    if (!(next > t * MIN_CAUSTIC)) return NaN;
    const change = Math.abs(next - lam);
    lam = next;
    if (change * Math.sqrt(lam) < 2e-3 * t) break;
    if (pass === 30) return NaN;
  }

  // A mode with most of its power farther out than the caustic is not held by the core (small V: it is hundreds of core
  // radii wide and any bend strips it off).
  let beyond = 0;
  for (let i = core; i < N; i++) if (r[i] > lam / t) for (let m = 0; m < G; m++) beyond += u[i * G + m] ** 2;
  if (beyond > 0.5) return NaN;

  // Golden rule. Ai(z) is smooth in s = q² − t x; ln Ai is read from a table in s with cubic interpolation.
  const t13 = Math.cbrt(t), t23 = t13 * t13;
  const qMax = 5 * Math.sqrt(t / Math.sqrt(Math.max(lam - t, 0.05 * lam)));
  const steps = 64, s0 = -t, ds = (qMax * qMax + 2 * t) / steps;
  const lnAi = (s: number) => {
    const z = Math.max(0, (lam + s) / t23);
    return Math.log(airyAiScaled(z)) - (2 / 3) * z * Math.sqrt(z);
  };
  const table = new Float64Array(steps + 3);
  const reference = lnAi(s0);
  for (let i = 0; i < table.length; i++) table[i] = lnAi(s0 + Math.max(0, i - 1) * ds) - reference;
  table[0] = 3 * table[1] - 3 * table[2] + table[3];

  const J = size.azimuth;
  const xs = new Float64Array(core * J), ys = new Float64Array(core * J), us = new Float64Array(core * J);
  for (let j = 0; j < J; j++) {
    const theta = ((j + 0.5) * Math.PI) / J;
    for (let i = 0; i < core; i++) {
      let v = u[i * G] * Math.SQRT1_2;
      for (let m = 1; m < G; m++) v += u[i * G + m] * Math.cos(m * theta);
      const p = j * core + i;
      xs[p] = r[i] * Math.cos(theta);
      ys[p] = r[i] * Math.sin(theta);
      us[p] = (v / Math.sqrt(Math.PI)) * Math.sqrt(area[i]) * ((2 * Math.PI) / J); // both halves of the circle
    }
  }
  const dq = qMax / size.q;
  let sum = 0;
  for (let n = 0; n < size.q; n++) {
    const q = (n + 0.5) * dq;
    let overlap = 0;
    for (let p = 0; p < xs.length; p++) {
      const v = (q * q - t * xs[p] - s0) / ds, i = Math.min(steps - 1, Math.floor(v)), d = v - i;
      const a = table[i], b = table[i + 1], c = table[i + 2], e = table[Math.min(i + 3, steps + 2)];
      const ln = b + 0.5 * d * (c - a + d * (2 * a - 5 * b + 4 * c - e + d * (3 * (b - c) + e - a)));
      overlap += us[p] * Math.exp(ln) * Math.cos(q * ys[p]);
    }
    sum += overlap * overlap;
  }
  const imLambda = (V ** 4 / (2 * t13)) * 2 * dq * sum * Math.exp(2 * reference);
  // First-order theory holds while the light leaves slowly compared with how firmly the core holds the mode.
  if (!(imLambda < MAX_LEAKAGE * lam)) return NaN;
  const beta = Math.sqrt(kn2 * kn2 + lam / (f.a * f.a));
  return imLambda / (beta * f.a * f.a);
}

/**
 * Power bend-loss coefficient α, 1/m, at bend radius R (m) without the elasto-optic correction. Pass `mode` (from
 * lp01Mode) to reuse the straight fibre's eigenvalues across radii. NaN where there is no result (bendLossGap says why).
 */
export function bendLossCoefficient(f: StepIndexFiber, lambda: number, R: number, mode: Lp01Mode = lp01Mode(vNumber(f, lambda))): number {
  if (mode.V !== vNumber(f, lambda)) return NaN;
  return R === Infinity && mode.W > 0 ? 0 : bentModeLossCoefficient(f, lambda, R, mode.W);
}

/**
 * Loss of one full turn (length 2πR), dB. With `elastoOptic`, α is taken at R_eff = R/(1 − p_e) and the turn length
 * stays 2πR.
 */
export function bendLossPerTurnDb(
  f: StepIndexFiber, lambda: number, R: number, mode: Lp01Mode = lp01Mode(vNumber(f, lambda)), elastoOptic = false,
): number {
  return DB_PER_E_FOLD * bendLossCoefficient(f, lambda, elastoOptic ? elastoOpticBendRadius(R, f.n1) : R, mode) * 2 * Math.PI * R;
}

/**
 * Loss per turn against bend radius for a log chart: `points` radii from `from` to `to` (m), without those that have no
 * result, up to where the loss drops below `floor` (dB).
 */
export function bendLossVsRadius(
  f: StepIndexFiber, lambda: number, range: { from: number; to: number; points: number }, floor: number, elastoOptic: boolean,
): { R: number[]; dB: number[] } {
  const mode = lp01Mode(vNumber(f, lambda));
  const R: number[] = [], dB: number[] = [];
  for (let i = 0; i < range.points; i++) {
    const r = range.from + (i * (range.to - range.from)) / (range.points - 1);
    const loss = bendLossPerTurnDb(f, lambda, r, mode, elastoOptic);
    if (Number.isNaN(loss)) continue;
    if (loss < floor) break; // the loss only falls from here on
    R.push(r);
    dB.push(loss);
  }
  return { R, dB };
}

/** Why a bend loss came out as NaN, in words for the pages and the API. */
export function bendLossGap(f: StepIndexFiber, lambda: number): string {
  const V = vNumber(f, lambda);
  if (!(V >= MIN_V)) return `No guided mode solution: V must be at least ${MIN_V} and the NA below the core index.`;
  if (V > MAX_BENT_V) return `V is above ${MAX_BENT_V}: the fibre guides more than a hundred modes, and the loss of the fundamental one alone is not worked out there.`;
  return "The bend is so tight that the core no longer holds the mode: the light leaves within a short length, and there is no loss per metre to give.";
}
