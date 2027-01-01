/**
 * Wire-grid polarizer: metal strips of rectangular section (period p, width w, height h) on a transparent substrate, air
 * above, normal incidence from the air side. SI units (m, S/m). Model tier: exact solution of Maxwell's equations for
 * the ideal grating, solved numerically; the metal is the approximation (measured films differ from each other).
 *
 * Method: lengths in units of 1/k₀, e^(−iωt), Im ε ≥ 0. F is the field along the strips, E (strips along E) or H (strips
 * across E), and G = g ∂F/∂z with g = 1 or 1/ε is its partner; both are continuous from layer to layer. Inside the strip layer
 *   ∂G/∂z = −∂/∂x (g ∂F/∂x) − e F,   e = ε (E along the strips) or 1 (E across).
 * F is expanded in x in a constant and, on each side of a strip edge, polynomials that grow from that edge with its steep
 * slope, and the equation is projected on the same functions (Galerkin). At normal incidence F is symmetric about the
 * middle of a strip and of a gap, so half a period is enough. This gives the matrices R = [g] and Q = (λ/2πp)²[g ′′] − [e]
 * of G = R ∂F/∂z, ∂G/∂z = Q F. The layer is a two-port that links F and G on its two faces; it is built from a thin slice
 * by doubling, which stays stable for strips of any height. Above and below, the fields are plane waves: one of order 0, and
 * evanescent ones that carry no power. Because both sides are projected on the same functions, the power is conserved
 * exactly: what neither leaves nor comes back is absorbed in the metal.
 *
 * Checked against an independent coupled-wave program, and against the thin-sheet formulas of Marcuvitz and Ulrich for
 * thin strips of a near-perfect conductor (tests/polarization-wire-grid.test.ts).
 */

import { abs2, complex, type Complex, sqrt as csqrt } from "../complex";
import { epsilon_0, hbar, hc_eV_nm, q } from "../constants";

export interface WireGrid {
  /** Period, m. */
  period: number;
  /** Strip width, m; 1 % to 99 % of the period. */
  width: number;
  /** Strip height, m (> 0). */
  thickness: number;
  /** Refractive index below the strips; 1 for a free-standing grid. */
  substrateIndex: number;
}

export interface GridResponse {
  /** Transmittance into the substrate, order 0. */
  T: number;
  R: number;
  /** Absorbed in the metal (1 − T − R while no other order propagates). */
  A: number;
}

export interface WireGridResponse {
  /** E along the strips (blocked). */
  parallel: GridResponse;
  /** E across the strips (passed). */
  perpendicular: GridResponse;
  /** T_⊥/T_∥. */
  extinction: number;
  /** p/λ. */
  periodRatio: number;
}

/** Part of the period the strips may fill: the range checked against the coupled-wave program. */
export const FILL_RANGE: readonly [number, number] = [0.01, 0.99];

const NAN_GRID: GridResponse = { T: NaN, R: NaN, A: NaN };

/**
 * Permittivity of a free-electron metal with DC conductivity σ (S/m) and plasma energy E_p (eV):
 * ε = 1 − E_p²/(E (E + iΓ)), with Γ = ε₀E_p²/(ħσ) so that the conductivity at zero frequency is σ.
 */
export function freeElectronPermittivity(conductivity: number, plasmaEnergy: number, lambda: number): Complex {
  const E = hc_eV_nm / (lambda * 1e9);
  const gamma = (epsilon_0 * plasmaEnergy * plasmaEnergy * q) / (hbar * conductivity);
  const s = (plasmaEnergy * plasmaEnergy) / (E * E + gamma * gamma);
  return complex(1 - s, (s * gamma) / E);
}

/** Depth at which the field in the metal has fallen to 1/e, m: λ/(2πκ). */
export function fieldDepth(permittivity: Complex, lambda: number): number {
  return lambda / (2 * Math.PI * csqrt(permittivity).im);
}

/** Polynomials on each side of a strip edge. Six settle T within about 1 % of its value (see the tests). */
const DEGREE = 6;
/** Plane-wave orders above and below. */
const WAVES = 400;
/** Thickness of the first slice in units of the shortest field length. */
const SLICE = 0.02;

/** Square complex matrix, row by row. */
interface Matrix { re: Float64Array; im: Float64Array }

const N = 1 + 2 * DEGREE, N2 = N * N;
const zeros = (): Matrix => ({ re: new Float64Array(N2), im: new Float64Array(N2) });

/** a + (sr + i si) b */
function plus(a: Matrix, b: Matrix, sr = 1, si = 0): Matrix {
  const o = zeros();
  for (let i = 0; i < N2; i++) {
    o.re[i] = a.re[i] + sr * b.re[i] - si * b.im[i];
    o.im[i] = a.im[i] + sr * b.im[i] + si * b.re[i];
  }
  return o;
}

