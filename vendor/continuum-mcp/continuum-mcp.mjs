// src/bundle.ts
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// src/executor.ts
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";

// ../../packages/engine/src/fft.ts
function isPowerOfTwo(n) {
  return Number.isInteger(n) && n >= 1 && n <= 2 ** 30 && (n & n - 1) === 0;
}
var cache = /* @__PURE__ */ new Map();
function createFft(n) {
  let f = cache.get(n);
  if (!f) {
    f = build(n);
    cache.set(n, f);
  }
  return f;
}
function bitReverse(i, bits) {
  let r = 0;
  for (let b = 0; b < bits; b++) r |= (i >> b & 1) << bits - 1 - b;
  return r;
}
function build(n) {
  if (!isPowerOfTwo(n)) throw new RangeError(`createFft: length must be a power of two, got ${n}`);
  const bits = Math.round(Math.log2(n));
  const first = n < 2 ? 1 : n === 2 ? 2 : bits % 2 === 1 ? 8 : 4;
  const groups = n / first;
  const base = new Uint32Array(groups);
  for (let g = 0; g < groups; g++) base[g] = bitReverse(first * g, bits);
  const q1 = n >> 2, q2 = n >> 1, q3 = 3 * (n >> 2), s8 = n >> 3;
  const H = Math.SQRT1_2;
  const stages = [];
  for (let m = first; m >= 2 && 4 * m <= n; m *= 4) {
    const tw = new Float64Array(6 * m);
    for (let k = 0; k < m; k++) {
      for (let p = 1; p <= 3; p++) {
        const angle = 2 * Math.PI * p * k / (4 * m);
        tw[6 * k + 2 * (p - 1)] = Math.cos(angle);
        tw[6 * k + 2 * (p - 1) + 1] = -Math.sin(angle);
      }
    }
    stages.push({ m, tw });
  }
  const firstStage = (sr, si, so, dr, di, d0) => {
    if (first === 1) {
      dr[d0] = sr[so];
      di[d0] = si[so];
    } else if (first === 2) {
      const ar = sr[so], ai = si[so], br = sr[so + 1], bi = si[so + 1];
      dr[d0] = ar + br;
      di[d0] = ai + bi;
      dr[d0 + 1] = ar - br;
      di[d0 + 1] = ai - bi;
    } else if (first === 4) {
      for (let g = 0, o = d0; g < groups; g++, o += 4) {
        const r = so + base[g];
        const ar = sr[r], ai = si[r], br = sr[r + q2], bi = si[r + q2];
        const cr = sr[r + q1], ci = si[r + q1], dr_ = sr[r + q3], di_ = si[r + q3];
        const s0r = ar + br, s0i = ai + bi, d0r = ar - br, d0i = ai - bi;
        const s1r = cr + dr_, s1i = ci + di_, d1r = cr - dr_, d1i = ci - di_;
        dr[o] = s0r + s1r;
        di[o] = s0i + s1i;
        dr[o + 2] = s0r - s1r;
        di[o + 2] = s0i - s1i;
        dr[o + 1] = d0r + d1i;
        di[o + 1] = d0i - d1r;
        dr[o + 3] = d0r - d1i;
        di[o + 3] = d0i + d1r;
      }
    } else {
      for (let g = 0, o = d0; g < groups; g++, o += 8) {
        const r = so + base[g];
        const y0r = sr[r], y0i = si[r], y2r = sr[r + 2 * s8], y2i = si[r + 2 * s8];
        const y4r = sr[r + 4 * s8], y4i = si[r + 4 * s8], y6r = sr[r + 6 * s8], y6i = si[r + 6 * s8];
        let s0r = y0r + y4r, s0i = y0i + y4i, d0r = y0r - y4r, d0i = y0i - y4i;
        let s1r = y2r + y6r, s1i = y2i + y6i, d1r = y2r - y6r, d1i = y2i - y6i;
        const e0r = s0r + s1r, e0i = s0i + s1i, e1r = d0r + d1i, e1i = d0i - d1r;
        const e2r = s0r - s1r, e2i = s0i - s1i, e3r = d0r - d1i, e3i = d0i + d1r;
        const y1r = sr[r + s8], y1i = si[r + s8], y3r = sr[r + 3 * s8], y3i = si[r + 3 * s8];
        const y5r = sr[r + 5 * s8], y5i = si[r + 5 * s8], y7r = sr[r + 7 * s8], y7i = si[r + 7 * s8];
        s0r = y1r + y5r;
        s0i = y1i + y5i;
        d0r = y1r - y5r;
        d0i = y1i - y5i;
        s1r = y3r + y7r;
        s1i = y3i + y7i;
        d1r = y3r - y7r;
        d1i = y3i - y7i;
        const o0r = s0r + s1r, o0i = s0i + s1i, o1r = d0r + d1i, o1i = d0i - d1r;
        const o2r = s0r - s1r, o2i = s0i - s1i, o3r = d0r - d1i, o3i = d0i + d1r;
        const w1r = (o1r + o1i) * H, w1i = (o1i - o1r) * H;
        const w2r = o2i, w2i = -o2r;
        const w3r = (o3i - o3r) * H, w3i = -(o3r + o3i) * H;
        dr[o] = e0r + o0r;
        di[o] = e0i + o0i;
        dr[o + 4] = e0r - o0r;
        di[o + 4] = e0i - o0i;
        dr[o + 1] = e1r + w1r;
        di[o + 1] = e1i + w1i;
        dr[o + 5] = e1r - w1r;
        di[o + 5] = e1i - w1i;
        dr[o + 2] = e2r + w2r;
        di[o + 2] = e2i + w2i;
        dr[o + 6] = e2r - w2r;
        di[o + 6] = e2i - w2i;
        dr[o + 3] = e3r + w3r;
        di[o + 3] = e3i + w3i;
        dr[o + 7] = e3r - w3r;
        di[o + 7] = e3i - w3i;
      }
    }
  };
  const laterStages = (re, im, offset) => {
    const end = offset + n;
    for (let s = 0; s < stages.length; s++) {
      const { m, tw } = stages[s];
      const block = 4 * m;
      for (let b0 = offset; b0 < end; b0 += block) {
        for (let k = 0, t = 0; k < m; k++, t += 6) {
          const i0 = b0 + k, i1 = i0 + m, i2 = i1 + m, i3 = i2 + m;
          const w1r = tw[t], w1i = tw[t + 1], w2r = tw[t + 2], w2i = tw[t + 3], w3r = tw[t + 4], w3i = tw[t + 5];
          const ar = re[i0], ai = im[i0];
          let xr = re[i1], xi = im[i1];
          const br = xr * w2r - xi * w2i, bi = xr * w2i + xi * w2r;
          xr = re[i2];
          xi = im[i2];
          const cr = xr * w1r - xi * w1i, ci = xr * w1i + xi * w1r;
          xr = re[i3];
          xi = im[i3];
          const dr = xr * w3r - xi * w3i, di = xr * w3i + xi * w3r;
          const s0r = ar + br, s0i = ai + bi, d0r = ar - br, d0i = ai - bi;
          const s1r = cr + dr, s1i = ci + di, d1r = cr - dr, d1i = ci - di;
          re[i0] = s0r + s1r;
          im[i0] = s0i + s1i;
          re[i2] = s0r - s1r;
          im[i2] = s0i - s1i;
          re[i1] = d0r + d1i;
          im[i1] = d0i - d1r;
          re[i3] = d0r - d1i;
          im[i3] = d0i + d1r;
        }
      }
    }
  };
  const forwardTo = (sr, si, so, dr, di, d0) => {
    if (sr === dr || si === di || sr === di || si === dr) throw new RangeError("Fft.forwardTo: source and destination must differ");
    firstStage(sr, si, so, dr, di, d0);
    laterStages(dr, di, d0);
  };
  const scale = 1 / n;
  const scaleRow = (re, im, offset) => {
    for (let i = offset, end = offset + n; i < end; i++) {
      re[i] *= scale;
      im[i] *= scale;
    }
  };
  const scratchRe = new Float64Array(n), scratchIm = new Float64Array(n);
  const forward = (re, im, offset = 0) => {
    if (n === 1) return;
    firstStage(re, im, offset, scratchRe, scratchIm, 0);
    laterStages(scratchRe, scratchIm, 0);
    re.set(scratchRe, offset);
    im.set(scratchIm, offset);
  };
  return {
    n,
    forward,
    inverse: (re, im, offset = 0) => {
      forward(im, re, offset);
      scaleRow(re, im, offset);
    },
    forwardTo,
    inverseTo: (sr, si, so, dr, di, d0) => {
      forwardTo(si, sr, so, di, dr, d0);
      scaleRow(dr, di, d0);
    }
  };
}

// ../../packages/engine/src/grid.ts
var C_NM_PS = 299792.458;
function omegaFromWavelengthNm(wavelengthNm) {
  return 2 * Math.PI * C_NM_PS / wavelengthNm;
}
function createGrid(options) {
  const { n, windowPs, wavelengthNm } = options;
  if (!(Number.isInteger(n) && n >= 2 && (n & n - 1) === 0)) throw new RangeError(`grid: n must be a power of two \u2265 2, got ${n}`);
  if (!(windowPs > 0 && Number.isFinite(windowPs))) throw new RangeError(`grid: windowPs must be positive, got ${windowPs}`);
  if (!(wavelengthNm > 0 && Number.isFinite(wavelengthNm))) throw new RangeError(`grid: wavelengthNm must be positive`);
  const refNm = options.refWavelengthNm ?? wavelengthNm;
  if (!(refNm > 0 && Number.isFinite(refNm))) throw new RangeError(`grid: refWavelengthNm must be positive`);
  const dt = windowPs / n;
  const omega0 = omegaFromWavelengthNm(wavelengthNm);
  const omegaRef = refNm === wavelengthNm ? omega0 : omegaFromWavelengthNm(refNm);
  return createGridFromOmega(n, windowPs, omega0, omegaRef, dt);
}
function createGridFromOmega(n, windowPs, omega0, omegaRef, dt = windowPs / n) {
  const t = new Float64Array(n), v = new Float64Array(n), omega = new Float64Array(n), w = new Float64Array(n);
  const half = n >> 1;
  const inv = 1 / (n * dt);
  const shift = omegaRef - omega0;
  for (let i = 0; i < n; i++) {
    t[i] = (i - half) * dt;
    const k = i < half ? i : i - n;
    v[i] = 2 * Math.PI * (k * inv);
    omega[i] = v[i] + shift;
    w[i] = v[i] + omegaRef;
  }
  return { n, window: windowPs, dt, omega0, omegaRef, t, v, omega, w };
}
function lowestOmega(grid) {
  return grid.omegaRef + grid.v[grid.n >> 1];
}

// ../../packages/engine/src/dispersion.ts
function taylorDispersion(grid, betas) {
  const coef = betas.map((b, i) => b / factorial(i + 2));
  const d = new Float64Array(grid.n);
  for (let k = 0; k < grid.n; k++) {
    const x = grid.omega[k];
    let acc = 0;
    for (let j = coef.length - 1; j >= 0; j--) acc = acc * x + coef[j];
    d[k] = acc * x * x;
  }
  return d;
}
function factorial(k) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f;
}
function linearOperator(dispersion, alphaPerM = 0) {
  if (typeof alphaPerM !== "number") {
    if (alphaPerM.length !== dispersion.length || !alphaPerM.every((a) => a >= 0 && Number.isFinite(a))) throw new RangeError("linearOperator: alpha must be \u2265 0, one value per bin");
    return { re: alphaPerM.map((a) => -a / 2), im: Float64Array.from(dispersion) };
  }
  if (!(alphaPerM >= 0 && Number.isFinite(alphaPerM))) throw new RangeError(`linearOperator: alpha must be \u2265 0`);
  return { re: new Float64Array(dispersion.length).fill(-alphaPerM / 2), im: Float64Array.from(dispersion) };
}

// ../../packages/engine/src/field.ts
function createBatch(n, rows = 1) {
  if (!(Number.isInteger(rows) && rows >= 1)) throw new RangeError(`batch: rows must be a positive integer, got ${rows}`);
  return { n, rows, re: new Float64Array(n * rows), im: new Float64Array(n * rows) };
}
function cloneBatch(b) {
  return { n: b.n, rows: b.rows, re: b.re.slice(), im: b.im.slice() };
}
function toTime(spectrum) {
  const out = cloneBatch(spectrum);
  const f = createFft(spectrum.n);
  for (let r = 0; r < spectrum.rows; r++) f.forward(out.re, out.im, r * spectrum.n);
  return out;
}

// ../../packages/engine/src/nonlinear.ts
function kerrGamma(grid, gamma0, shock = false, shockTimePs = null) {
  if (!Number.isFinite(gamma0)) throw new RangeError("kerrGamma: gamma must be finite");
  if (shockTimePs !== null && !(shockTimePs > 0 && Number.isFinite(shockTimePs))) throw new RangeError("kerrGamma: the shock time must be positive");
  const g = new Float64Array(grid.n);
  if (shock && shockTimePs !== null) for (let k = 0; k < grid.n; k++) g[k] = gamma0 * (1 + grid.omega[k] * shockTimePs);
  else for (let k = 0; k < grid.n; k++) g[k] = shock ? gamma0 * (1 + grid.omega[k] / grid.omega0) : gamma0;
  return g;
}
function shiftedPhotonWeights(grid, shockTimePs) {
  const w = new Float64Array(grid.n), inv = 1 / shockTimePs;
  for (let k = 0; k < grid.n; k++) {
    const d = inv + grid.omega[k];
    w[k] = Math.abs(d) > 1e-9 * inv ? 1 / d : 0;
  }
  return w;
}
function padSpectrum(srcRe, srcIm, off, n, dstRe, dstIm) {
  const half = n >> 1, m = 2 * n;
  dstRe.fill(0);
  dstIm.fill(0);
  for (let k = 0; k < half; k++) {
    dstRe[k] = srcRe[off + k];
    dstIm[k] = srcIm[off + k];
  }
  for (let k = half; k < n; k++) {
    dstRe[m - n + k] = srcRe[off + k];
    dstIm[m - n + k] = srcIm[off + k];
  }
}
var GnlseRhs = class {
  n;
  /** Length of the evaluation grid: N, or 2N with dealiasing. */
  m;
  fft;
  gamma;
  fR;
  hRe;
  hIm;
  dealias;
  tr;
  ti;
  sr;
  si;
  ur;
  ui;
  p;
  // Real transforms of length m through complex ones of length m/2 (the Raman convolution).
  half;
  twRe;
  twIm;
  hhRe;
  hhIm;
  zr;
  zi;
  yr;
  yi;
  constructor(spec) {
    this.n = spec.gamma.length;
    this.dealias = spec.dealias;
    this.m = spec.dealias ? 2 * this.n : this.n;
    this.fft = createFft(this.m);
    this.gamma = spec.gamma;
    this.fR = spec.raman?.fR ?? 0;
    this.hRe = spec.raman && this.fR !== 0 ? spec.raman.re : null;
    this.hIm = spec.raman && this.fR !== 0 ? spec.raman.im : null;
    if (this.hRe && this.hRe.length !== this.m) throw new RangeError(`GnlseRhs: h\u0303R has ${this.hRe.length} points, the evaluation grid ${this.m}`);
    const m = this.m;
    this.tr = new Float64Array(m);
    this.ti = new Float64Array(m);
    this.sr = new Float64Array(m);
    this.si = new Float64Array(m);
    this.ur = new Float64Array(m);
    this.ui = new Float64Array(m);
    this.p = new Float64Array(m);
    const mh = m >> 1;
    this.half = this.hRe && mh >= 2 ? createFft(mh) : null;
    this.twRe = new Float64Array(mh);
    this.twIm = new Float64Array(mh);
    for (let k = 0; k < mh; k++) {
      const a = 2 * Math.PI * k / m;
      this.twRe[k] = Math.cos(a);
      this.twIm[k] = Math.sin(a);
    }
    this.hhRe = new Float64Array(mh + 1);
    this.hhIm = new Float64Array(mh + 1);
    if (this.hRe && this.hIm) {
      for (let k = 0; k <= mh; k++) {
        this.hhRe[k] = this.hRe[k] / 2;
        this.hhIm[k] = this.hIm[k] / 2;
      }
    }
    this.zr = new Float64Array(mh);
    this.zi = new Float64Array(mh);
    this.yr = new Float64Array(mh);
    this.yi = new Float64Array(mh);
  }
  /**
   * p ← (1 − fR)·p + fR·(hR ∗ p) for the real p = |A|², with real transforms of length m computed by complex ones of
   * length M = m/2 on z_j = p_{2j} + i·p_{2j+1}:
   *   Zs = ifft_M(z);  A = Zs_k, B = conj(Zs_{M−k}):  P̃_k = ifft_m(p)_k = ½[(A + B)/2 − i·e^{iθ_k}(A − B)/2],  k = 0 … M
   *   Q_k = h̃R_k·P̃_k;  Y_k = (Q_k + conj Q_{M−k}) + i·e^{−iθ_k}(Q_k − conj Q_{M−k}),  k < M,  θ_k = 2πk/m
   *   fft_M(Y)_j = q_{2j} + i·q_{2j+1},  q = fft_m(Q) = hR ∗ p
   * The same quantity as the two complex transforms of length m, half the work.
   */
  raman() {
    const { m, fft, fR, hRe, hIm, sr, si, ur, ui, p } = this;
    if (!hRe || !hIm) return;
    const half = this.half;
    if (!half) {
      ui.fill(0);
      fft.inverseTo(p, ui, 0, sr, si, 0);
      for (let k = 0; k < m; k++) {
        const a = sr[k], b = si[k], c2 = hRe[k], d = hIm[k];
        sr[k] = a * c2 - b * d;
        si[k] = a * d + b * c2;
      }
      fft.forwardTo(sr, si, 0, ur, ui, 0);
    } else {
      const { twRe, twIm, hhRe, hhIm, zr, zi, yr, yi } = this;
      const mh = m >> 1;
      for (let j = 0; j < mh; j++) {
        yr[j] = p[2 * j];
        yi[j] = p[2 * j + 1];
      }
      half.inverseTo(yr, yi, 0, zr, zi, 0);
      for (let k = 0; k <= mh; k++) {
        const kk = k === 0 || k === mh ? 0 : mh - k;
        const ar = k < mh ? zr[k] : zr[0], ai = k < mh ? zi[k] : zi[0];
        const br = zr[kk], bi = -zi[kk];
        const er = (ar + br) * 0.5, ei = (ai + bi) * 0.5;
        const dr = (ar - br) * 0.5, di = (ai - bi) * 0.5;
        const c2 = k < mh ? twRe[k] : -1, s = k < mh ? twIm[k] : 0;
        const pr = er + (s * dr + c2 * di), pi = ei + (s * di - c2 * dr);
        sr[k] = pr * hhRe[k] - pi * hhIm[k];
        si[k] = pr * hhIm[k] + pi * hhRe[k];
      }
      for (let k = 0; k < mh; k++) {
        const qr = sr[k], qi = si[k], cr = sr[mh - k], ci = -si[mh - k];
        const dr = qr - cr, di = qi - ci;
        const c2 = twRe[k], s = twIm[k];
        yr[k] = qr + cr + (s * dr - c2 * di);
        yi[k] = qi + ci + (s * di + c2 * dr);
      }
      half.forwardTo(yr, yi, 0, zr, zi, 0);
      for (let j = 0; j < mh; j++) {
        ur[2 * j] = zr[j];
        ur[2 * j + 1] = zi[j];
      }
    }
    const fK = 1 - fR;
    for (let j = 0; j < m; j++) p[j] = fK * p[j] + fR * ur[j];
  }
  evaluate(inRe, inIm, outRe, outIm, rows, scale) {
    const { n, m, fft, gamma, tr, ti, sr, si, p } = this;
    for (let r = 0; r < rows; r++) {
      const off = r * n;
      if (this.dealias) {
        padSpectrum(inRe, inIm, off, n, sr, si);
        fft.forwardTo(sr, si, 0, tr, ti, 0);
      } else {
        fft.forwardTo(inRe, inIm, off, tr, ti, 0);
      }
      for (let j = 0; j < m; j++) p[j] = tr[j] * tr[j] + ti[j] * ti[j];
      this.raman();
      for (let j = 0; j < m; j++) {
        tr[j] *= p[j];
        ti[j] *= p[j];
      }
      fft.inverseTo(tr, ti, 0, sr, si, 0);
      if (m === n) {
        for (let k = 0; k < n; k++) {
          const g = gamma[k] * scale;
          outRe[off + k] = -g * si[k];
          outIm[off + k] = g * sr[k];
        }
      } else {
        const half = n >> 1;
        for (let k = 0; k < n; k++) {
          const q2 = k < half ? k : m - n + k;
          const g = gamma[k] * scale;
          outRe[off + k] = -g * si[q2];
          outIm[off + k] = g * sr[q2];
        }
      }
    }
  }
};

// ../../vendor/pc/src/physics/constants.ts
var c = 299792458;
var h = 662607015e-42;
var q = 1602176634e-28;
var k_B = 1380649e-29;
var N_A = 602214076e15;
var hbar = h / (2 * Math.PI);
var R_gas = N_A * k_B;
var F_faraday = N_A * q;
var sigma_SB = 2 * Math.PI ** 5 * k_B ** 4 / (15 * h ** 3 * c ** 2);
var c1_radiation = 2 * Math.PI * h * c ** 2;
var c2_radiation = h * c / k_B;
var WIEN_X = 4.965114231744276;
var b_Wien = c2_radiation / WIEN_X;
var hc_eV_nm = h * c / q * 1e9;
var k_B_eV = k_B / q;
var ATM = 101325;
var TORR = ATM / 760;

// ../../vendor/pc/src/physics/materials/sellmeier.ts
function fromResonanceWavelengths(A, B, lambdas_um, range_um) {
  return { A, B, C: lambdas_um.map((l) => l * l), range: [range_um[0] * 1e-6, range_um[1] * 1e-6] };
}
function fromPoleForm(Aprime, Bprime, C, range_um, K2 = 0) {
  const B = Bprime.map((b, i) => b / C[i]);
  const model = { A: Aprime - B.reduce((s, b) => s + b, 0), B, C, range: [range_um[0] * 1e-6, range_um[1] * 1e-6] };
  return K2 === 0 ? model : { ...model, K: K2 };
}
function fromSquaredForm(A, B, C, range_um) {
  return { A, B, C, range: [range_um[0] * 1e-6, range_um[1] * 1e-6] };
}
function terms(model, x) {
  const x2 = x * x;
  const K2 = model.K ?? 0;
  let f = model.A + K2 * x2;
  let f1 = 2 * K2 * x;
  let f2 = 2 * K2;
  for (let i = 0; i < model.B.length; i++) {
    const B = model.B[i];
    const C = model.C[i];
    const d = x2 - C;
    f += B * x2 / d;
    f1 -= 2 * B * C * x / (d * d);
    f2 += 2 * B * C * (3 * x2 + C) / (d * d * d);
  }
  return { f, f1, f2 };
}
function refractiveIndex(model, lambda) {
  if (!(lambda > 0)) return NaN;
  const { f } = terms(model, lambda * 1e6);
  return f > 0 ? Math.sqrt(f) : NaN;
}
function d2nDlambda2(model, lambda) {
  const n = refractiveIndex(model, lambda);
  const { f1, f2 } = terms(model, lambda * 1e6);
  const n1 = f1 / (2 * n);
  return (f2 / 2 - n1 * n1) / n * 1e12;
}
function dispersionParameter(model, lambda) {
  return -lambda / c * d2nDlambda2(model, lambda);
}

// ../../vendor/pc/src/physics/materials/sellmeier-data.ts
var MATERIALS = {
  fusedSilica: {
    name: "Fused silica (SiO\u2082)",
    model: fromResonanceWavelengths(1, [0.6961663, 0.4079426, 0.8974794], [0.0684043, 0.1162414, 9.896161], [0.21, 6.7]),
    reference: "I. H. Malitson, J. Opt. Soc. Am. 55, 1205 (1965)",
    temperature_C: 20
  },
  caf2: {
    name: "Calcium fluoride (CaF\u2082)",
    model: fromResonanceWavelengths(1, [0.5675888, 0.4710914, 3.8484723], [0.050263605, 0.1003909, 34.64904], [0.23, 9.7]),
    reference: "I. H. Malitson, Appl. Opt. 2, 1103 (1963)",
    temperature_C: 24
  },
  baf2: {
    name: "Barium fluoride (BaF\u2082)",
    model: fromResonanceWavelengths(1, [0.643356, 0.506762, 3.8261], [0.057789, 0.10968, 46.3864], [0.2652, 10.346]),
    reference: "I. H. Malitson, J. Opt. Soc. Am. 54, 628 (1964)",
    temperature_C: 25
  },
  mgf2: {
    name: "Magnesium fluoride (MgF\u2082, ordinary)",
    model: fromResonanceWavelengths(1, [0.48755108, 0.39875031, 2.3120353], [0.04338408, 0.09461442, 23.793604], [0.2, 7]),
    reference: "M. J. Dodge, Appl. Opt. 23, 1980 (1984)",
    temperature_C: 19
  },
  nacl: {
    name: "Sodium chloride (NaCl)",
    model: fromResonanceWavelengths(
      1.00055,
      [0.198, 0.48398, 0.38696, 0.25998, 0.08796, 3.17064, 0.30038],
      [0.05, 0.1, 0.128, 0.158, 40.5, 60.98, 120.34],
      [0.2, 30]
    ),
    reference: "H. H. Li, J. Phys. Chem. Ref. Data 5, 329 (1976)",
    temperature_C: 24
  },
  lif: {
    name: "Lithium fluoride (LiF)",
    model: fromResonanceWavelengths(1, [0.92549, 6.96747], [0.07376, 32.79], [0.1, 11]),
    reference: "H. H. Li, J. Phys. Chem. Ref. Data 5, 329 (1976), doi:10.1063/1.555536",
    temperature_C: 24
  },
  kbr: {
    name: "Potassium bromide (KBr)",
    model: fromResonanceWavelengths(
      1.39408,
      [0.79221, 0.01981, 0.15587, 0.17673, 2.06217],
      [0.146, 0.173, 0.187, 60.61, 87.72],
      [0.2, 42]
    ),
    reference: "H. H. Li, J. Phys. Chem. Ref. Data 5, 329 (1976), doi:10.1063/1.555536",
    temperature_C: 24
  },
  csi: {
    name: "Caesium iodide (CsI)",
    model: fromResonanceWavelengths(
      1.27587,
      [0.68689, 0.2609, 0.06256, 0.06527, 0.14991, 0.51818, 0.01918, 3.38229],
      [0.13, 0.147, 0.163, 0.177, 0.185, 0.206, 0.218, 161.29],
      [0.25, 67]
    ),
    reference: "H. H. Li, J. Phys. Chem. Ref. Data 5, 329 (1976), doi:10.1063/1.555536",
    temperature_C: 24
  },
  krs5: {
    // Table III, 25 °C; fitted to their measurements from 0.5770 to 39.38 µm (Table I residuals ≤ 2e-4).
    name: "Thallium bromide iodide (KRS-5)",
    model: fromSquaredForm(
      1,
      [1.8293958, 1.6675593, 1.1210424, 0.04513366, 12.380234],
      [0.0225, 0.0625, 0.1225, 0.2025, 27089.737],
      [0.577, 39.38]
    ),
    reference: "W. S. Rodney, I. H. Malitson, J. Opt. Soc. Am. 46, 956 (1956), doi:10.1364/JOSA.46.000956",
    temperature_C: 25
  },
  as2s3: {
    name: "Arsenic trisulfide glass (As\u2082S\u2083)",
    model: fromSquaredForm(
      1,
      [1.8983678, 1.9222979, 0.8765134, 0.1188704, 0.9569903],
      [0.0225, 0.0625, 0.1225, 0.2025, 750],
      [0.57, 11.8]
    ),
    reference: "W. S. Rodney, I. H. Malitson, T. A. King, J. Opt. Soc. Am. 48, 633 (1958), doi:10.1364/JOSA.48.000633",
    temperature_C: 25
  },
  zblan: {
    name: "ZBLAN fluoride glass",
    model: fromResonanceWavelengths(1, [1.22514, 1.52898], [0.08969, 21.3825], [0.365, 3.5]),
    reference: "F. Gan, J. Non-Cryst. Solids 184, 9 (1995), doi:10.1016/0022-3093(94)00592-3",
    temperature_C: null
  },
  amtir1: {
    name: "AMTIR-1 chalcogenide glass (Ge\u2083\u2083As\u2081\u2082Se\u2085\u2085)",
    model: fromSquaredForm(1, [4.80213322, 0.503764838, 1.02792518], [0.054171865, 0.25030573, 1488.91047], [1, 14]),
    reference: "Amorphous Materials Inc., AMTIR-1 data sheet (2024-11-21), Sellmeier fit of M3-MSI data",
    temperature_C: 22
  },
  ge: {
    name: "Germanium (Ge)",
    model: fromSquaredForm(1, [0.4886331, 14.5142535, 91224e-7], [1.393959, 0.1626427, 752.19], [2, 14]),
    reference: "J. H. Burnett et al., Proc. SPIE 9974, 99740X (2016)",
    temperature_C: 22
  },
  si: {
    name: "Silicon (Si)",
    model: fromResonanceWavelengths(1, [10.6684293, 0.0030434748, 1.54133408], [0.301516485, 1.13475115, 1104], [1.357, 11.04]),
    reference: "C. D. Salzberg, J. J. Villa, J. Opt. Soc. Am. 47, 244 (1957); fit by B. Tatian, Appl. Opt. 23, 4477 (1984)",
    temperature_C: 26
  },
  znse: {
    name: "Zinc selenide (ZnSe, CVD)",
    model: fromResonanceWavelengths(1, [4.45813734, 0.467216334, 2.8956629], [0.200859853, 0.391371166, 47.1362108], [0.54, 18.2]),
    reference: "J. Connolly et al., Proc. SPIE 181, 141 (1979); fit by B. Tatian, Appl. Opt. 23, 4477 (1984)",
    temperature_C: 23
  },
  zns: {
    name: "Zinc sulfide (ZnS, cubic CVD)",
    // Published as n² = 8.393 + 0.14383/(λ² − 0.2421²) + 4430.99/(λ² − 36.71²).
    model: fromPoleForm(8.393, [0.14383, 4430.99], [0.2421 ** 2, 36.71 ** 2], [0.405, 13]),
    reference: "M. Debenham, Appl. Opt. 23, 2238 (1984)",
    temperature_C: 20
  },
  diamond: {
    name: "Diamond (C)",
    // Peter measured 226–644 nm; the formula is not defined past that.
    model: fromResonanceWavelengths(1, [0.3306, 4.3356], [0.175, 0.106], [0.226, 0.644]),
    reference: "F. Peter, Z. Phys. 15, 358 (1923), doi:10.1007/BF01330487",
    temperature_C: null
  }
};
var SCHOTT_REFERENCE = "SCHOTT optical glass catalog (Zemax AGF 2017-01-20)";
function schott(name, B, C, range_um, nd, vd, density, thermal) {
  return { name, model: fromSquaredForm(1, B, C, range_um), reference: SCHOTT_REFERENCE, temperature_C: 20, nd, vd, density, thermal };
}
var SCHOTT_GLASSES = {
  "N-BK7": schott(
    "N-BK7",
    [1.03961212, 0.231792344, 1.01046945],
    [0.00600069867, 0.0200179144, 103.560653],
    [0.3, 2.5],
    1.5168,
    64.17,
    2510,
    [186e-8, 131e-10, -137e-13, 434e-9, 627e-12, 0.17]
  ),
  "N-FK5": schott(
    "N-FK5",
    [0.844309338, 0.344147824, 0.910790213],
    [0.00475111955, 0.0149814849, 97.8600293],
    [0.26, 2.5],
    1.48749,
    70.41,
    2450,
    [-724e-8, 158e-10, -951e-14, 351e-9, 461e-12, 0.156]
  ),
  "N-BAK4": schott(
    "N-BAK4",
    [1.28834642, 0.132817724, 0.945395373],
    [0.00779980626, 0.0315631177, 105.965875],
    [0.334, 2.5],
    1.56883,
    55.98,
    3046,
    [306e-8, 144e-10, -223e-13, 546e-9, 605e-12, 0.189]
  ),
  "N-SK16": schott(
    "N-SK16",
    [1.34317774, 0.241144399, 0.994317969],
    [0.00704687339, 0.0229005, 92.7508526],
    [0.31, 2.5],
    1.62041,
    60.32,
    3580,
    [-237e-10, 132e-10, -129e-13, 409e-9, 517e-12, 0.17]
  ),
  "N-LAK9": schott(
    "N-LAK9",
    [1.46231905, 0.344399589, 1.15508372],
    [0.00724270156, 0.0243353131, 85.4686868],
    [0.3, 2.5],
    1.691,
    54.71,
    3510,
    [211e-8, 111e-10, 182e-14, 474e-9, -347e-12, 0.146]
  ),
  LLF1: schott(
    "LLF1",
    [1.21640125, 0.13366454, 0.883399468],
    [0.00857807248, 0.0420143003, 107.59306],
    [0.31, 2.5],
    1.54814,
    45.75,
    2940,
    [325e-9, 174e-10, -612e-13, 653e-9, 258e-12, 0.233]
  ),
  F2: schott(
    "F2",
    [1.34533359, 0.209073176, 0.937357162],
    [0.00997743871, 0.0470450767, 111.886764],
    [0.32, 2.5],
    1.62004,
    36.37,
    3599,
    [151e-8, 156e-10, -278e-13, 934e-9, 104e-11, 0.25]
  ),
  "N-LASF9": schott(
    "N-LASF9",
    [2.00029547, 0.298926886, 1.80691843],
    [0.0121426017, 0.0538736236, 156.530829],
    [0.365, 2.5],
    1.85025,
    32.17,
    4410,
    [105e-8, 102e-10, -238e-13, 919e-9, 118e-11, 0.257]
  ),
  "N-SF11": schott(
    "N-SF11",
    [1.73759695, 0.313747346, 1.89878101],
    [0.013188707, 0.0623068142, 155.23629],
    [0.37, 2.5],
    1.78472,
    25.68,
    3224,
    [-356e-8, 92e-10, -21e-12, 965e-9, 144e-11, 0.294]
  ),
  "N-SF6": schott(
    "N-SF6",
    [1.77931763, 0.338149866, 2.08734474],
    [0.0133714182, 0.0617533621, 174.01759],
    [0.37, 2.5],
    1.80518,
    25.36,
    3369,
    [-493e-8, 702e-11, -24e-12, 984e-9, 154e-11, 0.29]
  )
};

// ../../vendor/pc/src/physics/fiber-optics/photonic-crystal.ts
var V_FIT = [
  [[0.54808, 5.00401, -10.43248, 8.22992], [5, 7, 9]],
  [[0.71041, 9.73491, 47.41496, -437.50962], [1.8, 7.32, 22.8]],
  [[0.16904, 1.85765, 18.96849, -42.4318], [1.7, 10, 14]],
  [[-1.52736, 1.06745, 1.93229, 3.89], [-0.84, 1.02, 13.4]]
];
var W_FIT = [
  [[-0.0973, -16.70566, 67.13845, -50.25518], [7, 9, 10]],
  [[0.53193, 6.70858, 52.04855, -540.66947], [1.49, 6.58, 24.8]],
  [[0.24876, 2.72423, 13.28649, -36.80372], [3.85, 10, 15]],
  [[5.29801, 0.05142, -5.18302, 2.7641], [-2, 0.41, 6]]
];
var V_CUTOFF = 2.405;
var FIT_D_OVER_PITCH = [0.2, 0.8];
var FIT_MAX_LAMBDA_OVER_PITCH = 2;
var NIELSEN_V_RANGE = [0.5, 5];
var nielsenSpotSize = (vPcf) => 0.7078 * vPcf ** -0.2 + 0.2997 * vPcf ** -1.5 + 37e-4 * vPcf ** -6;
var inDRange = (r) => r >= FIT_D_OVER_PITCH[0] * (1 - 1e-9) && r <= FIT_D_OVER_PITCH[1] * (1 + 1e-9);
var physicalVW = (V, W) => W > 0 && W < V;
function coefficients(fit, dOverPitch) {
  const r = dOverPitch;
  const A = fit.map(([x, e]) => x[0] + x[1] * r ** e[0] + x[2] * r ** e[1] + x[3] * r ** e[2]);
  return [A[0], A[1], A[2], A[3]];
}
function sigmoid(fit, lambdaOverPitch, dOverPitch) {
  if (!(dOverPitch > 0 && dOverPitch < 1) || !(lambdaOverPitch > 0)) return NaN;
  const [A1, A2, A3, A4] = coefficients(fit, dOverPitch);
  return A1 + A2 / (1 + A3 * Math.exp(Math.min(A4 * lambdaOverPitch, 700)));
}
function saitohKoshibaV(lambdaOverPitch, dOverPitch) {
  return sigmoid(V_FIT, lambdaOverPitch, dOverPitch);
}
function saitohKoshibaW(lambdaOverPitch, dOverPitch) {
  return sigmoid(W_FIT, lambdaOverPitch, dOverPitch);
}
function shortWavelengthV(dOverPitch) {
  if (!(dOverPitch > 0 && dOverPitch < 1)) return NaN;
  const [A1, A2, A3] = coefficients(V_FIT, dOverPitch);
  return A1 + A2 / (1 + A3);
}
function isEndlesslySingleMode(dOverPitch) {
  return shortWavelengthV(dOverPitch) < V_CUTOFF;
}
function cutoffWavelength(pitch, dOverPitch) {
  if (!(pitch > 0) || !inDRange(dOverPitch)) return NaN;
  if (isEndlesslySingleMode(dOverPitch)) return 0;
  let lo = 1e-9;
  let hi = 50;
  if (saitohKoshibaV(hi, dOverPitch) > V_CUTOFF) return NaN;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (saitohKoshibaV(mid, dOverPitch) > V_CUTOFF) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2 * pitch;
}
var SILICA = MATERIALS.fusedSilica.model;
function effectiveIndex(pitch, holeDiameter, lambda) {
  if (!(pitch > 0) || !(lambda > 0)) return NaN;
  const r = holeDiameter / pitch;
  if (!inDRange(r)) return NaN;
  const V = saitohKoshibaV(lambda / pitch, r);
  const W = saitohKoshibaW(lambda / pitch, r);
  if (!physicalVW(V, W)) return NaN;
  const nco = refractiveIndex(SILICA, lambda);
  const ka = 2 * Math.PI * pitch / (Math.sqrt(3) * lambda);
  const n2 = nco * nco - (V * V - W * W) / (ka * ka);
  return n2 > 0 ? Math.sqrt(n2) : NaN;
}
function pcfDispersion(pitch, holeDiameter, lambda) {
  const h2 = lambda / 500;
  const nm3 = effectiveIndex(pitch, holeDiameter, lambda - h2);
  const n0 = effectiveIndex(pitch, holeDiameter, lambda);
  const np = effectiveIndex(pitch, holeDiameter, lambda + h2);
  return -lambda / c * ((np - 2 * n0 + nm3) / (h2 * h2));
}
function pcfMode(pitch, holeDiameter, lambda) {
  const r = holeDiameter / pitch;
  const x = lambda / pitch;
  const aEff = pitch / Math.sqrt(3);
  const dOk = inDRange(r);
  const V = dOk ? saitohKoshibaV(x, r) : NaN;
  const W = dOk ? saitohKoshibaW(x, r) : NaN;
  const U = Math.sqrt(Math.max(V * V - W * W, 0));
  const nCore = refractiveIndex(SILICA, lambda);
  const ka = 2 * Math.PI * aEff / lambda;
  const fsm2 = nCore * nCore - (V / ka) ** 2;
  const ok = dOk && physicalVW(V, W);
  const nFsm = ok && fsm2 >= 1 ? Math.sqrt(fsm2) : NaN;
  const nEff = effectiveIndex(pitch, holeDiameter, lambda);
  const vPcf = Math.sqrt(3) * W;
  const w = !ok || vPcf < NIELSEN_V_RANGE[0] ? NaN : pitch * nielsenSpotSize(vPcf);
  const dispersion = pcfDispersion(pitch, holeDiameter, lambda);
  const materialDispersion = dispersionParameter(SILICA, lambda);
  return {
    dOverPitch: r,
    lambdaOverPitch: x,
    aEff,
    V,
    W,
    U,
    nCore,
    nFsm,
    nEff,
    na: Number.isFinite(nFsm) ? V / ka : NaN,
    singleMode: V < V_CUTOFF,
    endlesslySingleMode: dOk && isEndlesslySingleMode(r),
    cutoffWavelength: cutoffWavelength(pitch, r),
    vPcf,
    mfd: 2 * w,
    effectiveArea: Math.PI * w * w,
    dispersion,
    materialDispersion,
    waveguideDispersion: dispersion - materialDispersion,
    inFitRange: dOk && x > 0 && x <= FIT_MAX_LAMBDA_OVER_PITCH * (1 + 1e-9),
    physical: ok
  };
}

// ../../vendor/pc/src/physics/math.ts
var SQRT_PI = Math.sqrt(Math.PI);
var GAUSSIAN_FWHM_PER_SIGMA = 2 * Math.sqrt(2 * Math.LN2);
var LN_FACTORIAL_TABLE = [0];
for (let k = 1; k <= 256; k++) LN_FACTORIAL_TABLE.push(LN_FACTORIAL_TABLE[k - 1] + Math.log(k));
function besselJ(n, x) {
  if (!Number.isInteger(n) || n < 0 || !Number.isFinite(x)) return NaN;
  if (x === 0) return n === 0 ? 1 : 0;
  const N = 2 * Math.ceil(Math.abs(x) + n) + 64;
  let sum = 0;
  for (let k = 0; k < N; k++) {
    const t = 2 * Math.PI * k / N;
    sum += Math.cos(n * t - x * Math.sin(t));
  }
  return sum / N;
}
function besselKScaled(nu, x) {
  if (!Number.isFinite(nu) || Number.isNaN(x) || x < 0) return NaN;
  if (x === 0) return Infinity;
  if (x === Infinity) return 0;
  const h2 = Math.min(0.05, 0.5 / Math.sqrt(x));
  let sum = 0.5;
  for (let k = 1; k < 2e4; k++) {
    const t = k * h2;
    const ch = Math.cosh(t);
    const term = Math.exp(-x * (ch - 1)) * Math.cosh(nu * t);
    sum += term;
    if (term <= 1e-17 * sum && x * ch > 1 + Math.abs(nu)) break;
  }
  return h2 * sum;
}
function besselKScaled01(x) {
  if (Number.isNaN(x) || x < 0) return [NaN, NaN];
  if (x === 0) return [Infinity, Infinity];
  if (x === Infinity) return [0, 0];
  const h2 = Math.min(0.05, 0.5 / Math.sqrt(x));
  let s0 = 0.5;
  let s1 = 0.5;
  for (let k = 1; k < 2e4; k++) {
    const ch = Math.cosh(k * h2);
    const e = Math.exp(-x * (ch - 1));
    s0 += e;
    s1 += e * ch;
    if (e * ch <= 1e-17 * s1 && x * ch > 2) break;
  }
  return [h2 * s0, h2 * s1];
}
var GL8_X = [0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363];
var GL8_W = [0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
function integrateGaussLegendre8(f, a, b) {
  const mid = (a + b) / 2;
  const half = (b - a) / 2;
  let sum = 0;
  for (let i = 0; i < 4; i++) sum += GL8_W[i] * (f(mid - half * GL8_X[i]) + f(mid + half * GL8_X[i]));
  return sum * half;
}

// ../../vendor/pc/src/physics/fiber-optics/macro-bending-loss.ts
var LP11_CUTOFF_V = 2.404825557695773;
var MIN_V = 0.5;
var SQRT_PI2 = Math.sqrt(Math.PI);
var validFiber = ({ a, n1, NA }) => a > 0 && n1 >= 1 && NA > 0 && NA < n1 && Number.isFinite(a * n1 * NA);
function vNumber(f, lambda) {
  return validFiber(f) && lambda > 0 && Number.isFinite(lambda) ? 2 * Math.PI * f.a * f.NA / lambda : NaN;
}
function lp01Mode(V) {
  if (!(V >= MIN_V) || !Number.isFinite(V)) return { V, U: NaN, W: NaN };
  const residual = (u) => {
    const w = Math.sqrt(Math.max(V * V - u * u, 0));
    const ratio = w === 0 ? 0 : w * besselKScaled(1, w) / besselKScaled(0, w);
    return u * besselJ(1, u) - besselJ(0, u) * ratio;
  };
  let a = 0;
  let fa = residual(a);
  let b = Math.min(V, LP11_CUTOFF_V);
  let fb = residual(b);
  let U = b;
  let side = 0;
  for (let i = 0; i < 100; i++) {
    const next = (a * fb - b * fa) / (fb - fa);
    const done2 = Math.abs(next - U) <= 1e-14 * next;
    U = next;
    if (done2) break;
    const fU = residual(U);
    if (fU === 0) break;
    if (fU * fb > 0) {
      b = U;
      fb = fU;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = U;
      fa = fU;
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return { V, U, W: Math.sqrt(V * V - U * U) };
}
var DB_PER_E_FOLD = 10 / Math.LN10;

// ../../vendor/pc/src/physics/fiber-optics/step-index-modes.ts
var modeFor = (f, lambda, mode) => {
  const m = mode ?? lp01Mode(vNumber(f, lambda));
  return Number.isFinite(m.U) && m.V === vNumber(f, lambda) ? m : null;
};
function petermannIIRadius(f, lambda, mode) {
  const m = modeFor(f, lambda, mode);
  if (!m) return NaN;
  return Math.SQRT2 * f.a * besselKScaled(1, m.W) / (m.U * besselKScaled(0, m.W));
}

// ../../packages/engine/src/lp01.ts
var angles = /* @__PURE__ */ new Map();
function anglesOf(N) {
  let a = angles.get(N);
  if (!a) {
    const t = Float64Array.from({ length: N }, (_, k) => 2 * Math.PI * k / N);
    a = { t, sin: t.map((x) => Math.sin(x)) };
    angles.set(N, a);
  }
  return a;
}
function besselJ2(n, x) {
  if (x === 0) return n === 0 ? 1 : 0;
  const N = 2 * Math.ceil(Math.abs(x) + n) + 64, { t, sin } = anglesOf(N);
  let sum = 0;
  for (let k = 0; k < N; k++) sum += Math.cos(n * t[k] - x * sin[k]);
  return sum / N;
}
var FIXED_STEP_TO = 100;
var cosh = [1];
function besselK10(x) {
  if (!(x > 0 && x <= FIXED_STEP_TO)) return [besselKScaled(1, x), besselKScaled(0, x)];
  const h2 = Math.min(0.05, 0.5 / Math.sqrt(x));
  let s0 = 0.5, s1 = 0.5, on0 = true, on1 = true;
  for (let k = 1; k < 2e4 && (on0 || on1); k++) {
    const ch = cosh[k] ??= Math.cosh(k * h2), e = Math.exp(-x * (ch - 1));
    if (on0) {
      s0 += e;
      if (e <= 1e-17 * s0 && x * ch > 1) on0 = false;
    }
    if (on1) {
      const term = e * ch;
      s1 += term;
      if (term <= 1e-17 * s1 && x * ch > 2) on1 = false;
    }
  }
  return [h2 * s1, h2 * s0];
}
function lp01(V) {
  if (!(V >= MIN_V) || !Number.isFinite(V)) return { V, U: NaN, W: NaN };
  const residual = (u) => {
    const w = Math.sqrt(Math.max(V * V - u * u, 0));
    let ratio = 0;
    if (w !== 0) {
      const [k1, k0] = besselK10(w);
      ratio = w * k1 / k0;
    }
    return u * besselJ2(1, u) - besselJ2(0, u) * ratio;
  };
  let a = 0, fa = residual(a), b = Math.min(V, LP11_CUTOFF_V), fb = residual(b), U = b, side = 0;
  for (let i = 0; i < 100; i++) {
    const next = (a * fb - b * fa) / (fb - fa), done2 = Math.abs(next - U) <= 1e-14 * next;
    U = next;
    if (done2) break;
    const fU = residual(U);
    if (fU === 0) break;
    if (fU * fb > 0) {
      b = U;
      fb = fU;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = U;
      fa = fU;
      if (side === 1) fb /= 2;
      side = 1;
    }
  }
  return { V, U, W: Math.sqrt(V * V - U * U) };
}

// ../../packages/engine/src/fibre-dispersion.ts
var C_M_PS = C_NM_PS * 1e-9;
var nmToOmega = (nm3) => 2 * Math.PI * C_NM_PS / nm3;
var omegaToNm = (w) => 2 * Math.PI * C_NM_PS / w;
function d1(f, x, h2) {
  return (f(x + 3 * h2) - 9 * f(x + 2 * h2) + 45 * f(x + h2) - 45 * f(x - h2) + 9 * f(x - 2 * h2) - f(x - 3 * h2)) / (60 * h2);
}
function d2(f, x, h2) {
  return (2 * f(x + 3 * h2) - 27 * f(x + 2 * h2) + 270 * f(x + h2) - 490 * f(x) + 270 * f(x - h2) - 27 * f(x - 2 * h2) + 2 * f(x - 3 * h2)) / (180 * h2 * h2);
}
function firstDerivative(beta, omega) {
  return d1(beta, omega, omega / 2e3);
}
function definedEnd(defined, from, end) {
  if (!Number.isFinite(end) || end <= 0 || defined(end) || !defined(from)) return end;
  let a = from, b = end;
  for (let i = 0; i < 60 && Math.abs(b - a) > 1e-9 * from; i++) {
    const m = (a + b) / 2;
    if (defined(m)) a = m;
    else b = m;
  }
  return a;
}
function curveFromBeta(beta, omega0, validOmega) {
  const h2 = (w) => w / 2e3;
  const b0 = beta(omega0);
  const b10 = d1(beta, omega0, h2(omega0));
  if (!Number.isFinite(b0) || !Number.isFinite(b10)) {
    throw new RangeError(`dispersion: the fibre's model is not defined at the pump wavelength, ${Number(omegaToNm(omega0).toPrecision(6))} nm: a fibre may guide no mode there, or its glass have no index`);
  }
  const defined = (w) => Number.isFinite(d2(beta, w, h2(w)));
  return {
    omega0,
    validOmega: [definedEnd(defined, omega0, validOmega[0]), definedEnd(defined, omega0, validOmega[1])],
    relativeBeta: (w) => beta(w) - b0 - b10 * (w - omega0),
    relativeBeta1: (w) => d1(beta, w, h2(w)) - b10,
    beta2: (w) => d2(beta, w, h2(w))
  };
}
function betaFromIndex(n) {
  return (w) => n(omegaToNm(w) * 1e-9) * w / C_M_PS;
}
function taylorCurve(betas, omega0, validOmega = [0, Infinity]) {
  const fact = (k) => {
    let f = 1;
    for (let i = 2; i <= k; i++) f *= i;
    return f;
  };
  const c2 = betas.map((b, i) => b / fact(i + 2));
  const d0 = (x) => {
    let acc = 0;
    for (let j = c2.length - 1; j >= 0; j--) acc = acc * x + c2[j];
    return acc * x * x;
  };
  const poly = (x, deriv) => {
    let s = 0;
    for (let j = 0; j < c2.length; j++) {
      const p = j + 2;
      if (p < deriv) continue;
      let coef = c2[j];
      for (let q2 = 0; q2 < deriv; q2++) coef *= p - q2;
      s += coef * x ** (p - deriv);
    }
    return s;
  };
  return {
    omega0,
    validOmega,
    definedEverywhere: true,
    relativeBeta: (w) => d0(w - omega0),
    relativeBetaAtOffset: d0,
    relativeBeta1: (w) => poly(w - omega0, 1),
    beta2: (w) => poly(w - omega0, 2)
  };
}
function sellmeierCurve(model, omega0) {
  const valid = [nmToOmega(model.range[1] * 1e9), nmToOmega(model.range[0] * 1e9)];
  return curveFromBeta(betaFromIndex((l) => refractiveIndex(model, l)), omega0, valid);
}
function stepIndexIndex(p) {
  let coreIndex;
  if (p.core) {
    const glass = p.core;
    coreIndex = (l) => refractiveIndex(glass, l);
  } else {
    const n2a = refractiveIndex(p.cladding, p.naWavelength);
    const dn = Math.sqrt(n2a * n2a + p.na * p.na) - n2a;
    coreIndex = (_, n2) => n2 + dn;
  }
  return (l) => {
    const n2 = refractiveIndex(p.cladding, l), n1 = coreIndex(l, n2);
    const na = Math.sqrt(n1 * n1 - n2 * n2);
    const V = 2 * Math.PI * p.coreRadius * na / l;
    const m = lp01(V);
    if (!Number.isFinite(m.W)) return NaN;
    const b = m.W * m.W / (V * V);
    return Math.sqrt(n2 * n2 + b * (n1 * n1 - n2 * n2));
  };
}
function lp01Area(V) {
  const { U, W } = lp01(V);
  if (!Number.isFinite(W) || !(W > 0)) return NaN;
  const j0 = besselJ(0, U), j1 = besselJ(1, U), [k0, k1] = besselKScaled01(W);
  const square = ((j1 / j0) ** 2 + (k1 / k0) ** 2) / 2;
  let fourth = integrateGaussLegendre8((x) => (besselJ(0, U * x) / j0) ** 4 * x, 0, 1);
  const step = 2.25 / W;
  for (let i = 0; i < 4; i++) {
    fourth += integrateGaussLegendre8((x) => (besselKScaled01(W * x)[0] / k0 * Math.exp(-W * (x - 1))) ** 4 * x, 1 + i * step, 1 + (i + 1) * step);
  }
  return 2 * Math.PI * square * square / fourth;
}
function stepIndexEffectiveArea(p, lambdaM) {
  const n2 = refractiveIndex(p.cladding, lambdaM);
  if (p.core) {
    const n12 = refractiveIndex(p.core, lambdaM);
    return lp01Area(2 * Math.PI * p.coreRadius * Math.sqrt(n12 * n12 - n2 * n2) / lambdaM) * p.coreRadius * p.coreRadius;
  }
  const n2a = refractiveIndex(p.cladding, p.naWavelength);
  const n1 = n2 + Math.sqrt(n2a * n2a + p.na * p.na) - n2a;
  const fibre = { a: p.coreRadius, n1, NA: Math.sqrt(n1 * n1 - n2 * n2) }, w = petermannIIRadius(fibre, lambdaM, lp01(vNumber(fibre, lambdaM)));
  return Math.PI * w * w;
}
var stepIndexBetas = [];
function stepIndexBeta(p) {
  const key = JSON.stringify([p.coreRadius, p.cladding, p.core ?? [p.na, p.naWavelength]]);
  const old = stepIndexBetas.find((x) => x.key === key);
  if (old) return old.beta;
  const solve = betaFromIndex(stepIndexIndex(p)), known = /* @__PURE__ */ new Map();
  const beta = (w) => {
    let b = known.get(w);
    if (b === void 0) {
      b = solve(w);
      if (known.size >= 1e5) known.clear();
      known.set(w, b);
    }
    return b;
  };
  stepIndexBetas.unshift({ key, beta });
  if (stepIndexBetas.length > 4) stepIndexBetas.pop();
  return beta;
}
function stepIndexCurve(p, omega0, validNm) {
  const range = validNm ?? [Math.max(p.cladding.range[0], p.core?.range[0] ?? 0) * 1e9, Math.min(p.cladding.range[1], p.core?.range[1] ?? Infinity) * 1e9];
  return curveFromBeta(stepIndexBeta(p), omega0, [nmToOmega(range[1]), nmToOmega(range[0])]);
}
function pcfCurve(pitch, dOverPitch, omega0) {
  const hole = pitch * dOverPitch;
  const hiNm = Math.min(2 * pitch * 1e9, 6700), loNm = 210;
  return curveFromBeta(betaFromIndex((l) => effectiveIndex(pitch, hole, l)), omega0, [nmToOmega(hiNm), nmToOmega(loNm)]);
}
var PCF_FIT_MIN_V = 0.85;
var PCF_FIT_MIN_W = 0.1;
function pcfFitEndNm(pitch, dOverPitch) {
  const holds = (x) => saitohKoshibaV(x, dOverPitch) > PCF_FIT_MIN_V && saitohKoshibaW(x, dOverPitch) > PCF_FIT_MIN_W;
  const STEP = 0.01;
  let lo = 0;
  for (let i = 1; i <= 200; i++) {
    if (holds(i * STEP)) {
      lo = i * STEP;
      continue;
    }
    let hi = i * STEP;
    for (let k = 0; k < 40; k++) {
      const mid = (lo + hi) / 2;
      if (holds(mid)) lo = mid;
      else hi = mid;
    }
    return lo * pitch * 1e9;
  }
  return 2 * pitch * 1e9;
}
function pcfIndex(pitch, dOverPitch) {
  return (l) => effectiveIndex(pitch, pitch * dOverPitch, l);
}
function pcfEffectiveArea(pitch, dOverPitch, lambdaM) {
  return pcfMode(pitch, pitch * dOverPitch, lambdaM).effectiveArea;
}
function cubicSpline(xs, ys) {
  const n = xs.length;
  if (n < 3 || ys.length !== n) throw new RangeError("spline: need at least three points");
  for (let i = 1; i < n; i++) if (!(xs[i] > xs[i - 1])) throw new RangeError("spline: abscissae must increase");
  const m = new Float64Array(n);
  const a = new Float64Array(n), b = new Float64Array(n), c2 = new Float64Array(n), r = new Float64Array(n);
  b[0] = 1;
  b[n - 1] = 1;
  for (let i = 1; i < n - 1; i++) {
    const h0 = xs[i] - xs[i - 1], h1 = xs[i + 1] - xs[i];
    a[i] = h0 / 6;
    b[i] = (h0 + h1) / 3;
    c2[i] = h1 / 6;
    r[i] = (ys[i + 1] - ys[i]) / h1 - (ys[i] - ys[i - 1]) / h0;
  }
  for (let i = 1; i < n; i++) {
    const w = a[i] / b[i - 1];
    b[i] -= w * c2[i - 1];
    r[i] -= w * r[i - 1];
  }
  m[n - 1] = r[n - 1] / b[n - 1];
  for (let i = n - 2; i >= 0; i--) m[i] = (r[i] - c2[i] * m[i + 1]) / b[i];
  const seg = (x) => {
    let lo = 0, hi = n - 1;
    if (x <= xs[0]) return 0;
    if (x >= xs[n - 1]) return n - 2;
    while (hi - lo > 1) {
      const mid = lo + hi >> 1;
      if (xs[mid] > x) hi = mid;
      else lo = mid;
    }
    return lo;
  };
  const evalAt = (x) => {
    const i = seg(x), h2 = xs[i + 1] - xs[i];
    const A = (xs[i + 1] - x) / h2, B = (x - xs[i]) / h2;
    const y = A * ys[i] + B * ys[i + 1] + ((A ** 3 - A) * m[i] + (B ** 3 - B) * m[i + 1]) * h2 * h2 / 6;
    const dy = (ys[i + 1] - ys[i]) / h2 + ((1 - 3 * A * A) * m[i] + (3 * B * B - 1) * m[i + 1]) * h2 / 6;
    const d2y = A * m[i] + B * m[i + 1];
    return { y, dy, d2y };
  };
  return { evalAt, knots: xs };
}
function neffTableCurve(wavelengthNm, neff, omega0) {
  const pts = wavelengthNm.map((l, i) => [nmToOmega(l), neff[i]]).sort((p, q2) => p[0] - q2[0]);
  const s = cubicSpline(pts.map((p) => p[0]), pts.map((p) => p[1]));
  const valid = [pts[0][0], pts[pts.length - 1][0]];
  const beta = (w) => s.evalAt(w).y * w / C_M_PS;
  return curveFromBeta(beta, omega0, valid);
}
function dTableCurve(wavelengthNm, dPsPerNmKm, omega0) {
  const pts = wavelengthNm.map((l, i) => [nmToOmega(l), -(l * l) * dPsPerNmKm[i] * 1e-3 / (2 * Math.PI * C_NM_PS)]).sort((p, q2) => p[0] - q2[0]);
  const xs = pts.map((p) => p[0]);
  const s = cubicSpline(xs, pts.map((p) => p[1]));
  const valid = [xs[0], xs[xs.length - 1]];
  const GX = [-0.906179845938664, -0.5384693101056831, 0, 0.5384693101056831, 0.906179845938664];
  const GW = [0.2369268850561891, 0.4786286704993665, 0.5688888888888889, 0.4786286704993665, 0.2369268850561891];
  const b2 = (x) => s.evalAt(x).y;
  const addSegment = (out, a, b) => {
    const half = (b - a) / 2, mid = (a + b) / 2;
    for (let q2 = 0; q2 < 5; q2++) {
      const x = mid + half * GX[q2];
      out.x.push(x);
      out.weight.push(GW[q2] * half);
      out.b2.push(b2(x));
    }
    return out;
  };
  const along = (cuts) => {
    const out = { x: [], weight: [], b2: [] };
    for (let i = 0; i + 1 < cuts.length; i++) addSegment(out, cuts[i], cuts[i + 1]);
    return out;
  };
  const above = [omega0, ...xs.filter((x) => x > omega0)], below = [...xs.filter((x) => x < omega0), omega0];
  const nodesAbove = along(above), nodesBelow = along(below);
  const integrate = (w, moment) => {
    if (w === omega0) return 0;
    let sum = 0;
    const add = (n, from, to) => {
      for (let i = from; i < to; i++) sum += n.weight[i] * (moment ? (w - n.x[i]) * n.b2[i] : n.b2[i]);
    };
    const own = { x: [], weight: [], b2: [] };
    if (w > omega0) {
      let k2 = 0;
      while (k2 + 1 < above.length && above[k2 + 1] < w) k2++;
      add(nodesAbove, 0, 5 * k2);
      add(addSegment(own, above[k2], w), 0, 5);
      return sum;
    }
    let k = below.length - 1;
    while (k > 0 && below[k - 1] > w) k--;
    add(addSegment(own, w, below[k]), 0, 5);
    add(nodesBelow, 5 * k, nodesBelow.x.length);
    return -sum;
  };
  return {
    omega0,
    validOmega: valid,
    beta2: b2,
    relativeBeta1: (w) => integrate(w, false),
    relativeBeta: (w) => integrate(w, true)
    // ∫∫β2 = ∫ (ω − ω′) β2(ω′) dω′
  };
}
function dispersionOnGrid(grid, curve) {
  const out = new Float64Array(grid.n);
  if (curve.relativeBetaAtOffset && curve.omega0 === grid.omega0) {
    for (let k = 0; k < grid.n; k++) out[k] = curve.relativeBetaAtOffset(grid.omega[k]);
    return out;
  }
  const c2 = continued(curve);
  for (let k = 0; k < grid.n; k++) out[k] = c2.relativeBeta(grid.w[k]);
  return out;
}
function continued(curve) {
  if (curve.definedEverywhere) return curve;
  const [lo, hi] = curve.validOmega;
  const edge = (e) => ({ e, d: curve.relativeBeta(e), s: curve.relativeBeta1(e), b2: curve.beta2(e) });
  let eLo = null, eHi = null;
  const pick = (w) => w < lo ? eLo ??= edge(lo) : eHi ??= edge(hi);
  const inside = (w) => w >= lo && w <= hi;
  return {
    omega0: curve.omega0,
    validOmega: [-Infinity, Infinity],
    relativeBeta: (w) => {
      if (inside(w)) return curve.relativeBeta(w);
      const x = pick(w), dw = w - x.e;
      return x.d + x.s * dw + x.b2 * dw * dw / 2;
    },
    relativeBeta1: (w) => {
      if (inside(w)) return curve.relativeBeta1(w);
      const x = pick(w);
      return x.s + x.b2 * (w - x.e);
    },
    beta2: (w) => inside(w) ? curve.beta2(w) : pick(w).b2
  };
}
function dispersionParameterPsNmKm(curve, lambdaNm) {
  return -2 * Math.PI * C_NM_PS / (lambdaNm * lambdaNm) * curve.beta2(nmToOmega(lambdaNm)) * 1e3;
}
function zeroDispersionWavelengthsNm(curve, steps = 2e3) {
  const [lo, hi] = curve.validOmega;
  const top = Number.isFinite(hi) ? hi : 4 * curve.omega0;
  const bottom = Math.max(lo, 0.05 * curve.omega0);
  const out = [];
  let a = bottom, fa = curve.beta2(a);
  for (let i = 1; i <= steps; i++) {
    const b = bottom + (top - bottom) * i / steps, fb = curve.beta2(b);
    if (Number.isFinite(fa) && Number.isFinite(fb) && fa * fb < 0) {
      let x0 = a, x1 = b, f0 = fa;
      for (let k = 0; k < 100 && x1 - x0 > 1e-12 * x1; k++) {
        const m = (x0 + x1) / 2, fm = curve.beta2(m);
        if (f0 * fm <= 0) x1 = m;
        else {
          x0 = m;
          f0 = fm;
        }
      }
      out.push(omegaToNm((x0 + x1) / 2));
    }
    a = b;
    fa = fb;
  }
  return out.sort((p, q2) => p - q2);
}
function phaseMatchedNm(curve, gammaPs2) {
  const [lo, hi] = curve.validOmega;
  const top = Number.isFinite(hi) ? hi : 4 * curve.omega0, bottom = Math.max(lo, 0.05 * curve.omega0);
  const f = (w) => curve.relativeBeta(w) - gammaPs2;
  const out = [];
  const scan = (from, to) => {
    const steps = 4e3;
    let a = from, fa = f(a);
    for (let i = 1; i <= steps; i++) {
      const b = from + (to - from) * i / steps, fb = f(b);
      if (Number.isFinite(fa) && Number.isFinite(fb) && fa * fb < 0) {
        let x0 = a, x1 = b, f0 = fa;
        for (let k = 0; k < 100 && Math.abs(x1 - x0) > 1e-12 * Math.abs(x1); k++) {
          const m = (x0 + x1) / 2, fm = f(m);
          if (f0 * fm <= 0) x1 = m;
          else {
            x0 = m;
            f0 = fm;
          }
        }
        out.push(omegaToNm((x0 + x1) / 2));
        return;
      }
      a = b;
      fa = fb;
    }
  };
  scan(curve.omega0 * 1.0005, top);
  scan(curve.omega0 * 0.9995, bottom);
  return out;
}
function taylorFit(curve, rangeNm, order = 10, samples = 400) {
  const wa = nmToOmega(rangeNm[1]), wb = nmToOmega(rangeNm[0]);
  const s = Math.max(Math.abs(wa - curve.omega0), Math.abs(wb - curve.omega0));
  const cols = order - 1;
  const A = [], y = [];
  for (let i = 0; i < samples; i++) {
    const w = wa + (wb - wa) * i / (samples - 1);
    const x = (w - curve.omega0) / s;
    A.push(Array.from({ length: cols }, (_, j) => x ** (j + 2)));
    y.push(curve.relativeBeta(w));
  }
  const m = A.length;
  for (let j = 0; j < cols; j++) {
    let norm = 0;
    for (let i = j; i < m; i++) norm += A[i][j] ** 2;
    norm = Math.sqrt(norm);
    const alpha = A[j][j] > 0 ? -norm : norm;
    const v = new Float64Array(m);
    v[j] = A[j][j] - alpha;
    for (let i = j + 1; i < m; i++) v[i] = A[i][j];
    let vv = 0;
    for (let i = j; i < m; i++) vv += v[i] * v[i];
    if (vv === 0) continue;
    for (let k = j; k < cols; k++) {
      let d3 = 0;
      for (let i = j; i < m; i++) d3 += v[i] * A[i][k];
      const f2 = 2 * d3 / vv;
      for (let i = j; i < m; i++) A[i][k] -= f2 * v[i];
    }
    let d = 0;
    for (let i = j; i < m; i++) d += v[i] * y[i];
    const f = 2 * d / vv;
    for (let i = j; i < m; i++) y[i] -= f * v[i];
  }
  const c2 = new Array(cols).fill(0);
  for (let j = cols - 1; j >= 0; j--) {
    let r = y[j];
    for (let k = j + 1; k < cols; k++) r -= A[j][k] * c2[k];
    c2[j] = r / A[j][j];
  }
  return c2.map((cj, j) => {
    const k = j + 2;
    let fact = 1;
    for (let i = 2; i <= k; i++) fact *= i;
    return cj * fact / s ** k;
  });
}

// ../../packages/engine/src/chi2.ts
var C_M_S = 299792458;
var EPS0 = 88541878128e-22;
function gratingWalls(g, length) {
  const duty = g.duty ?? 0.5;
  if (!(g.period > 0 && Number.isFinite(g.period))) throw new RangeError("grating: the period must be positive");
  if (!(duty > 0 && duty < 1)) throw new RangeError("grating: the duty cycle must be between 0 and 1");
  const out = [];
  for (let j = 0; ; j++) {
    const a = (j + duty) * g.period, b = (j + 1) * g.period;
    if (a < length * (1 - 1e-12)) out.push(a);
    else break;
    if (b < length * (1 - 1e-12)) out.push(b);
    else break;
  }
  return Float64Array.from(out);
}
function padSpectrumTo(srcRe, srcIm, off, n, m, dstRe, dstIm) {
  const half = n >> 1;
  dstRe.fill(0);
  dstIm.fill(0);
  for (let k = 0; k < half; k++) {
    dstRe[k] = srcRe[off + k];
    dstIm[k] = srcIm[off + k];
  }
  for (let k = half; k < n; k++) {
    dstRe[m - n + k] = srcRe[off + k];
    dstIm[m - n + k] = srcIm[off + k];
  }
}
function chi2Carrier(grid, pad) {
  const m = pad * grid.n, dt = grid.dt / pad;
  const re = new Float64Array(m), im = new Float64Array(m);
  for (let j = 0; j < m; j++) {
    const ph = -grid.omegaRef * (j - m / 2) * dt;
    re[j] = Math.cos(ph);
    im[j] = Math.sin(ph);
  }
  return { re, im };
}
var Chi2Rhs = class {
  n;
  m;
  fft;
  gamma;
  sigma;
  thg;
  cRe;
  cIm;
  ar;
  ai;
  xr;
  xi;
  yr;
  yi;
  sr;
  si;
  ur;
  ui;
  /** The sign s of the QPM domain the step is in (±1). */
  sign = 1;
  constructor(gamma, chi2) {
    this.n = gamma.length;
    if (chi2.sigma.length !== this.n) throw new RangeError("Chi2Rhs: \u03C3 must have N values");
    if (![1, 2, 4].includes(chi2.pad)) throw new RangeError("Chi2Rhs: pad must be 1, 2 or 4");
    this.m = chi2.pad * this.n;
    if (chi2.carrierRe.length !== this.m || chi2.carrierIm.length !== this.m) throw new RangeError("Chi2Rhs: the carrier must have pad\xB7N samples");
    this.fft = createFft(this.m);
    this.gamma = gamma;
    this.sigma = chi2.sigma;
    this.thg = chi2.thg;
    this.cRe = chi2.carrierRe;
    this.cIm = chi2.carrierIm;
    const b = () => new Float64Array(this.m);
    this.ar = b();
    this.ai = b();
    this.xr = b();
    this.xi = b();
    this.yr = b();
    this.yi = b();
    this.sr = b();
    this.si = b();
    this.ur = b();
    this.ui = b();
  }
  setSign(s) {
    this.sign = s;
  }
  evaluate(inRe, inIm, outRe, outIm, rows, scale) {
    const { n, m, fft, gamma, sigma, thg, cRe, cIm, ar, ai, xr, xi, yr, yi, sr, si, ur, ui } = this;
    const third = 1 / 3;
    for (let r = 0; r < rows; r++) {
      const off = r * n;
      if (m === n) {
        fft.forwardTo(inRe, inIm, off, ar, ai, 0);
      } else {
        padSpectrumTo(inRe, inIm, off, n, m, sr, si);
        fft.forwardTo(sr, si, 0, ar, ai, 0);
      }
      for (let j = 0; j < m; j++) {
        const a = ar[j], b = ai[j], p = a * a + b * b;
        const qr = a * a - b * b, qi = 2 * a * b;
        const c2 = cRe[j], d = cIm[j];
        let x = a * p, y = b * p;
        if (thg) {
          const tr = qr * a - qi * b, ti = qr * b + qi * a;
          const er = c2 * c2 - d * d, ei = 2 * c2 * d;
          x += third * (tr * er - ti * ei);
          y += third * (tr * ei + ti * er);
          const ur_ = a * qr + b * qi, ui_ = b * qr - a * qi;
          x += ur_ * er + ui_ * ei;
          y += ui_ * er - ur_ * ei;
        }
        xr[j] = x;
        xi[j] = y;
        yr[j] = 0.5 * (qr * c2 - qi * d) + p * c2;
        yi[j] = 0.5 * (qr * d + qi * c2) - p * d;
      }
      fft.inverseTo(xr, xi, 0, sr, si, 0);
      fft.inverseTo(yr, yi, 0, ur, ui, 0);
      const half = n >> 1, sgn = this.sign;
      for (let k = 0; k < n; k++) {
        const q2 = m === n || k < half ? k : m - n + k;
        const g = gamma[k] * scale, s = sigma[k] * scale * sgn;
        outRe[off + k] = -(g * si[q2] + s * ui[q2]);
        outIm[off + k] = g * sr[q2] + s * ur[q2];
      }
    }
  }
};
function chi2Kappa(n0, aeff) {
  return Math.sqrt(2 / (n0 * C_M_S * EPS0 * aeff));
}
function createChi2Model(grid, medium, options = {}) {
  const { n0, aeff, dEff, n2 } = medium;
  if (!(n0 > 0 && Number.isFinite(n0))) throw new RangeError("chi2: n0 must be positive");
  if (!(aeff > 0 && Number.isFinite(aeff))) throw new RangeError("chi2: the effective area must be positive");
  if (!Number.isFinite(dEff) || !(n2 >= 0 && Number.isFinite(n2))) throw new RangeError("chi2: d_eff must be finite and n2 \u2265 0");
  const thg = medium.thg ?? true;
  const pad = options.pad ?? (thg ? 4 : 2);
  if (pad < (thg ? 4 : 2)) throw new RangeError(`chi2: pad ${pad} lets products alias into the band; use ${thg ? 4 : 2} (SPEC \xA71.11)`);
  const n = grid.n;
  if (lowestOmega(grid) > 0) {
    throw new RangeError(`chi2: the grid must reach zero frequency (lowest bin ${lowestOmega(grid).toFixed(1)} rad/ps): difference frequencies land there; widen the band (smaller dt) or move \u03C9_ref down`);
  }
  let disp;
  if (medium.dispersionFull) {
    if (medium.dispersionFull.length !== n) throw new RangeError("chi2: dispersionFull must have N values");
    disp = Float64Array.from(medium.dispersionFull);
  } else if (medium.beta) {
    let lo = Infinity, hi = 0;
    for (let k = 0; k < n; k++) if (grid.w[k] > 0) {
      lo = Math.min(lo, grid.w[k]);
      hi = Math.max(hi, grid.w[k]);
    }
    const valid = medium.validOmega ?? [lo, hi];
    const curve = continued(curveFromBeta(medium.beta, grid.omega0, valid));
    const b0 = medium.beta(grid.omega0), b1 = firstDerivative(medium.beta, grid.omega0);
    const offset = b0 - b1 * grid.omega0;
    disp = new Float64Array(n);
    for (let k = 0; k < n; k++) disp[k] = curve.relativeBeta(grid.w[k]) + offset;
  } else {
    throw new RangeError("chi2: give beta or dispersionFull");
  }
  const lre = new Float64Array(n);
  if (medium.alpha) for (let k = 0; k < n; k++) {
    const a = grid.w[k] > 0 ? medium.alpha(grid.w[k]) : 0;
    lre[k] = -a / 2;
  }
  const kappa = chi2Kappa(n0, aeff);
  const gamma = new Float64Array(n), sigma = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const w = grid.w[k];
    if (!(w > 0)) continue;
    gamma[k] = n2 * w / (C_M_PS * aeff);
    sigma[k] = w * dEff * kappa / (n0 * C_M_PS);
  }
  const carrier = chi2Carrier(grid, pad);
  return {
    n,
    grid,
    linear: { re: lre, im: disp },
    nonlinear: { gamma, raman: null, dealias: false, chi2: { sigma, thg, pad, carrierRe: carrier.re, carrierIm: carrier.im } },
    shock: false,
    // the conserved quantity is the energy
    conserved: "chi2-energy",
    grating: medium.grating ?? null,
    spectralAbsorber: null,
    temporalAbsorber: null
  };
}

// ../../packages/engine/src/kernel.ts
var TsStepCore = class {
  n;
  rows;
  rhsEvals = 0;
  size;
  linRe;
  linIm;
  rhs;
  fft;
  afRe;
  afIm;
  naRe;
  naIm;
  a4Re;
  a4Im;
  n5Re;
  n5Im;
  aiRe;
  aiIm;
  k1Re;
  k1Im;
  k2Re;
  k2Im;
  k3Re;
  k3Im;
  k4Re;
  k4Im;
  tRe;
  tIm;
  eRe;
  eIm;
  hCache = NaN;
  weights = [];
  constructor(model, rows) {
    const n = model.n;
    this.n = n;
    this.rows = rows;
    this.size = n * rows;
    this.linRe = model.linear.re;
    this.linIm = model.linear.im;
    this.rhs = makeRhs(model.nonlinear);
    this.fft = createFft(n);
    const buf = () => new Float64Array(this.size);
    this.afRe = buf();
    this.afIm = buf();
    this.naRe = buf();
    this.naIm = buf();
    this.a4Re = buf();
    this.a4Im = buf();
    this.n5Re = buf();
    this.n5Im = buf();
    this.aiRe = buf();
    this.aiIm = buf();
    this.k1Re = buf();
    this.k1Im = buf();
    this.k2Re = buf();
    this.k2Im = buf();
    this.k3Re = buf();
    this.k3Im = buf();
    this.k4Re = buf();
    this.k4Im = buf();
    this.tRe = buf();
    this.tIm = buf();
    this.eRe = new Float64Array(n);
    this.eIm = new Float64Array(n);
  }
  load(re, im) {
    this.afRe.set(re);
    this.afIm.set(im);
    this.rhs.evaluate(this.afRe, this.afIm, this.naRe, this.naIm, this.rows, 1);
    this.rhsEvals++;
  }
  view() {
    return { n: this.n, rows: this.rows, re: this.afRe, im: this.afIm };
  }
  attempt(h2) {
    const { n, rows, size, eRe, eIm, afRe, afIm, naRe, naIm, aiRe, aiIm, k1Re, k1Im, k2Re, k2Im, k3Re, k3Im, k4Re, k4Im, tRe, tIm, a4Re, a4Im, n5Re, n5Im } = this;
    if (h2 !== this.hCache) {
      const { linRe, linIm } = this;
      for (let k = 0; k < n; k++) {
        const lr = linRe[k];
        const mag = lr === 0 ? 1 : Math.exp(lr * h2 / 2);
        const ph = linIm[k] * h2 / 2;
        eRe[k] = mag * Math.cos(ph);
        eIm[k] = mag * Math.sin(ph);
      }
      this.hCache = h2;
    }
    for (let r = 0, i = 0; r < rows; r++) {
      for (let k = 0; k < n; k++, i++) {
        const er = eRe[k], ei = eIm[k];
        const ar = afRe[i], ai = afIm[i];
        const xr = er * ar - ei * ai, xi = er * ai + ei * ar;
        aiRe[i] = xr;
        aiIm[i] = xi;
        const nr = h2 * naRe[i], ni = h2 * naIm[i];
        const yr = er * nr - ei * ni, yi = er * ni + ei * nr;
        k1Re[i] = yr;
        k1Im[i] = yi;
        tRe[i] = xr + yr / 2;
        tIm[i] = xi + yi / 2;
      }
    }
    this.rhs.evaluate(tRe, tIm, k2Re, k2Im, rows, h2);
    for (let i = 0; i < size; i++) {
      tRe[i] = aiRe[i] + k2Re[i] / 2;
      tIm[i] = aiIm[i] + k2Im[i] / 2;
    }
    this.rhs.evaluate(tRe, tIm, k3Re, k3Im, rows, h2);
    for (let r = 0, i = 0; r < rows; r++) {
      for (let k = 0; k < n; k++, i++) {
        const er = eRe[k], ei = eIm[k];
        const xr = aiRe[i] + k3Re[i], xi = aiIm[i] + k3Im[i];
        tRe[i] = er * xr - ei * xi;
        tIm[i] = er * xi + ei * xr;
      }
    }
    this.rhs.evaluate(tRe, tIm, k4Re, k4Im, rows, h2);
    for (let r = 0, i = 0; r < rows; r++) {
      for (let k = 0; k < n; k++, i++) {
        const er = eRe[k], ei = eIm[k];
        const xr = aiRe[i] + k1Re[i] / 6 + (k2Re[i] + k3Re[i]) / 3;
        const xi = aiIm[i] + k1Im[i] / 6 + (k2Im[i] + k3Im[i]) / 3;
        a4Re[i] = er * xr - ei * xi + k4Re[i] / 6;
        a4Im[i] = er * xi + ei * xr + k4Im[i] / 6;
      }
    }
    this.rhs.evaluate(a4Re, a4Im, n5Re, n5Im, rows, 1);
    this.rhsEvals += 4;
    let err = 0;
    for (let r = 0, i = 0; r < rows; r++) {
      let dd = 0, aa = 0;
      for (let k = 0; k < n; k++, i++) {
        const dr = k4Re[i] - h2 * n5Re[i], di = k4Im[i] - h2 * n5Im[i];
        dd += dr * dr + di * di;
        aa += a4Re[i] * a4Re[i] + a4Im[i] * a4Im[i];
      }
      const e = aa > 0 ? Math.sqrt(dd) / Math.sqrt(aa) : dd > 0 ? Infinity : 0;
      if (!(e <= err)) err = e;
    }
    return err / 10;
  }
  accept() {
    let s = this.afRe;
    this.afRe = this.a4Re;
    this.a4Re = s;
    s = this.afIm;
    this.afIm = this.a4Im;
    this.a4Im = s;
    s = this.naRe;
    this.naRe = this.n5Re;
    this.n5Re = s;
    s = this.naIm;
    this.naIm = this.n5Im;
    this.n5Im = s;
  }
  applyTimeMask(mask) {
    const { n, rows, fft, afRe, afIm, tRe, tIm } = this;
    for (let r = 0; r < rows; r++) {
      const off = r * n;
      fft.forwardTo(afRe, afIm, off, tRe, tIm, 0);
      for (let j = 0; j < n; j++) {
        tRe[j] *= mask[j];
        tIm[j] *= mask[j];
      }
      fft.inverseTo(tRe, tIm, 0, afRe, afIm, off);
    }
    this.rhs.evaluate(afRe, afIm, this.naRe, this.naIm, rows, 1);
    this.rhsEvals++;
  }
  setChi2Sign(s) {
    if (!this.rhs.setSign) throw new Error("setChi2Sign: not a \u03C7\u207D\xB2\u207E model");
    this.rhs.setSign(s);
    this.rhs.evaluate(this.afRe, this.afIm, this.naRe, this.naIm, this.rows, 1);
    this.rhsEvals++;
  }
  addWeights(w) {
    if (w.length !== this.n) throw new RangeError("addWeights: expected N values");
    this.weights.push(w);
    return this.weights.length - 1;
  }
  weightedSums(out) {
    const { n, rows, afRe, afIm, weights } = this;
    const c2 = weights.length;
    for (let r = 0; r < rows; r++) {
      for (let q2 = 0; q2 < c2; q2++) {
        const w = weights[q2];
        let s = 0;
        for (let k = 0, i = r * n; k < n; k++, i++) s += w[k] * (afRe[i] * afRe[i] + afIm[i] * afIm[i]);
        out[r * c2 + q2] = s;
      }
    }
  }
  dispose() {
  }
};
function makeRhs(spec) {
  if (spec.chi2) {
    if (spec.raman) throw new RangeError("\u03C7\u207D\xB2\u207E models have no Raman response (SPEC \xA71.11)");
    return new Chi2Rhs(spec.gamma, spec.chi2);
  }
  return new GnlseRhs(spec);
}
var tsKernel = {
  name: "typescript",
  fft: createFft,
  rhs: makeRhs,
  stepper: (model, rows) => new TsStepCore(model, rows)
};

// ../../packages/engine/src/stepper.ts
function logMean(a, b) {
  if (a > 0 && b > 0) {
    const q2 = a / b;
    if (Math.abs(q2 - 1) > 1e-6) return (a - b) / Math.log(q2);
  }
  return (a + b) / 2;
}
function unevenLoss(p, off, rate, fall, mean, h2) {
  let exact = 0, r0 = 0, r1 = 0;
  for (let k = 0; k < rate.length; k++) {
    const a = rate[k] * p[off + k];
    r0 += a;
    r1 += a * fall[k];
    exact += a * mean[k];
  }
  return exact - h2 * logMean(r0, r1);
}
function savePlanes(length, nsave) {
  const z = new Float64Array(nsave + 1);
  const step = length / nsave;
  for (let i = 0; i <= nsave; i++) z[i] = i * step;
  z[nsave] = length;
  return z;
}
var QPM_STEPS_PER_PERIOD = 16;
function propagate(model, input, options) {
  const { n, grid } = model;
  if (input.n !== n) throw new RangeError(`propagate: field length ${input.n} differs from the model's ${n}`);
  const length = options.length;
  if (!(length > 0 && Number.isFinite(length))) throw new RangeError("propagate: length must be positive");
  const tol = options.tol ?? 1e-6;
  const nsave = options.nsave ?? 100;
  const fixed = options.fixedSteps;
  if (fixed !== void 0 && !(Number.isInteger(fixed) && fixed >= 1)) throw new RangeError("propagate: fixedSteps must be a positive integer");
  if (!(Number.isInteger(nsave) && nsave >= 1)) throw new RangeError("propagate: nsave must be a positive integer");
  if (!(tol > 0)) throw new RangeError("propagate: tol must be positive");
  const maxSteps = options.maxSteps ?? 1e6;
  const rows = input.rows;
  const kernel3 = options.kernel ?? tsKernel;
  const a0Re = input.re.slice(), a0Im = input.im.slice();
  const fft = createFft(n);
  for (let r = 0; r < rows; r++) fft.inverse(a0Re, a0Im, r * n);
  const aeff = model.aeff ?? null;
  if (aeff) for (let i = 0; i < rows * n; i++) {
    a0Re[i] *= aeff.scale[i % n];
    a0Im[i] *= aeff.scale[i % n];
  }
  const back = aeff ? { n, rows, re: new Float64Array(rows * n), im: new Float64Array(rows * n) } : null;
  const toA = (b) => {
    if (!aeff || !back) return b;
    for (let i = 0; i < rows * n; i++) {
      const s = aeff.scale[i % n];
      back.re[i] = b.re[i] / s;
      back.im[i] = b.im[i] / s;
    }
    return back;
  };
  const core = kernel3.stepper(model, rows);
  try {
    core.load(a0Re, a0Im);
    const grating = model.grating ?? null;
    if (grating && !core.setChi2Sign) throw new Error(`propagate: the ${kernel3.name} kernel cannot run a QPM grating`);
    const walls = grating ? gratingWalls(grating, length) : new Float64Array(0);
    let iwall = 0;
    const ndt = n * grid.dt;
    const wE = new Float64Array(n);
    for (let k = 0; k < n; k++) wE[k] = aeff ? ndt / (aeff.scale[k] * aeff.scale[k]) : ndt;
    const wP = new Float64Array(n);
    const shifted = !aeff && model.shiftedPhotons ? model.shiftedPhotons : null;
    for (let k = 0; k < n; k++) wP[k] = aeff ? aeff.weights[k] : shifted ? shifted[k] : 1 / grid.w[k];
    const photons = model.shock;
    const conservedW = photons ? wP : wE;
    let lossy = false, uneven = false;
    const alpha = new Float64Array(n);
    const lossC = new Float64Array(n), absE = new Float64Array(n);
    for (let k = 0; k < n; k++) {
      const a = -2 * model.linear.re[k];
      if (!Number.isFinite(a + model.linear.im[k])) throw new Error(`propagate: the dispersion or the loss is not a number at ${(grid.w[k] / (2 * Math.PI)).toPrecision(4)} THz`);
      if (a !== 0) lossy = true;
      if (Math.abs(a - (model.spectralAbsorber?.[k] ?? 0) + 2 * model.linear.re[0] + (model.spectralAbsorber?.[0] ?? 0)) > 1e-9 * a) uneven = true;
      alpha[k] = a;
      lossC[k] = a * conservedW[k];
      absE[k] = (model.spectralAbsorber ? model.spectralAbsorber[k] : 0) * wE[k];
    }
    const iE = core.addWeights(wE), iC = core.addWeights(conservedW);
    const iL = lossy ? core.addWeights(lossC) : -1, iA = lossy ? core.addWeights(absE) : -1;
    const nw = lossy ? 4 : 2;
    const sums = new Float64Array(rows * nw), prev = new Float64Array(rows * nw);
    core.weightedSums(sums);
    const energyIn = new Float64Array(rows), cIn = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      energyIn[r] = sums[r * nw + iE];
      cIn[r] = sums[r * nw + iC];
    }
    const removed = new Float64Array(rows), absorbedE = new Float64Array(rows);
    prev.set(sums);
    const p0 = new Float64Array(uneven ? rows * n : 0), fall = new Float64Array(uneven ? n : 0), mean = new Float64Array(uneven ? n : 0);
    const keepPower = () => {
      const { re, im } = core.view();
      for (let i = 0; i < p0.length; i++) p0[i] = re[i] * re[i] + im[i] * im[i];
    };
    let fallH = NaN;
    if (uneven) keepPower();
    const mask = model.temporalAbsorber ? new Float64Array(n) : null;
    let maskH = NaN;
    let hMax = Infinity;
    if (model.temporalAbsorber) {
      for (const k of model.temporalAbsorber) if (k > 0) hMax = Math.min(hMax, 1 / k);
    }
    if (grating) hMax = Math.min(hMax, grating.period / QPM_STEPS_PER_PERIOD);
    const zs = savePlanes(length, nsave);
    const planes = options.keepPlanes ? [] : void 0;
    const emit = (index, z2) => {
      if (!options.onPlane && !planes) return;
      const view2 = toA(core.view());
      options.onPlane?.(index, z2, view2);
      planes?.push({ n, rows, re: view2.re.slice(), im: view2.im.slice() });
    };
    emit(0, 0);
    let steps = 0, rejected = 0, maxError = 0;
    let z = 0, isave = 1;
    let hProp = fixed !== void 0 ? length / fixed : options.h0 ?? length / 2e3;
    while (isave <= nsave) {
      if (steps + rejected >= maxSteps) throw new Error(`propagate: gave up after ${maxSteps} steps at z = ${z} m`);
      if (hProp > hMax && fixed === void 0) hProp = hMax;
      const gap = (iwall < walls.length && walls[iwall] < zs[isave] ? walls[iwall] : zs[isave]) - z;
      const h2 = hProp >= gap * (1 - 1e-9) ? gap : hProp;
      if (!(h2 > 0) || h2 < 1e-15 * length) throw new Error(`propagate: step size underflow (h = ${h2}) at z = ${z} m`);
      const err = core.attempt(h2);
      if (fixed !== void 0 || err <= tol) {
        core.accept();
        z += h2;
        steps++;
        if (err > maxError || Number.isNaN(err)) maxError = err;
        if (lossy || mask) {
          core.weightedSums(sums);
          if (uneven) {
            if (h2 !== fallH) for (let k = 0; k < n; k++) {
              const e = Math.expm1(-alpha[k] * h2);
              fall[k] = 1 + e;
              mean[k] = alpha[k] === 0 ? h2 : -e / alpha[k];
            }
            fallH = h2;
            for (let r = 0; r < rows; r++) {
              removed[r] += unevenLoss(p0, r * n, lossC, fall, mean, h2);
              if (model.spectralAbsorber) absorbedE[r] += unevenLoss(p0, r * n, absE, fall, mean, h2);
            }
          }
          if (lossy) {
            for (let r = 0; r < rows; r++) {
              removed[r] += h2 * logMean(prev[r * nw + iL], sums[r * nw + iL]);
              absorbedE[r] += h2 * logMean(prev[r * nw + iA], sums[r * nw + iA]);
            }
          }
          if (mask && model.temporalAbsorber) {
            if (h2 !== maskH) {
              for (let j = 0; j < n; j++) mask[j] = Math.exp(-model.temporalAbsorber[j] * h2 / 2);
              maskH = h2;
            }
            core.applyTimeMask(mask);
            prev.set(sums);
            core.weightedSums(sums);
            for (let r = 0; r < rows; r++) {
              removed[r] += prev[r * nw + iC] - sums[r * nw + iC];
              absorbedE[r] += prev[r * nw + iE] - sums[r * nw + iE];
            }
          }
          prev.set(sums);
          if (uneven) keepPower();
        }
        if (iwall < walls.length && Math.abs(z - walls[iwall]) <= 1e-12 * length) {
          z = walls[iwall];
          iwall++;
          core.setChi2Sign(iwall % 2 === 1 ? -1 : 1);
        }
        options.onStep?.(z, steps);
        if (Math.abs(z - zs[isave]) <= 1e-12 * length) {
          z = zs[isave];
          emit(isave, z);
          isave++;
        }
      } else {
        rejected++;
      }
      if (fixed === void 0) {
        const fac = Number.isFinite(err) ? 0.9 * (tol / Math.max(err, 1e-300)) ** 0.25 : 0;
        const hNew = h2 * Math.min(2, Math.max(0.5, fac));
        hProp = err > tol || h2 === hProp ? hNew : Math.max(hProp, hNew);
      }
      if (!Number.isFinite(err) && fixed !== void 0) throw new Error(`propagate: the field is not finite at z = ${z} m`);
    }
    core.weightedSums(sums);
    for (let r = 0; r < rows; r++) if (!Number.isFinite(sums[r * nw + iE])) throw new Error("propagate: the field is not a number at the end of the run");
    const view = toA(core.view());
    const output = { n, rows, re: view.re.slice(), im: view.im.slice() };
    const cOut = new Float64Array(rows), energyOut = new Float64Array(rows), drift = new Float64Array(rows);
    const absorbedFraction = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      cOut[r] = sums[r * nw + iC];
      energyOut[r] = sums[r * nw + iE];
      drift[r] = cIn[r] > 0 ? Math.abs(cOut[r] + removed[r] - cIn[r]) / cIn[r] : 0;
      absorbedFraction[r] = energyIn[r] > 0 ? absorbedE[r] / energyIn[r] : 0;
    }
    return {
      z: zs,
      output,
      ...planes ? { planes } : {},
      steps,
      rejected,
      rhsEvals: core.rhsEvals,
      maxError,
      conservation: {
        quantity: photons ? shifted ? "shifted-photons" : "photons" : "energy",
        ...model.conserved === "chi2-energy" ? { chi2: true } : {},
        input: cIn,
        output: cOut,
        removed,
        drift,
        energyIn,
        energyOut,
        absorbedFraction
      },
      kernel: kernel3.name
    };
  } finally {
    core.dispose();
  }
}

// ../../packages/engine/src/raman.ts
var BW_TAU1 = 0.0122;
var BW_TAU2 = 0.032;
var LA_TAUB = 0.096;
var LA_FB = 0.21;
var HC_POS = [56.25, 100, 231.25, 362.5, 463, 497, 611.5, 691.67, 793.67, 835.5, 930, 1080, 1215];
var HC_AMP = [1, 11.4, 36.67, 67.67, 74, 4.5, 6.8, 4.6, 4.2, 4.5, 2.7, 3.1, 3];
var HC_GAU = [52.1, 110.42, 175, 162.5, 135.33, 24.5, 41.5, 155, 59.5, 64.3, 150, 91, 160];
var HC_LOR = [17.37, 38.81, 58.33, 54.17, 45.11, 8.17, 13.83, 51.67, 19.83, 21.43, 50, 30.33, 53.33];
function ramanFraction(model) {
  if (typeof model !== "string") return model.fR;
  return model === "blowwood" ? 0.18 : model === "linagrawal" ? 0.245 : 0.2;
}
function oscillator(t, tau1, tau2) {
  return (tau1 * tau1 + tau2 * tau2) / (tau1 * tau2 * tau2) * Math.exp(-t / tau2) * Math.sin(t / tau1);
}
function dawson(x) {
  const h2 = 0.25, n0 = 2 * Math.round(x / (2 * h2));
  let s = 0;
  for (let n = n0 - 25; n <= n0 + 25; n += 2) s += Math.exp(-((x - n * h2) ** 2)) / n;
  return s / Math.sqrt(Math.PI);
}
function bandTerms(model) {
  const b = model.bands.map((x) => ({ w: 2 * Math.PI * x.shiftTHz, s: 2 * Math.PI * x.widthTHz, a: x.gain }));
  const area = b.reduce((sum, x) => sum + x.a * Math.SQRT2 * dawson(x.w / (Math.SQRT2 * x.s)), 0);
  return b.map((x) => ({ w: x.w, s: x.s, c: x.a * x.s / area }));
}
function bandsTransform(model, omega) {
  let re = 0, im = 0;
  for (const { w, s, c: c2 } of bandTerms(model)) {
    const p = (omega + w) / (Math.SQRT2 * s), m = (omega - w) / (Math.SQRT2 * s);
    re += c2 / (Math.SQRT2 * s) * (dawson(p) - dawson(m));
    im += c2 * Math.sqrt(Math.PI / 2) / (2 * s) * (Math.exp(-m * m) - Math.exp(-p * p));
  }
  return [re, im];
}
function hollenbeckRaw(t) {
  const c2 = C_NM_PS * 1e-7;
  let h2 = 0;
  for (let i = 0; i < HC_POS.length; i++) {
    const w = 2 * Math.PI * c2 * HC_POS[i], G = Math.PI * c2 * HC_GAU[i], g = Math.PI * c2 * HC_LOR[i];
    h2 += HC_AMP[i] * Math.exp(-g * t) * Math.exp(-((G * t) ** 2) / 4) * Math.sin(w * t);
  }
  return h2;
}
function ramanResponse(model, t) {
  const h2 = new Float64Array(t.length);
  if (typeof model !== "string" && model.kind === "bands") {
    for (const { w, s, c: c2 } of bandTerms(model)) for (let j = 0; j < t.length; j++) h2[j] += c2 * Math.exp(-((s * t[j]) ** 2) / 2) * Math.sin(w * t[j]);
  } else if (typeof model !== "string") {
    for (let j = 0; j < t.length; j++) h2[j] = oscillator(t[j], model.tau1, model.tau2);
  } else if (model === "blowwood") {
    for (let j = 0; j < t.length; j++) h2[j] = oscillator(t[j], BW_TAU1, BW_TAU2);
  } else if (model === "linagrawal") {
    for (let j = 0; j < t.length; j++) {
      const ha = oscillator(t[j], BW_TAU1, BW_TAU2);
      const hb = (2 * LA_TAUB - t[j]) / (LA_TAUB * LA_TAUB) * Math.exp(-t[j] / LA_TAUB);
      h2[j] = (1 - LA_FB) * ha + LA_FB * hb;
    }
  } else {
    let s = 0;
    for (let j = 0; j < t.length; j++) s += h2[j] = hollenbeckRaw(t[j]);
    const dt = t[1] - t[0];
    for (let j = 0; j < t.length; j++) h2[j] /= s * dt;
  }
  return h2;
}
function ramanSamplingFor(model, preset) {
  return preset === "accurate" || model !== null && typeof model !== "string" && model.kind === "bands" ? "analytic" : "sampled";
}
function ramanSpectrumOn(model, n, dt, sampling = "sampled") {
  if (sampling === "analytic") {
    const re2 = new Float64Array(n), im2 = new Float64Array(n);
    const half = n >> 1;
    for (let k = 0; k < n; k++) {
      const v = 2 * Math.PI * (k < half ? k : k - n) / (n * dt);
      [re2[k], im2[k]] = ramanTransform(model, v);
    }
    return { fR: ramanFraction(model), re: re2, im: im2 };
  }
  const t = new Float64Array(n);
  for (let j = 0; j < n; j++) t[j] = j * dt;
  const re = ramanResponse(model, t);
  const im = new Float64Array(n);
  createFft(n).inverse(re, im);
  const s = dt * n;
  for (let k = 0; k < n; k++) {
    re[k] *= s;
    im[k] *= s;
  }
  return { fR: ramanFraction(model), re, im };
}
function oscillatorTransform(omega, tau1, tau2) {
  const a = 1 / tau2, b = 1 / tau1, amp = (tau1 * tau1 + tau2 * tau2) / (tau1 * tau2 * tau2);
  const dr = a * a - omega * omega + b * b, di = -2 * a * omega;
  const den = dr * dr + di * di;
  return [amp * b * dr / den, -amp * b * di / den];
}
function ramanTransform(model, omega) {
  if (typeof model !== "string" && model.kind === "bands") return bandsTransform(model, omega);
  if (typeof model !== "string") return oscillatorTransform(omega, model.tau1, model.tau2);
  if (model === "blowwood") return oscillatorTransform(omega, BW_TAU1, BW_TAU2);
  if (model === "linagrawal") {
    const [ar, ai] = oscillatorTransform(omega, BW_TAU1, BW_TAU2);
    const cr = 1 / LA_TAUB, ci = -omega;
    const cc = cr * cr + ci * ci;
    const invr = cr / cc, invi = -ci / cc;
    const inv2r = invr * invr - invi * invi, inv2i = 2 * invr * invi;
    const br = 2 / LA_TAUB * invr - inv2r / (LA_TAUB * LA_TAUB);
    const bi = 2 / LA_TAUB * invi - inv2i / (LA_TAUB * LA_TAUB);
    return [(1 - LA_FB) * ar + LA_FB * br, (1 - LA_FB) * ai + LA_FB * bi];
  }
  const { t, h: h2, dt } = hollenbeckFine();
  let re = 0, im = 0;
  for (let j = 0; j < t.length; j++) {
    re += h2[j] * Math.cos(omega * t[j]);
    im += h2[j] * Math.sin(omega * t[j]);
  }
  return [re * dt, im * dt];
}
var hcFine;
function hollenbeckFine() {
  if (!hcFine) {
    const dt = 1e-4, n = 3e4;
    const t = new Float64Array(n);
    for (let j = 0; j < n; j++) t[j] = j * dt;
    hcFine = { t, h: ramanResponse("hollenbeck", t), dt };
  }
  return hcFine;
}
function ramanImTable(model, n, step) {
  const out = new Float64Array(n);
  if (model !== "hollenbeck") {
    for (let j = 0; j < n; j++) out[j] = ramanTransform(model, j * step)[1];
    return out;
  }
  const { h: h2, dt } = hollenbeckFine();
  for (let j = 0; j < n; j++) {
    const cr = Math.cos(j * step * dt), ci = Math.sin(j * step * dt);
    let c2 = 1, s = 0, im = 0;
    for (let k = 0; k < h2.length; k++) {
      im += h2[k] * s;
      const next = c2 * cr - s * ci;
      s = s * cr + c2 * ci;
      c2 = next;
    }
    out[j] = im * dt;
  }
  return out;
}
function ramanTR(model) {
  const fR = ramanFraction(model);
  if (typeof model !== "string" && model.kind === "bands")
    return fR * bandTerms(model).reduce((sum, { w, s: s2, c: c2 }) => sum + c2 * Math.sqrt(Math.PI / 2) * (w / s2 ** 3) * Math.exp(-(w * w) / (2 * s2 * s2)), 0);
  if (typeof model !== "string") return fR * 2 * model.tau1 ** 2 * model.tau2 / (model.tau1 ** 2 + model.tau2 ** 2);
  const bw = 2 * BW_TAU1 ** 2 * BW_TAU2 / (BW_TAU1 ** 2 + BW_TAU2 ** 2);
  if (model === "blowwood") return fR * bw;
  if (model === "linagrawal") return fR * (1 - LA_FB) * bw;
  const { t, h: h2, dt } = hollenbeckFine();
  let s = 0;
  for (let j = 0; j < t.length; j++) s += t[j] * h2[j];
  return fR * s * dt;
}
function ramanShiftRates(model, t0, beta2) {
  const fR = ramanFraction(model);
  const gordon2 = -8 * ramanTR(model) * Math.abs(beta2) / (15 * t0 ** 4) / (2 * Math.PI);
  const m = 4e3, top = 60 / t0, h2 = top / m;
  let s = 0;
  for (let i = 1; i <= m; i++) {
    const w = i * h2;
    const x = Math.PI * w * t0;
    const f = w * ramanTransform(model, w)[1] * (x * x) / Math.sinh(x / 2) ** 2;
    s += (i === m ? 1 : i % 2 === 1 ? 4 : 2) * f;
  }
  const integral = -Math.abs(beta2) * fR / (2 * Math.PI * t0) * (s * h2 / 3) / (2 * Math.PI);
  return { gordon: gordon2, integral };
}

// ../../packages/engine/src/model.ts
function absorberProfile(x) {
  if (x < 0.85) return 0;
  const s = Math.sin(Math.PI * (Math.min(x, 1) - 0.85) / 0.3);
  return s * s;
}
function absorberRate(length, dB = 60) {
  return dB * Math.LN10 / 10 / (length / 10);
}
function spectralAbsorber(grid, alphaMax) {
  const a = new Float64Array(grid.n);
  const vNyq = Math.PI / grid.dt;
  for (let k = 0; k < grid.n; k++) a[k] = alphaMax * absorberProfile(Math.abs(grid.v[k]) / vNyq);
  return a;
}
function temporalAbsorber(grid, kappaMax) {
  const a = new Float64Array(grid.n);
  for (let j = 0; j < grid.n; j++) a[j] = kappaMax * absorberProfile(Math.abs(grid.t[j]) / (grid.window / 2));
  return a;
}
function createModel(grid, fibre, numerics = {}) {
  return buildModel(grid, taylorDispersion(grid, fibre.betas), fibre, numerics);
}
function createModelFromCurve(grid, curve, fibre, numerics = {}) {
  return buildModel(grid, dispersionOnGrid(grid, curve), fibre, numerics);
}
function buildModel(grid, dispersion, fibre, numerics = {}) {
  const shock = fibre.shock ?? false;
  const tau = shock ? fibre.shockTime ?? null : null;
  if (tau !== null && fibre.aeff) throw new RangeError("createModel: a fixed shock time cannot be combined with frequency-dependent Aeff or a table of \u03B3 (SPEC \xA71.6 sets \u03B3\u0304(\u03C9) itself)");
  const dealias = numerics.dealias ?? false;
  const linear = linearOperator(dispersion, fibre.alpha ?? 0);
  const raman = fibre.raman ? ramanSpectrumOn(fibre.raman, dealias ? 2 * grid.n : grid.n, dealias ? grid.dt / 2 : grid.dt, numerics.ramanSampling ?? "sampled") : null;
  let spectral = null, temporal = null;
  const ab = numerics.absorber;
  if (ab) {
    if (!(ab.length > 0)) throw new RangeError("createModel: absorber.length must be positive");
    const rate = absorberRate(ab.length, ab.dB ?? 60);
    if (ab.spectral ?? true) {
      spectral = spectralAbsorber(grid, rate);
      for (let k = 0; k < grid.n; k++) linear.re[k] -= spectral[k] / 2;
    }
    if (ab.temporal ?? true) temporal = temporalAbsorber(grid, rate);
  }
  return {
    n: grid.n,
    grid,
    linear,
    nonlinear: { gamma: fibre.aeff ? fibre.aeff.gammaBar : kerrGamma(grid, fibre.gamma, shock, tau), raman, dealias },
    // γ̄ ∝ ω carries self-steepening, and the conserved quantity is the §1.6 invariant (a photon number).
    shock: shock || !!fibre.aeff,
    // a fixed τ_shock: the conserved quantity is the shifted photon number (SPEC §1.4)
    shiftedPhotons: tau !== null ? shiftedPhotonWeights(grid, tau) : null,
    aeff: fibre.aeff ? { scale: fibre.aeff.scale, weights: fibre.aeff.weights } : null,
    spectralAbsorber: spectral,
    temporalAbsorber: temporal
  };
}

// ../../packages/engine/src/pulses.ts
var SECH_FWHM_FACTOR = 2 * Math.log(1 + Math.SQRT2);
var GAUSS_FWHM_FACTOR = 2 * Math.sqrt(Math.LN2);
function fieldFromProfile(grid, profile, options = {}) {
  const out = createBatch(grid.n, 1);
  const shift = (options.omegaCentre ?? grid.omega0) - grid.omegaRef;
  const delay = options.delayPs ?? 0;
  for (let i = 0; i < grid.n; i++) {
    const t = grid.t[i];
    const a = profile(t - delay);
    if (shift === 0) {
      out.re[i] = a;
    } else {
      out.re[i] = a * Math.cos(shift * t);
      out.im[i] = -a * Math.sin(shift * t);
    }
  }
  return out;
}
function sechPulseT0(grid, peakPowerW, t0Ps, options = {}) {
  const amp = Math.sqrt(peakPowerW);
  return fieldFromProfile(grid, (t) => amp / Math.cosh(t / t0Ps), options);
}
function sechPulse(grid, peakPowerW, fwhmPs, options = {}) {
  return sechPulseT0(grid, peakPowerW, fwhmPs / SECH_FWHM_FACTOR, options);
}

// ../../packages/engine/src/diagnostics.ts
function energy(grid, spectrum, row2 = 0) {
  let s = 0;
  for (let k = 0, i = row2 * spectrum.n; k < spectrum.n; k++, i++) s += spectrum.re[i] ** 2 + spectrum.im[i] ** 2;
  return grid.n * grid.dt * s;
}
function powerSpectrum(spectrum, row2 = 0) {
  const out = new Float64Array(spectrum.n);
  for (let k = 0, i = row2 * spectrum.n; k < spectrum.n; k++, i++) out[k] = spectrum.re[i] ** 2 + spectrum.im[i] ** 2;
  return out;
}
function spectrumDb(grid, spectrum, row2 = 0) {
  const idx = [];
  for (let k = 0; k < grid.n; k++) if (grid.w[k] > 0) idx.push(k);
  idx.sort((a, b) => grid.w[b] - grid.w[a]);
  const lambdaNm = new Float64Array(idx.length), s = new Float64Array(idx.length);
  let peak = 0;
  for (let i = 0; i < idx.length; i++) {
    const k = idx[i], j = row2 * spectrum.n + k;
    const lam = 2 * Math.PI * C_NM_PS / grid.w[k];
    lambdaNm[i] = lam;
    s[i] = (spectrum.re[j] ** 2 + spectrum.im[j] ** 2) / (lam * lam);
    if (s[i] > peak) peak = s[i];
  }
  const db2 = new Float64Array(idx.length);
  for (let i = 0; i < idx.length; i++) db2[i] = 10 * Math.log10(s[i] / peak + 1e-300);
  return { lambdaNm, db: db2 };
}
function spectralEdges(grid, spectrum, levelDb, row2 = 0) {
  const { lambdaNm, db: db2 } = spectrumDb(grid, spectrum, row2);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < db2.length; i++) {
    if (db2[i] >= levelDb) {
      if (lambdaNm[i] < lo) lo = lambdaNm[i];
      if (lambdaNm[i] > hi) hi = lambdaNm[i];
    }
  }
  return [lo, hi];
}
function smoothedSpectrum(grid, spectrum, lambdaNm, resolutionTHz = 2, row2 = 0) {
  const n = grid.n, half = n >> 1;
  const s = new Float64Array(n), v = new Float64Array(n);
  const w2 = grid.window * grid.window;
  for (let i = 0; i < n; i++) {
    const k = (i + half) % n, j = row2 * spectrum.n + k;
    v[i] = grid.v[k];
    s[i] = (spectrum.re[j] ** 2 + spectrum.im[j] ** 2) * w2;
  }
  const dv = v[1] - v[0];
  const sig2 = resolutionTHz / 2.355 * 2 * Math.PI / dv;
  const r = Math.floor(4 * sig2);
  const ker = new Float64Array(2 * r + 1);
  let ks = 0;
  for (let q2 = -r; q2 <= r; q2++) ks += ker[q2 + r] = Math.exp(-0.5 * (q2 / sig2) ** 2);
  const sm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let acc = 0;
    const q0 = Math.max(-r, i - (n - 1)), q1 = Math.min(r, i);
    for (let q2 = q0; q2 <= q1; q2++) acc += s[i - q2] * ker[q2 + r];
    sm[i] = acc / ks;
  }
  const out = new Float64Array(lambdaNm.length);
  for (let i = 0; i < lambdaNm.length; i++) {
    const x = 2 * Math.PI * C_NM_PS / lambdaNm[i] - grid.omegaRef;
    let y;
    if (x <= v[0]) y = sm[0];
    else if (x >= v[n - 1]) y = sm[n - 1];
    else {
      const f = (x - v[0]) / dv;
      const a = Math.min(n - 2, Math.floor(f));
      const t = f - a;
      y = sm[a] * (1 - t) + sm[a + 1] * t;
    }
    out[i] = y / (lambdaNm[i] * lambdaNm[i]);
  }
  return out;
}
function comparisonAxisNm() {
  const out = new Float64Array(861);
  for (let i = 0; i < out.length; i++) out[i] = 480 + i;
  return out;
}
function compareSmoothed(a, b, floorDb = -40) {
  let pb = 0;
  for (const x of b) if (x > pb) pb = x;
  let max2 = 0, ss = 0, cnt = 0;
  for (let i = 0; i < b.length; i++) {
    const db2 = 10 * Math.log10(b[i] / pb);
    if (!(db2 > floorDb)) continue;
    const d = 10 * Math.log10(a[i] / pb) - db2;
    max2 = Math.max(max2, Math.abs(d));
    ss += d * d;
    cnt++;
  }
  return { maxAbsDb: max2, rmsDb: Math.sqrt(ss / Math.max(cnt, 1)), points: cnt };
}
function anomalousWithin(curve, [lo, hi]) {
  for (let i = 0; i <= 200; i++) if (curve.beta2(2 * Math.PI * C_NM_PS / (lo + (hi - lo) * i / 200)) < 0) return true;
  return false;
}
function findPulses(grid, spectrum, pumpOmega, o = {}, row2 = 0) {
  const n = grid.n, off = row2 * n;
  const fft = createFft(n);
  const ar = spectrum.re.slice(off, off + n), ai = spectrum.im.slice(off, off + n);
  fft.forward(ar, ai);
  const p = new Float64Array(n);
  let top = 0;
  for (let j = 0; j < n; j++) {
    p[j] = ar[j] * ar[j] + ai[j] * ai[j];
    if (p[j] > top) top = p[j];
  }
  const sep = o.separationPs ?? 0.3, minP = (o.minFraction ?? 0.1) * top, out = [];
  const taken = [];
  const order = Array.from({ length: n }, (_, j) => j).sort((a, b) => p[b] - p[a]);
  const gr = new Float64Array(n), gi = new Float64Array(n);
  for (const j of order) {
    if (out.length >= (o.max ?? 5) || p[j] < minP) break;
    if (taken.some((k) => Math.abs(grid.t[k] - grid.t[j]) < sep)) continue;
    taken.push(j);
    let lo = j, hi = j;
    while (lo > 0 && p[lo - 1] >= p[j] / 2) lo--;
    while (hi < n - 1 && p[hi + 1] >= p[j] / 2) hi++;
    for (let i = 0; i < n; i++) {
      const g = Math.exp(-(((grid.t[i] - grid.t[j]) / 0.15) ** 8));
      gr[i] = ar[i] * g;
      gi[i] = ai[i] * g;
    }
    fft.inverse(gr, gi);
    let sw = 0, s = 0, all = 0;
    for (let k = 0; k < n; k++) {
      const w = grid.w[k];
      if (!(w > 0)) continue;
      const v = gr[k] * gr[k] + gi[k] * gi[k];
      all += v;
      if (!(w < pumpOmega)) continue;
      sw += v * w;
      s += v;
    }
    out.push({ delayPs: grid.t[j], peakW: p[j], fwhmFs: (hi - lo + 1) * grid.dt * 1e3, centreNm: s > 0 ? 2 * Math.PI * C_NM_PS / (sw / s) : NaN, redShare: all > 0 ? s / all : 0 });
  }
  return out;
}

// ../../packages/engine/src/modulated-cw.ts
var MODULATION_LIMITS = { offset_Hz: [1e9, 1e14], amplitude: [1e-6, 1] };
var beatPeriodPs = (m) => 1e12 / Math.abs(m.offset_Hz);
function breatherScales(m, p0, beta2, gamma) {
  const w = 2 * Math.PI * Math.abs(m.offset_Hz) / 1e12, w2c = beta2 < 0 ? 4 * gamma * p0 / -beta2 : 0;
  const x = w2c > 0 ? 1 - w * w / w2c : 0, gains = x > 0;
  return {
    offsetTHz: m.offset_Hz / 1e12,
    amplitude: m.amplitude,
    periodPs: beatPeriodPs(m),
    averagePowerW: p0 * (1 + m.amplitude ** 2),
    cutoffTHz: w2c > 0 ? Math.sqrt(w2c) / (2 * Math.PI) : null,
    gainPerM: gains ? -beta2 * w * Math.sqrt(w2c - w * w) : 0,
    breatherPeakW: gains ? p0 * (1 + 2 * Math.sqrt(x)) ** 2 : null
  };
}
function wholePeriods(m, windowPs) {
  const x = windowPs / beatPeriodPs(m), k = Math.round(x);
  return k >= 1 && Math.abs(x - k) <= 1e-6 * k ? k : null;
}
function modulatedField(out, grid, m, p0, shift) {
  const k = wholePeriods(m, grid.window);
  if (k === null) throw new RangeError(`modulated wave: a ${grid.window} ps window does not hold whole periods of ${beatPeriodPs(m)} ps`);
  const w = Math.sign(m.offset_Hz) * 2 * Math.PI * k / grid.window, amp = Math.sqrt(p0);
  for (let j = 0; j < grid.n; j++) {
    const t = grid.t[j], a = -shift * t, b = -(shift + w) * t;
    out.re[j] = amp * (Math.cos(a) + m.amplitude * Math.cos(b));
    out.im[j] = amp * (Math.sin(a) + m.amplitude * Math.sin(b));
  }
}

// ../../packages/engine/src/noise.ts
var HBAR = 1054571817e-43;
function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + 1831565813 >>> 0;
    let z = state;
    z = Math.imul(z ^ z >>> 15, z | 1);
    z ^= z + Math.imul(z ^ z >>> 7, z | 61);
    return ((z ^ z >>> 14) >>> 0) / 4294967296;
  };
}
function gaussian(rng) {
  const u = 1 - rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
var POWER_STREAM = 2654435769;
function powerFactor(seed, sigma) {
  return sigma > 0 ? Math.max(0, 1 + sigma * gaussian(mulberry32((seed ^ POWER_STREAM) >>> 0))) : 1;
}
function shotNoiseRow(grid, model, rng, out, row2) {
  const off = row2 * grid.n;
  for (let k = 0; k < grid.n; k++) {
    const w = grid.w[k];
    const e = w > 0 ? HBAR * w * 1e24 / grid.window : 0;
    if (model === "one-photon") {
      const amp = Math.sqrt(e);
      const ph = 2 * Math.PI * rng();
      out.re[off + k] = amp * Math.cos(ph);
      out.im[off + k] = amp * Math.sin(ph);
    } else {
      const s = Math.sqrt(e / 4);
      out.re[off + k] = s * gaussian(rng);
      out.im[off + k] = s * gaussian(rng);
    }
  }
}
function noisyInputs(grid, pulse, options) {
  if (pulse.n !== grid.n || pulse.rows !== 1) throw new RangeError("noisyInputs: the pulse must be one row on the grid");
  const m = options.realisations ?? 1;
  if (!(Number.isInteger(m) && m >= 1)) throw new RangeError("noisyInputs: realisations must be a positive integer");
  const model = options.model === void 0 ? "one-photon" : options.model;
  const sigma = options.peakPowerJitter ?? 0;
  if (!(sigma >= 0)) throw new RangeError("noisyInputs: peakPowerJitter must be \u2265 0");
  const n = grid.n;
  const out = createBatch(n, m);
  const noise = createBatch(n, 1);
  const fft = createFft(n);
  for (let i = 0; i < m; i++) {
    const rng = mulberry32(options.seed + i);
    const scale = Math.sqrt(powerFactor(options.seed + i, sigma));
    const off = i * n;
    for (let j = 0; j < n; j++) {
      out.re[off + j] = scale * pulse.re[j];
      out.im[off + j] = scale * pulse.im[j];
    }
    if (model) {
      shotNoiseRow(grid, model, rng, noise, 0);
      fft.forward(noise.re, noise.im);
      for (let j = 0; j < n; j++) {
        out.re[off + j] += noise.re[j];
        out.im[off + j] += noise.im[j];
      }
    }
  }
  return out;
}

// ../../packages/engine/src/trust.ts
var RANK = { green: 0, amber: 1, red: 2 };
function grade(value, green, amber) {
  if (!(value === value)) return "red";
  return value < green ? "green" : value < amber ? "amber" : "red";
}
function timeEdgeFraction(time, fraction = 0.1) {
  const n = time.n, out = new Float64Array(time.rows);
  const lo = Math.floor(fraction / 2 * n), hi = n - lo;
  for (let r = 0; r < time.rows; r++) {
    let edge = 0, all = 0;
    for (let j = 0, i = r * n; j < n; j++, i++) {
      const p = time.re[i] ** 2 + time.im[i] ** 2;
      all += p;
      if (j < lo || j >= hi) edge += p;
    }
    out[r] = all > 0 ? edge / all : 0;
  }
  return out;
}
function frequencyEdgeDb(spectrum, fraction = 0.05) {
  const n = spectrum.n, half = n >> 1, out = new Float64Array(spectrum.rows);
  const band = Math.max(1, Math.floor(fraction / 2 * n));
  for (let r = 0; r < spectrum.rows; r++) {
    let peak = 0, edge = 0;
    for (let k = 0, i = r * n; k < n; k++, i++) {
      const p = spectrum.re[i] ** 2 + spectrum.im[i] ** 2;
      if (p > peak) peak = p;
      const fromEdge = k < half ? half - 1 - k : k - half;
      if (fromEdge < band && p > edge) edge = p;
    }
    out[r] = peak > 0 ? 10 * Math.log10(edge / peak + 1e-300) : -Infinity;
  }
  return out;
}
function levelOutsideRangeDb(grid, spectrum, range) {
  const n = spectrum.n, out = new Float64Array(spectrum.rows);
  for (let r = 0; r < spectrum.rows; r++) {
    let peak = 0, outside = 0;
    for (let k = 0, i = r * n; k < n; k++, i++) {
      if (!(grid.w[k] > 0)) continue;
      const lam = 2 * Math.PI * C_NM_PS / grid.w[k];
      const s = (spectrum.re[i] ** 2 + spectrum.im[i] ** 2) / (lam * lam);
      if (s > peak) peak = s;
      if ((lam < range[0] || lam > range[1]) && s > outside) outside = s;
    }
    out[r] = peak > 0 ? 10 * Math.log10(outside / peak + 1e-300) : -Infinity;
  }
  return out;
}
var max = (a) => a.reduce((m, x) => x > m || x !== x ? x : m, -Infinity);
function trustReport(grid, result, options = {}) {
  const out = result.output;
  const time = { n: out.n, rows: out.rows, re: out.re.slice(), im: out.im.slice() };
  const fft = createFft(out.n);
  for (let r = 0; r < out.rows; r++) fft.forward(time.re, time.im, r * out.n);
  const c2 = result.conservation;
  const drift = max(c2.drift);
  const tEdge = max(timeEdgeFraction(time));
  const fEdge = max(frequencyEdgeDb(out));
  const absorbed = max(c2.absorbedFraction);
  const attempts = result.steps + result.rejected;
  const rej = attempts > 0 ? result.rejected / attempts : 0;
  const quantity = c2.quantity === "photons" ? "photon number" : c2.quantity === "shifted-photons" ? "shifted photon number \u03A3|\xC3|\xB2/(1/\u03C4_shock + \u03A9), the invariant for a fixed \u03C4_shock (SPEC \xA71.4)" : "energy";
  const checks = [
    {
      id: "photon-drift",
      label: c2.chi2 ? "Energy drift (loss accounted)" : c2.quantity === "shifted-photons" ? "Shifted photon-number drift (loss accounted)" : "Photon-number drift (loss accounted)",
      value: drift,
      flag: grade(drift, 1e-4, 0.01),
      detail: `relative drift of the ${quantity}${c2.chi2 ? " (conserved by the \u03C7\u207D\xB2\u207E/\u03C7\u207D\xB3\u207E envelope equation, SPEC \xA71.11)" : c2.quantity === "energy" ? " (conserved without self-steepening)" : ""}`
    },
    options.periods ? {
      id: "time-edge",
      label: "Energy in outer 10 % of the time window",
      value: tEdge,
      flag: "green",
      applies: false,
      detail: `does not apply: the input repeats in time and the window holds ${options.periods} whole period${options.periods > 1 ? "s" : ""} of it, so it has no edges`
    } : {
      id: "time-edge",
      label: "Energy in outer 10 % of the time window",
      value: tEdge,
      flag: grade(tEdge, 1e-5, 1e-3),
      detail: "fraction of the output energy within 5 % of either end of the window"
    },
    {
      id: "frequency-edge",
      label: "Power in outer 5 % of frequency bins vs peak",
      value: fEdge,
      flag: grade(fEdge, -60, -40),
      detail: "largest bin within 2.5 % of either end of the frequency axis, dB below the largest bin"
    },
    {
      id: "absorbed",
      label: "Energy removed by the absorbing window",
      value: absorbed,
      flag: grade(absorbed, 1e-4, 0.01),
      detail: "fraction of the input energy absorbed at the grid edges"
    }
  ];
  if (options.validRangeNm) {
    const lvl = max(levelOutsideRangeDb(grid, out, options.validRangeNm));
    const flag = lvl > -20 ? "red" : lvl > -40 ? "amber" : "green";
    checks.push({
      id: "dispersion-range",
      label: "Dispersion model used outside its validity range",
      value: lvl,
      flag,
      detail: `highest level outside ${options.validRangeNm[0]} to ${options.validRangeNm[1]} nm, dB of the peak (reaches it above \u221240 dB)`
    });
  } else {
    checks.push({
      id: "dispersion-range",
      label: "Dispersion model used outside its validity range",
      value: -Infinity,
      flag: "green",
      detail: "no validity range given for the dispersion model"
    });
  }
  if (options.strengthRangeNm) {
    const [lo, hi] = options.strengthRangeNm, lvl = max(levelOutsideRangeDb(grid, out, [lo, hi]));
    checks.push({
      id: "strength-range",
      label: "Nonlinear strength used outside its table",
      value: lvl,
      flag: lvl > -20 ? "red" : lvl > -40 ? "amber" : "green",
      detail: `highest level outside ${lo} to ${hi} nm, dB of the peak (reaches it above \u221240 dB); \u03B3 goes as the frequency there`
    });
  }
  checks.push({
    id: "rejected-steps",
    label: "Rejected steps",
    value: rej,
    flag: grade(rej, 0.05, 0.3),
    detail: `${result.rejected} of ${attempts} attempted steps`
  });
  const worst = checks.reduce((w, ch) => RANK[ch.flag] > RANK[w] ? ch.flag : w, "green");
  return { checks, worst };
}

// ../../packages/engine/src/aeff.ts
var AEFF_CONTINUED_TO = 1.3;
function areaFitEndNm(mode, pumpNm) {
  const has = (nm3) => mode.aeff(nm3 * 1e-9) > 0;
  let lo = pumpNm, hi = mode.validNm[1];
  if (!Number.isFinite(hi) || !has(lo) || has(hi)) return null;
  while (hi - lo > 1e-6) {
    const m = (lo + hi) / 2;
    if (has(m)) lo = m;
    else hi = m;
  }
  return lo;
}
function continuedArea(mode, pumpNm) {
  const end = areaFitEndNm(mode, pumpNm), step = 5;
  if (end === null) return mode;
  const aEnd = mode.aeff(end * 1e-9);
  const slope = Math.log(aEnd / mode.aeff((end - step) * 1e-9)) / step;
  if (!Number.isFinite(slope)) return mode;
  const edge = mode.validNm[1] * 1e-9;
  return {
    n2: mode.n2,
    validNm: [mode.validNm[0], AEFF_CONTINUED_TO * end],
    neff: (l) => mode.neff(Math.min(l, edge)),
    aeff: (l) => l * 1e9 <= end ? mode.aeff(l) : aEnd * Math.exp(slope * (l * 1e9 - end))
  };
}
function aeffTerms(grid, mode, pumpNm) {
  const from = Math.min(mode.validNm[0], pumpNm), to = Math.max(mode.validNm[1], pumpNm);
  const at = (nm3) => {
    const l = Math.min(Math.max(nm3, from), Number.isFinite(to) ? to : nm3) * 1e-9;
    return { n: mode.neff(l), a: mode.aeff(l) };
  };
  const p = at(pumpNm);
  if (!(p.n > 0 && p.a > 0)) throw new RangeError("aeffTerms: the mode is not defined at the pump");
  const cMs = C_NM_PS * 1e-9 * 1e12;
  const n = grid.n, gammaBar = new Float64Array(n), scale = new Float64Array(n), weights = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const w = grid.w[k];
    if (!(w > 0)) {
      gammaBar[k] = 0;
      scale[k] = 1;
      weights[k] = 0;
      continue;
    }
    let m = at(2 * Math.PI * C_NM_PS / w);
    if (!(m.n > 0 && m.a > 0)) m = p;
    gammaBar[k] = mode.n2 * p.n * w * 1e12 / (cMs * m.n * Math.sqrt(m.a * p.a));
    scale[k] = Math.pow(p.a / m.a, 0.25);
    weights[k] = m.n * Math.sqrt(m.a) / w;
  }
  return { gammaBar, scale, weights, n0: p.n, aeff0Um2: p.a * 1e12 };
}
function strengthAt(t, nm3) {
  const l = t.wavelength_nm, g = t.gamma_per_W_m, last = l.length - 1;
  if (nm3 <= l[0]) return g[0] * l[0] / nm3;
  if (nm3 >= l[last]) return g[last] * l[last] / nm3;
  let i = 0;
  while (l[i + 1] < nm3) i++;
  const a = Math.log(g[i] * l[i]), b = Math.log(g[i + 1] * l[i + 1]);
  return Math.exp(a + (b - a) * (nm3 - l[i]) / (l[i + 1] - l[i])) / nm3;
}
function strengthTerms(grid, t, pumpNm) {
  const n = grid.n, gammaBar = new Float64Array(n), scale = new Float64Array(n), weights = new Float64Array(n);
  const ref = strengthAt(t, pumpNm) * pumpNm;
  for (let k = 0; k < n; k++) {
    const w = grid.w[k];
    if (!(w > 0)) {
      scale[k] = 1;
      continue;
    }
    const nm3 = 2 * Math.PI * C_NM_PS / w, g = strengthAt(t, nm3), root = Math.sqrt(g * nm3 / ref);
    gammaBar[k] = g / root;
    scale[k] = Math.sqrt(root);
    weights[k] = 1 / gammaBar[k];
  }
  return { gammaBar, scale, weights };
}

// ../../packages/engine/src/own-fibre.ts
var OWN_FIBRE_ID = "own";
var OWN_POINTS = [4, 500];
var STRENGTH_POINTS = [2, 100];
var MAX_OWN_NAME = 60;
var isNum = (v) => typeof v === "number" && Number.isFinite(v);
var isList = (v) => Array.isArray(v) && v.every(isNum);
var within = (v, lo, hi) => isNum(v) && v >= lo && v <= hi;
var KEYS = ["name", "wavelength_nm", "d_ps_per_nm_km", "n_eff", "gamma_per_W_m", "gamma_table", "n2_m2_per_W", "aeff_um2", "loss_dB_per_m", "raman"];
function readStrengthTable(x) {
  const t = typeof x === "object" && x !== null && !Array.isArray(x) ? x : {};
  const l = t.wavelength_nm, y = t.gamma_per_W_m;
  if (!isList(l) || !isList(y) || Object.keys(t).length !== 2) return { problem: "gamma_table: { wavelength_nm: [...], gamma_per_W_m: [...] }" };
  if (y.length !== l.length) return { problem: "gamma_table: one gamma_per_W_m for each wavelength" };
  if (l.length < STRENGTH_POINTS[0] || l.length > STRENGTH_POINTS[1]) return { problem: `gamma_table: ${STRENGTH_POINTS[0]} to ${STRENGTH_POINTS[1]} points, not ${l.length}` };
  if (l.some((v) => v < 50 || v > 1e5)) return { problem: "gamma_table.wavelength_nm: 50 nm to 100 \xB5m" };
  const order = l.map((_, i) => i).sort((i, j) => l[i] - l[j]);
  if (order.some((i, k) => k > 0 && l[i] === l[order[k - 1]])) return { problem: "gamma_table.wavelength_nm: each wavelength once" };
  if (y.some((v) => !(v >= 1e-9 && v <= 1e6))) return { problem: "gamma_table.gamma_per_W_m: 1e-9 to 1e6 /(W m), above zero at every wavelength" };
  return { table: { wavelength_nm: order.map((i) => l[i]), gamma_per_W_m: order.map((i) => y[i]) } };
}
function readOwnFibre(x) {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return { problems: ["{ wavelength_nm, d_ps_per_nm_km or n_eff, gamma_per_W_m, gamma_table or n2_m2_per_W with aeff_um2, loss_dB_per_m }"] };
  const o = x, e = [];
  const unknown = Object.keys(o).filter((k) => !KEYS.includes(k));
  if (unknown.length) e.push(`${unknown.join(", ")}: not a field of an own fibre (${KEYS.join(", ")})`);
  const name = typeof o.name === "string" ? o.name.trim() : o.name;
  if (name !== void 0 && (typeof name !== "string" || name.length > MAX_OWN_NAME || /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(name))) e.push(`name: one line of at most ${MAX_OWN_NAME} characters`);
  const l = o.wavelength_nm, hasD = o.d_ps_per_nm_km !== void 0, hasN = o.n_eff !== void 0;
  const key = hasD ? "d_ps_per_nm_km" : "n_eff", y = o[key];
  let order = [];
  if (hasD === hasN) e.push("dispersion: d_ps_per_nm_km or n_eff, one of the two");
  else if (!isList(l)) e.push("wavelength_nm: a list of numbers");
  else if (!isList(y) || y.length !== l.length) e.push(`${key}: one number for each wavelength`);
  else if (l.length < OWN_POINTS[0] || l.length > OWN_POINTS[1]) e.push(`wavelength_nm: ${OWN_POINTS[0]} to ${OWN_POINTS[1]} points, not ${l.length}`);
  else if (l.some((v) => v < 50 || v > 1e5)) e.push("wavelength_nm: 50 nm to 100 \xB5m");
  else {
    order = l.map((_, i) => i).sort((i, j) => l[i] - l[j]);
    if (order.some((i, k) => k > 0 && l[i] === l[order[k - 1]])) e.push("wavelength_nm: each wavelength once");
    if (hasD ? y.some((v) => Math.abs(v) > 1e6) : y.some((v) => v < 1 || v > 10)) e.push(hasD ? "d_ps_per_nm_km: -1e6 to 1e6 ps/(nm km)" : "n_eff: 1 to 10");
  }
  const hasG = o.gamma_per_W_m !== void 0, hasN2 = o.n2_m2_per_W !== void 0 || o.aeff_um2 !== void 0;
  const hasT = o.gamma_table !== void 0;
  let strength = null;
  if (Number(hasG) + Number(hasN2) + Number(hasT) !== 1) e.push("nonlinearity: gamma_per_W_m, gamma_table, or n2_m2_per_W with aeff_um2, one of the three");
  else if (hasT) {
    const t = readStrengthTable(o.gamma_table);
    if ("problem" in t) e.push(t.problem);
    else strength = t.table;
  } else if (hasG) {
    if (!within(o.gamma_per_W_m, 0, 1e6)) e.push("gamma_per_W_m: 0 to 1e6 /(W m)");
  } else {
    if (!within(o.n2_m2_per_W, 1e-24, 1e-12)) e.push("n2_m2_per_W: 1e-24 to 1e-12 m\xB2/W");
    if (!within(o.aeff_um2, 1e-4, 1e6)) e.push("aeff_um2: 1e-4 to 1e6 \xB5m\xB2");
  }
  if (!within(o.loss_dB_per_m, 0, 1e9)) e.push("loss_dB_per_m: 0 to 1e9 dB/m (0 for none)");
  const r = o.raman;
  if (r !== void 0) {
    if (typeof r !== "object" || r === null) e.push("raman: { fR, tau1_fs, tau2_fs }");
    else {
      if (!(within(r.fR, 0, 1) && r.fR > 0 && r.fR < 1)) e.push("raman.fR: between 0 and 1");
      if (!within(r.tau1_fs, 0.1, 1e5)) e.push("raman.tau1_fs: 0.1 to 1e5 fs");
      if (!within(r.tau2_fs, 0.1, 1e5)) e.push("raman.tau2_fs: 0.1 to 1e5 fs");
    }
  }
  if (e.length) return { problems: e };
  const sorted = (v) => order.map((i) => v[i]);
  return {
    own: {
      ...name ? { name } : {},
      wavelength_nm: sorted(l),
      ...hasD ? { d_ps_per_nm_km: sorted(y) } : { n_eff: sorted(y) },
      ...hasG ? { gamma_per_W_m: o.gamma_per_W_m } : strength ? { gamma_table: strength } : { n2_m2_per_W: o.n2_m2_per_W, aeff_um2: o.aeff_um2 },
      loss_dB_per_m: o.loss_dB_per_m,
      ...r ? { raman: { fR: r.fR, tau1_fs: r.tau1_fs, tau2_fs: r.tau2_fs } } : {}
    }
  };
}
function ownRecord(o) {
  return {
    id: OWN_FIBRE_ID,
    name: o.name ?? "Your own fibre or chip",
    kind: "waveguide",
    dispersion: o.n_eff ? { type: "neff_table", wavelength_nm: o.wavelength_nm, n_eff: o.n_eff } : { type: "d_table", wavelength_nm: o.wavelength_nm, d_ps_per_nm_km: o.d_ps_per_nm_km },
    nonlinearity: o.gamma_table ? { gamma_table: o.gamma_table } : o.gamma_per_W_m !== void 0 ? { gamma_per_W_m: o.gamma_per_W_m } : { n2_m2_per_W: o.n2_m2_per_W, aeff_um2: o.aeff_um2 },
    raman: o.raman ?? null,
    loss_dB_per_km: o.loss_dB_per_m * 1e3,
    sources: [{ citation: "Entered by the user", what_it_supports: "dispersion, nonlinearity, loss and Raman response", verified: false, checked_on: null }]
  };
}
function fibreRecordOf(fibre, fibres) {
  return fibre.own ? ownRecord(fibre.own) : fibres.find((f) => f.id === fibre.id);
}

// ../../packages/engine/src/fibre-record.ts
var isNum2 = (x) => typeof x === "number" && Number.isFinite(x);
var isPos = (x) => isNum2(x) && x > 0;
var isRange = (x) => Array.isArray(x) && x.length === 2 && isPos(x[0]) && isPos(x[1]) && x[0] < x[1];
var isNumArray = (x, min = 1) => Array.isArray(x) && x.length >= min && x.every(isNum2);
var isObj = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
var KINDS = ["pcf", "smf", "zblan", "chalcogenide", "waveguide", "bulk"];
var RAMAN_NAMES = ["blowwood", "linagrawal", "hollenbeck"];
function validateSources(x, errors) {
  if (!Array.isArray(x) || x.length === 0) {
    errors.push("sources: at least one source");
    return;
  }
  x.forEach((s, i) => {
    if (!isObj(s)) {
      errors.push(`sources[${i}]: not an object`);
      return;
    }
    if (typeof s.citation !== "string" || !s.citation) errors.push(`sources[${i}].citation: required`);
    if (typeof s.what_it_supports !== "string" || !s.what_it_supports) errors.push(`sources[${i}].what_it_supports: required`);
    if (typeof s.verified !== "boolean") errors.push(`sources[${i}].verified: boolean required`);
    if (!(s.checked_on === null || typeof s.checked_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.checked_on))) errors.push(`sources[${i}].checked_on: null or YYYY-MM-DD`);
    if (s.verified === true && s.checked_on === null) errors.push(`sources[${i}]: verified sources need checked_on`);
    if (s.assumption !== void 0 && s.assumption !== true) errors.push(`sources[${i}].assumption: true, or left out`);
    if (s.assumption === true && s.verified === true) errors.push(`sources[${i}]: an assumption has no source to verify`);
    if (s.doi !== void 0 && !(typeof s.doi === "string" && /^10\.\d{4,9}\/\S+$/.test(s.doi))) errors.push(`sources[${i}].doi: not a DOI`);
    if (s.url !== void 0 && !(typeof s.url === "string" && /^https:\/\//.test(s.url))) errors.push(`sources[${i}].url: https URL`);
  });
}
function validateRaman(x, errors, path, list = false) {
  if (x === null) return;
  if (typeof x === "string") {
    if (!RAMAN_NAMES.includes(x)) errors.push(`${path}: unknown model ${x}`);
    return;
  }
  if (list && Array.isArray(x)) {
    x.forEach((m, i) => validateRaman(m, errors, `${path}[${i}]`));
    return;
  }
  if (isObj(x) && isPos(x.fR) && x.fR < 1 && isPos(x.tau1_fs) && isPos(x.tau2_fs)) return;
  if (isObj(x) && isPos(x.fR) && x.fR < 1 && Array.isArray(x.gain_bands) && x.gain_bands.length > 0 && x.gain_bands.every((b) => isObj(b) && isPos(b.shift_THz) && isPos(b.width_THz) && isPos(b.gain))) return;
  errors.push(`${path}: a silica model name, { fR, tau1_fs, tau2_fs }, { fR, gain_bands: [{ shift_THz, width_THz, gain }] }, or null`);
}
function validateFibreRecord(x, materials = {}) {
  const e = [];
  if (!isObj(x)) return ["record: not an object"];
  if (typeof x.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(x.id)) e.push("id: lower-case letters, digits and hyphens");
  if (typeof x.name !== "string" || !x.name) e.push("name: required");
  if (typeof x.kind !== "string" || !KINDS.includes(x.kind)) e.push(`kind: one of ${KINDS.join(", ")}`);
  const d = x.dispersion;
  if (!isObj(d)) e.push("dispersion: required");
  else {
    if (d.valid_range_nm !== void 0 && !isRange(d.valid_range_nm)) e.push("dispersion.valid_range_nm: [low, high] nm");
    switch (d.type) {
      case "taylor":
        if (!isPos(d.wavelength_nm)) e.push("dispersion.wavelength_nm: positive");
        if (!isNumArray(d.betas_ps_k_per_m)) e.push("dispersion.betas_ps_k_per_m: [\u03B22, \u03B23, \u2026]");
        if (!isRange(d.valid_range_nm)) e.push("dispersion.valid_range_nm: required for a Taylor polynomial (SPEC \xA71.3)");
        break;
      case "sellmeier":
        if (typeof d.material !== "string" || !(d.material in materials)) e.push(`dispersion.material: a known material (${Object.keys(materials).join(", ")})`);
        break;
      case "step_index":
        if (!isPos(d.core_radius_um)) e.push("dispersion.core_radius_um: positive");
        if (d.core !== void 0) {
          if (typeof d.core !== "string" || !(d.core in materials)) e.push("dispersion.core: a known material");
          if (d.na !== void 0 || d.na_wavelength_nm !== void 0) e.push("dispersion.na: left out when the core has its own glass");
        } else {
          if (!(isPos(d.na) && d.na < 1)) e.push("dispersion.na: 0 < NA < 1");
          if (!isPos(d.na_wavelength_nm)) e.push("dispersion.na_wavelength_nm: positive");
        }
        if (typeof d.cladding !== "string" || !(d.cladding in materials)) e.push("dispersion.cladding: a known material");
        break;
      case "pcf_saitoh_koshiba":
        if (!isPos(d.pitch_um)) e.push("dispersion.pitch_um: positive");
        if (!(isNum2(d.d_over_pitch) && d.d_over_pitch >= 0.2 && d.d_over_pitch <= 0.8)) e.push("dispersion.d_over_pitch: 0.2 to 0.8 (the fits' range)");
        break;
      case "neff_table":
      case "d_table": {
        const ys = d.type === "neff_table" ? d.n_eff : d.d_ps_per_nm_km;
        if (!isNumArray(d.wavelength_nm, 4) || !d.wavelength_nm.every((v) => v > 0)) e.push("dispersion.wavelength_nm: at least 4 positive values");
        else if (!isNumArray(ys) || ys.length !== d.wavelength_nm.length) e.push(`dispersion.${d.type === "neff_table" ? "n_eff" : "d_ps_per_nm_km"}: one value per wavelength`);
        else if (new Set(d.wavelength_nm).size !== d.wavelength_nm.length) e.push("dispersion.wavelength_nm: distinct values");
        break;
      }
      default:
        e.push("dispersion.type: taylor, sellmeier, step_index, pcf_saitoh_koshiba, neff_table or d_table");
    }
  }
  const nl = x.nonlinearity;
  if (!isObj(nl)) e.push("nonlinearity: required");
  else if ("gamma_per_W_m" in nl) {
    if (!isNum2(nl.gamma_per_W_m) || nl.gamma_per_W_m < 0) e.push("nonlinearity.gamma_per_W_m: \u2265 0");
  } else if ("n2_m2_per_W" in nl) {
    if (!isPos(nl.n2_m2_per_W)) e.push("nonlinearity.n2_m2_per_W: positive");
    if (!(isPos(nl.aeff_um2) || nl.aeff_um2 === "from_model" && isObj(d) && (d.type === "step_index" || d.type === "pcf_saitoh_koshiba"))) {
      e.push('nonlinearity.aeff_um2: positive, or "from_model" for step-index and PCF dispersion');
    }
  } else if ("gamma_table" in nl) {
    const t = readStrengthTable(nl.gamma_table);
    if ("problem" in t) e.push(`nonlinearity.${t.problem}`);
  } else e.push("nonlinearity: { gamma_per_W_m }, { gamma_table } or { n2_m2_per_W, aeff_um2 }");
  validateRaman(x.raman, e, "raman");
  if (x.shock_time_fs !== void 0 && !(isNum2(x.shock_time_fs) && x.shock_time_fs > 0 && x.shock_time_fs < 100)) e.push("shock_time_fs: positive, fs (absent: 1/\u03C90)");
  if (!isNum2(x.loss_dB_per_km) || x.loss_dB_per_km < 0) e.push("loss_dB_per_km: \u2265 0");
  validateSources(x.sources, e);
  return e;
}
function fsToPs(fs) {
  const t = String(fs);
  return /e/i.test(t) ? fs * 1e-3 : Number(`${t}e-3`);
}
function isVerified(r) {
  return r.sources.every((s) => s.verified);
}
function openSources(r) {
  const open = r.sources.filter((s) => !s.verified), assumed = open.filter((s) => s.assumption).length;
  return { unverified: open.length - assumed, assumed };
}
function sellmeierOf(id, materials) {
  const m = materials[id];
  if (!m) throw new RangeError(`unknown material ${id}`);
  if (typeof m.sellmeier === "string") return MATERIALS[m.sellmeier].model;
  const { a0, terms: terms2 } = m.sellmeier, [lo, hi] = m.index_range_nm;
  return { A: 1 + a0, B: terms2.map((t) => t.a), C: terms2.map((t) => t.wavelength_um ** 2), range: [lo * 1e-9, hi * 1e-9] };
}
function rangeOf(c2) {
  const nm3 = (w) => 2 * Math.PI * C_NM_PS / w;
  return [nm3(c2.validOmega[1]), Number.isFinite(c2.validOmega[0]) && c2.validOmega[0] > 0 ? nm3(c2.validOmega[0]) : Infinity];
}
var criticalPowerW = (lambdaM, n, n2) => 0.149 * lambdaM ** 2 / (n * n2);
function resolveFibre(record, materials, pumpNm) {
  const errors = validateFibreRecord(record, materials);
  if (errors.length) throw new RangeError(`fibre ${record.id}: ${errors.join("; ")}`);
  const w0 = omegaFromWavelengthNm(pumpNm);
  const d = record.dispersion, nl = record.nonlinearity;
  const holdsPump = (nm3, what) => {
    const lo = Math.min(...nm3), hi = Math.max(...nm3);
    if (pumpNm < lo * (1 - 1e-9) || pumpNm > hi * (1 + 1e-9)) throw new RangeError(`fibre ${record.id}: the pump, ${Number(pumpNm.toPrecision(6))} nm, is outside its ${what} table, ${lo} to ${hi} nm`);
  };
  if (record.id === OWN_FIBRE_ID && (d.type === "neff_table" || d.type === "d_table")) holdsPump(d.wavelength_nm, "dispersion");
  const strength = "gamma_table" in nl ? nl.gamma_table : null;
  if (strength) holdsPump(strength.wavelength_nm, "nonlinear strength");
  let curve;
  let aeffModel = null;
  let neffModel = null;
  switch (d.type) {
    case "taylor": {
      const ref = taylorCurve(
        d.betas_ps_k_per_m,
        omegaFromWavelengthNm(d.wavelength_nm),
        [omegaFromWavelengthNm(d.valid_range_nm[1]), omegaFromWavelengthNm(d.valid_range_nm[0])]
      );
      if (Math.abs(d.wavelength_nm - pumpNm) < 1e-9) curve = { ...ref, omega0: w0 };
      else {
        const b0 = ref.relativeBeta(w0), b1 = ref.relativeBeta1(w0);
        curve = {
          omega0: w0,
          validOmega: ref.validOmega,
          definedEverywhere: true,
          relativeBeta: (w) => ref.relativeBeta(w) - b0 - b1 * (w - w0),
          relativeBeta1: (w) => ref.relativeBeta1(w) - b1,
          beta2: ref.beta2
        };
      }
      break;
    }
    case "sellmeier": {
      const glass = sellmeierOf(d.material, materials);
      curve = sellmeierCurve(glass, w0);
      neffModel = (l) => refractiveIndex(glass, l);
      break;
    }
    case "step_index": {
      const size = { coreRadius: d.core_radius_um * 1e-6, cladding: sellmeierOf(d.cladding, materials) };
      const siParams = d.core !== void 0 ? { ...size, core: sellmeierOf(d.core, materials) } : { ...size, na: d.na, naWavelength: d.na_wavelength_nm * 1e-9 };
      curve = stepIndexCurve(siParams, w0, d.valid_range_nm);
      const p = siParams;
      aeffModel = (l) => stepIndexEffectiveArea(p, l);
      neffModel = stepIndexIndex(p);
      break;
    }
    case "pcf_saitoh_koshiba": {
      curve = pcfCurve(d.pitch_um * 1e-6, d.d_over_pitch, w0);
      aeffModel = (l) => pcfEffectiveArea(d.pitch_um * 1e-6, d.d_over_pitch, l);
      neffModel = pcfIndex(d.pitch_um * 1e-6, d.d_over_pitch);
      break;
    }
    case "neff_table":
      curve = neffTableCurve(d.wavelength_nm, d.n_eff, w0);
      break;
    case "d_table":
      curve = dTableCurve(d.wavelength_nm, d.d_ps_per_nm_km, w0);
      break;
  }
  let range = rangeOf(curve);
  if (d.valid_range_nm && d.type !== "taylor") {
    range = [Math.max(range[0], d.valid_range_nm[0]), Math.min(range[1], d.valid_range_nm[1])];
    curve = { ...curve, validOmega: [omegaFromWavelengthNm(range[1]), omegaFromWavelengthNm(range[0])] };
  }
  const glasses = d.type === "sellmeier" ? [d.material] : d.type === "step_index" ? [d.cladding, ...d.core !== void 0 ? [d.core] : []] : d.type === "pcf_saitoh_koshiba" ? ["fused-silica"] : [];
  const measured = glasses.map((g) => materials[g]?.index_range_nm).filter((r2) => r2 !== void 0);
  const fitEnd = d.type === "pcf_saitoh_koshiba" ? pcfFitEndNm(d.pitch_um * 1e-6, d.d_over_pitch) : Infinity;
  const supported = [Math.max(range[0], ...measured.map((r2) => r2[0])), Math.min(range[1], ...measured.map((r2) => r2[1]), fitEnd)];
  let gamma;
  if ("gamma_table" in nl) gamma = strengthAt(nl.gamma_table, pumpNm);
  else if ("gamma_per_W_m" in nl) gamma = nl.gamma_per_W_m;
  else {
    const aeff = nl.aeff_um2 === "from_model" ? aeffModel(pumpNm * 1e-9) : nl.aeff_um2 * 1e-12;
    gamma = nl.n2_m2_per_W * omegaFromWavelengthNm(pumpNm) * 1e12 / (C_NM_PS * 1e-9 * 1e12 * aeff);
  }
  if (!(gamma >= 0 && Number.isFinite(gamma))) throw new RangeError(`fibre ${record.id}: \u03B3 is not defined at ${pumpNm} nm`);
  const r = record.raman;
  const raman = r === null ? null : typeof r === "string" ? r : "gain_bands" in r ? { kind: "bands", fR: r.fR, bands: r.gain_bands.map((b) => ({ shiftTHz: b.shift_THz, widthTHz: b.width_THz, gain: b.gain })) } : { kind: "oscillator", fR: r.fR, tau1: r.tau1_fs * 1e-3, tau2: r.tau2_fs * 1e-3 };
  const nPump = neffModel?.(pumpNm * 1e-9) ?? NaN;
  const collapsePowerW = "n2_m2_per_W" in nl && nPump > 0 ? criticalPowerW(pumpNm * 1e-9, nPump, nl.n2_m2_per_W) : null;
  const mode = "n2_m2_per_W" in nl && nl.aeff_um2 === "from_model" && aeffModel && neffModel ? { neff: neffModel, aeff: aeffModel, n2: nl.n2_m2_per_W, validNm: range } : null;
  return {
    record,
    curve,
    gamma,
    raman,
    shockTimePs: record.shock_time_fs !== void 0 ? fsToPs(record.shock_time_fs) : null,
    alphaPerM: record.loss_dB_per_km * Math.LN10 / 10 / 1e3,
    validRangeNm: supported,
    verified: isVerified(record),
    collapsePowerW,
    mode,
    strength
  };
}

// ../../packages/engine/src/grid-chooser.ts
function launched(p) {
  const t0 = p.t0Ps, fwhm = t0 * (p.shape === "gaussian" ? 1.6651 : 1.7627);
  if (p.shape === "measured") return { fwhm, half60: p.half60, pad: Math.max(10 * fwhm, 2.1 * p.reachPs) };
  return { fwhm, half60: p.shape === "sech" ? 2 * Math.acosh(1e3) / (Math.PI * t0) : Math.sqrt(Math.log(1e6)) / t0, pad: 10 * fwhm };
}
var nm = (w) => 2 * Math.PI * C_NM_PS / w;
var fmtNm = (w) => nm(w) >= 5e3 ? `${(nm(w) / 1e3).toPrecision(3)} \xB5m` : `${nm(w).toFixed(0)} nm`;
var fmtFs = (ps) => ps >= 1 ? `${ps.toPrecision(3)} ps` : `${(ps * 1e3).toPrecision(3)} fs`;
var signed = (x) => x < 0 ? `\u2212${(-x).toFixed(2)}` : `+${x.toFixed(2)}`;
var imCache = /* @__PURE__ */ new Map();
function imTable(model) {
  const key = typeof model === "string" ? model : JSON.stringify(model);
  let t = imCache.get(key);
  if (!t) {
    t = ramanImTable(model, 6001, 0.5);
    imCache.set(key, t);
  }
  return t;
}
function shiftRate(model, ts, beta2) {
  const im = imTable(model);
  const top = Math.min(60 / ts, 2999), m = 400, h2 = top / m;
  let s = 0;
  for (let i = 1; i <= m; i++) {
    const w = i * h2, x = Math.PI * w * ts;
    const f = w * im[Math.min(6e3, Math.round(w / 0.5))] * (x * x) / Math.sinh(x / 2) ** 2;
    s += (i === m ? 1 : i % 2 === 1 ? 4 : 2) * f;
  }
  return -Math.abs(beta2) * ramanFraction(model) / (2 * Math.PI * ts) * (s * h2 / 3);
}
var LOWEST = 0.05;
function ramanWalk(raman, c2, gamma, es, ts0, length, photons = false) {
  const width = (w2) => 2 * Math.abs(c2.beta2(w2)) / (gamma * es) * (photons ? (c2.omega0 / w2) ** 2 : 1);
  const floor = LOWEST * c2.omega0;
  let w = c2.omega0;
  const steps = 400, dz = length / steps;
  for (let i = 0; i < steps; i++) {
    const b2w = c2.beta2(w);
    if (!(b2w < 0) || w <= floor) break;
    w = Math.max(floor, w + shiftRate(raman, width(w), b2w) * dz);
  }
  if (c2.beta2(w) < 0) return { w, ts: width(w), stopped: false, floored: w <= floor };
  let x0 = c2.omega0, x1 = w;
  for (let k = 0; k < 60; k++) {
    const m = (x0 + x1) / 2;
    if (c2.beta2(m) < 0) x0 = m;
    else x1 = m;
  }
  return { w: x0, ts: ts0, stopped: true, floored: false };
}
var FLOORED = ", 5 % of the pump's frequency: the estimate stops there, and is only a sign that the shift is large";
var TAU1 = 0.0122;
var N_MAX = 2 ** 18;
var PERIODS = 4;
function choosePeriodicGrid(input, wave) {
  const preset = input.preset ?? "standard", c2 = continued(input.curve), w0 = c2.omega0, { t0Ps: t0, periodPs: tp, peakPowerW: p0, amplitude: a } = wave;
  const gamma = input.gamma, L = input.lengthM, b2 = c2.beta2(w0), w = 2 * Math.PI / tp, reasons = [], warnings = [];
  let lo, hi, redSol = null;
  if (b2 < 0 && gamma > 0 && w * w < 4 * gamma * p0 / -b2) {
    const ts0 = Math.max(2 * -b2 / (gamma * p0 * (1 + a * a) * tp), t0 / 3), es = 2 * -b2 / (gamma * ts0);
    const { w: red, ts } = input.raman ? ramanWalk(input.raman, c2, gamma, es, ts0, L, true) : { w: w0, ts: ts0 };
    const half = (x) => 2 * Math.acosh(1e3) / (Math.PI * x);
    redSol = red;
    lo = Math.min(red - half(ts), w0 - half(ts0), w0 - 8 * w);
    hi = w0 + Math.max(half(ts0), 8 * w);
    reasons.push(`Modulation instability: each period of the beat gathers into a pulse no shorter than about ${fmtFs(1.7627 * ts0)}; the band holds a soliton of that length${red < w0 - 1e-6 ? `, Raman-shifted to ${fmtNm(red)} at most` : ""}.`);
  } else {
    const lines = 8 + 2 * a * gamma * p0 * L, kept = Math.min(lines, 100);
    lo = w0 - kept * w;
    hi = w0 + kept * w;
    reasons.push(`The sideband does not grow by itself: four-wave mixing adds more, held to ${Math.round(kept)} on each side.`);
    if (lines > kept) warnings.push("The band prediction is capped at 100 sidebands; check the frequency-edge flag after the run.");
  }
  lo = Math.max(lo, LOWEST * w0);
  reasons.push(`Predicted band ${fmtNm(hi)} to ${fmtNm(lo)} (\u221260 dB edges).`);
  const dtRaman = input.raman && ramanSamplingFor(input.raman, "standard") === "sampled" ? TAU1 / 4 : Infinity, dtPositive = Math.PI / w0 * 1.0001;
  const side = Math.max(w0 - lo, hi - w0);
  let omegaRef = w0, dealias = false, dtMin = dtPositive, dtBand = Math.PI / side;
  if (dtBand < dtPositive) {
    omegaRef = (lo + hi) / 2;
    dealias = true;
    dtMin = Math.PI / omegaRef * 1.0001;
    dtBand = 2 * Math.PI / (hi - lo);
    reasons.push(`The band does not fit a grid centred on the pump with every bin at positive frequency: \u03C9_ref moved to ${fmtNm(omegaRef)}, exact dealiasing on (session 2, docs/session-2.md \xA74).`);
  }
  const dtMax = Math.max(dtMin, Math.min(dtBand, dtRaman));
  const least = preset === "preview" ? 1024 : 8192, most = preset === "preview" ? 4096 : preset === "accurate" ? N_MAX / 2 : N_MAX;
  let n = least, periods = 0;
  for (; n <= most; n *= 2) {
    const k = Math.max(PERIODS, Math.ceil(n * dtMin / tp));
    if (k * tp <= n * dtMax) {
      periods = k;
      break;
    }
  }
  if (!periods) {
    n = most;
    periods = Math.max(1, Math.ceil(n * dtMin / tp));
  }
  const windowPs = periods * tp;
  if (preset === "accurate") {
    n *= 2;
    if (!dealias) omegaRef = Math.max(omegaRef, Math.PI / (windowPs / n) * 1.05);
  }
  const dt = windowPs / n, step = preset === "accurate" ? 2 * dt : dt;
  omegaRef = w0 + Math.round((omegaRef - w0) / (2 * Math.PI / windowPs)) * (2 * Math.PI / windowPs);
  if (step > dtRaman * 1.000001) warnings.push(`\u0394t = ${fmtFs(step)} is longer than \u03C41/4 = ${fmtFs(dtRaman)} (SPEC \xA72.4 rule 5): the Raman response is sampled more coarsely than intended.`);
  if (step > dtBand * 1.000001) warnings.push(`\u0394t = ${fmtFs(step)} does not hold the predicted band: light outside it is missing.${preset === "preview" ? " Use Standard accuracy to see it." : ""}`);
  if (omegaRef - Math.PI / dt <= 0) warnings.push("The grid reaches zero frequency (SPEC \xA72.4 rule 1).");
  reasons.push(`The input repeats every ${fmtFs(tp)}: the window holds ${periods} whole period${periods > 1 ? "s" : ""} and has no edges, so it needs no room for walk-off and no absorber. It moves with the pump.`);
  const spanLo = omegaRef - Math.PI / dt, spanHi = omegaRef + Math.PI / dt;
  reasons.push(`N = ${n}, T_w = ${windowPs.toFixed(2)} ps, \u0394t = ${(dt * 1e3).toFixed(3)} fs: the grid spans ${fmtNm(spanHi)} to ${spanLo > 0 ? fmtNm(spanLo) : "zero frequency"}.`);
  if (preset === "accurate") reasons.push("Accurate: half the time step, tol 1e-8, exact dealiasing, closed-form Raman response (docs/session-2.md \xA74).");
  return {
    n,
    windowPs,
    dtFs: dt * 1e3,
    omegaRef,
    refWavelengthNm: nm(omegaRef),
    frameBeta1: 0,
    dealias: dealias || preset === "accurate",
    absorber: false,
    ramanSampling: ramanSamplingFor(input.raman, preset),
    tol: preset === "accurate" ? 1e-8 : 1e-6,
    preset,
    bandNm: [nm(hi), nm(lo)],
    predictions: { solitonOrder: 1, fissionLengthM: Infinity, redSolitonNm: redSol === null ? null : nm(redSol), dispersiveWaveNm: null, trappedBlueNm: null },
    reasons,
    warnings
  };
}
function chooseGrid(input) {
  if (input.pulse.shape === "modulated-cw") return choosePeriodicGrid(input, input.pulse);
  const preset = input.preset ?? "standard";
  const frame = input.frame ?? "centred";
  const c2 = continued(input.curve);
  const w0 = c2.omega0;
  const { t0Ps: t0, peakPowerW: p0, shape } = input.pulse, { fwhm, half60, pad } = launched(input.pulse);
  const L = input.lengthM, gamma = input.gamma;
  const b2 = c2.beta2(w0);
  const ld = t0 * t0 / Math.abs(b2), lnl = 1 / (gamma * p0);
  const N = Math.sqrt(ld / lnl);
  const reasons = [], warnings = [];
  if (shape === "measured") reasons.push("Measured pulse: its own spectrum to \u221260 dB and its whole length are held; the estimates below take a sech\xB2 pulse of its FWHM and peak.");
  let lo = w0 - half60, hi = w0 + half60;
  let lfiss = Infinity, redSol = null, dw = null, trapped = null;
  let delayFrom = 0;
  if (b2 < 0 && N >= 1.5 && gamma > 0) {
    lfiss = ld / N;
    const ps = p0 * (2 * N - 1) ** 2 / (N * N), ts0 = t0 / (2 * N - 1), es = 2 * ps * ts0;
    const { w, ts, stopped, floored } = input.raman && L > lfiss ? ramanWalk(input.raman, c2, gamma, es, ts0, L - lfiss) : { w: w0, ts: ts0, stopped: false, floored: false };
    redSol = w;
    const solHalf = 2 * Math.acosh(1e3) / (Math.PI * ts);
    lo = Math.min(lo, w - solHalf);
    const pm = phaseMatchedNm(input.curve, gamma * ps / 2);
    if (stopped) for (const nm3 of pm) lo = Math.min(lo, 2 * Math.PI * C_NM_PS / nm3 - solHalf);
    const blueMatch = pm.length && 2 * Math.PI * C_NM_PS / pm[0] > w0 ? 2 * Math.PI * C_NM_PS / pm[0] : null;
    dw = blueMatch;
    const target = c2.relativeBeta1(w);
    let a = w0, fa = c2.relativeBeta1(a) - target;
    for (let x = w0 + 2; x < 4 * w0; x += 2) {
      const fx = c2.relativeBeta1(x) - target;
      if (fa * fx <= 0 && x > w0 + 2) {
        let x0 = a, x1 = x, f0 = fa;
        for (let k = 0; k < 60; k++) {
          const m = (x0 + x1) / 2, fm = c2.relativeBeta1(m) - target;
          if (f0 * fm <= 0) x1 = m;
          else {
            x0 = m;
            f0 = fm;
          }
        }
        trapped = (x0 + x1) / 2;
        break;
      }
      a = x;
      fa = fx;
    }
    hi = Math.max(hi, (blueMatch ?? w0) + solHalf, (trapped ?? w0) + solHalf);
    delayFrom = Math.min(lfiss, L);
    reasons.push(`Soliton fission: N = ${N.toFixed(2)}, L_fiss = ${(lfiss * 100).toFixed(2)} cm; the first soliton (${(ps / 1e3).toFixed(1)} kW, ${(ts0 * 1e3).toFixed(2)} fs) is predicted to shift by Raman to ${fmtNm(w)}${stopped ? ", a zero of dispersion, and stop there" : floored ? FLOORED : ""}.`);
    if (blueMatch) reasons.push(`Dispersive wave phase-matched at ${fmtNm(blueMatch)}${trapped ? `; light group-velocity-matched to the red soliton at ${fmtNm(trapped)}` : ""}.`);
  } else if (b2 < 0 && gamma > 0) {
    const forms = N > 0.5, ts0 = t0 / (2 * N - 1), ps = p0 * (2 * N - 1) ** 2 / (N * N);
    const { w, ts, stopped, floored } = forms && input.raman ? ramanWalk(input.raman, c2, gamma, 2 * ps * ts0, ts0, L, true) : { w: w0, ts: t0, stopped: false, floored: false };
    if (forms) {
      redSol = w;
      if (w < w0) lo = Math.min(lo, w - 2 * Math.acosh(1e3) / (Math.PI * ts));
      if (stopped) for (const nm3 of phaseMatchedNm(input.curve, gamma * ps / 2)) lo = Math.min(lo, 2 * Math.PI * C_NM_PS / nm3 - half60);
    }
    reasons.push(`${forms ? "Soliton" : "No soliton: the pulse disperses"} (N = ${N.toFixed(2)}): the input spectrum to \u221260 dB${w < w0 - 1e-6 ? `, Raman-shifted to ${fmtNm(w)}${stopped ? ", a zero of dispersion, and stops there" : floored ? FLOORED : ""}` : ""}.`);
  } else {
    const phi = gamma * p0 * L;
    const kRaw = Math.min(1 + 0.86 * phi, Math.max(1, 2 * N));
    const k = Math.min(kRaw, 12);
    const wide = shape === "measured" ? half60 + (k - 1) * 2 * Math.acosh(1e3) / (Math.PI * t0) : k * half60;
    lo = w0 - wide;
    hi = w0 + wide;
    reasons.push(b2 === 0 ? `Zero dispersion at the pump: self-phase modulation broadens by about ${k.toFixed(1)} input widths.` : `Normal dispersion at the pump: self-phase modulation broadens by about ${k.toFixed(1)} input widths (wave breaking limits it to about 2N).`);
    if (kRaw > k) warnings.push("The pump sits close to a zero of dispersion: the band prediction is capped at 12 input widths; check the frequency-edge flag after the run.");
  }
  if (b2 < 0 && gamma > 0 && N > 16) {
    const wMI = Math.sqrt(2 * gamma * p0 / Math.abs(b2));
    if (3 * wMI > w0 - lo || 3 * wMI > hi - w0) {
      lo = Math.min(lo, w0 - 3 * wMI);
      hi = Math.max(hi, w0 + 3 * wMI);
      reasons.push(`Modulation instability: sidebands at \xB1${(wMI / (2 * Math.PI)).toFixed(2)} THz, band held to three times that.`);
    }
  }
  lo = Math.max(lo, LOWEST * w0);
  reasons.push(`Predicted band ${fmtNm(hi)} to ${fmtNm(lo)} (\u221260 dB edges).`);
  let dMin = 0, dMax = 0;
  for (let i = 0; i <= 200; i++) {
    const w = lo + (hi - lo) * i / 200;
    const d = c2.relativeBeta1(w) * (L - delayFrom);
    dMin = Math.min(dMin, d);
    dMax = Math.max(dMax, d);
  }
  let frameBeta1 = 0, windowMin;
  if (frame === "centred") {
    windowMin = 2 * Math.max(-dMin, dMax) + pad;
    reasons.push(`Window centred on the pump (rule 4): delays ${signed(dMin)} to ${signed(dMax)} ps over the fibre, plus ten pulse widths.`);
  } else {
    const centre = (dMin + dMax) / 2;
    frameBeta1 = -centre / L;
    windowMin = dMax - dMin + pad;
    reasons.push(`Frame moved to centre the delays (rule 4): ${signed(dMin)} to ${signed(dMax)} ps, plus ten pulse widths.`);
  }
  const dtRaman = input.raman && ramanSamplingFor(input.raman, "standard") === "sampled" ? TAU1 / 4 : Infinity;
  const dtPositive = Math.PI / w0 * 1.0001;
  let omegaRef = w0, dealias = false, dtMax, dtMin;
  const side = Math.max(w0 - lo, hi - w0);
  if (Math.PI / side >= dtPositive) {
    dtMax = Math.min(Math.PI / side, dtRaman);
    dtMin = dtPositive;
    reasons.push(`Grid centred on the pump: the band fits with \u0394t between ${(dtMin * 1e3).toFixed(3)} fs (no negative frequency, rule 1) and ${(dtMax * 1e3).toFixed(3)} fs.`);
  } else {
    omegaRef = (lo + hi) / 2;
    dtMax = Math.min(2 * Math.PI / (hi - lo), dtRaman);
    dtMin = Math.PI / omegaRef * 1.0001;
    dealias = true;
    reasons.push(`The band does not fit a grid centred on the pump with every bin at positive frequency: \u03C9_ref moved to ${fmtNm(omegaRef)}, exact dealiasing on (session 2, docs/session-2.md \xA74).`);
  }
  if (dtMin > dtMax) {
    warnings.push(`\u0394t = ${(dtMin * 1e3).toFixed(3)} fs is longer than \u03C41/4 = ${(dtMax * 1e3).toFixed(2)} fs (SPEC \xA72.4 rule 5): with the grid centred on the pump, a shorter step would reach zero frequency (rule 1). The Raman response is sampled more coarsely than rule 5 asks.`);
  } else if (dtRaman < Infinity && dtMax === dtRaman) reasons.push(`\u0394t \u2264 \u03C41/4 = ${(dtRaman * 1e3).toFixed(2)} fs for the Raman response (rule 5).`);
  let n = 2 ** Math.ceil(Math.log2(windowMin / dtMax));
  if (preset === "standard") n = Math.max(n, 8192);
  if (preset === "accurate") n = Math.max(n, 8192) * 2;
  n = Math.max(n, 1024);
  let windowPs = Math.max(windowMin, n * (preset === "accurate" ? dtMin / 2 : dtMin));
  if (preset === "accurate" && !dealias && windowPs / n < dtMin) {
    omegaRef = Math.max(omegaRef, Math.PI / (windowPs / n) * 1.05);
    dealias = true;
  }
  if (preset === "preview" && n > 4096) {
    warnings.push(`Preview grid: 4096 points where ${n} are needed; the absorbing window hides what leaves it (SPEC \xA72.5).`);
    n = 4096;
    windowPs = Math.max(windowMin, 4096 * dtMin);
    if (Math.abs(w0 - omegaRef) + half60 > Math.PI * n / windowPs) {
      windowPs = Math.max(windowPs, n * dtPositive);
      omegaRef = w0;
      warnings.push("The Preview grid cannot hold the predicted band and is centred on the pump: light outside it is missing. Use Standard accuracy to see it.");
    }
  }
  if (n > N_MAX) {
    warnings.push(`The request needs ${n} points; capped at ${N_MAX} (the browser's limit). Shorten the fibre or the pulse, or expect walk-off through the window edges.`);
    n = N_MAX;
    windowPs = Math.min(windowPs, n * dtMax);
  }
  if (preset === "preview" && frame === "auto") {
    let first = Infinity, last = -Infinity;
    const at = (w, z) => {
      const d = c2.relativeBeta1(w) * z;
      first = Math.min(first, d);
      last = Math.max(last, d);
    };
    for (let i = -20; i <= 20; i++) at(w0 + 0.7 * half60 * (i / 20), L);
    if (redSol !== null) at(redSol, L - delayFrom);
    const room = (0.85 * windowPs - pad) / 2, centre = -frameBeta1 * L;
    const kept = last - first <= 2 * room ? Math.max(last - room, Math.min(first + room, centre)) : (first + last) / 2;
    if (Math.abs(kept - centre) > 1e-9 * windowPs) {
      frameBeta1 = -kept / L;
      reasons.push(`Preview: the frame moved by ${signed(kept - centre)} ps more, so that the absorbing window (SPEC \xA72.5) does not take the pulse itself.`);
    }
  }
  const bin = 2 * Math.PI / windowPs;
  omegaRef = w0 + Math.round((omegaRef - w0) / bin) * bin;
  if (preset === "accurate" && omegaRef !== w0) dealias = true;
  const dt = windowPs / n;
  if (dt > fwhm / 2) warnings.push(`\u0394t = ${fmtFs(dt)} cannot resolve a ${fmtFs(fwhm)} pulse. ${preset === "preview" ? "Use Standard accuracy, or a shorter fibre." : "Shorten the fibre, or use a longer pulse."}`);
  if (omegaRef - Math.PI / dt <= 0) warnings.push("The grid reaches zero frequency (SPEC \xA72.4 rule 1).");
  const spanLo = omegaRef - Math.PI / dt, spanHi = omegaRef + Math.PI / dt;
  reasons.push(`N = ${n}, T_w = ${windowPs.toFixed(2)} ps, \u0394t = ${(dt * 1e3).toFixed(3)} fs: the grid spans ${fmtNm(spanHi)} to ${spanLo > 0 ? fmtNm(spanLo) : "zero frequency"}.`);
  const tol = preset === "accurate" ? 1e-8 : 1e-6;
  if (preset === "accurate") reasons.push("Accurate: half the time step, tol 1e-8, exact dealiasing, closed-form Raman response (docs/session-2.md \xA74).");
  if (preset === "preview") reasons.push("Preview: absorbing window on (SPEC \xA72.5).");
  return {
    n,
    windowPs,
    dtFs: dt * 1e3,
    omegaRef,
    refWavelengthNm: nm(omegaRef),
    frameBeta1,
    dealias: dealias || preset === "accurate",
    absorber: preset === "preview",
    ramanSampling: ramanSamplingFor(input.raman, preset),
    tol,
    preset,
    bandNm: [nm(hi), nm(lo)],
    predictions: { solitonOrder: N, fissionLengthM: lfiss, redSolitonNm: redSol === null ? null : nm(redSol), dispersiveWaveNm: dw === null ? null : nm(dw), trappedBlueNm: trapped === null ? null : nm(trapped) },
    reasons,
    warnings
  };
}
function chooseSlabGrid(input) {
  const preset = input.preset ?? "standard";
  const frame = input.frame ?? "centred";
  const c2 = input.curve, w0 = c2.omega0, L = input.lengthM;
  const { half60, pad } = launched(input.pulse);
  const order = input.thg ? 3 : 2;
  const top = order * (w0 + half60);
  const reasons = [], warnings = [];
  reasons.push(`Crystal slab (\u03C7\u207D\xB2\u207E, SPEC \xA71.11): the grid runs from zero frequency (difference frequencies) to the ${input.thg ? "third" : "second"} harmonic of the input spectrum's \u221260 dB edge, ${fmtNm(top)}.`);
  const vLo = Math.max(c2.validOmega[0], 1e-6), vHi = Math.min(c2.validOmega[1], top);
  let dMin = 0, dMax = 0;
  if (vHi > vLo) {
    for (let i = 0; i <= 200; i++) {
      const d = c2.relativeBeta1(vLo + (vHi - vLo) * i / 200) * L;
      dMin = Math.min(dMin, d);
      dMax = Math.max(dMax, d);
    }
  }
  let frameBeta1 = 0, windowMin;
  if (frame === "centred") {
    windowMin = 2 * Math.max(-dMin, dMax) + pad;
    reasons.push(`Window centred on the pump: delays ${signed(dMin)} to ${signed(dMax)} ps over the slab (${fmtNm(vHi)} to ${fmtNm(vLo)}, where the index holds), plus ten pulse widths.`);
  } else {
    const centre = (dMin + dMax) / 2;
    frameBeta1 = -centre / L;
    windowMin = dMax - dMin + pad;
    reasons.push(`Frame moved to centre the delays: ${signed(dMin)} to ${signed(dMax)} ps over the slab (${fmtNm(vHi)} to ${fmtNm(vLo)}), plus ten pulse widths.`);
  }
  let dt = 2 * Math.PI / top;
  let n = Math.max(1024, 2 ** Math.ceil(Math.log2(windowMin / dt)));
  if (preset === "accurate") {
    dt /= 2;
    n *= 2;
  }
  if (preset === "preview" && n > 4096) {
    warnings.push(`Preview grid: 4096 points where ${n} are needed; light that walks off leaves through the window's edges.`);
    n = 4096;
  }
  if (n > N_MAX) {
    warnings.push(`The request needs ${n} points; capped at ${N_MAX} (the browser's limit). Shorten the slab or the pulse.`);
    n = N_MAX;
  }
  const windowPs = n * dt;
  const bin = 2 * Math.PI / windowPs;
  const omegaRef = w0 + Math.floor((Math.PI / dt - w0) / bin) * bin;
  const spanHi = omegaRef + Math.PI / dt;
  reasons.push(`N = ${n}, T_w = ${windowPs.toFixed(2)} ps, \u0394t = ${(dt * 1e3).toFixed(3)} fs: the grid spans zero frequency to ${fmtNm(spanHi)}, \u03C9_ref at ${fmtNm(omegaRef)}.`);
  const tol = preset === "accurate" ? 1e-8 : 1e-6;
  if (preset === "accurate") reasons.push("Accurate: half the time step, twice the points, tol 1e-8.");
  return {
    n,
    windowPs,
    dtFs: dt * 1e3,
    omegaRef,
    refWavelengthNm: nm(omegaRef),
    frameBeta1,
    dealias: false,
    absorber: false,
    ramanSampling: "sampled",
    tol,
    preset,
    bandNm: [nm(top), Math.max(nm(2 * half60), 12e3)],
    predictions: { solitonOrder: 0, fissionLengthM: Infinity, redSolitonNm: null, dispersiveWaveNm: null, trappedBlueNm: null },
    reasons,
    warnings
  };
}

// ../../packages/engine/src/crystal-record.ts
var isNum3 = (x) => typeof x === "number" && Number.isFinite(x);
var isPos2 = (x) => isNum3(x) && x > 0;
var isObj2 = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
function validateCrystalRecord(x) {
  const e = [];
  if (!isObj2(x)) return ["record: not an object"];
  if (typeof x.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(x.id)) e.push("id: lower-case letters, digits and hyphens");
  if (typeof x.name !== "string" || !x.name) e.push("name: required");
  if (x.kind !== "crystal") e.push("kind: crystal");
  const vr = x.valid_range_nm;
  const rangeOk = Array.isArray(vr) && vr.length === 2 && isPos2(vr[0]) && isPos2(vr[1]) && vr[0] < vr[1];
  if (!rangeOk) e.push("valid_range_nm: [low, high] nm");
  const mr = x.model_range_nm;
  const modelOk = mr === void 0 || Array.isArray(mr) && mr.length === 2 && isPos2(mr[0]) && isPos2(mr[1]) && mr[0] < mr[1];
  if (!modelOk) e.push("model_range_nm: [low, high] nm");
  else if (mr !== void 0 && rangeOk && (mr[0] > vr[0] || mr[1] < vr[1])) e.push("model_range_nm: must contain valid_range_nm");
  const span = mr !== void 0 && modelOk ? mr : rangeOk ? vr : null;
  const d = x.index;
  if (!isObj2(d)) e.push("index: required");
  else if (d.type === "taylor") {
    if (!isPos2(d.wavelength_nm)) e.push("index.wavelength_nm: positive");
    if (!(isNum3(d.n_phase) && d.n_phase >= 1)) e.push("index.n_phase: at least 1");
    if (!(isNum3(d.n_group) && d.n_group >= 1)) e.push("index.n_group: at least 1");
    if (!(Array.isArray(d.betas_ps_k_per_m) && d.betas_ps_k_per_m.every(isNum3))) e.push("index.betas_ps_k_per_m: [\u03B22, \u03B23, \u2026] (may be empty)");
  } else if (d.type === "n_table") {
    const w = d.wavelength_nm, n = d.n;
    if (!(Array.isArray(w) && w.length >= 4 && w.every(isPos2))) e.push("index.wavelength_nm: at least 4 positive values");
    else if (!(Array.isArray(n) && n.length === w.length && n.every((v) => isNum3(v) && v >= 1))) e.push("index.n: one value (\u2265 1) per wavelength");
    else if (new Set(w).size !== w.length) e.push("index.wavelength_nm: distinct values");
    else if (span && (span[0] < Math.min(...w) || span[1] > Math.max(...w))) e.push("valid_range_nm and model_range_nm: within the table's wavelengths");
  } else if (d.type === "sellmeier") {
    const poly = (c2) => Array.isArray(c2) && c2.length >= 1 && c2.every(isNum3);
    const terms2 = d.terms;
    if (!isPos2(d.temperature_K)) e.push("index.temperature_K: positive");
    if (!poly(d.a)) e.push("index.a: [a0, a1, \u2026] (polynomial in T)");
    if (!(Array.isArray(terms2) && terms2.length >= 1 && terms2.every((t) => isObj2(t) && poly(t.b) && poly(t.c_um2)))) {
      e.push("index.terms: at least one { b, c_um2 } (polynomials in T)");
    } else if (isPos2(d.temperature_K) && poly(d.a) && span) {
      const n2 = sellmeierN2(d);
      const T = d.temperature_K;
      const [l2lo, l2hi] = [(span[0] / 1e3) ** 2, (span[1] / 1e3) ** 2];
      for (const t of terms2) {
        const c2 = polyAt(t.c_um2, T);
        if (c2 >= l2lo && c2 <= l2hi) e.push(`index.terms: a pole at ${(Math.sqrt(Math.max(c2, 0)) * 1e3).toFixed(1)} nm inside the index's range`);
      }
      for (let k = 0; k <= 200; k++) {
        const l = span[0] * (span[1] / span[0]) ** (k / 200);
        if (!(n2(l / 1e3) > 1)) {
          e.push(`index: n\xB2 \u2264 1 at ${l.toFixed(0)} nm`);
          break;
        }
      }
    }
  } else e.push("index.type: taylor, n_table or sellmeier");
  if (!(isNum3(x.d_eff_pm_per_V) && x.d_eff_pm_per_V >= 0)) e.push("d_eff_pm_per_V: \u2265 0");
  if (!(isNum3(x.n2_m2_per_W) && x.n2_m2_per_W >= 0)) e.push("n2_m2_per_W: \u2265 0");
  if (x.third_harmonic !== void 0 && typeof x.third_harmonic !== "boolean") e.push("third_harmonic: true or false");
  if (!Array.isArray(x.sources) || x.sources.length === 0) e.push("sources: at least one source");
  else x.sources.forEach((s, i) => {
    if (!isObj2(s)) {
      e.push(`sources[${i}]: not an object`);
      return;
    }
    if (typeof s.citation !== "string" || !s.citation) e.push(`sources[${i}].citation: required`);
    if (typeof s.what_it_supports !== "string" || !s.what_it_supports) e.push(`sources[${i}].what_it_supports: required`);
    if (typeof s.verified !== "boolean") e.push(`sources[${i}].verified: boolean required`);
    if (!(s.checked_on === null || typeof s.checked_on === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.checked_on))) e.push(`sources[${i}].checked_on: null or YYYY-MM-DD`);
    if (s.verified === true && s.checked_on === null) e.push(`sources[${i}]: verified sources need checked_on`);
    if (s.assumption !== void 0 && s.assumption !== true) e.push(`sources[${i}].assumption: true, or left out`);
    if (s.assumption === true && s.verified === true) e.push(`sources[${i}]: an assumption has no source to verify`);
    if (s.doi !== void 0 && !(typeof s.doi === "string" && /^10\.\d{4,9}\/\S+$/.test(s.doi))) e.push(`sources[${i}].doi: not a DOI`);
  });
  return e;
}
var polyAt = (c2, T) => c2.reduceRight((acc, v) => acc * T + v, 0);
function sellmeierN2(d) {
  const T = d.temperature_K, A = polyAt(d.a, T);
  const terms2 = d.terms.map((t) => [polyAt(t.b, T), polyAt(t.c_um2, T)]);
  return (l) => {
    const l2 = l * l;
    let n2 = A;
    for (const [b, c2] of terms2) n2 += b / (l2 - c2);
    return n2;
  };
}
function crystalBeta(rec) {
  const d = rec.index;
  if (d.type === "taylor") {
    const wr = omegaFromWavelengthNm(d.wavelength_nm);
    const fact = (k) => {
      let f = 1;
      for (let i = 2; i <= k; i++) f *= i;
      return f;
    };
    const c2 = d.betas_ps_k_per_m.map((b, i) => b / fact(i + 2));
    return (w) => {
      const x = w - wr;
      let acc = 0;
      for (let j = c2.length - 1; j >= 0; j--) acc = acc * x + c2[j];
      return d.n_phase * wr / C_M_PS + d.n_group / C_M_PS * x + acc * x * x;
    };
  }
  if (d.type === "sellmeier") {
    const n2 = sellmeierN2(d);
    return (w) => Math.sqrt(n2(2 * Math.PI * C_NM_PS / w / 1e3)) * w / C_M_PS;
  }
  const pts = d.wavelength_nm.map((l, i) => [2 * Math.PI * C_NM_PS / l, d.n[i]]).sort((p, q2) => p[0] - q2[0]);
  const s = cubicSpline(pts.map((p) => p[0]), pts.map((p) => p[1]));
  return (w) => s.evalAt(w).y * w / C_M_PS;
}
function resolveCrystal(record, pumpNm) {
  const errors = validateCrystalRecord(record);
  if (errors.length) throw new RangeError(`crystal ${record.id}: ${errors.join("; ")}`);
  const w0 = omegaFromWavelengthNm(pumpNm);
  const beta = crystalBeta(record);
  const [lo, hi] = record.valid_range_nm;
  const [mlo, mhi] = record.model_range_nm ?? record.valid_range_nm;
  const curve = curveFromBeta(beta, w0, [omegaFromWavelengthNm(mhi), omegaFromWavelengthNm(mlo)]);
  return {
    record,
    beta,
    curve,
    n0: beta(w0) * C_M_PS / w0,
    dEff: record.d_eff_pm_per_V * 1e-12,
    n2: record.n2_m2_per_W,
    thg: record.third_harmonic ?? true,
    validRangeNm: [lo, hi],
    modelRangeNm: [mlo, mhi],
    verified: isVerified(record),
    raman: null,
    shockTimePs: null,
    alphaPerM: 0,
    mode: null
  };
}

// ../../packages/engine/src/sha256.ts
var K = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
function sha256Hex(data) {
  const h2 = new Uint32Array([1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225]);
  const len = data.length;
  const total = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(data);
  buf[len] = 128;
  const view = new DataView(buf.buffer);
  view.setUint32(total - 8, Math.floor(len / 536870912), false);
  view.setUint32(total - 4, len * 8 >>> 0, false);
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + 4 * i, false);
    for (let i = 16; i < 64; i++) {
      const a2 = w[i - 15], b2 = w[i - 2];
      const s0 = (a2 >>> 7 | a2 << 25) ^ (a2 >>> 18 | a2 << 14) ^ a2 >>> 3;
      const s1 = (b2 >>> 17 | b2 << 15) ^ (b2 >>> 19 | b2 << 13) ^ b2 >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
    }
    let [a, b, c2, d, e, f, g, hh] = h2;
    for (let i = 0; i < 64; i++) {
      const S1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
      const ch = e & f ^ ~e & g;
      const t1 = hh + S1 + ch + K[i] + w[i] >>> 0;
      const S0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
      const maj = a & b ^ a & c2 ^ b & c2;
      const t2 = S0 + maj >>> 0;
      hh = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c2;
      c2 = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    h2[0] = h2[0] + a >>> 0;
    h2[1] = h2[1] + b >>> 0;
    h2[2] = h2[2] + c2 >>> 0;
    h2[3] = h2[3] + d >>> 0;
    h2[4] = h2[4] + e >>> 0;
    h2[5] = h2[5] + f >>> 0;
    h2[6] = h2[6] + g >>> 0;
    h2[7] = h2[7] + hh >>> 0;
  }
  return Array.from(h2, (x) => x.toString(16).padStart(8, "0")).join("");
}
function sha256Float64(...arrays) {
  const n = arrays.reduce((s, a) => s + a.length, 0);
  const bytes = new Uint8Array(8 * n);
  const view = new DataView(bytes.buffer);
  let off = 0;
  for (const a of arrays) for (let i = 0; i < a.length; i++, off += 8) view.setFloat64(off, a[i], true);
  return sha256Hex(bytes);
}

// ../../packages/engine/src/loss.ts
var MAX_LOSS_POINTS = 64;
function readLossTable(x) {
  const isList2 = (v) => Array.isArray(v) && v.every((n) => typeof n === "number" && Number.isFinite(n));
  const t = x;
  if (typeof t !== "object" || t === null || !isList2(t.wavelength_nm) || !isList2(t.loss_dB_per_m)) return { problem: "{ wavelength_nm: [...], loss_dB_per_m: [...] }" };
  const l = t.wavelength_nm, a = t.loss_dB_per_m;
  if (l.length !== a.length) return { problem: "one loss for each wavelength" };
  if (l.length < 2 || l.length > MAX_LOSS_POINTS) return { problem: `2 to ${MAX_LOSS_POINTS} points` };
  if (l.some((v) => v < 50 || v > 1e5)) return { problem: "wavelengths of 50 nm to 100 \xB5m" };
  if (a.some((v) => v < 0 || v > 1e9)) return { problem: "losses of 0 to 1e9 dB/m" };
  const order = l.map((_, i) => i).sort((i, j) => l[i] - l[j]);
  if (order.some((i, k) => k > 0 && l[i] === l[order[k - 1]])) return { problem: "each wavelength once" };
  return { table: { wavelength_nm: order.map((i) => l[i]), loss_dB_per_m: order.map((i) => a[i]) } };
}
function lossAt(t, nm3) {
  const l = t.wavelength_nm, a = t.loss_dB_per_m, last = l.length - 1;
  if (!(nm3 > l[0])) return a[0];
  if (nm3 >= l[last]) return a[last];
  let k = 0;
  while (nm3 >= l[k + 1]) k++;
  return a[k] + (a[k + 1] - a[k]) * (nm3 - l[k]) / (l[k + 1] - l[k]);
}
function alphaOf(t, omega) {
  return lossAt(t, omega > 0 ? 2 * Math.PI * C_NM_PS / omega : Infinity) * Math.LN10 / 10;
}
function lossOnGrid(grid, t) {
  return Float64Array.from(grid.w, (w) => alphaOf(t, w));
}

// ../../packages/engine/src/measured-pulse.ts
var MAX_PULSE_POINTS = 512;
var MIN_PULSE_POINTS = 8;
var wrap = (p) => Math.abs(p) > 3.1416 ? p - 2 * Math.PI * Math.round(p / (2 * Math.PI)) : p;
var digits = (x, n) => Number(x.toPrecision(n));
var decimals = (x, n) => Number(x.toFixed(n)) || 0;
function readMeasuredPulse(x) {
  const isList2 = (v) => Array.isArray(v) && v.every((n2) => typeof n2 === "number" && Number.isFinite(n2));
  const m = x;
  if (typeof m !== "object" || m === null || !isList2(m.power) || m.phase_rad !== void 0 && !isList2(m.phase_rad)) return { problem: "{ step_fs, power: [...], phase_rad?: [...], start_fs? }" };
  const n = m.power.length, step = m.step_fs;
  if (n < MIN_PULSE_POINTS || n > MAX_PULSE_POINTS) return { problem: `${MIN_PULSE_POINTS} to ${MAX_PULSE_POINTS} points` };
  if (m.phase_rad && m.phase_rad.length !== n) return { problem: "one phase for each power" };
  if (!(typeof step === "number" && step >= 0.01 && step <= 1e5)) return { problem: "step_fs of 0.01 to 100 000" };
  if (m.start_fs !== void 0 && !(typeof m.start_fs === "number" && Math.abs(m.start_fs) <= 1e8)) return { problem: "start_fs as a number" };
  if (m.phase_assumed !== void 0 && typeof m.phase_assumed !== "boolean") return { problem: "phase_assumed as true or false" };
  if (m.power.some((v) => v < 0)) return { problem: "powers of 0 or more" };
  const top = m.power.reduce((a, b) => Math.max(a, b), 0);
  if (!(top > 0)) return { problem: "a power above 0" };
  const power = m.power.map((v) => {
    const p = v / top;
    return digits(p, p > 1e-3 ? 5 : 3);
  });
  const phase = m.phase_rad?.map((v, i) => power[i] === 0 ? 0 : decimals(wrap(v), power[i] > 1e-4 ? 4 : 3));
  return {
    pulse: {
      start_fs: decimals(m.start_fs ?? -(n - 1) * step / 2, 6),
      step_fs: digits(step, 10),
      power,
      ...phase ? { phase_rad: phase } : {},
      ...!m.phase_rad || m.phase_assumed ? { phase_assumed: true } : {}
    }
  };
}
function pointsOf(m) {
  const n = m.power.length, re = new Float64Array(n), im = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const a = Math.sqrt(m.power[j]), ph = m.phase_rad?.[j] ?? 0;
    re[j] = a * Math.cos(ph);
    im[j] = a * Math.sin(ph);
  }
  return { re, im };
}
function pointsSpectrum(re, im, t0, h2, omega, outRe, outIm) {
  const n = re.length, edge = Math.PI / h2;
  for (let k = 0; k < omega.length; k++) {
    const w = omega[k];
    if (!(Math.abs(w) < edge)) {
      outRe[k] = 0;
      outIm[k] = 0;
      continue;
    }
    const c2 = Math.cos(w * h2), s = Math.sin(w * h2);
    let x = 0, y = 0;
    for (let j = n - 1; j >= 0; j--) {
      const t = x * c2 - y * s + re[j];
      y = x * s + y * c2 + im[j];
      x = t;
    }
    const c0 = h2 * Math.cos(w * t0), s0 = h2 * Math.sin(w * t0);
    outRe[k] = x * c0 - y * s0;
    outIm[k] = x * s0 + y * c0;
  }
}
function measuredField(grid, m, peakPowerW) {
  const { re, im } = pointsOf(m), spec = createBatch(grid.n, 1);
  pointsSpectrum(re, im, m.start_fs * 1e-3, m.step_fs * 1e-3, grid.omega, spec.re, spec.im);
  const scale = Math.sqrt(peakPowerW / measurePulse(m).peak) / grid.window;
  for (let k = 0; k < grid.n; k++) {
    const s = k & 1 ? -scale : scale;
    spec.re[k] *= s;
    spec.im[k] *= s;
  }
  return toTime(spec);
}
var cache2 = /* @__PURE__ */ new WeakMap();
function measurePulse(m) {
  const known = cache2.get(m);
  if (known) return known;
  const { re, im } = pointsOf(m), n = re.length, h2 = m.step_fs * 1e-3, t0 = m.start_fs * 1e-3, OVER = 16;
  const size = 2 ** Math.ceil(Math.log2(2 * n)), fft = createFft(size), sr = new Float64Array(size), si = new Float64Array(size);
  const lead = size - n >> 1;
  sr.set(re, lead);
  si.set(im, lead);
  fft.inverse(sr, si);
  const dw = 2 * Math.PI / (size * h2), offset = (k) => (k < size / 2 ? k : k - size) * dw;
  let top = 0, sum = 0, mean = 0;
  for (let k = 0; k < size; k++) {
    const p2 = sr[k] ** 2 + si[k] ** 2;
    top = Math.max(top, p2);
    sum += p2;
    mean += p2 * offset(k);
  }
  mean /= sum;
  let lo = 0, hi = 0, rms = 0;
  for (let k = 0; k < size; k++) {
    const p2 = sr[k] ** 2 + si[k] ** 2, w = offset(k);
    rms += p2 * (w - mean) ** 2;
    if (p2 >= 1e-6 * top) {
      lo = Math.min(lo, w - dw);
      hi = Math.max(hi, w + dw);
    }
  }
  let edge = 0;
  for (let k = size / 2 - 2; k <= size / 2 + 1; k++) edge = Math.max(edge, sr[k] ** 2 + si[k] ** 2);
  const big = size * OVER, fr = new Float64Array(big), fi = new Float64Array(big);
  for (let k = 0; k < size; k++) {
    const j = k < size / 2 ? k : big - size + k;
    fr[j] = sr[k];
    fi[j] = si[k];
  }
  createFft(big).forward(fr, fi);
  const p = new Float64Array(big);
  let at = 0;
  for (let j = 0; j < big; j++) {
    p[j] = fr[j] ** 2 + fi[j] ** 2;
    if (p[j] > p[at]) at = j;
  }
  const a = p[(at + big - 1) % big], b = p[at], c2 = p[(at + 1) % big], bend = a - 2 * b + c2;
  const peak = bend < 0 ? b - (a - c2) ** 2 / (8 * bend) : b;
  let first = 0, last = big - 1;
  while (p[first] < peak / 2 && first < at) first++;
  while (p[last] < peak / 2 && last > at) last--;
  const cross = (i, j) => i + (peak / 2 - p[i]) / (p[j] - p[i]) * (j - i);
  const fine = h2 / OVER;
  const from = first > 0 && first < at ? cross(first - 1, first) : first, to = last < big - 1 && last > at ? cross(last + 1, last) : last;
  const fwhmPs = Math.max((to - from) * fine, fine);
  let energy2 = 0;
  for (let j = 0; j < n; j++) energy2 += (re[j] ** 2 + im[j] ** 2) * h2;
  let s0 = 0, s1 = 0, s2 = 0, d0 = 0, d12 = 0;
  for (let j = 1; j < big; j++) {
    const w = Math.sqrt(p[j] * p[j - 1]);
    if (w < 1e-4 * peak) continue;
    const t = (j - 0.5) * fine, d = -Math.atan2(fi[j] * fr[j - 1] - fr[j] * fi[j - 1], fr[j] * fr[j - 1] + fi[j] * fi[j - 1]) / fine;
    s0 += w;
    s1 += w * t;
    s2 += w * t * t;
    d0 += w * d;
    d12 += w * d * t;
  }
  const var0 = s0 * s2 - s1 * s1;
  const out = {
    peak,
    fwhmPs,
    durationPs: energy2 / peak,
    bandEdges: [lo, hi],
    meanOffset: mean,
    rmsOffset: Math.sqrt(rms / sum),
    edgeDensity: edge / top,
    chirpAcross: var0 > 0 ? (s0 * d12 - s1 * d0) / var0 * fwhmPs : 0,
    reachPs: Math.max(Math.abs(t0), Math.abs(t0 + (n - 1) * h2))
  };
  cache2.set(m, out);
  return out;
}

// ../../packages/engine/src/request.ts
var REQUEST_VERSION = 1;
var MAX_REQUEST_CHARS = 12e3;
var MAX_POWER_RMS_PERCENT = 20;
var MAX_SEED = 1e15;
var REQUEST_LIMITS = {
  length_m: [1e-12, 1e5],
  wavelength_m: [1e-7, 2e-5],
  fwhm_s: [1e-15, 1e-9],
  /** Given, or worked out from the energy. */
  peak_power_W: [1e-15, 1e12],
  chirp: [-1e3, 1e3],
  shock_time_fs: [1e-6, 100],
  /** The pitch and the core radius. */
  geometry_um: [1e-3, 1e3],
  spot_radius_m: [1e-6, 0.01],
  qpm_period_m: [1e-7, 0.01],
  duty: [1e-3, 0.999],
  window_s: [1e-15, 1e-6],
  tol: [1e-14, 1e-6],
  tol_preview: [1e-14, 0.01]
};
var isNum4 = (x) => typeof x === "number" && Number.isFinite(x);
var inRange = (x, [lo, hi]) => isNum4(x) && x >= lo - 1e-9 * Math.abs(lo) && x <= hi + 1e-9 * Math.abs(hi);
var isObj3 = (x) => typeof x === "object" && x !== null && !Array.isArray(x);
function normalizeRequest(x) {
  const e = [];
  if (!isObj3(x)) throw new RangeError("request: not an object");
  if (x.version !== void 0 && x.version !== REQUEST_VERSION) e.push(`version: ${REQUEST_VERSION}`);
  const f = isObj3(x.fibre) ? x.fibre : {};
  const p = isObj3(x.pulse) ? x.pulse : {};
  const n = isObj3(x.numerics) ? x.numerics : {};
  if (typeof f.id !== "string" || !f.id) e.push("fibre.id: required");
  if (!inRange(f.length_m, REQUEST_LIMITS.length_m)) e.push("fibre.length_m: 1 pm to 100 km");
  let own;
  if (f.own !== void 0) {
    if (f.id !== OWN_FIBRE_ID) e.push(`fibre.own: needs fibre.id "${OWN_FIBRE_ID}"`);
    const t = readOwnFibre(f.own);
    if ("problems" in t) e.push(...t.problems.map((q2) => `fibre.own: ${q2}`));
    else own = t.own;
  } else if (f.id === OWN_FIBRE_ID) e.push(`fibre.own: required with fibre.id "${OWN_FIBRE_ID}"`);
  let params;
  if (f.params !== void 0) {
    if (!isObj3(f.params)) e.push("fibre.params: object");
    else {
      params = {};
      for (const k of ["pitch_um", "d_over_pitch", "core_radius_um", "na"]) {
        const v = f.params[k];
        if (v === void 0) continue;
        if (k === "pitch_um" || k === "core_radius_um" ? !inRange(v, REQUEST_LIMITS.geometry_um) : !(isNum4(v) && v > 0 && v < 1)) e.push(`fibre.params.${k}: ${k.endsWith("_um") ? "0.001 to 1000 \xB5m" : "between 0 and 1"}`);
        else params[k] = v;
      }
      if (Object.keys(params).length === 0) params = void 0;
    }
  }
  if (f.raman !== void 0 && !["blowwood", "linagrawal", "hollenbeck", "none"].includes(f.raman)) e.push("fibre.raman: blowwood, linagrawal, hollenbeck or none");
  if (f.aeff_dispersion !== void 0 && typeof f.aeff_dispersion !== "boolean" && f.aeff_dispersion !== "continued") e.push("fibre.aeff_dispersion: true or false");
  if (f.shock_time_fs !== void 0 && f.shock_time_fs !== null && !inRange(f.shock_time_fs, REQUEST_LIMITS.shock_time_fs)) e.push("fibre.shock_time_fs: 1e-6 to 100 fs, or null for 1/\u03C90");
  let loss;
  if (f.loss_table !== void 0) {
    const t = readLossTable(f.loss_table);
    if ("problem" in t) e.push(`fibre.loss_table: ${t.problem}`);
    else loss = t.table;
  }
  let slab;
  if (f.slab !== void 0) {
    const sl = f.slab;
    if (!isObj3(sl)) e.push("fibre.slab: { spot_radius_m, qpm_period_m?, duty? }");
    else {
      const ok0 = e.length;
      if (!inRange(sl.spot_radius_m, REQUEST_LIMITS.spot_radius_m)) e.push("fibre.slab.spot_radius_m: 1 \xB5m to 10 mm");
      if (sl.qpm_period_m !== void 0 && !inRange(sl.qpm_period_m, REQUEST_LIMITS.qpm_period_m)) e.push("fibre.slab.qpm_period_m: 100 nm to 10 mm");
      if (sl.duty !== void 0 && !inRange(sl.duty, REQUEST_LIMITS.duty)) e.push("fibre.slab.duty: 0.001 to 0.999");
      if (sl.duty !== void 0 && sl.qpm_period_m === void 0) e.push("fibre.slab.duty: needs qpm_period_m");
      if (e.length === ok0) {
        slab = {
          spot_radius_m: sl.spot_radius_m,
          ...sl.qpm_period_m !== void 0 ? { qpm_period_m: sl.qpm_period_m } : {},
          ...sl.duty !== void 0 ? { duty: sl.duty } : {}
        };
      }
    }
  }
  let measured, modulation, fwhm = p.fwhm_s;
  if (p.shape !== "modulated-cw" && p.modulation !== void 0) e.push('pulse.modulation: needs pulse.shape "modulated-cw"');
  if (p.shape === "measured") {
    const m = readMeasuredPulse(p.measured);
    if ("problem" in m) e.push(`pulse.measured: ${m.problem}`);
    else {
      measured = m.pulse;
      fwhm = Number((measurePulse(measured).fwhmPs * 1e-12).toPrecision(6));
    }
    if (p.chirp) e.push("pulse.chirp: for a formula pulse; a measured pulse's phase holds its chirp");
  } else if (p.shape === "modulated-cw") {
    const m = isObj3(p.modulation) ? p.modulation : {};
    if (!isNum4(m.offset_Hz) || !inRange(Math.abs(m.offset_Hz), MODULATION_LIMITS.offset_Hz)) e.push("pulse.modulation.offset_Hz: 1 GHz to 100 THz, negative for a sideband to the red");
    else if (!inRange(m.amplitude, MODULATION_LIMITS.amplitude)) e.push("pulse.modulation.amplitude: 1e-6 to 1, of the pump's");
    else {
      modulation = { offset_Hz: m.offset_Hz, amplitude: m.amplitude };
      fwhm = Number((beatPeriodPs(modulation) * 5e-13).toPrecision(6));
    }
    if (p.chirp) e.push("pulse.chirp: for a pulse; a modulated wave has none");
    if (p.measured !== void 0) e.push('pulse.measured: needs pulse.shape "measured"');
    if (p.energy_J !== void 0) e.push("pulse.energy_J: a continuous wave has no energy of its own; give peak_power_W, the pump's power");
  } else if (p.shape !== "sech" && p.shape !== "gaussian") e.push("pulse.shape: sech, gaussian, measured or modulated-cw");
  else if (p.measured !== void 0) e.push('pulse.measured: needs pulse.shape "measured"');
  if (!inRange(p.wavelength_m, REQUEST_LIMITS.wavelength_m)) e.push("pulse.wavelength_m: 100 nm to 20 \xB5m");
  const fwhmOk = inRange(fwhm, REQUEST_LIMITS.fwhm_s);
  if ((measured || modulation || p.shape !== "measured" && p.shape !== "modulated-cw") && !fwhmOk) e.push("pulse.fwhm_s: 1 fs to 1 ns");
  const hasP = p.peak_power_W !== void 0, hasE = p.energy_J !== void 0;
  if (p.shape === "modulated-cw" ? !hasP && !hasE : hasP === hasE) e.push(p.shape === "modulated-cw" ? "pulse.peak_power_W: required, the pump's power" : "pulse: exactly one of peak_power_W and energy_J");
  if (hasP && !inRange(p.peak_power_W, REQUEST_LIMITS.peak_power_W)) e.push("pulse.peak_power_W: 1 fW to 1 TW");
  if (hasE && !(isNum4(p.energy_J) && p.energy_J > 0)) e.push("pulse.energy_J: more than 0, for a peak power of 1 fW to 1 TW");
  else if (hasE && fwhmOk && (measured || p.shape === "sech" || p.shape === "gaussian")) {
    const peak = p.energy_J * 1e12 / energyPerPeakPs({ shape: p.shape, wavelength_m: 1, fwhm_s: fwhm, ...measured ? { measured } : {} });
    if (!inRange(peak, REQUEST_LIMITS.peak_power_W)) e.push(`pulse.energy_J: this pulse's peak power would be ${peak > 1 ? "over" : "under"} the range that can run, 1 fW to 1 TW`);
  }
  if (p.chirp !== void 0 && !inRange(p.chirp, REQUEST_LIMITS.chirp)) e.push("pulse.chirp: |C| \u2264 1000");
  const preset = n.preset ?? "standard";
  if (!["preview", "standard", "accurate"].includes(preset)) e.push("numerics.preset: preview, standard or accurate");
  const frame = n.frame ?? "centred";
  if (frame !== "centred" && frame !== "auto") e.push("numerics.frame: centred or auto");
  let grid;
  if (n.grid !== void 0) {
    const g = n.grid;
    if (!isObj3(g) || !(isNum4(g.n) && Number.isInteger(g.n) && g.n >= 256 && g.n <= 2 ** 18 && (g.n & g.n - 1) === 0) || !inRange(g.window_s, REQUEST_LIMITS.window_s)) e.push("numerics.grid: { n: power of two 256 to 2^18, window_s: 1e-15 to 1e-6 }");
    else grid = { n: g.n, window_s: g.window_s };
  }
  if (n.tol !== void 0 && !inRange(n.tol, preset === "preview" ? REQUEST_LIMITS.tol_preview : REQUEST_LIMITS.tol)) e.push("numerics.tol: 1e-14 to 1e-6, on preview to 1e-2 (SPEC \xA72.2)");
  const save = n.save_planes ?? 200;
  if (!(isNum4(save) && Number.isInteger(save) && save >= 1 && save <= 2e3)) e.push("numerics.save_planes: 1 to 2000");
  let noise;
  if (x.noise !== void 0 && x.noise !== null) {
    const z = x.noise;
    if (!isObj3(z) || z.model !== "one-photon" && z.model !== "half-photon" || !(isNum4(z.seed) && Number.isInteger(z.seed) && z.seed >= 0 && z.seed <= MAX_SEED)) e.push("noise: { model: one-photon or half-photon, seed: integer from 0 to 1e15 }");
    else if (z.power_rms_percent !== void 0 && !(isNum4(z.power_rms_percent) && z.power_rms_percent >= 0 && z.power_rms_percent <= MAX_POWER_RMS_PERCENT)) e.push(`noise.power_rms_percent: 0 to ${MAX_POWER_RMS_PERCENT}`);
    else noise = { model: z.model, seed: z.seed, ...z.power_rms_percent ? { power_rms_percent: z.power_rms_percent } : {} };
  }
  if (e.length) throw new RangeError(`request: ${e.join("; ")}`);
  const out = {
    version: REQUEST_VERSION,
    fibre: {
      id: f.id,
      length_m: f.length_m,
      ...own ? { own } : {},
      ...params ? { params } : {},
      ...f.raman ? { raman: f.raman } : {},
      // Only `true` is kept, so every request without it keeps its canonical form (and permalink and hash).
      ...f.aeff_dispersion === true || f.aeff_dispersion === "continued" ? { aeff_dispersion: true } : {},
      // Kept only when given, likewise.
      ...f.shock_time_fs !== void 0 ? { shock_time_fs: f.shock_time_fs } : {},
      ...loss ? { loss_table: loss } : {},
      ...slab ? { slab } : {}
    },
    pulse: {
      shape: p.shape,
      wavelength_m: p.wavelength_m,
      fwhm_s: fwhm,
      ...hasP ? { peak_power_W: p.peak_power_W } : { energy_J: p.energy_J },
      ...p.chirp ? { chirp: p.chirp } : {},
      ...measured ? { measured } : {},
      ...modulation ? { modulation } : {}
    },
    numerics: { preset, frame, ...grid ? { grid } : {}, ...n.tol !== void 0 ? { tol: n.tol } : {}, save_planes: save },
    ...noise ? { noise } : {}
  };
  if (measured || own) {
    const chars = Math.ceil(utf8Encode(canonicalJson(out)).length * 4 / 3);
    if (chars > MAX_REQUEST_CHARS) throw new RangeError(`request: ${[...own ? ["fibre.own"] : [], ...measured ? ["pulse.measured"] : []].join(" and ")}: the run's link would take ${chars} characters, at most ${MAX_REQUEST_CHARS}; use fewer points`);
  }
  return out;
}
function canonicalJson(x) {
  if (Array.isArray(x)) return `[${x.map(canonicalJson).join(",")}]`;
  if (isObj3(x)) return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(x[k])}`).join(",")}}`;
  return JSON.stringify(x);
}
var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function utf8Encode(text) {
  const out = [];
  for (const ch of text) {
    const c2 = ch.codePointAt(0);
    if (c2 < 128) out.push(c2);
    else if (c2 < 2048) out.push(192 | c2 >> 6, 128 | c2 & 63);
    else if (c2 < 65536) out.push(224 | c2 >> 12, 128 | c2 >> 6 & 63, 128 | c2 & 63);
    else out.push(240 | c2 >> 18, 128 | c2 >> 12 & 63, 128 | c2 >> 6 & 63, 128 | c2 & 63);
  }
  return Uint8Array.from(out);
}
function utf8Decode(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i];
    let c2, len;
    if (b < 128) {
      c2 = b;
      len = 1;
    } else if (b >= 240) {
      c2 = b & 7;
      len = 4;
    } else if (b >= 224) {
      c2 = b & 15;
      len = 3;
    } else {
      c2 = b & 31;
      len = 2;
    }
    for (let k = 1; k < len; k++) c2 = c2 << 6 | bytes[i + k] & 63;
    s += String.fromCodePoint(c2);
    i += len;
  }
  return s;
}
function toBase64Url(text) {
  const bytes = utf8Encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b = bytes[i] << 16 | (bytes[i + 1] ?? 0) << 8 | (bytes[i + 2] ?? 0);
    const chars = i + 2 < bytes.length ? 4 : i + 1 < bytes.length ? 3 : 2;
    for (let c2 = 0; c2 < chars; c2++) out += B64[b >> 18 - 6 * c2 & 63];
  }
  return out;
}
function fromBase64Url(s) {
  const bytes = [];
  let acc = 0, bits = 0;
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new RangeError("request: not base64url");
    acc = acc << 6 | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push(acc >> bits & 255);
    }
  }
  return utf8Decode(new Uint8Array(bytes));
}
function encodeRequest(r) {
  return toBase64Url(canonicalJson(normalizeRequest(r)));
}
function decodeRequest(s) {
  return normalizeRequest(JSON.parse(fromBase64Url(s)));
}
function energyPerPeakPs(p) {
  if (p.modulation) return (1 + p.modulation.amplitude ** 2) * beatPeriodPs(p.modulation);
  if (p.measured) return measurePulse(p.measured).durationPs;
  const t0 = p.fwhm_s * 1e12 / (p.shape === "sech" ? SECH_FWHM_FACTOR : GAUSS_FWHM_FACTOR);
  return p.shape === "sech" ? 2 * t0 : Math.sqrt(Math.PI) * t0;
}
function measuredNote(m) {
  return `Measured pulse: these scales are those of a sech\xB2 pulse of its FWHM and peak power${m.phase_rad && !m.phase_assumed ? "; its phase is in the run, not in them" : ""}.${m.phase_assumed ? " Its phase was not measured: the run takes it as flat." : ""}`;
}
function launchedPulse(p, scales) {
  const { t0Ps, peakPowerW } = scales;
  if (p.modulation) return { shape: "modulated-cw", t0Ps, peakPowerW, periodPs: beatPeriodPs(p.modulation), amplitude: p.modulation.amplitude };
  if (!p.measured) return { shape: p.shape, t0Ps, peakPowerW };
  const m = measurePulse(p.measured);
  return { shape: "measured", t0Ps, peakPowerW, half60: Math.max(-m.bandEdges[0], m.bandEdges[1]), reachPs: m.reachPs };
}
function modulatedScales(fibre, m, p0, lengthM) {
  const b2 = fibre.curve.beta2(fibre.curve.omega0), g = fibre.gamma, lnl = 1 / (g * p0);
  const s = breatherScales(m, p0, b2, g), ghz = (thz) => Math.abs(thz) < 1 ? `${Number((Math.abs(thz) * 1e3).toPrecision(3))} GHz` : `${Number(Math.abs(thz).toPrecision(3))} THz`;
  const wave = `A continuous wave with a sideband ${ghz(s.offsetTHz)} to the ${s.offsetTHz < 0 ? "red" : "blue"}`;
  let regime;
  if (b2 === 0) regime = `${wave}, at the zero-dispersion wavelength (\u03B22 = 0): four-wave mixing adds more sidebands.`;
  else if (b2 > 0) regime = `${wave}, in normal dispersion: there is no modulation instability; four-wave mixing adds more sidebands.`;
  else if (s.breatherPeakW === null) regime = `${wave}, outside the gain band of modulation instability, which ends at ${ghz(s.cutoffTHz)}: it does not grow.`;
  else {
    regime = `${wave}, inside the gain band of modulation instability, which ends at ${ghz(s.cutoffTHz)}: the sideband grows and the wave gathers into a train of short pulses, one every ${Number(s.periodPs.toPrecision(3))} ps. Without loss, the breather of this frequency that grows from a very weak sideband peaks at ${(s.breatherPeakW / p0).toFixed(1)} times the pump's power (9 at the limit, the Peregrine soliton); a stronger sideband can take it higher.` + (lengthM < 1 / s.gainPerM ? " This fibre is too short for it to form." : "");
  }
  return {
    t0Ps: b2 === 0 ? s.periodPs / (2 * Math.PI) : Math.sqrt(Math.abs(b2) * lnl),
    peakPowerW: p0,
    energyPJ: s.averagePowerW * s.periodPs,
    beta2: b2,
    gamma: g,
    soliton: b2 < 0,
    N: 1,
    ldM: lnl,
    lnlM: lnl,
    lfissM: lnl,
    firstSolitonPeakW: null,
    firstSolitonT0Fs: null,
    dispersiveWaveNm: null,
    miFrequencyTHz: s.cutoffTHz === null ? null : s.cutoffTHz / Math.SQRT2,
    miGainPerM: b2 < 0 ? 2 * g * p0 : null,
    regime,
    breather: s
  };
}
function analyseScales(fibre, r) {
  const p = r.pulse;
  if (p.modulation) return modulatedScales(fibre, p.modulation, p.peak_power_W, r.fibre.length_m);
  const f = p.shape === "gaussian" ? GAUSS_FWHM_FACTOR : SECH_FWHM_FACTOR;
  const t0 = p.fwhm_s * 1e12 / f;
  const norm = energyPerPeakPs(p);
  const p0 = p.peak_power_W ?? p.energy_J * 1e12 / norm;
  const b2 = fibre.curve.beta2(fibre.curve.omega0), g = fibre.gamma;
  const ld = t0 * t0 / Math.abs(b2), lnl = 1 / (g * p0);
  const N = Math.sqrt(ld / lnl);
  const soliton = b2 < 0;
  const ps = soliton && N >= 1 ? p0 * (2 * N - 1) ** 2 / (N * N) : null;
  const ts = soliton && N >= 1 ? t0 / (2 * N - 1) * 1e3 : null;
  const dwList = ps ? phaseMatchedNm(fibre.curve, g * ps / 2) : [];
  const dw = dwList.length ? dwList[0] : null;
  const wMI = soliton ? Math.sqrt(2 * g * p0 / Math.abs(b2)) : null;
  const L = r.fibre.length_m;
  let regime;
  if (b2 === 0) regime = "The pump is at the zero-dispersion wavelength (\u03B22 = 0), so L_D and N have no value here: self-phase modulation broadens the pulse, and third-order dispersion shapes it.";
  else if (!soliton) regime = `Normal dispersion: self-phase modulation and wave breaking give smooth, coherent broadening (N = ${N.toFixed(1)}).`;
  else if (N < 1.5) regime = `A fundamental soliton (N = ${N.toFixed(2)}): it keeps its shape${fibre.raman ? " and drifts to the red by the Raman effect" : ""}.`;
  else if (N <= 16) regime = `Soliton fission (N = ${N.toFixed(1)}): the pulse compresses, splits after L_fiss = ${(ld / N * 100).toPrecision(2)} cm into solitons that shift to the red, and sheds dispersive waves to the blue.${L < ld / N ? " The fibre ends before fission." : ""}`;
  else regime = `Noise-driven modulation instability (N = ${N.toFixed(0)} > 16): the spectrum broadens from noise and is not coherent shot to shot.`;
  if (p.measured) regime += ` ${measuredNote(p.measured)}`;
  return {
    t0Ps: t0,
    peakPowerW: p0,
    energyPJ: p0 * norm,
    beta2: b2,
    gamma: g,
    soliton,
    N,
    ldM: ld,
    lnlM: lnl,
    lfissM: ld / N,
    firstSolitonPeakW: ps,
    firstSolitonT0Fs: ts,
    dispersiveWaveNm: dw,
    miFrequencyTHz: wMI === null ? null : wMI / (2 * Math.PI),
    miGainPerM: soliton ? 2 * g * p0 : null,
    regime
  };
}
function applyParams(record, r) {
  const prm = r.fibre.params;
  let out = record;
  if (prm) {
    const d = { ...record.dispersion };
    if (d.type === "pcf_saitoh_koshiba") {
      if (prm.pitch_um) d.pitch_um = prm.pitch_um;
      if (prm.d_over_pitch) d.d_over_pitch = prm.d_over_pitch;
    }
    if (d.type === "step_index") {
      if (prm.core_radius_um) d.core_radius_um = prm.core_radius_um;
      if (prm.na && d.core === void 0) d.na = prm.na;
    }
    out = { ...record, dispersion: d };
  }
  if (r.fibre.raman) out = { ...out, raman: r.fibre.raman === "none" ? null : r.fibre.raman };
  return out;
}
function geometryOf(d) {
  if (d.type === "pcf_saitoh_koshiba") return ["pitch_um", "d_over_pitch"];
  if (d.type === "step_index") return d.core !== void 0 ? ["core_radius_um"] : ["core_radius_um", "na"];
  return [];
}
function unusedGeometry(record, r) {
  const own = geometryOf(record.dispersion), unused = Object.keys(r.fibre.params ?? {}).filter((k) => !own.includes(k));
  if (!unused.length) return null;
  return `${unused.map((k) => `fibre.params.${k}`).join(" and ")} ${unused.length > 1 ? "have" : "has"} no effect on ${record.id}: ${own.length ? `its geometry is ${own.join(" and ")}` : "it is not given by a geometry"}`;
}
function collapseDistanceM(peakPowerW, criticalPowerW2, rayleighM) {
  const p = peakPowerW / criticalPowerW2, d = (Math.sqrt(p) - 0.852) ** 2 - 0.0219;
  return p > 1 && d > 0 ? 0.367 * rayleighM / Math.sqrt(d) : null;
}
function collapseWarning(medium, scales, lengthM) {
  const p = scales.peakPowerW;
  const show = (w) => w >= 995e3 ? `${Number((w / 1e6).toPrecision(2))} MW` : `${Number((w / 1e3).toPrecision(2))} kW`;
  if ("slab" in medium) {
    const lambda = 2 * Math.PI * C_M_PS / medium.curve.omega0, w = medium.slab.spot_radius_m;
    const z = collapseDistanceM(p, criticalPowerW(lambda, medium.n0, medium.n2), Math.PI * medium.n0 * w * w / lambda);
    if (z === null || z >= lengthM) return null;
    return `High power: at a peak of ${show(p)} the beam is expected to collapse by self-focusing after about ${Number((z * 1e3).toPrecision(2))} mm, inside this ${Number((lengthM * 1e3).toPrecision(3))} mm crystal (an estimate for a steady beam; a short pulse collapses somewhat later). The model keeps the spot's size fixed and leaves this out: a real spectrum can be much broader, so do not rely on this run's spectrum.`;
  }
  const limit = medium.collapsePowerW;
  if (limit === null || !(p > limit)) return null;
  return `High power: the pulse's peak, ${show(p)}, is above about ${show(limit)}, where a beam in this glass is expected to collapse by self-focusing (an estimate, 0.149 \u03BB\xB2/(n\xB7n2)). The model keeps the light in one mode and leaves this out, so do not rely on this run's spectrum.`;
}
function aeffRefusal(fibre, r) {
  const { aeff_dispersion: on, shock_time_fs: st } = r.fibre, id = fibre.record.id;
  if (fibre.strength && typeof st === "number") return "request: fibre.shock_time_fs cannot be combined with fibre.own.gamma_table: the table's own slope sets self-steepening (SPEC \xA71.6)";
  if (!on) return null;
  if (!fibre.mode) return `request: fibre.aeff_dispersion needs a step-index or PCF record with n2 and Aeff "from_model"; ${id} has none`;
  if (st === null || st === void 0 && fibre.shockTimePs === null) return null;
  return `request: fibre.aeff_dispersion sets self-steepening through the mode's \u03B3\u0304(\u03C9) (SPEC \xA71.6) and cannot be combined with a fixed shock time${st === void 0 ? ` (${id} has shock_time_fs; pass fibre.shock_time_fs: null to use \xA71.6)` : ""}`;
}
var MAX_DOMAIN_WALLS = 1e5;
function setupRequest(request, records) {
  const r = normalizeRequest(request);
  const crystal = records.crystals?.find((c2) => c2.id === r.fibre.id);
  if (crystal) return setupSlab(r, crystal);
  const rec = fibreRecordOf(r.fibre, records.fibres);
  if (!rec) throw new RangeError(`request: unknown fibre ${r.fibre.id}`);
  if (r.fibre.slab) throw new RangeError(`request: fibre.slab is for crystal records; ${rec.id} is a fibre`);
  const pumpNm = r.pulse.wavelength_m * 1e9;
  const fibre = resolveFibre(applyParams(rec, r), records.materials, pumpNm);
  const scales = analyseScales(fibre, r);
  const choice2 = chooseGrid({
    curve: fibre.curve,
    gamma: fibre.gamma,
    raman: fibre.raman,
    lengthM: r.fibre.length_m,
    preset: r.numerics.preset,
    frame: r.numerics.frame,
    pulse: launchedPulse(r.pulse, scales)
  });
  const w0 = omegaFromWavelengthNm(pumpNm);
  const explicit = !!r.numerics.grid, frameBeta1 = explicit ? 0 : choice2.frameBeta1;
  const grid = runGrid(r, choice2, w0);
  const disp = dispersionOnGrid(grid, fibre.curve);
  if (frameBeta1 !== 0) for (let k = 0; k < grid.n; k++) disp[k] += frameBeta1 * grid.omega[k];
  const absorber = !explicit && choice2.absorber ? { length: r.fibre.length_m } : null;
  const refused = aeffRefusal(fibre, r);
  if (refused) throw new RangeError(refused);
  const aeff = r.fibre.aeff_dispersion && fibre.mode ? aeffTerms(grid, continuedArea(fibre.mode, pumpNm), pumpNm) : fibre.strength ? strengthTerms(grid, fibre.strength, pumpNm) : null;
  const st = r.fibre.shock_time_fs;
  const shockTime = st === null ? null : st !== void 0 ? fsToPs(st) : fibre.shockTimePs;
  const model = buildModel(grid, disp, { gamma: fibre.gamma, shock: true, shockTime, raman: fibre.raman, alpha: r.fibre.loss_table ? lossOnGrid(grid, r.fibre.loss_table) : fibre.alphaPerM, aeff }, {
    dealias: explicit ? r.numerics.preset === "accurate" : choice2.dealias,
    absorber,
    ramanSampling: ramanSamplingFor(fibre.raman, r.numerics.preset)
  });
  const input = inputPulse(r, grid, scales);
  const tol = r.numerics.tol ?? (r.numerics.preset === "accurate" ? 1e-8 : 1e-6);
  return { request: r, fibre, slab: null, scales, choice: choice2, explicitGrid: explicit, grid, model, input, tol };
}
function setupWithNoise(earlier, request) {
  const r = normalizeRequest(request);
  const quiet = (x) => canonicalJson({ ...x, noise: null });
  if (quiet(r) !== quiet(earlier.request)) return null;
  return { ...earlier, request: r, input: inputPulse(r, earlier.grid, earlier.scales) };
}
function trustOptions(setup) {
  const m = setup.request.pulse.modulation;
  const s = "strength" in setup.fibre ? setup.fibre.strength?.wavelength_nm : void 0;
  return { validRangeNm: setup.fibre.validRangeNm, ...s ? { strengthRangeNm: [s[0], s[s.length - 1]] } : {}, ...m ? { periods: wholePeriods(m, setup.grid.window) ?? void 0 } : {} };
}
function checkInputEnergy(b, r, grid, scales) {
  if (r.pulse.modulation) return;
  let e = 0;
  for (let j = 0; j < grid.n; j++) e += b.re[j] ** 2 + b.im[j] ** 2;
  e *= grid.dt;
  if (Math.abs(e / scales.energyPJ - 1) <= 0.01) return;
  const fs = (ps) => ps >= 1 ? `${ps.toPrecision(3)} ps` : `${(ps * 1e3).toPrecision(3)} fs`, fwhm = r.pulse.fwhm_s * 1e12;
  if (!r.numerics.grid && grid.dt > 100 * fwhm) {
    const L = r.fibre.length_m, preview = r.numerics.preset === "preview";
    throw new RangeError(`request: the grid cannot hold the pulse: at ${scales.peakPowerW.toPrecision(3)} W over ${L.toPrecision(3)} m the light is predicted to spread in time over far more than ${grid.n} points can follow at this pulse's length. Shorten the fibre, or lower the power${preview ? ", or use Standard accuracy" : ""}.`);
  }
  const why = grid.dt > fwhm / 4 ? `its time step, ${fs(grid.dt)}, is too long for a ${fs(fwhm)} pulse` : `its window, ${fs(grid.window)}, or its band is too small for this ${fs(fwhm)} pulse`;
  throw new RangeError(`request: the grid cannot hold the pulse: ${why}, and ${scales.energyPJ.toPrecision(3)} pJ would enter the run as ${e.toPrecision(3)} pJ. ` + (r.numerics.grid ? "Change numerics.grid, or leave it out." : r.numerics.preset === "preview" ? "Use Standard accuracy, or a shorter fibre." : "Shorten the fibre, or use a longer pulse."));
}
function checkModulation(m, r, grid) {
  const period = beatPeriodPs(m), n = Math.max(1, Math.round(grid.window / period));
  if (wholePeriods(m, grid.window) === null) {
    throw new RangeError(`request: a modulated wave needs a window of whole periods of its beat, ${period.toPrecision(12)} ps: numerics.grid.window_s is ${(grid.window / period).toPrecision(7)} of them. Use ${(n * period * 1e-12).toPrecision(14)} for ${n}, or leave numerics.grid out.`);
  }
  if (grid.dt > period / 8) {
    throw new RangeError(`request: the grid's time step, ${grid.dt.toPrecision(3)} ps, is too long for a beat of ${period.toPrecision(3)} ps. ` + (r.numerics.grid ? "Change numerics.grid, or leave it out." : r.numerics.preset === "preview" ? "Use Standard accuracy, or a lower power." : "Lower the power."));
  }
}
function inputPulse(r, grid, scales) {
  const noisy = (b) => {
    checkInputEnergy(b, r, grid, scales);
    return r.noise ? noisyInputs(grid, b, { model: r.noise.model, seed: r.noise.seed, realisations: 1, peakPowerJitter: (r.noise.power_rms_percent ?? 0) / 100 }) : b;
  };
  if (r.pulse.measured) {
    const reach = measurePulse(r.pulse.measured).reachPs;
    if (2 * reach > grid.window) throw new RangeError(`request: pulse.measured reaches ${reach.toFixed(2)} ps from its centre: the ${grid.window.toFixed(2)} ps window cannot hold it`);
    return noisy(measuredField(grid, r.pulse.measured, scales.peakPowerW));
  }
  const t0 = scales.t0Ps, amp = Math.sqrt(scales.peakPowerW), C = r.pulse.chirp ?? 0;
  const shift = omegaFromWavelengthNm(r.pulse.wavelength_m * 1e9) - grid.omegaRef;
  const pulse = createBatch(grid.n, 1);
  if (r.pulse.modulation) {
    checkModulation(r.pulse.modulation, r, grid);
    modulatedField(pulse, grid, r.pulse.modulation, scales.peakPowerW, shift);
    return noisy(pulse);
  }
  for (let j = 0; j < grid.n; j++) {
    const t = grid.t[j];
    const env = r.pulse.shape === "sech" ? amp / Math.cosh(t / t0) : amp * Math.exp(-(t * t) / (2 * t0 * t0));
    const ph = -(C * t * t) / (2 * t0 * t0) - shift * t;
    pulse.re[j] = env * Math.cos(ph);
    pulse.im[j] = env * Math.sin(ph);
  }
  return noisy(pulse);
}
function runGrid(r, choice2, w0, crystal) {
  const own = r.numerics.grid;
  if (!own) return createGridFromOmega(choice2.n, choice2.windowPs, w0, choice2.omegaRef);
  if (crystal) {
    const n = own.n, windowPs = own.window_s * 1e12, dt = windowPs / n, bin = 2 * Math.PI / windowPs;
    const order = crystal.thg ? 3 : 2;
    if (2 * Math.PI / dt < order * w0) {
      throw new RangeError(`request: numerics.grid: \u0394t = ${(dt * 1e3).toFixed(3)} fs is too coarse for a crystal slab: the grid must run from zero frequency to beyond the ${crystal.thg ? "third" : "second"} harmonic (\u0394t < ${(2 * Math.PI / (order * w0) * 1e3).toFixed(3)} fs)`);
    }
    return createGridFromOmega(n, windowPs, w0, w0 + Math.floor((Math.PI / dt - w0) / bin) * bin);
  }
  return createGridFromOmega(own.n, own.window_s * 1e12, w0, w0);
}
function gridRefusal(r, scales, choice2, crystal) {
  try {
    inputPulse(r, runGrid(r, choice2, omegaFromWavelengthNm(r.pulse.wavelength_m * 1e9), crystal), scales);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
function slabRegime(s, r, scales) {
  const w0 = s.curve.omega0, L = r.fibre.length_m;
  const dk = s.beta(2 * w0) - 2 * s.beta(w0);
  const lc = Math.PI / Math.abs(dk);
  const iGW = scales.peakPowerW / s.aeff / 1e13;
  const period = s.slab.qpm_period_m;
  const qpm = period ? `the ${(period * 1e6).toPrecision(3)} \xB5m grating (${Math.round(2 * L / period)} domain walls) matches it at order m = ${(dk * period / (2 * Math.PI)).toFixed(2)}` : "no grating (a uniform crystal)";
  return `Crystal slab, ${(L * 1e3).toPrecision(3)} mm: peak intensity ${iGW.toPrecision(3)} GW/cm\xB2 (A_eff = \u03C0w\xB2/2). Second harmonic: \u0394k = ${(dk / 1e3).toPrecision(3)} /mm, coherence length ${(lc * 1e6).toPrecision(3)} \xB5m; ${qpm}. Kerr: L_NL = ${(scales.lnlM * 1e3).toPrecision(3)} mm.`;
}
function analyseSlab(request, rec) {
  const r = normalizeRequest(request);
  const f = r.fibre;
  if (r.pulse.modulation) throw new RangeError(`request: pulse.shape "modulated-cw" runs in a fibre only; ${rec.id} is a crystal`);
  if (!f.slab) throw new RangeError(`request: ${rec.id} is a crystal: give fibre.slab { spot_radius_m, qpm_period_m?, duty? }`);
  const fibreOnly = ["params", "raman", "aeff_dispersion", "shock_time_fs"].filter((k) => f[k] !== void 0);
  if (fibreOnly.length) throw new RangeError(`request: ${fibreOnly.map((k) => `fibre.${k}`).join(", ")} ${fibreOnly.length > 1 ? "are fibre options" : "is a fibre option"}; ${rec.id} is a crystal`);
  const period = f.slab.qpm_period_m;
  if (period && 2 * f.length_m / period > MAX_DOMAIN_WALLS) {
    throw new RangeError(`request: fibre.slab: ${Math.round(2 * f.length_m / period)} domain walls (2L/\u039B); at most ${MAX_DOMAIN_WALLS}`);
  }
  const pumpNm = r.pulse.wavelength_m * 1e9;
  const w0 = omegaFromWavelengthNm(pumpNm);
  const crystal = resolveCrystal(rec, pumpNm);
  const aeff = Math.PI * f.slab.spot_radius_m ** 2 / 2;
  const slab = { ...crystal, aeff, gamma: crystal.n2 * w0 / (C_M_PS * aeff), slab: f.slab };
  const scales0 = analyseScales(slab, r);
  const scales = { ...scales0, regime: slabRegime(slab, r, scales0) + (r.pulse.measured ? ` ${measuredNote(r.pulse.measured)}` : "") };
  const choice2 = chooseSlabGrid({
    curve: crystal.curve,
    lengthM: f.length_m,
    thg: crystal.thg,
    preset: r.numerics.preset,
    frame: r.numerics.frame,
    pulse: launchedPulse(r.pulse, scales)
    // not a wave: refused above
  });
  return { slab, scales, choice: choice2 };
}
function setupSlab(r, rec) {
  const { slab, scales, choice: choice2 } = analyseSlab(r, rec);
  const crystal = slab, f = r.fibre, period = f.slab.qpm_period_m, w0 = crystal.curve.omega0, aeff = slab.aeff;
  const explicit = !!r.numerics.grid, frameBeta1 = explicit ? 0 : choice2.frameBeta1;
  const grid = runGrid(r, choice2, w0, slab);
  const model = createChi2Model(grid, {
    beta: crystal.beta,
    validOmega: crystal.curve.validOmega,
    n0: crystal.n0,
    aeff,
    dEff: crystal.dEff,
    n2: crystal.n2,
    thg: crystal.thg,
    grating: period ? { period, duty: f.slab.duty ?? 0.5 } : null,
    ...f.loss_table ? { alpha: (w) => alphaOf(f.loss_table, w) } : {}
  });
  if (frameBeta1 !== 0) for (let k = 0; k < grid.n; k++) model.linear.im[k] += frameBeta1 * grid.w[k];
  const input = inputPulse(r, grid, scales);
  const tol = r.numerics.tol ?? (r.numerics.preset === "accurate" ? 1e-8 : 1e-6);
  return { request: r, fibre: slab, slab, scales, choice: choice2, explicitGrid: explicit, grid, model, input, tol };
}

// ../../packages/engine/src/spectrogram.ts
function gateSigma(fwhmPs) {
  return fwhmPs / (2 * Math.sqrt(Math.LN2));
}
function chooseWindow(dtPs, gateFwhmPs) {
  const need = 12 * gateSigma(gateFwhmPs) / dtPs;
  return 2 ** Math.max(4, Math.ceil(Math.log2(need)));
}
function maxGateFwhm(n, dtPs) {
  const m = 2 ** Math.floor(Math.log2(n));
  if (m < 16) return 0;
  const fwhm = m * dtPs * 2 * Math.sqrt(Math.LN2) / 12;
  return chooseWindow(dtPs, fwhm) <= m ? fwhm : fwhm * (1 - 1e-12);
}
function spectrogram(grid, re, im, o) {
  const n = grid.n, dt = grid.dt;
  const m = o.window ?? chooseWindow(dt, o.gateFwhmPs);
  if (m > n) throw new RangeError("spectrogram: the window is longer than the grid");
  const sigma = gateSigma(o.gateFwhmPs);
  const norm = 1 / Math.sqrt(Math.sqrt(Math.PI) * sigma);
  const fft = createFft(m);
  const wr = new Float64Array(m), wi = new Float64Array(m), sr = new Float64Array(m), si = new Float64Array(m);
  const nt = o.delaysPs.length;
  const values = new Float64Array(nt * m);
  const half = m >> 1;
  const scale = dt * m;
  for (let i = 0; i < nt; i++) {
    const T = o.delaysPs[i];
    const centre = Math.round((T - grid.t[0]) / dt);
    for (let q2 = 0; q2 < m; q2++) {
      const j = ((centre - half + q2) % n + n) % n;
      let tj = grid.t[j] - T;
      tj -= grid.window * Math.round(tj / grid.window);
      const g = norm * Math.exp(-(tj * tj) / (2 * sigma * sigma));
      wr[q2] = re[j] * g;
      wi[q2] = im[j] * g;
    }
    fft.inverseTo(wr, wi, 0, sr, si, 0);
    const off = i * m;
    for (let k = 0; k < m; k++) {
      const kk = (k + half) % m;
      values[off + k] = scale * scale * (sr[kk] * sr[kk] + si[kk] * si[kk]);
    }
  }
  const offsets = new Float64Array(m);
  for (let k = 0; k < m; k++) offsets[k] = 2 * Math.PI * (k - half) / (m * dt);
  return { m, offsets, values, sigmaPs: sigma };
}

// ../../packages/engine/src/ensemble.ts
var CoherenceAccumulator = class {
  n;
  count = 0;
  sumRe;
  sumIm;
  sumPower;
  constructor(n) {
    this.n = n;
    this.sumRe = new Float64Array(n);
    this.sumIm = new Float64Array(n);
    this.sumPower = new Float64Array(n);
  }
  /** Add one realisation's spectrum Ã (row `row` of a batch, or the arrays themselves). */
  add(re, im, row2 = 0) {
    const off = row2 * this.n;
    for (let k = 0; k < this.n; k++) {
      const a = re[off + k], b = im[off + k];
      this.sumRe[k] += a;
      this.sumIm[k] += b;
      this.sumPower[k] += a * a + b * b;
    }
    this.count++;
  }
  /** |g12| per bin (0 where there is no power), and the mean power ⟨|Ã|²⟩. Needs at least two realisations. */
  result() {
    const m = this.count;
    if (m < 2) throw new RangeError("coherence: at least two realisations");
    const g12 = new Float64Array(this.n), meanPower = new Float64Array(this.n);
    for (let k = 0; k < this.n; k++) {
      const p = this.sumPower[k];
      meanPower[k] = p / m;
      if (!(p > 0)) continue;
      const cross = this.sumRe[k] * this.sumRe[k] + this.sumIm[k] * this.sumIm[k] - p;
      g12[k] = Math.abs(cross) / ((m - 1) * p);
    }
    return { g12, meanPower };
  }
};
function coherenceFloor(m) {
  if (!(m >= 2)) throw new RangeError("coherenceFloor: M \u2265 2");
  return { rms: 1 / Math.sqrt(m * (m - 1)), mean: 2 / (Math.E * (m - 1)) };
}
function summariseCoherence(grid, g12, meanPower, realisations, levelDb = -40) {
  const c2 = 2 * Math.PI * C_NM_PS;
  let num2 = 0, den = 0, peak = 0;
  const perNm = new Float64Array(grid.n);
  for (let k = 0; k < grid.n; k++) {
    const w = grid.w[k];
    if (!(w > 0)) continue;
    num2 += g12[k] * meanPower[k];
    den += meanPower[k];
    perNm[k] = meanPower[k] * w * w;
    if (perNm[k] > peak) peak = perNm[k];
  }
  const floor = peak * 10 ** (levelDb / 10);
  const inside = [];
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < grid.n; k++) {
    if (!(grid.w[k] > 0) || !(perNm[k] >= floor) || !(peak > 0)) continue;
    inside.push(g12[k]);
    const nm3 = c2 / grid.w[k];
    if (nm3 < lo) lo = nm3;
    if (nm3 > hi) hi = nm3;
  }
  inside.sort((a, b) => a - b);
  const mid = inside.length >> 1;
  const median = inside.length === 0 ? NaN : inside.length % 2 ? inside[mid] : (inside[mid - 1] + inside[mid]) / 2;
  return { weightedMean: den > 0 ? num2 / den : NaN, median, spanNm: [lo, hi], bins: inside.length, floor: coherenceFloor(realisations), realisations };
}

// ../../vendor/pc/src/physics/random.ts
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + 1831565813 >>> 0;
    let z = state;
    z = Math.imul(z ^ z >>> 15, z | 1);
    z ^= z + Math.imul(z ^ z >>> 7, z | 61);
    return ((z ^ z >>> 14) >>> 0) / 4294967296;
  };
}
function gaussian2(rng) {
  const u = 1 - rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ../../packages/engine/src/validation.ts
var B2 = -0.02;
var GAMMA = 13e-4;
var row = (name, value, unit, expected, pass) => ({ name, value, unit, expected, pass });
var near = (x, want, tol) => Math.abs(x - want) <= tol;
function done(id, section, title, rows, t0) {
  return { id, section, title, rows, pass: rows.every((r) => r.pass), seconds: (Date.now() - t0) / 1e3 };
}
function toTimeRow(grid, s) {
  const re = s.re.slice(0, grid.n), im = s.im.slice(0, grid.n);
  createFft(grid.n).forward(re, im);
  return { re, im };
}
var fundamental = {
  id: "3.1",
  section: "\xA73.1",
  title: "Fundamental soliton",
  estimateSeconds: 0.2,
  run(kernel3) {
    const t = Date.now();
    const t0 = 1, p1 = Math.abs(B2) / (GAMMA * t0 * t0), ld = t0 * t0 / Math.abs(B2), z0 = Math.PI / 2 * ld;
    const grid = createGrid({ n: 1024, windowPs: 40, wavelengthNm: 1550 });
    const model = createModel(grid, { betas: [B2], gamma: GAMMA });
    const input = sechPulseT0(grid, p1, t0);
    const err = (s) => {
      const a = toTimeRow(grid, s), ph = z0 / (2 * ld);
      let e2 = 0;
      for (let i = 0; i < grid.n; i++) {
        const ex = Math.sqrt(p1) / Math.cosh(grid.t[i] / t0);
        e2 = Math.max(e2, Math.hypot(a.re[i] - ex * Math.cos(ph), a.im[i] - ex * Math.sin(ph)));
      }
      return e2 / Math.sqrt(p1);
    };
    const errs = [25, 50, 100].map((steps) => err(propagate(model, input, { length: z0, fixedSteps: steps, nsave: 1, kernel: kernel3 }).output));
    const o1 = Math.log2(errs[0] / errs[1]), o2 = Math.log2(errs[1] / errs[2]);
    const r = propagate(model, input, { length: z0, tol: 1e-6, nsave: 1, keepPlanes: true, kernel: kernel3 });
    const drift = Math.abs(energy(grid, r.output) / energy(grid, r.planes[0]) - 1);
    const e = err(r.output);
    return done("3.1", "\xA73.1", "Fundamental soliton", [
      row("order, 25 \u2192 50 fixed steps", o1, "", "3.9 to 4.1", o1 >= 3.9 && o1 <= 4.1),
      row("order, 50 \u2192 100 fixed steps", o2, "", "3.9 to 4.1", o2 >= 3.9 && o2 <= 4.1),
      row("adaptive (tol 1e-6): error at z0", e, "of \u221AP1", "below 2e-5", e < 2e-5),
      row("adaptive: energy drift", drift, "", "below 1e-6", drift < 1e-6)
    ], t);
  }
};
function higherOrder(order, kernel3) {
  const t0 = 1, ld = t0 * t0 / Math.abs(B2), z0 = Math.PI / 2 * ld;
  const grid = createGrid({ n: 4096, windowPs: 40, wavelengthNm: 1550 });
  const model = createModel(grid, { betas: [B2], gamma: GAMMA });
  const p0 = order * order * Math.abs(B2) / (GAMMA * t0 * t0);
  const n = grid.n, fft = createFft(n);
  const re = new Float64Array(n), im = new Float64Array(n), mod0 = new Float64Array(n);
  const zs = [], peak = [], dist = [];
  propagate(model, sechPulseT0(grid, p0, t0), {
    length: 1.5 * z0,
    tol: 1e-9,
    nsave: 1200,
    kernel: kernel3,
    onPlane: (index, z, s) => {
      re.set(s.re.subarray(0, n));
      im.set(s.im.subarray(0, n));
      fft.forward(re, im);
      let pk = 0, d = 0;
      for (let i = 0; i < n; i++) {
        const m = Math.hypot(re[i], im[i]);
        if (index === 0) mod0[i] = m;
        pk = Math.max(pk, m * m);
        d = Math.max(d, Math.abs(m - mod0[i]));
      }
      zs.push(z);
      peak.push(pk / p0);
      dist.push(d / Math.sqrt(p0));
    }
  });
  let iRet = -1, iPk = 0;
  for (let i = 0; i < zs.length; i++) {
    if (zs[i] > 0.5 * z0 && (iRet < 0 || dist[i] < dist[iRet])) iRet = i;
    if (zs[i] <= z0 / 2 && peak[i] > peak[iPk]) iPk = i;
  }
  return { returnZ: zs[iRet] / z0, returnError: dist[iRet], peak: peak[iPk], peakZ: zs[iPk] / z0 };
}
var solitons = {
  id: "3.2",
  section: "\xA73.2",
  title: "Higher-order solitons (N = 2 and 3)",
  estimateSeconds: 3,
  run(kernel3) {
    const t = Date.now();
    const a = higherOrder(2, kernel3), b = higherOrder(3, kernel3);
    return done("3.2", "\xA73.2", "Higher-order solitons (N = 2 and 3)", [
      row("N = 2: highest peak", a.peak, "P0", "4.000 \xB1 0.001", near(a.peak, 4, 1e-3)),
      row("N = 2: returns to its input shape at", a.returnZ, "z0", "1 \xB1 0.2 %", near(a.returnZ, 1, 2e-3)),
      row("N = 2: shape error there", a.returnError, "of \u221AP0", "below 1e-6", a.returnError < 1e-6),
      row("N = 3: highest peak", b.peak, "P0", "6.193 \xB1 0.5 %", near(b.peak / 6.193, 1, 5e-3)),
      row("N = 3: at", b.peakZ, "z0", "0.2375 \xB1 0.5 %", near(b.peakZ / 0.2375, 1, 5e-3)),
      row("N = 3: returns at", b.returnZ, "z0", "1 \xB1 0.2 %", near(b.returnZ, 1, 2e-3)),
      row("N = 3: shape error there", b.returnError, "of \u221AP0", "below 1e-6", b.returnError < 1e-6)
    ], t);
  }
};
var gordon = {
  id: "3.3",
  section: "\xA73.3",
  title: "Raman self-frequency shift against Gordon's formula",
  estimateSeconds: 1.5,
  run(kernel3) {
    const t = Date.now();
    const rows = [];
    for (const [t0, n] of [[0.05, 1024], [0.1, 2048], [0.2, 4096], [0.4, 8192]]) {
      const grid = createGrid({ n, windowPs: 50 * t0, wavelengthNm: 1550 });
      const model = createModel(grid, { betas: [B2], gamma: GAMMA, raman: "blowwood" });
      const p1 = Math.abs(B2) / (GAMMA * t0 * t0), ld = t0 * t0 / Math.abs(B2);
      const zs = [], nu = [];
      propagate(model, sechPulseT0(grid, p1, t0), {
        length: 10 * ld,
        tol: 1e-8,
        nsave: 100,
        kernel: kernel3,
        onPlane: (_i, z, s) => {
          let sw = 0, ss = 0;
          for (let k = 0; k < n; k++) {
            const p = s.re[k] ** 2 + s.im[k] ** 2;
            sw += p * grid.v[k];
            ss += p;
          }
          if (z >= 2 * ld - 1e-12 * ld) {
            zs.push(z);
            nu.push(sw / ss / (2 * Math.PI));
          }
        }
      });
      const mz = zs.reduce((a, b) => a + b) / zs.length, mn = nu.reduce((a, b) => a + b) / nu.length;
      let sxy = 0, sxx = 0;
      for (let i = 0; i < zs.length; i++) {
        sxy += (zs[i] - mz) * (nu[i] - mn);
        sxx += (zs[i] - mz) ** 2;
      }
      const slope = sxy / sxx, { gordon: g, integral } = ramanShiftRates("blowwood", t0, B2);
      rows.push(row(`T0 = ${t0 * 1e3} fs: simulated / overlap integral`, slope / integral, "", "1 \xB1 0.01", near(slope / integral, 1, 0.01)));
      if (t0 >= 0.2) rows.push(row(`T0 = ${t0 * 1e3} fs: simulated / Gordon`, slope / g, "", "1 \xB1 0.02", near(slope / g, 1, 0.02)));
    }
    return done("3.3", "\xA73.3", "Raman self-frequency shift against Gordon's formula", rows, t);
  }
};
var mi = {
  id: "3.4",
  section: "\xA73.4",
  title: "Modulation instability gain",
  estimateSeconds: 0.3,
  run(kernel3) {
    const t = Date.now();
    const P0 = 10;
    const grid = createGrid({ n: 2048, windowPs: 400, wavelengthNm: 1550 });
    const model = createModel(grid, { betas: [B2], gamma: GAMMA });
    const rng = createRng(1), a0 = createBatch(grid.n);
    for (let i = 0; i < grid.n; i++) {
      a0.re[i] = Math.sqrt(P0) * (1 + 1e-6 * gaussian2(rng));
      a0.im[i] = Math.sqrt(P0) * 1e-6 * gaussian2(rng);
    }
    const spectra = [], zs = [];
    propagate(model, a0, { length: 500, tol: 1e-10, nsave: 50, kernel: kernel3, onPlane: (i, z, s) => {
      if (i === 30 || i === 50) {
        spectra.push(powerSpectrum(s));
        zs.push(z);
      }
    } });
    const [s1, s2] = spectra, n = grid.n, vc = Math.sqrt(4 * GAMMA * P0 / Math.abs(B2)), gmax = 2 * GAMMA * P0;
    let best = 0, kBest = 0, sq = 0, count = 0;
    for (let k = 1; k < n / 2; k++) {
      const g = Math.log((s2[k] + s2[n - k]) / (s1[k] + s1[n - k])) / (zs[1] - zs[0]);
      if (g > best) {
        best = g;
        kBest = k;
      }
      const v = grid.v[k], theory = v < vc ? Math.abs(B2) * v * Math.sqrt(vc * vc - v * v) : 0;
      if (theory > 0.5 * gmax) {
        const rel = (g - theory) / theory;
        sq += rel * rel;
        count++;
      }
    }
    const nu = grid.v[kBest] / (2 * Math.PI) * 1e3, nuTheory = vc / Math.SQRT2 / (2 * Math.PI) * 1e3, bin = 1e3 / grid.window;
    const rms = Math.sqrt(sq / count);
    return done("3.4", "\xA73.4", "Modulation instability gain", [
      row("peak gain", best, "/m", `${gmax.toFixed(5)} \xB1 0.1 %`, near(best / gmax, 1, 1e-3)),
      row("its frequency", nu, "GHz", `${nuTheory.toFixed(2)} \xB1 one bin (${bin} GHz)`, Math.abs(nu - nuTheory) <= bin),
      row("rms deviation from g(\u03A9) where g > g_max/2", rms, "", "below 1 %", rms < 0.01)
    ], t);
  }
};
var DUDLEY_BETAS = [-0.01183, 81038e-9, -95205e-12, 20737e-14, -53943e-17, 13486e-19, -25495e-22, 30524e-25, -1714e-27];
var DUDLEY_SHOCK_TIME = 56e-5;
var dudley = {
  id: "3.5",
  section: "\xA73.5",
  title: "The Dudley benchmark",
  estimateSeconds: 4,
  run(kernel3) {
    const t = Date.now();
    const grid = createGrid({ n: 8192, windowPs: 12.5, wavelengthNm: 835 });
    const model = createModel(grid, { betas: DUDLEY_BETAS, gamma: 0.11, shock: true, shockTime: DUDLEY_SHOCK_TIME, raman: "blowwood" });
    const nsave = 150, peak = new Float64Array(nsave + 1), fft = createFft(grid.n);
    const tr = new Float64Array(grid.n), ti = new Float64Array(grid.n);
    const r = propagate(model, sechPulse(grid, 1e4, 0.05), {
      length: 0.15,
      tol: 1e-6,
      nsave,
      kernel: kernel3,
      onPlane: (i, _z, s) => {
        fft.forwardTo(s.re, s.im, 0, tr, ti, 0);
        let m = 0;
        for (let j = 0; j < grid.n; j++) m = Math.max(m, tr[j] * tr[j] + ti[j] * ti[j]);
        peak[i] = m;
      }
    });
    let iPk = 0;
    for (let i = 1; i < peak.length; i++) if (peak[i] > peak[iPk]) iPk = i;
    const e = (lvl) => spectralEdges(grid, r.output, lvl);
    const [b20, r20] = e(-20), [b30, r30] = e(-30), [b40, r40] = e(-40);
    const sol = findPulses(grid, r.output, grid.omega0, { max: 1 })[0];
    const c2 = r.conservation;
    const eo = c2.energyOut[0] / c2.energyIn[0];
    return done("3.5", "\xA73.5", "The Dudley benchmark", [
      row("steps", r.steps, "", "2731 \xB1 15 %", r.steps >= 2731 * 0.85 && r.steps <= 2731 * 1.15),
      row("highest peak power", peak[iPk] / 1e3, "kW", "32 to 34", peak[iPk] >= 32e3 && peak[iPk] <= 34e3),
      row("its position", r.z[iPk] * 100, "cm", "0.65 to 0.80", r.z[iPk] * 100 >= 0.65 && r.z[iPk] * 100 <= 0.8),
      row("\u221220 dB edges: blue", b20, "nm", "517.7 \xB1 2", near(b20, 517.7, 2)),
      row("\u221220 dB edges: red", r20, "nm", "1210.8 \xB1 2", near(r20, 1210.8, 2)),
      row("\u221230 dB edges: blue", b30, "nm", "513.4 \xB1 2", near(b30, 513.4, 2)),
      row("\u221230 dB edges: red", r30, "nm", "1236.0 \xB1 2", near(r30, 1236, 2)),
      row("\u221240 dB edges: blue", b40, "nm", "509.6 \xB1 3", near(b40, 509.6, 3)),
      row("\u221240 dB edges: red", r40, "nm", "1262.6 \xB1 3", near(r40, 1262.6, 3)),
      row("energy out / in", eo, "", "0.8904 \xB1 0.0005", near(eo, 0.8904, 5e-4)),
      row("shifted photon-number drift (\xA71.4)", c2.drift[0], "", "below 2e-4", c2.drift[0] < 2e-4),
      row("strongest soliton: centre", sol.centreNm, "nm", "1147.0 \xB1 1.5", near(sol.centreNm, 1147, 1.5)),
      row("strongest soliton: delay", sol.delayPs, "ps", "2.88 \xB1 0.03", near(sol.delayPs, 2.88, 0.03)),
      row("strongest soliton: peak", sol.peakW / 1e3, "kW", "3.7 \xB1 0.2", near(sol.peakW / 1e3, 3.7, 0.2))
    ], t);
  }
};
var silica = {
  id: "3.7",
  section: "\xA73.7",
  title: "Material dispersion of fused silica",
  estimateSeconds: 1,
  run(kernel3) {
    const t = Date.now();
    const glass = MATERIALS.fusedSilica.model;
    const rows = [];
    for (const [nm3, v] of [[800, 36.16], [1030, 18.97], [1550, -27.95], [2e3, -100.61]]) {
      const c2 = sellmeierCurve(glass, omegaFromWavelengthNm(nm3));
      const b2 = c2.beta2(c2.omega0) * 1e3;
      rows.push(row(`\u03B22 at ${nm3} nm`, b2, "fs\xB2/mm", `${v} \xB1 0.05`, near(b2, v, 0.05)));
    }
    const zdw = zeroDispersionWavelengthsNm(sellmeierCurve(glass, omegaFromWavelengthNm(1550)));
    rows.push(row("zero-dispersion wavelength", zdw[0] ?? NaN, "nm", "1272.8 \xB1 0.2", zdw.length === 1 && near(zdw[0], 1272.8, 0.2)));
    rows.push(row("n at 1550 nm", refractiveIndex(glass, 155e-8), "", "1.44402 \xB1 5e-6", near(refractiveIndex(glass, 155e-8), 1.44402, 5e-6)));
    const d = dispersionParameterPsNmKm(sellmeierCurve(glass, omegaFromWavelengthNm(1550)), 1550);
    rows.push(row("D at 1550 nm", d, "ps/(nm\xB7km)", "21.91 \xB1 0.01", near(d, 21.91, 0.01)));
    const w0 = omegaFromWavelengthNm(835), full = sellmeierCurve(glass, w0), range = [600, 1150];
    const taylor = taylorCurve(taylorFit(full, range, 10), w0);
    const grid = createGrid({ n: 4096, windowPs: 5, wavelengthNm: 835 });
    const tt0 = 0.05 / 1.7627, ld = tt0 * tt0 / full.beta2(w0), p0 = 25 / (0.02 * ld);
    const run = (curve) => propagate(
      createModelFromCurve(grid, curve, { gamma: 0.02, shock: true, raman: "blowwood" }, { dealias: true }),
      sechPulse(grid, p0, 0.05),
      { length: 3 * ld, tol: 1e-7, nsave: 1, kernel: kernel3 }
    ).output;
    const lam = comparisonAxisNm();
    const inRange2 = (arr) => arr.map((v, i) => lam[i] >= range[0] && lam[i] <= range[1] ? v : 0);
    const cmp = compareSmoothed(inRange2(smoothedSpectrum(grid, run(taylor), lam)), inRange2(smoothedSpectrum(grid, run(full), lam)));
    rows.push(row("Taylor fit against the full curve: largest spectral difference in the fit range", cmp.maxAbsDb, "dB", "below 0.01", cmp.maxAbsDb < 0.01));
    return done("3.7", "\xA73.7", "Material dispersion of fused silica", rows, t);
  }
};
var VALIDATION_CASES = [fundamental, solitons, gordon, mi, dudley, silica];

// ../../packages/engine/src/resample.ts
function spectrumAxis(grid, loNm, hiNm, columns) {
  const n = grid.n, half = n >> 1;
  const order = new Int32Array(n);
  for (let i = 0; i < n; i++) order[i] = (i + half) % n;
  const w = (i) => grid.w[order[i]];
  const wMin = Math.max(w(0), 1e-9), wMax = w(n - 1);
  const lo = Math.max(loNm, 2 * Math.PI * C_NM_PS / wMax), hi = Math.min(hiNm, 2 * Math.PI * C_NM_PS / wMin);
  const lambdaNm = new Float32Array(columns), first = new Int32Array(columns), last = new Int32Array(columns);
  const k = new Int32Array(columns), t = new Float32Array(columns);
  const dl = (hi - lo) / columns;
  const bw = w(1) - w(0);
  const idx = (om) => (om - w(0)) / bw;
  for (let c2 = 0; c2 < columns; c2++) {
    const lc = lo + (c2 + 0.5) * dl;
    lambdaNm[c2] = lc;
    const wHi = 2 * Math.PI * C_NM_PS / (lc - dl / 2), wLo = 2 * Math.PI * C_NM_PS / (lc + dl / 2);
    first[c2] = Math.max(0, Math.ceil(idx(wLo)));
    last[c2] = Math.min(n - 1, Math.floor(idx(wHi)));
    const f = idx(2 * Math.PI * C_NM_PS / lc);
    k[c2] = Math.max(0, Math.min(n - 2, Math.floor(f)));
    t[c2] = Math.max(0, Math.min(1, f - k[c2]));
  }
  return { lambdaNm, first, last, k, t, order };
}
function resampleSpectrum(axis, re, im, out) {
  const p = (i) => {
    const j = axis.order[i];
    return re[j] * re[j] + im[j] * im[j];
  };
  for (let c2 = 0; c2 < out.length; c2++) {
    let v;
    if (axis.last[c2] >= axis.first[c2]) {
      let s = 0;
      for (let i = axis.first[c2]; i <= axis.last[c2]; i++) s += p(i);
      v = s / (axis.last[c2] - axis.first[c2] + 1);
    } else {
      v = p(axis.k[c2]) * (1 - axis.t[c2]) + p(axis.k[c2] + 1) * axis.t[c2];
    }
    const l = axis.lambdaNm[c2];
    out[c2] = v / (l * l);
  }
}
var FIBRE_DISPLAY_NM = [250, 5e3];
var SLAB_DISPLAY_NM = [340, 12e3];
function displayRangeNm(bandNm, validRangeNm, limitsNm = FIBRE_DISPLAY_NM) {
  const end = validRangeNm[1], reach = limitsNm === FIBRE_DISPLAY_NM && Number.isFinite(end) && end > limitsNm[1] ? 1.1 * end : limitsNm[1];
  const lo = Math.max(limitsNm[0], bandNm[0] * 0.9), hi = Math.min(reach, bandNm[1] * 1.08);
  return [Math.floor(lo / 10) * 10, Math.ceil(hi / 10) * 10];
}
function resampleWeighted(axis, values, weights, out) {
  for (let c2 = 0; c2 < out.length; c2++) {
    if (axis.last[c2] >= axis.first[c2]) {
      let s = 0, w = 0;
      for (let i = axis.first[c2]; i <= axis.last[c2]; i++) {
        const j = axis.order[i];
        s += values[j] * weights[j];
        w += weights[j];
      }
      out[c2] = w > 0 ? s / w : 0;
    } else {
      const a = axis.order[axis.k[c2]], b = axis.order[axis.k[c2] + 1];
      out[c2] = values[a] * (1 - axis.t[c2]) + values[b] * axis.t[c2];
    }
  }
}

// src/limits.ts
var LIMITS = {
  /** Grid points N (SPEC §4.3). */
  maxPoints: 2 ** 15,
  /** Accepted steps of one run (SPEC §4.3: 2·10⁵). */
  maxSteps: 2e5,
  /** Realisations of one ensemble (SPEC §4.3). */
  maxRealisations: 64,
  /** Wall time of one call, s (SPEC §4.3). */
  timeoutSeconds: 60,
  /** Values of one sweep (SPEC §4.3). */
  sweepValues: 16,
  /** Points of run_simulation's output spectrum (SPEC §4.3). */
  spectrumPoints: 512,
  /** get_run_data: points of a spectrum, a time trace or a map row, and the cells of a map (planes × points). */
  dataPoints: 4096,
  mapCells: 2 ** 17,
  /** get_run_data's spectrogram: delays × wavelengths. */
  spectrogramCells: 2 ** 16,
  /** The sum of the case estimates of one get_validation_report call, s (inside the 60 s of a call). */
  validationSeconds: 50
};
var APP_URL = typeof process !== "undefined" && process.env.CONTINUUM_APP_URL || "https://continuum.photonicscalculators.com";
var REPO_URL = "https://github.com/Lazfiz/continuum-sim";
function permalink(request, view = "evolution") {
  return `${APP_URL}/?view=${view}&r=${encodeRequest(request)}`;
}
var InputError = class extends Error {
};
var KernelError = class extends Error {
  constructor() {
    super("The solver did not load on the server, so nothing was computed. The request is not at fault: please try again. If it keeps failing, tell the maintainer with report_problem.");
  }
};
var Refusal = class extends Error {
  constructor(reason, link) {
    super(`Refused: ${reason} These are the hosted endpoint's limits (SPEC \xA74.3: N \u2264 2^15, ${LIMITS.maxSteps.toExponential(0)} steps, ${LIMITS.maxRealisations} realisations, ${LIMITS.timeoutSeconds} s per call).` + (link ? ` The permalink opens the same run in the browser app, which runs it on your machine without these limits: ${link}` : ""));
    this.reason = reason;
    this.link = link;
  }
  reason;
  link;
};
function num(args, key, spec = {}) {
  const raw = args[key];
  if (raw === void 0 || raw === null) {
    if (spec.default !== void 0) return spec.default;
    throw new InputError(`${key} is required.`);
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) throw new InputError(`${key} must be a finite number.`);
  if (spec.integer && !Number.isInteger(raw)) throw new InputError(`${key} must be an integer.`);
  if (raw < (spec.min ?? -Infinity) || raw > (spec.max ?? Infinity)) {
    const range = spec.max === void 0 ? `at least ${spec.min}` : spec.min === void 0 ? `at most ${spec.max}` : `between ${spec.min} and ${spec.max}`;
    throw new InputError(`${key} must be ${range} (got ${raw}).`);
  }
  return raw;
}
function str(args, key, def) {
  const raw = args[key];
  if (raw === void 0 || raw === null) {
    if (def !== void 0) return def;
    throw new InputError(`${key} is required.`);
  }
  if (typeof raw !== "string" || !raw) throw new InputError(`${key} must be a non-empty string.`);
  return raw;
}
function choice(args, key, options, def) {
  const v = str(args, key, def);
  if (!options.includes(v)) throw new InputError(`${key} must be one of ${options.join(", ")} (got "${v}").`);
  return v;
}
var sig = (x, digits2 = 6) => Number.isFinite(x) && x !== 0 ? Number(x.toPrecision(digits2)) : x;

// src/executor.ts
function workerExecutor(opts = {}) {
  const timeoutMs = opts.timeoutMs ?? LIMITS.timeoutSeconds * 1e3;
  const maxWorkers = opts.maxWorkers ?? availableParallelism();
  let running = 0;
  const execute = async (tool, args, ctx) => {
    if (tool.inline) return tool.call(args, ctx);
    if (running >= maxWorkers) {
      return { ok: false, error: `The server is busy with ${running} computations; please try again in a minute.` };
    }
    running++;
    try {
      return await new Promise((resolve, reject) => {
        const worker = opts.workerUrl ? new Worker(opts.workerUrl, { workerData: { name: tool.name, args, wasmFile: opts.wasmFile }, execArgv: [] }) : new Worker(new URL("./worker.ts", import.meta.url), { workerData: { name: tool.name, args, wasmFile: opts.wasmFile } });
        const timer = setTimeout(() => {
          void worker.terminate();
          const request = tool.requestOf?.(args) ?? null;
          resolve({
            ok: false,
            error: `Refused: the computation took longer than the ${Math.round(timeoutMs / 1e3)} s a call may use and was stopped. Shorten the fibre, coarsen the numerics preset or ask for fewer realisations or values` + (request ? `, or open it in the browser app, which runs it on your machine: ${permalink(request, tool.name === "run_ensemble" ? "ensemble" : "evolution")}` : ".")
          });
        }, timeoutMs);
        worker.once("message", (m) => {
          clearTimeout(timer);
          void worker.terminate();
          if (m.error !== void 0) reject(new Error(m.error));
          else resolve(m.result);
        });
        worker.once("error", (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });
    } finally {
      running--;
    }
  };
  return Object.assign(execute, { busy: () => running });
}

// ../../data/crystals/gallium-phosphide.json
var gallium_phosphide_default = {
  id: "gallium-phosphide",
  name: "Gallium phosphide (GaP), 295 K",
  kind: "crystal",
  description: "Bulk GaP for the OP-GaP slab (Rutkauskas, Srivastava & Reid, Optica 7, 172 (2020); docs/plan-chi2-opgap.md). Index: Wei et al. 2018, Eq. (3) with Table 2, at 295 K (plan C3, room temperature), valid 0.7 to 12.5 \xB5m and 78 to 450 K. ASSUMPTIONS: (1) below 700 nm the same formula is extrapolated (model_range_nm reaches 450 nm, the paper's measured blue end; its poles are at 301.8 nm and 27.53 \xB5m); Parsons & Coleman's 1971 fit, which reaches the visible, is about 1 % higher at 450 nm (3.811 against 3.771). (2) A transparent crystal: no absorption is modelled, although GaP's indirect edge is near 549 nm (2.26 eV); Dean, Kaminsky & Zetterstrom 1967 give it at 25 K only. (3) d_eff = d14 is plan assumption C1 (the paper does not state the cut and polarisation, so no orientation factor is applied). (4) n2 is the value the Rutkauskas paper itself quotes. Values read by Claude from the papers on 2026-11-22, compared with them again on 2026-12-31 and accepted by the owner.",
  index: {
    type: "sellmeier",
    temperature_K: 295,
    a: [10.926, 70787e-8, 18594e-11],
    terms: [
      { b: [0.53718, 58035e-9, 19819e-11], c_um2: [0.0911014] },
      { b: [1504, 0.25935, -23326e-8], c_um2: [758.048] }
    ]
  },
  valid_range_nm: [700, 12500],
  model_range_nm: [450, 12500],
  d_eff_pm_per_V: 70.6,
  n2_m2_per_W: 65e-19,
  third_harmonic: true,
  sources: [
    { citation: 'J. Wei, J. M. Murray, J. O. Barnes, D. M. Krein, P. G. Schunemann and S. Guha, "Temperature dependent Sellmeier equation for the refractive index of GaP", Opt. Mater. Express 8(2), 485 (2018), Eq. (3) and Table 2', what_it_supports: "the index: n\xB2 = A(T) + B(T)/(\u03BB\xB2 \u2212 C) + D(T)/(\u03BB\xB2 \u2212 E), \u03BB in \xB5m, T in K, A = 10.926 + 7.0787e-4 T + 1.8594e-7 T\xB2, B = 0.53718 + 5.8035e-5 T + 1.9819e-7 T\xB2, C = 0.0911014, D = 1504 + 0.25935 T \u2212 0.00023326 T\xB2, E = 758.048; valid 0.7 to 12.5 \xB5m, 78 to 450 K. Its Eq. (1) quotes the fit of D. F. Parsons and P. D. Coleman, Appl. Opt. 10(7), 1683 (1971), whose own paper was not read: n\xB2 = 1 + \u03A3 K_i \u03BB\xB2/(\u03BB\xB2 \u2212 L_i\xB2), K = 1.39, 4.131, 2.57, 2.056, L = 0.172, 0.234, 0.345, 27.5 \xB5m. That fit is only a check of the extrapolation below 0.7 \xB5m: it agrees to 3e-4 at 1.04 \xB5m and is about 1 % higher at 450 nm", verified: true, checked_on: "2026-12-31", doi: "10.1364/OME.8.000485" },
    { citation: 'M. Rutkauskas, A. Srivastava and D. T. Reid, "Supercontinuum generation in orientation-patterned gallium phosphide", Optica 7, 172 (2020), pp. 172 and 174 (docs/check-rutkauskas-2020.md rows 10 and 16)', what_it_supports: "d14 = 70.6 pm/V (p. 172), which the paper takes from L. A. Pomeranz et al., Proc. SPIE 9347, 93470K (2015), doi:10.1117/12.2080876; of that one only the abstract was read, and it gives the same value. n2 = 6.5e-14 cm\xB2/W = 6.5e-18 m\xB2/W (p. 174); Liu et al., J. Opt. 12, 095201 (2010) report 7.0e-14 cm\xB2/W at 1040 nm (secondary, tentative; 7 % higher)", verified: true, checked_on: "2026-12-31", doi: "10.1364/OPTICA.385200" },
    { citation: 'P. J. Dean, G. Kaminsky and R. B. Zetterstrom, "Intrinsic optical absorption of gallium phosphide between 2.33 and 3.12 eV", J. Appl. Phys. 38, 3551 (1967)', what_it_supports: "read 2026-12-26, nothing used: the record has no absorption (a transparent-crystal assumption). The paper plots absorption at 25 K only, so it does not give the room-temperature loss. Its index at 300 K, 3.434 at 554 nm and 3.73 \xB1 0.01 at 473 nm, is 0.007 and 0.07 above this record's extrapolation", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum session 13 (assumption)", what_it_supports: "d_eff = d14 (plan C1); 295 K as room temperature (plan C3); Wei's formula extrapolated from 700 to 450 nm; no absorption", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/crystals/synthetic-chi2-crystal.json
var synthetic_chi2_crystal_default = {
  id: "synthetic-chi2-crystal",
  name: "Synthetic \u03C7\u207D\xB2\u207E test crystal",
  kind: "crystal",
  description: "The generic \u03C7\u207D\xB2\u207E/\u03C7\u207D\xB3\u207E test crystal of session 11's energy test (packages/engine/test/chi2.test.ts): n = 3.1 and n_g = 3.4 at 1000 nm, \u03B22 = 4e-4 ps\xB2/m, \u03B23 = 1e-10 ps\xB3/m, d_eff = 30 pm/V, n2 = 1e-18 m\xB2/W. Round numbers for tests and the Bench's crystal-slab demo, not a material: no literature value.",
  index: { type: "taylor", wavelength_nm: 1e3, n_phase: 3.1, n_group: 3.4, betas_ps_k_per_m: [4e-4, 1e-10] },
  valid_range_nm: [400, 3e3],
  d_eff_pm_per_V: 30,
  n2_m2_per_W: 1e-18,
  third_harmonic: true,
  sources: [
    { citation: "Session 11's synthetic test crystal (docs/session-11.md; packages/engine/test/chi2.test.ts)", what_it_supports: "every value: chosen round numbers for the \u03C7\u207D\xB2\u207E module's tests, not measured; the valid range is a choice (the Taylor polynomial is a test model)", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/materials/as2s3.json
var as2s3_default = {
  id: "as2s3",
  name: "Arsenic trisulfide glass (As\u2082S\u2083)",
  sellmeier: "as2s3",
  n2_m2_per_W: 3e-18,
  raman: { fR: 0.1, tau1_fs: 15.2, tau2_fs: 230.5 },
  sources: [
    { citation: "W. S. Rodney, I. H. Malitson and T. A. King, J. Opt. Soc. Am. 48, 633 (1958)", doi: "10.1364/JOSA.48.000633", what_it_supports: "Sellmeier formula at 25 \xB0C: all ten constants (Table I, p. 634). The 26 measured points run from 0.57 to 11.8 \xB5m, and the formula is within 2.6e-4 of each", verified: true, checked_on: "2027-01-01" },
    { citation: "SPEC \xA74.5 (no citation given there; marked verify)", what_it_supports: "n2 \u2248 3e-18 m\xB2/W; Raman fR \u2248 0.1, \u03C41 = 15.2 fs, \u03C42 = 230.5 fs", verified: false, checked_on: null },
    { citation: "Continuum source check, docs/source-check-constants.md, rows 7 and 8", what_it_supports: "n2 and the Raman values: printed in papers that take them from elsewhere; n2 ranges from 1.5e-18 to about 6e-18 m\xB2/W between papers", verified: false, checked_on: null }
  ]
};

// ../../data/materials/as40se60.json
var as40se60_default = {
  id: "as40se60",
  name: "Arsenic selenide glass (As\u2084\u2080Se\u2086\u2080, or As\u2082Se\u2083)",
  sellmeier: { a0: 3.3344, terms: [{ a: 3.3105, wavelength_um: 0.43834 }, { a: 0.89672, wavelength_um: 41.395 }] },
  index_range_nm: [700, 3e4],
  n2_m2_per_W: 11e-18,
  raman: { fR: 0.1, tau1_fs: 23.1, tau2_fs: 195 },
  sources: [
    { citation: "H. G. Dantanarayana et al., Opt. Mater. Express 4, 1444 (2014)", doi: "10.1364/OME.4.001444", what_it_supports: "the index: Eq. (4) and Table 1, Sellmeier II (1,1), within 0.1 % over the glass's transparent window, about 0.7 to 30 \xB5m (section 4.1)", verified: true, checked_on: "2026-12-27" },
    { citation: "SPEC \xA74.5; docs/as2se3-and-hnlf-2026-12-27.md", what_it_supports: "n2 = 1.1e-17 m\xB2/W, the top of the range measured near 1.5 \xB5m, known to a factor of about two", verified: false, checked_on: null },
    { citation: "B. Ung and M. Skorobogatiy, Opt. Express 18, 8647 (2010)", doi: "10.1364/OE.18.008647", what_it_supports: "Raman \u03C41 = 23.1 fs, \u03C42 = 195 fs (p. 8655)", verified: true, checked_on: "2027-01-01" },
    { citation: "J. Hu et al., CLEO 2008, paper CMDD2 (not opened)", what_it_supports: "Raman fR = 0.1, as quoted by Ung and Skorobogatiy, whose own value is 0.115", verified: false, checked_on: null }
  ]
};

// ../../data/materials/ge10as23se67.json
var ge10as23se67_default = {
  id: "ge10as23se67",
  name: "Germanium arsenic selenide glass (Ge\u2081\u2080As\u2082\u2083.\u2084Se\u2086\u2086.\u2086)",
  sellmeier: { a0: 2.7742, terms: [{ a: 2.8928, wavelength_um: 0.4047 }, { a: 0.73204, wavelength_um: 38.537 }] },
  index_range_nm: [700, 3e4],
  n2_m2_per_W: null,
  raman: null,
  sources: [
    { citation: "H. G. Dantanarayana et al., Opt. Mater. Express 4, 1444 (2014)", doi: "10.1364/OME.4.001444", what_it_supports: "the index: Eq. (4) and Table 1, Sellmeier II (1,1), within 0.1 % over the glass's transparent window, about 0.7 to 30 \xB5m (section 4.1)", verified: true, checked_on: "2026-12-27" },
    { citation: "none read", what_it_supports: "n2 and the Raman response: no source has been read, so none is given; this glass is used as a cladding only", verified: false, checked_on: null }
  ]
};

// ../../data/materials/fused-silica.json
var fused_silica_default = {
  id: "fused-silica",
  name: "Fused silica (SiO\u2082)",
  sellmeier: "fusedSilica",
  index_range_nm: [210, 3710],
  n2_m2_per_W: 26e-21,
  raman: ["blowwood", "linagrawal", "hollenbeck"],
  sources: [
    { citation: "I. H. Malitson, J. Opt. Soc. Am. 55, 1205 (1965)", doi: "10.1364/JOSA.55.001205", what_it_supports: "Sellmeier formula: all six constants (p. 1205), fitted to 60 wavelengths from 0.21 to 3.71 \xB5m at 20 \xB0C. The vendored copy is evaluated to 6.7 \xB5m, a limit the paper does not give; past 3.71 \xB5m it is an extrapolation", verified: true, checked_on: "2026-12-27" },
    { citation: "G. P. Agrawal, Nonlinear Fiber Optics (Academic Press), the value used in photonics-calculators fiber-nonlinear.ts (SILICA_N2)", what_it_supports: "n2 = 2.6e-20 m\xB2/W", verified: false, checked_on: null },
    { citation: "K. J. Blow and D. Wood, IEEE J. Quantum Electron. 25, 2665 (1989)", doi: "10.1109/3.40655", what_it_supports: "Raman response, single oscillator (SPEC \xA71.5)", verified: false, checked_on: null },
    { citation: "Q. Lin and G. P. Agrawal, Opt. Lett. 31, 3086 (2006)", doi: "10.1364/OL.31.003086", what_it_supports: "Raman response with the boson peak (SPEC \xA71.5): \u03C41 = 12.2 fs, \u03C42 = 32 fs, \u03C4b = 96 fs, fa = 0.75, fb = 0.21, fc = 0.04 and fR = 0.245, chosen in the paper for n2 = 2.6e-20 m\xB2/W (p. 3087)", verified: true, checked_on: "2026-12-26" },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "Raman response, 13 modes (SPEC \xA71.5): all 52 numbers of the table", verified: true, checked_on: "2026-12-26" },
    { citation: "gnlse-python, raman_response.py", what_it_supports: "fR = 0.2 for the 13-mode response: that code's convention. The 2002 paper prints no fraction for it; about 0.22 would give the measured peak gain (docs/papers-read-2026-12-26.md)", verified: false, checked_on: null },
    { citation: "Continuum source check, docs/source-check-constants.md, rows 1 to 4 and 29", what_it_supports: "n2: inside the published spread, 19 % above a 2026 measurement at 1024 nm. Raman: the time constants and the 13 modes match a second paper's table; since then the 2006 paper was read and prints fR = 0.245, and the 2002 paper prints no fR for its 13 modes", verified: false, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "n2 = 2.6e-20 m\xB2/W kept: within the published spread. Femtosecond values in bulk glass near 1 \xB5m are about 2.2e-20", verified: false, checked_on: null }
  ]
};

// ../../data/materials/silicon.json
var silicon_default = {
  id: "silicon",
  name: "Silicon (Si)",
  sellmeier: "si",
  n2_m2_per_W: 45e-19,
  raman: { fR: 0.043, tau1_fs: 10.2, tau2_fs: 3030 },
  sources: [
    { citation: "B. Tatian, Appl. Opt. 23, 4477 (1984)", doi: "10.1364/AO.23.004477", what_it_supports: "Sellmeier formula at 26 \xB0C: all six constants (Table III, p. 4481), a fit to the points of Salzberg and Villa", verified: true, checked_on: "2027-01-01" },
    { citation: "C. D. Salzberg and J. J. Villa, J. Opt. Soc. Am. 47, 244 (1957)", doi: "10.1364/JOSA.47.000244", what_it_supports: "the 30 points behind that formula, 1.357 to 11.04 \xB5m at 26 \xB0C (Table II), stated to \xB1 2e-4. The formula is within 3.6e-4 of each", verified: true, checked_on: "2027-01-01" },
    { citation: "M. Dinu, F. Quochi and H. Garcia, Appl. Phys. Lett. 82, 2954 (2003)", doi: "10.1063/1.1571665", what_it_supports: "n2 = 4.5e-18 m\xB2/W along \u27E8110\u27E9 (4.3e-18 along \u27E8111\u27E9), Z-scan in bulk silicon at 1540 nm, \xB1 15 %", verified: true, checked_on: "2026-12-26" },
    { citation: "Q. Lin, O. J. Painter and G. P. Agrawal, Opt. Express 15, 16604 (2007), as cited in SPEC \xA74.5", what_it_supports: "Raman \u03C41 = 10.2 fs and \u03C42 = 3.03 ps, by our arithmetic from its shift of 15.6 THz and width of 105 GHz. Two-photon absorption and free carriers are not modelled (SPEC \xA76 session 7), so no silicon waveguide record ships yet", verified: true, checked_on: "2026-12-26" },
    { citation: "SPEC \xA74.5 (no source found)", what_it_supports: "Raman fR = 0.043: not found in the parts of Lin 2007 that were read. With n2 = 4.5e-18 m\xB2/W it means a gain of about 24 cm/GW, inside the 4.3 to 76 cm/GW that paper quotes", verified: false, checked_on: null },
    { citation: "Continuum source check, docs/source-check-constants.md, rows 14, 15 and 17", what_it_supports: "n2: twice one opened measurement (2.21e-18 m\xB2/W), close to two reviews. Raman: \u03C41 and \u03C42 match values quoted from Lin 2007; fR depends on the waveguide, and one paper has 0.026", verified: false, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "n2 = 4.5e-18 m\xB2/W and Raman fR = 0.043 kept. Use n2, two-photon absorption and the Raman fraction only as one set from one source: the fraction goes as 1/n2", verified: false, checked_on: null }
  ]
};

// ../../data/materials/zblan.json
var zblan_default = {
  id: "zblan",
  name: "ZBLAN fluoride glass",
  sellmeier: "zblan",
  n2_m2_per_W: 21e-21,
  raman: { fR: 0.062, gain_bands: [{ shift_THz: 17.4, width_THz: 0.68, gain: 0.54 }, { shift_THz: 12.4, width_THz: 3.5, gain: 0.25 }] },
  sources: [
    { citation: "F. Gan, J. Non-Cryst. Solids 184, 9 (1995)", doi: "10.1016/0022-3093(94)00592-3", what_it_supports: "Sellmeier formula: all four constants (Eq. 1, p. 11; Table 2, p. 12). The measurements run from 0.365 to 5.6 \xB5m over five glasses; the points for ZBLAN end near 3.3 \xB5m, read by eye from Fig. 6, and the formula is used to 3.5 \xB5m. It gives zero dispersion at 1.709 \xB5m where Table 3 prints 1.724", verified: true, checked_on: "2026-12-27" },
    { citation: "SPEC \xA74.5 (no citation given there; marked verify)", what_it_supports: "n2 = 2.1e-20 m\xB2/W", verified: false, checked_on: null },
    { citation: "C. Agger et al., J. Opt. Soc. Am. B 29, 635 (2012)", doi: "10.1364/JOSAB.29.000635", what_it_supports: "n2 = 2.1e-20 m\xB2/W, which the paper calls the generally accepted value (p. 637), and fR \u2248 0.062 from the gain measured in a ZBLAN fibre at 1650 nm (p. 639). The Raman response is that gain: two Gaussians at 17.4 and 12.4 THz, widths 0.68 and 3.5 THz, gains 0.54 and 0.25e-11 cm/W at 1060 nm (Eq. 11, Table 1)", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum source check, docs/source-check-constants.md, rows 5 and 6", what_it_supports: "n2: printed in papers that take it from elsewhere; others use 2.55e-20 and 2.93e-20 m\xB2/W. fR: other papers print 0.097 and 0.193", verified: false, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "no Raman until Agger et al. 2012 was read; added after that, on the owner's word of 26 Dec 2026. Other published fractions run to 0.24, each with its own response shape", verified: false, checked_on: null }
  ]
};

// ../../data/fibres/corning-smf-28.json
var corning_smf_28_default = {
  id: "corning-smf-28",
  name: "Corning SMF-28",
  kind: "smf",
  description: "Standard telecom single-mode fibre, as \u03B22 to \u03B25 about 1550 nm of the datasheet's formula D(\u03BB) = (S0/4)(\u03BB \u2212 \u03BB0\u2074/\u03BB\xB3) with \u03BB0 = 1314 nm (the middle of Corning's 1304 to 1324 nm) and S0 = 0.092 ps/(nm\xB2\xB7km) (its upper limit). A step-index model with a silica-like core puts its zero dispersion 10 to 30 nm short of the datasheet (docs/session-3.md), so the datasheet expansion is used.",
  dispersion: {
    type: "taylor",
    wavelength_nm: 1550,
    betas_ps_k_per_m: [-0.0219855, 131571e-9, -369458e-12, 152008e-14],
    valid_range_nm: [1260, 1625]
  },
  nonlinearity: { n2_m2_per_W: 26e-21, aeff_um2: 85 },
  raman: "hollenbeck",
  loss_dB_per_km: 0.2,
  sources: [
    { citation: "Corning SMF-28e+ and SMF-28 Ultra optical fibre, product information PI1463 and PI1424 (July 2025)", what_it_supports: "Zero dispersion 1304 to 1324 nm, slope there \u2264 0.092 ps/(nm\xB2\xB7km), D \u2264 18 ps/(nm\xB7km) at 1550 nm, loss \u2264 0.20 and \u2264 0.18 dB/km at 1550 nm. The record's own choice within them: 1314 nm and 0.092", verified: true, checked_on: "2026-12-22" },
    { citation: "J. K. Andersen et al., J. Lightwave Technol. 16, 2328 (1998)", doi: "10.1109/50.736599", what_it_supports: "n2/Aeff = 3.0e-10 /W measured in 407 m of SMF-28, light linearly polarised; our 2.6e-20 m\xB2/W and 85 \xB5m\xB2 give 3.06e-10. The paper takes 86.6 \xB5m\xB2 from Corning. Over kilometres the polarisation wanders and the fibre acts as if n2 were 8/9 of this (2.7e-10 /W measured). See docs/smf-28-n2-aeff-sources.md", verified: true, checked_on: "2026-12-26" },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "silica's measured Raman response, as 13 vibrational modes: all 52 numbers of the table", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum assumption", what_it_supports: "fR = 0.2 for that response, as gnlse-python has it: the paper prints no fraction for its 13 modes. About 0.22 would give the measured peak gain (docs/papers-read-2026-12-26.md)", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/dudley-2006-pcf.json
var dudley_2006_pcf_default = {
  id: "dudley-2006-pcf",
  name: "Dudley 2006 PCF",
  kind: "pcf",
  description: "The photonic crystal fibre of Dudley, Genty & Coen (2006), Sec. V.A and Fig. 3: zero dispersion at 780 nm, pumped at 835 nm, with the paper's self-steepening time 0.56 fs. The benchmark and the default preset (SPEC \xA73.5).",
  dispersion: {
    type: "taylor",
    wavelength_nm: 835,
    betas_ps_k_per_m: [-0.01183, 81038e-9, -95205e-12, 20737e-14, -53943e-17, 13486e-19, -25495e-22, 30524e-25, -1714e-27],
    valid_range_nm: [450, 1400]
  },
  nonlinearity: { gamma_per_W_m: 0.11, wavelength_nm: 835 },
  raman: "blowwood",
  shock_time_fs: 0.56,
  loss_dB_per_km: 0,
  sources: [
    { citation: "J. M. Dudley, G. Genty and S. Coen, Rev. Mod. Phys. 78, 1135 (2006)", doi: "10.1103/RevModPhys.78.1135", what_it_supports: "\u03B22 \u2026 \u03B210 at 835 nm (p. 1148, Table I); \u03B3 = 0.11 /(W\xB7m) at 835 nm (p. 1147, Sec. V.A); no loss (p. 1144, after Eq. 2); fR = 0.18 and the Blow\u2013Wood form as an equivalent choice (p. 1144); \u03C4_shock = 0.56 fs (p. 1148, from its Eq. 3). Read by the owner: docs/check-dudley-2006.md", verified: true, checked_on: "2026-11-22" },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002), which gives the Blow and Wood (1989) form", doi: "10.1364/JOSAB.19.002886", what_it_supports: "the Raman response's \u03C41 = 12.2 fs and \u03C42 = 32 fs, with fR = 0.18 (the Blow\u2013Wood model; Dudley et al. 2006 name it but give no \u03C4 values)", verified: true, checked_on: "2026-12-26" },
    { citation: "gnlse-python, examples/test_Dudley.py (WUST-FOG, arXiv:2110.00298)", url: "https://arxiv.org/abs/2110.00298", what_it_supports: "a second transcription: the same nine coefficients, digit for digit, 835 nm, \u03B3 = 0.11 /(W\xB7m), no loss (repository commit 214af17). Its example differs from this record in one value: the self-steepening time is 1/\u03C90", verified: true, checked_on: "2026-12-27" },
    { citation: "Continuum session 3 (assumption)", what_it_supports: "valid_range_nm: the paper states no fit range; 450 to 1400 nm is the span of its Fig. 3 spectrum", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/generic-silica-pcf.json
var generic_silica_pcf_default = {
  id: "generic-silica-pcf",
  name: "Generic silica PCF",
  kind: "pcf",
  description: "Silica photonic crystal fibre from the Saitoh\u2013Koshiba relations; set the pitch \u039B and the hole ratio d/\u039B (0.2 to 0.8). Defaults: \u039B = 1.6 \xB5m, d/\u039B = 0.6, zero dispersion near 808 nm. Loss is set to 0, an assumption.",
  dispersion: { type: "pcf_saitoh_koshiba", pitch_um: 1.6, d_over_pitch: 0.6 },
  nonlinearity: { n2_m2_per_W: 26e-21, aeff_um2: "from_model" },
  raman: "hollenbeck",
  loss_dB_per_km: 0,
  sources: [
    { citation: "K. Saitoh and M. Koshiba, Opt. Express 13, 267 (2005)", doi: "10.1364/OPEX.13.000267", what_it_supports: "effective index: all 56 numbers of the V and W fits (Tables 1 and 2), for 0.2 \u2264 d/\u039B \u2264 0.8, \u03BB/\u039B < 2, V > 0.85 and W > 0.1. The paper takes 1.45 for the glass and adds its dispersion apart; here the glass has its own index, which moves the zero-dispersion wavelength by 2 to 3 nm", verified: true, checked_on: "2026-12-27" },
    { citation: "M. D. Nielsen, N. A. Mortensen and J. R. Folkenberg, Mode-field radius of photonic crystal fibers expressed by the V-parameter, arXiv:physics/0309030 (2003)", url: "https://arxiv.org/abs/physics/0309030", what_it_supports: "effective area \u03C0w\xB2 from the mode-field radius: the fit's three constants, 0.7078, 0.2997 and 0.0037, within 1 % of the paper's own data", verified: true, checked_on: "2026-12-27" },
    { citation: "Continuum source check, docs/source-check-constants.md, row 1", what_it_supports: "n2 = 2.6e-20 m\xB2/W: a textbook value; a 2023 compilation lists 1.8 to 2.8e-20 from 1 to 1.6 \xB5m", verified: false, checked_on: null },
    { citation: 'Continuum source check, docs/source-check-constants.md, "Not literature values"', what_it_supports: "loss set to 0: an assumption, not a measured value. Pitch 1.6 \xB5m and d/\u039B 0.6: illustrative defaults", verified: false, assumption: true, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "n2 = 2.6e-20 m\xB2/W kept: within the published spread. Femtosecond values in bulk glass near 1 \xB5m are about 2.2e-20", verified: false, checked_on: null },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "silica's measured Raman response, as 13 vibrational modes: all 52 numbers of the table", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum assumption", what_it_supports: "fR = 0.2 for that response, as gnlse-python has it: the paper prints no fraction for its 13 modes. About 0.22 would give the measured peak gain (docs/papers-read-2026-12-26.md)", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/generic-step-index.json
var generic_step_index_default = {
  id: "generic-step-index",
  name: "Generic step-index fibre",
  kind: "smf",
  description: "LP01 mode of a step-index fibre with a fused-silica cladding; set the core radius and the NA. The core index is the cladding's plus a constant \u0394n, so a doped core's extra material dispersion is not modelled. Loss is set to 0, an assumption.",
  dispersion: { type: "step_index", core_radius_um: 4.1, na: 0.12, na_wavelength_nm: 1550, cladding: "fused-silica", valid_range_nm: [600, 2e3] },
  nonlinearity: { n2_m2_per_W: 26e-21, aeff_um2: "from_model" },
  raman: "hollenbeck",
  loss_dB_per_km: 0,
  sources: [
    { citation: "LP01 eigenvalue equation, weak guidance (textbook; solved by photonics-calculators macro-bending-loss.ts lp01Mode)", what_it_supports: "n_eff(\u03BB) from V; effective area from the Petermann II radius", verified: false, checked_on: null },
    { citation: "Continuum session 3 (assumption)", what_it_supports: "valid_range_nm 600 to 2000 nm: single-mode, weakly guiding, inside the silica Sellmeier range", verified: false, assumption: true, checked_on: null },
    { citation: "Continuum source check, docs/source-check-constants.md, rows 1, 9 and 10", what_it_supports: "core radius 4.1 \xB5m: Corning PI1463 prints an 8.2 \xB5m core. NA 0.12: a typical value, not from a data sheet (Corning prints 0.14, measured in the far field). n2 = 2.6e-20 m\xB2/W: a textbook value", verified: false, checked_on: null },
    { citation: 'Continuum source check, docs/source-check-constants.md, "Not literature values"', what_it_supports: "loss set to 0: an assumption, not a measured value", verified: false, assumption: true, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "n2 = 2.6e-20 m\xB2/W kept: within the published spread. Femtosecond values in bulk glass near 1 \xB5m are about 2.2e-20", verified: false, checked_on: null },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "silica's measured Raman response, as 13 vibrational modes: all 52 numbers of the table", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum assumption", what_it_supports: "fR = 0.2 for that response, as gnlse-python has it: the paper prints no fraction for its 13 modes. About 0.22 would give the measured peak gain (docs/papers-read-2026-12-26.md)", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/hnlf-1550.json
var hnlf_1550_default = {
  id: "hnlf-1550",
  name: "Highly nonlinear fibre (1550 nm)",
  kind: "smf",
  description: "A maker's standard highly nonlinear fibre (Lightera, formerly OFS), the version with zero dispersion at 1550 nm, as a D(\u03BB) table: slope 0.019 ps/(nm\xB2\xB7km), \u03B3 = 11.5 /(W\xB7km), loss 0.8 dB/km. These are the sheet's typical values: a real length has a dispersion within \xB1 1 ps/(nm\xB7km) and a slope within \xB1 0.004. The slope is taken as constant from 1300 to 1800 nm, and the Raman response is pure silica's.",
  dispersion: {
    type: "d_table",
    wavelength_nm: [1300, 1350, 1400, 1450, 1500, 1550, 1600, 1650, 1700, 1750, 1800],
    d_ps_per_nm_km: [-4.75, -3.8, -2.85, -1.9, -0.95, 0, 0.95, 1.9, 2.85, 3.8, 4.75]
  },
  nonlinearity: { gamma_per_W_m: 0.0115, wavelength_nm: 1550 },
  raman: "hollenbeck",
  loss_dB_per_km: 0.8,
  sources: [
    { citation: "Lightera (formerly OFS), Standard Highly-Non-Linear Optical Fiber, product page, lightera.com/p/standard-highly-non-linear-optical-fiber/", what_it_supports: "Dispersion at 1550 nm 0.0 \xB1 1.0 ps/(nm\xB7km) (item 80412z0), slope 0.019 \xB1 0.004 ps/(nm\xB2\xB7km), non-linear coefficient 11.5 /(W\xB7km) typical, attenuation 0.8 dB/km typical and at most 0.90, effective area 11.6 \xB5m\xB2 typical, cutoff below 1300 nm. Read from the owner's screenshots of the page", verified: true, checked_on: "2026-12-27" },
    { citation: "Continuum assumption", what_it_supports: "The slope is the same from 1300 to 1800 nm, and the sheet's slope, non-linear coefficient and loss, given without a wavelength, hold at 1550 nm", verified: false, assumption: true, checked_on: null },
    { citation: "Continuum assumption", what_it_supports: "Raman response of pure silica (Hollenbeck and Cantrell 2002, with fR = 0.2 as gnlse-python has it: that paper prints no fraction). The sheet gives none, and says that the core is doped with GeO2, which changes the Raman gain", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/large-core-silica.json
var large_core_silica_default = {
  id: "large-core-silica",
  name: "Large-core silica fibre (bulk estimate)",
  kind: "bulk",
  description: "A core so large that the mode sees bulk fused silica: n_eff = n(\u03BB) of the Malitson formula (SPEC \xA71.3, the first estimate for large cores), effective area 700 \xB5m\xB2. Loss is set to 0, an assumption.",
  dispersion: { type: "sellmeier", material: "fused-silica" },
  nonlinearity: { n2_m2_per_W: 26e-21, aeff_um2: 700 },
  raman: "hollenbeck",
  loss_dB_per_km: 0,
  sources: [
    { citation: "I. H. Malitson, J. Opt. Soc. Am. 55, 1205 (1965)", doi: "10.1364/JOSA.55.001205", what_it_supports: "the material dispersion (through data/materials/fused-silica.json), measured from 0.21 to 3.71 \xB5m", verified: true, checked_on: "2026-12-27" },
    { citation: "Continuum session 3 (assumption)", what_it_supports: "effective area 700 \xB5m\xB2: an illustrative large-mode-area value", verified: false, assumption: true, checked_on: null },
    { citation: "Continuum source check, docs/source-check-constants.md, row 1", what_it_supports: "n2 = 2.6e-20 m\xB2/W: a textbook value; a 2023 compilation lists 1.8 to 2.8e-20 from 1 to 1.6 \xB5m", verified: false, checked_on: null },
    { citation: 'Continuum source check, docs/source-check-constants.md, "Not literature values"', what_it_supports: "loss set to 0: an assumption, not a measured value", verified: false, assumption: true, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "n2 = 2.6e-20 m\xB2/W kept: within the published spread. Femtosecond values in bulk glass near 1 \xB5m are about 2.2e-20", verified: false, checked_on: null },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "silica's measured Raman response, as 13 vibrational modes: all 52 numbers of the table", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum assumption", what_it_supports: "fR = 0.2 for that response, as gnlse-python has it: the paper prints no fraction for its 13 modes. About 0.22 would give the measured peak gain (docs/papers-read-2026-12-26.md)", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/ideal-kerr-fibre.json
var ideal_kerr_fibre_default = {
  id: "ideal-kerr-fibre",
  name: "Ideal soliton fibre (\u03B22 only)",
  kind: "smf",
  description: "A test fibre with \u03B22 = \u221220 ps\xB2/km, \u03B3 = 1.3 /(W\xB7km), no loss and no Raman (switch Raman on per run): the fibre of SPEC \xA73.1 to \xA73.3, where a 1 ps pulse has L_D = 50 m and the fundamental soliton's peak power is 15.385 W. Not a product.",
  dispersion: { type: "taylor", wavelength_nm: 1550, betas_ps_k_per_m: [-0.02], valid_range_nm: [1e3, 2500] },
  nonlinearity: { gamma_per_W_m: 13e-4 },
  raman: null,
  loss_dB_per_km: 0,
  sources: [
    { citation: "SPEC \xA73.1 (a normalised test case)", what_it_supports: "|\u03B22| = 20 ps\xB2/km and \u03B3 = 1.3 /(W\xB7km) are what \xA73.1's L_D = 50 m and P1 = 15.385 W at T0 = 1 ps imply; the wavelength (1550 nm) is a choice: the cases are wavelength-free", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/generic-zblan-step-index.json
var generic_zblan_step_index_default = {
  id: "generic-zblan-step-index",
  name: "Generic ZBLAN step-index fibre",
  kind: "zblan",
  description: "LP01 mode of a step-index fibre with a ZBLAN cladding (Gan's Sellmeier formula); set the core radius and the NA. The defaults are illustrative, not a product's: SPEC \xA74.5 asks for a supplier's core and NA, still to be read. Loss is set to 0, an assumption. The Raman response is the gain Agger et al. (2012) measured in one ZBLAN fibre; other fibres and mixtures differ.",
  dispersion: { type: "step_index", core_radius_um: 4.5, na: 0.2, na_wavelength_nm: 2e3, cladding: "zblan", valid_range_nm: [1e3, 3500] },
  nonlinearity: { n2_m2_per_W: 21e-21, aeff_um2: "from_model" },
  raman: { fR: 0.062, gain_bands: [{ shift_THz: 17.4, width_THz: 0.68, gain: 0.54 }, { shift_THz: 12.4, width_THz: 3.5, gain: 0.25 }] },
  loss_dB_per_km: 0,
  sources: [
    { citation: "LP01 eigenvalue equation, weak guidance (textbook; solved by photonics-calculators macro-bending-loss.ts lp01Mode)", what_it_supports: "n_eff(\u03BB) from V; effective area from the Petermann II radius", verified: false, checked_on: null },
    { citation: "Continuum session 5 (assumption)", what_it_supports: "core radius 4.5 \xB5m, NA 0.2 at 2000 nm: illustrative defaults, not a product; valid_range_nm 1000 to 3500 nm, inside the Gan Sellmeier range", verified: false, assumption: true, checked_on: null },
    { citation: "the ZBLAN material record", what_it_supports: "n2 = 2.1e-20 m\xB2/W and the Raman response (Agger et al. 2012, pp. 637 to 639)", verified: false, checked_on: null },
    { citation: "Continuum source check, docs/source-check-constants.md, row 5", what_it_supports: "n2 = 2.1e-20 m\xB2/W: printed in papers that take it from elsewhere; others use 2.55e-20 and 2.93e-20", verified: false, checked_on: null },
    { citation: 'Continuum source check, docs/source-check-constants.md, "Not literature values"', what_it_supports: "loss set to 0: an assumption, not a measured value", verified: false, assumption: true, checked_on: null },
    { citation: "Owner's decision, 24 Dec 2026, docs/study-disputed-constants.md", what_it_supports: "no Raman until Agger et al. 2012 was read; added after that, on the owner's word of 26 Dec 2026", verified: false, checked_on: null }
  ]
};

// ../../data/fibres/chalcogenide-step-index.json
var chalcogenide_step_index_default = {
  id: "chalcogenide-step-index",
  name: "Chalcogenide step-index fibre (As\u2084\u2080Se\u2086\u2080 core)",
  kind: "chalcogenide",
  description: "The mid-infrared fibre of Petersen et al. (2014): an As\u2084\u2080Se\u2086\u2080 core about 16 \xB5m across in Ge\u2081\u2080As\u2082\u2083.\u2084Se\u2086\u2086.\u2086, NA about 1, zero dispersion near 5.8 \xB5m. The index of both glasses is the formula of Dantanarayana et al. (2014). The LP01 mode is the weak-guidance one, though the NA is large: its zero dispersion is 0.05 \xB5m above an exact solution's. Use it below about 0.4 MW at 6.3 \xB5m: above that a beam is expected to collapse by self-focusing, which this model leaves out, so the paper's 2.29 MW run is not reproduced. Loss is set to 0, an assumption: the real fibre has absorption peaks at 2.9, 4.6 and 6.3 \xB5m and absorbs strongly past 12 \xB5m, which a run can take from a loss table. The stated range ends at 13.3 \xB5m, the longest wavelength the paper saw leave the fibre. Two-photon absorption, below about 1.4 \xB5m, is left out too.",
  dispersion: { type: "step_index", core_radius_um: 8, core: "as40se60", cladding: "ge10as23se67", valid_range_nm: [700, 13300] },
  nonlinearity: { n2_m2_per_W: 4893e-21, aeff_um2: "from_model" },
  raman: { fR: 0.1, tau1_fs: 23.1, tau2_fs: 195 },
  loss_dB_per_km: 0,
  sources: [
    { citation: "C. R. Petersen et al., Nat. Photonics 8, 830 (2014)", doi: "10.1038/nphoton.2014.213", what_it_supports: "the two glasses, a core of 15.67 by 16.48 \xB5m (p. 2), n2 = 4.893e-18 m\xB2/W (p. 3); their D = 3.24 ps/(nm\xB7km) and \u03B3 = 0.04 /(W\xB7m) at 6.3 \xB5m and zero dispersion at 5.83 \xB5m, which this record gives as 3.21, 0.0398 and 5.80", verified: true, checked_on: "2026-12-27" },
    { citation: "H. G. Dantanarayana et al., Opt. Mater. Express 4, 1444 (2014)", doi: "10.1364/OME.4.001444", what_it_supports: "the index of both glasses (the material records)", verified: true, checked_on: "2026-12-27" },
    { citation: "LP01 eigenvalue equation, weak guidance (textbook; solved by photonics-calculators macro-bending-loss.ts lp01Mode)", what_it_supports: "n_eff(\u03BB) from V; effective area (\u222B\u03C8\xB2dA)\xB2/\u222B\u03C8\u2074dA of the same mode. NA is about 1, so the mode is approximate", verified: false, checked_on: null },
    { citation: "B. Ung and M. Skorobogatiy, Opt. Express 18, 8647 (2010)", doi: "10.1364/OE.18.008647", what_it_supports: "Raman \u03C41 = 23.1 fs, \u03C42 = 195 fs for As\u2082Se\u2083 (p. 8655)", verified: true, checked_on: "2027-01-01" },
    { citation: "J. Hu et al., CLEO 2008, paper CMDD2 (not opened)", what_it_supports: "Raman fR = 0.1, as quoted by Ung and Skorobogatiy, whose own value is 0.115", verified: false, checked_on: null },
    { citation: "Continuum, 27 Dec 2026 (assumption)", what_it_supports: "a round core of radius 8 \xB5m for the paper's slightly oval one; loss 0; one fixed mode, though the fibre guides several; valid_range_nm 700 to 13300 nm, inside the glasses' formulas, which reach 30 \xB5m", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/mollenauer-1980-smf.json
var mollenauer_1980_smf_default = {
  id: "mollenauer-1980-smf",
  name: "Mollenauer 1980 fibre",
  kind: "smf",
  description: "The single-mode silica fibre of the first soliton experiment (Mollenauer, Stolen & Gordon 1980): D = 16 ps/(nm\xB7km), anomalous, at 1.55 \xB5m, about 1 dB/km. \u03B3 is set by the soliton power the paper measured. Kerr effect only, as in the paper's equation.",
  dispersion: { type: "taylor", wavelength_nm: 1550, betas_ps_k_per_m: [-0.020407], valid_range_nm: [1500, 1600] },
  nonlinearity: { gamma_per_W_m: 10436e-7, wavelength_nm: 1550 },
  raman: null,
  loss_dB_per_km: 1,
  sources: [
    { citation: "L. F. Mollenauer, R. H. Stolen and J. P. Gordon, Phys. Rev. Lett. 45, 1095 (1980)", doi: "10.1103/PhysRevLett.45.1095", what_it_supports: "D at 1.55 \xB5m (p. 1096; printed \u221216, their sign for anomalous dispersion), so \u03B22 = \u221220.4 ps\xB2/km; loss about 1 dB/km (p. 1097); \u03B3 = |\u03B22|/(P1\xB7T0\xB2) from the average measured soliton power P1 = 1.24 W with 7 ps FWHM (p. 1097). From the core size the paper calculates 1.0 W, which would make \u03B3 1.24 times larger; the equation has no Raman term", verified: true, checked_on: "2026-12-28" },
    { citation: "Continuum (assumption)", what_it_supports: "valid_range_nm: the paper gives the dispersion at 1.55 \xB5m only, and its spectra are about 1 nm wide; no third-order dispersion", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/tai-1986-smf.json
var tai_1986_smf_default = {
  id: "tai-1986-smf",
  name: "Tai 1986 fibre",
  kind: "smf",
  description: "The single-mode silica fibre in which modulation instability was first seen (Tai, Hasegawa & Tomita 1986): D = 2.4 ps/(nm\xB7km), anomalous, at 1.319 \xB5m, 0.67 dB/km. Kerr effect only, as in the paper's equation; the paper sees Raman light above 10 W in 1 km.",
  dispersion: { type: "taylor", wavelength_nm: 1319, betas_ps_k_per_m: [-22167e-7], valid_range_nm: [1290, 1350] },
  nonlinearity: { gamma_per_W_m: 156e-5, wavelength_nm: 1319 },
  raman: null,
  loss_dB_per_km: 0.67,
  sources: [
    { citation: "K. Tai, A. Hasegawa and A. Tomita, Phys. Rev. Lett. 56, 135 (1986)", doi: "10.1103/PhysRevLett.56.135", what_it_supports: "D at 1.319 \xB5m (p. 135; printed \u22122.4, their sign for anomalous dispersion), so \u03B22 = \u22122.22 ps\xB2/km; loss 0.67 dB/km (Fig. 1); \u03B3 from the effective area of 97 \xB5m\xB2 the paper fits to its measured periods (p. 136) and n2 = 1.22e-22 m\xB2/V\xB2 (p. 135), which is 3.2e-20 m\xB2/W", verified: true, checked_on: "2026-12-28" },
    { citation: "Continuum (assumption)", what_it_supports: "valid_range_nm, and no third-order dispersion: the paper names the zero-dispersion wavelength, 1.29 \xB5m, but its theory uses the value at 1.319 \xB5m alone", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/tomlinson-1985-smf.json
var tomlinson_1985_smf_default = {
  id: "tomlinson-1985-smf",
  name: "Tomlinson 1985 fibre",
  kind: "smf",
  description: "The fibre of the optical wave-breaking paper (Tomlinson, Stolen & Johnson 1985): normal dispersion at 532 nm, 16 dB/km. The paper gives its pulse as a scaled amplitude, A = 173, so only \u03B3 times the power is known: \u03B3 here is a round number, and 529 W with it gives A = 173.",
  dispersion: { type: "taylor", wavelength_nm: 532, betas_ps_k_per_m: [0.067263], valid_range_nm: [500, 565] },
  nonlinearity: { gamma_per_W_m: 0.01, wavelength_nm: 532 },
  raman: null,
  loss_dB_per_km: 16,
  sources: [
    { citation: "W. J. Tomlinson, R. H. Stolen and A. M. Johnson, Opt. Lett. 10, 457 (1985)", doi: "10.1364/OL.10.000457", what_it_supports: "loss 16 dB/km at 0.53 \xB5m; the normalising length z0 = 8.88 km for t0 = 19.5 ps (p. 458), so \u03B22 = \u03C0\xB7t0\xB2/(2\xB7z0) = 67.3 ps\xB2/km; dispersion, Kerr effect and loss only (Eq. 1)", verified: true, checked_on: "2026-12-28" },
    { citation: "L. F. Mollenauer, R. H. Stolen and J. P. Gordon, Phys. Rev. Lett. 45, 1095 (1980)", doi: "10.1103/PhysRevLett.45.1095", what_it_supports: "the definition of z0 (p. 1097), which Tomlinson et al. take from an earlier paper not opened here. It fits: silica itself has 65.8 ps\xB2/km at 532 nm", verified: true, checked_on: "2026-12-28" },
    { citation: "Continuum (assumption)", what_it_supports: "\u03B3 = 0.01 /(W\xB7m), a round number: the results depend only on \u03B3 times the power, which A = 173 fixes; valid_range_nm", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/dudley-2008-pcf.json
var dudley_2008_pcf_default = {
  id: "dudley-2008-pcf",
  name: "Dudley 2008 PCF (rogue waves)",
  kind: "pcf",
  description: "The photonic crystal fibre of the rogue-wave simulations of Dudley, Genty & Eggleton (2008): zero dispersion near 1055 nm, pumped at 1060 nm, with the paper's self-steepening time of 0.66 fs. Its \u03B24 is the one the same authors print in their next paper; the arXiv version of this one has a misprint, 100 times larger.",
  dispersion: {
    type: "taylor",
    wavelength_nm: 1060,
    betas_ps_k_per_m: [-41e-5, 687e-7, -929e-10, 245e-12, -979e-15, 395e-17, -112e-19, 19e-21, -151e-25],
    valid_range_nm: [850, 1350]
  },
  nonlinearity: { gamma_per_W_m: 0.015, wavelength_nm: 1060 },
  raman: "hollenbeck",
  shock_time_fs: 0.66,
  loss_dB_per_km: 0,
  sources: [
    { citation: "J. M. Dudley, G. Genty and B. J. Eggleton, Opt. Express 16, 3644 (2008)", doi: "10.1364/OE.16.003644", url: "https://arxiv.org/abs/0801.2760", what_it_supports: "\u03B22, \u03B23 and \u03B25 \u2026 \u03B210 at 1060 nm, \u03B3 = 0.015 /(W\xB7m), \u03C4_shock = 0.66 fs; fR = 0.18 with the measured Raman response of silica; no loss in its Eq. (1)", verified: true, checked_on: "2026-12-28" },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "the form of silica's measured Raman response used here", verified: true, checked_on: "2026-12-26" },
    { citation: "G. Genty, J. M. Dudley and B. J. Eggleton, Appl. Phys. B 94, 187 (2009), arXiv version", url: "https://arxiv.org/abs/0809.2388", what_it_supports: "\u03B24 = \u22129.29e-5 ps\u2074/km, with \u03B23 and \u03B25 \u2026 \u03B210 the same. (Its \u03B22, \u22120.820 ps\xB2/km, is not used: the gain curve in Fig. 3(a) of the 2008 paper gives \u22120.41, as that paper prints.) The arXiv version of the 2008 paper prints \u03B24 = \u22129.29e-3, which leaves the fibre with no zero-dispersion wavelength, where the paper says 1055 nm; \u22129.29e-5 puts it at 1056 nm and gives the paper's spectrum, and \u22129.29e-4 does not (docs/preset-papers-2026-12-28.md)", verified: true, checked_on: "2026-12-29" },
    { citation: "Continuum (assumption)", what_it_supports: "valid_range_nm: the paper states no fit range; 850 to 1350 nm is about the span of its Fig. 1", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/kibler-2010-hnlf.json
var kibler_2010_hnlf_default = {
  id: "kibler-2010-hnlf",
  name: "Kibler 2010 highly nonlinear fibre (Peregrine soliton)",
  kind: "smf",
  description: "The 900 m of highly nonlinear silica fibre in which Kibler et al. (2010) made the first Peregrine soliton: weak anomalous dispersion at 1554.53 nm, pumped by a continuous wave with one sideband.",
  dispersion: {
    type: "taylor",
    wavelength_nm: 1554.53,
    betas_ps_k_per_m: [-885e-6, 1331e-8],
    valid_range_nm: [1530, 1590]
  },
  nonlinearity: { gamma_per_W_m: 0.01, wavelength_nm: 1554.53 },
  raman: "hollenbeck",
  loss_dB_per_km: 1,
  sources: [
    { citation: "B. Kibler, J. Fatome, C. Finot, G. Millot, F. Dias, G. Genty, N. Akhmediev and J. M. Dudley, Nature Phys. 6, 790 (2010)", doi: "10.1038/nphys1740", what_it_supports: "\u03B22 = \u22128.85e-28 s\xB2/m and \u03B23 = 1.331e-41 s\xB3/m at 1554.53 nm, \u03B3 = 0.01 /(W\xB7m), 1 dB/km, 900 m; Raman scattering in its generalised simulations, which gave essentially what the plain equation gives at these powers", verified: true, checked_on: "2026-12-31" },
    { citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)", doi: "10.1364/JOSAB.19.002886", what_it_supports: "the form of silica's measured Raman response used here", verified: true, checked_on: "2026-12-26" },
    { citation: "Continuum (assumption)", what_it_supports: "valid_range_nm: the paper states no fit range; 1530 to 1590 nm is the span of its spectra (Figs 4 and 5)", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/fibres/ideal-kerr-beta3.json
var ideal_kerr_beta3_default = {
  id: "ideal-kerr-beta3",
  name: "Ideal soliton fibre with \u03B23",
  kind: "smf",
  description: "The ideal soliton fibre (\u03B22 = \u221220 ps\xB2/km, \u03B3 = 1.3 /(W\xB7km), no loss, no Raman) with third-order dispersion, \u03B23 = 0.96 ps\xB3/km: a soliton of T0 = 100 fs then has \u03B5 = \u03B23/(6\xB7|\u03B22|\xB7T0) = 0.08 in the scaled equation of Akhmediev & Karlsson (1995). Not a product.",
  dispersion: { type: "taylor", wavelength_nm: 1550, betas_ps_k_per_m: [-0.02, 96e-5], valid_range_nm: [1300, 1900] },
  nonlinearity: { gamma_per_W_m: 13e-4 },
  raman: null,
  loss_dB_per_km: 0,
  sources: [
    { citation: "N. Akhmediev and M. Karlsson, Phys. Rev. A 51, 2602 (1995)", doi: "10.1103/PhysRevA.51.2602", what_it_supports: "the scaled equation, in which \u03B5 alone sets the third-order dispersion (Eqs. 1 to 5); no loss, no Raman", verified: true, checked_on: "2026-12-28" },
    { citation: "Continuum (assumption)", what_it_supports: "every number: the paper works in scaled units. \u03B22, \u03B3 and the wavelength are those of the ideal soliton fibre; \u03B5 = 0.08 is chosen so that the radiation is easy to see; valid_range_nm", verified: false, assumption: true, checked_on: null }
  ]
};

// ../../data/references.json
var references_default = {
  description: "References of the presets (SPEC \xA75.3) and of SPEC \xA71.6. `citation` is as SPEC gives it; `doi` is set only where a source in this repository gives one (records, vendored data). scripts/crossref.mjs checks each on Crossref (by DOI, or by a bibliographic search) and writes data/verification/crossref.json; nothing here counts as checked until that file says so.",
  references: [
    { key: "dudley2006", family: "Dudley", citation: "J. M. Dudley, G. Genty and S. Coen, Rev. Mod. Phys. 78, 1135 (2006)", doi: "10.1103/RevModPhys.78.1135" },
    { key: "ranka2000", family: "Ranka", citation: "J. K. Ranka, R. S. Windeler and A. J. Stentz, Opt. Lett. 25, 25 (2000)", doi: null },
    { key: "mollenauer1980", family: "Mollenauer", citation: "L. F. Mollenauer, R. H. Stolen and J. P. Gordon, Phys. Rev. Lett. 45, 1095 (1980)", doi: null },
    { key: "satsuma1974", family: "Satsuma", citation: "J. Satsuma and N. Yajima, Prog. Theor. Phys. Suppl. 55, 284 (1974)", doi: "10.1143/PTPS.55.284", note: "SPEC gives authors and year only; the journal, volume and page were confirmed on the paper itself on 2026-12-31" },
    { key: "mitschke1986", family: "Mitschke", citation: "F. M. Mitschke and L. F. Mollenauer, Opt. Lett. 11, 659 (1986)", doi: null },
    { key: "gordon1986", family: "Gordon", citation: "J. P. Gordon, Opt. Lett. 11, 662 (1986)", doi: null },
    { key: "tai1986", family: "Tai", citation: "K. Tai, A. Hasegawa and A. Tomita, Phys. Rev. Lett. 56, 135 (1986)", doi: null },
    { key: "akhmediev1995", family: "Akhmediev", citation: "N. Akhmediev and M. Karlsson, Phys. Rev. A 51, 2602 (1995)", doi: null },
    { key: "husakou2001", family: "Husakou", citation: "A. V. Husakou and J. Herrmann, Phys. Rev. Lett. 87, 203901 (2001)", doi: null },
    { key: "dudley2002", family: "Dudley", citation: "J. M. Dudley and S. Coen, Opt. Lett. 27, 1180 (2002)", doi: null },
    { key: "tomlinson1985", family: "Tomlinson", citation: "W. J. Tomlinson, R. H. Stolen and A. M. Johnson, Opt. Lett. 10, 457 (1985)", doi: null },
    { key: "heidt2011", family: "Heidt", citation: "A. M. Heidt et al., Opt. Express 19, 3775 (2011)", doi: null },
    { key: "solli2007", family: "Solli", citation: "D. R. Solli et al., Nature 450, 1054 (2007)", doi: null },
    { key: "dudley2008", family: "Dudley", citation: "J. M. Dudley, G. Genty and B. J. Eggleton, Opt. Express 16, 3644 (2008)", doi: null },
    { key: "kibler2010", family: "Kibler", citation: "B. Kibler et al., Nat. Phys. 6, 790 (2010)", doi: null },
    { key: "gorbach2007", family: "Gorbach", citation: "A. V. Gorbach and D. V. Skryabin, Nat. Photonics 1, 653 (2007)", doi: null },
    { key: "petersen2014", family: "Petersen", citation: "C. R. Petersen et al., Nat. Photonics 8, 830 (2014)", doi: "10.1038/nphoton.2014.213" },
    { key: "qin2009", family: "Qin", citation: "G. Qin et al., Appl. Phys. Lett. 95, 161103 (2009)", doi: "10.1063/1.3254214", note: "SPEC marked this citation as verify; Crossref has it as cited (an erratum is 10.1063/1.3386533)" },
    { key: "halir2012", family: "Halir", citation: "R. Halir et al., Opt. Lett. 37, 1685 (2012)", doi: null, note: "SPEC marks this citation itself as verify" },
    { key: "laegsgaard2007", family: "L\xE6gsgaard", citation: "J. L\xE6gsgaard, Opt. Express 15, 16110 (2007)", doi: null, note: "SPEC \xA71.6, frequency-dependent effective area" },
    { key: "rutkauskas2020", family: "Rutkauskas", citation: "M. Rutkauskas, A. Srivastava and D. T. Reid, Optica 7, 172 (2020)", doi: "10.1364/OPTICA.385200", note: "the OP-GaP preset (docs/plan-chi2-opgap.md, docs/check-rutkauskas-2020.md)" },
    { key: "wei2018", family: "Wei", citation: "J. Wei et al., Opt. Mater. Express 8, 485 (2018)", doi: "10.1364/OME.8.000485", note: "GaP's index in data/crystals/gallium-phosphide.json (the OP-GaP preset)" }
  ]
};

// ../../data/verification/crossref.json
var crossref_default = {
  checked_on: "2026-11-21",
  tool: "continuum-sim reference check (https://github.com/Lazfiz/continuum-sim)",
  results: {
    "ref:dudley2006": {
      citation: "J. M. Dudley, G. Genty and S. Coen, Rev. Mod. Phys. 78, 1135 (2006)",
      status: "match",
      doi: "10.1103/RevModPhys.78.1135",
      work: {
        doi: "10.1103/revmodphys.78.1135",
        title: "Supercontinuum generation in photonic crystal fiber",
        container: "Reviews of Modern Physics",
        volume: "78",
        page: "1135-1184",
        year: 2006,
        authors: [
          "Dudley",
          "Genty",
          "Coen"
        ]
      }
    },
    "ref:ranka2000": {
      citation: "J. K. Ranka, R. S. Windeler and A. J. Stentz, Opt. Lett. 25, 25 (2000)",
      status: "match",
      doi: "10.1364/ol.25.000025",
      via: "search",
      work: {
        doi: "10.1364/ol.25.000025",
        title: "Visible continuum generation in air\u2013silica microstructure optical fibers with anomalous dispersion at 800 nm",
        container: "Optics Letters",
        volume: "25",
        page: "25",
        year: 2e3,
        authors: [
          "Ranka",
          "Windeler",
          "Stentz"
        ]
      }
    },
    "ref:mollenauer1980": {
      citation: "L. F. Mollenauer, R. H. Stolen and J. P. Gordon, Phys. Rev. Lett. 45, 1095 (1980)",
      status: "match",
      doi: "10.1103/physrevlett.45.1095",
      via: "search",
      work: {
        doi: "10.1103/physrevlett.45.1095",
        title: "Experimental Observation of Picosecond Pulse Narrowing and Solitons in Optical Fibers",
        container: "Physical Review Letters",
        volume: "45",
        page: "1095-1098",
        year: 1980,
        authors: [
          "Mollenauer",
          "Stolen",
          "Gordon"
        ]
      }
    },
    "ref:satsuma1974": {
      citation: "J. Satsuma and N. Yajima, Prog. Theor. Phys. Suppl. 55, 284 (1974)",
      status: "match",
      doi: "10.1143/PTPS.55.284",
      work: {
        doi: "10.1143/ptps.55.284",
        title: "B. Initial Value Problems of One-Dimensional Self-Modulation of Nonlinear Waves in Dispersive Media",
        container: "Progress of Theoretical Physics Supplement",
        volume: "55",
        page: "284-306",
        year: 1974,
        authors: [
          "Satsuma",
          "Yajima"
        ]
      }
    },
    "ref:mitschke1986": {
      citation: "F. M. Mitschke and L. F. Mollenauer, Opt. Lett. 11, 659 (1986)",
      status: "match",
      doi: "10.1364/ol.11.000659",
      via: "search",
      work: {
        doi: "10.1364/ol.11.000659",
        title: "Discovery of the soliton self-frequency shift",
        container: "Optics Letters",
        volume: "11",
        page: "659",
        year: 1986,
        authors: [
          "Mitschke",
          "Mollenauer"
        ]
      }
    },
    "ref:gordon1986": {
      citation: "J. P. Gordon, Opt. Lett. 11, 662 (1986)",
      status: "match",
      doi: "10.1364/ol.11.000662",
      via: "search",
      work: {
        doi: "10.1364/ol.11.000662",
        title: "Theory of the soliton self-frequency shift",
        container: "Optics Letters",
        volume: "11",
        page: "662",
        year: 1986,
        authors: [
          "Gordon"
        ]
      }
    },
    "ref:tai1986": {
      citation: "K. Tai, A. Hasegawa and A. Tomita, Phys. Rev. Lett. 56, 135 (1986)",
      status: "match",
      doi: "10.1103/physrevlett.56.135",
      via: "search",
      work: {
        doi: "10.1103/physrevlett.56.135",
        title: "Observation of modulational instability in optical fibers",
        container: "Physical Review Letters",
        volume: "56",
        page: "135-138",
        year: 1986,
        authors: [
          "Tai",
          "Hasegawa",
          "Tomita"
        ]
      }
    },
    "ref:akhmediev1995": {
      citation: "N. Akhmediev and M. Karlsson, Phys. Rev. A 51, 2602 (1995)",
      status: "match",
      doi: "10.1103/physreva.51.2602",
      via: "search",
      work: {
        doi: "10.1103/physreva.51.2602",
        title: "Cherenkov radiation emitted by solitons in optical fibers",
        container: "Physical Review A",
        volume: "51",
        page: "2602-2607",
        year: 1995,
        authors: [
          "Akhmediev",
          "Karlsson"
        ]
      }
    },
    "ref:husakou2001": {
      citation: "A. V. Husakou and J. Herrmann, Phys. Rev. Lett. 87, 203901 (2001)",
      status: "match",
      doi: "10.1103/physrevlett.87.203901",
      via: "search",
      work: {
        doi: "10.1103/physrevlett.87.203901",
        title: "Supercontinuum Generation of Higher-Order Solitons by Fission in Photonic Crystal Fibers",
        container: "Physical Review Letters",
        volume: "87",
        page: null,
        year: 2001,
        authors: [
          "Husakou",
          "Herrmann"
        ]
      }
    },
    "ref:dudley2002": {
      citation: "J. M. Dudley and S. Coen, Opt. Lett. 27, 1180 (2002)",
      status: "match",
      doi: "10.1364/ol.27.001180",
      via: "search",
      work: {
        doi: "10.1364/ol.27.001180",
        title: "Coherence properties of supercontinuum spectra generated in photonic crystal and tapered optical fibers",
        container: "Optics Letters",
        volume: "27",
        page: "1180",
        year: 2002,
        authors: [
          "Dudley",
          "Coen"
        ]
      }
    },
    "ref:tomlinson1985": {
      citation: "W. J. Tomlinson, R. H. Stolen and A. M. Johnson, Opt. Lett. 10, 457 (1985)",
      status: "match",
      doi: "10.1364/ol.10.000457",
      via: "search",
      work: {
        doi: "10.1364/ol.10.000457",
        title: "Optical wave breaking of pulses in nonlinear optical fibers",
        container: "Optics Letters",
        volume: "10",
        page: "457",
        year: 1985,
        authors: [
          "Tomlinson",
          "Stolen",
          "Johnson"
        ]
      }
    },
    "ref:heidt2011": {
      citation: "A. M. Heidt et al., Opt. Express 19, 3775 (2011)",
      status: "match",
      doi: "10.1364/oe.19.003775",
      via: "search",
      work: {
        doi: "10.1364/oe.19.003775",
        title: "Coherent octave spanning near-infrared and visible supercontinuum generation in all-normal dispersion photonic crystal fibers",
        container: "Optics Express",
        volume: "19",
        page: "3775",
        year: 2011,
        authors: [
          "Heidt",
          "Hartung",
          "Bosman",
          "Krok"
        ]
      }
    },
    "ref:solli2007": {
      citation: "D. R. Solli et al., Nature 450, 1054 (2007)",
      status: "match",
      doi: "10.1038/nature06402",
      via: "search",
      work: {
        doi: "10.1038/nature06402",
        title: "Optical rogue waves",
        container: "Nature",
        volume: "450",
        page: "1054-1057",
        year: 2007,
        authors: [
          "Solli",
          "Ropers",
          "Koonath",
          "Jalali"
        ]
      }
    },
    "ref:dudley2008": {
      citation: "J. M. Dudley, G. Genty and B. J. Eggleton, Opt. Express 16, 3644 (2008)",
      status: "match",
      doi: "10.1364/oe.16.003644",
      via: "search",
      work: {
        doi: "10.1364/oe.16.003644",
        title: "Harnessing and control of optical rogue waves in supercontinuum generation",
        container: "Optics Express",
        volume: "16",
        page: "3644",
        year: 2008,
        authors: [
          "Dudley",
          "Genty",
          "Eggleton"
        ]
      }
    },
    "ref:kibler2010": {
      citation: "B. Kibler et al., Nat. Phys. 6, 790 (2010)",
      status: "match",
      doi: "10.1038/nphys1740",
      via: "search",
      work: {
        doi: "10.1038/nphys1740",
        title: "The Peregrine soliton in nonlinear fibre optics",
        container: "Nature Physics",
        volume: "6",
        page: "790-795",
        year: 2010,
        authors: [
          "Kibler",
          "Fatome",
          "Finot",
          "Millot"
        ]
      }
    },
    "ref:gorbach2007": {
      citation: "A. V. Gorbach and D. V. Skryabin, Nat. Photonics 1, 653 (2007)",
      status: "match",
      doi: "10.1038/nphoton.2007.202",
      via: "search",
      work: {
        doi: "10.1038/nphoton.2007.202",
        title: "Light trapping in gravity-like potentials and expansion of supercontinuum spectra in photonic-crystal fibres",
        container: "Nature Photonics",
        volume: "1",
        page: "653-657",
        year: 2007,
        authors: [
          "Gorbach",
          "Skryabin"
        ]
      }
    },
    "ref:petersen2014": {
      citation: "C. R. Petersen et al., Nat. Photonics 8, 830 (2014)",
      status: "match",
      doi: "10.1038/nphoton.2014.213",
      work: {
        doi: "10.1038/nphoton.2014.213",
        title: "Mid-infrared supercontinuum covering the 1.4\u201313.3\u2005\u03BCm molecular fingerprint region using ultra-high NA chalcogenide step-index fibre",
        container: "Nature Photonics",
        volume: "8",
        page: "830-834",
        year: 2014,
        authors: [
          "Petersen",
          "M\xF8ller",
          "Kubat",
          "Zhou"
        ]
      }
    },
    "ref:qin2009": {
      citation: "G. Qin et al., Appl. Phys. Lett. 95, 161103 (2009)",
      status: "match",
      doi: "10.1063/1.3254214",
      work: {
        doi: "10.1063/1.3254214",
        title: "Ultrabroadband supercontinuum generation from ultraviolet to 6.28\u2002\u03BCm in a fluoride fiber",
        container: "Applied Physics Letters",
        volume: "95",
        page: null,
        year: 2009,
        authors: [
          "Qin",
          "Yan",
          "Kito",
          "Liao"
        ]
      }
    },
    "ref:halir2012": {
      citation: "R. Halir et al., Opt. Lett. 37, 1685 (2012)",
      status: "match",
      doi: "10.1364/ol.37.001685",
      via: "search",
      work: {
        doi: "10.1364/ol.37.001685",
        title: "Ultrabroadband supercontinuum generation in a CMOS-compatible platform",
        container: "Optics Letters",
        volume: "37",
        page: "1685",
        year: 2012,
        authors: [
          "Halir",
          "Okawachi",
          "Levy",
          "Foster"
        ]
      }
    },
    "ref:laegsgaard2007": {
      citation: "J. L\xE6gsgaard, Opt. Express 15, 16110 (2007)",
      status: "match",
      doi: "10.1364/oe.15.016110",
      via: "search",
      work: {
        doi: "10.1364/oe.15.016110",
        title: "Mode profile dispersion in the generalised nonlinear Schr\xF6dinger equation",
        container: "Optics Express",
        volume: "15",
        page: "16110",
        year: 2007,
        authors: [
          "Laegsgaard"
        ]
      }
    },
    "fibres/dudley-2006-pcf#0": {
      citation: "J. M. Dudley, G. Genty and S. Coen, Rev. Mod. Phys. 78, 1135 (2006), Fig. 3",
      status: "match",
      doi: "10.1103/RevModPhys.78.1135",
      work: {
        doi: "10.1103/revmodphys.78.1135",
        title: "Supercontinuum generation in photonic crystal fiber",
        container: "Reviews of Modern Physics",
        volume: "78",
        page: "1135-1184",
        year: 2006,
        authors: [
          "Dudley",
          "Genty",
          "Coen"
        ]
      }
    },
    "fibres/generic-silica-pcf#0": {
      citation: "K. Saitoh and M. Koshiba, Opt. Express 13, 267 (2005)",
      status: "match",
      doi: "10.1364/OPEX.13.000267",
      work: {
        doi: "10.1364/opex.13.000267",
        title: "Empirical relations for simple design of photonic crystal fibers",
        container: "Optics Express",
        volume: "13",
        page: "267",
        year: 2005,
        authors: [
          "Saitoh",
          "Koshiba"
        ]
      }
    },
    "fibres/large-core-silica#0": {
      citation: "I. H. Malitson, J. Opt. Soc. Am. 55, 1205 (1965)",
      status: "match",
      doi: "10.1364/JOSA.55.001205",
      work: {
        doi: "10.1364/josa.55.001205",
        title: "Interspecimen Comparison of the Refractive Index of Fused Silica*,\u2020",
        container: "Journal of the Optical Society of America",
        volume: "55",
        page: "1205",
        year: 1965,
        authors: [
          "Malitson"
        ]
      }
    },
    "materials/as2s3#0": {
      citation: "W. S. Rodney, I. H. Malitson and T. A. King, J. Opt. Soc. Am. 48, 633 (1958)",
      status: "match",
      doi: "10.1364/JOSA.48.000633",
      work: {
        doi: "10.1364/josa.48.000633",
        title: "Refractive Index of Arsenic Trisulfide",
        container: "Journal of the Optical Society of America",
        volume: "48",
        page: "633",
        year: 1958,
        authors: [
          "Rodney",
          "Malitson",
          "King"
        ]
      }
    },
    "materials/fused-silica#0": {
      citation: "I. H. Malitson, J. Opt. Soc. Am. 55, 1205 (1965)",
      status: "match",
      doi: "10.1364/JOSA.55.001205",
      work: {
        doi: "10.1364/josa.55.001205",
        title: "Interspecimen Comparison of the Refractive Index of Fused Silica*,\u2020",
        container: "Journal of the Optical Society of America",
        volume: "55",
        page: "1205",
        year: 1965,
        authors: [
          "Malitson"
        ]
      }
    },
    "materials/fused-silica#2": {
      citation: "K. J. Blow and D. Wood, IEEE J. Quantum Electron. 25, 2665 (1989)",
      status: "match",
      doi: "10.1109/3.40655",
      work: {
        doi: "10.1109/3.40655",
        title: "Theoretical description of transient stimulated Raman scattering in optical fibers",
        container: "IEEE Journal of Quantum Electronics",
        volume: "25",
        page: "2665-2673",
        year: 1989,
        authors: [
          "Blow",
          "Wood"
        ]
      }
    },
    "materials/fused-silica#3": {
      citation: "Q. Lin and G. P. Agrawal, Opt. Lett. 31, 3086 (2006)",
      status: "match",
      doi: "10.1364/OL.31.003086",
      work: {
        doi: "10.1364/ol.31.003086",
        title: "Raman response function for silica fibers",
        container: "Optics Letters",
        volume: "31",
        page: "3086",
        year: 2006,
        authors: [
          "Lin",
          "Agrawal"
        ]
      }
    },
    "materials/fused-silica#4": {
      citation: "D. Hollenbeck and C. D. Cantrell, J. Opt. Soc. Am. B 19, 2886 (2002)",
      status: "match",
      doi: "10.1364/JOSAB.19.002886",
      work: {
        doi: "10.1364/josab.19.002886",
        title: "Multiple-vibrational-mode model for fiber-optic Raman gain spectrum and response function",
        container: "Journal of the Optical Society of America B",
        volume: "19",
        page: "2886",
        year: 2002,
        authors: [
          "Hollenbeck",
          "Cantrell"
        ]
      }
    },
    "materials/zblan#0": {
      citation: "F. Gan, J. Non-Cryst. Solids 184, 9 (1995)",
      status: "match",
      doi: "10.1016/0022-3093(94)00592-3",
      work: {
        doi: "10.1016/0022-3093(94)00592-3",
        title: "Optical properties of fluoride glasses: a review",
        container: "Journal of Non-Crystalline Solids",
        volume: "184",
        page: "9-20",
        year: 1995,
        authors: [
          "Gan"
        ]
      }
    }
  }
};

// ../../data/presets.ts
var REFERENCES = references_default.references;
var DUDLEY_REQUEST = {
  fibre: { id: "dudley-2006-pcf", length_m: 0.15 },
  pulse: { shape: "sech", wavelength_m: 835e-9, fwhm_s: 5e-14, peak_power_W: 1e4 },
  numerics: { preset: "standard", frame: "centred", grid: { n: 8192, window_s: 125e-13 }, save_planes: 200 }
};
var DUDLEY_CONVERGED_REQUEST = {
  ...DUDLEY_REQUEST,
  numerics: { ...DUDLEY_REQUEST.numerics, tol: 1e-7, grid: { n: 16384, window_s: 125e-13 } }
};
var SECH = 2 * Math.acosh(Math.SQRT2);
var DEFAULT_PARAMS = [
  { name: "Fibre: \u03B22 \u2026 \u03B210 at 835 nm, \u03B3 = 0.11 /(W\xB7m), no loss, Blow\u2013Wood Raman, \u03C4_shock = 0.56 fs", value: "Dudley et al. 2006: Table I (p. 1148), Sec. V.A (p. 1147), p. 1144, \u03C4_shock p. 1148 (its Eq. 3); \u03C41 = 12.2 fs, \u03C42 = 32 fs: the Blow & Wood (1989) form, as Hollenbeck & Cantrell (2002) print it", status: "verified", note: "read 2026-11-22; the paper's Fig. 3 itself used the measured Raman response and the full dispersion curve, which it calls equivalent" },
  { name: "Pulse", value: "sech\xB2, 50 fs FWHM (T0 = 28.4 fs), 835 nm, 10 kW", status: "verified", note: "p. 1148 and the Fig. 3 caption; read 2026-11-22" },
  { name: "Length", value: "15 cm", status: "verified", note: "p. 1147, Sec. V.A; read 2026-11-22" },
  { name: "Grid", value: "2^13 points over 12.5 ps", status: "assumed", note: "checked 2026-11-22: the paper states no grid for Fig. 3; this one is this project's choice (gnlse-python's test_Dudley.py has the same 12.5 ps with 2^14 points), smaller than the paper's general advice (p. 1145)" }
];
var READ_31 = "read 2026-12-31";
var DUDLEY_FIBRE = { name: "Fibre: \u03B22 \u2026 \u03B210 at 835 nm, \u03B3 = 0.11 /(W\xB7m), Blow\u2013Wood Raman, \u03C4_shock = 0.56 fs", value: "the default preset's: Dudley et al. 2006, Table I (p. 1148) and Sec. V.A (p. 1147)", status: "verified", note: "read 2026-11-22" };
var ideal = (length_m, fwhm_s, peak_power_W, extra = {}, grid) => ({
  fibre: { id: "ideal-kerr-fibre", length_m, ...extra },
  pulse: { shape: "sech", wavelength_m: 155e-8, fwhm_s, peak_power_W },
  numerics: { preset: "standard", frame: "centred", ...grid ? { grid } : {}, save_planes: 200 }
});
var Z0 = Math.PI / 2 * 50;
var IDEAL_FIBRE = { name: "Fibre", value: "\u03B22 = \u221220 ps\xB2/km, \u03B3 = 1.3 /(W\xB7km), no loss (the ideal soliton fibre)", status: "assumed", note: "this project's test fibre (SPEC \xA73.1): L_D = 50 m and P1 = 15.385 W at T0 = 1 ps. The theory papers use scaled units, so any fibre serves" };
var IDEAL_WAVELENGTH = { name: "Wavelength", value: "1550 nm", status: "assumed", note: "the normalised cases have none; self-steepening (always on in a run) is then about 1/(\u03C90\xB7T0) \u2248 8e-4 at 1 ps, negligible" };
var OPGAP_TOL = 1e-7;
var opgap = (energy_J) => ({
  fibre: { id: "gallium-phosphide", length_m: 1e-3, slab: { spot_radius_m: 25e-6, qpm_period_m: 27e-6, duty: 0.5 } },
  pulse: { shape: "sech", wavelength_m: 104e-8, fwhm_s: 1e-13, energy_J },
  numerics: { preset: "standard", frame: "auto", tol: OPGAP_TOL, save_planes: 100 }
});
var OPGAP_PARAMS = [
  { name: "Crystal", value: "orientation-patterned GaP, 1 mm, 27 \xB5m QPM period", status: "verified", note: "p. 172 (docs/check-rutkauskas-2020.md rows 7 to 9); read 2026-12-31" },
  { name: "Pulse energy", value: "32 nJ (3.2 W at 100 MHz); variant 16 nJ", status: "verified", note: "p. 172 (check rows 1, 3 and 4); the variant is half the power, inside the paper's scan from zero to 3.2 W. Read 2026-12-31" },
  { name: "Pulse", value: "transform-limited sech\xB2, 100 fs FWHM, 1040 nm", status: "assumed", note: `plan C2: the paper's "around 100 fs", fully compressed; the sech\xB2 shape is the plan's choice` },
  { name: "Spot and intensity", value: `25 \xB5m radius, A_eff = \u03C0w\xB2/2: 28.7 GW/cm\xB2 peak, against the paper's "around 20 GW/cm\xB2"`, status: "assumed", note: "plan C4: the effective-area formula is session 11's; the paper's own figure is the check, and it is 1.4 times lower" },
  { name: "d_eff", value: "d14 = 70.6 pm/V (Pomeranz et al. 2015)", status: "assumed", note: "plan C1: the paper does not state the cut and polarisation, so no orientation factor is applied. The value of d14 is the paper's (p. 172)" },
  { name: "n2", value: "6.5e-18 m\xB2/W", status: "verified", note: "the paper's own value, p. 174 (check row 16), read 2026-12-31; Liu et al. 2010 give 7.0e-18 at 1040 nm" },
  { name: "Index", value: "Wei et al. 2018, Eq. (3), at 295 K", status: "assumed", note: "plan C3: the temperature is this project's choice, room temperature. The formula and its coefficients are the paper's (Table 2), read 2026-12-31" },
  { name: "Index below 700 nm", value: "Wei's formula extrapolated from 700 down to 450 nm", status: "assumed", note: "Wei's fit holds from 0.7 to 12.5 \xB5m; the second harmonic and the visible continuum lie below it. Parsons & Coleman 1971 are 1 % higher at 450 nm" },
  { name: "Absorption", value: "none: a transparent crystal", status: "assumed", note: "GaP absorbs above its indirect edge near 549 nm; no absorption is modelled yet (Dean, Kaminsky & Zetterstrom 1967 give it at 25 K only)" },
  { name: "Duty cycle", value: "50 %", status: "assumed", note: "plan C5: the nominal grating" },
  { name: "Grid and tolerance", value: "the slab grid chooser's (zero frequency to the third harmonic), tol 1e-7", status: "assumed", note: "plan C6: the paper gives no grid. Measured in session 13 (docs/session-13.md \xA73): N = 16384, \u0394t = 1.10 fs; tol 1e-7 is within 0.01 dB of tol 1e-8 above \u221240 dB, and its energy drift of 1.5e-4 shows amber in the trust panel" },
  { name: "Raman, TPA", value: "none", status: "assumed", note: "plan C7: as in the paper's model" }
];
var andi = (energy_J) => ({
  fibre: { id: "generic-silica-pcf", length_m: 0.5, params: { pitch_um: 1.44, d_over_pitch: 0.39 } },
  pulse: { shape: "gaussian", wavelength_m: 105e-8, fwhm_s: 5e-14, energy_J },
  numerics: { preset: "standard", frame: "centred", grid: { n: 32768, window_s: 35e-12 }, save_planes: 200 }
});
var ANDI_PARAMS = [
  { name: "Fibre", value: "photonic crystal fibre A: pitch 1.44 \xB5m, d/\u039B = 0.39, no loss", status: "verified", note: "p. 3777 and Fig. 1; the loss is left out as in the paper's simulation (p. 3780). Read 2026-12-27" },
  { name: "Dispersion, \u03B3 and Raman", value: "from our silica fibre model: D = \u221216 ps/(nm\xB7km) and \u03B3 = 33 /(W\xB7km) at 1050 nm, silica's measured Raman response", status: "assumed", note: "the paper has the curve only as a figure: about \u221212 ps/(nm\xB7km) and a mode 3.0 \xB5m wide, for which \u03B3 would be 22. The two differences partly cancel" },
  { name: "Pulse", value: "Gaussian, 50 fs FWHM, 1050 nm; 7.8 nJ, variant 2.1 nJ", status: "verified", note: 'pp. 3778 and 3779, Figs. 2 and 3; "ca. 50 fs"' },
  { name: "Energy in the fibre", value: "all of the quoted pulse energy", status: "assumed", note: "the paper does not say whether its figures are before or after coupling (at best 40 %), but its simulation at the quoted 2.1 nJ lies on its measurement. With 40 % of 7.8 nJ the width would be 706 nm, not 933" },
  { name: "Chirp", value: "none", status: "assumed", note: "the paper's 42 nm bandwidth at 50 fs means a chirp of about 0.8; it moves the edges by 1 nm or less" },
  { name: "Length", value: "0.5 m", status: "verified", note: '"ca. 0.5 m", p. 3778. The spectrum is finished well before: 0.25 m gives the same' },
  { name: "Grid", value: "32,768 points over 35 ps", status: "assumed", note: "the paper gives none; 65,536 points over 115 ps, and a tolerance of 1e-8, give the same edges" }
];
var READ = "read 2026-12-28";
var ANOMALOUS_ONLY = "the paper's equation has neither; self-steepening, always on here, is negligible for picosecond pulses";
var firstSoliton = (peak_power_W, fwhm_ps) => ({
  fibre: { id: "mollenauer-1980-smf", length_m: 700 },
  pulse: { shape: "sech", wavelength_m: 155e-8, fwhm_s: fwhm_ps * 1e-12, peak_power_W },
  numerics: { preset: "standard", frame: "centred", save_planes: 200 }
});
var instability = (peak_power_W) => ({
  fibre: { id: "tai-1986-smf", length_m: 1e3 },
  pulse: { shape: "gaussian", wavelength_m: 1319e-9, fwhm_s: 1e-10, peak_power_W },
  numerics: { preset: "standard", frame: "centred", save_planes: 200 },
  noise: { model: "one-photon", seed: 1 }
});
var waveBreaking = (length_m) => ({
  fibre: { id: "tomlinson-1985-smf", length_m },
  pulse: { shape: "sech", wavelength_m: 532e-9, fwhm_s: 344e-13, peak_power_W: 529.4 },
  numerics: { preset: "standard", frame: "centred", save_planes: 200 }
});
var PRESETS = [
  {
    id: "soliton-fission",
    title: "Soliton fission supercontinuum",
    references: ["dudley2006"],
    shows: "everything; the default",
    parameters: DEFAULT_PARAMS,
    request: DUDLEY_REQUEST,
    variants: [{ label: "Converged (about 4\xD7 longer)", request: DUDLEY_CONVERGED_REQUEST }]
  },
  {
    id: "coherence",
    title: "Coherence against pulse length",
    references: ["dudley2002", "dudley2006"],
    shows: "|g12| collapsing: 20 noise realisations at 50 fs stay coherent, at 150 fs they do not",
    parameters: [
      DUDLEY_FIBRE,
      { name: "Pulses", value: "sech\xB2, 50 fs (N = 8.6) and 150 fs (N = 25.9) FWHM, 835 nm, 10 kW", status: "verified", note: `Dudley et al. 2006, pp. 1158 and 1159, Figs. 18 and 19; ${READ_31}. Dudley & Coen 2002 use the same durations and power at 850 nm in another fibre` },
      { name: "Noise", value: "one photon per mode with random phase, 20 realisations", status: "verified", note: `Dudley et al. 2006, pp. 1146 and 1159; ${READ_31}` },
      { name: "Length", value: "15 cm", status: "assumed", note: "the paper has 10 cm here (Figs. 18 and 19); 15 cm is its earlier case, the default preset's. At 10 cm we get a median |g12| of 0.998 at 50 fs and 0.037 at 150 fs, at 15 cm 0.991 and 0.033: the same picture" },
      { name: "Seed", value: "7", status: "assumed", note: "any seed serves; a fixed one makes the run repeatable" },
      { name: "Grid", value: "2^13 points over 12.5 ps", status: "assumed", note: "the default preset's; smaller than the paper's general advice (p. 1145)" }
    ],
    request: DUDLEY_REQUEST,
    ensemble: {
      realisations: 20,
      seed: 7,
      label: "50 fs",
      compare: { label: "150 fs", request: { ...DUDLEY_REQUEST, pulse: { ...DUDLEY_REQUEST.pulse, fwhm_s: 15e-14 } } }
    }
  },
  {
    id: "soliton-breathing",
    title: "Higher-order soliton breathing",
    references: ["satsuma1974"],
    shows: "N = 2 and 3 periods: the pulse narrows, splits and returns at the soliton period",
    parameters: [
      IDEAL_FIBRE,
      IDEAL_WAVELENGTH,
      { name: "Input", value: "N\xB7sech(x), N = 2 and N = 3", status: "verified", note: `p. 300; ${READ_31}. Its exact N = 2 solution peaks at 4 times the input power halfway and returns after z0 = (\u03C0/2)\xB7L_D; our run follows it` },
      { name: "Duration and power", value: "T0 = 1 ps; N = 2: 61.538 W, N = 3: 138.46 W", status: "assumed", note: "the paper is in scaled units; 1 ps is this project's choice, and the powers follow from it, N\xB2 \xD7 15.385 W" },
      { name: "Length", value: "1.5 z0 = 117.8 m", status: "assumed", note: "one full period and half of the next" },
      { name: "Grid", value: "4096 points over 40 ps", status: "assumed", note: "SPEC \xA73.2's; the paper is analytic" }
    ],
    label: "N = 2",
    request: ideal(1.5 * Z0, SECH * 1e-12, 61.538, {}, { n: 4096, window_s: 4e-11 }),
    variants: [{ label: "N = 3", request: ideal(1.5 * Z0, SECH * 1e-12, 138.46, {}, { n: 4096, window_s: 4e-11 }) }]
  },
  {
    id: "soliton-self-frequency-shift",
    title: "Soliton self-frequency shift",
    references: ["mitschke1986", "gordon1986"],
    shows: "a soliton drifting to the red: 0.26 THz over the 5 m, where Gordon's formula gives 0.25. The shift goes as the duration to the power \u22124",
    parameters: [
      IDEAL_FIBRE,
      IDEAL_WAVELENGTH,
      { name: "Input", value: "a fundamental soliton, sech\xB2", status: "verified", note: `both papers (Gordon p. 662, Mitschke & Mollenauer p. 659); ${READ_31}` },
      { name: "Raman", value: "silica's measured response (Hollenbeck\u2013Cantrell)", status: "assumed", note: "Gordon uses the measured Raman spectrum of silica too; this is a later fit to it. His formula gives about 0.050 THz per metre for this pulse and fibre, this form 0.054, and the simpler Blow\u2013Wood form only 0.026" },
      { name: "Duration and power", value: "T0 = 100 fs (176 fs FWHM), 1538 W", status: "assumed", note: "this project's choice, between the 120 and 560 fs of the experiment; the power is the soliton's in this fibre" },
      { name: "Length", value: "10 L_D = 5 m", status: "assumed", note: "short enough for a quick run; the experiment used 52 to 392 m" }
    ],
    request: ideal(5, SECH * 1e-13, 0.02 / (13e-4 * 0.01), { raman: "hollenbeck" })
  },
  {
    id: "soliton-trapping",
    title: "Soliton trapping of dispersive waves",
    references: ["gorbach2007", "dudley2006"],
    shows: "the blue edge dragged by the red soliton",
    parameters: [
      DUDLEY_FIBRE,
      { name: "Pulse", value: "sech\xB2, 50 fs FWHM, 835 nm, 10 kW", status: "verified", note: "the default preset's: Dudley et al. 2006, p. 1148; read 2026-11-22" },
      { name: "Fibre and pulse together", value: "Dudley's case, not Gorbach & Skryabin's", status: "assumed", note: "their paper has 200 fs, 850 nm and 6 kW in another fibre, up to 1.5 m, whose dispersion it does not print as numbers. The effect is the same, the figures are not" },
      { name: "Length", value: "50 cm", status: "assumed", note: "longer than the default's 15 cm, so that the soliton has time to drag the blue light" },
      { name: "Grid", value: "the grid chooser's", status: "assumed", note: "the paper's 12.5 ps window is too short for 50 cm" }
    ],
    request: { ...DUDLEY_REQUEST, fibre: { id: "dudley-2006-pcf", length_m: 0.5 }, numerics: { preset: "standard", frame: "auto", save_planes: 200 } }
  },
  {
    id: "first-pcf-supercontinuum",
    title: "The first PCF supercontinuum",
    references: ["ranka2000"],
    shows: "an octave from a Ti:sapphire oscillator",
    parameters: [
      { name: "Pulse and length", value: "100 fs, 790 nm, 0.8 nJ (8 kW), 75 cm", status: "verified", note: `Fig. 4; ${READ}` },
      { name: "Fibre", value: "core about 1.7 \xB5m, holes 1.3 \xB5m, zero dispersion at 767 nm; dispersion only as a curve from 770 to 910 nm, no effective area", status: "missing", note: `pp. 25 and 26; ${READ}. The holes are too large for our photonic crystal model (d/\u039B about 0.87, at most 0.8)` }
    ],
    request: null,
    missing: "the paper prints the fibre's dispersion only as a short curve, and its holes are too large for our fibre model"
  },
  {
    id: "first-solitons",
    title: "First solitons in fibre",
    references: ["mollenauer1980"],
    shows: "N = 1, 2, 3 and 4 by turning up the power: at 1.2 W the pulse comes out about as wide as it went in; at 5 W it is 2.0 ps, as measured; at 11.4 W it splits in two, at 22.5 W in three",
    parameters: [
      { name: "Fibre", value: "D = 16 ps/(nm\xB7km), anomalous, at 1.55 \xB5m; about 1 dB/km; 700 m", status: "verified", note: `pp. 1095 to 1097; ${READ}` },
      { name: "\u03B3", value: "1.04 /(W\xB7km), from the measured soliton power of 1.24 W", status: "verified", note: "p. 1097. Set from these very powers, so the unchanged width at 1.2 W is built in, not a test. The paper also calculates 1.0 W from the core size; with that \u03B3 the pulse at 11.4 W keeps its central peak. The two halves are 5.1 ps apart here, 6.5 in the paper" },
      { name: "Pulse", value: "sech\xB2, 7.0, 6.1, 6.8 and 6.2 ps FWHM at 1.2, 5.0, 11.4 and 22.5 W", status: "verified", note: `Fig. 2; ${READ}` },
      { name: "Peak power", value: "the paper's 1.2, 5.0, 11.4 and 22.5 W, taken at the input", status: "assumed", note: "the paper measures them at the output end (p. 1095), after up to 15 % of loss. Raised by that loss, 5 W gives 2.2 ps, 11.4 W two pulses 4.6 ps apart, and 22.5 W two pulses, not three" },
      { name: "Raman and third-order dispersion", value: "none", status: "assumed", note: ANOMALOUS_ONLY }
    ],
    label: "1.2 W (N = 1)",
    request: firstSoliton(1.2, 7),
    variants: [{ label: "5 W (N = 2)", request: firstSoliton(5, 6.1) }, { label: "11.4 W (N = 3)", request: firstSoliton(11.4, 6.8) }, { label: "22.5 W (N = 4)", request: firstSoliton(22.5, 6.2) }]
  },
  {
    id: "modulation-instability",
    title: "Modulation instability",
    references: ["tai1986"],
    shows: "sidebands growing from noise about 0.44 THz either side of the pump: a ripple of 2.3 ps, where the paper measured 2.28 ps; at 7.1 W a second pair appears",
    parameters: [
      { name: "Fibre", value: "D = 2.4 ps/(nm\xB7km), anomalous, at 1.319 \xB5m; 0.67 dB/km; 1 km", status: "verified", note: `pp. 135 and 136, Fig. 1; ${READ}` },
      { name: "\u03B3", value: "1.56 /(W\xB7km): n2 = 1.22e-22 m\xB2/V\xB2 over 97 \xB5m\xB2", status: "verified", note: "pp. 135 and 136; the paper fits the area to its measured periods" },
      { name: "Pulse", value: "100 ps FWHM; 5.5 W, variant 7.1 W", status: "verified", note: `p. 135, Fig. 1; ${READ}` },
      { name: "Pulse shape", value: "Gaussian", status: "assumed", note: "the paper says only that the pulses are transform-limited and not rectangular" },
      { name: "Noise", value: "one photon per mode, seed 1", status: "assumed", note: "the paper works back to 15 nW of noise at the input. One run's sidebands are ragged; over 20 seeds their peak is at 2.27 ps" },
      { name: "Raman and third-order dispersion", value: "none", status: "assumed", note: "the paper's equation has neither; it sees Raman light above 10 W" }
    ],
    label: "5.5 W",
    request: instability(5.5),
    variants: [{ label: "7.1 W", request: instability(7.1) }]
  },
  {
    id: "dispersive-wave",
    title: "Dispersive wave (Cherenkov radiation)",
    references: ["akhmediev1995"],
    shows: "phase matching: a soliton with \u03B23 sheds light at 1470 nm, where the two keep in step; the paper's formula gives 1472 nm",
    parameters: [
      { name: "Soliton and formula", value: "fundamental soliton with third-order dispersion only; the light appears where A\xB2/2 = \u2212\u03C9\xB2/2 \u2212 \u03B5\u03C9\xB3", status: "verified", note: `Eqs. (1) to (5a); ${READ}` },
      { name: "Third-order dispersion", value: "\u03B5 = 0.08", status: "assumed", note: "our choice, so that the light is easy to see. The paper finds that a soliton stays steady below about 0.04, where the light is far too weak to see; above it the soliton shifts away" },
      { name: "Fibre and pulse in real units", value: "\u03B22 = \u221220 ps\xB2/km, \u03B23 = 0.96 ps\xB3/km, \u03B3 = 1.3 /(W\xB7km); T0 = 100 fs, 1538 W, 1550 nm", status: "assumed", note: "the paper has scaled units only; this is the ideal soliton fibre with \u03B23" },
      { name: "Length", value: "16 dispersion lengths = 8 m", status: "assumed", note: "our choice" }
    ],
    request: { fibre: { id: "ideal-kerr-beta3", length_m: 8 }, pulse: { shape: "sech", wavelength_m: 155e-8, fwhm_s: SECH * 1e-13, peak_power_W: 0.02 / (13e-4 * 0.01) }, numerics: { preset: "standard", frame: "centred", save_planes: 200 } }
  },
  {
    id: "fission-explained",
    title: "Soliton fission explained",
    references: ["husakou2001"],
    shows: "fission without Raman",
    parameters: [
      { name: "Pulse and length", value: "100 fs, 830 nm, 0.6 TW/cm\xB2, 75 mm", status: "verified", note: `Fig. 2; ${READ}` },
      { name: "Fibre", value: "pitch 1.5 \xB5m, holes 1.3 \xB5m, zero dispersion at 710 nm; dispersion only as a curve", status: "missing", note: `Fig. 1; ${READ}. The holes are too large for our photonic crystal model (d/\u039B = 0.87, at most 0.8)` }
    ],
    request: null,
    missing: "the paper prints the fibre's dispersion only as a curve, and its holes are too large for our fibre model"
  },
  {
    id: "wave-breaking",
    title: "Optical wave breaking",
    references: ["tomlinson1985"],
    shows: "a flat-topped pulse whose edges overtake themselves: ripples on the edges and side lobes on the spectrum. Compressed afterwards it would be 85 times shorter; the paper calculates 84 and measured 80",
    parameters: [
      { name: "Pulse", value: "sech\xB2, 34.4 ps FWHM (t0 = 19.5 ps), scaled amplitude A = 173", status: "verified", note: `p. 458; ${READ}` },
      { name: "Fibre", value: "93.5 m, 16 dB/km at 532 nm, normalising length z0 = 8.88 km", status: "verified", note: `p. 458; ${READ}` },
      { name: "Dispersion", value: "\u03B22 = 67.3 ps\xB2/km, normal, from z0 = \u03C0\xB7t0\xB2/(2\xB7\u03B22)", status: "assumed", note: "the paper leaves the definition of z0 to an earlier one, not opened. It is the usual one, and silica itself has 65.8 ps\xB2/km there" },
      { name: "Power and \u03B3", value: "529 W and 10 /(W\xB7km)", status: "assumed", note: "only their product matters, and A = 173 fixes it; the split is ours" }
    ],
    label: "93.5 m",
    request: waveBreaking(93.5),
    variants: [{ label: "48 m, just before breaking", request: waveBreaking(48) }]
  },
  {
    id: "all-normal-supercontinuum",
    title: "All-normal-dispersion supercontinuum",
    references: ["heidt2011"],
    shows: "smooth, fully coherent, more than an octave: \u221220 dB from 614 to 1547 nm (933 nm wide), where the paper measured 905 nm",
    parameters: ANDI_PARAMS,
    label: "7.8 nJ",
    request: andi(78e-10),
    variants: [{ label: "2.1 nJ", request: andi(21e-10) }]
  },
  {
    id: "rogue-waves",
    title: "Optical rogue waves",
    references: ["solli2007", "dudley2008"],
    shows: "long-tailed shot statistics: only the noise differs between 20 shots, yet some send a strong soliton far to the red and others none. Set the filter from 1210 nm up, as the paper does, to see which",
    parameters: [
      { name: "Fibre: \u03B22, \u03B23, \u03B25 \u2026 \u03B210, \u03B3 = 0.015 /(W\xB7m), \u03C4_shock = 0.66 fs, silica's measured Raman response", value: "Dudley, Genty & Eggleton 2008, Sec. 2", status: "verified", note: `${READ} (arXiv:0801.2760)` },
      { name: "\u03B24", value: "\u22129.29e-5 ps\u2074/km, as the same authors print it in Genty, Dudley & Eggleton 2008", status: "verified", note: "read 2026-12-29 (arXiv:0809.2388). The arXiv version of the rogue-wave paper prints \u22129.29e-3, a misprint: with it the fibre has no zero-dispersion wavelength, where the paper says 1055 nm, and the gain curve of the paper's own Fig. 3(a) does not come out" },
      { name: "Pulse and length", value: "Gaussian, 5 ps FWHM, 100 W, 1060 nm, 20 m", status: "verified", note: READ },
      { name: "Noise", value: "one photon per mode", status: "verified", note: `${READ}; the paper adds spontaneous Raman noise too, and finds that it does not matter` },
      { name: "Shots", value: "20, seed 1", status: "assumed", note: "the paper has 1000, too long for a browser: a handful of shots shows the scatter, not the rare extremes. In 141 shots of ours 48 % stay below 25 W past 1210 nm and one passes 1 kW; in the paper's 1000, 57 % and one" },
      { name: "Grid", value: "16,384 points over 50 ps", status: "assumed", note: "the paper gives none" }
    ],
    request: {
      fibre: { id: "dudley-2008-pcf", length_m: 20 },
      pulse: { shape: "gaussian", wavelength_m: 106e-8, fwhm_s: 5e-12, peak_power_W: 100 },
      numerics: { preset: "standard", frame: "centred", grid: { n: 16384, window_s: 5e-11 }, save_planes: 200 },
      noise: { model: "one-photon", seed: 1 }
    },
    ensemble: { realisations: 20, seed: 1, label: "20 shots" }
  },
  {
    id: "peregrine-soliton",
    title: "Peregrine soliton",
    references: ["kibler2010"],
    shows: "a breather: a continuous wave with a weak sideband gathers into a train of 0.3 ps pulses, 8 times as strong as the wave",
    parameters: [
      { name: "Input", value: "continuous wave at 1554.53 nm, 0.30 W, with one sideband 241 GHz to the red at 0.225 of its amplitude", status: "verified", note: `Methods; ${READ_31}. The setting of strongest compression; the paper scans 0.2 to 0.4 W` },
      { name: "Fibre", value: "900 m, \u03B22 = \u22120.885 ps\xB2/km, \u03B23 = 0.01331 ps\xB3/km, \u03B3 = 10 /(W\xB7km), 1 dB/km", status: "verified", note: `Methods; ${READ_31}. This run peaks at 2.4 W, 8 times the pump's power, after about 850 m` }
    ],
    request: {
      fibre: { id: "kibler-2010-hnlf", length_m: 900 },
      pulse: { shape: "modulated-cw", wavelength_m: 155453e-11, fwhm_s: 207469e-17, peak_power_W: 0.3, modulation: { offset_Hz: -241e9, amplitude: 0.225 } },
      numerics: { preset: "standard", frame: "centred", save_planes: 200 }
    }
  },
  {
    id: "mid-infrared-chalcogenide",
    title: "Mid-infrared in chalcogenide",
    references: ["petersen2014"],
    shows: "1.4 to 13.3 \xB5m",
    parameters: [
      { name: "Pulse and length", value: "6.3 \xB5m, about 100 fs, 2.29 MW in the fibre, 85 mm", status: "verified", note: "pp. 2 and 3; read 2026-12-27" },
      { name: "Fibre", value: "As\u2084\u2080Se\u2086\u2080 core about 16 \xB5m wide in Ge\u2081\u2080As\u2082\u2083.\u2084Se\u2086\u2086.\u2086, NA close to 1, \u03B3 = 0.04 /(W\xB7m)", status: "verified", note: "pp. 2 and 3; n2 = 4.893e-18 m\xB2/W; zero dispersion at 5.83 \xB5m" },
      { name: "Index of the two glasses", value: "Dantanarayana et al., Opt. Mater. Express 4, 1444 (2014), Table 1", status: "verified", note: "read 2026-12-27; the chalcogenide fibre record has both glasses, and its own pulse runs" },
      { name: "What limits the light at 2.29 MW", value: "not modelled", status: "missing", note: "about five times the 0.44 MW at which we estimate a beam collapses in this glass; the fibre also guides many modes and absorbs two photons at once below about 1.4 \xB5m. Our single-mode trial spread to 0.9 \xB5m, where the paper stops at 1.4" }
    ],
    request: null,
    missing: "at the paper's 2.29 MW the beam is expected to collapse, which a single-mode model leaves out; the fibre itself is in the database for weaker pulses"
  },
  {
    id: "zblan",
    title: "ZBLAN",
    references: ["qin2009"],
    shows: "ultraviolet to 6 \xB5m",
    parameters: [
      { name: "Pulse and length", value: "sech\xB2, about 180 fs FWHM, 1450 nm, 2 cm", status: "verified", note: "read 2026-12-27" },
      { name: "Fibre", value: "step-index ZBLAN, 9 \xB5m core, NA 0.2, zero dispersion at 1.65 \xB5m", status: "verified", note: "the defaults of the generic ZBLAN record" },
      { name: "Peak power", value: `0.4 MW in the paper's simulation, later "several MW"; about 50 MW in the experiment`, status: "missing", note: "at 0.4 MW our run spans 1277 to 1620 nm, not the 0.8 to 7.5 \xB5m the paper shows. 50 MW is above the power at which the beam collapses, about 10 MW, which a single-mode model leaves out" }
    ],
    request: null,
    missing: "a peak power that gives the paper's spectrum: it states 0.4 MW, then several MW, and used 50 MW"
  },
  {
    id: "silicon-nitride-chip",
    title: "Silicon nitride chip",
    references: ["halir2012"],
    shows: "an octave on a chip",
    parameters: [
      { name: "Pulse and length", value: "about 200 fs near 1300 nm, 160 pJ in the guide, 4.3 cm, 0.8 dB/cm", status: "verified", note: `pp. 1685 and 1686; ${READ}` },
      { name: "Waveguide", value: "720 nm high, 1100 nm wide, \u03B3 = 1.2 /(W\xB7m); dispersion only as a curve", status: "missing", note: `Fig. 1; ${READ}. The glass's index is known (Luke et al. 2015), so the dispersion could be calculated` }
    ],
    request: null,
    missing: "the waveguide's dispersion: the paper prints only a curve, so it would have to be calculated from the index"
  },
  {
    id: "op-gap-supercontinuum",
    title: "Supercontinuum in orientation-patterned GaP",
    references: ["rutkauskas2020", "wei2018"],
    shows: "\u03C7\u207D\xB2\u207E and \u03C7\u207D\xB3\u207E together: the second harmonic of a 1040 nm pump broadened from about 465 to 575 nm, the pump broadened by SPM to 950\u20131130 nm, and a weak idler above 7 \xB5m. Against the paper's Fig. 4 the shapes agree in part and the visible level does not (docs/session-13.md \xA74)",
    parameters: OPGAP_PARAMS,
    label: "32 nJ (3.2 W)",
    request: opgap(32e-9),
    variants: [{ label: "16 nJ (1.6 W)", request: opgap(16e-9) }]
  }
];
function presetBadges(p) {
  const label = { verified: "", "from-spec": "from SPEC, not yet checked against the paper", "spec-verify": "SPEC: verify", assumed: "assumption", missing: "missing" };
  return p.parameters.filter((q2) => q2.status !== "verified").map((q2) => `${q2.name}: ${label[q2.status]}`);
}
function openParameters(p) {
  const assumed = p.parameters.filter((q2) => q2.status === "assumed").length;
  return { unverified: presetBadges(p).length - assumed, assumed };
}
function doiStatus(key) {
  const ref = REFERENCES.find((r) => r.key === key);
  const res = crossref_default.results[`ref:${key}`];
  const checked = res?.status === "match";
  return { doi: (checked ? res.doi : null) ?? ref?.doi ?? null, checked, checkedOn: checked ? crossref_default.checked_on : null, status: res?.status ?? "not checked" };
}

// ../../data/index.ts
var MATERIAL_RECORDS = {
  [fused_silica_default.id]: fused_silica_default,
  [zblan_default.id]: zblan_default,
  [as2s3_default.id]: as2s3_default,
  [as40se60_default.id]: as40se60_default,
  [ge10as23se67_default.id]: ge10as23se67_default,
  [silicon_default.id]: silicon_default
};
var FIBRE_RECORDS = [
  dudley_2006_pcf_default,
  generic_silica_pcf_default,
  corning_smf_28_default,
  hnlf_1550_default,
  generic_step_index_default,
  large_core_silica_default,
  generic_zblan_step_index_default,
  chalcogenide_step_index_default,
  ideal_kerr_fibre_default,
  ideal_kerr_beta3_default,
  mollenauer_1980_smf_default,
  tai_1986_smf_default,
  tomlinson_1985_smf_default,
  dudley_2008_pcf_default,
  kibler_2010_hnlf_default
];
var CRYSTAL_RECORDS = [gallium_phosphide_default, synthetic_chi2_crystal_default];

// src/run.ts
import { readFileSync as readFileSync2 } from "node:fs";

// ../../packages/kernel-wasm/pkg/continuum_kernel.js
var Chi2RhsPlan = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    Chi2RhsPlanFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_chi2rhsplan_free(ptr, 0);
  }
  /**
   * @param {Float64Array} in_re
   * @param {Float64Array} in_im
   * @param {Float64Array} out_re
   * @param {Float64Array} out_im
   * @param {number} rows
   * @param {number} scale
   */
  evaluate(in_re, in_im, out_re, out_im, rows, scale) {
    const ptr0 = passArrayF64ToWasm0(in_re, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(in_im, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    var ptr2 = passArrayF64ToWasm0(out_re, wasm.__wbindgen_malloc);
    var len2 = WASM_VECTOR_LEN;
    var ptr3 = passArrayF64ToWasm0(out_im, wasm.__wbindgen_malloc);
    var len3 = WASM_VECTOR_LEN;
    wasm.chi2rhsplan_evaluate(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, out_re, ptr3, len3, out_im, rows, scale);
  }
  /**
   * @param {Float64Array} gamma
   * @param {Float64Array} sigma
   * @param {boolean} thg
   * @param {number} pad
   * @param {Float64Array} c_re
   * @param {Float64Array} c_im
   */
  constructor(gamma, sigma, thg, pad, c_re, c_im) {
    const ptr0 = passArrayF64ToWasm0(gamma, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(sigma, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ptr2 = passArrayF64ToWasm0(c_re, wasm.__wbindgen_malloc);
    const len2 = WASM_VECTOR_LEN;
    const ptr3 = passArrayF64ToWasm0(c_im, wasm.__wbindgen_malloc);
    const len3 = WASM_VECTOR_LEN;
    const ret = wasm.chi2rhsplan_new(ptr0, len0, ptr1, len1, thg, pad, ptr2, len2, ptr3, len3);
    this.__wbg_ptr = ret;
    Chi2RhsPlanFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * @param {number} s
   */
  set_sign(s) {
    wasm.chi2rhsplan_set_sign(this.__wbg_ptr, s);
  }
};
if (Symbol.dispose) Chi2RhsPlan.prototype[Symbol.dispose] = Chi2RhsPlan.prototype.free;
var FftPlan = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    FftPlanFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_fftplan_free(ptr, 0);
  }
  /**
   * Run `reps` forward-inverse pairs on an internal row (for speed measurements without copies). Returns a checksum.
   * @param {number} reps
   * @returns {number}
   */
  bench(reps) {
    const ret = wasm.fftplan_bench(this.__wbg_ptr, reps);
    return ret;
  }
  /**
   * @param {Float64Array} re
   * @param {Float64Array} im
   */
  forward(re, im) {
    var ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
    var len0 = WASM_VECTOR_LEN;
    var ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
    var len1 = WASM_VECTOR_LEN;
    wasm.fftplan_forward(this.__wbg_ptr, ptr0, len0, re, ptr1, len1, im);
  }
  /**
   * @param {Float64Array} re
   * @param {Float64Array} im
   */
  inverse(re, im) {
    var ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
    var len0 = WASM_VECTOR_LEN;
    var ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
    var len1 = WASM_VECTOR_LEN;
    wasm.fftplan_inverse(this.__wbg_ptr, ptr0, len0, re, ptr1, len1, im);
  }
  /**
   * @param {number} n
   */
  constructor(n) {
    const ret = wasm.fftplan_new(n);
    this.__wbg_ptr = ret;
    FftPlanFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
};
if (Symbol.dispose) FftPlan.prototype[Symbol.dispose] = FftPlan.prototype.free;
var RhsPlan = class {
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    RhsPlanFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_rhsplan_free(ptr, 0);
  }
  /**
   * @param {Float64Array} in_re
   * @param {Float64Array} in_im
   * @param {Float64Array} out_re
   * @param {Float64Array} out_im
   * @param {number} rows
   * @param {number} scale
   */
  evaluate(in_re, in_im, out_re, out_im, rows, scale) {
    const ptr0 = passArrayF64ToWasm0(in_re, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(in_im, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    var ptr2 = passArrayF64ToWasm0(out_re, wasm.__wbindgen_malloc);
    var len2 = WASM_VECTOR_LEN;
    var ptr3 = passArrayF64ToWasm0(out_im, wasm.__wbindgen_malloc);
    var len3 = WASM_VECTOR_LEN;
    wasm.rhsplan_evaluate(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, out_re, ptr3, len3, out_im, rows, scale);
  }
  /**
   * `h_re`/`h_im` empty for the Kerr term alone; otherwise one value per point of the evaluation grid (2N with
   * `dealias`).
   * @param {Float64Array} gamma
   * @param {number} fr
   * @param {Float64Array} h_re
   * @param {Float64Array} h_im
   * @param {boolean} dealias
   */
  constructor(gamma, fr, h_re, h_im, dealias) {
    const ptr0 = passArrayF64ToWasm0(gamma, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(h_re, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ptr2 = passArrayF64ToWasm0(h_im, wasm.__wbindgen_malloc);
    const len2 = WASM_VECTOR_LEN;
    const ret = wasm.rhsplan_new(ptr0, len0, fr, ptr1, len1, ptr2, len2, dealias);
    this.__wbg_ptr = ret;
    RhsPlanFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
};
if (Symbol.dispose) RhsPlan.prototype[Symbol.dispose] = RhsPlan.prototype.free;
var StepCore = class _StepCore {
  static __wrap(ptr) {
    const obj = Object.create(_StepCore.prototype);
    obj.__wbg_ptr = ptr;
    StepCoreFinalization.register(obj, obj.__wbg_ptr, obj);
    return obj;
  }
  __destroy_into_raw() {
    const ptr = this.__wbg_ptr;
    this.__wbg_ptr = 0;
    StepCoreFinalization.unregister(this);
    return ptr;
  }
  free() {
    const ptr = this.__destroy_into_raw();
    wasm.__wbg_stepcore_free(ptr, 0);
  }
  accept() {
    wasm.stepcore_accept(this.__wbg_ptr);
  }
  /**
   * @param {Float64Array} w
   * @returns {number}
   */
  add_weights(w) {
    const ptr0 = passArrayF64ToWasm0(w, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.stepcore_add_weights(this.__wbg_ptr, ptr0, len0);
    return ret >>> 0;
  }
  /**
   * @param {Float64Array} mask
   */
  apply_time_mask(mask) {
    const ptr0 = passArrayF64ToWasm0(mask, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    wasm.stepcore_apply_time_mask(this.__wbg_ptr, ptr0, len0);
  }
  /**
   * @param {number} h
   * @returns {number}
   */
  attempt(h2) {
    const ret = wasm.stepcore_attempt(this.__wbg_ptr, h2);
    return ret;
  }
  /**
   * @param {Float64Array} re
   * @param {Float64Array} im
   */
  load(re, im) {
    const ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    wasm.stepcore_load(this.__wbg_ptr, ptr0, len0, ptr1, len1);
  }
  /**
   * @param {number} rows
   * @param {Float64Array} lin_re
   * @param {Float64Array} lin_im
   * @param {Float64Array} gamma
   * @param {number} fr
   * @param {Float64Array} h_re
   * @param {Float64Array} h_im
   * @param {boolean} dealias
   */
  constructor(rows, lin_re, lin_im, gamma, fr, h_re, h_im, dealias) {
    const ptr0 = passArrayF64ToWasm0(lin_re, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(lin_im, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ptr2 = passArrayF64ToWasm0(gamma, wasm.__wbindgen_malloc);
    const len2 = WASM_VECTOR_LEN;
    const ptr3 = passArrayF64ToWasm0(h_re, wasm.__wbindgen_malloc);
    const len3 = WASM_VECTOR_LEN;
    const ptr4 = passArrayF64ToWasm0(h_im, wasm.__wbindgen_malloc);
    const len4 = WASM_VECTOR_LEN;
    const ret = wasm.stepcore_new(rows, ptr0, len0, ptr1, len1, ptr2, len2, fr, ptr3, len3, ptr4, len4, dealias);
    this.__wbg_ptr = ret;
    StepCoreFinalization.register(this, this.__wbg_ptr, this);
    return this;
  }
  /**
   * A step core for the χ⁽²⁾ envelope equation (SPEC §1.11): σ per bin, the third harmonic on or off, the padding
   * factor (1, 2 or 4) and the carrier e^{−iω_ref T} on the padded grid.
   * @param {number} rows
   * @param {Float64Array} lin_re
   * @param {Float64Array} lin_im
   * @param {Float64Array} gamma
   * @param {Float64Array} sigma
   * @param {boolean} thg
   * @param {number} pad
   * @param {Float64Array} c_re
   * @param {Float64Array} c_im
   * @returns {StepCore}
   */
  static new_chi2(rows, lin_re, lin_im, gamma, sigma, thg, pad, c_re, c_im) {
    const ptr0 = passArrayF64ToWasm0(lin_re, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ptr1 = passArrayF64ToWasm0(lin_im, wasm.__wbindgen_malloc);
    const len1 = WASM_VECTOR_LEN;
    const ptr2 = passArrayF64ToWasm0(gamma, wasm.__wbindgen_malloc);
    const len2 = WASM_VECTOR_LEN;
    const ptr3 = passArrayF64ToWasm0(sigma, wasm.__wbindgen_malloc);
    const len3 = WASM_VECTOR_LEN;
    const ptr4 = passArrayF64ToWasm0(c_re, wasm.__wbindgen_malloc);
    const len4 = WASM_VECTOR_LEN;
    const ptr5 = passArrayF64ToWasm0(c_im, wasm.__wbindgen_malloc);
    const len5 = WASM_VECTOR_LEN;
    const ret = wasm.stepcore_new_chi2(rows, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, thg, pad, ptr4, len4, ptr5, len5);
    return _StepCore.__wrap(ret);
  }
  /**
   * Copy the current state out.
   * @param {Float64Array} re
   * @param {Float64Array} im
   */
  read(re, im) {
    var ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
    var len0 = WASM_VECTOR_LEN;
    var ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
    var len1 = WASM_VECTOR_LEN;
    wasm.stepcore_read(this.__wbg_ptr, ptr0, len0, re, ptr1, len1, im);
  }
  /**
   * @returns {number}
   */
  rhs_evals() {
    const ret = wasm.stepcore_rhs_evals(this.__wbg_ptr);
    return ret >>> 0;
  }
  /**
   * The sign of the QPM domain, then N̂ of the current state again.
   * @param {number} s
   */
  set_chi2_sign(s) {
    wasm.stepcore_set_chi2_sign(this.__wbg_ptr, s);
  }
  /**
   * @param {Float64Array} out
   */
  weighted_sums(out) {
    var ptr0 = passArrayF64ToWasm0(out, wasm.__wbindgen_malloc);
    var len0 = WASM_VECTOR_LEN;
    wasm.stepcore_weighted_sums(this.__wbg_ptr, ptr0, len0, out);
  }
};
if (Symbol.dispose) StepCore.prototype[Symbol.dispose] = StepCore.prototype.free;
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg___wbindgen_copy_to_typed_array_88899a52af046901: function(arg0, arg1, arg2) {
      new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(getArrayU8FromWasm0(arg0, arg1));
    },
    __wbg___wbindgen_throw_41e9ee4f547fc59a: function(arg0, arg1) {
      throw new Error(getStringFromWasm0(arg0, arg1));
    },
    __wbindgen_init_externref_table: function() {
      const table = wasm.__wbindgen_externrefs;
      const offset = table.grow(4);
      table.set(0, void 0);
      table.set(offset + 0, void 0);
      table.set(offset + 1, null);
      table.set(offset + 2, true);
      table.set(offset + 3, false);
    }
  };
  return {
    __proto__: null,
    "./continuum_kernel_bg.js": import0
  };
}
var Chi2RhsPlanFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_chi2rhsplan_free(ptr, 1));
var FftPlanFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_fftplan_free(ptr, 1));
var RhsPlanFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_rhsplan_free(ptr, 1));
var StepCoreFinalization = typeof FinalizationRegistry === "undefined" ? { register: () => {
}, unregister: () => {
} } : new FinalizationRegistry((ptr) => wasm.__wbg_stepcore_free(ptr, 1));
function getArrayU8FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}
var cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
  if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
    cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
  }
  return cachedFloat64ArrayMemory0;
}
function getStringFromWasm0(ptr, len) {
  return decodeText(ptr >>> 0, len);
}
var cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
  if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
    cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
  }
  return cachedUint8ArrayMemory0;
}
function passArrayF64ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 8, 8) >>> 0;
  getFloat64ArrayMemory0().set(arg, ptr / 8);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
var cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
cachedTextDecoder.decode();
var MAX_SAFARI_DECODE_BYTES = 2146435072;
var numBytesDecoded = 0;
function decodeText(ptr, len) {
  numBytesDecoded += len;
  if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
    cachedTextDecoder = new TextDecoder("utf-8", { ignoreBOM: true, fatal: true });
    cachedTextDecoder.decode();
    numBytesDecoded = len;
  }
  return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
var WASM_VECTOR_LEN = 0;
var wasmModule;
var wasmInstance;
var wasm;
function __wbg_finalize_init(instance, module) {
  wasmInstance = instance;
  wasm = instance.exports;
  wasmModule = module;
  cachedFloat64ArrayMemory0 = null;
  cachedUint8ArrayMemory0 = null;
  wasm.__wbindgen_start();
  return wasm;
}
function initSync(module) {
  if (wasm !== void 0) return wasm;
  if (module !== void 0) {
    if (Object.getPrototypeOf(module) === Object.prototype) {
      ({ module } = module);
    } else {
      console.warn("using deprecated parameters for `initSync()`; pass a single object instead");
    }
  }
  const imports = __wbg_get_imports();
  if (!(module instanceof WebAssembly.Module)) {
    module = new WebAssembly.Module(module);
  }
  const instance = new WebAssembly.Instance(module, imports);
  return __wbg_finalize_init(instance, module);
}

// ../../packages/kernel-wasm/src/index.ts
var EMPTY = new Float64Array(0);
function wasmFft(n) {
  const plan = new FftPlan(n);
  const re = new Float64Array(n), im = new Float64Array(n);
  const run = (inverse, sr, si, so, dr, di, d0) => {
    re.set(sr.subarray(so, so + n));
    im.set(si.subarray(so, so + n));
    if (inverse) plan.inverse(re, im);
    else plan.forward(re, im);
    dr.set(re, d0);
    di.set(im, d0);
  };
  return {
    n,
    forward: (r, i, o = 0) => run(false, r, i, o, r, i, o),
    inverse: (r, i, o = 0) => run(true, r, i, o, r, i, o),
    forwardTo: (sr, si, so, dr, di, d0) => run(false, sr, si, so, dr, di, d0),
    inverseTo: (sr, si, so, dr, di, d0) => run(true, sr, si, so, dr, di, d0)
  };
}
function ramanArgs(spec) {
  const r = spec.raman;
  return r && r.fR !== 0 ? [r.fR, r.re, r.im] : [0, EMPTY, EMPTY];
}
function wasmRhs(spec) {
  const n = spec.gamma.length;
  if (spec.chi2) {
    if (spec.raman) throw new RangeError("\u03C7\u207D\xB2\u207E models have no Raman response (SPEC \xA71.11)");
    const c2 = spec.chi2;
    const plan2 = new Chi2RhsPlan(spec.gamma, c2.sigma, c2.thg, c2.pad, c2.carrierRe, c2.carrierIm);
    return {
      n,
      setSign: (s) => plan2.set_sign(s),
      evaluate(inRe, inIm, outRe, outIm, rows, scale) {
        const size = n * rows;
        plan2.evaluate(inRe.subarray(0, size), inIm.subarray(0, size), outRe.subarray(0, size), outIm.subarray(0, size), rows, scale);
      }
    };
  }
  const plan = new RhsPlan(spec.gamma, ...ramanArgs(spec), spec.dealias);
  return {
    n,
    evaluate(inRe, inIm, outRe, outIm, rows, scale) {
      const size = n * rows;
      const oRe = outRe.subarray(0, size), oIm = outIm.subarray(0, size);
      plan.evaluate(inRe.subarray(0, size), inIm.subarray(0, size), oRe, oIm, rows, scale);
    }
  };
}
var WasmCore = class {
  n;
  rows;
  core;
  re;
  im;
  viewFresh = false;
  constructor(model, rows) {
    this.n = model.n;
    this.rows = rows;
    const nl = model.nonlinear;
    if (nl.chi2) {
      if (nl.raman) throw new RangeError("\u03C7\u207D\xB2\u207E models have no Raman response (SPEC \xA71.11)");
      const c2 = nl.chi2;
      this.core = StepCore.new_chi2(rows, model.linear.re, model.linear.im, nl.gamma, c2.sigma, c2.thg, c2.pad, c2.carrierRe, c2.carrierIm);
    } else {
      this.core = new StepCore(rows, model.linear.re, model.linear.im, nl.gamma, ...ramanArgs(nl), nl.dealias);
    }
    this.re = new Float64Array(this.n * rows);
    this.im = new Float64Array(this.n * rows);
  }
  get c() {
    if (!this.core) throw new Error("WasmCore: used after dispose()");
    return this.core;
  }
  get rhsEvals() {
    return this.c.rhs_evals();
  }
  load(re, im) {
    this.c.load(re, im);
    this.viewFresh = false;
  }
  view() {
    if (!this.viewFresh) {
      this.c.read(this.re, this.im);
      this.viewFresh = true;
    }
    return { n: this.n, rows: this.rows, re: this.re, im: this.im };
  }
  attempt(h2) {
    return this.c.attempt(h2);
  }
  accept() {
    this.c.accept();
    this.viewFresh = false;
  }
  applyTimeMask(mask) {
    this.c.apply_time_mask(mask);
    this.viewFresh = false;
  }
  addWeights(w) {
    return this.c.add_weights(w);
  }
  setChi2Sign(s) {
    this.c.set_chi2_sign(s);
    this.viewFresh = false;
  }
  weightedSums(out) {
    this.c.weighted_sums(out);
  }
  dispose() {
    this.core?.free();
    this.core = null;
  }
};
function makeKernel() {
  return {
    name: "wasm",
    fft: wasmFft,
    rhs: wasmRhs,
    stepper: (model, rows) => new WasmCore(model, rows)
  };
}
function loadWasmKernelSync(source) {
  initSync({ module: source });
  return makeKernel();
}

// ../../packages/kernel-wasm/src/node.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
var WASM_PATH = fileURLToPath(new URL("../pkg/continuum_kernel_bg.wasm", import.meta.url));
var kernel;
function nodeWasmKernel() {
  kernel ??= loadWasmKernelSync(readFileSync(WASM_PATH));
  return kernel;
}

// src/run.ts
var RECORDS = { fibres: FIBRE_RECORDS, materials: MATERIAL_RECORDS, crystals: CRYSTAL_RECORDS };
var kernel2 = null;
var wasmFile = null;
function useWasmFile(path) {
  wasmFile = path;
  kernel2 = null;
}
function getKernel() {
  if (kernel2) return kernel2;
  try {
    kernel2 = wasmFile ? loadWasmKernelSync(readFileSync2(wasmFile)) : nodeWasmKernel();
  } catch (e) {
    console.error("mcp: the WASM kernel did not load", e);
    throw new KernelError();
  }
  return kernel2;
}
function readRequest(raw) {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new InputError("request must be an object (SPEC \xA71.1; get_preset gives complete ones).");
  let r;
  try {
    r = normalizeRequest(raw);
  } catch (e) {
    throw new InputError(e instanceof Error ? e.message : String(e));
  }
  const rec = fibreRecordOf(r.fibre, FIBRE_RECORDS), unused = rec && unusedGeometry(rec, r);
  if (unused) throw new InputError(`request: ${unused}; leave it out.`);
  if (!rec && !CRYSTAL_RECORDS.some((c2) => c2.id === r.fibre.id)) {
    throw new InputError(`request: unknown fibre "${r.fibre.id}"; list_fibres gives the ids (fibres and crystals).`);
  }
  return r;
}
function setupFor(r, earlier) {
  return asInput(() => earlier && setupWithNoise(earlier, r) || setupRequest(r, RECORDS));
}
function asInput(f) {
  try {
    return f();
  } catch (e) {
    throw e instanceof InputError ? e : new InputError(e instanceof Error ? e.message : String(e));
  }
}
var Deadline = class extends Error {
};
function checkGrid(setup, view = "evolution") {
  if (setup.grid.n > LIMITS.maxPoints) {
    throw new Refusal(`the grid this run needs has N = ${setup.grid.n} points (the limit is ${LIMITS.maxPoints}).`, permalink(setup.request, view));
  }
}
function runSetup(setup, o = {}) {
  checkGrid(setup, o.view);
  const k = getKernel();
  const maxSteps = Math.min(o.maxSteps ?? LIMITS.maxSteps, LIMITS.maxSteps);
  const t0 = Date.now();
  let result;
  try {
    result = propagate(setup.model, setup.input, {
      length: setup.request.fibre.length_m,
      tol: setup.tol,
      nsave: o.nsave ?? setup.request.numerics.save_planes,
      kernel: k,
      maxSteps,
      keepPlanes: o.keepPlanes,
      onPlane: o.onPlane,
      onStep: o.deadline === void 0 ? void 0 : () => {
        if (Date.now() > o.deadline) throw new Deadline();
      }
    });
  } catch (e) {
    const link = permalink(setup.request, o.view);
    if (e instanceof Deadline) throw new Refusal(`the run did not finish within the ${LIMITS.timeoutSeconds} s a call may use.`, link);
    if (e instanceof Error && /step size underflow/.test(e.message)) throw new InputError(`the run cannot meet numerics.tol ${setup.tol} (${e.message}); ask for a larger tol (the presets use 1e-6, or 1e-8 for accurate).`);
    if (e instanceof Error && /gave up after/.test(e.message)) throw new Refusal(`the run needs more than ${maxSteps === LIMITS.maxSteps ? LIMITS.maxSteps.toExponential(0) : maxSteps} steps.`, link);
    throw e;
  }
  return {
    request: setup.request,
    setup,
    result,
    outputHash: sha256Float64(result.output.re, result.output.im),
    trust: trustReport(setup.grid, result, trustOptions(setup)),
    seconds: (Date.now() - t0) / 1e3,
    kernel: k.name
  };
}
function trustOut(t) {
  return { worst: t.worst, checks: t.checks.map((c2) => ({ id: c2.id, label: c2.label, flag: c2.flag, value: sig(c2.value, 3), detail: c2.detail, ...c2.applies === false ? { applies: false } : {} })) };
}
var deadlineFromNow = (seconds = LIMITS.timeoutSeconds) => Date.now() + seconds * 1e3;

// src/tools.ts
var fail = (error) => ({ ok: false, error });
function guarded(fn) {
  return async (args, ctx) => {
    try {
      return { ok: true, data: await fn(args, ctx) };
    } catch (err) {
      if (err instanceof InputError || err instanceof Refusal || err instanceof KernelError) return fail(err.message);
      throw err;
    }
  };
}
var requestOf = (args) => {
  try {
    return readRequest(args.request);
  } catch {
    return null;
  }
};
var REQUEST_SCHEMA = {
  type: "object",
  description: `A simulation request in SI units (SPEC \xA71.1), as get_preset returns: {fibre: {id, length_m, own?, params?, raman?, aeff_dispersion?, slab?}, pulse: {shape: "sech"|"gaussian"|"measured", wavelength_m, fwhm_s, peak_power_W | energy_J, chirp?}, numerics: {preset: "preview"|"standard"|"accurate", frame: "centred"|"auto", grid?: {n, window_s}, tol?, save_planes}, noise?: {model: "one-photon"|"half-photon", seed, power_rms_percent?}}. Missing numerics take their defaults. Ranges, ends included: length_m 1e-12 to 1e5, wavelength_m 1e-7 to 2e-5, fwhm_s 1e-15 to 1e-9, peak power (given, or from the energy) 1e-15 to 1e12 W, |chirp| to 1000, seed 0 to 1e15. A crystal slab (SPEC \xA71.11): fibre.id names a crystal from list_fibres and fibre.slab is {spot_radius_m (the 1/e\xB2 radius; A_eff = \u03C0w\xB2/2), qpm_period_m? (the QPM grating's period; none: a uniform crystal), duty? (0.001 to 0.999, default 0.5)}; params, raman, aeff_dispersion and shock_time_fs are for fibres only. aeff_dispersion is true or left out; past the end of a PCF's area fit the area goes on rising, an estimate (runs made before 24 Dec 2026 took the pump's area there, so an old request can give a new result). fibre.loss_table (fibres and crystals) is the user's own loss against wavelength, {wavelength_nm: [...], loss_dB_per_m: [...]}, 2 to 64 points; it replaces the record's loss. A fibre or chip that is not in list_fibres (SPEC \xA71.3): fibre.id "own" and fibre.own = {name?, wavelength_nm: [...], d_ps_per_nm_km: [...] | n_eff: [...], gamma_per_W_m | gamma_table | n2_m2_per_W with aeff_um2, loss_dB_per_m, raman?: {fR, tau1_fs, tau2_fs}}, 4 to 500 points that hold the pump's wavelength. Every value is the user's: never fill one in by guessing; ask, or say where it came from. No raman means none; gamma_table is \u03B3 against wavelength, {wavelength_nm: [...], gamma_per_W_m: [...]}, 2 to 100 points that hold the pump's wavelength; it sets self-steepening too, so no shock_time_fs goes with it. fibre.raman "blowwood" adds silica's. fibre.shock_time_fs sets the self-steepening time (left out: 1/\u03C90). A measured pulse (SPEC \xA71.1): pulse.shape "measured" and pulse.measured = {step_fs, power: [...], phase_rad?: [...], start_fs?}, 8 to 512 even points in time, power relative (energy_J or peak_power_W sets the scale), phase with the frequency offset \u2212d\u03C6/dt, no fwhm_s or chirp. Never make up a phase: leave phase_rad out if it was not measured (the run takes it as flat and marks the request phase_assumed). A modulated wave (SPEC \xA71.1; fibres only): pulse.shape "modulated-cw" is a continuous wave with one sideband, no pulse, and pulse.modulation = {offset_Hz (from the pump, negative to the red; 1e9 to 1e14 by size), amplitude (the sideband's field over the pump's, 1e-6 to 1)}; peak_power_W is the pump's own power; no fwhm_s, energy_J or chirp. A numerics.grid must hold a whole number of beat periods: leave it out and the chooser sees to it.`
};
var nm2 = (w) => 2 * Math.PI * C_NM_PS / w;
var db = (v, ref) => v > 0 && ref > 0 ? sig(10 * Math.log10(v / ref), 4) : -300;
function spectrumOut(grid, spec, range, points) {
  const axis = spectrumAxis(grid, range[0], range[1], points);
  const out = new Float32Array(points);
  resampleSpectrum(axis, spec.re, spec.im, out);
  let peak = 0;
  for (const v of out) peak = Math.max(peak, v);
  return { wavelength_nm: Array.from(axis.lambdaNm, (x) => sig(x, 6)), level_db: Array.from(out, (v) => db(v, peak)) };
}
var displayOf = (setup) => displayRangeNm(setup.choice.bandNm, setup.fibre.validRangeNm, setup.slab ? SLAB_DISPLAY_NM : void 0);
var rangeOf2 = (run) => displayOf(run.setup);
function metricsOf(run, planePeaks) {
  const { grid } = run.setup, out = run.result.output, c2 = run.result.conservation;
  let iPk = 0;
  for (let i = 1; i < planePeaks.length; i++) if (planePeaks[i] > planePeaks[iPk]) iPk = i;
  const edges = (lvl) => spectralEdges(grid, out, lvl).map((x) => sig(x, 6));
  const pulses = findPulses(grid, out, grid.omega0).map((p) => ({ centre_nm: sig(p.centreNm, 7), delay_ps: sig(p.delayPs, 6), peak_W: sig(p.peakW, 5), fwhm_fs: sig(p.fwhmFs, 4), red_share: sig(p.redShare, 3) }));
  const canBeSolitons = !run.setup.request.pulse.modulation && anomalousWithin(run.setup.fibre.curve, spectralEdges(grid, out, -40));
  return {
    edges_nm: { "-20dB": edges(-20), "-30dB": edges(-30), "-40dB": edges(-40) },
    highest_peak_power_W: sig(planePeaks[iPk], 6),
    at_z_m: sig(run.result.z[iPk], 6),
    solitons: canBeSolitons ? pulses : [],
    ...canBeSolitons ? {} : { pulses },
    energy_out_over_in: sig(c2.energyOut[0] / c2.energyIn[0], 7),
    conserved_quantity: c2.quantity,
    [c2.quantity === "photons" ? "photon_number_out_over_in" : c2.quantity === "shifted-photons" ? "shifted_photon_number_out_over_in" : "energy_balance_out_over_in"]: sig(c2.output[0] / c2.input[0], 7),
    removed_by_loss_and_absorbers: sig(c2.removed[0] / c2.input[0], 3),
    conservation_drift: sig(c2.drift[0], 3),
    absorbed_fraction: sig(c2.absorbedFraction[0], 3),
    steps: run.result.steps,
    rejected_steps: run.result.rejected
  };
}
function runWithPeaks(setup, deadline, extra) {
  const n = setup.grid.n, fft = createFft(n), tr = new Float64Array(n), ti = new Float64Array(n);
  const peaks = new Float64Array(setup.request.numerics.save_planes + 1);
  const run = runSetup(setup, {
    deadline,
    onPlane: (i, z, s) => {
      fft.forwardTo(s.re, s.im, 0, tr, ti, 0);
      let m = 0;
      for (let j = 0; j < n; j++) m = Math.max(m, tr[j] * tr[j] + ti[j] * ti[j]);
      peaks[i] = m;
      extra?.(i, z, s);
    }
  });
  return { run, peaks };
}
var inputPhase = (r) => r.pulse.measured?.phase_assumed ? { input_phase: "not measured: taken as flat" } : {};
var highPower = (fibre, scales, r) => {
  const w = collapseWarning(fibre, scales, r.fibre.length_m);
  return w ? { high_power_warning: w } : {};
};
var runIdOf = (r) => `run1.${encodeRequest(r)}`;
function requestOfRunId(id) {
  if (typeof id !== "string" || !id.startsWith("run1.")) throw new InputError('run_id must be a run_id returned by run_simulation ("run1.\u2026").');
  try {
    return readRequest(decodeRequest(id.slice(5)));
  } catch (e) {
    throw new InputError(`run_id is not readable: ${e instanceof Error ? e.message : String(e)}`);
  }
}
var listFibres = {
  name: "list_fibres",
  title: "List the fibres",
  description: "Lists the fibre records of the database (SPEC \xA74.5): id, name, kind, dispersion model, nonlinearity, Raman model, loss, whether every source is verified, and how many are not: sources_unverified (nobody has confirmed them) and sources_assumed (this project's own choices, which no source can confirm); then the crystals for crystal slabs (SPEC \xA71.11: index model, d_eff, n2, validity range). get_fibre gives one in full.",
  inputSchema: { type: "object", properties: {} },
  annotations: { readOnlyHint: true, openWorldHint: false },
  inline: true,
  call: guarded(() => ({
    fibres: FIBRE_RECORDS.map((f) => ({
      id: f.id,
      name: f.name,
      kind: f.kind,
      description: f.description,
      dispersion: f.dispersion.type,
      valid_range_nm: f.dispersion.valid_range_nm ?? null,
      nonlinearity: f.nonlinearity,
      raman: f.raman,
      loss_dB_per_km: f.loss_dB_per_km,
      sources_verified: f.sources.every((s) => s.verified),
      sources: f.sources.length,
      sources_unverified: openSources(f).unverified,
      sources_assumed: openSources(f).assumed
    })),
    crystals: CRYSTAL_RECORDS.map((c2) => ({
      id: c2.id,
      name: c2.name,
      kind: c2.kind,
      description: c2.description,
      index: c2.index.type,
      valid_range_nm: c2.valid_range_nm,
      d_eff_pm_per_V: c2.d_eff_pm_per_V,
      n2_m2_per_W: c2.n2_m2_per_W,
      third_harmonic: c2.third_harmonic ?? true,
      sources_verified: c2.sources.every((s) => s.verified),
      sources: c2.sources.length,
      sources_unverified: openSources(c2).unverified,
      sources_assumed: openSources(c2).assumed,
      use: "as fibre.id with fibre.slab {spot_radius_m, qpm_period_m?, duty?}"
    }))
  }))
};
function crystalOut(id, pumpArg) {
  const rec = CRYSTAL_RECORDS.find((c3) => c3.id === id);
  const pump = pumpArg ?? (rec.index.type === "taylor" ? rec.index.wavelength_nm : (rec.valid_range_nm[0] + rec.valid_range_nm[1]) / 2);
  const f = asInput(() => resolveCrystal(rec, pump));
  const [lo, hi] = f.validRangeNm, c2 = continued(f.curve), samples = 48;
  const curve = Array.from({ length: samples }, (_, i) => {
    const l = lo + (hi - lo) * i / (samples - 1), w = omegaFromWavelengthNm(l), h2 = 1e-3 * w;
    return {
      wavelength_nm: sig(l, 6),
      n: sig(f.beta(w) * C_M_PS / w, 7),
      n_group: sig((f.beta(w + h2) - f.beta(w - h2)) / (2 * h2) * C_M_PS, 7),
      beta2_ps2_per_km: sig(c2.beta2(w) * 1e3, 6),
      D_ps_per_nm_km: sig(dispersionParameterPsNmKm(c2, l), 6)
    };
  });
  const checks = crossref_default.results;
  return {
    id: rec.id,
    name: rec.name,
    kind: rec.kind,
    description: rec.description,
    pump_nm: pump,
    index: rec.index.type,
    n_at_pump: sig(f.n0, 7),
    d_eff_pm_per_V: rec.d_eff_pm_per_V,
    n2_m2_per_W: rec.n2_m2_per_W,
    third_harmonic: f.thg,
    valid_range_nm: f.validRangeNm,
    zero_dispersion_nm: zeroDispersionWavelengthsNm(f.curve).map((x) => sig(x, 6)),
    dispersion_curve: curve,
    note: "A crystal is run as a slab: the request's fibre.slab gives the spot radius (A_eff = \u03C0w\xB2/2) and the QPM grating (SPEC \xA71.11).",
    sources: rec.sources.map((s, i) => ({ ...s, doi_check: s.doi ? checks[`crystals/${rec.id}#${i}`]?.status ?? "not checked" : null })),
    sources_verified: f.verified,
    sources_unverified: openSources(rec).unverified,
    sources_assumed: openSources(rec).assumed
  };
}
var getFibre = {
  name: "get_fibre",
  title: "A fibre, resolved at a wavelength",
  description: "A fibre record resolved at a pump wavelength: its dispersion curve (\u03B22 and D sampled over the model's valid range), the zero-dispersion wavelengths, \u03B3 (or n2 and the effective area, also against wavelength for mode models; past aeff_fit_end_nm, where a PCF's fit ends, it is the estimate a run with aeff_dispersion takes), the Raman model, the loss, the validity range and the sources with their verification state (and the DOI check of data/verification/crossref.json).",
  inputSchema: {
    type: "object",
    properties: {
      id: { type: "string", description: "A fibre id from list_fibres." },
      wavelength_m: { type: "number", description: "Pump wavelength, m 2e-7 to 2e-5 (default: the record's reference wavelength, or 1550 nm; for a crystal without one, the middle of its range)." },
      params: { type: "object", description: "Geometry overrides for model records: pitch_um, d_over_pitch (PCF); core_radius_um, na (step-index; no na where the core has a glass of its own, as in chalcogenide-step-index)." }
    },
    required: ["id"]
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  inline: true,
  call: guarded((args) => {
    const id = str(args, "id");
    if (CRYSTAL_RECORDS.some((c3) => c3.id === id)) {
      return crystalOut(id, args.wavelength_m === void 0 || args.wavelength_m === null ? void 0 : num(args, "wavelength_m", { min: 2e-7, max: 2e-5 }) * 1e9);
    }
    if (id === OWN_FIBRE_ID) throw new InputError(`"${OWN_FIBRE_ID}" is a fibre given inside a request (fibre.own), not a record: analyse_scales with that request gives its dispersion and scales.`);
    const rec = FIBRE_RECORDS.find((f2) => f2.id === id);
    if (!rec) throw new InputError(`unknown fibre "${id}"; list_fibres gives the ids.`);
    const d = rec.dispersion;
    const pump = num(args, "wavelength_m", { min: 2e-7, max: 2e-5, default: (d.type === "taylor" ? d.wavelength_nm : 1550) * 1e-9 }) * 1e9;
    const f = asInput(() => {
      const req = normalizeRequest({ ...DUDLEY_REQUEST, fibre: { id, length_m: 1, ...args.params ? { params: args.params } : {} }, pulse: { ...DUDLEY_REQUEST.pulse, wavelength_m: pump * 1e-9 } });
      const unused = unusedGeometry(rec, req);
      if (unused) throw new InputError(`${unused.replaceAll("fibre.params", "params")}; leave it out.`);
      return resolveFibre(applyParams(rec, req), RECORDS.materials, pump);
    });
    const lo = Math.max(250, f.validRangeNm[0]), hi = Math.min(1e4, Number.isFinite(f.validRangeNm[1]) ? f.validRangeNm[1] : 3 * pump);
    const c2 = continued(f.curve), samples = 48, mode = f.mode && continuedArea(f.mode, pump), fitEnd = f.mode && areaFitEndNm(f.mode, pump);
    const curve = Array.from({ length: samples }, (_, i) => {
      const l = lo + (hi - lo) * i / (samples - 1), w = omegaFromWavelengthNm(l);
      return {
        wavelength_nm: sig(l, 6),
        beta2_ps2_per_km: sig(c2.beta2(w) * 1e3, 6),
        D_ps_per_nm_km: sig(dispersionParameterPsNmKm(c2, l), 6),
        ...mode ? { aeff_um2: sig(mode.aeff(l * 1e-9) * 1e12, 5), n_eff: sig(mode.neff(l * 1e-9), 7) } : {}
      };
    });
    const checks = crossref_default.results;
    return {
      id: rec.id,
      name: rec.name,
      kind: rec.kind,
      description: rec.description,
      pump_nm: pump,
      gamma_per_W_m: sig(f.gamma, 6),
      nonlinearity: rec.nonlinearity,
      raman: f.raman,
      loss_dB_per_km: rec.loss_dB_per_km,
      // self-steepening: the record's fixed τ_shock (SPEC §1.4), else 1/ω0 at this pump
      shock_time_fs: f.shockTimePs !== null ? sig(f.shockTimePs * 1e3, 6) : sig(1e3 / omegaFromWavelengthNm(pump), 6),
      shock_time_source: f.shockTimePs !== null ? "the record (fixed)" : "1/\u03C90",
      valid_range_nm: f.validRangeNm.map((x) => Number.isFinite(x) ? sig(x, 6) : null),
      zero_dispersion_nm: zeroDispersionWavelengthsNm(f.curve).map((x) => sig(x, 6)),
      frequency_dependent_aeff_available: !!f.mode,
      aeff_fit_end_nm: fitEnd ? sig(fitEnd, 6) : null,
      collapse_power_W: f.collapsePowerW === null ? null : sig(f.collapsePowerW, 2),
      dispersion_curve: curve,
      sources: rec.sources.map((s, i) => ({ ...s, doi_check: s.doi ? checks[`fibres/${rec.id}#${i}`]?.status ?? "not checked" : null })),
      sources_verified: f.verified,
      sources_unverified: openSources(rec).unverified,
      sources_assumed: openSources(rec).assumed
    };
  })
};
var presetOut = (p, full) => {
  const refs = p.references.map((k) => {
    const r = REFERENCES.find((x) => x.key === k), d = doiStatus(k);
    return { citation: r.citation, doi: d.doi, doi_checked: d.checked, doi_check: d.status };
  });
  const view = p.ensemble ? "ensemble" : "evolution";
  const req = p.request ? normalizeRequest(p.request) : null;
  return {
    id: p.id,
    title: p.title,
    shows: p.shows,
    references: refs,
    runnable: !!p.request,
    unverified_parameters: openParameters(p).unverified,
    assumed_parameters: openParameters(p).assumed,
    ...p.missing ? { missing: p.missing } : {},
    ...full ? {
      parameters: p.parameters,
      request: req,
      permalink: req ? permalink(req, view) : null,
      variants: (p.variants ?? []).map((v) => ({ label: v.label, request: normalizeRequest(v.request), permalink: permalink(normalizeRequest(v.request)) })),
      ...p.ensemble ? {
        ensemble: {
          realisations: p.ensemble.realisations,
          seed: p.ensemble.seed,
          label: p.ensemble.label,
          compare: p.ensemble.compare ? { label: p.ensemble.compare.label, request: normalizeRequest(p.ensemble.compare.request) } : null,
          note: p.ensemble.compare ? "Two cases to compare: a run_ensemble call computes one of them. Call it once with `request` and once with `compare.request`, with the same realisations and seed." : "One case: a single run_ensemble call with `request`. If all its realisations do not fit one call, run_ensemble refuses and gives the link that runs them in the app."
        }
      } : {}
    } : {}
  };
};
var listPresets = {
  name: "list_presets",
  title: "List the classic experiments",
  description: "The presets of SPEC \xA75.3: what each shows, its references with the DOI's state, whether it can run, and how many of its parameters are not yet read from the paper (unverified_parameters) or are this project's assumptions (assumed_parameters). get_preset gives one with its full request.",
  inputSchema: { type: "object", properties: {} },
  annotations: { readOnlyHint: true, openWorldHint: false },
  inline: true,
  call: guarded(() => ({ presets: PRESETS.map((p) => presetOut(p, false)) }))
};
var getPreset = {
  name: "get_preset",
  title: "A classic experiment, with its request",
  description: "One preset of SPEC \xA75.3: its parameters, each with where its value comes from (verified, from-spec, spec-verify, assumed, missing), its references, the full request to pass to run_simulation (null if a parameter is missing), variants, and for the coherence preset the ensemble pair for run_ensemble.",
  inputSchema: { type: "object", properties: { id: { type: "string", description: "A preset id from list_presets." } }, required: ["id"] },
  annotations: { readOnlyHint: true, openWorldHint: false },
  inline: true,
  call: guarded((args) => {
    const id = str(args, "id");
    const p = PRESETS.find((x) => x.id === id);
    if (!p) throw new InputError(`unknown preset "${id}"; list_presets gives the ids.`);
    return presetOut(p, true);
  })
};
var analyseScalesTool = {
  name: "analyse_scales",
  title: "Analytic scales of a request",
  description: "Instant, without running: the soliton order N, L_D, L_NL, the fission length, the first soliton's peak and width, the phase-matched dispersive-wave wavelength, the modulation-instability frequency and gain (for a modulated wave its beat, gain and breather peak instead), the regime in words, and the grid the chooser would use, with its reasons, its warnings (read them: they say what the grid cannot hold) and refused_because: why run_simulation would refuse the request, for its options or its grid, or null (SPEC \xA71.9, \xA72.4).",
  inputSchema: { type: "object", properties: { request: REQUEST_SCHEMA }, required: ["request"] },
  annotations: { readOnlyHint: true, openWorldHint: false },
  inline: true,
  call: guarded((args) => {
    const r = readRequest(args.request);
    const crystal = CRYSTAL_RECORDS.find((c2) => c2.id === r.fibre.id);
    let fibre, medium, s, choice2, slab, refused = null;
    if (crystal) {
      try {
        ({ slab, scales: s, choice: choice2 } = analyseSlab(r, crystal));
        fibre = medium = slab;
      } catch (e) {
        throw new InputError(e instanceof Error ? e.message : String(e));
      }
    } else {
      if (r.fibre.slab) throw new InputError(`request: fibre.slab is for crystal records; ${r.fibre.id} is a fibre`);
      const rec = fibreRecordOf(r.fibre, FIBRE_RECORDS);
      const f = asInput(() => resolveFibre(applyParams(rec, r), RECORDS.materials, r.pulse.wavelength_m * 1e9));
      fibre = medium = f;
      refused = aeffRefusal(f, r);
      s = asInput(() => analyseScales(f, r));
      choice2 = chooseGrid({
        curve: f.curve,
        gamma: f.gamma,
        raman: f.raman,
        lengthM: r.fibre.length_m,
        preset: r.numerics.preset,
        frame: r.numerics.frame,
        pulse: launchedPulse(r.pulse, s)
      });
    }
    const n = r.numerics.grid?.n ?? choice2.n, within2 = n <= LIMITS.maxPoints;
    return {
      request: r,
      scales: s.breather ? {
        // a modulated wave: no soliton order, fission or dispersive wave (SPEC §1.9)
        pump_power_W: sig(s.peakPowerW, 6),
        average_power_W: sig(s.breather.averagePowerW, 6),
        beta2_ps2_per_m: sig(s.beta2, 6),
        gamma_per_W_m: sig(s.gamma, 6),
        L_NL_m: sig(s.lnlM, 5),
        beat_period_ps: sig(s.breather.periodPs, 6),
        sideband_offset_THz: sig(s.breather.offsetTHz, 6),
        sideband_amplitude: s.breather.amplitude,
        gain_band_end_THz: s.breather.cutoffTHz === null ? null : sig(s.breather.cutoffTHz, 5),
        sideband_gain_per_m: sig(s.breather.gainPerM, 5),
        breather_peak_W: s.breather.breatherPeakW === null ? null : sig(s.breather.breatherPeakW, 5),
        mi_frequency_THz: s.miFrequencyTHz === null ? null : sig(s.miFrequencyTHz, 5),
        mi_gain_per_m: s.miGainPerM === null ? null : sig(s.miGainPerM, 5),
        zero_dispersion_nm: zeroDispersionWavelengthsNm(fibre.curve).map((x) => sig(x, 6)),
        regime: s.regime,
        ...highPower(medium, s, r)
      } : {
        N: sig(s.N, 5),
        T0_ps: sig(s.t0Ps, 6),
        peak_power_W: sig(s.peakPowerW, 6),
        energy_pJ: sig(s.energyPJ, 6),
        beta2_ps2_per_m: sig(s.beta2, 6),
        gamma_per_W_m: sig(s.gamma, 6),
        L_D_m: sig(s.ldM, 5),
        L_NL_m: sig(s.lnlM, 5),
        L_fiss_m: sig(s.lfissM, 5),
        first_soliton_peak_W: s.firstSolitonPeakW === null ? null : sig(s.firstSolitonPeakW, 5),
        first_soliton_T0_fs: s.firstSolitonT0Fs === null ? null : sig(s.firstSolitonT0Fs, 5),
        dispersive_wave_nm: s.dispersiveWaveNm === null ? null : sig(s.dispersiveWaveNm, 6),
        mi_frequency_THz: s.miFrequencyTHz === null ? null : sig(s.miFrequencyTHz, 5),
        mi_gain_per_m: s.miGainPerM === null ? null : sig(s.miGainPerM, 5),
        zero_dispersion_nm: zeroDispersionWavelengthsNm(fibre.curve).map((x) => sig(x, 6)),
        regime: s.regime,
        ...highPower(medium, s, r)
      },
      suggested_grid: {
        n: choice2.n,
        window_ps: sig(choice2.windowPs, 6),
        dt_fs: sig(choice2.dtFs, 5),
        band_nm: choice2.bandNm.map((x) => sig(x, 5)),
        reasons: choice2.reasons,
        warnings: choice2.warnings,
        explicit_grid_in_request: r.numerics.grid ?? null,
        within_limits: within2,
        refused_because: within2 ? refused ?? gridRefusal(r, s, choice2, slab) : `the grid needs N = ${n} points; the limit here is ${LIMITS.maxPoints}. The permalink runs it in the app.`
      },
      permalink: permalink(r, "bench")
    };
  })
};
var runSimulation = {
  name: "run_simulation",
  title: "Run a simulation",
  description: `Propagates a request with the engine (the app's WASM kernel) and returns the summary metrics (\u221220, \u221230 and \u221240 dB edges, the strongest pulses with their centre wavelengths (centre_nm counts only light red of the pump: it is the pulse's own centre when red_share, the part of the pulse's light there, is near 1; near 0.5 the pulse is still at the pump), listed as solitons, or as pulses with solitons empty where the dispersion is normal over the whole output, so that no soliton can form, and for a modulated wave, whose crests are no solitons; energy and conservation checks, steps), the output spectrum on at most 512 points, the trust flags (read them: amber or red means a number may not mean what it seems), a permalink that opens the same run in the app, the SHA-256 of the output field (bit-reproducible on this server; the app's hash for the same request differs, because the browser's JavaScript engine rounds sin, exp and pow differently in the last bit) and a run_id for get_run_data. Limits: N \u2264 ${LIMITS.maxPoints}, ${LIMITS.maxSteps.toExponential(0)} steps, ${LIMITS.timeoutSeconds} s; over them the request is refused with the permalink.`,
  inputSchema: { type: "object", properties: { request: REQUEST_SCHEMA, spectrum_points: { type: "integer", minimum: 16, maximum: LIMITS.spectrumPoints, description: "Points of the output spectrum (default 512)." } }, required: ["request"] },
  annotations: { readOnlyHint: true, openWorldHint: false },
  requestOf,
  call: guarded((args) => {
    const r = readRequest(args.request);
    const points = num(args, "spectrum_points", { min: 16, max: LIMITS.spectrumPoints, integer: true, default: LIMITS.spectrumPoints });
    const { run, peaks } = runWithPeaks(setupFor(r), deadlineFromNow());
    const { grid } = run.setup;
    return {
      request: run.request,
      kernel: run.kernel,
      seconds: sig(run.seconds, 3),
      grid: {
        n: grid.n,
        window_ps: sig(grid.window, 6),
        dt_fs: sig(grid.dt * 1e3, 5),
        chosen_by: run.setup.explicitGrid ? "request" : "grid chooser",
        ...!run.setup.explicitGrid && run.setup.choice.warnings.length ? { warnings: run.setup.choice.warnings } : {}
      },
      ...run.request.noise?.power_rms_percent ? { pump_power_factor: sig(powerFactor(run.request.noise.seed, run.request.noise.power_rms_percent / 100), 6) } : {},
      ...inputPhase(run.request),
      ...highPower(run.setup.slab ?? run.setup.fibre, run.setup.scales, run.request),
      metrics: metricsOf(run, peaks),
      output_spectrum: { unit: "dB of its peak, per unit wavelength", ...spectrumOut(grid, run.result.output, rangeOf2(run), points) },
      trust: trustOut(run.trust),
      permalink: permalink(run.request),
      output_hash: run.outputHash,
      run_id: runIdOf(run.request)
    };
  })
};
var getRunData = {
  name: "get_run_data",
  title: "Data of a run",
  description: `Data of a run from run_simulation, at a chosen resolution: the spectrum or the time trace at a distance z, the evolution map (spectrum or power against distance), or the spectrogram at z (SPEC \xA71.9, gate FWHM default 50 fs). The run is recomputed from its run_id (deterministic: output_hash is checked) and its trust flags come with the data. Limits: ${LIMITS.dataPoints} points, ${LIMITS.mapCells} map cells, ${LIMITS.spectrogramCells} spectrogram cells, and those of run_simulation.`,
  inputSchema: {
    type: "object",
    properties: {
      run_id: { type: "string" },
      kind: { type: "string", enum: ["spectrum", "time", "evolution", "spectrogram"] },
      axis: { type: "string", enum: ["wavelength", "time"], description: "evolution only: the map against wavelength (default) or delay." },
      z_m: { type: "number", description: "Distance, m (default: the output). The nearest save plane is used." },
      points: { type: "integer", minimum: 16, maximum: LIMITS.dataPoints, description: "Points along wavelength or delay (default 512)." },
      planes: { type: "integer", minimum: 2, maximum: 2001, description: "evolution: rows (save planes, evenly picked; default all)." },
      gate_fs: { type: "number", minimum: 5, maximum: 1e3, description: "spectrogram: gate FWHM, fs (default 50)." },
      delays: { type: "integer", minimum: 16, maximum: 512, description: "spectrogram: delays (default 256)." }
    },
    required: ["run_id", "kind"]
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  requestOf: (args) => {
    try {
      return requestOfRunId(args.run_id);
    } catch {
      return null;
    }
  },
  call: guarded((args) => {
    const r = requestOfRunId(args.run_id);
    const kind = choice(args, "kind", ["spectrum", "time", "evolution", "spectrogram"]);
    const mapAxis = choice(args, "axis", ["wavelength", "time"], "wavelength");
    const points = num(args, "points", { min: 16, max: LIMITS.dataPoints, integer: true, default: 512 });
    const setup = setupFor(r);
    checkGrid(setup);
    const planesInRun = r.numerics.save_planes + 1;
    const zAt = num(args, "z_m", { min: 0, max: r.fibre.length_m, default: r.fibre.length_m });
    const pick = Math.round(zAt / r.fibre.length_m * (planesInRun - 1));
    const range = displayOf(setup), grid = setup.grid, n = grid.n;
    const fft = createFft(n);
    let captured = null, zPicked = 0;
    const rows = [], zs = [];
    let mapRows = [];
    if (kind === "evolution") {
      const want = num(args, "planes", { min: 2, max: 2001, integer: true, default: planesInRun });
      const k = Math.min(want, planesInRun);
      if (k * points > LIMITS.mapCells) throw new Refusal(`the map would have ${k * points} cells (the limit is ${LIMITS.mapCells}); ask for fewer planes or points.`, permalink(r));
      mapRows = Array.from({ length: k }, (_, i) => Math.round(i * (planesInRun - 1) / (k - 1)));
    }
    let sgWindow = 0, gate = 0, nd = 0;
    const keep = [];
    if (kind === "spectrogram") {
      gate = num(args, "gate_fs", { min: 5, max: 1e3, default: 50 }) * 1e-3;
      nd = num(args, "delays", { min: 16, max: 512, integer: true, default: 256 });
      sgWindow = chooseWindow(grid.dt, gate);
      if (sgWindow > n) {
        throw new InputError(`gate_fs ${sig(gate * 1e3, 4)} needs a ${sgWindow}-sample window (\xB16\u03C3 of the gate), longer than this run's grid (${n} samples over ${sig(grid.window, 4)} ps); this grid allows a gate of at most ${Math.floor(maxGateFwhm(n, grid.dt) * 1e4) / 10} fs, or run with a wider time window.`);
      }
      const half = sgWindow >> 1;
      for (let k = sgWindow - 1; k >= 0; k--) {
        const w = grid.omegaRef + 2 * Math.PI * (k - half) / (sgWindow * grid.dt), l = w > 0 ? nm2(w) : Infinity;
        if (l >= range[0] && l <= range[1]) keep.push(k);
      }
      if (nd * keep.length > LIMITS.spectrogramCells) throw new Refusal(`the spectrogram would have ${nd * keep.length} cells (the limit is ${LIMITS.spectrogramCells}); ask for a narrower gate or fewer delays.`, permalink(r, "spectrogram"));
    }
    const axisW = spectrumAxis(grid, range[0], range[1], points);
    const timeAxis2 = (() => {
      const a = new Float64Array(points);
      for (let c2 = 0; c2 < points; c2++) a[c2] = -grid.window / 2 + (c2 + 0.5) * grid.window / points;
      return a;
    })();
    const tr = new Float64Array(n), ti = new Float64Array(n), col = new Float32Array(points);
    const timeRow = (s2) => {
      fft.forwardTo(s2.re, s2.im, 0, tr, ti, 0);
      const out = new Array(points).fill(0);
      for (let c2 = 0; c2 < points; c2++) {
        const a = Math.floor(c2 * n / points), b = Math.max(a + 1, Math.floor((c2 + 1) * n / points));
        let m = 0;
        for (let j = a; j < b; j++) m = Math.max(m, tr[j] * tr[j] + ti[j] * ti[j]);
        out[c2] = m;
      }
      return out;
    };
    const run = runSetup(setup, {
      deadline: deadlineFromNow(),
      onPlane: (i, z, s2) => {
        if (i === pick && kind !== "evolution") {
          captured = { n, rows: 1, re: s2.re.slice(0, n), im: s2.im.slice(0, n) };
          zPicked = z;
        }
        if (kind === "evolution" && mapRows.includes(i)) {
          if (mapAxis === "time") rows.push(timeRow(s2));
          else {
            resampleSpectrum(axisW, s2.re, s2.im, col);
            rows.push(Array.from(col));
          }
          zs.push(z);
        }
      }
    });
    const head = { run_id: args.run_id, kind, output_hash: run.outputHash, kernel: run.kernel, trust: trustOut(run.trust), permalink: permalink(r, kind === "spectrogram" ? "spectrogram" : "evolution") };
    if (kind === "evolution") {
      let peak = 0;
      for (const row2 of rows) for (const v of row2) peak = Math.max(peak, v);
      const time = mapAxis === "time";
      return {
        ...head,
        axis: time ? "time" : "wavelength",
        z_m: zs.map((z) => sig(z, 6)),
        ...time ? { delay_ps: Array.from(timeAxis2, (x) => sig(x, 6)), unit: "dB of the map's peak power" } : { wavelength_nm: Array.from(axisW.lambdaNm, (x) => sig(x, 6)), unit: "dB of the map's peak spectral density per unit wavelength" },
        level_db: rows.map((row2) => row2.map((v) => db(v, peak)))
      };
    }
    const s = captured;
    if (!s) throw new Error("get_run_data: the plane was not reached");
    if (kind === "spectrum") return { ...head, z_m: sig(zPicked, 6), unit: "dB of its peak, per unit wavelength", ...spectrumOut(grid, s, range, points) };
    if (kind === "time") return { ...head, z_m: sig(zPicked, 6), unit: "W (peak in each column)", delay_ps: Array.from(timeAxis2, (x) => sig(x, 6)), power_W: timeRow(s).map((v) => sig(v, 5)) };
    fft.forwardTo(s.re, s.im, 0, tr, ti, 0);
    let lo = n, hi = -1;
    let pmax = 0;
    for (let j = 0; j < n; j++) pmax = Math.max(pmax, tr[j] * tr[j] + ti[j] * ti[j]);
    for (let j = 0; j < n; j++) if (tr[j] * tr[j] + ti[j] * ti[j] > pmax * 1e-5) {
      lo = Math.min(lo, j);
      hi = Math.max(hi, j);
    }
    const t0 = Math.max(grid.t[0], grid.t[lo] - 0.2), t1 = Math.min(grid.t[n - 1], grid.t[hi] + 0.2);
    const delays = Float64Array.from({ length: nd }, (_, i) => t0 + (i + 0.5) * (t1 - t0) / nd);
    const sg = spectrogram(grid, tr, ti, { gateFwhmPs: gate, delaysPs: delays, window: sgWindow });
    let smax = 0;
    for (const v of sg.values) smax = Math.max(smax, v);
    return {
      ...head,
      z_m: sig(zPicked, 6),
      gate_fwhm_fs: gate * 1e3,
      delay_ps: Array.from(delays, (x) => sig(x, 6)),
      wavelength_nm: keep.map((k) => sig(nm2(grid.omegaRef + sg.offsets[k]), 6)),
      unit: "dB of the spectrogram's peak (per unit frequency); rows are delays, columns wavelengths",
      level_db: Array.from({ length: nd }, (_, i) => keep.map((k) => db(sg.values[i * sg.m + k], smax)))
    };
  })
};
var APP_REALISATIONS = 20;
var runEnsemble = {
  name: "run_ensemble",
  title: "Run an ensemble of noise realisations",
  description: `Runs a request M times, realisation i with one photon per mode (or half a photon, Wigner) of noise from seed + i, each on its own (computed as the app's Ensemble screen computes them for the same seed, with one save plane each; the results agree to rounding, but the SHA-256 differs between this server and a browser, whose JavaScript engines round the setup's functions differently). Returns |g12|(\u03BB) on at most 512 points, its spectrally weighted mean and the median above \u221240 dB, the estimator's floor for M (what incoherent light would read), the spread of the shot spectra (mean, lowest and highest level per wavelength), the trust flags of every realisation, and the ensemble's SHA-256. Limits: M \u2264 ${LIMITS.maxRealisations} and ${LIMITS.timeoutSeconds} s per call, estimated from the first realisation; over them it is refused with the app's link.`,
  inputSchema: {
    type: "object",
    properties: {
      request: REQUEST_SCHEMA,
      realisations: { type: "integer", minimum: 2, description: `M (default 20, as SPEC \xA73.6); at most ${LIMITS.maxRealisations}.` },
      seed: { type: "integer", minimum: 0, maximum: MAX_SEED, description: "Seed of realisation 0 (default: the request's noise.seed, else 7)." },
      noise: { type: "string", enum: ["one-photon", "half-photon"], description: "Default: the request's noise.model, else one-photon." },
      power_rms_percent: { type: "number", minimum: 0, maximum: MAX_POWER_RMS_PERCENT, description: "Pump power from shot to shot, rms in %: each shot's power is drawn from a normal distribution about the request's, repeatable with the seed; the pulse's length and shape stay the same (SPEC \xA71.7). Default: the request's noise.power_rms_percent, else 0 (off). Use the laser's own figure; do not make one up." },
      points: { type: "integer", minimum: 16, maximum: LIMITS.spectrumPoints }
    },
    required: ["request"]
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  requestOf,
  call: guarded((args) => {
    const { noise: requestNoise, ...base } = readRequest(args.request);
    const m = num(args, "realisations", { min: 2, integer: true, default: 20 });
    const seed = num(args, "seed", { min: 0, max: MAX_SEED, integer: true, default: requestNoise?.seed ?? 7 });
    if (seed + m - 1 > MAX_SEED) throw new InputError(`seed: the last realisation's, seed + realisations \u2212 1, must be at most ${MAX_SEED.toExponential()}.`);
    const model = choice(args, "noise", ["one-photon", "half-photon"], requestNoise?.model ?? "one-photon");
    const powerRms = num(args, "power_rms_percent", { min: 0, max: MAX_POWER_RMS_PERCENT, default: requestNoise?.power_rms_percent ?? 0 });
    const points = num(args, "points", { min: 16, max: LIMITS.spectrumPoints, integer: true, default: LIMITS.spectrumPoints });
    const link = permalink(normalizeRequest({ ...base, noise: { model, seed, power_rms_percent: powerRms } }), "ensemble");
    if (m > LIMITS.maxRealisations) throw new Refusal(`${m} realisations asked; the limit is ${LIMITS.maxRealisations}.`, link);
    const deadline = deadlineFromNow();
    const t0 = Date.now();
    let acc = null, grid = null, range = [0, 0];
    let shots = [];
    const flags = [], steps = [];
    let axis = null, setup = null;
    for (let i = 0; i < m; i++) {
      const r = normalizeRequest({ ...base, noise: { model, seed: seed + i, power_rms_percent: powerRms } });
      setup = setupFor(r, setup);
      if (i === 0) {
        checkGrid(setup, "ensemble");
        grid = setup.grid;
        acc = new CoherenceAccumulator(grid.n);
        range = displayOf(setup);
        axis = spectrumAxis(grid, range[0], range[1], points);
      }
      const run = runSetup(setup, { deadline, view: "ensemble", nsave: 1 });
      if (i === 0) {
        const projected = (Date.now() - t0) / 1e3 + run.seconds * (m - 1);
        if (projected > LIMITS.timeoutSeconds) {
          throw new Refusal(`${m} realisations would take about ${Math.round(projected)} s here (one took ${run.seconds.toFixed(1)} s); the limit is ${LIMITS.timeoutSeconds} s per call. Ask for fewer realisations, or run them in the app's Ensemble screen.`, link);
        }
      }
      acc.add(run.result.output.re, run.result.output.im);
      const sp = new Float32Array(points);
      resampleSpectrum(axis, run.result.output.re, run.result.output.im, sp);
      shots.push(sp);
      flags.push(run.trust.worst);
      steps.push(run.result.steps);
    }
    const { g12, meanPower } = acc.result();
    const s = summariseCoherence(grid, g12, meanPower, m);
    const g = new Float32Array(points);
    resampleWeighted(axis, g12, meanPower, g);
    let peak = 0;
    const mean = new Float64Array(points);
    for (const sp of shots) for (let c2 = 0; c2 < points; c2++) mean[c2] += sp[c2] / m;
    for (const v of mean) peak = Math.max(peak, v);
    const lowest = Array.from({ length: points }, (_, c2) => db(Math.min(...shots.map((sp) => sp[c2])), peak));
    const highest = Array.from({ length: points }, (_, c2) => db(Math.max(...shots.map((sp) => sp[c2])), peak));
    let sq = 0, cnt = 0;
    for (let c2 = 0; c2 < points; c2++) {
      if (!(mean[c2] > peak * 1e-4)) continue;
      for (const sp of shots) {
        const d = 10 * Math.log10(Math.max(sp[c2], 1e-300) / mean[c2]);
        sq += d * d;
        cnt++;
      }
    }
    shots = [];
    const worst = flags.includes("red") ? "red" : flags.includes("amber") ? "amber" : "green";
    return {
      request: base,
      realisations: m,
      seed,
      noise: model,
      power_rms_percent: powerRms,
      kernel: getKernel().name,
      seconds: sig((Date.now() - t0) / 1e3, 3),
      steps: { min: Math.min(...steps), max: Math.max(...steps) },
      coherence: {
        weighted_mean: sig(s.weightedMean, 5),
        median_above_minus40dB: sig(s.median, 5),
        span_minus40dB_nm: s.spanNm.map((x) => sig(x, 6)),
        floor_for_M: { mean: sig(coherenceFloor(m).mean, 4), rms: sig(coherenceFloor(m).rms, 4), note: "what fully incoherent light reads with this M (SPEC \xA71.8)" },
        wavelength_nm: Array.from(axis.lambdaNm, (x) => sig(x, 6)),
        g12: Array.from(g, (v) => sig(v, 4))
      },
      shot_spread: { unit: "dB of the mean spectrum's peak, per unit wavelength", mean_db: Array.from(mean, (v) => db(v, peak)), lowest_db: lowest, highest_db: highest, rms_about_mean_db: cnt ? sig(Math.sqrt(sq / cnt), 4) : null },
      trust: { worst, per_realisation: flags },
      model_limit: "One polarisation is modelled. In fibre that does not hold the polarisation, the real light can be less coherent than this.",
      ...inputPhase(base),
      ...highPower(setup.slab ?? setup.fibre, setup.scales, base),
      ensemble_hash: sha256Float64(acc.sumRe, acc.sumIm),
      permalink: link,
      ...m === APP_REALISATIONS ? {} : { permalink_note: `The app opens with ${APP_REALISATIONS} realisations: set ${m} realisations there for this ensemble.` }
    };
  })
};
var PARAMS = [
  "pulse.peak_power_W",
  "pulse.energy_J",
  "pulse.fwhm_s",
  "pulse.wavelength_m",
  "pulse.chirp",
  "pulse.modulation.offset_Hz",
  "pulse.modulation.amplitude",
  "fibre.length_m",
  "fibre.params.pitch_um",
  "fibre.params.d_over_pitch",
  "fibre.params.core_radius_um",
  "fibre.params.na",
  "fibre.slab.spot_radius_m",
  "fibre.slab.qpm_period_m",
  "fibre.slab.duty"
];
var METRICS = [
  "blue_edge_-20dB_nm",
  "red_edge_-20dB_nm",
  "bandwidth_-20dB_nm",
  "blue_edge_-40dB_nm",
  "red_edge_-40dB_nm",
  "bandwidth_-40dB_nm",
  "soliton_centre_nm",
  "soliton_peak_W",
  "highest_peak_power_W",
  "energy_out_over_in",
  "conservation_drift",
  "steps"
];
function withParam(r, path, v) {
  if (r.pulse.shape === "measured" && (path === "pulse.fwhm_s" || path === "pulse.chirp")) throw new InputError(`${path} cannot be swept with a measured pulse: its points set it.`);
  const wave = r.pulse.shape === "modulated-cw";
  if (wave && (path === "pulse.fwhm_s" || path === "pulse.chirp" || path === "pulse.energy_J")) throw new InputError(`${path} cannot be swept with a modulated wave: it has none.`);
  if (!wave && path.startsWith("pulse.modulation.")) throw new InputError(`${path}: needs pulse.shape "modulated-cw".`);
  const x = JSON.parse(JSON.stringify(r));
  const [a, b, c2] = path.split(".");
  if (c2) x[a][b] = { ...x[a][b], [c2]: v };
  else x[a][b] = v;
  if (path === "pulse.peak_power_W") delete x.pulse.energy_J;
  if (path === "pulse.energy_J") delete x.pulse.peak_power_W;
  return readRequest(x);
}
var sweepTool = {
  name: "sweep",
  title: "Sweep one parameter",
  description: `A table of one metric against one parameter, at most ${LIMITS.sweepValues} values, each run as run_simulation would (its own grid from the chooser unless the request fixes one), with its trust flag and permalink (soliton_centre_nm also with soliton_red_share, as run_simulation's red_share; the soliton metrics are null where run_simulation lists no solitons). The time is estimated from the first value and refused over ${LIMITS.timeoutSeconds} s.`,
  inputSchema: {
    type: "object",
    properties: {
      request: REQUEST_SCHEMA,
      parameter: { type: "string", enum: PARAMS },
      values: { type: "array", items: { type: "number" }, minItems: 1, description: `In the parameter's SI unit; at most ${LIMITS.sweepValues}.` },
      metric: { type: "string", enum: METRICS }
    },
    required: ["request", "parameter", "values", "metric"]
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  requestOf,
  call: guarded((args) => {
    const base = readRequest(args.request);
    const parameter = choice(args, "parameter", PARAMS);
    const metric = choice(args, "metric", METRICS);
    const values = args.values;
    if (!Array.isArray(values) || values.length < 1 || !values.every((v) => typeof v === "number" && Number.isFinite(v))) {
      throw new InputError("values must be a non-empty array of finite numbers.");
    }
    if (values.length > LIMITS.sweepValues) throw new Refusal(`${values.length} values asked; the limit is ${LIMITS.sweepValues}.`, permalink(base, "bench"));
    const reqs = values.map((v) => withParam(base, parameter, v));
    const deadline = deadlineFromNow(), t0 = Date.now();
    const rows = reqs.map((r, i) => {
      const { run, peaks } = runWithPeaks(setupFor(r), deadline);
      if (i === 0 && (Date.now() - t0) / 1e3 * reqs.length > LIMITS.timeoutSeconds) {
        throw new Refusal(`${reqs.length} runs would take about ${Math.round((Date.now() - t0) / 1e3 * reqs.length)} s here (the first took ${run.seconds.toFixed(1)} s). Ask for fewer values.`, permalink(r, "bench"));
      }
      const m = metricsOf(run, peaks);
      const e20 = m.edges_nm["-20dB"], e40 = m.edges_nm["-40dB"];
      const value = {
        "blue_edge_-20dB_nm": e20[0],
        "red_edge_-20dB_nm": e20[1],
        "bandwidth_-20dB_nm": sig(e20[1] - e20[0], 6),
        "blue_edge_-40dB_nm": e40[0],
        "red_edge_-40dB_nm": e40[1],
        "bandwidth_-40dB_nm": sig(e40[1] - e40[0], 6),
        soliton_centre_nm: m.solitons[0]?.centre_nm ?? null,
        soliton_peak_W: m.solitons[0]?.peak_W ?? null,
        highest_peak_power_W: m.highest_peak_power_W,
        energy_out_over_in: m.energy_out_over_in,
        conservation_drift: m.conservation_drift,
        steps: m.steps
      };
      const share = metric === "soliton_centre_nm" ? { soliton_red_share: m.solitons[0]?.red_share ?? null } : {};
      return { [parameter]: values[i], [metric]: value[metric], ...share, trust: run.trust.worst, ...highPower(run.setup.slab ?? run.setup.fibre, run.setup.scales, run.request), grid_n: run.setup.grid.n, permalink: permalink(r) };
    });
    return { request: base, ...inputPhase(base), parameter, metric, kernel: getKernel().name, seconds: sig((Date.now() - t0) / 1e3, 3), table: rows };
  })
};
var validationTool = {
  name: "get_validation_report",
  title: "The validation report",
  description: `Runs the validation cases of SPEC \xA73 on this server's build (the code the app runs) and reports each row: the measured value, the SPEC's expectation, pass or fail. \xA73.6 (coherence, 40 realisations) does not fit a call; its entry says so and the app's report runs it. Pass \`cases\` to run some (ids "3.1" \u2026 "3.7").`,
  inputSchema: { type: "object", properties: { cases: { type: "array", items: { type: "string" }, description: "Case ids; default all." } } },
  annotations: { readOnlyHint: true, openWorldHint: false },
  call: guarded((args) => {
    const ids = args.cases === void 0 || args.cases === null ? null : args.cases;
    if (ids !== null && (!Array.isArray(ids) || !ids.length || !ids.every((x) => typeof x === "string"))) throw new InputError("cases must be a non-empty array of case ids (leave it out for all).");
    const known = [...VALIDATION_CASES.map((c2) => c2.id), "3.6"];
    for (const id of ids ?? []) if (!known.includes(id)) throw new InputError(`unknown case "${id}"; the cases are ${known.join(", ")}.`);
    const pick = VALIDATION_CASES.filter((c2) => !ids || ids.includes(c2.id));
    const budget = pick.reduce((a, c2) => a + c2.estimateSeconds, 0);
    if (budget > LIMITS.validationSeconds) throw new Refusal(`these cases are estimated at ${budget} s (the limit for one call is ${LIMITS.validationSeconds} s); ask for fewer.`, `${APP_URL}/?report=validation`);
    const k = getKernel(), t0 = Date.now();
    const results = pick.map((c2) => {
      const r = c2.run(k);
      return { id: r.id, section: r.section, title: r.title, pass: r.pass, seconds: sig(r.seconds, 3), rows: r.rows.map((x) => ({ ...x, value: sig(x.value, 7) })) };
    });
    const coherence = !ids || ids.includes("3.6") ? [{ id: "3.6", section: "\xA73.6", title: "Coherence (50 fs against 150 fs, 20 realisations each)", pass: null, skipped: `40 realisations do not fit the ${LIMITS.timeoutSeconds} s of a call; the app's validation report runs them in the browser: ${APP_URL}/?report=validation` }] : [];
    return {
      kernel: k.name,
      seconds: sig((Date.now() - t0) / 1e3, 3),
      // null when no case was run (3.6 alone): nothing has passed
      all_pass: results.length ? results.every((r) => r.pass) : null,
      cases: [...results, ...coherence]
    };
  })
};
var EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
var ReportLimiter = class {
  hits = /* @__PURE__ */ new Map();
  allow(key, now = Date.now()) {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < 3600 * 1e3);
    const ok = recent.length < 5;
    if (ok) recent.push(now);
    this.hits.set(key, recent);
    return ok;
  }
};
var reportLimiter = new ReportLimiter();
var reportTool = {
  name: "report_problem",
  title: "Report a problem",
  description: "Sends the maintainer a report about a result that looks wrong: one that disagrees with a published value, an independent calculation or another tool, a unit, a limit, or a missing caveat. Say what you expected, why (a source or your calculation) and what the tool gave; include the arguments or the permalink. Don't include personal data; contact is optional and only used to reply.",
  inputSchema: {
    type: "object",
    properties: {
      tool: { type: "string", description: 'The tool whose result is in question, or "general".' },
      message: { type: "string", minLength: 10, maxLength: 4e3, description: "What is wrong and why you think so." },
      arguments: { type: "object", description: "The arguments of the call that shows the problem." },
      permalink: { type: "string", description: `A permalink from a result (${APP_URL}/?view=\u2026&r=\u2026).` },
      contact: { type: "string", maxLength: 200, description: "Optional e-mail address for a reply." }
    },
    required: ["tool", "message"]
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inline: true,
  async call(args, ctx) {
    const names = ["general", ...tools.map((t) => t.name)];
    if (typeof args.tool !== "string" || !names.includes(args.tool)) return fail(`tool must be one of ${names.join(", ")}.`);
    const message = typeof args.message === "string" ? args.message.trim() : "";
    if (message.length < 10 || message.length > 4e3) return fail("message must be 10 to 4000 characters.");
    const argText = args.arguments === void 0 ? "" : JSON.stringify(args.arguments);
    if (argText.length > 4e3) return fail("arguments are too long (4000 characters of JSON at most).");
    const link = typeof args.permalink === "string" ? args.permalink.trim() : "";
    if (link && !link.startsWith(`${APP_URL}/`)) return fail(`permalink must be a link to ${APP_URL}.`);
    if (link.length > 4e3) return fail("permalink is too long.");
    const contact = typeof args.contact === "string" ? args.contact.trim() : "";
    if (contact && (contact.length > 200 || !EMAIL.test(contact))) return fail("contact must be an e-mail address (or left out).");
    if (!ctx.sendReport) {
      return fail(`Reports can't be sent from this deployment. Please open an issue at ${REPO_URL}/issues with the message, the arguments and the permalink.`);
    }
    if (!reportLimiter.allow(ctx.ip)) return fail("Too many reports from this address; please try again in an hour.");
    const sent = await ctx.sendReport({ tool: args.tool, message, arguments: argText, permalink: link, contact });
    if (!sent.ok) return fail(`The report couldn't be sent just now. Please try again later or open an issue at ${REPO_URL}/issues.`);
    return { ok: true, data: { sent: true, note: "Thank you; the report was sent to the maintainer." } };
  }
};
var tools = [
  listFibres,
  getFibre,
  listPresets,
  getPreset,
  analyseScalesTool,
  runSimulation,
  getRunData,
  runEnsemble,
  sweepTool,
  validationTool,
  reportTool
];
var DUDLEY = normalizeRequest(DUDLEY_REQUEST);

// src/server.ts
var PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var SERVER_INFO = {
  name: "continuum",
  title: "Continuum supercontinuum simulator",
  version: "1.0.0",
  websiteUrl: APP_URL
};
var INSTRUCTIONS = `Pulse propagation in optical fibre (the generalised nonlinear Schr\xF6dinger equation with Raman and self-steepening), computed by the Continuum engine, the same code and WASM kernel as the browser app. Requests are in SI units (SPEC \xA71.1): fibre {id, length_m}, pulse {shape, wavelength_m, fwhm_s, peak_power_W or energy_J} (or a continuous wave with one sideband: shape modulated-cw, modulation), numerics, noise. list_fibres and get_fibre give the fibre database; list_presets and get_preset give the classic experiments with their sources and a complete request. analyse_scales is instant; run_simulation propagates and returns the metrics and a run_id for get_run_data; run_ensemble gives the coherence |g12|; sweep tabulates one metric. Every result carries trust flags (SPEC \xA72.6): read them before you rely on a number, and treat amber or red as a reason to refine the grid or doubt the model. A permalink opens each run in the app. Limits: N \u2264 ${LIMITS.maxPoints} points, ${LIMITS.maxSteps.toExponential(0)} steps, ${LIMITS.maxRealisations} realisations, ${LIMITS.sweepValues} sweep values and ${LIMITS.timeoutSeconds} s per call; over them a request is refused with the permalink, so the run can be handed to the browser. get_validation_report runs the validation cases; report_problem tells the maintainer about a result that looks wrong.`;
var ERROR = {
  parse: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602
};
var rpcError = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var inlineExecutor = async (tool, args, ctx) => tool.call(args, ctx);
async function callTool(params, ctx, execute) {
  const tool = tools.find((t) => t.name === params.name);
  if (!tool) return void 0;
  const args = params.arguments ?? {};
  if (!isObject(args)) return { content: [{ type: "text", text: "arguments must be an object." }], isError: true };
  try {
    const result = await execute(tool, args, ctx);
    if (!result.ok) return { content: [{ type: "text", text: result.error }], isError: true };
    return { content: [{ type: "text", text: JSON.stringify(result.data) }], structuredContent: result.data };
  } catch (err) {
    console.error(`mcp: ${tool.name} failed`, err);
    return { content: [{ type: "text", text: `${tool.name} failed on the server; please report it with report_problem.` }], isError: true };
  }
}
async function handleMessage(message, ctx, execute = inlineExecutor) {
  if (!isObject(message) || message.jsonrpc !== "2.0") return rpcError(null, ERROR.invalidRequest, "Not a JSON-RPC 2.0 message.");
  if (typeof message.method !== "string") return null;
  if (!("id" in message)) return null;
  const id = message.id;
  if (typeof id !== "string" && typeof id !== "number") return rpcError(null, ERROR.invalidRequest, "A request id must be a string or a number.");
  const params = message.params ?? {};
  if (!isObject(params)) return rpcError(id, ERROR.invalidParams, "params must be an object.");
  switch (message.method) {
    case "initialize": {
      const asked = params.protocolVersion;
      const protocolVersion = PROTOCOL_VERSIONS.find((v) => v === asked) ?? PROTOCOL_VERSIONS[0];
      return {
        jsonrpc: "2.0",
        id,
        result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: SERVER_INFO, instructions: INSTRUCTIONS }
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return {
        jsonrpc: "2.0",
        id,
        result: { tools: tools.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })) }
      };
    case "tools/call": {
      const result = await callTool(params, ctx, execute);
      return result ? { jsonrpc: "2.0", id, result } : rpcError(id, ERROR.invalidParams, `Unknown tool "${String(params.name)}". Tools: ${tools.map((t) => t.name).join(", ")}.`);
    }
    default:
      return rpcError(id, ERROR.methodNotFound, `Method "${message.method}" is not supported; this server offers tools only.`);
  }
}

// src/http.ts
var MESSAGES_PER_MINUTE = 120;
var MAX_BODY = 64 * 1024;
var HEADERS = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };
var TOO_MANY = "Too many requests from this address; please try again in a minute.";
var MessageLimiter = class {
  constructor(max2, windowMs) {
    this.max = max2;
    this.windowMs = windowMs;
  }
  max;
  windowMs;
  hits = /* @__PURE__ */ new Map();
  allow(key, now = Date.now()) {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    const ok = recent.length < this.max;
    if (ok) recent.push(now);
    this.hits.set(key, recent);
    return ok;
  }
};
var json = (body, status = 200) => Response.json(body, { status, headers: HEADERS });
function overLimit(message) {
  if (typeof message !== "object" || message === null || !("id" in message)) return null;
  const id = message.id;
  if (typeof id !== "string" && typeof id !== "number") return null;
  return rpcError(id, ERROR.invalidRequest, `${TOO_MANY} The earlier messages of the batch were answered.`);
}
function createHandler(opts = {}) {
  const execute = opts.execute ?? inlineExecutor;
  const limiter = new MessageLimiter(opts.messagesPerMinute ?? MESSAGES_PER_MINUTE, 60 * 1e3);
  const clientIp = opts.clientIp ?? ((r) => r.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown");
  return async (request) => {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { ...HEADERS, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, MCP-Protocol-Version" }
      });
    }
    if (request.method !== "POST") {
      return new Response("This MCP endpoint takes POST (JSON-RPC); it has no SSE stream.", { status: 405, headers: { ...HEADERS, Allow: "POST, OPTIONS" } });
    }
    const version = request.headers.get("mcp-protocol-version");
    if (version && !PROTOCOL_VERSIONS.includes(version)) {
      return json(rpcError(null, ERROR.invalidRequest, `Unsupported MCP-Protocol-Version ${version}; supported: ${PROTOCOL_VERSIONS.join(", ")}.`), 400);
    }
    const ip = clientIp(request);
    if (!limiter.allow(ip)) return json(rpcError(null, ERROR.invalidRequest, TOO_MANY), 429);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return json(rpcError(null, ERROR.invalidRequest, "The request is too large."), 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return json(rpcError(null, ERROR.parse, "The body isn't valid JSON."), 400);
    }
    const send = opts.sendReport, origin = new URL(request.url).origin;
    const ctx = { ip, sendReport: send ? (r) => send(r, { origin }) : void 0 };
    if (Array.isArray(body)) {
      if (body.length === 0) return json(rpcError(null, ERROR.invalidRequest, "An empty batch."), 400);
      const allowed = body.map((_, i) => i === 0 || limiter.allow(ip));
      const answers = (await Promise.all(body.map((m, i) => allowed[i] ? handleMessage(m, ctx, execute) : overLimit(m)))).filter((a) => a !== null);
      return answers.length > 0 ? json(answers) : new Response(null, { status: 202, headers: HEADERS });
    }
    const answer = await handleMessage(body, ctx, execute);
    return answer ? json(answer) : new Response(null, { status: 202, headers: HEADERS });
  };
}

// src/bundle.ts
function createContinuumHandler(o) {
  const wasmFile2 = join(o.dir, "continuum_kernel_bg.wasm");
  useWasmFile(wasmFile2);
  const execute = workerExecutor({ timeoutMs: o.timeoutMs ?? 55e3, maxWorkers: o.maxWorkers, workerUrl: pathToFileURL(join(o.dir, "worker.mjs")), wasmFile: wasmFile2 });
  return createHandler({ execute, sendReport: o.sendReport, clientIp: o.clientIp });
}
export {
  APP_URL,
  LIMITS,
  PROTOCOL_VERSIONS,
  SERVER_INFO,
  createContinuumHandler,
  createHandler,
  tools
};