function times(a: Matrix, b: Matrix): Matrix {
  const o = zeros();
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < N; k++) {
      const ar = a.re[i * N + k], ai = a.im[i * N + k];
      for (let j = 0; j < N; j++) {
        const br = b.re[k * N + j], bi = b.im[k * N + j];
        o.re[i * N + j] += ar * br - ai * bi;
        o.im[i * N + j] += ar * bi + ai * br;
      }
    }
  }
  return o;
}

/** a⁻¹ b by elimination with partial pivoting; a and b have n rows, b has m columns. Both are overwritten; b returns. */
function solveInPlace(ar: Float64Array, ai: Float64Array, n: number, br: Float64Array, bi: Float64Array, m: number) {
  for (let k = 0; k < n; k++) {
    let p = k, best = -1;
    for (let i = k; i < n; i++) {
      const s = ar[i * n + k] ** 2 + ai[i * n + k] ** 2;
      if (s > best) { best = s; p = i; }
    }
    if (p !== k) {
      for (let j = 0; j < n; j++) {
        let t = ar[k * n + j]; ar[k * n + j] = ar[p * n + j]; ar[p * n + j] = t;
        t = ai[k * n + j]; ai[k * n + j] = ai[p * n + j]; ai[p * n + j] = t;
      }
      for (let j = 0; j < m; j++) {
        let t = br[k * m + j]; br[k * m + j] = br[p * m + j]; br[p * m + j] = t;
        t = bi[k * m + j]; bi[k * m + j] = bi[p * m + j]; bi[p * m + j] = t;
      }
    }
    const pr = ar[k * n + k] / best, pi = -ai[k * n + k] / best; // 1/pivot
    for (let i = 0; i < n; i++) {
      if (i === k) continue;
      const xr = ar[i * n + k], xi = ai[i * n + k];
      const fr = xr * pr - xi * pi, fi = xr * pi + xi * pr;
      if (fr === 0 && fi === 0) continue;
      for (let j = k; j < n; j++) {
        const cr = ar[k * n + j], ci = ai[k * n + j];
        ar[i * n + j] -= fr * cr - fi * ci;
        ai[i * n + j] -= fr * ci + fi * cr;
      }
      for (let j = 0; j < m; j++) {
        const cr = br[k * m + j], ci = bi[k * m + j];
        br[i * m + j] -= fr * cr - fi * ci;
        bi[i * m + j] -= fr * ci + fi * cr;
      }
    }
    for (let j = k; j < n; j++) {
      const cr = ar[k * n + j], ci = ai[k * n + j];
      ar[k * n + j] = cr * pr - ci * pi;
      ai[k * n + j] = cr * pi + ci * pr;
    }
    for (let j = 0; j < m; j++) {
      const cr = br[k * m + j], ci = bi[k * m + j];
      br[k * m + j] = cr * pr - ci * pi;
      bi[k * m + j] = cr * pi + ci * pr;
    }
  }
}

/** a⁻¹ b. */
function divideLeft(a: Matrix, b: Matrix): Matrix {
  const o = { re: b.re.slice(), im: b.im.slice() };
  solveInPlace(a.re.slice(), a.im.slice(), N, o.re, o.im, N);
  return o;
}

/** Nodes and weights of Gauss–Legendre quadrature on 0…1. */
function gaussLegendre(n: number): { x: number[]; w: number[] } {
  const x: number[] = [], w: number[] = [];
  for (let i = 0; i < n; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5)), d = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1, p1 = z;
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * z * p1 - (k - 1) * p0) / k];
      d = (n * (z * p1 - p0)) / (z * z - 1);
      const step = p1 / d;
      z -= step;
      if (Math.abs(step) < 1e-15) break;
    }
    x.push((1 - z) / 2);
    w.push(1 / ((1 - z * z) * d * d));
  }
  return { x, w };
}

/** Everything that depends only on w/p: products of the functions and of their slopes, strip and gap apart, and the projection on cos(2πmx/p). */
interface Overlaps {
  massStrip: Float64Array; massGap: Float64Array;
  slopeStrip: Float64Array; slopeGap: Float64Array;
  /** N rows, WAVES columns. */
  plane: Float64Array;
}

/** Two nodes per wave of the highest order, with room to spare: fewer, and narrow strips or gaps come out wrong. */
const QUADRATURE = gaussLegendre(800);

/** Value and slope at each node s of the quadrature of s² P_k(2s − 1), k = 0…DEGREE − 1. */
const EDGE_FUNCTIONS = QUADRATURE.x.map((s) => {
  const z = 2 * s - 1, P = [1, z], dP = [0, 1];
  for (let k = 2; k < DEGREE; k++) {
    P.push(((2 * k - 1) * z * P[k - 1] - (k - 1) * P[k - 2]) / k);
    dP.push(dP[k - 2] + (2 * k - 1) * P[k - 1]);
  }
  return { value: P.map((v) => s * s * v), slope: P.map((v, k) => 2 * s * v + 2 * s * s * dP[k]) };
});

/** The latest fill factors, kept: a change of wavelength, height or metal doesn't alter them. */
const KEPT = 64;
const kept = new Map<number, Overlaps>();

function overlaps(fill: number): Overlaps {
  const known = kept.get(fill);
  if (known) return known;
  const o: Overlaps = {
    massStrip: new Float64Array(N2), massGap: new Float64Array(N2), slopeStrip: new Float64Array(N2), slopeGap: new Float64Array(N2),
    plane: new Float64Array(N * WAVES),
  };
  for (const inStrip of [true, false]) {
    const size = inStrip ? fill / 2 : (1 - fill) / 2; // edge to mirror line, in periods
    const mass = inStrip ? o.massStrip : o.massGap, slopes = inStrip ? o.slopeStrip : o.slopeGap;
    const first = inStrip ? 1 : 1 + DEGREE;
    const used = [0, ...Array.from({ length: DEGREE }, (_, k) => first + k)];
    const F = new Float64Array(N), dF = new Float64Array(N), wave = new Float64Array(WAVES);
    F[0] = 1;
    for (let g = 0; g < QUADRATURE.x.length; g++) {
      // Distance from the edge = size·s³, so the functions start as its ⅔ power.
      const s = QUADRATURE.x[g], x = fill / 2 + (inStrip ? -1 : 1) * size * s ** 3, dx = 3 * size * s * s;
      for (let k = 0; k < DEGREE; k++) { F[first + k] = EDGE_FUNCTIONS[g].value[k]; dF[first + k] = EDGE_FUNCTIONS[g].slope[k]; }
      const wm = 2 * QUADRATURE.w[g] * dx, ws = (2 * QUADRATURE.w[g]) / dx; // both halves of the period
      const step = 2 * Math.cos(2 * Math.PI * x);
      let before = step / 2, now = 1; // cos(−φ), cos 0
      for (let m = 0; m < WAVES; m++) {
        wave[m] = wm * (m === 0 ? 1 : Math.SQRT2) * now;
        const next = step * now - before;
        before = now;
        now = next;
      }
      for (const i of used) {
        for (const j of used) {
          mass[i * N + j] += wm * F[i] * F[j];
          slopes[i * N + j] += ws * dF[i] * dF[j];
        }
        for (let m = 0, r = i * WAVES, v = F[i]; m < WAVES; m++) o.plane[r + m] += v * wave[m];
      }
    }
  }
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value as number);
  kept.set(fill, o);
  return o;
}

/** strip·s + gap (s complex). */
function combine(strip: Float64Array, gap: Float64Array, s: Complex): Matrix {
  const o = zeros();
  for (let i = 0; i < N2; i++) {
    o.re[i] = s.re * strip[i] + gap[i];
    o.im[i] = s.im * strip[i];
  }
  return o;
}

/** C diag(iY) Cᵀ: the plane waves of one side seen by the functions of the layer. Y = √(n² − (mλ/p)²)/weight. */
function outside(plane: Float64Array, index: number, lambdaOverP: number, weight: number): Matrix {
  const o = zeros();
  for (let m = 0; m < WAVES; m++) {
    const q2 = index * index - (m * lambdaOverP) ** 2;
    const y = Math.sqrt(Math.abs(q2)) / weight;
    const target = q2 >= 0 ? o.im : o.re, signed = q2 >= 0 ? y : -y;
    for (let i = 0; i < N; i++) {
      const c = signed * plane[i * WAVES + m];
      for (let j = 0; j < N; j++) target[i * N + j] += c * plane[j * WAVES + m];
    }
  }
  return o;
}

function solveGrid(o: Overlaps, g: WireGrid, lambda: number, eps: Complex, along: boolean): GridResponse {
  const k0 = (2 * Math.PI) / lambda, lp = lambda / g.period, n2 = g.substrateIndex;
  const one = complex(1), e2 = abs2(eps);
  const inverse = complex(eps.re / e2, -eps.im / e2);
  const inStrip = along ? one : inverse;
  const R = combine(o.massStrip, o.massGap, inStrip);
  const curvature = combine(o.slopeStrip, o.slopeGap, inStrip);
  const k2 = (lp / (2 * Math.PI)) ** 2;
  const Q = zeros();
  const e = combine(o.massStrip, o.massGap, along ? eps : one);
  for (let i = 0; i < N2; i++) { Q.re[i] = k2 * curvature.re[i] - e.re[i]; Q.im[i] = k2 * curvature.im[i] - e.im[i]; }

  // Two-port of a slice d: G(0) = −S F(0) + T F(d), G(d) = −T F(0) + S F(d); then double it. D = S − T is carried along
  // by itself, because S and T are nearly equal in a thin slice.
  const H = k0 * g.thickness;
  const doublings = Math.max(8, Math.ceil(Math.log2((Math.max(1, Math.sqrt(Math.sqrt(e2))) * H) / SLICE)));
  const d = H / 2 ** doublings;
  const unit = zeros();
  for (let m = 0; m < N; m++) unit.re[m * N + m] = 1;
  const X = divideLeft(R, Q); // (k d)² of the slice
  for (let i = 0; i < N2; i++) { X.re[i] *= d * d; X.im[i] *= d * d; }
  // (√X/2) tanh(√X/2)·2 and √X/sinh √X, both to second order in X; functions of X commute, R X = Q d².
  let D = times(Q, divideLeft(plus(unit, X, 1 / 12), unit));
  let T = times(R, divideLeft(plus(plus(unit, X, 1 / 6), times(X, X), 1 / 120), unit));
  for (let i = 0; i < N2; i++) { D.re[i] *= d / 2; D.im[i] *= d / 2; T.re[i] /= d; T.im[i] /= d; }
  for (let i = 0; i < doublings; i++) {
    const S = plus(D, T);
    D = plus(D, times(T, divideLeft(S, D)));
    T = times(T, divideLeft(S, T));
    for (let j = 0; j < N2; j++) { T.re[j] /= 2; T.im[j] /= 2; }
  }
  const S = plus(D, T);

  // Above: G = 2i c₀ − A₁F with the incident wave 1; below: G = A₂F (c₀ = column 0 of C, A = C diag(iY) Cᵀ).
  const A1 = outside(o.plane, 1, lp, 1), A2 = outside(o.plane, n2, lp, along ? 1 : n2 * n2);
  const M = 2 * N;
  const ar = new Float64Array(M * M), ai = new Float64Array(M * M), br = new Float64Array(M), bi = new Float64Array(M);
  for (let m = 0; m < N; m++) {
    bi[m] = 2 * o.plane[m * WAVES];
    for (let n = 0; n < N; n++) {
      const i = m * N + n;
      ar[m * M + n] = A1.re[i] - S.re[i]; ai[m * M + n] = A1.im[i] - S.im[i];
      ar[m * M + N + n] = T.re[i]; ai[m * M + N + n] = T.im[i];
      ar[(N + m) * M + n] = -T.re[i]; ai[(N + m) * M + n] = -T.im[i];
      ar[(N + m) * M + N + n] = S.re[i] - A2.re[i]; ai[(N + m) * M + N + n] = S.im[i] - A2.im[i];
    }
  }
  solveInPlace(ar, ai, M, br, bi, 1);
  let rr = -1, ri = 0, tr = 0, ti = 0;
  for (let m = 0; m < N; m++) {
    const c = o.plane[m * WAVES];
    rr += c * br[m]; ri += c * bi[m]; tr += c * br[N + m]; ti += c * bi[N + m];
  }
  const reflected = rr * rr + ri * ri;
  const transmitted = (tr * tr + ti * ti) * (along ? n2 : 1 / n2);
  return { T: transmitted, R: reflected, A: 1 - transmitted - reflected };
}

/**
 * Response of the grid at each pair of vacuum wavelength λ (m) and permittivity of the metal there (Im ε ≥ 0). NaN for an
 * strip width outside 1 % to 99 % of the period and for p ≥ λ, where the reflected light splits into several beams.
 */
export function wireGridSpectrum(g: WireGrid, points: readonly { lambda: number; permittivity: Complex }[]): WireGridResponse[] {
  const fill = g.width / g.period;
  const shape = g.period > 0 && fill > FILL_RANGE[0] - 1e-9 && fill < FILL_RANGE[1] + 1e-9 && g.thickness > 0 && g.substrateIndex >= 1;
  const o = shape ? overlaps(fill) : undefined;
  return points.map(({ lambda, permittivity }) => {
    const periodRatio = g.period / lambda;
    if (!o || !(lambda > g.period) || !Number.isFinite(permittivity.re) || !Number.isFinite(permittivity.im)) {
      return { parallel: NAN_GRID, perpendicular: NAN_GRID, extinction: NaN, periodRatio };
    }
    const parallel = solveGrid(o, g, lambda, permittivity, true);
    const perpendicular = solveGrid(o, g, lambda, permittivity, false);
    return { parallel, perpendicular, extinction: perpendicular.T / parallel.T, periodRatio };
  });
}

/** Response of the grid at one vacuum wavelength λ (m). */
export function wireGridResponse(g: WireGrid, lambda: number, permittivity: Complex): WireGridResponse {
  return wireGridSpectrum(g, [{ lambda, permittivity }])[0];
}
