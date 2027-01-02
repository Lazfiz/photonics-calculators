import { createRequire as __latticeRequire } from 'node:module'; const require = __latticeRequire(import.meta.url);

// src/worker.ts
import { existsSync, readFileSync } from "node:fs";
import { parentPort, workerData } from "node:worker_threads";

// ../../packages/engine/src/version.ts
var ENGINE_VERSION = "0.1.0";

// ../../packages/engine/src/kernel/tridiagonal.ts
function pythag(a, b) {
  const absa = Math.abs(a);
  const absb = Math.abs(b);
  if (absa > absb) {
    const r2 = absb / absa;
    return absa * Math.sqrt(1 + r2 * r2);
  }
  if (absb === 0) return 0;
  const r = absa / absb;
  return absb * Math.sqrt(1 + r * r);
}
function tql(d, e, n, zt) {
  for (let i = 1; i < n; i++) e[i - 1] = e[i];
  if (n > 0) e[n - 1] = 0;
  for (let l = 0; l < n; l++) {
    let iter = 0;
    let m;
    do {
      for (m = l; m < n - 1; m++) {
        const dd = Math.abs(d[m]) + Math.abs(d[m + 1]);
        if (Math.abs(e[m]) + dd === dd) break;
      }
      if (m !== l) {
        if (iter++ === 60) throw new Error("tql: no convergence after 60 iterations");
        let g = (d[l + 1] - d[l]) / (2 * e[l]);
        let r = pythag(g, 1);
        g = d[m] - d[l] + e[l] / (g + (g >= 0 ? r : -r));
        let s = 1;
        let c2 = 1;
        let p = 0;
        let i;
        for (i = m - 1; i >= l; i--) {
          const f = s * e[i];
          const b = c2 * e[i];
          e[i + 1] = r = pythag(f, g);
          if (r === 0) {
            d[i + 1] -= p;
            e[m] = 0;
            break;
          }
          s = f / r;
          c2 = g / r;
          g = d[i + 1] - p;
          r = (d[i] - g) * s + 2 * c2 * b;
          p = s * r;
          d[i + 1] = g + p;
          g = c2 * r - b;
          if (zt) {
            const ri = i * n;
            const ri1 = ri + n;
            for (let k = 0; k < n; k++) {
              const zk1 = zt[ri1 + k];
              const zk = zt[ri + k];
              zt[ri1 + k] = s * zk + c2 * zk1;
              zt[ri + k] = c2 * zk - s * zk1;
            }
          }
        }
        if (r === 0 && i >= l) continue;
        d[l] -= p;
        e[l] = g;
        e[m] = 0;
      }
    } while (m !== l);
  }
}
function bisectLowest(d, e, n, count) {
  const k = Math.min(count, n);
  const out = new Float64Array(k);
  if (k === 0) return out;
  const e2 = new Float64Array(n);
  let lo = Infinity;
  let hi = -Infinity;
  let maxE2 = 0;
  for (let i = 0; i < n; i++) {
    const left = i > 0 ? Math.abs(e[i]) : 0;
    const right = i < n - 1 ? Math.abs(e[i + 1]) : 0;
    lo = Math.min(lo, d[i] - left - right);
    hi = Math.max(hi, d[i] + left + right);
    if (i > 0) {
      e2[i] = e[i] * e[i];
      maxE2 = Math.max(maxE2, e2[i]);
    }
  }
  const norm = Math.max(Math.abs(lo), Math.abs(hi));
  const pivmin = Number.MIN_VALUE * 1e10 * Math.max(1, maxE2);
  const pad = 2 * Number.EPSILON * norm + 2 * pivmin;
  lo -= pad;
  hi += pad;
  const below = (x) => {
    let c2 = 0;
    let q2 = d[0] - x;
    if (Math.abs(q2) < pivmin) q2 = -pivmin;
    if (q2 < 0) c2++;
    for (let i = 1; i < n; i++) {
      q2 = d[i] - x - e2[i] / q2;
      if (Math.abs(q2) < pivmin) q2 = -pivmin;
      if (q2 < 0) c2++;
    }
    return c2;
  };
  let floor = lo;
  for (let j = 0; j < k; j++) {
    let a = floor;
    let b = hi;
    for (let it = 0; it < 200; it++) {
      const mid = 0.5 * (a + b);
      if (b - a <= 2 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b)) + pivmin || mid === a || mid === b) break;
      if (below(mid) > j) b = mid;
      else a = mid;
    }
    out[j] = 0.5 * (a + b);
    floor = a;
  }
  return out;
}

// ../../packages/engine/src/kernel/eig-herm.ts
function reduce(re, im, n) {
  if (re.length < n * n || im.length < n * n) throw new RangeError(`matrix smaller than ${n} \xD7 ${n}`);
  const ar = new Float64Array(n * n);
  const ai = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      const xr = re[i * n + j];
      const xi = im[i * n + j];
      ar[i * n + j] = xr;
      ai[i * n + j] = xi;
      ar[j * n + i] = xr;
      ai[j * n + i] = -xi;
    }
    ar[i * n + i] = re[i * n + i];
  }
  const d = new Float64Array(n);
  const e = new Float64Array(n);
  const vr = new Float64Array(n * n);
  const vi = new Float64Array(n * n);
  const taur = new Float64Array(n);
  const taui = new Float64Array(n);
  const wr = new Float64Array(n);
  const wi = new Float64Array(n);
  for (let k = 0; k < n - 1; k++) {
    const r0 = k + 1;
    const alr = ar[r0 * n + k];
    const ali = ai[r0 * n + k];
    let xnorm = 0;
    for (let i = r0 + 1; i < n; i++) xnorm = pythag(xnorm, pythag(ar[i * n + k], ai[i * n + k]));
    const vk = k * n;
    if (xnorm === 0 && ali === 0) {
      e[k + 1] = alr;
      d[k] = ar[k * n + k];
      continue;
    }
    const beta = -(alr >= 0 ? 1 : -1) * pythag(pythag(alr, ali), xnorm);
    const tr = (beta - alr) / beta;
    const ti = -ali / beta;
    taur[k] = tr;
    taui[k] = ti;
    const dr = alr - beta;
    const di = ali;
    const den = dr * dr + di * di;
    const sr = dr / den;
    const si = -di / den;
    vr[vk + r0] = 1;
    vi[vk + r0] = 0;
    for (let i = r0 + 1; i < n; i++) {
      const xr = ar[i * n + k];
      const xi = ai[i * n + k];
      vr[vk + i] = xr * sr - xi * si;
      vi[vk + i] = xr * si + xi * sr;
    }
    e[k + 1] = beta;
    for (let i = r0; i < n; i++) {
      let sr2 = 0;
      let si2 = 0;
      const ri = i * n;
      for (let j = r0; j < n; j++) {
        const a_r = ar[ri + j];
        const a_i = ai[ri + j];
        const v_r = vr[vk + j];
        const v_i = vi[vk + j];
        sr2 += a_r * v_r - a_i * v_i;
        si2 += a_r * v_i + a_i * v_r;
      }
      wr[i] = tr * sr2 - ti * si2;
      wi[i] = tr * si2 + ti * sr2;
    }
    let pr = 0;
    let pi = 0;
    for (let i = r0; i < n; i++) {
      pr += wr[i] * vr[vk + i] + wi[i] * vi[vk + i];
      pi += wr[i] * vi[vk + i] - wi[i] * vr[vk + i];
    }
    const a2r = -0.5 * (tr * pr - ti * pi);
    const a2i = -0.5 * (tr * pi + ti * pr);
    for (let i = r0; i < n; i++) {
      const v_r = vr[vk + i];
      const v_i = vi[vk + i];
      wr[i] += a2r * v_r - a2i * v_i;
      wi[i] += a2r * v_i + a2i * v_r;
    }
    for (let i = r0; i < n; i++) {
      const ri = i * n;
      const v_r = vr[vk + i];
      const v_i = vi[vk + i];
      const w_r = wr[i];
      const w_i = wi[i];
      for (let j = r0; j < n; j++) {
        const cr = v_r * wr[j] + v_i * wi[j] + w_r * vr[vk + j] + w_i * vi[vk + j];
        const ci = v_i * wr[j] - v_r * wi[j] + w_i * vr[vk + j] - w_r * vi[vk + j];
        ar[ri + j] -= cr;
        ai[ri + j] -= ci;
      }
    }
    d[k] = ar[k * n + k];
  }
  if (n > 0) d[n - 1] = ar[(n - 1) * n + (n - 1)];
  return { d, e, vr, vi, taur, taui };
}
function eigvalsHerm(re, im, n, count) {
  if (n === 0) return new Float64Array(0);
  const { d, e } = reduce(re, im, n);
  if (count !== void 0 && count < n / 4) return bisectLowest(d, e, n, count);
  tql(d, e, n, null);
  const sorted = d.slice().sort();
  return count === void 0 ? sorted : sorted.slice(0, count);
}
function eigHerm(re, im, n) {
  const { d, e, vr, vi, taur, taui } = reduce(re, im, n);
  const zt = new Float64Array(n * n);
  for (let i = 0; i < n; i++) zt[i * n + i] = 1;
  tql(d, e, n, zt);
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y]);
  const values = Float64Array.from(order, (i) => d[i]);
  const vectorsRe = new Float64Array(n * n);
  const vectorsIm = new Float64Array(n * n);
  const yr = new Float64Array(n);
  const yi = new Float64Array(n);
  order.forEach((src, col) => {
    for (let i = 0; i < n; i++) {
      yr[i] = zt[src * n + i];
      yi[i] = 0;
    }
    for (let k = n - 2; k >= 0; k--) {
      const tr = taur[k];
      const ti = taui[k];
      if (tr === 0 && ti === 0) continue;
      const vk = k * n;
      let sr = 0;
      let si = 0;
      for (let i = k + 1; i < n; i++) {
        sr += vr[vk + i] * yr[i] + vi[vk + i] * yi[i];
        si += vr[vk + i] * yi[i] - vi[vk + i] * yr[i];
      }
      const cr = tr * sr - ti * si;
      const ci = tr * si + ti * sr;
      for (let i = k + 1; i < n; i++) {
        yr[i] -= vr[vk + i] * cr - vi[vk + i] * ci;
        yi[i] -= vr[vk + i] * ci + vi[vk + i] * cr;
      }
    }
    for (let i = 0; i < n; i++) {
      vectorsRe[i * n + col] = yr[i];
      vectorsIm[i * n + col] = yi[i];
    }
  });
  return { values, vectorsRe, vectorsIm };
}

// ../../packages/engine/src/kernel/eig-sym.ts
function lowerCopy(a, n) {
  if (a.length < n * n) throw new RangeError(`matrix of length ${a.length} is smaller than ${n} \xD7 ${n}`);
  const w = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const r = i * n;
    for (let k = 0; k <= i; k++) w[r + k] = a[r + k];
  }
  return w;
}
function tridiagonalize(w, n) {
  const d = new Float64Array(n);
  const e = new Float64Array(n);
  const hs = new Float64Array(n);
  const p = new Float64Array(n);
  const u = new Float64Array(n);
  for (let i = n - 1; i > 0; i--) {
    const l = i - 1;
    const ri = i * n;
    let h2 = 0;
    if (l > 0) {
      let scale = 0;
      for (let k = 0; k <= l; k++) scale += Math.abs(w[ri + k]);
      if (scale === 0) {
        e[i] = w[ri + l];
      } else {
        const inv = 1 / scale;
        for (let k = 0; k <= l; k++) {
          const v = w[ri + k] * inv;
          w[ri + k] = v;
          h2 += v * v;
        }
        const f = w[ri + l];
        const g = f >= 0 ? -Math.sqrt(h2) : Math.sqrt(h2);
        e[i] = scale * g;
        h2 -= f * g;
        w[ri + l] = f - g;
        for (let k = 0; k <= l; k++) u[k] = w[ri + k];
        p.fill(0, 0, l + 1);
        let j = 0;
        for (; j + 1 <= l; j += 2) {
          const r0 = j * n;
          const r1 = r0 + n;
          const u0 = u[j];
          const u1 = u[j + 1];
          let s0 = 0;
          let s1 = 0;
          for (let k = 0; k < j; k++) {
            const a0 = w[r0 + k];
            const a1 = w[r1 + k];
            const uk = u[k];
            s0 += a0 * uk;
            s1 += a1 * uk;
            p[k] += a0 * u0 + a1 * u1;
          }
          const a10 = w[r1 + j];
          p[j] += s0 + w[r0 + j] * u0 + a10 * u1;
          p[j + 1] += s1 + a10 * u0 + w[r1 + j + 1] * u1;
        }
        if (j === l) {
          const r0 = j * n;
          const u0 = u[j];
          let s0 = 0;
          for (let k = 0; k < j; k++) {
            const a0 = w[r0 + k];
            s0 += a0 * u[k];
            p[k] += a0 * u0;
          }
          p[j] += s0 + w[r0 + j] * u0;
        }
        const invh = 1 / h2;
        let up = 0;
        for (let j2 = 0; j2 <= l; j2++) {
          p[j2] *= invh;
          up += p[j2] * w[ri + j2];
        }
        const hh = up / (h2 + h2);
        for (let j2 = 0; j2 <= l; j2++) p[j2] -= hh * w[ri + j2];
        j = 0;
        for (; j + 1 <= l; j += 2) {
          const r0 = j * n;
          const r1 = r0 + n;
          const u0 = u[j];
          const u1 = u[j + 1];
          const q0 = p[j];
          const q1 = p[j + 1];
          for (let k = 0; k <= j; k++) {
            const pk = p[k];
            const uk = u[k];
            w[r0 + k] -= u0 * pk + q0 * uk;
            w[r1 + k] -= u1 * pk + q1 * uk;
          }
          w[r1 + j + 1] -= u1 * q1 + q1 * u1;
        }
        if (j === l) {
          const r0 = j * n;
          const u0 = u[j];
          const q0 = p[j];
          for (let k = 0; k <= j; k++) w[r0 + k] -= u0 * p[k] + q0 * u[k];
        }
      }
    } else {
      e[i] = w[ri + l];
    }
    hs[i] = h2;
  }
  for (let i = 0; i < n; i++) d[i] = w[i * n + i];
  return { d, e, hs };
}
function sortRows(d, zt, n) {
  const order = Array.from({ length: n }, (_, i) => i).sort((x, y) => d[x] - d[y]);
  const dv = Float64Array.from(order, (i) => d[i]);
  d.set(dv);
  if (zt) {
    const copy = zt.slice();
    order.forEach((src, dst) => zt.set(copy.subarray(src * n, src * n + n), dst * n));
  }
}
function eigvalsSym(a, n, count) {
  if (n === 0) return new Float64Array(0);
  const w = lowerCopy(a, n);
  const { d, e } = tridiagonalize(w, n);
  if (count !== void 0 && count < n / 4) return bisectLowest(d, e, n, count);
  tql(d, e, n, null);
  sortRows(d, null, n);
  return count === void 0 ? d : d.slice(0, count);
}
function eigSym(a, n) {
  const w = lowerCopy(a, n);
  const { d, e, hs } = tridiagonalize(w, n);
  const zt = new Float64Array(n * n);
  for (let i = 0; i < n; i++) zt[i * n + i] = 1;
  tql(d, e, n, zt);
  for (let i = 1; i < n; i++) {
    const h2 = hs[i];
    if (h2 === 0) continue;
    const ri = i * n;
    for (let r = 0; r < n; r++) {
      const rr = r * n;
      let s = 0;
      for (let k = 0; k < i; k++) s += w[ri + k] * zt[rr + k];
      s /= h2;
      for (let k = 0; k < i; k++) zt[rr + k] -= s * w[ri + k];
    }
  }
  sortRows(d, zt, n);
  const vectors = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) vectors[k * n + i] = zt[i * n + k];
  return { values: d, vectors };
}

// ../../vendor/continuum/packages/engine/src/fft.ts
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
  const radix2First = bits % 2 === 1;
  const groups2 = n < 2 ? 0 : radix2First ? n / 2 : n / 4;
  const base = new Uint32Array(groups2);
  for (let g = 0; g < groups2; g++) base[g] = bitReverse(radix2First ? 2 * g : 4 * g, bits);
  const q1 = n >> 2, q2 = n >> 1, q3 = 3 * (n >> 2);
  const stages = [];
  for (let m = radix2First ? 2 : 4; 4 * m <= n; m *= 4) {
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
    if (radix2First) {
      for (let g = 0, o = d0; g < groups2; g++, o += 2) {
        const a = so + base[g], b = a + q2;
        const ar = sr[a], ai = si[a], br = sr[b], bi = si[b];
        dr[o] = ar + br;
        di[o] = ai + bi;
        dr[o + 1] = ar - br;
        di[o + 1] = ai - bi;
      }
      return;
    }
    for (let g = 0, o = d0; g < groups2; g++, o += 4) {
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
  };
  const laterStages = (re, im, offset) => {
    const end = offset + n;
    for (let s = 0; s < stages.length; s++) {
      const { m, tw } = stages[s];
      const block2 = 4 * m;
      for (let b0 = offset; b0 < end; b0 += block2) {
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
    if (n === 1) {
      dr[d0] = sr[so];
      di[d0] = si[so];
      return;
    }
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

// ../../packages/engine/src/kernel/fft2.ts
function fft2(re, im, rows, cols, inverse2 = false) {
  if (re.length < rows * cols || im.length < rows * cols) throw new RangeError(`fft2: arrays smaller than ${rows} \xD7 ${cols}`);
  const fr = createFft(cols);
  for (let r = 0; r < rows; r++) {
    if (inverse2) fr.inverse(re, im, r * cols);
    else fr.forward(re, im, r * cols);
  }
  if (rows === 1) return;
  const fc = createFft(rows);
  const cr = new Float64Array(rows);
  const ci = new Float64Array(rows);
  for (let c2 = 0; c2 < cols; c2++) {
    for (let r = 0; r < rows; r++) {
      cr[r] = re[r * cols + c2];
      ci[r] = im[r * cols + c2];
    }
    if (inverse2) fc.inverse(cr, ci);
    else fc.forward(cr, ci);
    for (let r = 0; r < rows; r++) {
      re[r * cols + c2] = cr[r];
      im[r * cols + c2] = ci[r];
    }
  }
}

// ../../packages/engine/src/kernel/cmat.ts
function cmul(ar, ai, br, bi, n, m, p) {
  const cr = new Float64Array(n * p);
  const ci = new Float64Array(n * p);
  for (let i = 0; i < n; i++) {
    const ci0 = i * p;
    for (let k = 0; k < m; k++) {
      const xr = ar[i * m + k];
      const xi = ai[i * m + k];
      if (xr === 0 && xi === 0) continue;
      const bk = k * p;
      for (let j = 0; j < p; j++) {
        const yr = br[bk + j];
        const yi = bi[bk + j];
        cr[ci0 + j] += xr * yr - xi * yi;
        ci[ci0 + j] += xr * yi + xi * yr;
      }
    }
  }
  return { re: cr, im: ci };
}
function csolve(aRe, aIm, bRe, bIm, n, p) {
  const lr = aRe.slice(0, n * n);
  const li = aIm.slice(0, n * n);
  const xr = bRe.slice(0, n * p);
  const xi = bIm.slice(0, n * p);
  const swapRows = (r, c2, i, j) => {
    for (let k = 0; k < c2; k++) {
      const t = r[i * c2 + k];
      r[i * c2 + k] = r[j * c2 + k];
      r[j * c2 + k] = t;
    }
  };
  for (let col = 0; col < n; col++) {
    let piv = col;
    let best = -1;
    for (let i = col; i < n; i++) {
      const m = Math.abs(lr[i * n + col]) + Math.abs(li[i * n + col]);
      if (m > best) {
        best = m;
        piv = i;
      }
    }
    if (best === 0) throw new Error("csolve: singular matrix");
    if (piv !== col) {
      swapRows(lr, n, piv, col);
      swapRows(li, n, piv, col);
      swapRows(xr, p, piv, col);
      swapRows(xi, p, piv, col);
    }
    const pr = lr[col * n + col];
    const pi = li[col * n + col];
    const den = pr * pr + pi * pi;
    const ir = pr / den;
    const ii = -pi / den;
    for (let i = col + 1; i < n; i++) {
      const ar = lr[i * n + col];
      const ai = li[i * n + col];
      if (ar === 0 && ai === 0) continue;
      const fr = ar * ir - ai * ii;
      const fi = ar * ii + ai * ir;
      for (let k = col + 1; k < n; k++) {
        const ur = lr[col * n + k];
        const ui = li[col * n + k];
        lr[i * n + k] -= fr * ur - fi * ui;
        li[i * n + k] -= fr * ui + fi * ur;
      }
      for (let k = 0; k < p; k++) {
        const ur = xr[col * p + k];
        const ui = xi[col * p + k];
        xr[i * p + k] -= fr * ur - fi * ui;
        xi[i * p + k] -= fr * ui + fi * ur;
      }
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    const pr = lr[i * n + i];
    const pi = li[i * n + i];
    const den = pr * pr + pi * pi;
    for (let k = 0; k < p; k++) {
      let sr = xr[i * p + k];
      let si = xi[i * p + k];
      for (let j = i + 1; j < n; j++) {
        const ur = lr[i * n + j];
        const ui = li[i * n + j];
        const yr = xr[j * p + k];
        const yi = xi[j * p + k];
        sr -= ur * yr - ui * yi;
        si -= ur * yi + ui * yr;
      }
      xr[i * p + k] = (sr * pr + si * pi) / den;
      xi[i * p + k] = (si * pr - sr * pi) / den;
    }
  }
  return { re: xr, im: xi };
}

// ../../packages/engine/src/kernel/star.ts
function hcat(x, y, n) {
  const re = new Float64Array(2 * n * n);
  const im = new Float64Array(2 * n * n);
  for (let i = 0; i < n; i++) {
    re.set(x.re.subarray(i * n, i * n + n), 2 * n * i);
    im.set(x.im.subarray(i * n, i * n + n), 2 * n * i);
    re.set(y.re.subarray(i * n, i * n + n), 2 * n * i + n);
    im.set(y.im.subarray(i * n, i * n + n), 2 * n * i + n);
  }
  return { re, im };
}
function half(z, n, from) {
  const re = new Float64Array(n * n);
  const im = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    re.set(z.re.subarray(2 * n * i + from, 2 * n * i + from + n), i * n);
    im.set(z.im.subarray(2 * n * i + from, 2 * n * i + from + n), i * n);
  }
  return { re, im };
}
function iMinusProduct(x, y, n) {
  const p = cmul(x.re, x.im, y.re, y.im, n, n, n);
  for (let k = 0; k < n * n; k++) {
    p.re[k] = -p.re[k];
    p.im[k] = -p.im[k];
  }
  for (let i = 0; i < n; i++) p.re[i * n + i] += 1;
  return p;
}
var mul = (x, y, n) => cmul(x.re, x.im, y.re, y.im, n, n, n);
function add(x, y, n) {
  const re = new Float64Array(n * n);
  const im = new Float64Array(n * n);
  for (let k = 0; k < n * n; k++) {
    re[k] = x.re[k] + y.re[k];
    im[k] = x.im[k] + y.im[k];
  }
  return { n, re, im };
}
function starProduct(a, b) {
  const n = a.n;
  if (b.n !== n) throw new RangeError(`starProduct: sizes ${a.n} and ${b.n} differ`);
  const lhsE = iMinusProduct(b.s11, a.s22, n);
  const rhsE = hcat(mul(b.s11, a.s21, n), b.s12, n);
  const xE = csolve(lhsE.re, lhsE.im, rhsE.re, rhsE.im, n, 2 * n);
  const lhsF = iMinusProduct(a.s22, b.s11, n);
  const rhsF = hcat(a.s21, mul(a.s22, b.s12, n), n);
  const xF = csolve(lhsF.re, lhsF.im, rhsF.re, rhsF.im, n, 2 * n);
  const s11 = add(a.s11, mul(a.s12, half(xE, n, 0), n), n);
  const s12p = mul(a.s12, half(xE, n, n), n);
  const s21p = mul(b.s21, half(xF, n, 0), n);
  const s22 = add(b.s22, mul(b.s21, half(xF, n, n), n), n);
  return { n, s11, s12: { n, ...s12p }, s21: { n, ...s21p }, s22 };
}

// ../../packages/engine/src/kernel/ts-kernel.ts
var tsKernel = Object.freeze({
  name: "ts",
  eigvalsSym,
  eigSym,
  eigvalsHerm,
  eigHerm,
  starProduct,
  fft2
});

// ../../packages/engine/src/kernel/select.ts
var current = tsKernel;
function getKernel() {
  return current;
}
function setKernel(kernel) {
  current = kernel;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 2147483648 - 1;
  };
}
function randomSymmetric(n, r) {
  const a = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) a[i * n + j] = a[j * n + i] = r();
  return a;
}
function randomComplex(n, r, scale = 1) {
  return { n, re: Float64Array.from({ length: n * n }, () => scale * r()), im: Float64Array.from({ length: n * n }, () => scale * r()) };
}
function maxRel(a, b) {
  let num2 = 0;
  let den = 0;
  for (let i = 0; i < a.length; i++) {
    num2 = Math.max(num2, Math.abs(a[i] - b[i]));
    den = Math.max(den, Math.abs(b[i]));
  }
  return den === 0 ? num2 : num2 / den;
}
function checkKernel(candidate, reference = tsKernel, tolerance = 1e-10) {
  const r = rng(20261121);
  const failures = [];
  let worst = 0;
  const cmp = (what, got, want) => {
    if (got.length !== want.length) {
      failures.push(`${what}: length ${got.length} vs ${want.length}`);
      return;
    }
    const d = maxRel(got, want);
    worst = Math.max(worst, Number.isNaN(d) ? Infinity : d);
    if (!(d <= tolerance)) failures.push(`${what}: difference ${d}`);
  };
  try {
    const s = randomSymmetric(24, r);
    cmp("eigvalsSym", candidate.eigvalsSym(s, 24), reference.eigvalsSym(s, 24));
    cmp("eigvalsSym(count)", candidate.eigvalsSym(s, 24, 4), reference.eigvalsSym(s, 24, 4));
    cmp("eigSym.values", candidate.eigSym(s, 24).values, reference.eigSym(s, 24).values);
    const h2 = randomComplex(12, r);
    cmp("eigvalsHerm", candidate.eigvalsHerm(h2.re, h2.im, 12), reference.eigvalsHerm(h2.re, h2.im, 12));
    cmp("eigHerm.values", candidate.eigHerm(h2.re, h2.im, 12).values, reference.eigHerm(h2.re, h2.im, 12).values);
    const sm = () => ({
      n: 4,
      s11: randomComplex(4, r, 0.3),
      s12: randomComplex(4, r, 0.3),
      s21: randomComplex(4, r, 0.3),
      s22: randomComplex(4, r, 0.3)
    });
    const a = sm();
    const b = sm();
    const got = candidate.starProduct(a, b);
    const want = reference.starProduct(a, b);
    for (const k of ["s11", "s12", "s21", "s22"]) {
      cmp(`starProduct.${k}.re`, got[k].re, want[k].re);
      cmp(`starProduct.${k}.im`, got[k].im, want[k].im);
    }
    const fre = Float64Array.from({ length: 32 }, r);
    const fim = Float64Array.from({ length: 32 }, r);
    const gre = fre.slice();
    const gim = fim.slice();
    candidate.fft2(fre, fim, 8, 4);
    reference.fft2(gre, gim, 8, 4);
    cmp("fft2.re", fre, gre);
    cmp("fft2.im", fim, gim);
  } catch (err) {
    failures.push(`threw: ${err instanceof Error ? err.message : String(err)}`);
    worst = Infinity;
  }
  return { ok: failures.length === 0, maxDifference: worst, failures };
}
async function selectKernel(loaders) {
  const rejected = [];
  for (const [index, load] of loaders.entries()) {
    let k;
    try {
      k = await load();
    } catch (err) {
      rejected.push({ index, reason: `failed to load: ${err instanceof Error ? err.message : String(err)}` });
      continue;
    }
    const check = checkKernel(k);
    if (check.ok) {
      setKernel(k);
      return { kernel: k, rejected };
    }
    rejected.push({ index, name: k.name, reason: `disagrees with the TypeScript kernel: ${check.failures.join("; ")}` });
  }
  setKernel(tsKernel);
  return { kernel: tsKernel, rejected };
}

// ../../packages/engine/src/lattice.ts
function lattice(kind) {
  let a1;
  let a2;
  if (kind === "square") {
    a1 = [1, 0];
    a2 = [0, 1];
  } else if (kind === "hex") {
    a1 = [1, 0];
    a2 = [0.5, Math.sqrt(3) / 2];
  } else {
    throw new RangeError(`unknown lattice ${String(kind)}`);
  }
  const area = Math.abs(a1[0] * a2[1] - a1[1] * a2[0]);
  const b1 = [2 * Math.PI * a2[1] / area, -2 * Math.PI * a2[0] / area];
  const b2 = [-2 * Math.PI * a1[1] / area, 2 * Math.PI * a1[0] / area];
  return { kind, a1, a2, b1, b2, area };
}
function foldK(lat, k) {
  const [s, t] = [lat.a1, lat.a2].map((a) => Math.round((k[0] * a[0] + k[1] * a[1]) / (2 * Math.PI)));
  let best = k;
  let least = (k[0] * k[0] + k[1] * k[1]) * (1 - 1e-9);
  for (let m = s - 1; m <= s + 1; m++) {
    for (let n = t - 1; n <= t + 1; n++) {
      const at = [k[0] - m * lat.b1[0] - n * lat.b2[0], k[1] - m * lat.b1[1] - n * lat.b2[1]];
      const size2 = at[0] * at[0] + at[1] * at[1];
      if (size2 < least) [best, least] = [at, size2];
    }
  }
  return best;
}
function gVectors(lat, M2) {
  const side = 2 * M2 + 1;
  const gx = new Float64Array(side * side);
  const gy = new Float64Array(side * side);
  for (let m = -M2; m <= M2; m++) {
    for (let n = -M2; n <= M2; n++) {
      const i = (m + M2) * side + (n + M2);
      gx[i] = m * lat.b1[0] + n * lat.b2[0];
      gy[i] = m * lat.b1[1] + n * lat.b2[1];
    }
  }
  return { gx, gy };
}
var SYMMETRY_POINTS = {
  square: { order: ["\u0393", "X", "M", "\u0393"], points: { \u0393: [0, 0], X: [Math.PI, 0], M: [Math.PI, Math.PI] } },
  hex: {
    order: ["\u0393", "M", "K", "\u0393"],
    points: { \u0393: [0, 0], M: [0, 2 * Math.PI / Math.sqrt(3)], K: [2 * Math.PI / 3, 2 * Math.PI / Math.sqrt(3)] }
  }
};
function zonePath(kind, nPerSegment = 20) {
  const { order, points } = SYMMETRY_POINTS[kind];
  const k = [];
  const ticks = [];
  for (let s = 0; s < order.length - 1; s++) {
    const A = points[order[s]];
    const B = points[order[s + 1]];
    ticks.push({ label: order[s], index: k.length, distance: 0 });
    for (let j = 0; j < nPerSegment; j++) {
      const t = j / nPerSegment;
      k.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
    }
  }
  ticks.push({ label: order[order.length - 1], index: k.length, distance: 0 });
  k.push(points[order[order.length - 1]]);
  const distance = [0];
  for (let i = 1; i < k.length; i++) {
    distance.push(distance[i - 1] + Math.hypot(k[i][0] - k[i - 1][0], k[i][1] - k[i - 1][1]));
  }
  for (const t of ticks) t.distance = distance[t.index];
  return { k, distance, ticks };
}
function mirrorOf(s, direction) {
  const { b1, b2 } = lattice(s.lattice);
  const side = 2 * s.M + 1;
  const [d, map] = s.lattice === "square" ? direction === 0 ? [[1, 0], (m, n) => [m, -n]] : [[1, 1], (m, n) => [n, m]] : direction === 0 ? [[b1[0] + b2[0], b1[1] + b2[1]], (m, n) => [n, m]] : [[b1[0] - b2[0], b1[1] - b2[1]], (m, n) => [-n, -m]];
  const size2 = Math.hypot(...d);
  const image = Int32Array.from({ length: s.n }, (_, i) => {
    const [m, n] = map(Math.floor(i / side) - s.M, i % side - s.M);
    return (m + s.M) * side + n + s.M;
  });
  return { u: [d[0] / size2, d[1] / size2], image };
}
var leastGuideWidth = (s) => Math.max(0.5, Math.ceil(100 * ((s.radius + 0.025) / lattice(s.lattice).a2[1])) / 100);

// ../../packages/engine/src/linalg.ts
function subtractRows(out, at, x, first, stride, f, fAt, rows, count) {
  let r = 0;
  for (; r + 4 <= rows; r += 4) {
    const [p0, p1, p2, p3] = [first + r * stride, first + (r + 1) * stride, first + (r + 2) * stride, first + (r + 3) * stride];
    const [f0, f1, f2, f3] = [f[fAt + r], f[fAt + r + 1], f[fAt + r + 2], f[fAt + r + 3]];
    for (let c2 = 0; c2 < count; c2++) out[at + c2] = out[at + c2] - f0 * x[p0 + c2] - f1 * x[p1 + c2] - f2 * x[p2 + c2] - f3 * x[p3 + c2];
  }
  for (; r < rows; r++) {
    const p = first + r * stride;
    const g = f[fAt + r];
    for (let c2 = 0; c2 < count; c2++) out[at + c2] -= g * x[p + c2];
  }
}
function cholesky(a, n, scale = "times") {
  const L = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    const rj = j * n;
    let s = a[rj + j];
    for (let k = 0; k < j; k++) s -= L[rj + k] * L[rj + k];
    if (scale === "times" && !(s > 0)) throw new Error(`invertSpd: matrix is not positive definite (pivot ${s} at ${j})`);
    const ljj = Math.sqrt(s);
    L[rj + j] = ljj;
    const inv = 1 / ljj;
    let i = j + 1;
    for (; i + 4 <= n; i += 4) {
      const r0 = i * n;
      const r1 = r0 + n;
      const r2 = r1 + n;
      const r3 = r2 + n;
      let t0 = a[r0 + j];
      let t1 = a[r1 + j];
      let t2 = a[r2 + j];
      let t3 = a[r3 + j];
      for (let k = 0; k < j; k++) {
        const v = L[rj + k];
        t0 -= L[r0 + k] * v;
        t1 -= L[r1 + k] * v;
        t2 -= L[r2 + k] * v;
        t3 -= L[r3 + k] * v;
      }
      L[r0 + j] = scale === "times" ? t0 * inv : t0 / ljj;
      L[r1 + j] = scale === "times" ? t1 * inv : t1 / ljj;
      L[r2 + j] = scale === "times" ? t2 * inv : t2 / ljj;
      L[r3 + j] = scale === "times" ? t3 * inv : t3 / ljj;
    }
    for (; i < n; i++) {
      const ri = i * n;
      let t = a[ri + j];
      for (let k = 0; k < j; k++) t -= L[ri + k] * L[rj + k];
      L[ri + j] = scale === "times" ? t * inv : t / ljj;
    }
  }
  return L;
}
function invertSpd(a, n, kernel) {
  if (kernel?.invertSpd) return kernel.invertSpd(a, n);
  const L = cholesky(a, n);
  const W = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const ri = i * n;
    for (let k2 = 0; k2 < i; k2 += 4) {
      const rows = Math.min(4, i - k2);
      subtractRows(W, ri, W, k2 * n, n, L, ri + k2, rows, k2 + rows);
    }
    for (let j = 0; j < i; j++) W[ri + j] /= L[ri + i];
    W[ri + i] = 1 / L[ri + i];
  }
  const out = new Float64Array(n * n);
  let k = 0;
  for (; k + 4 <= n; k += 4) {
    const [r0, r1, r2, r3] = [k * n, (k + 1) * n, (k + 2) * n, (k + 3) * n];
    for (let i = 0; i < k + 4; i++) {
      const [w0, w1, w2, w3] = [W[r0 + i], W[r1 + i], W[r2 + i], W[r3 + i]];
      const ri = i * n;
      for (let j = 0; j <= i; j++) out[ri + j] = out[ri + j] + w0 * W[r0 + j] + w1 * W[r1 + j] + w2 * W[r2 + j] + w3 * W[r3 + j];
    }
  }
  for (; k < n; k++) {
    const rk = k * n;
    for (let i = 0; i <= k; i++) {
      const w = W[rk + i];
      for (let j = 0; j <= i; j++) out[i * n + j] += w * W[rk + j];
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) out[j * n + i] = out[i * n + j];
  return out;
}
function multiply(a, b, n, m, p) {
  const c2 = new Float64Array(n * p);
  for (let i = 0; i < n; i++) {
    const [ai, ci] = [i * m, i * p];
    let k = 0;
    for (; k + 4 <= m; k += 4) {
      const [b0, b1, b2, b3] = [k * p, (k + 1) * p, (k + 2) * p, (k + 3) * p];
      const [a0, a1, a2, a3] = [a[ai + k], a[ai + k + 1], a[ai + k + 2], a[ai + k + 3]];
      for (let j = 0; j < p; j++) c2[ci + j] += a0 * b[b0 + j] + a1 * b[b1 + j] + a2 * b[b2 + j] + a3 * b[b3 + j];
    }
    for (; k < m; k++) {
      const [v, bk] = [a[ai + k], k * p];
      for (let j = 0; j < p; j++) c2[ci + j] += v * b[bk + j];
    }
  }
  return c2;
}
function solveInPlace(a, b, n, p) {
  const swap = (x, w, i, j) => {
    for (let c2 = 0; c2 < w; c2++) [x[i * w + c2], x[j * w + c2]] = [x[j * w + c2], x[i * w + c2]];
  };
  for (let s = 0; s < n; s += 4) {
    const e = Math.min(s + 4, n);
    for (let c2 = s; c2 < e; c2++) {
      let best = c2;
      for (let i = c2 + 1; i < n; i++) if (Math.abs(a[i * n + c2]) > Math.abs(a[best * n + c2])) best = i;
      if (a[best * n + c2] === 0) throw new Error("solveInPlace: singular matrix");
      if (best !== c2) {
        swap(a, n, best, c2);
        swap(b, p, best, c2);
      }
      const inv = 1 / a[c2 * n + c2];
      for (let i = c2 + 1; i < n; i++) {
        const f = a[i * n + c2] *= inv;
        for (let j = c2 + 1; j < e; j++) a[i * n + j] -= f * a[c2 * n + j];
      }
    }
    for (let i = s + 1; i < e; i++) {
      for (let r = s; r < i; r++) {
        const f = a[i * n + r];
        for (let j = e; j < n; j++) a[i * n + j] -= f * a[r * n + j];
        for (let j = 0; j < p; j++) b[i * p + j] -= f * b[r * p + j];
      }
    }
    for (let i = e; i < n; i++) {
      subtractRows(a, i * n + e, a, s * n + e, n, a, i * n + s, e - s, n - e);
      subtractRows(b, i * p, b, s * p, p, a, i * n + s, e - s, p);
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    if (i + 1 < n) subtractRows(b, i * p, b, (i + 1) * p, p, a, i * n + i + 1, n - 1 - i, p);
    const inv = 1 / a[i * n + i];
    for (let j = 0; j < p; j++) b[i * p + j] *= inv;
  }
  return b;
}

// ../../packages/engine/src/fourier.ts
var J1_POINTS = 512;
var TAU_SIN = Float64Array.from({ length: J1_POINTS }, (_, j) => Math.sin(2 * Math.PI * j / J1_POINTS));
var TAU = Float64Array.from({ length: J1_POINTS }, (_, j) => 2 * Math.PI * j / J1_POINTS);
function besselJ1(x) {
  let v = j1Cache.get(x);
  if (v !== void 0) return v;
  let s = 0;
  for (let j = 0; j < J1_POINTS; j++) s += Math.cos(TAU[j] - x * TAU_SIN[j]);
  v = s / J1_POINTS;
  if (j1Cache.size >= 8192) j1Cache.clear();
  j1Cache.set(x, v);
  return v;
}
var j1Cache = /* @__PURE__ */ new Map();
var isPlain = (c2) => c2.shape === void 0 && c2.arrangement === void 0;
function rodCentres(c2) {
  const h2 = Math.sqrt(3) / 2;
  if (c2.arrangement === "honeycomb") return [[0.5, h2 / 3], [-0.5, -h2 / 3]];
  if (c2.arrangement === "six") {
    const R = c2.spread ?? 1 / 3;
    return [[R, 0], [R / 2, h2 * R], [-R / 2, h2 * R], [-R, 0], [-R / 2, -h2 * R], [R / 2, -h2 * R]];
  }
  return [[0, 0]];
}
var triangleTurn = (i) => i * Math.PI / 3;
var THIRD = 2 * Math.PI / 3;
function rodCorners(c2) {
  if (c2.shape !== "triangle") return [];
  const out = 2 * c2.radius / Math.sqrt(3);
  return rodCentres(c2).map(([x, y], i) => [0, 1, 2].map((k) => {
    const t = triangleTurn(i) + Math.PI + k * THIRD;
    return [x + out * Math.cos(t), y + out * Math.sin(t)];
  }));
}
function touchingRadius(c2) {
  if (c2.shape === "triangle") return Math.sqrt(3) * Math.min((c2.spread ?? 1 / 3) / 2, 0.5 - (c2.spread ?? 1 / 3));
  if (c2.arrangement === "honeycomb") return 1 / (2 * Math.sqrt(3));
  if (c2.arrangement === "six") return Math.min(c2.spread ?? 1 / 3, 1 - 2 * (c2.spread ?? 1 / 3)) / 2;
  return 0.5;
}
function fillFactor(c2) {
  const lat = lattice(c2.lattice);
  if (c2.shape === "square") return 4 * c2.radius * c2.radius / lat.area;
  if (c2.shape === "triangle") return 6 * Math.sqrt(3) * c2.radius * c2.radius / lat.area;
  const one = fillFraction(lat, c2.radius);
  return rodCentres(c2).length * (c2.shape === "ring" ? one * (1 - (c2.inner ?? 0) ** 2) : one);
}
function fillFraction(lat, radius) {
  return Math.PI * radius * radius / lat.area;
}
function cylinderCoefficient(lat, radius, vIn, vOut, gx, gy) {
  const f = fillFraction(lat, radius);
  const g = Math.hypot(gx, gy);
  if (g < 1e-12) return vOut + (vIn - vOut) * f;
  const x = g * radius;
  if (x < 1e-12) return (vIn - vOut) * f;
  return (vIn - vOut) * f * 2 * besselJ1(x) / x;
}
function differenceTable(lat, M2, radius, vIn, vOut) {
  const side = 4 * M2 + 1;
  const t = new Float64Array(side * side);
  for (let dm = -2 * M2; dm <= 2 * M2; dm++) {
    for (let dn = -2 * M2; dn <= 2 * M2; dn++) {
      const gx = dm * lat.b1[0] + dn * lat.b2[0];
      const gy = dm * lat.b1[1] + dn * lat.b2[1];
      t[(dm + 2 * M2) * side + (dn + 2 * M2)] = cylinderCoefficient(lat, radius, vIn, vOut, gx, gy);
    }
  }
  return t;
}
function polygonIntegral(corners, gx, gy) {
  let sum = 0;
  corners.forEach(([x0, y0], k) => {
    const [x1, y1] = corners[(k + 1) % corners.length];
    const [ex, ey] = [x1 - x0, y1 - y0];
    const half2 = 0.5 * (gx * ex + gy * ey);
    sum += (gx * ey - gy * ex) * Math.sin(0.5 * (gx * (x0 + x1) + gy * (y0 + y1))) * (Math.abs(half2) < 1e-12 ? 1 : Math.sin(half2) / half2);
  });
  return sum / (gx * gx + gy * gy);
}
function inclusionCoefficient(c2, lat, centres, vIn, vOut, gx, gy) {
  if (Math.hypot(gx, gy) < 1e-12) return vOut + (vIn - vOut) * fillFactor(c2);
  if (c2.shape === "triangle") return (vIn - vOut) * rodCorners(c2).reduce((sum, p) => sum + polygonIntegral(p, gx, gy), 0) / lat.area;
  const disk = (r) => cylinderCoefficient(lat, r, vIn, vOut, gx, gy);
  const sinc = (x) => Math.abs(x) < 1e-12 ? 1 : Math.sin(x) / x;
  const one = c2.shape === "square" ? (vIn - vOut) * 4 * c2.radius * c2.radius * sinc(gx * c2.radius) * sinc(gy * c2.radius) / lat.area : c2.shape === "ring" ? disk(c2.radius) - disk(c2.radius * (c2.inner ?? 0)) : disk(c2.radius);
  let phase2 = 0;
  for (const [x, y] of centres) phase2 += Math.cos(gx * x + gy * y);
  return one * phase2;
}
function structureTable(c2, lat, M2, vIn, vOut) {
  if (isPlain(c2)) return differenceTable(lat, M2, c2.radius, vIn, vOut);
  const side = 4 * M2 + 1;
  const t = new Float64Array(side * side);
  const centres = rodCentres(c2);
  for (let dm = -2 * M2; dm <= 2 * M2; dm++) {
    for (let dn = -2 * M2; dn <= 2 * M2; dn++) {
      t[(dm + 2 * M2) * side + (dn + 2 * M2)] = inclusionCoefficient(c2, lat, centres, vIn, vOut, dm * lat.b1[0] + dn * lat.b2[0], dm * lat.b1[1] + dn * lat.b2[1]);
    }
  }
  return t;
}
function toeplitzFromTable(table, M2) {
  const side = 2 * M2 + 1;
  const tside = 4 * M2 + 1;
  const N = side * side;
  const out = new Float64Array(N * N);
  for (let m = 0; m < side; m++) {
    for (let n = 0; n < side; n++) {
      const row = (m * side + n) * N;
      for (let m2 = 0; m2 < side; m2++) {
        const base = (m - m2 + 2 * M2) * tside + 2 * M2 + n;
        const col = m2 * side;
        for (let n2 = 0; n2 < side; n2++) out[row + col + n2] = table[base - n2];
      }
    }
  }
  return out;
}
function inverseEpsilon(c2, M2) {
  if (!(Number.isInteger(M2) && M2 >= 0)) throw new RangeError(`M must be a non-negative integer, got ${M2}`);
  if (!(c2.epsIn > 0 && c2.epsOut > 0)) throw new RangeError("permittivities must be positive (lossless dielectrics)");
  if (!(c2.radius >= 0)) throw new RangeError(`radius must be \u2265 0, got ${c2.radius}`);
  const lat = lattice(c2.lattice);
  const { gx, gy } = gVectors(lat, M2);
  const n = gx.length;
  const epsilon = toeplitzFromTable(structureTable(c2, lat, M2, c2.epsIn, c2.epsOut), M2);
  const eta = invertSpd(epsilon, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      const v = 0.5 * (eta[i * n + j] + eta[j * n + i]);
      eta[i * n + j] = v;
      eta[j * n + i] = v;
    }
  }
  return { cylinders: c2, lattice: lat, M: M2, n, gx, gy, epsilon, eta };
}
var NORMAL_GRID = 256;
function normalField(lat, S, centres = [[0, 0]], triangles = false) {
  const rows = S / 2 + 1;
  const c2 = new Float64Array(rows * S);
  const s2 = new Float64Array(rows * S);
  const near2 = 9 * centres.length;
  const x = new Float64Array(near2);
  const y = new Float64Array(near2);
  const d = new Float64Array(near2);
  const wrap = (i) => 2 * i >= S ? i / S - 1 : i / S;
  for (let i = 0; i < rows; i++) {
    const u = wrap(i);
    for (let j = 0; j < S; j++) {
      const v = wrap(j);
      let dmin = Infinity;
      for (let e = 0; e < near2; e++) {
        const cell = e % 9;
        const p = u + Math.floor(cell / 3) - 1;
        const q2 = v + cell % 3 - 1;
        const [x0, y0] = centres[(e - cell) / 9];
        x[e] = p * lat.a1[0] + q2 * lat.a2[0] - x0;
        y[e] = p * lat.a1[1] + q2 * lat.a2[1] - y0;
        d[e] = x[e] * x[e] + y[e] * y[e];
        if (d[e] < dmin) dmin = d[e];
      }
      if (dmin < 1e-12) continue;
      let count = 0;
      let c3 = 0;
      let s = 0;
      for (let e = 0; e < near2; e++) {
        if (d[e] >= dmin * (1 + 1e-9) + 1e-12) continue;
        count++;
        if (triangles) {
          const turns = [0, 1, 2].map((k) => triangleTurn((e - e % 9) / 9) + k * THIRD);
          const out = turns.map((t) => x[e] * Math.cos(t) + y[e] * Math.sin(t));
          const faced = turns.filter((_, k) => out[k] > Math.max(...out) - 1e-9);
          c3 += faced.reduce((a, t) => a + Math.cos(2 * t), 0) / faced.length;
          s += faced.reduce((a, t) => a + Math.sin(2 * t), 0) / faced.length;
          continue;
        }
        c3 += (x[e] * x[e] - y[e] * y[e]) / d[e];
        s += 2 * x[e] * y[e] / d[e];
      }
      c2[i * S + j] = 0.5 * c3 / count;
      s2[i * S + j] = 0.5 * s / count;
    }
  }
  return [c2, s2];
}
function sampledTable(g, S, M2) {
  const side = 4 * M2 + 1;
  const h2 = 2 * M2;
  const cos = Float64Array.from({ length: S }, (_, i) => Math.cos(2 * Math.PI * i / S));
  const sin = Float64Array.from({ length: S }, (_, i) => Math.sin(2 * Math.PI * i / S));
  const out = new Float64Array(side * side);
  const cRow = new Float64Array(S / 2 + 1);
  const sRow = new Float64Array(S / 2 + 1);
  for (let dn = 0; dn <= h2; dn++) {
    for (let i = 0; i <= S / 2; i++) {
      let c2 = 0;
      let s = 0;
      for (let j = 0; j < S; j++) {
        const p = dn * j % S;
        c2 += g[i * S + j] * cos[p];
        s += g[i * S + j] * sin[p];
      }
      const weight = (i === 0 || 2 * i === S ? 1 : 2) / (S * S);
      cRow[i] = c2 * weight;
      sRow[i] = s * weight;
    }
    for (let dm = -h2; dm <= h2; dm++) {
      let v = 0;
      for (let i = 0; i <= S / 2; i++) {
        const p = Math.abs(dm) * i % S;
        v += cRow[i] * cos[p] - (dm < 0 ? -1 : 1) * sRow[i] * sin[p];
      }
      out[(dm + h2) * side + (dn + h2)] = v;
      out[(h2 - dm) * side + (h2 - dn)] = v;
    }
  }
  return out;
}
function symmetricProduct(delta, p, n) {
  const prod = new Float64Array(n * n);
  for (let i = 0; 2 * i < n; i++) {
    const row = prod.subarray(i * n, (i + 1) * n);
    let k = 0;
    for (; k + 4 <= n; k += 4) {
      const [f0, f1, f2, f3] = [delta[i * n + k], delta[i * n + k + 1], delta[i * n + k + 2], delta[i * n + k + 3]];
      const [b0, b1, b2, b3] = [k * n, (k + 1) * n, (k + 2) * n, (k + 3) * n];
      for (let j = 0; j < n; j++) row[j] = row[j] + f0 * p[b0 + j] + f1 * p[b1 + j] + f2 * p[b2 + j] + f3 * p[b3 + j];
    }
    for (; k < n; k++) for (let j = 0; j < n; j++) row[j] += delta[i * n + k] * p[k * n + j];
    const mirror = (n - 1 - i) * n;
    if (mirror !== i * n) for (let j = 0; j < n; j++) prod[mirror + n - 1 - j] = row[j];
  }
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      const v = 0.5 * (prod[i * n + j] + prod[j * n + i]);
      out[i * n + j] = v;
      out[j * n + i] = v;
    }
  }
  return out;
}
function invertBlocks(a, b, d, n) {
  const c2 = (n - 1) / 2;
  const xx = new Float64Array(n * n);
  const yy = new Float64Array(n * n);
  const xy = new Float64Array(n * n);
  for (const sign of [1, -1]) {
    const m = sign > 0 ? c2 + 1 : c2;
    if (m === 0) continue;
    const scale = (i) => i === c2 ? Math.SQRT1_2 : 1;
    const full = new Float64Array(4 * m * m);
    const put = (block2, row, col) => {
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < m; j++) {
          full[(row + i) * 2 * m + col + j] = scale(i) * scale(j) * (block2[i * n + j] + sign * block2[i * n + n - 1 - j]);
        }
      }
    };
    put(a, 0, 0);
    put(b, 0, m);
    put(b, m, 0);
    put(d, m, m);
    const inv = invertSpd(full, 2 * m);
    const add3 = (out, row, col) => {
      for (let i = 0; i < m; i++) {
        for (let j = 0; j < m; j++) {
          const v = 0.25 * (inv[(row + i) * 2 * m + col + j] + inv[(col + j) * 2 * m + row + i]) / (scale(i) * scale(j));
          const w = (i === c2 ? 0.5 : 1) * (j === c2 ? 0.5 : 1);
          out[i * n + j] += w * v;
          out[i * n + n - 1 - j] += sign * w * v;
          out[(n - 1 - i) * n + j] += sign * w * v;
          out[(n - 1 - i) * n + n - 1 - j] += w * v;
        }
      }
    };
    add3(xx, 0, 0);
    add3(yy, m, m);
    add3(xy, 0, m);
  }
  return { xx, yy, xy };
}
function squareRodMatrices(c2, M2) {
  const side = 2 * M2 + 1;
  const n = side * side;
  const w = 2 * c2.radius;
  const s = (j) => j === 0 ? w : Math.sin(Math.PI * j * w) / (Math.PI * j);
  const line = new Float64Array(side * side);
  for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) line[i * side + j] = (i === j ? c2.epsOut : 0) + (c2.epsIn - c2.epsOut) * s(i - j);
  const inverse2 = invertSpd(line, side);
  const jump = (i, j) => 0.5 * (inverse2[i * side + j] + inverse2[j * side + i]) - (i === j ? 1 / c2.epsOut : 0);
  const xx = new Float64Array(n * n);
  const yy = new Float64Array(n * n);
  for (let m = 0; m < side; m++) for (let l = 0; l < side; l++) for (let m2 = 0; m2 < side; m2++) for (let l2 = 0; l2 < side; l2++) {
    const at = (m * side + l) * n + m2 * side + l2;
    const same2 = m === m2 && l === l2 ? 1 / c2.epsOut : 0;
    xx[at] = same2 + s(m - m2) * jump(l, l2);
    yy[at] = same2 + s(l - l2) * jump(m, m2);
  }
  return { xx, yy, xy: new Float64Array(n * n) };
}
var normalCache = /* @__PURE__ */ new Map();
function normalTables(c2, lat, M2) {
  const centres = rodCentres(c2);
  const triangles = c2.shape === "triangle";
  const key = `${c2.lattice} ${M2} ${centres.join(" ")}${triangles ? " triangles" : ""}`;
  let tables = normalCache.get(key);
  if (!tables) {
    tables = normalField(lat, NORMAL_GRID, centres, triangles).map((g) => sampledTable(g, NORMAL_GRID, M2));
    if (normalCache.size >= 32) normalCache.clear();
    normalCache.set(key, tables);
  }
  return tables;
}
var teCache = /* @__PURE__ */ new WeakMap();
function teMatrices(eps) {
  const cached = teCache.get(eps);
  if (cached) return cached;
  const { cylinders: c2, lattice: lat, M: M2, n, epsilon } = eps;
  if (c2.shape === "square") {
    const te2 = squareRodMatrices(c2, M2);
    teCache.set(eps, te2);
    return te2;
  }
  if (4 * M2 >= NORMAL_GRID) throw new RangeError(`M must be below ${NORMAL_GRID / 4} for TE, got ${M2}`);
  const inverse2 = invertSpd(toeplitzFromTable(structureTable(c2, lat, M2, 1 / c2.epsIn, 1 / c2.epsOut), M2), n);
  const delta = epsilon.map((v, i) => v - inverse2[i]);
  const [cos, sin] = normalTables(c2, lat, M2).map((table) => symmetricProduct(delta, toeplitzFromTable(table, M2), n));
  const mean2 = epsilon.map((v, i) => 0.5 * (v + inverse2[i]));
  const te = invertBlocks(mean2.map((v, i) => v - cos[i]), sin.map((v) => -v), mean2.map((v, i) => v + cos[i]), n);
  teCache.set(eps, te);
  return te;
}

// ../../packages/engine/src/gaps.ts
function findGaps(bands, options = {}) {
  const nk = bands.length;
  if (nk === 0) return [];
  const nb = Math.min(options.maxBand ?? bands[0].length, bands[0].length);
  const minRel = options.minRelativeWidth ?? 1e-3;
  const out = [];
  for (let j = 0; j < nb - 1; j++) {
    let bottom = -Infinity;
    let top = Infinity;
    let bottomAt = 0;
    let topAt = 0;
    for (let i = 0; i < nk; i++) {
      if (bands[i][j] > bottom) {
        bottom = bands[i][j];
        bottomAt = i;
      }
      if (bands[i][j + 1] < top) {
        top = bands[i][j + 1];
        topAt = i;
      }
    }
    if (top - bottom > minRel * top) {
      out.push({ betweenBands: [j + 1, j + 2], bottom, top, gapMidgap: 2 * (top - bottom) / (top + bottom), bottomAt, topAt });
    }
  }
  return out;
}
function completeGaps(te, tm) {
  const out = [];
  for (const a of te) {
    for (const b of tm) {
      const bottom = Math.max(a.bottom, b.bottom);
      const top = Math.min(a.top, b.top);
      if (top > bottom) out.push({ bottom, top, gapMidgap: 2 * (top - bottom) / (top + bottom) });
    }
  }
  return out.sort((x, y) => x.bottom - y.bottom);
}

// ../../packages/engine/src/pwe2d.ts
function fieldCoefficients(eps, k, pol, values, vectors, j) {
  const N = eps.n;
  const c2 = new Float64Array(N);
  if (pol !== "TM") {
    for (let i = 0; i < N; i++) c2[i] = vectors[i * N + j];
    return c2;
  }
  const mag = Float64Array.from({ length: N }, (_, i) => Math.hypot(k[0] + eps.gx[i], k[1] + eps.gy[i]));
  let zero = -1;
  for (let i = 0; i < N; i++) {
    if (mag[i] > 1e-12) c2[i] = vectors[i * N + j] / mag[i];
    else zero = i;
  }
  if (zero >= 0) {
    const lambda = values[j];
    let scale = 0;
    for (let i = 0; i < N; i++) scale = Math.max(scale, Math.abs(values[i]));
    if (Math.abs(lambda) <= 1e-12 * Math.max(scale, 1)) {
      c2.fill(0);
      c2[zero] = 1;
    } else {
      let s = 0;
      for (let g = 0; g < N; g++) if (g !== zero) s += eps.eta[zero * N + g] * mag[g] * vectors[g * N + j];
      c2[zero] = s / lambda;
    }
  }
  return c2;
}
function operatorMatrix(eps, k, pol) {
  const { n, gx, gy, eta } = eps;
  const kx = new Float64Array(n);
  const ky = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    kx[i] = k[0] + gx[i];
    ky[i] = k[1] + gy[i];
  }
  const h2 = new Float64Array(n * n);
  if (pol === "TM") {
    const mag = Float64Array.from({ length: n }, (_, i) => Math.hypot(kx[i], ky[i]));
    for (let i = 0; i < n; i++) {
      const r = i * n;
      const mi = mag[i];
      for (let j = 0; j < n; j++) h2[r + j] = mi * eta[r + j] * mag[j];
    }
  } else if (pol === "TE") {
    const { xx, yy, xy } = teMatrices(eps);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        const [ij, ji] = [i * n + j, j * n + i];
        const v = ky[i] * xx[ij] * ky[j] + kx[i] * yy[ij] * kx[j] - ky[i] * xy[ij] * kx[j] - kx[i] * xy[ji] * ky[j];
        h2[ij] = v;
        h2[ji] = v;
      }
    }
  } else {
    throw new RangeError(`unknown polarisation ${String(pol)}`);
  }
  return h2;
}
function mirrors(kind) {
  const n = kind === "square" ? 4 : 6;
  return Array.from({ length: n }, (_, j) => {
    const th = Math.PI * j / n;
    return [Math.cos(2 * th), Math.sin(2 * th), Math.sin(2 * th), -Math.cos(2 * th)];
  });
}
var permutationCache = /* @__PURE__ */ new WeakMap();
function mirrorPermutation(eps, op) {
  let list2 = permutationCache.get(eps);
  if (!list2) {
    list2 = [];
    permutationCache.set(eps, list2);
  }
  if (list2[op] !== void 0) return list2[op];
  const [a, b, c2, d] = mirrors(eps.lattice.kind)[op];
  const { b1, b2 } = eps.lattice;
  const det = b1[0] * b2[1] - b1[1] * b2[0];
  const M2 = eps.M;
  const side = 2 * M2 + 1;
  const perm = new Int32Array(eps.n);
  let ok = true;
  for (let i = 0; i < eps.n && ok; i++) {
    const x = a * eps.gx[i] + b * eps.gy[i];
    const y = c2 * eps.gx[i] + d * eps.gy[i];
    const m = (x * b2[1] - y * b2[0]) / det;
    const n = (b1[0] * y - b1[1] * x) / det;
    const mi = Math.round(m);
    const ni = Math.round(n);
    if (Math.abs(m - mi) > 1e-9 || Math.abs(n - ni) > 1e-9 || Math.abs(mi) > M2 || Math.abs(ni) > M2) ok = false;
    else perm[i] = (mi + M2) * side + (ni + M2);
  }
  list2[op] = ok ? perm : null;
  return list2[op];
}
function mirrorFixing(eps, k) {
  const ops = mirrors(eps.lattice.kind);
  const scale = Math.max(1, Math.hypot(k[0], k[1]));
  for (let op = 0; op < ops.length; op++) {
    const [a, b, c2, d] = ops[op];
    if (Math.abs(a * k[0] + b * k[1] - k[0]) > 1e-12 * scale || Math.abs(c2 * k[0] + d * k[1] - k[1]) > 1e-12 * scale) continue;
    const perm = mirrorPermutation(eps, op);
    if (perm) return perm;
  }
  return null;
}
function eigvalsByMirror(h2, n, perm, count, kernel) {
  const fixed = [];
  const pairs = [];
  for (let i = 0; i < n; i++) {
    if (perm[i] === i) fixed.push(i);
    else if (perm[i] > i) pairs.push(i);
  }
  const ne = fixed.length + pairs.length;
  const no = pairs.length;
  const even = new Float64Array(ne * ne);
  const odd = new Float64Array(no * no);
  const r2 = Math.SQRT1_2;
  const nf = fixed.length;
  for (let a = 0; a < ne; a++) {
    for (let b = 0; b <= a; b++) {
      let v;
      if (a < nf && b < nf) v = h2[fixed[a] * n + fixed[b]];
      else if (b < nf) {
        const i = pairs[a - nf];
        v = (h2[i * n + fixed[b]] + h2[perm[i] * n + fixed[b]]) * r2;
      } else {
        const i = pairs[a - nf];
        const j = pairs[b - nf];
        v = h2[i * n + j] + h2[i * n + perm[j]];
      }
      even[a * ne + b] = v;
    }
  }
  for (let a = 0; a < no; a++) {
    const i = pairs[a];
    for (let b = 0; b <= a; b++) {
      const j = pairs[b];
      odd[a * no + b] = h2[i * n + j] - h2[i * n + perm[j]];
    }
  }
  const we = kernel.eigvalsSym(even, ne, Math.min(count, ne));
  const wo = no > 0 ? kernel.eigvalsSym(odd, no, Math.min(count, no)) : new Float64Array(0);
  const merged = Float64Array.from([...we, ...wo]).sort();
  return merged.slice(0, count);
}
function frequenciesAt(eps, k, pol, nBands, kernel = getKernel(), useSymmetry = true) {
  const h2 = operatorMatrix(eps, k, pol);
  const perm = useSymmetry ? mirrorFixing(eps, k) : null;
  const w2 = perm ? eigvalsByMirror(h2, eps.n, perm, nBands, kernel) : kernel.eigvalsSym(h2, eps.n, nBands);
  return w2.map((v) => Math.sqrt(Math.max(v, 0)) / (2 * Math.PI));
}
function* bandStream(request, kernel = getKernel()) {
  const nb = request.nBands ?? 8;
  const eps = inverseEpsilon(request.structure, request.M);
  const path = zonePath(request.structure.lattice, request.nPerSegment ?? 20);
  for (let i = 0; i < path.k.length; i++) {
    const f = frequenciesAt(eps, path.k[i], request.polarisation, nb, kernel);
    yield { index: i, k: path.k[i], distance: path.distance[i], frequencies: Array.from(f) };
  }
}
function bandStructure(request, kernel = getKernel()) {
  const path = zonePath(request.structure.lattice, request.nPerSegment ?? 20);
  const bands = [];
  for (const p of bandStream(request, kernel)) bands.push(p.frequencies);
  return {
    request,
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    planeWaves: (2 * request.M + 1) ** 2,
    path,
    bands,
    gaps: findGaps(bands)
  };
}

// ../../packages/engine/src/pwe1d.ts
function epsilonCoefficients1D(layers, M2) {
  const period = layers.reduce((s, l) => s + l.thickness, 0);
  if (!(period > 0) || layers.some((l) => !(l.n > 0) || !(l.thickness >= 0))) {
    throw new RangeError("layers need n > 0, thickness \u2265 0 and a positive period");
  }
  const size2 = 4 * M2 + 1;
  const re = new Float64Array(size2);
  const im = new Float64Array(size2);
  const z = [-layers[0].thickness / (2 * period)];
  for (const l of layers) z.push(z[z.length - 1] + l.thickness / period);
  for (let q2 = -2 * M2; q2 <= 2 * M2; q2++) {
    let sr = 0;
    let si = 0;
    for (let i = 0; i < layers.length; i++) {
      const eps = layers[i].n * layers[i].n;
      if (q2 === 0) {
        sr += eps * (z[i + 1] - z[i]);
      } else {
        const g = 2 * Math.PI * q2;
        const c1 = Math.cos(g * z[i + 1]);
        const s1 = -Math.sin(g * z[i + 1]);
        const c0 = Math.cos(g * z[i]);
        const s0 = -Math.sin(g * z[i]);
        const a = c1 - c0;
        const b = s1 - s0;
        sr += eps * -b / g;
        si += eps * a / g;
      }
    }
    re[q2 + 2 * M2] = sr;
    im[q2 + 2 * M2] = si;
  }
  return { re, im };
}
function bands1D(layers, ks, M2 = 40, nBands = 4, kernel = getKernel()) {
  const N = 2 * M2 + 1;
  const c2 = epsilonCoefficients1D(layers, M2);
  const er = new Float64Array(N * N);
  const ei = new Float64Array(N * N);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      er[i * N + j] = c2.re[i - j + 2 * M2];
      ei[i * N + j] = c2.im[i - j + 2 * M2];
    }
  }
  const id = new Float64Array(N * N);
  for (let i = 0; i < N; i++) id[i * N + i] = 1;
  const eta = csolve(er, ei, id, new Float64Array(N * N), N, N);
  const out = [];
  const hr = new Float64Array(N * N);
  const hi = new Float64Array(N * N);
  for (const k of ks) {
    const mag = Float64Array.from({ length: N }, (_, i) => Math.abs(k + 2 * Math.PI * (i - M2)));
    for (let i = 0; i < N; i++) {
      for (let j = 0; j <= i; j++) {
        const vr = 0.5 * (eta.re[i * N + j] + eta.re[j * N + i]);
        const vi = 0.5 * (eta.im[i * N + j] - eta.im[j * N + i]);
        hr[i * N + j] = mag[i] * vr * mag[j];
        hi[i * N + j] = mag[i] * vi * mag[j];
      }
    }
    const w2 = kernel.eigvalsHerm(hr, hi, N, nBands);
    out.push(Array.from(w2, (v) => Math.sqrt(Math.max(v, 0)) / (2 * Math.PI)));
  }
  return out;
}

// ../../packages/engine/src/tmm1d.ts
function response1D(stack, wavelength) {
  if (!(wavelength > 0 && stack.incident > 0 && stack.exit > 0)) throw new RangeError("need \u03BB > 0 and positive media indices");
  let m11r = 1, m11i = 0, m12r = 0, m12i = 0, m21r = 0, m21i = 0, m22r = 1, m22i = 0;
  for (const { n, thickness } of stack.layers) {
    if (!(n > 0 && thickness >= 0)) throw new RangeError("layers need n > 0 and thickness \u2265 0");
    const delta = 2 * Math.PI * n * thickness / wavelength;
    const c2 = Math.cos(delta);
    const s = Math.sin(delta);
    const a11r = m11r * c2 + m12i * n * s, a11i = m11i * c2 - m12r * n * s;
    const a12r = m11i * (s / n) + m12r * c2, a12i = -m11r * (s / n) + m12i * c2;
    const a21r = m21r * c2 + m22i * n * s, a21i = m21i * c2 - m22r * n * s;
    const a22r = m21i * (s / n) + m22r * c2, a22i = -m21r * (s / n) + m22i * c2;
    m11r = a11r;
    m11i = a11i;
    m12r = a12r;
    m12i = a12i;
    m21r = a21r;
    m21i = a21i;
    m22r = a22r;
    m22i = a22i;
  }
  const n0 = stack.incident;
  const ns = stack.exit;
  const Br = m11r + m12r * ns, Bi = m11i + m12i * ns;
  const Cr = m21r + m22r * ns, Ci = m21i + m22i * ns;
  const dr = n0 * Br + Cr, di = n0 * Bi + Ci;
  const den = dr * dr + di * di;
  const t = [2 * n0 * dr / den, -2 * n0 * di / den];
  const nr = n0 * Br - Cr, ni = n0 * Bi - Ci;
  const r = [(nr * dr + ni * di) / den, (ni * dr - nr * di) / den];
  return { r, t, R: r[0] * r[0] + r[1] * r[1], T: ns / n0 * (t[0] * t[0] + t[1] * t[1]) };
}
function periodicLayers(cell, periods) {
  const out = [];
  for (let p = 0; p < periods; p++) out.push(...cell);
  return out;
}
function quarterWaveCell(nH, nL, lambda0) {
  return [{ n: nH, thickness: lambda0 / (4 * nH) }, { n: nL, thickness: lambda0 / (4 * nL) }];
}

// ../../packages/engine/src/rcwa.ts
function gratingCoefficients(segments, epsIn, epsOut, M2) {
  const size2 = 4 * M2 + 1;
  const re = new Float64Array(size2);
  const im = new Float64Array(size2);
  re[2 * M2] = epsOut;
  for (const { center, width: width2 } of segments) {
    for (let m = -2 * M2; m <= 2 * M2; m++) {
      if (m === 0) {
        re[2 * M2] += (epsIn - epsOut) * width2;
        continue;
      }
      const amp = (epsIn - epsOut) * Math.sin(Math.PI * m * width2) / (Math.PI * m);
      const ph = -2 * Math.PI * m * center;
      re[m + 2 * M2] += amp * Math.cos(ph);
      im[m + 2 * M2] += amp * Math.sin(ph);
    }
  }
  return { re, im };
}
var sliceRule = (pol = "TM", radius = 0, slices = 16) => pol === "TE" && !(radius > 0.5 - 0.5 / slices) ? "middle" : "outline";
function meanChord(r, z, d) {
  const inner2 = Math.abs(z) - d / 2;
  if (inner2 >= r) return 0;
  const area = (at) => {
    const x = Math.max(-r, Math.min(r, at));
    const y = Math.sqrt((r - x) * (r + x));
    return x * y + r * r * Math.atan2(x, y);
  };
  return (area(Math.abs(z) + d / 2) - area(inner2)) / d;
}
function outlineEdges(r, h2, slices, caps = 0) {
  if (r <= 0) return { row: [-h2 / 2, h2 / 2], cap: [] };
  const m = Math.max(2, r > h2 / 2 ? slices - 2 : Math.min(slices, Math.ceil(2 * r * slices / h2 - 1e-9)));
  const angle = (u) => Math.acos(Math.max(-1, Math.min(1, -u / r))) / Math.PI;
  const between2 = (a, b, n, f) => Array.from({ length: n - 1 }, (_, k) => {
    const goal = f(a) + (f(b) - f(a)) * (k + 1) / n;
    let [lo, hi] = [a, b];
    for (let it = 0; it < 60; it++) {
      const mid = 0.5 * (lo + hi);
      if (f(mid) < goal) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  });
  const mirrored2 = (left, middle) => [...left, ...middle ? [0] : [], ...left.map((u) => -u).reverse()];
  if (r <= h2 / 2) {
    const inner3 = Array.from({ length: Math.ceil(m / 2) }, (_, k) => -r * Math.cos(Math.PI * k / m));
    return { row: mirrored2([...h2 / 2 - r > 1e-9 ? [-h2 / 2] : [], ...inner3], m % 2 === 0), cap: [] };
  }
  const cap = caps ? [-r, ...between2(-r, -h2 / 2, caps, angle), -h2 / 2] : [];
  const end = r - h2;
  const both = (u) => angle(u) + angle(u + h2);
  if (end > -1e-9) {
    const n = Math.max(1, Math.round(m / 2));
    return { row: mirrored2([-h2 / 2, ...between2(-h2 / 2, 0, n, both)], true), cap };
  }
  const nBoth = Math.max(1, Math.round(m * (both(end) - both(-h2 / 2))));
  const own = Math.max(1, m - 2 * nBoth);
  const inner2 = between2(end, -end, own, angle).slice(0, Math.floor((own - 1) / 2));
  return { row: mirrored2([-h2 / 2, ...between2(-h2 / 2, end, nBoth, both), end, ...inner2], own % 2 === 0), cap };
}
function rodRowLayers(radius, epsRod, epsBg, M2, slices = 16, center = 0.5, rule = "middle") {
  const out = [];
  const edges = rule === "outline" ? outlineEdges(radius, 1, slices).row : null;
  for (let j = 0; j < (edges ? edges.length - 1 : slices); j++) {
    const thickness = edges ? edges[j + 1] - edges[j] : 1 / slices;
    const zc = edges ? 0.5 * (edges[j] + edges[j + 1]) : (j + 0.5) / slices - 0.5;
    const half2 = edges ? meanChord(radius, zc, thickness) / 2 : Math.sqrt(Math.max(radius * radius - zc * zc, 0));
    const segments = half2 > 0 ? [{ center, width: 2 * half2 }] : [];
    const { re, im } = gratingCoefficients(segments, epsRod, epsBg, M2);
    const inv = gratingCoefficients(segments, 1 / epsRod, 1 / epsBg, M2);
    out.push({ key: `w${(2 * half2).toPrecision(17)}c${center}e${epsRod}/${epsBg}d${thickness}`, thickness, re, im, inv });
  }
  return out;
}
var zeros = (n) => ({ re: new Float64Array(n * n), im: new Float64Array(n * n) });
var mul2 = (a, b, n, p = n) => cmul(a.re, a.im, b.re, b.im, n, n, p);
function sub(a, b) {
  const out = { re: a.re.slice(), im: a.im.slice() };
  for (let k = 0; k < out.re.length; k++) {
    out.re[k] -= b.re[k];
    out.im[k] -= b.im[k];
  }
  return out;
}
function diagMul(dr, di, a, n, cols = n) {
  const o = { re: new Float64Array(n * cols), im: new Float64Array(n * cols) };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < cols; j++) {
      const ar = a.re[i * cols + j];
      const ai = a.im[i * cols + j];
      o.re[i * cols + j] = dr[i] * ar - di[i] * ai;
      o.im[i * cols + j] = dr[i] * ai + di[i] * ar;
    }
  }
  return o;
}
function hcat2(blocks, n) {
  const w = blocks.length * n;
  const out = { re: new Float64Array(n * w), im: new Float64Array(n * w) };
  blocks.forEach((b, k) => {
    for (let i = 0; i < n; i++) {
      out.re.set(b.re.subarray(i * n, i * n + n), i * w + k * n);
      out.im.set(b.im.subarray(i * n, i * n + n), i * w + k * n);
    }
  });
  return out;
}
function block(z, n, k, count) {
  const w = count * n;
  const out = zeros(n);
  for (let i = 0; i < n; i++) {
    out.re.set(z.re.subarray(i * w + k * n, i * w + k * n + n), i * n);
    out.im.set(z.im.subarray(i * w + k * n, i * w + k * n + n), i * n);
  }
  return out;
}
function harmonics(M2, omega, thetaRad, nRef) {
  const n = 2 * M2 + 1;
  const k0 = 2 * Math.PI * omega;
  const kx = new Float64Array(n);
  for (let i = 0; i < n; i++) kx[i] = k0 * nRef * Math.sin(thetaRad) + 2 * Math.PI * (i - M2);
  return { M: M2, n, k0, kx, ...kzIn(kx, k0 * nRef) };
}
function harmonicsBehind(h2, nExit) {
  return { ...h2, ...kzIn(h2.kx, h2.k0 * nExit) };
}
function kzIn(kx, k) {
  const n = kx.length;
  const kzRe = new Float64Array(n);
  const kzIm = new Float64Array(n);
  const tiny = 1e-12 * k ** 2;
  for (let i = 0; i < n; i++) {
    let q2 = k ** 2 - kx[i] * kx[i];
    if (Math.abs(q2) < tiny) q2 = -tiny;
    if (q2 >= 0) kzRe[i] = Math.sqrt(q2);
    else kzIm[i] = Math.sqrt(-q2);
  }
  return { kzRe, kzIm };
}
function layerSMatrix(layer, h2, kernel = getKernel()) {
  const { M: M2, n, k0, kx, kzRe, kzIm } = h2;
  const aRe = new Float64Array(n * n);
  const aIm = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      aRe[i * n + j] = k0 * k0 * layer.re[i - j + 2 * M2];
      aIm[i * n + j] = k0 * k0 * layer.im[i - j + 2 * M2];
    }
    aRe[i * n + i] -= kx[i] * kx[i];
  }
  const eig = kernel.eigHerm(aRe, aIm, n);
  const qRe = new Float64Array(n);
  const qIm = new Float64Array(n);
  const tiny = 1e-12 * k0 * k0;
  for (let i = 0; i < n; i++) {
    let q2 = eig.values[i];
    if (Math.abs(q2) < tiny) q2 = q2 >= 0 ? tiny : -tiny;
    if (q2 >= 0) qRe[i] = Math.sqrt(q2);
    else qIm[i] = Math.sqrt(-q2);
  }
  const wh = zeros(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      wh.re[i * n + j] = eig.vectorsRe[j * n + i];
      wh.im[i * n + j] = -eig.vectorsIm[j * n + i];
    }
  }
  const whKz = zeros(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const ar = wh.re[i * n + j];
      const ai = wh.im[i * n + j];
      whKz.re[i * n + j] = ar * kzRe[j] - ai * kzIm[j];
      whKz.im[i * n + j] = ar * kzIm[j] + ai * kzRe[j];
    }
  }
  const invqRe = new Float64Array(n);
  const invqIm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const d = qRe[i] * qRe[i] + qIm[i] * qIm[i];
    invqRe[i] = qRe[i] / d;
    invqIm[i] = -qIm[i] / d;
  }
  const viVg = diagMul(invqRe, invqIm, whKz, n);
  return symmetricLayerS(wh, viVg, qRe, qIm, layer.thickness, n);
}
function symmetricLayerS(wh, viVg, qRe, qIm, thickness, n) {
  const Aa = { re: wh.re.slice(), im: wh.im.slice() };
  const Ba = { re: wh.re.slice(), im: wh.im.slice() };
  for (let k = 0; k < n * n; k++) {
    Aa.re[k] += viVg.re[k];
    Aa.im[k] += viVg.im[k];
    Ba.re[k] -= viVg.re[k];
    Ba.im[k] -= viVg.im[k];
  }
  const xRe = new Float64Array(n);
  const xIm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const mag = Math.exp(-qIm[i] * thickness);
    xRe[i] = mag * Math.cos(qRe[i] * thickness);
    xIm[i] = mag * Math.sin(qRe[i] * thickness);
  }
  const XBa = diagMul(xRe, xIm, Ba, n);
  const XAa = diagMul(xRe, xIm, Aa, n);
  const rhs1 = hcat2([XBa, XAa, Ba], n);
  const sol1 = csolve(Aa.re, Aa.im, rhs1.re, rhs1.im, n, 3 * n);
  const P1 = block(sol1, n, 0, 3);
  const P2 = block(sol1, n, 1, 3);
  const P3 = block(sol1, n, 2, 3);
  const T1 = sub(Aa, mul2(XBa, P1, n));
  const r11 = sub(mul2(XBa, P2, n), Ba);
  const r12 = diagMul(xRe, xIm, sub(Aa, mul2(Ba, P3, n)), n);
  const rhs2 = hcat2([r11, r12], n);
  const sol2 = csolve(T1.re, T1.im, rhs2.re, rhs2.im, n, 2 * n);
  const s11 = { n, ...block(sol2, n, 0, 2) };
  const s12 = { n, ...block(sol2, n, 1, 2) };
  return { n, s11, s12, s21: s12, s22: s11 };
}
function toeplitz(re, im, M2) {
  const n = 2 * M2 + 1;
  const t = zeros(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      t.re[i * n + j] = re[i - j + 2 * M2];
      t.im[i * n + j] = im[i - j + 2 * M2];
    }
  }
  return t;
}
function herm(a, n) {
  const o = zeros(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      o.re[i * n + j] = a.re[j * n + i];
      o.im[i * n + j] = -a.im[j * n + i];
    }
  }
  return o;
}
function hermitize(a, n) {
  const o = zeros(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      o.re[i * n + j] = 0.5 * (a.re[i * n + j] + a.re[j * n + i]);
      o.im[i * n + j] = 0.5 * (a.im[i * n + j] - a.im[j * n + i]);
    }
  }
  return o;
}
function cholesky2(p, n) {
  const l = zeros(n);
  for (let j = 0; j < n; j++) {
    let d = p.re[j * n + j];
    for (let k = 0; k < j; k++) d -= l.re[j * n + k] ** 2 + l.im[j * n + k] ** 2;
    if (!(d > 0)) throw new RangeError("[[1/\u03B5]] is not positive definite");
    const ljj = Math.sqrt(d);
    l.re[j * n + j] = ljj;
    for (let i = j + 1; i < n; i++) {
      let sr = p.re[i * n + j];
      let si = p.im[i * n + j];
      for (let k = 0; k < j; k++) {
        const ar = l.re[i * n + k];
        const ai = l.im[i * n + k];
        const br = l.re[j * n + k];
        const bi = -l.im[j * n + k];
        sr -= ar * br - ai * bi;
        si -= ar * bi + ai * br;
      }
      l.re[i * n + j] = sr / ljj;
      l.im[i * n + j] = si / ljj;
    }
  }
  return l;
}
function lowerSolve(l, b, n, cols = n) {
  const x = { re: b.re.slice(), im: b.im.slice() };
  for (let c2 = 0; c2 < cols; c2++) {
    for (let i = 0; i < n; i++) {
      let sr = x.re[i * cols + c2];
      let si = x.im[i * cols + c2];
      for (let k = 0; k < i; k++) {
        const ar = l.re[i * n + k];
        const ai = l.im[i * n + k];
        const br = x.re[k * cols + c2];
        const bi = x.im[k * cols + c2];
        sr -= ar * br - ai * bi;
        si -= ar * bi + ai * br;
      }
      const d = l.re[i * n + i];
      x.re[i * cols + c2] = sr / d;
      x.im[i * cols + c2] = si / d;
    }
  }
  return x;
}
function upperHSolve(l, b, n, cols = n) {
  const x = { re: b.re.slice(), im: b.im.slice() };
  for (let c2 = 0; c2 < cols; c2++) {
    for (let i = n - 1; i >= 0; i--) {
      let sr = x.re[i * cols + c2];
      let si = x.im[i * cols + c2];
      for (let k = i + 1; k < n; k++) {
        const ar = l.re[k * n + i];
        const ai = -l.im[k * n + i];
        const br = x.re[k * cols + c2];
        const bi = x.im[k * cols + c2];
        sr -= ar * br - ai * bi;
        si -= ar * bi + ai * br;
      }
      const d = l.re[i * n + i];
      x.re[i * cols + c2] = sr / d;
      x.im[i * cols + c2] = si / d;
    }
  }
  return x;
}
function layerModesTE(layer, h2, epsRef, kernel = getKernel()) {
  if (!layer.inv) throw new RangeError("a TE layer needs the Fourier coefficients of 1/\u03B5 (layer.inv)");
  const { M: M2, n, k0, kx, kzRe, kzIm } = h2;
  const E = toeplitz(layer.re, layer.im, M2);
  const P = toeplitz(layer.inv.re, layer.inv.im, M2);
  const I = zeros(n);
  for (let i = 0; i < n; i++) I.re[i * n + i] = 1;
  const Einv = csolve(E.re, E.im, I.re, I.im, n, n);
  const B = zeros(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      B.re[i * n + j] = -kx[i] * Einv.re[i * n + j] * kx[j];
      B.im[i * n + j] = -kx[i] * Einv.im[i * n + j] * kx[j];
    }
    B.re[i * n + i] += k0 * k0;
  }
  const L = cholesky2(hermitize(P, n), n);
  const X2 = lowerSolve(L, hermitize(B, n), n);
  const Cm = hermitize(herm(lowerSolve(L, herm(X2, n), n), n), n);
  const eig = kernel.eigHerm(Cm.re, Cm.im, n);
  const qRe = new Float64Array(n);
  const qIm = new Float64Array(n);
  const tiny = 1e-12 * k0 * k0;
  for (let i = 0; i < n; i++) {
    let q2 = eig.values[i];
    if (Math.abs(q2) < tiny) q2 = q2 >= 0 ? tiny : -tiny;
    if (q2 >= 0) qRe[i] = Math.sqrt(q2);
    else qIm[i] = Math.sqrt(-q2);
  }
  const Y = { re: eig.vectorsRe, im: eig.vectorsIm };
  const Yh = herm(Y, n);
  const w = upperHSolve(L, Y, n);
  const winv = mul2(Yh, herm(L, n), n);
  const linvKz = lowerSolve(L, I, n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const ar = linvKz.re[i * n + j];
      const ai = linvKz.im[i * n + j];
      linvKz.re[i * n + j] = (ar * kzRe[j] - ai * kzIm[j]) / epsRef;
      linvKz.im[i * n + j] = (ar * kzIm[j] + ai * kzRe[j]) / epsRef;
    }
  }
  const invqRe = new Float64Array(n);
  const invqIm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const d = qRe[i] * qRe[i] + qIm[i] * qIm[i];
    invqRe[i] = qRe[i] / d;
    invqIm[i] = -qIm[i] / d;
  }
  const viVg = diagMul(invqRe, invqIm, mul2(Yh, linvKz, n), n);
  return { w, winv, viVg, qRe, qIm };
}
function layerSMatrixTE(layer, h2, epsRef, kernel = getKernel()) {
  const m = layerModesTE(layer, h2, epsRef, kernel);
  return symmetricLayerS(m.winv, m.viVg, m.qRe, m.qIm, layer.thickness, h2.n);
}
function slopeOmega({ U: U2, X: X2, Q }, d, { n, k0, kx }) {
  const w = 2 * n;
  const o = zeros(w);
  const put = (i, j, re, im) => {
    o.re[i * w + j] = -d * im;
    o.im[i * w + j] = d * re;
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [p, t] = [i * n + j, j * n + i];
    put(i, j, -kx[i] * X2.re[p], -kx[i] * X2.im[p]);
    put(i, n + j, (i === j ? k0 * k0 : 0) - kx[i] * U2.re[p] * kx[j], -kx[i] * U2.im[p] * kx[j]);
    put(n + i, j, Q.re[p], Q.im[p]);
    put(n + i, n + j, -X2.re[t] * kx[j], X2.im[t] * kx[j]);
  }
  return o;
}
function slopeSMatrix(layer, h2, epsRef) {
  const { n } = h2;
  const w = 2 * n;
  const O = slopeOmega(layer.tensor(), layer.thickness, h2);
  const O2 = cmul(O.re, O.im, O.re, O.im, w, w, w);
  const [lhs, rhs] = [zeros(w), zeros(w)];
  for (let i = 0; i < w; i++) for (let j = 0; j < n; j++) {
    const [e, f] = [i * w + j, i * w + n + j];
    const [yr, yi] = [h2.kzRe[j] / epsRef, h2.kzIm[j] / epsRef];
    const at = (sign, way) => {
      const er = (i === j ? 1 : 0) + sign * O.re[e] / 2 + O2.re[e] / 12;
      const ei = sign * O.im[e] / 2 + O2.im[e] / 12;
      return [
        way * (er * yr - ei * yi) + (i === n + j ? 1 : 0) + sign * O.re[f] / 2 + O2.re[f] / 12,
        way * (er * yi + ei * yr) + sign * O.im[f] / 2 + O2.im[f] / 12
      ];
    };
    const [after, before] = [at(-1, 1), at(1, -1)];
    lhs.re[e] = after[0];
    lhs.im[e] = after[1];
    lhs.re[f] = -before[0];
    lhs.im[f] = -before[1];
    const [into, back] = [at(1, 1), at(-1, -1)];
    rhs.re[e] = into[0];
    rhs.im[e] = into[1];
    rhs.re[f] = -back[0];
    rhs.im[f] = -back[1];
  }
  const x = csolve(lhs.re, lhs.im, rhs.re, rhs.im, w, w);
  const part = (row, col) => {
    const o = zeros(n);
    for (let i = 0; i < n; i++) for (const [from, to] of [[x.re, o.re], [x.im, o.im]]) to.set(from.subarray((row * n + i) * w + col * n, (row * n + i) * w + col * n + n), i * n);
    return { n, ...o };
  };
  return { n, s11: part(1, 0), s12: part(1, 1), s21: part(0, 0), s22: part(0, 1) };
}
function alike(S, flip, move) {
  const { n } = S;
  const turned = (m) => move ? { n, re: m.re.map((v, k) => (Math.floor(k / n) + k % n) % 2 ? -v : v), im: m.im.map((v, k) => (Math.floor(k / n) + k % n) % 2 ? -v : v) } : m;
  const [s11, s12, s21, s22] = [S.s11, S.s12, S.s21, S.s22].map(turned);
  return flip ? { n, s11: s22, s12: s21, s21: s12, s22: s11 } : { n, s11, s12, s21, s22 };
}
function slopeS(layer, h2, epsRef, cache3) {
  for (const { key, flip, move } of layer.like ?? []) {
    const S = cache3.get(key);
    if (S) return alike(S, flip, move);
  }
  return slopeSMatrix(layer, h2, epsRef);
}
function layerS(layer, h2, nRef, kernel, pol, cache3) {
  if (layer.tensor) return slopeS(layer, h2, nRef * nRef, cache3);
  return pol === "TE" ? layerSMatrixTE(layer, h2, nRef * nRef, kernel) : layerSMatrix(layer, h2, kernel);
}
function starPower(s, count, kernel = getKernel()) {
  if (!(Number.isInteger(count) && count >= 1)) throw new RangeError(`count must be a positive integer, got ${count}`);
  let result = null;
  let base = s;
  let k = count;
  while (k > 0) {
    if (k & 1) result = result ? kernel.starProduct(result, base) : base;
    k >>= 1;
    if (k > 0) base = kernel.starProduct(base, base);
  }
  return result;
}
function exitMedium(h2, nRef, nExit, pol) {
  const { n } = h2;
  const out = harmonicsBehind(h2, nExit);
  const weight = pol === "TE" ? (nRef / nExit) ** 2 : 1;
  const zero = () => ({ n, re: new Float64Array(n * n), im: new Float64Array(n * n) });
  const face = { n, s11: zero(), s12: zero(), s21: zero(), s22: zero() };
  for (let i = 0; i < n; i++) {
    const [ar, ai] = [h2.kzRe[i], h2.kzIm[i]];
    const [br, bi] = [weight * out.kzRe[i], weight * out.kzIm[i]];
    const [sr, si] = [ar + br, ai + bi];
    const d = sr * sr + si * si;
    const put = (m, re, im) => {
      m.re[i * n + i] = (re * sr + im * si) / d;
      m.im[i * n + i] = (im * sr - re * si) / d;
    };
    put(face.s11, ar - br, ai - bi);
    put(face.s22, br - ar, bi - ai);
    put(face.s21, 2 * ar, 2 * ai);
    put(face.s12, 2 * br, 2 * bi);
  }
  return { h: out, face, weight };
}
function slabPoint(row, rows, M2, omega, thetaRad = 0, nRef = 1, kernel = getKernel(), pol = "TM", nExit) {
  const h2 = harmonics(M2, omega, thetaRad, nRef);
  const [S, exit] = withExit(rowsS(row, rows, h2, nRef, kernel, pol), h2, nRef, nExit, kernel, pol);
  return pointOf(S, h2, omega, exit);
}
function withExit(S, h2, nRef, nExit, kernel, pol) {
  if (nExit === void 0 || nExit === nRef) return [S, null];
  const exit = exitMedium(h2, nRef, nExit, pol);
  return [kernel.starProduct(S, exit.face), exit];
}
function rowsS(row, rows, h2, nRef, kernel, pol) {
  const cache3 = /* @__PURE__ */ new Map();
  let rowS = null;
  for (const layer of row) {
    let s = cache3.get(layer.key);
    if (!s) {
      s = pol === "TE" ? layerS(layer, h2, nRef, kernel, pol, cache3) : layerSMatrix(layer, h2, kernel);
      cache3.set(layer.key, s);
    }
    rowS = rowS ? kernel.starProduct(rowS, s) : s;
  }
  return starPower(rowS, rows, kernel);
}
function pointOf(S, h2, omega, exit = null) {
  const { n, M: M2 } = h2;
  const kz0 = h2.kzRe[M2];
  let R = 0;
  let T = 0;
  const Tm = [];
  for (let i = 0; i < n; i++) {
    const w = h2.kzRe[i] / kz0;
    const r2 = S.s11.re[i * n + M2] ** 2 + S.s11.im[i * n + M2] ** 2;
    const t2 = S.s21.re[i * n + M2] ** 2 + S.s21.im[i * n + M2] ** 2;
    const wt = exit ? exit.weight * exit.h.kzRe[i] / kz0 : w;
    R += w * r2;
    T += wt * t2;
    Tm.push(wt * t2);
  }
  return { omega, R, T, Tm };
}
function diffractedOrders(h2, exit, Rm, Tm) {
  const angle = (g, i) => g.kzRe[i] > 0 ? Math.atan2(g.kx[i], g.kzRe[i]) * 180 / Math.PI : null;
  const out = [];
  for (let i = 0; i < h2.n; i++) {
    const reflectedDeg = angle(h2, i);
    const transmittedDeg = angle(exit, i);
    if (reflectedDeg !== null || transmittedDeg !== null) out.push({ m: i - h2.M, reflectedDeg, transmittedDeg, R: Rm[i], T: Tm[i] });
  }
  return out;
}
var HEX_ROW_SPACING = Math.sqrt(3) / 2;
var HEX_GK_PERIOD = Math.sqrt(3);
var HEX_GK_PLANE_SPACING = 1 / (2 * Math.sqrt(3));
function hexSlabLayout(radius, epsRod, epsBg, M2, rows, slices = 16, cut = "GM", rule = "middle") {
  if (!(Number.isInteger(rows) && rows >= 1)) throw new RangeError(`rows must be a positive integer, got ${rows}`);
  if (!(radius >= 0 && radius <= 0.5 + 1e-12)) throw new RangeError(`r/a must be in [0, 0.5] for a hexagonal slab, got ${radius}`);
  if (cut === "GK") return staggeredPlanes(radius / HEX_GK_PERIOD, epsRod, epsBg, M2, 2 * rows, slices, HEX_GK_PLANE_SPACING, HEX_GK_PERIOD, rule);
  return staggeredPlanes(radius, epsRod, epsBg, M2, rows, slices, HEX_ROW_SPACING, 1, rule);
}
function staggeredPlanes(radius, epsRod, epsBg, M2, rows, slices, h2, period, rule) {
  const e = Math.max(0, radius - h2 / 2);
  const centres = Array.from({ length: rows }, (_, j) => [j % 2 === 0 ? 0.5 : 0, e + (j + 0.5) * h2]);
  const segmentsAt = (j, u, d) => {
    const segments = [];
    for (const [dj, dz] of [[-1, u + h2], [0, u], [1, u - h2]]) {
      const row = j + dj;
      if (row < 0 || row >= rows) continue;
      const chord = rule === "outline" ? meanChord(radius, dz, d) : Math.abs(dz) >= radius ? 0 : 2 * Math.sqrt(radius * radius - dz * dz);
      if (chord > 0) segments.push({ center: row % 2 === 0 ? 0.5 : 0, width: chord });
    }
    return segments.sort((a, b) => a.center - b.center);
  };
  const layersOf = (slicesOf) => {
    const out = [];
    let last = "";
    let run = null;
    const flush = () => {
      if (!run) return;
      const { re, im } = gratingCoefficients(run.segments, epsRod, epsBg, M2);
      const inv = gratingCoefficients(run.segments, 1 / epsRod, 1 / epsBg, M2);
      out.push({ key: `hex|${last}|e${epsRod}/${epsBg}|d${run.d.toPrecision(17)}`, thickness: run.d, re, im, inv });
    };
    for (const { j, u, d } of slicesOf) {
      const segments = segmentsAt(j, u, d);
      const id = segments.map((g) => `${g.center}:${g.width.toPrecision(17)}`).join(",");
      if (run && id === last) run.d += d;
      else {
        flush();
        run = { segments, d };
        last = id;
      }
    }
    flush();
    return out;
  };
  const nCap = e > 0 ? Math.max(2, Math.ceil(slices * e / h2)) : 0;
  const outline = rule === "outline" ? outlineEdges(radius, h2, slices, nCap) : null;
  const capAt = (c2) => {
    if (outline) return [0.5 * (outline.cap[c2] + outline.cap[c2 + 1]), outline.cap[c2 + 1] - outline.cap[c2]];
    return [-h2 / 2 - e + (c2 + 0.5) * e / nCap, e / nCap];
  };
  const rowLayers = [];
  for (let j = 0; j < rows; j++) {
    const list2 = [];
    if (j === 0) for (let c2 = 0; c2 < nCap; c2++) list2.push({ j: 0, u: capAt(c2)[0], d: capAt(c2)[1] });
    if (outline) for (let k = 0; k + 1 < outline.row.length; k++) list2.push({ j, u: 0.5 * (outline.row[k] + outline.row[k + 1]), d: outline.row[k + 1] - outline.row[k] });
    else for (let k = 0; k < slices; k++) list2.push({ j, u: (2 * k + 1 - slices) * h2 / (2 * slices), d: h2 / slices });
    if (j === rows - 1) for (let c2 = 0; c2 < nCap; c2++) list2.push({ j: rows - 1, u: -capAt(nCap - 1 - c2)[0], d: capAt(nCap - 1 - c2)[1] });
    rowLayers.push(layersOf(list2));
  }
  return { ...runsOf(rowLayers), thickness: rows * h2 + 2 * e, rows: centres, period };
}
function runsOf(rowLayers) {
  const rows = rowLayers.length;
  const keyOf = (j2) => rowLayers[j2].map((l) => l.key).join(";");
  const parts = [];
  let j = 0;
  while (j < rows) {
    let k = 0;
    while (j + 2 * k + 3 < rows && keyOf(j + 2 * k + 2) === keyOf(j) && keyOf(j + 2 * k + 3) === keyOf(j + 1)) k++;
    if (k > 0) {
      parts.push({ layers: [...rowLayers[j], ...rowLayers[j + 1]], repeat: k + 1 });
      j += 2 * (k + 1);
    } else {
      parts.push({ layers: rowLayers[j], repeat: 1 });
      j += 1;
    }
  }
  const layers = rowLayers.flat();
  const starts = [];
  let z = 0;
  for (const l of layers) {
    starts.push(z);
    z += l.thickness;
  }
  return { parts, layers, starts };
}
function layoutPoint(parts, M2, omega, thetaRad = 0, nRef = 1, kernel = getKernel(), pol = "TM", nExit) {
  const h2 = harmonics(M2, omega, thetaRad, nRef);
  const [S, exit] = withExit(partsS(parts, h2, nRef, kernel, pol), h2, nRef, nExit, kernel, pol);
  return pointOf(S, h2, omega, exit);
}
function layoutOrders(parts, period, M2, omega, thetaRad = 0, nRef = 1, kernel = getKernel(), pol = "TM", nExit) {
  const h2 = harmonics(M2, omega * period, thetaRad, nRef);
  const [S, exit] = withExit(partsS(parts, h2, nRef, kernel, pol), h2, nRef, nExit, kernel, pol);
  const hOut = exit ? exit.h : h2;
  const power = (m, g, weight) => Array.from({ length: h2.n }, (_, i) => weight * g.kzRe[i] / h2.kzRe[M2] * (m.re[i * h2.n + M2] ** 2 + m.im[i * h2.n + M2] ** 2));
  return diffractedOrders(h2, hOut, power(S.s11, h2, 1), power(S.s21, hOut, exit ? exit.weight : 1));
}
function partsS(parts, h2, nRef, kernel, pol) {
  const cache3 = /* @__PURE__ */ new Map();
  let total = null;
  for (const part of parts) {
    let unit = null;
    for (const layer of part.layers) {
      let s = cache3.get(layer.key);
      if (!s) {
        s = pol === "TE" ? layerS(layer, h2, nRef, kernel, pol, cache3) : layerSMatrix(layer, h2, kernel);
        cache3.set(layer.key, s);
      }
      unit = unit ? kernel.starProduct(unit, s) : s;
    }
    const S = starPower(unit, part.repeat, kernel);
    total = total ? kernel.starProduct(total, S) : S;
  }
  return total;
}
function hexPoint(layout, M2, omega, thetaRad = 0, nRef = 1, kernel = getKernel(), pol = "TM", nExit) {
  if (layout.period === 1) return layoutPoint(layout.parts, M2, omega, thetaRad, nRef, kernel, pol, nExit);
  return { ...layoutPoint(layout.parts, M2, omega * layout.period, thetaRad, nRef, kernel, pol, nExit), omega };
}

// ../../packages/engine/src/slab-shapes.ts
function rowsOf(s, cut) {
  if (s.lattice === "square") return { period: 1, h: 1, shift: 0, planes: 1, members: [[0, 0]] };
  const gk = cut === "GK";
  const period = gk ? HEX_GK_PERIOD : 1;
  const members = s.arrangement === "honeycomb" ? gk ? [[-0.5 / Math.sqrt(3), 0], [0.5 / Math.sqrt(3), 0]] : [[-0.25, -0.25 / Math.sqrt(3)], [0.25, 0.25 / Math.sqrt(3)]] : rodCentres(s).map(([x, y]) => gk ? [y, x] : [x, y]);
  return { period, h: (gk ? 0.5 : HEX_ROW_SPACING) / period, shift: 0.5, planes: gk ? 2 : 1, members: members.map(([x, z]) => [x / period, z / period]) };
}
var tidy = (x) => Math.round(x * 1e12) / 1e12;
var EPS = 1e-9;
var turn = (u, r) => Math.acos(Math.max(-1, Math.min(1, -u / r))) / Math.PI;
function edgesBetween(a, b, stops, f, n) {
  const at = [a, ...stops.filter((z) => z > a + EPS && z < b - EPS).sort((x, y) => x - y).filter((z, i, all) => i === 0 || z - all[i - 1] > EPS), b];
  const out = [a];
  for (let i = 0; i + 1 < at.length; i++) {
    const [f0, f1] = [f(at[i]), f(at[i + 1])];
    const count = Math.max(1, Math.round(n * (f1 - f0)));
    for (let k = 1; k < count; k++) {
      let [lo, hi] = [at[i], at[i + 1]];
      for (let it = 0; it < 60; it++) {
        const mid = 0.5 * (lo + hi);
        if (f(mid) < f0 + (f1 - f0) * k / count) lo = mid;
        else hi = mid;
      }
      out.push(0.5 * (lo + hi));
    }
    out.push(at[i + 1]);
  }
  return out;
}
function shapedLayout(s, M2, rows, slices = 16, cut = "GM") {
  if (!(Number.isInteger(rows) && rows >= 1)) throw new RangeError(`rows must be a positive integer, got ${rows}`);
  const { period, h: h2, shift, planes, members } = rowsOf(s, cut);
  const count = rows * planes;
  const r = s.radius / period;
  const core = s.shape === "ring" ? r * (s.inner ?? 0) : 0;
  const square = s.shape === "square";
  const reach2 = Math.max(...members.map(([, dz]) => Math.abs(dz))) + r;
  const e = Math.max(0, tidy(reach2 - h2 / 2));
  const near2 = Math.ceil(reach2 / h2 + 0.5);
  const xOf = (j) => j % 2 === 0 ? 0.5 : 0.5 - shift;
  const around2 = (j, all = false) => Array.from({ length: 2 * near2 + 1 }, (_, k) => j - near2 + k).filter((i) => all || i >= 0 && i < count).flatMap((i) => members.map(([, dz]) => (i - j) * h2 + dz));
  const stops = (zs) => zs.flatMap((z) => core > 0 ? [z - r, z - core, z + core, z + r] : [z - r, z + r]);
  const passed2 = (zs) => (u) => square || r <= 0 ? 0 : zs.reduce((sum, z) => sum + turn(u - z, r) + (core > 0 ? turn(u - z, core) : 0), 0);
  const inRow = around2(0, true);
  const whole = passed2(inRow)(h2 / 2) - passed2(inRow)(-h2 / 2);
  const density = whole > 0 ? slices * (core > 0 ? 1.5 : 1) / whole : 0;
  const left = edgesBetween(-h2 / 2, 0, stops(inRow), passed2(inRow), density);
  const squareEdge = square ? left.slice(0, -1) : left;
  const rowEdges = [...squareEdge, ...squareEdge.map((z) => -z).reverse()].filter((z, i, all) => i === 0 || z - all[i - 1] > EPS);
  const first = around2(0);
  const capEdges = e > 0 ? edgesBetween(-h2 / 2 - e, -h2 / 2, stops(first), passed2(first), density) : [];
  const width2 = (radius, z, d) => square ? Math.abs(z) < radius ? 2 * radius : 0 : meanChord(radius, z, d);
  const layer = (j, a, b) => {
    const [z, d] = [0.5 * (a + b), tidy(b - a)];
    const segments = [];
    for (let i = Math.max(0, j - near2); i <= Math.min(count - 1, j + near2); i++) {
      for (const [dx, dz] of members) {
        const at = z - (i - j) * h2 - dz;
        const [outer, inner2] = [tidy(width2(r, at, b - a)), core > 0 ? tidy(width2(core, at, b - a)) : 0];
        if (outer <= 0) continue;
        const x = xOf(i) + dx;
        const put = (center, w) => segments.push({ center: tidy((center % 1 + 1) % 1) % 1, width: w });
        if (inner2 <= 0) put(x, outer);
        else for (const side of [-1, 1]) put(x + side * (outer + inner2) / 4, tidy((outer - inner2) / 2));
      }
    }
    segments.sort((p, q2) => p.center - q2.center);
    return {
      key: `shape|${segments.map((g) => `${g.center}:${g.width}`).join(",")}|e${s.epsIn}/${s.epsOut}|d${d}`,
      thickness: b - a,
      ...gratingCoefficients(segments, s.epsIn, s.epsOut, M2),
      inv: gratingCoefficients(segments, 1 / s.epsIn, 1 / s.epsOut, M2)
    };
  };
  const through3 = (j, edges) => edges.slice(1).map((b, i) => layer(j, edges[i], b));
  const rowLayers = Array.from({ length: count }, (_, j) => [
    ...j === 0 ? through3(j, capEdges) : [],
    ...through3(j, rowEdges),
    ...j === count - 1 ? through3(j, capEdges.map((z) => -z).reverse()) : []
  ]);
  const middle = (j) => e + (j + 0.5) * h2;
  return {
    ...runsOf(rowLayers),
    thickness: count * h2 + 2 * e,
    period,
    perRow: rowEdges.length - 1,
    rows: Array.from({ length: count }, (_, j) => members.map(([dx, dz]) => [tidy(((xOf(j) + dx) % 1 + 1) % 1) % 1, middle(j) + dz])).flat(),
    middles: Array.from({ length: rows }, (_, j) => Array.from({ length: planes }, (__, p) => middle(j * planes + p)))
  };
}

// ../../packages/engine/src/slab-curved.ts
var SAMPLES = 1024;
var EPS2 = 1e-9;
var GAUSS = Math.sqrt(3) / 6;
var [MOST, LEAST] = [0.25 + GAUSS, 0.25 - GAUSS];
var combine = (a, wa, b, wb) => ({ re: a.re.map((v, i) => wa * v + wb * b.re[i]), im: a.im.map((v, i) => wa * v + wb * b.im[i]) });
var toeplitz2 = ({ re, im }, M2) => {
  const n = 2 * M2 + 1;
  const at = (v) => Float64Array.from({ length: n * n }, (_, k) => v[Math.floor(k / n) - k % n + 2 * M2]);
  return { re: at(re), im: at(im) };
};
var inverse = (a, n) => {
  const one = new Float64Array(n * n);
  for (let i = 0; i < n; i++) one[i * n + i] = 1;
  return csolve(a.re, a.im, one, new Float64Array(n * n), n, n);
};
var times = (a, b, n) => cmul(a.re, a.im, b.re, b.im, n, n, n);
function directions(rods, r, core, M2) {
  const size2 = 4 * M2 + 1;
  const [c2, s] = [0, 1].map(() => ({ re: new Float64Array(size2), im: new Float64Array(size2) }));
  for (let i = 0; i < SAMPLES; i++) {
    const x = (i + 0.5) / SAMPLES;
    let [d2, dx, dz] = [Infinity, 0, 0];
    for (const rod of rods) {
      const u = x - rod.x - Math.round(x - rod.x);
      const v = u * u + rod.z * rod.z;
      if (v < d2) [d2, dx, dz] = [v, u, -rod.z];
    }
    const inside = d2 < core * core ? core : d2 < r * r && core === 0 ? r : 0;
    const over2 = 1 / (SAMPLES * (inside > 0 ? inside * inside : d2));
    const [a, b] = [(dx * dx - dz * dz) * over2, 2 * dx * dz * over2];
    for (let m = 0; m <= 2 * M2; m++) {
      const [co, si] = [Math.cos(2 * Math.PI * m * x), -Math.sin(2 * Math.PI * m * x)];
      c2.re[2 * M2 + m] += a * co;
      c2.im[2 * M2 + m] += a * si;
      s.re[2 * M2 + m] += b * co;
      s.im[2 * M2 + m] += b * si;
    }
  }
  for (const f of [c2, s]) for (let m = 1; m <= 2 * M2; m++) {
    f.re[2 * M2 - m] = f.re[2 * M2 + m];
    f.im[2 * M2 - m] = -f.im[2 * M2 + m];
  }
  return [toeplitz2(c2, M2), toeplitz2(s, M2)];
}
function matricesAt(rods, r, core, epsIn, epsOut, M2) {
  const n = 2 * M2 + 1;
  const segments = [];
  for (const { x, z, there } of rods) {
    if (!there || Math.abs(z) >= r) continue;
    const outer = 2 * Math.sqrt((r - z) * (r + z));
    const inner2 = Math.abs(z) < core ? 2 * Math.sqrt((core - z) * (core + z)) : 0;
    if (inner2 === 0) segments.push({ center: x, width: outer });
    else for (const side of [-1, 1]) segments.push({ center: x + side * (outer + inner2) / 4, width: (outer - inner2) / 2 });
  }
  const E = toeplitz2(gratingCoefficients(segments, epsIn, epsOut, M2), M2);
  const D = combine(E, 1, inverse(toeplitz2(gratingCoefficients(segments, 1 / epsIn, 1 / epsOut, M2), M2), n), -1);
  const [c2, s] = directions(rods, r, core, M2);
  const joined = (F) => combine(times(D, F, n), 0.5, times(F, D, n), 0.5);
  const [Dc, Ds] = [joined(c2), joined(s)];
  const mean2 = combine(E, 1, D, -0.5);
  const xz = combine(Ds, -0.5, Ds, 0);
  const U2 = inverse(combine(mean2, 1, Dc, 0.5), n);
  const X2 = times(U2, xz, n);
  return { U: U2, X: X2, Q: combine(combine(mean2, 1, Dc, -0.5), 1, times(xz, X2, n), -1) };
}
var curves = (s) => s.shape !== "square" && s.shape !== "triangle";
function curvedLayout(s, M2, rows, slices = 16, cut = "GM") {
  if (!curves(s)) return shapedLayout(s, M2, rows, slices, cut);
  if (!(Number.isInteger(rows) && rows >= 1)) throw new RangeError(`rows must be a positive integer, got ${rows}`);
  const { period, h: h2, shift, planes, members } = rowsOf(s, cut);
  const count = rows * planes;
  const r = s.radius / period;
  const core = s.shape === "ring" ? r * (s.inner ?? 0) : 0;
  const reach2 = Math.max(...members.map(([, dz]) => Math.abs(dz))) + r;
  const e = Math.max(0, tidy(reach2 - h2 / 2));
  const near2 = Math.ceil(reach2 / h2 + 0.5) + 1;
  const xOf = (j, dx) => tidy((((j % 2 === 0 ? 0.5 : 0.5 - shift) + dx) % 1 + 1) % 1) % 1;
  const offsets = Array.from({ length: 2 * near2 + 1 }, (_, k) => k - near2);
  const middles = offsets.flatMap((i) => members.map(([, dz]) => i * h2 + dz));
  const radii = core > 0 ? [r, core] : [r];
  const turned = (a, b) => middles.reduce((sum, z) => sum + radii.reduce((t, q2) => {
    const at = (u) => Math.acos(Math.max(-1, Math.min(1, (z - u) / q2))) / Math.PI;
    return t + (q2 > 0 ? at(b) - at(a) : 0);
  }, 0), 0);
  const perTurn = slices / 2 * (core > 0 ? 1.5 : 1) / Math.max(turned(-h2 / 2, h2 / 2), EPS2);
  const seenFrom = (j, u) => offsets.flatMap((i) => members.map(([dx, dz]) => ({ x: xOf(j + i, dx), z: tidy(i * h2 + dz - u), there: j + i >= 0 && j + i < count })));
  const name2 = (rods, flip, move) => rods.filter((q2) => Math.abs(q2.z) < h2 * near2).map((q2) => `${move ? tidy((q2.x + 0.5) % 1) % 1 : q2.x}:${flip ? tidy(-q2.z) : q2.z}:${q2.there || Math.abs(q2.z) >= r ? 1 : 0}`).sort().join(",").replace(/:-0:/g, ":0:");
  const step = (j, [a, b], nodes) => {
    const at = nodes.map(({ u }) => seenFrom(j, u));
    const layerOf2 = (which) => {
      const share = nodes.map(({ w }, i) => (i === which ? MOST : LEAST) * w);
      const scale = (b - a) / (nodes[0].w + nodes[1].w);
      const thickness = tidy(2 * (share[0] + share[1]) * scale);
      const weight = share.map((v) => v / (share[0] + share[1]));
      const key = (flip, move) => {
        const parts = at.map((rods, i) => `${weight[i].toFixed(10)}@${name2(rods, flip, move)}`);
        return `curved|${(flip ? parts.reverse() : parts).join("|")}|r${tidy(r)}/${tidy(core)}|e${s.epsIn}/${s.epsOut}|d${thickness}`;
      };
      const self = key(false, false);
      return {
        key: self,
        thickness,
        ...EMPTY,
        like: [[true, false], [false, true], [true, true]].map(([flip, move]) => ({ key: key(flip, move), flip, move })).filter((l) => l.key !== self),
        tensor: () => made.get(self) ?? keep(made, self, (() => {
          const [p, q2] = at.map((rods) => {
            const id = `${name2(rods, false, false)}|${M2}`;
            return depth.get(id) ?? keep(depth, id, matricesAt(rods, r, core, s.epsIn, s.epsOut, M2));
          });
          return { U: combine(p.U, weight[0], q2.U, weight[1]), X: combine(p.X, weight[0], q2.X, weight[1]), Q: combine(p.Q, weight[0], q2.Q, weight[1]) };
        })())
      };
    };
    return [layerOf2(0), layerOf2(1)];
  };
  const [made, depth] = [/* @__PURE__ */ new Map(), /* @__PURE__ */ new Map()];
  const through3 = (j, from, to) => {
    const there = offsets.filter((i) => j + i >= 0 && j + i < count).flatMap((i) => members.map(([, dz]) => i * h2 + dz));
    const stops = [from, ...there.flatMap((z) => radii.flatMap((q2) => [z - q2, z + q2])).filter((z) => z > from + EPS2 && z < to - EPS2), to].sort((p, q2) => p - q2).filter((z, i, all) => i === 0 || z - all[i - 1] > EPS2);
    return stops.slice(1).flatMap((b, i) => {
      const a = stops[i];
      if (!there.some((z) => Math.abs(z - (a + b) / 2) < r)) {
        const d = tidy(b - a);
        return [{ key: `space|e${s.epsOut}|d${d}`, thickness: b - a, ...gratingCoefficients([], s.epsIn, s.epsOut, M2), inv: gratingCoefficients([], 1 / s.epsIn, 1 / s.epsOut, M2) }];
      }
      const n = Math.max(1, Math.round(perTurn * turned(a, b)));
      const [mid, half2] = [(a + b) / 2, (b - a) / 2];
      return Array.from({ length: n }, (_, k) => {
        const angle = (t) => Math.PI * (k + t) / n;
        const nodes = [0.5 - GAUSS, 0.5 + GAUSS].map((t) => ({ u: mid - half2 * Math.cos(angle(t)), w: half2 * Math.sin(angle(t)) }));
        return step(j, [mid - half2 * Math.cos(angle(0)), mid - half2 * Math.cos(angle(1))], nodes);
      }).flat();
    });
  };
  const rowLayers = Array.from({ length: count }, (_, j) => through3(j, -h2 / 2 - (j === 0 ? e : 0), h2 / 2 + (j === count - 1 ? e : 0)));
  const middle = (j) => e + (j + 0.5) * h2;
  const perRow = through3(Math.floor(count / 2), -h2 / 2, h2 / 2).length;
  return {
    ...runsOf(rowLayers),
    thickness: count * h2 + 2 * e,
    period,
    perRow,
    rows: Array.from({ length: count }, (_, j) => members.map(([dx, dz]) => [xOf(j, dx), middle(j) + dz])).flat(),
    middles: Array.from({ length: rows }, (_, j) => Array.from({ length: planes }, (__, p) => middle(j * planes + p)))
  };
}
var EMPTY = { re: new Float64Array(0), im: new Float64Array(0) };
function keep(map, key, value) {
  map.set(key, value);
  return value;
}

// ../../packages/engine/src/item.ts
var direct = (_key, compute) => compute();

// ../../packages/engine/src/isofreq.ts
var SQ2 = Math.SQRT1_2;
var U = [SQ2, SQ2];
var V = [SQ2, -SQ2];
var GAMMA_M = Math.PI * Math.SQRT2;
function bandAt(eps, k, pol, band, kernel = getKernel()) {
  return frequenciesAt(eps, k, pol, band + 1, kernel)[band];
}
function curvatureAlongGM(eps, pol, band, opts = {}, kernel = getKernel()) {
  if (eps.lattice.kind !== "square") throw new RangeError("curvature along \u0393\u2013M is defined for the square lattice");
  const n = opts.n ?? 47;
  const d = opts.d ?? 0.02;
  const from = opts.from ?? 0.04;
  const to = opts.to ?? 0.96;
  const out = { sOverGM: [], omega: [], omegaPar: [], omegaPerp2: [], omegaPar2: [], D: [] };
  for (let i = 0; i < n; i++) {
    const frac = n === 1 ? from : from + (to - from) * i / (n - 1);
    const s = frac * GAMMA_M;
    const c2 = [s * U[0], s * U[1]];
    const at = (du, dv) => bandAt(eps, [c2[0] + du * U[0] + dv * V[0], c2[1] + du * U[1] + dv * V[1]], pol, band, kernel);
    const w0 = at(0, 0);
    const wp = at(d, 0);
    const wm = at(-d, 0);
    const wtp = at(0, d);
    const wtm = at(0, -d);
    const par = (wp - wm) / (2 * d);
    const perp2 = (wtp - 2 * w0 + wtm) / (d * d);
    out.sOverGM.push(frac);
    out.omega.push(w0);
    out.omegaPar.push(par);
    out.omegaPerp2.push(perp2);
    out.omegaPar2.push((wp - 2 * w0 + wm) / (d * d));
    out.D.push(perp2 / par);
  }
  return out;
}
function selfCollimationPoints(c2) {
  const out = [];
  for (let i = 0; i < c2.sOverGM.length - 1; i++) {
    const y0 = c2.omegaPerp2[i];
    const y1 = c2.omegaPerp2[i + 1];
    if (y0 * y1 < 0) {
      const t = y0 / (y0 - y1);
      const s = c2.sOverGM[i] + t * (c2.sOverGM[i + 1] - c2.sOverGM[i]);
      const omega = c2.omega[i] + t * (c2.omega[i + 1] - c2.omega[i]);
      let j = 0;
      c2.sOverGM.forEach((x, k) => {
        if (Math.abs(x - s) < Math.abs(c2.sOverGM[j] - s)) j = k;
      });
      out.push({ sOverGM: s, omega, omegaPar: c2.omegaPar[j], groupVelocity: 2 * Math.PI * c2.omegaPar[j] });
    }
  }
  return out;
}
function contourFlatness(eps, pol, band, omega0, tmax = 1, nt = 11, kernel = getKernel()) {
  const t = [];
  const kPar = [];
  for (let i = 0; i < nt; i++) {
    const ti = nt === 1 ? 0 : tmax * i / (nt - 1);
    const f = (s) => bandAt(eps, [s * U[0] + ti * V[0], s * U[1] + ti * V[1]], pol, band, kernel) - omega0;
    const lo = 0.02 * GAMMA_M;
    const hi = 0.98 * GAMMA_M;
    let a = lo;
    let b = hi;
    let fa;
    let fb;
    const prevRoot = kPar.length ? kPar[kPar.length - 1] : NaN;
    const local = Number.isNaN(prevRoot) ? null : [Math.max(lo, prevRoot - 0.01 * GAMMA_M), Math.min(hi, prevRoot + 0.03 * GAMMA_M)];
    if (local) {
      a = local[0];
      b = local[1];
      fa = f(a);
      fb = f(b);
      if (fa * fb > 0) {
        a = lo;
        b = hi;
        fa = f(a);
        fb = f(b);
      }
    } else {
      fa = f(a);
      fb = f(b);
    }
    let root2;
    if (fa * fb > 0) {
      root2 = Math.abs(fa) < Math.abs(fb) ? a : b;
    } else {
      let side = 0;
      root2 = a;
      let prev = Infinity;
      for (let it = 0; it < 100; it++) {
        const c2 = (a * fb - b * fa) / (fb - fa);
        if (Math.abs(c2 - prev) < 1e-12) {
          root2 = c2;
          break;
        }
        prev = c2;
        const fc = f(c2);
        root2 = c2;
        if (fc === 0) break;
        if (fc * fb > 0) {
          b = c2;
          fb = fc;
          if (side === -1) fa /= 2;
          side = -1;
        } else {
          a = c2;
          fa = fc;
          if (side === 1) fb /= 2;
          side = 1;
        }
        if (Math.abs(b - a) < 1e-12) break;
      }
    }
    t.push(ti);
    kPar.push(root2);
  }
  const kParOverGM = kPar.map((k) => k / GAMMA_M);
  let flat = 0;
  t.forEach((ti, i) => {
    if (Math.abs(kPar[i] - kPar[0]) / GAMMA_M < 0.01) flat = Math.max(flat, ti);
  });
  return { t, kPar, kParOverGM, flatHalfWidth: flat };
}
function pointGroup(kind) {
  const ops = [];
  const n = kind === "square" ? 4 : 6;
  for (let j = 0; j < n; j++) {
    const th = 2 * Math.PI * j / n;
    const c2 = Math.cos(th);
    const s = Math.sin(th);
    ops.push([c2, -s, s, c2]);
    ops.push([c2, s, s, -c2]);
  }
  return ops;
}
function foldToZone(kind, k) {
  const L = lattice(kind);
  let best = k;
  let bestN = Math.hypot(k[0], k[1]);
  for (let m = -2; m <= 2; m++) {
    for (let n = -2; n <= 2; n++) {
      const q2 = [k[0] - m * L.b1[0] - n * L.b2[0], k[1] - m * L.b1[1] - n * L.b2[1]];
      const nq = Math.hypot(q2[0], q2[1]);
      if (nq < bestN - 1e-12) {
        best = q2;
        bestN = nq;
      }
    }
  }
  return best;
}
function inZone(kind, k) {
  const f = foldToZone(kind, k);
  return Math.abs(f[0] - k[0]) < 1e-9 && Math.abs(f[1] - k[1]) < 1e-9;
}
function wedgeKey(kind, k) {
  const f = foldToZone(kind, k);
  let bestK = f;
  let bestScore = -Infinity;
  for (const [a, b, c2, d] of pointGroup(kind)) {
    const q2 = [a * f[0] + b * f[1], c2 * f[0] + d * f[1]];
    const inWedge = kind === "square" ? q2[1] >= -1e-12 && q2[0] >= q2[1] - 1e-12 : q2[0] >= -1e-12 && q2[1] >= Math.sqrt(3) * q2[0] - 1e-12;
    if (!inWedge) continue;
    const score = kind === "square" ? q2[0] * 1e6 + q2[1] : q2[1] * 1e6 + q2[0];
    if (score > bestScore) {
      bestScore = score;
      bestK = q2;
    }
  }
  const r = (x) => (Math.abs(x) < 5e-10 ? 0 : x).toFixed(9);
  return { key: `${r(bestK[0])},${r(bestK[1])}`, k: bestK };
}
function isofreqGrid(kind, nk = 41) {
  const L = lattice(kind);
  const kmaxX = kind === "square" ? Math.PI : 4 * Math.PI / 3;
  const kmaxY = kind === "square" ? Math.PI : Math.hypot(L.b2[0], L.b2[1]) / 2;
  const kx = Array.from({ length: nk }, (_, i) => -kmaxX + 2 * kmaxX * i / (nk - 1));
  const ky = Array.from({ length: nk }, (_, i) => -kmaxY + 2 * kmaxY * i / (nk - 1));
  const keys = [];
  const wedge = /* @__PURE__ */ new Map();
  for (let iy = 0; iy < nk; iy++) {
    for (let ix = 0; ix < nk; ix++) {
      const k = [kx[ix], ky[iy]];
      if (!inZone(kind, k)) {
        keys.push("");
        continue;
      }
      const w = wedgeKey(kind, k);
      keys.push(w.key);
      if (!wedge.has(w.key)) wedge.set(w.key, w.k);
    }
  }
  return { kx, ky, keys, wedge };
}
function* isofreqStream(req, kernel = getKernel(), item = direct) {
  const nk = req.nk ?? 41;
  const nb = req.nBands ?? 2;
  const eps = inverseEpsilon(req.structure, req.M);
  const { kx, ky, keys, wedge } = isofreqGrid(req.structure.lattice, nk);
  const values = /* @__PURE__ */ new Map();
  let done = 0;
  for (const [key, k] of wedge) {
    const f = item(`k${done}`, () => Array.from(frequenciesAt(eps, k, req.polarisation, nb, kernel)));
    values.set(key, f);
    done++;
    yield { done, total: wedge.size, k, frequencies: f };
  }
  const bands = Array.from({ length: nb }, (_, b) => keys.map((key) => key ? values.get(key)[b] : NaN));
  return { nk, kx, ky, bands, solved: wedge.size };
}
function traceContour(kx, ky, values, level2) {
  const nx = kx.length;
  const ny = ky.length;
  const segs = [];
  const v = (ix, iy) => values[iy * nx + ix];
  const lerp = (a, b, fa, fb) => a + (level2 - fa) / (fb - fa) * (b - a);
  for (let iy = 0; iy < ny - 1; iy++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const f00 = v(ix, iy), f10 = v(ix + 1, iy), f11 = v(ix + 1, iy + 1), f01 = v(ix, iy + 1);
      if ([f00, f10, f11, f01].some(Number.isNaN)) continue;
      const x0 = kx[ix], x1 = kx[ix + 1], y0 = ky[iy], y1 = ky[iy + 1];
      const pts = [];
      if (f00 < level2 !== f10 < level2) pts.push([lerp(x0, x1, f00, f10), y0]);
      if (f10 < level2 !== f11 < level2) pts.push([x1, lerp(y0, y1, f10, f11)]);
      if (f01 < level2 !== f11 < level2) pts.push([lerp(x0, x1, f01, f11), y1]);
      if (f00 < level2 !== f01 < level2) pts.push([x0, lerp(y0, y1, f00, f01)]);
      if (pts.length === 2) segs.push([pts[0], pts[1]]);
      else if (pts.length === 4) {
        const centre = (f00 + f10 + f11 + f01) / 4;
        if (centre < level2 === f00 < level2) {
          segs.push([pts[0], pts[1]], [pts[2], pts[3]]);
        } else {
          segs.push([pts[0], pts[3]], [pts[1], pts[2]]);
        }
      }
    }
  }
  return segs;
}

// ../../packages/engine/src/hash.ts
function canonicalJson(value) {
  if (value === null || value === void 0) return "null";
  if (typeof value === "number") return Number.isFinite(value) ? JSON.stringify(value) : JSON.stringify(String(value));
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (ArrayBuffer.isView(value)) return canonicalJson(Array.from(value));
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v)).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value).filter(([, v]) => v !== void 0 && typeof v !== "function").sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  throw new TypeError(`cannot serialise ${typeof value}`);
}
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
function sha256Bytes(data) {
  const h2 = new Uint32Array([1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225]);
  const len = data.length;
  const total = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(data);
  buf[len] = 128;
  const bits = len * 8;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 2 ** 32));
  dv.setUint32(total - 4, bits >>> 0);
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + 4 * i);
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
    h2[0] += a;
    h2[1] += b;
    h2[2] += c2;
    h2[3] += d;
    h2[4] += e;
    h2[5] += f;
    h2[6] += g;
    h2[7] += hh;
  }
  return Array.from(h2, (x) => x.toString(16).padStart(8, "0")).join("");
}
var sha256 = (text) => sha256Bytes(new TextEncoder().encode(text));
var hashOf = (value) => sha256(canonicalJson(value));
function base64urlEncode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ../../packages/engine/src/trust.ts
function level(value, green, amber) {
  if (!Number.isFinite(value)) return "red";
  return value < green ? "green" : value < amber ? "amber" : "red";
}
var sci = (x) => x === 0 ? "0" : x.toExponential(1);
function fillFactorRow(s) {
  if (!isPlain(s)) {
    const F2 = fillFactor(s);
    const touch = touchingRadius(s);
    return {
      id: "pwe-fill",
      label: "Fill factor F",
      value: F2,
      display: F2.toFixed(3),
      level: s.radius > touch + 1e-12 ? "red" : s.radius > 0.99 * touch ? "amber" : "green",
      detail: `green until the inclusions nearly touch, at r = ${touch.toFixed(3)}a (${s.lattice}); refused when they overlap`
    };
  }
  const F = fillFraction(lattice(s.lattice), s.radius);
  const greenBelow = s.lattice === "square" ? 0.78 : 0.9;
  const lvl = s.radius > 0.5 + 1e-12 ? "red" : F < greenBelow ? "green" : "amber";
  return {
    id: "pwe-fill",
    label: "Fill factor F",
    value: F,
    display: F.toFixed(3),
    level: lvl,
    detail: lvl === "red" ? "inclusions overlap (r > a/2): refused" : `green below ${greenBelow} (${s.lattice}); amber when the inclusions touch (r = a/2)`
  };
}
function structureProblem(s) {
  if (!(s.radius >= 0)) return "the radius must be \u2265 0";
  if (s.radius > 0.5 + 1e-12) return "the inclusions overlap (r > a/2)";
  if (s.radius > touchingRadius(s) + 1e-12) return `the inclusions overlap (r > ${touchingRadius(s).toFixed(3)}a)`;
  if (!(s.epsIn > 0 && s.epsOut > 0)) return "permittivities must be positive";
  return null;
}
function roundProblem(s) {
  return structureProblem(s) ?? (isPlain(s) ? null : "sheets and defects take one round rod or hole per cell");
}
function slabProblem(s) {
  return structureProblem(s) ?? (s.shape === "triangle" ? "slabs do not take triangular rods or holes" : null);
}
function gammaZeroRow(lowestEigenvalue) {
  const v = Math.abs(lowestEigenvalue);
  return {
    id: "pwe-gamma",
    label: "Lowest eigenvalue at \u0393",
    value: v,
    display: sci(v),
    level: level(v, 1e-10, 1e-6),
    detail: "must be 0 (the uniform field); green below 1e-10, amber below 1e-6"
  };
}
function gapRuleRow(hidden) {
  return {
    id: "pwe-gap-rule",
    label: "Gaps narrower than 1e-3",
    value: hidden,
    display: hidden === 0 ? "none" : `${hidden} hidden`,
    level: "info",
    detail: "a band separation below 1e-3 \xB7 \u03C9 is a degeneracy, not a gap, and is not shown as one"
  };
}
function bandEdges(bands) {
  const col = (j) => bands.map((r) => r[j]);
  return [Math.max(...col(0)), Math.min(...col(1)), Math.max(...col(1)), Math.min(...col(2))];
}
function pweConvergenceRow(edges, edgesMore, M2) {
  if (!edges || !edgesMore) {
    return {
      id: "pwe-conv",
      label: `Band edges, M \u2192 M + 3`,
      value: null,
      display: "not run",
      level: "info",
      detail: "press \u201CCheck convergence\u201D to rerun with M + 3"
    };
  }
  const v = Math.max(...edges.map((e, i) => Math.abs(edgesMore[i] - e) / Math.abs(edgesMore[i])));
  return {
    id: "pwe-conv",
    label: `Band edges, M = ${M2} \u2192 ${M2 + 3}`,
    value: v,
    display: sci(v),
    level: level(v, 1e-3, 0.01),
    detail: "largest relative change of the 4 lowest band edges; green below 1e-3, amber below 1e-2"
  };
}
function energyRow(points) {
  const v = points.reduce((m, p) => Math.max(m, Math.abs(p.R + p.T - 1)), 0);
  return {
    id: "rcwa-energy",
    label: "R + T \u2212 1",
    value: v,
    display: sci(v),
    level: level(v, 1e-10, 1e-6),
    detail: "energy conservation of the lossless slab, max over the spectrum; green below 1e-10, amber below 1e-6"
  };
}
var moreSlicesThan = (slices) => Math.max(32, 2 * slices);
var relativeChange = (t, tMore) => Math.max(...t.map((x, i) => x === tMore[i] ? 0 : Math.abs(tMore[i] - x) / Math.abs(tMore[i])));
function slicesRow(t, tMore, slices = 16, curved = false) {
  const more = moreSlicesThan(slices);
  const label = `T, ${slices} \u2192 ${more} slices`;
  if (!t || !tMore) {
    return {
      id: "rcwa-slices",
      label,
      value: null,
      display: "not run",
      level: "info",
      detail: `press \u201CCheck convergence\u201D to rerun three frequencies with ${more} slices per row`
    };
  }
  const v = relativeChange(t, tMore);
  return {
    id: "rcwa-slices",
    label,
    value: v,
    display: `${(100 * v).toFixed(2)} %`,
    level: level(v, 0.02, 0.1),
    detail: `${curved ? "error of the slices" : "staircase error"}: largest relative change of T at three frequencies; green below 2 %, amber below 10 %`
  };
}
function harmonicsRow(t, tMore, M2) {
  if (!t || !tMore) {
    return {
      id: "rcwa-harmonics",
      label: "T, M \u2192 M + 4",
      value: null,
      display: "not run",
      level: "info",
      detail: "press \u201CCheck convergence\u201D to rerun three frequencies with M + 4 harmonics"
    };
  }
  const v = relativeChange(t, tMore);
  return {
    id: "rcwa-harmonics",
    label: `T, M = ${M2} \u2192 ${M2 + 4}`,
    value: v,
    display: sci(v),
    level: level(v, 1e-3, 0.01),
    detail: "truncation error: largest relative change of T at three frequencies; green below 1e-3, amber below 1e-2"
  };
}
function stairsRow(s, pol) {
  if (isPlain(s) || s.shape === "square" || pol === "TM") return [];
  return [{
    id: "rcwa-stairs",
    label: "Frequencies in TE",
    value: 0.01,
    display: "about 1 %",
    level: "amber",
    detail: "slices with straight sides stand for round outlines, which E crosses in TE. Against MPB the five lowest bands of these shapes are off by about 1 % on average and by 2.4 % at worst, and more slices do not help; TM has no such error"
  }];
}
function couplingRow(f) {
  return {
    id: "par-f",
    label: "Coupling f",
    value: f,
    display: f.toPrecision(3),
    level: level(f, 0.06, 0.6),
    detail: "paraxial validity against full-wave RCWA (SPEC \xA73.10): green below 0.06, amber below 0.6, red above: outside the validated range"
  };
}
function ordersKeptRow({ nl = 3, moved }) {
  if (nl <= 3) return null;
  return {
    id: "par-orders-kept",
    label: "Orders kept",
    value: nl,
    display: `\u2212${nl} to ${nl}`,
    level: "green",
    detail: `light reaches further than the usual orders \u22123 to 3 in so strong a filter, so the model took more by itself${moved === void 0 ? "" : `. That moved T0 by up to ${moved.toPrecision(2)}`}`
  };
}
function outerOrdersRow(outer, nl = 3) {
  if (outer === void 0) return null;
  return {
    id: "par-orders",
    label: "Light in the outermost orders",
    value: outer,
    display: `${(100 * outer).toPrecision(2)} %`,
    level: outer < 0.03 ? "amber" : "red",
    detail: `the model keeps the orders \u2212${nl} to ${nl}. This much light in the outermost of them says that more would take part, so T0 is ${outer < 0.03 ? "good only to about 0.03" : "not reliable: often off by 0.02 to 0.2, at worst by 0.9"}. Use a weaker modulation, or compare with the RCWA cross-check of the app, which keeps 17 orders`
  };
}
function obliquityRow(kxOverK) {
  return {
    id: "par-kx",
    label: "Largest |k\u2093|/k",
    value: kxOverK,
    display: kxOverK.toFixed(3),
    level: level(kxOverK, 0.2, 0.4),
    detail: "steepest wave on the angular grid; the paraxial equation assumes |k\u2093| \u226A k: green below 0.2, amber below 0.4"
  };
}
function resonanceRangeRow(band, Kmax) {
  if (band[1] <= Kmax) return null;
  const whole = band[0] > Kmax;
  return {
    id: "par-res",
    label: whole ? "Resonance beyond the paraxial range" : "Resonance partly beyond the paraxial range",
    value: band[0],
    display: `K ${band[0].toFixed(3)}${band[1] > band[0] ? `\u2013${band[1].toFixed(3)}` : ""} > ${Kmax.toFixed(3)}`,
    level: whole ? "red" : "amber",
    detail: `the resonance |Q\u2225 \u2212 1|/2 ${whole ? "lies" : "partly lies"} beyond the angular grid, which stops where |k\u2093|/k = 0.35 (K = ${Kmax.toFixed(3)}): the paraxial model does not hold there, and ${whole ? "the curve shows no dip" : "part of the rejected band is not on the curve"} (SPEC \xA72.7)`
  };
}
function beamBandRow(band, Kgrid) {
  if (band[1] <= Kgrid) return null;
  const whole = band[0] >= Kgrid;
  return {
    id: "beam-band",
    label: whole ? "Rejected band beyond the beam's grid" : "Rejected band partly beyond the beam's grid",
    value: band[0],
    display: `K ${band[0].toFixed(3)}\u2013${band[1].toFixed(3)} > ${Kgrid.toFixed(3)}`,
    level: "amber",
    detail: whole ? `the beam's spectrum is sampled for |K| \u2264 ${Kgrid.toFixed(3)} and the rejected band lies beyond it: the energy in the band before and after is not computed (no value, not zero)` : `the beam's spectrum is sampled for |K| \u2264 ${Kgrid.toFixed(3)}: the energy in the band before and after covers only its part up to there`
  };
}
function modalEnergyRow(err) {
  return {
    id: "par-energy",
    label: "Energy conservation",
    value: err,
    display: sci(err),
    level: level(err, 1e-9, 1e-6),
    detail: "max |\u03A3|A_l|\xB2 \u2212 1| of the modal solver over the angles; green below 1e-9, amber below 1e-6"
  };
}
function paraxialConvergenceRow(diff) {
  if (diff === null) {
    return {
      id: "par-conv",
      label: "T0, n_l + 2 and dZ / 4",
      value: null,
      display: "not run",
      level: "info",
      detail: "press \u201CCheck convergence\u201D to rerun with two more harmonics and a quarter of the step"
    };
  }
  return {
    id: "par-conv",
    label: "T0, n_l + 2 and dZ / 4",
    value: diff,
    display: sci(diff),
    level: level(diff, 1e-6, 1e-3),
    detail: "largest change of T0 over the angles; green below 1e-6, amber below 1e-3"
  };
}

// ../../packages/engine/src/state.ts
var VIEWS = ["crystal", "bands", "gapmap", "isofreq", "slab", "filter", "defect", "design"];
var SWEEP_PARAMS = ["dPerpUm", "dnRel", "N", "chirpSpan"];
var DEFAULT_STATE = {
  v: 1,
  view: "crystal",
  mode: "2d",
  stack: { nH: 2.3, nL: 1.45, lambda0Nm: 1e3, dHNm: null, dLNm: null, periods: 20, incident: 1, exit: 1 },
  gapmap: { param: "radius", from: 0.05, to: 0.5, count: 32, M: 5 },
  structure: { lattice: "square", radius: 0.2, epsIn: 8.9, epsOut: 1 },
  polarisation: "both",
  M: 7,
  latticeConstantNm: null,
  isofreq: { band: 1, nk: 41, omega: null },
  slab: { rows: 8, thetaDeg: 0, nRef: 1, omegaMin: 0.2, omegaMax: 0.55, points: 141, harmonics: 12, slices: 16 },
  // Gailevičius, Purlys & Staliunas 2019 (SPEC §3.8): N-BK7 at 633 nm, d⊥ = 3 µm, chirp 1.2 → 2.0, 30 periods, f = 0.05
  filter: {
    n0: 1.515,
    lambdaNm: 633,
    dPerpUm: 3,
    Q0: 1.2,
    Q1: 2,
    dnRel: 0.0019397226851398,
    N: 30,
    outside: true,
    voxel: null,
    beam: { sigmaX: 40, noiseRms: 0.6, noiseWidth: 0.25, seed: 1, aperture: 0.6 },
    sweep: { param: "dnRel", values: [5e-4, 1e-3, 15e-4, 2e-3, 3e-3, 5e-3] }
  }
};
var DEFAULT_DEFECT = { type: "cavity", radius: 0, size: 7 };
var DEFAULT_EDGE = { spread: 0.32, rows: 7 };
var edgeOf = ({ structure: s, edge }) => edge ?? defaultEdge(s);
var defaultEdge = (s) => s.shape === "triangle" ? { spread: (s.spread ?? 1 / 3) > 1 / 3 ? 0.30375 : 0.36375, rows: 7, pol: "TE" } : DEFAULT_EDGE;
var DEFAULT_DESIGN = { lambdaNm: 1550, epsHigh: 12.095, epsLow: 1, pol: "TE", minNm: 50 };
var DEFAULT_SHEET = { thickness: 0.6 };
var defaultLeaky = (lattice2) => ({ along: lattice2 === "square" ? "X" : "M", pol: "s", angleDeg: 0, from: 0.2, to: 0.6 });
var LIMITS = {
  radius: [0, 0.5],
  eps: [1, 30],
  M: [2, 15],
  latticeConstantNm: [1, 1e7],
  band: [1, 4],
  nk: [21, 61],
  omega: [5e-3, 1.5],
  inner: [0.05, 0.95],
  spread: [0.2, 0.45],
  edgeRows: [5, 11],
  rows: [1, 32],
  thetaDeg: [0, 85],
  nRef: [1, 4],
  points: [8, 256],
  harmonics: [2, 20],
  slices: [4, 32],
  n0: [1, 4],
  lambdaNm: [100, 2e4],
  dPerpUm: [0.2, 200],
  Q: [0.05, 20],
  dnRel: [1e-6, 0.5],
  N: [1, 2e3],
  minNm: [0, 2e3],
  sheet: [0.1, 3],
  cladding: [1, 6],
  below: [1, 6],
  etch: [0, 3],
  edgeSheet: [0.1, 1],
  guideWidth: [0.5, 1.5],
  guideShift: [-0.25, 0.25],
  cavityMove: [-0.3, 0.4],
  cavityRadius: [0.05, 0.5],
  leakyOmega: [0.05, 1.2],
  leakyK: [0, 0.75],
  nStack: [1, 5],
  lambda0Nm: [100, 2e4],
  dNm: [0, 1e6],
  periods: [1, 200],
  gmCount: [2, 32],
  gmM: [2, 10],
  gmEps: [1, 30],
  dnPeak: [1e-6, 0.5],
  duty: [0.01, 0.99],
  sigmaX: [5, 200],
  noiseRms: [0, 2],
  noiseWidth: [0.01, 1],
  seed: [0, 4294967295],
  aperture: [0.05, 1.9]
};
var SWEEP_RANGE = { dPerpUm: LIMITS.dPerpUm, dnRel: LIMITS.dnRel, N: LIMITS.N, chirpSpan: [0, LIMITS.Q[1] - LIMITS.Q[0]] };
var SWEEP_VALUES = {
  dnRel: DEFAULT_STATE.filter.sweep.values,
  dPerpUm: [2, 2.5, 3, 4, 5],
  N: [10, 20, 30, 40, 60],
  chirpSpan: [0, 0.2, 0.4, 0.8, 1.2]
};
var clamp = (x, [lo, hi], fallback, integer = false) => {
  const n = typeof x === "number" ? x : typeof x === "string" ? Number(x) : NaN;
  if (!Number.isFinite(n)) return fallback;
  const c2 = Math.min(hi, Math.max(lo, n));
  return integer ? Math.round(c2) : c2;
};
var pick = (x, options, fallback) => options.includes(x) ? x : fallback;
var obj = (x) => x && typeof x === "object" ? x : {};
function aroundOf(x) {
  const of = (key, least) => clamp(x[key], LIMITS[key], least);
  if (of("cladding", 1) > 1) return { cladding: of("cladding", 1) };
  if (of("below", 1) > 1) return { below: of("below", 1), ...of("etch", 0) > 0 ? { etch: of("etch", 0) } : {} };
  return void 0;
}
function widthOf(de, radius, lattice2) {
  if (typeof de?.width !== "number" || !Number.isFinite(de.width) || clamp(de.radius, LIMITS.radius, DEFAULT_DEFECT.radius) !== 0) return {};
  const width2 = clamp(de.width, [leastGuideWidth({ lattice: lattice2, radius }), LIMITS.guideWidth[1]], 1);
  return width2 === 1 ? {} : { width: width2 };
}
function shiftsOf(de) {
  if (clamp(de?.radius, LIMITS.radius, DEFAULT_DEFECT.radius) !== 0) return {};
  const [shift1, shift2] = [de?.shift1, de?.shift2].map((v) => typeof v === "number" ? clamp(v, LIMITS.guideShift, 0) : 0);
  return { ...shift1 ? { shift1 } : {}, ...shift2 ? { shift2 } : {} };
}
function teCavityOf(de, missing, crystal) {
  const list2 = (x, limits2, own) => {
    const values = Array.isArray(x) ? x.slice(0, 3).map((v) => clamp(typeof v === "number" ? v : NaN, limits2, own)) : [];
    while (values.length > 0 && values[values.length - 1] === own) values.pop();
    return values;
  };
  const [moves, radii] = [list2(de.moves, LIMITS.cavityMove, 0), list2(de.radii, LIMITS.cavityRadius, crystal)];
  return { pol: "TE", thickness: clamp(typeof de.thickness === "number" ? de.thickness : NaN, LIMITS.edgeSheet, DEFAULT_SHEET.thickness), missing, ...moves.length > 0 ? { moves } : {}, ...radii.length > 0 ? { radii } : {}, ...aroundOf(de) };
}
function leakyOf(x, lattice2) {
  if (x === void 0 || x === null) return {};
  const [r, d] = [obj(x), defaultLeaky(lattice2)];
  const [u, v] = [clamp(r.from, LIMITS.leakyOmega, d.from), clamp(r.to, LIMITS.leakyOmega, d.to)];
  const from = Math.min(u, v, LIMITS.leakyOmega[1] - 0.01);
  const to = Math.max(u, v, from + 0.01);
  return { leaky: {
    along: pick(r.along, lattice2 === "square" ? ["X", "M"] : ["M", "K"], d.along),
    pol: pick(r.pol, ["s", "p"], d.pol),
    angleDeg: clamp(r.angleDeg, LIMITS.thetaDeg, d.angleDeg),
    ...r.k === void 0 || r.k === null ? {} : { k: clamp(r.k, LIMITS.leakyK, 0) },
    from,
    to
  } };
}
function shapeOf(s, lattice2) {
  if (s.shape === "square" && lattice2 === "square") return { shape: "square" };
  if (s.shape === "ring") return { shape: "ring", inner: clamp(s.inner, LIMITS.inner, 0.5) };
  if (s.arrangement === "honeycomb" && lattice2 === "hex") return { arrangement: "honeycomb" };
  if (s.arrangement === "six" && lattice2 === "hex") return { ...s.shape === "triangle" ? { shape: "triangle" } : {}, arrangement: "six", spread: clamp(s.spread, LIMITS.spread, 1 / 3) };
  return {};
}
function normaliseState(raw) {
  const r = obj(raw);
  const d = DEFAULT_STATE;
  const s = obj(r.structure);
  const iso = obj(r.isofreq);
  const sl = obj(r.slab);
  let omegaMin = clamp(sl.omegaMin, LIMITS.omega, d.slab.omegaMin);
  let omegaMax = clamp(sl.omegaMax, LIMITS.omega, d.slab.omegaMax);
  if (!(omegaMax > omegaMin)) omegaMax = Math.min(LIMITS.omega[1], omegaMin + 0.1);
  if (omegaMax === omegaMin) omegaMin = omegaMax - 0.1;
  const nk = clamp(iso.nk, LIMITS.nk, d.isofreq.nk, true);
  const st = obj(r.stack);
  const gm = obj(r.gapmap);
  const gmParam = pick(gm.param, ["radius", "epsIn"], d.gapmap.param);
  const gmRange = gmParam === "radius" ? LIMITS.radius : LIMITS.gmEps;
  const gmDefaults = gmParam === d.gapmap.param ? d.gapmap : { ...d.gapmap, from: 2, to: 14 };
  let gmFrom = clamp(gm.from, gmRange, gmDefaults.from);
  let gmTo = clamp(gm.to, gmRange, gmDefaults.to);
  if (gmTo < gmFrom) [gmFrom, gmTo] = [gmTo, gmFrom];
  if (gmTo === gmFrom) gmTo = Math.min(gmRange[1], gmFrom + (gmParam === "radius" ? 0.05 : 1));
  if (gmTo === gmFrom) gmFrom = gmTo - (gmParam === "radius" ? 0.05 : 1);
  const dNull = (x) => x === null || x === void 0 ? null : clamp(x, LIMITS.dNm, 100);
  const dH0 = dNull(st.dHNm);
  const dL0 = dNull(st.dLNm);
  const zeroPeriod = dH0 === 0 && dL0 === 0;
  const fl = obj(r.filter);
  const fd = d.filter;
  const de = r.defect === void 0 ? null : obj(r.defect);
  const ds = r.design === void 0 ? null : obj(r.design);
  const sh = r.sheet === void 0 || r.sheet === null ? null : obj(r.sheet);
  const shape = shapeOf(s, pick(s.lattice, ["square", "hex"], d.structure.lattice));
  const shaped = Object.keys(shape).length > 0;
  const size2 = de ? clamp(de.size, [5, 11], DEFAULT_DEFECT.size, true) : 0;
  const deType = pick(de?.type, ["cavity", "guide"], DEFAULT_DEFECT.type);
  const teGuide2 = deType === "guide" && de?.pol === "TE" && !shaped;
  const missing = deType === "cavity" && de?.pol === "TE" && !shaped && (de.missing === 1 || de.missing === 3) ? de.missing : null;
  const ed = shape.arrangement === "six" && r.edge !== void 0 && r.edge !== null ? obj(r.edge) : null;
  const edgeRows = ed ? clamp(ed.rows, LIMITS.edgeRows, DEFAULT_EDGE.rows, true) : 0;
  const vx = fl.voxel === null || fl.voxel === void 0 ? null : obj(fl.voxel);
  const bm = obj(fl.beam);
  const sw = obj(fl.sweep);
  const swParam = pick(sw.param, SWEEP_PARAMS, fd.sweep.param);
  const swValues = Array.isArray(sw.values) ? sw.values.map(Number).filter(Number.isFinite).slice(0, 16).map((v) => clamp(v, SWEEP_RANGE[swParam], 0, swParam === "N")) : [];
  return {
    v: 1,
    view: pick(r.view, VIEWS, d.view),
    mode: pick(r.mode, ["2d", "1d"], d.mode),
    stack: {
      nH: clamp(st.nH, LIMITS.nStack, d.stack.nH),
      nL: clamp(st.nL, LIMITS.nStack, d.stack.nL),
      lambda0Nm: clamp(st.lambda0Nm, LIMITS.lambda0Nm, d.stack.lambda0Nm),
      dHNm: zeroPeriod ? null : dH0,
      dLNm: zeroPeriod ? null : dL0,
      periods: clamp(st.periods, LIMITS.periods, d.stack.periods, true),
      incident: clamp(st.incident, LIMITS.nStack, d.stack.incident),
      exit: clamp(st.exit, LIMITS.nStack, d.stack.exit)
    },
    gapmap: { param: gmParam, from: gmFrom, to: gmTo, count: clamp(gm.count, LIMITS.gmCount, d.gapmap.count, true), M: clamp(gm.M, LIMITS.gmM, d.gapmap.M, true) },
    structure: {
      lattice: pick(s.lattice, ["square", "hex"], d.structure.lattice),
      radius: clamp(s.radius, LIMITS.radius, d.structure.radius),
      epsIn: clamp(s.epsIn, LIMITS.eps, d.structure.epsIn),
      epsOut: clamp(s.epsOut, LIMITS.eps, d.structure.epsOut),
      ...shape
    },
    polarisation: pick(r.polarisation, ["TM", "TE", "both"], d.polarisation),
    M: clamp(r.M, LIMITS.M, d.M, true),
    latticeConstantNm: r.latticeConstantNm === null || r.latticeConstantNm === void 0 ? null : clamp(r.latticeConstantNm, LIMITS.latticeConstantNm, 500),
    isofreq: {
      band: clamp(iso.band, LIMITS.band, d.isofreq.band, true),
      nk: nk % 2 === 1 ? nk : nk + 1,
      omega: iso.omega === null || iso.omega === void 0 ? null : clamp(iso.omega, LIMITS.omega, 0.3)
    },
    slab: {
      rows: clamp(sl.rows, LIMITS.rows, d.slab.rows, true),
      thetaDeg: clamp(sl.thetaDeg, LIMITS.thetaDeg, d.slab.thetaDeg),
      nRef: clamp(sl.nRef, LIMITS.nRef, d.slab.nRef),
      omegaMin,
      omegaMax,
      points: clamp(sl.points, LIMITS.points, d.slab.points, true),
      harmonics: clamp(sl.harmonics, LIMITS.harmonics, d.slab.harmonics, true),
      slices: clamp(sl.slices, LIMITS.slices, d.slab.slices, true),
      ...sl.cut === "GK" && s.lattice === "hex" ? { cut: "GK" } : {},
      ...sl.pol === "TE" ? { pol: "TE" } : {},
      ...sl.pol === "TE" && sl.surface === "curved" && curves(shape) ? { surface: "curved" } : {},
      ...typeof sl.nExit === "number" && Number.isFinite(sl.nExit) ? { nExit: clamp(sl.nExit, LIMITS.nRef, d.slab.nRef) } : {}
    },
    ...de && missing ? { defect: { type: "cavity", radius: 0, size: clamp(size2 % 2 === 1 ? size2 : size2 - 1, [7, 11], 7), ...teCavityOf(de, missing, clamp(s.radius, LIMITS.radius, d.structure.radius)) } } : de ? { defect: {
      type: deType,
      radius: clamp(de.radius, LIMITS.radius, DEFAULT_DEFECT.radius),
      size: size2 % 2 === 1 ? size2 : size2 - 1,
      ...teGuide2 ? { pol: "TE", ...typeof de.thickness === "number" && Number.isFinite(de.thickness) ? { thickness: clamp(de.thickness, LIMITS.edgeSheet, DEFAULT_SHEET.thickness), ...aroundOf(de) } : {}, ...widthOf(de, clamp(s.radius, LIMITS.radius, d.structure.radius), pick(s.lattice, ["square", "hex"], d.structure.lattice)), ...shiftsOf(de) } : {}
    } } : {},
    ...ed ? { edge: { spread: clamp(ed.spread, LIMITS.spread, defaultEdge(shape).spread), rows: edgeRows % 2 === 1 ? edgeRows : edgeRows - 1, ...ed.pol === "TE" ? { pol: "TE", ...typeof ed.thickness === "number" && Number.isFinite(ed.thickness) ? { thickness: clamp(ed.thickness, LIMITS.edgeSheet, DEFAULT_SHEET.thickness) } : {} } : {} } } : {},
    ...ds ? {
      design: {
        lambdaNm: clamp(ds.lambdaNm, LIMITS.lambdaNm, DEFAULT_DESIGN.lambdaNm),
        epsHigh: clamp(ds.epsHigh, LIMITS.eps, DEFAULT_DESIGN.epsHigh),
        epsLow: clamp(ds.epsLow, LIMITS.eps, DEFAULT_DESIGN.epsLow),
        pol: pick(ds.pol, ["TM", "TE", "both"], DEFAULT_DESIGN.pol),
        minNm: clamp(ds.minNm, LIMITS.minNm, DEFAULT_DESIGN.minNm)
      }
    } : {},
    ...sh && !shaped ? { sheet: {
      thickness: clamp(sh.thickness, LIMITS.sheet, DEFAULT_SHEET.thickness),
      // light that leaks out is solved in air only
      ...aroundOf(sh) ?? leakyOf(sh.leaky, pick(s.lattice, ["square", "hex"], d.structure.lattice))
    } } : {},
    filter: {
      n0: clamp(fl.n0, LIMITS.n0, fd.n0),
      lambdaNm: clamp(fl.lambdaNm, LIMITS.lambdaNm, fd.lambdaNm),
      dPerpUm: clamp(fl.dPerpUm, LIMITS.dPerpUm, fd.dPerpUm),
      Q0: clamp(fl.Q0, LIMITS.Q, fd.Q0),
      Q1: clamp(fl.Q1, LIMITS.Q, fd.Q1),
      dnRel: clamp(fl.dnRel, LIMITS.dnRel, fd.dnRel),
      N: clamp(fl.N, LIMITS.N, fd.N, true),
      outside: typeof fl.outside === "boolean" ? fl.outside : fd.outside,
      voxel: vx ? { dnPeak: clamp(vx.dnPeak, LIMITS.dnPeak, 5e-3), dutyX: clamp(vx.dutyX, LIMITS.duty, 0.5), dutyZ: clamp(vx.dutyZ, LIMITS.duty, 0.256) } : null,
      beam: {
        sigmaX: clamp(bm.sigmaX, LIMITS.sigmaX, fd.beam.sigmaX),
        noiseRms: clamp(bm.noiseRms, LIMITS.noiseRms, fd.beam.noiseRms),
        noiseWidth: clamp(bm.noiseWidth, LIMITS.noiseWidth, fd.beam.noiseWidth),
        seed: clamp(bm.seed, LIMITS.seed, fd.beam.seed, true),
        aperture: clamp(bm.aperture, LIMITS.aperture, fd.beam.aperture)
      },
      sweep: { param: swParam, values: swValues.length ? swValues : [...SWEEP_VALUES[swParam]] }
    }
  };
}
function encodeState(state) {
  return base64urlEncode(canonicalJson(normaliseState(state)));
}
function stateQuery(state) {
  const enc = encodeState(state);
  return enc === encodeState(DEFAULT_STATE) ? "" : `s=${enc}`;
}

// ../../packages/engine/src/solve.ts
function assertStructure(s, problem = structureProblem(s)) {
  if (problem) throw new RangeError(problem);
}
function withHash(body) {
  return { ...body, hash: hashOf(body) };
}
function isofreqRequest(state) {
  const pol = state.polarisation === "TE" ? "TE" : "TM";
  return { structure: state.structure, polarisation: pol, M: state.M, nBands: Math.max(2, state.isofreq.band), nk: state.isofreq.nk };
}
var CURVATURE_SAMPLES = 47;
function curvatureSample(eps, pol, band, i, kernel) {
  const frac = 0.04 + 0.92 * i / (CURVATURE_SAMPLES - 1);
  return curvatureAlongGM(eps, pol, band, { n: 1, from: frac, to: frac }, kernel);
}
function solveIsofreq(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  assertStructure(state.structure);
  const item = opts.item ?? direct;
  const band = state.isofreq.band - 1;
  const req = isofreqRequest(state);
  const pol = req.polarisation;
  const it = isofreqStream(req, kernel, item);
  let map;
  for (; ; ) {
    const r = it.next();
    if (r.done) {
      map = r.value;
      break;
    }
    opts.onProgress?.({ phase: "map", ...r.value });
  }
  let curvature = null;
  let sc = [];
  let flatness = null;
  if (state.structure.lattice === "square") {
    const eps = inverseEpsilon(state.structure, state.M);
    const n = CURVATURE_SAMPLES;
    const parts = [];
    for (let i = 0; i < n; i++) {
      parts.push(item(`c${i}`, () => curvatureSample(eps, pol, band, i, kernel)));
      opts.onProgress?.({ phase: "curvature", done: i + 1, total: n });
    }
    curvature = {
      sOverGM: parts.flatMap((p) => p.sOverGM),
      omega: parts.flatMap((p) => p.omega),
      omegaPar: parts.flatMap((p) => p.omegaPar),
      omegaPerp2: parts.flatMap((p) => p.omegaPerp2),
      omegaPar2: parts.flatMap((p) => p.omegaPar2),
      D: parts.flatMap((p) => p.D)
    };
    sc = selfCollimationPoints(curvature);
    if (sc.length) {
      flatness = contourFlatness(eps, pol, band, sc[0].omega, 1, 11, kernel);
      opts.onProgress?.({ phase: "flatness", done: 1, total: 1 });
    }
  }
  const values = map.bands[band];
  const finite = values.filter(Number.isFinite);
  const level2 = state.isofreq.omega ?? sc[0]?.omega ?? 0.5 * (Math.min(...finite) + Math.max(...finite));
  return withHash({
    kind: "isofreq",
    request: { structure: state.structure, polarisation: pol, M: state.M, band: state.isofreq.band, nk: state.isofreq.nk, omega: state.isofreq.omega },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    map,
    curvature,
    selfCollimation: sc,
    flatness,
    level: level2,
    contour: traceContour(map.kx, map.ky, values, level2),
    trust: [fillFactorRow(state.structure)]
  });
}
function projectedAllowed(eps, kx, omega, pol = "TM", nkz = 25, nBands = 4, kernel = getKernel(), kzMax = Math.PI) {
  return bandsReach(projectedScan(eps, kx, pol, nkz, nBands, kernel, kzMax), nBands, omega);
}
function projectedScan(eps, kx, pol, nkz, nBands, kernel, kzMax, onFirst) {
  let kxf = (kx % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  kxf = Math.min(kxf, 2 * Math.PI - kxf);
  const rows = [];
  for (let j = 0; j < nkz; j++) {
    rows.push(Array.from(frequenciesAt(eps, [kxf, kzMax * j / (nkz - 1)], pol, nBands, kernel)));
    if (j === 0) onFirst?.();
  }
  return rows;
}
function bandsReach(rows, nBands, omega) {
  for (let b = 0; b < nBands; b++) {
    const col = rows.map((r) => r[b]);
    if (col.some((v) => Math.abs(v - omega) <= 2e-3)) return true;
    if (Math.min(...col) <= omega && Math.max(...col) >= omega) return true;
  }
  if (Math.min(...rows.map((r) => r[nBands - 1])) <= omega) return true;
  return false;
}
function projectedScanGK(eps, kpar, pol = "TM", nk = 25, nBands = 6, kernel = getKernel(), onFirst) {
  const period = 2 * Math.PI / Math.sqrt(3);
  let kf = (kpar % period + period) % period;
  kf = Math.min(kf, period - kf);
  const rows = [];
  for (let j = 0; j < nk; j++) {
    rows.push(Array.from(frequenciesAt(eps, [2 * Math.PI * j / (nk - 1), kf], pol, nBands, kernel)));
    if (j === 0) onFirst?.();
  }
  return rows;
}
function slabCut(state) {
  return state.structure.lattice === "hex" && state.slab.cut === "GK" ? "GK" : "GM";
}
function slabPol(state) {
  return state.slab.pol === "TE" ? "TE" : "TM";
}
function slabExit(state) {
  const { nExit, nRef } = state.slab;
  return nExit === void 0 || nExit === nRef ? void 0 : nExit;
}
function slabCurved(state) {
  return state.slab.surface === "curved" && slabPol(state) === "TE" && curves(state.structure);
}
function slabSettings(state) {
  const sl = state.slab;
  const cutOk = sl.cut === void 0 || sl.cut === "GK" && slabCut(state) === "GK";
  const polOk = sl.pol === void 0 || sl.pol === "TE";
  const exitOk = !("nExit" in sl) || slabExit(state) !== void 0;
  const surfaceOk = !("surface" in sl) || slabCurved(state);
  if (cutOk && polOk && exitOk && surfaceOk) return sl;
  const { cut, pol, nExit, surface, ...rest } = sl;
  return {
    ...rest,
    ...cutOk && cut !== void 0 ? { cut } : {},
    ...polOk && pol !== void 0 ? { pol } : {},
    ...exitOk && nExit !== void 0 ? { nExit } : {},
    ...surfaceOk && surface !== void 0 ? { surface } : {}
  };
}
var linspace = (a, b, n) => Array.from({ length: n }, (_, i) => n === 1 ? a : a + (b - a) * i / (n - 1));
var overlayOrder = (s) => isPlain(s) ? 5 : 7;
var OVERLAY_POINTS = 57;
var OVERLAY_GK_STEPS = 25;
var overlayBands = (pol, s) => (pol === "TE" ? 12 : 6) * Math.min(3, rodCentres(s).length);
function projectedForbidden(s, sl, theta, kernel, eps, onPoint, cut = "GM", pol = "TM") {
  const grid = linspace(sl.omegaMin, sl.omegaMax, OVERLAY_POINTS);
  const nb = overlayBands(pol, s);
  const scan = (kx, onFirst) => s.lattice === "hex" && cut === "GK" ? projectedScanGK(eps, kx, pol, OVERLAY_GK_STEPS, nb, kernel, onFirst) : projectedScan(eps, kx, pol, 17, nb, kernel, s.lattice === "hex" ? 2 * Math.PI / Math.sqrt(3) : Math.PI, onFirst);
  let first = () => onPoint?.(0, grid.length);
  let last = null;
  const allowed = grid.map((w, i) => {
    const kx = 2 * Math.PI * w * sl.nRef * Math.sin(theta);
    if (last?.kx !== kx) {
      last = { kx, rows: scan(kx, first) };
      first = void 0;
    }
    const a = bandsReach(last.rows, nb, w);
    onPoint?.(i + 1, grid.length);
    return a;
  });
  const forbidden = [];
  let start = null;
  grid.forEach((w, i) => {
    if (!allowed[i] && start === null) start = w;
    if (allowed[i] && start !== null) {
      forbidden.push([start, grid[i - 1]]);
      start = null;
    }
  });
  if (start !== null) forbidden.push([start, grid[grid.length - 1]]);
  return forbidden;
}
function slabSolver(state, kernel) {
  const s = state.structure;
  const sl = state.slab;
  if (slabCurved(state)) {
    const layout = curvedLayout(s, sl.harmonics, sl.rows, sl.slices, slabCut(state));
    return (w, theta) => hexPoint(layout, sl.harmonics, w, theta, sl.nRef, kernel, "TE", slabExit(state));
  }
  if (!isPlain(s)) {
    const layout = shapedLayout(s, sl.harmonics, sl.rows, sl.slices, slabCut(state));
    return (w, theta) => hexPoint(layout, sl.harmonics, w, theta, sl.nRef, kernel, slabPol(state), slabExit(state));
  }
  if (s.lattice === "hex") {
    const layout = hexSlabLayout(s.radius, s.epsIn, s.epsOut, sl.harmonics, sl.rows, sl.slices, slabCut(state), sliceRule(sl.pol, s.radius, sl.slices));
    return (w, theta) => hexPoint(layout, sl.harmonics, w, theta, sl.nRef, kernel, slabPol(state), slabExit(state));
  }
  const row = rodRowLayers(s.radius, s.epsIn, s.epsOut, sl.harmonics, sl.slices, 0.5, sliceRule(sl.pol, s.radius, sl.slices));
  return (w, theta) => slabPoint(row, sl.rows, sl.harmonics, w, theta, sl.nRef, kernel, slabPol(state), slabExit(state));
}
function slabParts(state) {
  const s = state.structure;
  const sl = state.slab;
  if (slabCurved(state)) return curvedLayout(s, sl.harmonics, sl.rows, sl.slices, slabCut(state));
  if (!isPlain(s)) return shapedLayout(s, sl.harmonics, sl.rows, sl.slices, slabCut(state));
  return s.lattice === "hex" ? hexSlabLayout(s.radius, s.epsIn, s.epsOut, sl.harmonics, sl.rows, sl.slices, slabCut(state), sliceRule(sl.pol, s.radius, sl.slices)) : { parts: [{ layers: rodRowLayers(s.radius, s.epsIn, s.epsOut, sl.harmonics, sl.slices, 0.5, sliceRule(sl.pol, s.radius, sl.slices)), repeat: sl.rows }], period: 1 };
}
function slabLayers(state) {
  const seen = /* @__PURE__ */ new Set();
  let count = 0;
  for (const l of slabParts(state).parts.flatMap((p) => p.layers)) {
    if (seen.has(l.key)) continue;
    if (!l.like?.some(({ key }) => seen.has(key))) count++;
    seen.add(l.key);
  }
  return count;
}
function slabOrders(state, omega, thetaRad = state.slab.thetaDeg * Math.PI / 180, kernel = getKernel()) {
  const sl = state.slab;
  const layout = slabParts(state);
  return layoutOrders(layout.parts, layout.period, sl.harmonics, omega, thetaRad, sl.nRef, kernel, slabPol(state), slabExit(state));
}
function solveSlab(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const s = state.structure;
  assertStructure(s, slabProblem(s));
  const sl = slabSettings(state);
  const theta = sl.thetaDeg * Math.PI / 180;
  const at = slabSolver(state, kernel);
  const omegas = linspace(sl.omegaMin, sl.omegaMax, sl.points);
  const points = [];
  omegas.forEach((w, i) => {
    const p = at(w, theta);
    points.push(p);
    opts.onProgress?.({ phase: "spectrum", done: i + 1, total: omegas.length, point: p });
  });
  const forbidden = projectedForbidden(
    s,
    sl,
    theta,
    kernel,
    inverseEpsilon(s, overlayOrder(s)),
    (done, total) => opts.onProgress?.({ phase: "overlay", done, total }),
    slabCut(state),
    slabPol(state)
  );
  const overlayM = overlayOrder(s);
  return withHash({
    kind: "slab",
    request: { structure: s, slab: sl },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    points,
    forbidden,
    overlayM,
    trust: [fillFactorRow(s), energyRow(points), slicesRow(null, null, sl.slices, slabCurved(state)), harmonicsRow(null, null, sl.harmonics), ...slabCurved(state) ? [] : stairsRow(s, slabPol(state)), ...ordersRows(state)]
  });
}
function ordersRows(state, omega = Math.max(state.slab.omegaMin, state.slab.omegaMax), thetaRad = state.slab.thetaDeg * Math.PI / 180) {
  const { nRef, harmonics: M2 } = state.slab;
  const w = omega * (slabCut(state) === "GK" ? HEX_GK_PERIOD : 1);
  const n = Math.max(nRef, state.slab.nExit ?? nRef);
  const at = nRef * Math.sin(thetaRad);
  const [first, last] = [Math.ceil(w * (-n - at) + 1e-9), Math.floor(w * (n - at) - 1e-9)];
  const missing = Math.max(0, -M2 - first) + Math.max(0, last - M2);
  if (missing === 0) return [];
  return [{
    id: "rcwa-orders",
    label: "Diffraction orders left out",
    value: missing,
    display: `${missing} of ${last - first + 1}`,
    level: "red",
    detail: `at the highest frequency orders ${first} to ${last} carry light away, and M = ${M2} keeps \u2212${M2} to ${M2}: the power of the others is wrongly given to those. Use M = ${Math.max(-first, last)} or more, or lower frequencies`
  }];
}

// ../../packages/engine/src/gapmap.ts
function gapMapValues(g) {
  return Array.from({ length: g.count }, (_, i) => g.count === 1 ? g.from : g.from + (g.to - g.from) * i / (g.count - 1));
}
function gapMapColumn(s, M2, value, kernel = getKernel()) {
  const path = zonePath(s.lattice, 20);
  const eps = inverseEpsilon(s, M2);
  const run = (pol) => path.k.map((k) => Array.from(frequenciesAt(eps, k, pol, 8, kernel)));
  const tm = run("TM");
  const te = run("TE");
  const TM = findGaps(tm);
  const TE = findGaps(te);
  const top = Math.min(Math.max(...tm.map((r) => r[7])), Math.max(...te.map((r) => r[7])));
  return { value, TM, TE, complete: completeGaps(TE, TM), top };
}
var gapMapStructure = (state, v) => state.gapmap.param === "radius" ? { ...state.structure, radius: v } : { ...state.structure, epsIn: v };
function solveGapMap(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const g = state.gapmap;
  const values = gapMapValues(g);
  const columns = [];
  values.forEach((v, i) => {
    const s = gapMapStructure(state, v);
    if (structureProblem(s)) return;
    const c2 = item(`c${i}`, () => gapMapColumn(s, g.M, v, kernel));
    columns.push(c2);
    opts.onProgress?.(c2, i, values.length);
  });
  const body = { kind: "gapmap", request: { structure: state.structure, gapmap: g }, engineVersion: ENGINE_VERSION, kernel: kernel.name, values, columns };
  return { ...body, hash: hashOf(body) };
}

// ../../packages/engine/src/zone.ts
function wedgeInterior(kind, nk = 21) {
  const { order, points } = SYMMETRY_POINTS[kind];
  const [A, B, C] = order.slice(0, 3).map((l) => points[l]);
  const side = (P, Q, k) => Math.abs((Q[0] - P[0]) * (k[1] - P[1]) - (Q[1] - P[1]) * (k[0] - P[0])) / Math.hypot(Q[0] - P[0], Q[1] - P[1]);
  return [...isofreqGrid(kind, nk).wedge.values()].filter((k) => Math.min(side(A, B, k), side(B, C, k), side(C, A, k)) > 1e-6);
}
var STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
var STARTS = 2;
var CLEARLY = 2e-5;
function zoneGaps(eps, pol, gaps, kernel = getKernel(), nk = 21, locate = eps) {
  if (gaps.length === 0) return [];
  const kind = eps.lattice.kind;
  const nBands = Math.max(...gaps.map((g) => g.betweenBands[1]));
  const cache3 = /* @__PURE__ */ new Map();
  const at = (k) => {
    const w = wedgeKey(kind, k);
    let f = cache3.get(w.key);
    if (!f) cache3.set(w.key, f = frequenciesAt(locate, w.k, pol, nBands, kernel));
    return f;
  };
  const grid = wedgeInterior(kind, nk);
  const step0 = 2 * Math.PI / (nk - 1);
  const extremum = (j, sign, edge) => {
    const starts = [];
    for (const k2 of [...grid].sort((p, q2) => sign * (at(q2)[j] - at(p)[j]))) {
      if (starts.length < STARTS && starts.every((p) => Math.hypot(p[0] - k2[0], p[1] - k2[1]) > 2 * step0)) starts.push(k2);
    }
    const climb = (from, first2, last, steps) => {
      let here = from;
      for (let h2 = first2; h2 > last; h2 /= 2) {
        for (let moved = true; moved; ) {
          moved = false;
          for (const [dx, dy] of steps) {
            const k2 = [here[0] + dx * h2, here[1] + dy * h2];
            if (sign * (at(k2)[j] - at(here)[j]) > 1e-9) {
              here = k2;
              moved = true;
            }
          }
        }
      }
      return here;
    };
    const first = climb(starts[0], step0 / 2, step0 / 40, STEPS.slice(0, 4));
    const tops = starts.map((k2) => climb(k2, step0 / 2, step0 / 12, STEPS));
    const best = climb(tops.reduce((p, k2) => sign * (at(k2)[j] - at(p)[j]) > 0 ? k2 : p), step0 / 16, step0 / 40, STEPS);
    const c2 = sign * (at(best)[j] - at(first)[j]) > CLEARLY * at(first)[j] ? best : first;
    const fc = at(c2)[j];
    const k = wedgeKey(kind, c2).k;
    const value = locate === eps ? fc : frequenciesAt(eps, k, pol, nBands, kernel)[j];
    return sign * (value - edge) > 1e-9 ? { value, k } : { value: edge, k: null };
  };
  return gaps.map((g) => {
    const lo = extremum(g.betweenBands[0] - 1, 1, g.bottom);
    const hi = extremum(g.betweenBands[1] - 1, -1, g.top);
    const holds2 = hi.value - lo.value > 1e-3 * hi.value;
    return {
      betweenBands: g.betweenBands,
      pathBottom: g.bottom,
      pathTop: g.top,
      bottom: lo.value,
      top: hi.value,
      gapMidgap: 2 * (hi.value - lo.value) / (hi.value + lo.value),
      bottomK: lo.k,
      topK: hi.k,
      holds: holds2
    };
  });
}
var LOCATE_M = 7;
function zoneCheck(s, M2, gaps, kernel = getKernel()) {
  const eps = inverseEpsilon(s, M2);
  const locate = M2 > LOCATE_M ? inverseEpsilon(s, LOCATE_M) : eps;
  const TM = zoneGaps(eps, "TM", gaps.TM ?? [], kernel, 21, locate);
  const TE = zoneGaps(eps, "TE", gaps.TE ?? [], kernel, 21, locate);
  const open = (z) => z.filter((g) => g.holds).map((g) => ({ ...g, bottomAt: 0, topAt: 0 }));
  return { TM, TE, complete: completeGaps(open(TE), open(TM)) };
}
var NARROW = 0.03;
function zoneGapColumn(state, c2, kernel = getKernel()) {
  const narrow = (gaps) => gaps.filter((x) => x.gapMidgap < NARROW);
  const checked = zoneCheck(gapMapStructure(state, c2.value), state.gapmap.M, { TM: narrow(c2.TM), TE: narrow(c2.TE) }, kernel);
  const merge2 = (all, z) => all.map((x) => z.find((y) => y.betweenBands[0] === x.betweenBands[0]) ?? { betweenBands: x.betweenBands, pathBottom: x.bottom, pathTop: x.top, bottom: x.bottom, top: x.top, gapMidgap: x.gapMidgap, bottomK: null, topK: null, holds: true });
  const TM = merge2(c2.TM, checked.TM);
  const TE = merge2(c2.TE, checked.TE);
  const open = (z) => z.filter((x) => x.holds).map((x) => ({ ...x, bottomAt: 0, topAt: 0 }));
  return { TM, TE, complete: completeGaps(open(TE), open(TM)) };
}
function zoneGapMap(state, columns, kernel = getKernel(), onColumn = () => {
}, item = direct) {
  return columns.map((c2, i) => {
    const out = item(`z${i}`, () => zoneGapColumn(state, c2, kernel));
    onColumn(out, i);
    return out;
  });
}
function zoneRow(z) {
  const label = "Gaps over the whole zone";
  if (!z) return { id: "zone", label, value: null, display: "checking\u2026", level: "info", detail: "the diagram samples 61 points on the zone's edge; the band edges are searched between and inside them next" };
  const all = [...z.TM, ...z.TE];
  const closed = all.filter((g) => !g.holds).length;
  return {
    id: "zone",
    label,
    value: closed,
    display: all.length === 0 ? "no gaps" : closed ? `${closed} of ${all.length} close` : `all ${all.length} hold`,
    level: closed ? "amber" : "green",
    detail: closed ? "between the diagram's 61 points, or inside the zone, the bands on each side come within 0.1 % of each other: these gaps are not counted" : "the band edges were also searched between the diagram's 61 points and inside the zone"
  };
}

// ../../packages/engine/src/defect.ts
var TAU2 = 2 * Math.PI;
function gaussLegendre(n) {
  const x = [];
  const w = [];
  for (let i = 1; i <= n; i++) {
    let z = Math.cos(Math.PI * (i - 0.25) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 100; it++) {
      let p0 = 1;
      let p1 = z;
      for (let k = 2; k <= n; k++) [p0, p1] = [p1, ((2 * k - 1) * z * p1 - (k - 1) * p0) / k];
      dp = n * (z * p1 - p0) / (z * z - 1);
      const dz = p1 / dp;
      z -= dz;
      if (Math.abs(dz) < 1e-15) break;
    }
    x.push(z);
    w.push(2 / ((1 - z * z) * dp * dp));
  }
  return { x, w };
}
function defectRegion(s, rd, degree = Math.max(s.radius, rd) > 0.3 ? 13 : 9) {
  const [r0, r1] = [Math.min(s.radius, rd), Math.max(s.radius, rd)];
  const step = s.epsIn - s.epsOut;
  if (r1 - r0 < 1e-9 || step === 0) return null;
  const NR = r1 > 0.3 ? 20 : 12;
  const NT = r1 > 0.3 ? 48 : 24;
  const gl = gaussLegendre(NR);
  const n = NR * NT;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const w = new Float64Array(n);
  for (let i = 0; i < NR; i++) {
    const rho2 = r0 + (r1 - r0) * (gl.x[i] + 1) / 2;
    for (let j = 0; j < NT; j++) {
      const t = Math.PI * (j + 0.5) / NT;
      x[i * NT + j] = rho2 * Math.cos(t);
      y[i * NT + j] = rho2 * Math.sin(t);
      w[i * NT + j] = gl.w[i] * (r1 - r0) * 0.5 * rho2 * Math.PI / NT;
    }
  }
  const values = [];
  const even = [];
  const mirror = [];
  for (let d = 0; d <= degree; d++) {
    for (let p = 0; p <= d; p++) {
      const f = Float64Array.from({ length: n }, (_, q2) => (x[q2] / r1) ** (d - p) * (y[q2] / r1) ** p);
      const norm0 = Math.sqrt(2 * f.reduce((a, v, q2) => a + v * v * w[q2], 0));
      for (let pass = 0; pass < 2; pass++) {
        values.forEach((g, m) => {
          if (even[m] !== (d % 2 === 0)) return;
          let c2 = 0;
          for (let q2 = 0; q2 < n; q2++) c2 += 2 * w[q2] * f[q2] * g[q2];
          for (let q2 = 0; q2 < n; q2++) f[q2] -= c2 * g[q2];
        });
      }
      const norm = Math.sqrt(2 * f.reduce((a, v, q2) => a + v * v * w[q2], 0));
      if (norm < 1e-7 * norm0) continue;
      for (let q2 = 0; q2 < n; q2++) f[q2] /= norm;
      values.push(f);
      even.push(d % 2 === 0);
      mirror.push(p % 2 === 0);
    }
  }
  const sign = (rd > s.radius ? 1 : -1) * Math.sign(step);
  return { sign, delta: Math.abs(step), x, y, w, values, even, mirror };
}
function blochSet(eps, k, nBands, kernel) {
  const N = eps.n;
  const { values, vectors } = kernel.eigSym(operatorMatrix(eps, k, "TM"), N);
  const lambda = new Float64Array(nBands);
  const coeff = new Float64Array(nBands * N);
  const area = eps.lattice.area;
  for (let a = 0; a < nBands; a++) {
    const c2 = fieldCoefficients(eps, k, "TM", values, vectors, a);
    let s = 0;
    for (let g = 0; g < N; g++) s += ((k[0] + eps.gx[g]) ** 2 + (k[1] + eps.gy[g]) ** 2) * c2[g] * c2[g];
    const l = Math.max(values[a], 0);
    let energy = s / l;
    if (l < 1e-9) {
      energy = 0;
      for (let g = 0; g < N; g++) if (c2[g] !== 0) for (let h2 = 0; h2 < N; h2++) energy += c2[g] * eps.epsilon[g * N + h2] * c2[h2];
    }
    const f = 1 / Math.sqrt(energy * area);
    for (let g = 0; g < N; g++) coeff[a * N + g] = c2[g] * f;
    lambda[a] = l;
  }
  return { k, lambda, coeff };
}
function timesTransposed(A, B, na, nb, K2, lower = false) {
  const C = new Float64Array(na * nb);
  for (let i = 0; i < na; i += 2) {
    const two = i + 1 < na;
    const [a0, a1] = [i * K2, (two ? i + 1 : i) * K2];
    const end = lower ? Math.min(nb, i + 2) : nb;
    for (let j = 0; j < end; j += 4) {
      const [b0, b1, b2, b3] = [j * K2, Math.min(j + 1, nb - 1) * K2, Math.min(j + 2, nb - 1) * K2, Math.min(j + 3, nb - 1) * K2];
      let [s0, s1, s2, s3, t0, t1, t2, t3] = [0, 0, 0, 0, 0, 0, 0, 0];
      for (let k = 0; k < K2; k++) {
        const x = A[a0 + k];
        const y = A[a1 + k];
        const u0 = B[b0 + k];
        const u1 = B[b1 + k];
        const u2 = B[b2 + k];
        const u3 = B[b3 + k];
        s0 += x * u0;
        s1 += x * u1;
        s2 += x * u2;
        s3 += x * u3;
        t0 += y * u0;
        t1 += y * u1;
        t2 += y * u2;
        t3 += y * u3;
      }
      const put = (o, v0, v1, v2, v3) => {
        C[o + j] = v0;
        if (j + 1 < nb) C[o + j + 1] = v1;
        if (j + 2 < nb) C[o + j + 2] = v2;
        if (j + 3 < nb) C[o + j + 3] = v3;
      };
      put(i * nb, s0, s1, s2, s3);
      if (two) put((i + 1) * nb, t0, t1, t2, t3);
    }
  }
  return C;
}
function regionTables(eps, region) {
  const nq = region.x.length;
  const cos = new Float64Array(eps.n * nq);
  const sin = new Float64Array(eps.n * nq);
  for (let g = 0; g < eps.n; g++) for (let q2 = 0; q2 < nq; q2++) {
    const ph = eps.gx[g] * region.x[q2] + eps.gy[g] * region.y[q2];
    cos[g * nq + q2] = Math.cos(ph);
    sin[g * nq + q2] = Math.sin(ph);
  }
  const parts = [true, false].map((even) => {
    const index = region.even.flatMap((e, m) => e === even ? [m] : []);
    const f = new Float64Array(index.length * nq);
    index.forEach((m, j) => {
      for (let q2 = 0; q2 < nq; q2++) f[j * nq + q2] = 2 * region.w[q2] * region.values[m][q2];
    });
    return { even, index, f };
  });
  return { cos, sin, parts };
}
function overlaps(eps, set, region, tables) {
  const N = eps.n;
  const nb = set.lambda.length;
  const r = region.values.length;
  const nq = region.x.length;
  const root2 = Math.sqrt(region.delta);
  const V2 = new Float64Array(nb * r);
  const [ck, sk] = [new Float64Array(nq), new Float64Array(nq)];
  for (let q2 = 0; q2 < nq; q2++) {
    const ph = set.k[0] * region.x[q2] + set.k[1] * region.y[q2];
    ck[q2] = root2 * Math.cos(ph);
    sk[q2] = root2 * Math.sin(ph);
  }
  const wave = new Float64Array(N * nq);
  for (const { even, index, f } of tables.parts) {
    if (!index.length) continue;
    for (let g = 0; g < N; g++) {
      const o = g * nq;
      if (even) for (let q2 = 0; q2 < nq; q2++) wave[o + q2] = ck[q2] * tables.cos[o + q2] - sk[q2] * tables.sin[o + q2];
      else for (let q2 = 0; q2 < nq; q2++) wave[o + q2] = sk[q2] * tables.cos[o + q2] + ck[q2] * tables.sin[o + q2];
    }
    const P = timesTransposed(f, wave, index.length, N, nq);
    const v = timesTransposed(set.coeff, P, nb, index.length, N);
    for (let a = 0; a < nb; a++) index.forEach((m, j) => {
      V2[a * r + m] = v[a * index.length + j];
    });
  }
  return V2;
}
function modesInGap(lambda, V2, r, cells, sign, from, to, kernel, mid = 0.5 * (from + to)) {
  const n = lambda.length;
  let [lo, hi] = [from, to];
  for (const l of lambda) {
    if (l > lo && l <= mid) lo = l;
    else if (l < hi && l > mid) hi = l;
  }
  const Vt = new Float64Array(n * r);
  for (let a = 0; a < n; a++) for (let m = 0; m < r; m++) Vt[m * n + a] = V2[a * r + m];
  const sum = (l, rows, lambdas) => {
    const K2 = lambdas.length;
    const weighted = new Float64Array(rows.length);
    const w = Float64Array.from(lambdas, (v) => l / (v - l) / cells);
    for (let m = 0; m < r; m++) for (let a = 0; a < K2; a++) weighted[m * K2 + a] = w[a] * rows[m * K2 + a];
    return timesTransposed(weighted, rows, r, r, K2, true);
  };
  let matrix = (l) => sum(l, Vt, lambda);
  const interpolateFar = () => {
    const [FAR, nodes] = [10, 13];
    const [c2, h2] = [0.5 * (lo + hi), 0.5 * (hi - lo)];
    const pick2 = (keep2) => {
      const at2 = Array.from(lambda.keys()).filter((a) => keep2(Math.abs(lambda[a] - c2)));
      const rows = new Float64Array(r * at2.length);
      for (let m = 0; m < r; m++) at2.forEach((a, k) => {
        rows[m * at2.length + k] = Vt[m * n + a];
      });
      return { rows, lambdas: Float64Array.from(at2, (a) => lambda[a]) };
    };
    const [near2, far] = [pick2((x) => x <= FAR * h2), pick2((x) => x > FAR * h2)];
    if (!far.lambdas.length) return;
    const xs = Array.from({ length: nodes }, (_, k) => Math.cos(Math.PI * (k + 0.5) / nodes));
    const ws = xs.map((_, k) => (k % 2 ? -1 : 1) * Math.sin(Math.PI * (k + 0.5) / nodes));
    const at = xs.map((x) => sum(c2 + h2 * x, far.rows, far.lambdas));
    matrix = (l) => {
      const S = near2.lambdas.length ? sum(l, near2.rows, near2.lambdas) : new Float64Array(r * r);
      const x = (l - c2) / h2;
      const exact = xs.indexOf(x);
      const q2 = ws.map((w, k) => exact < 0 ? w / (x - xs[k]) : k === exact ? 1 : 0);
      const total = q2.reduce((p, v) => p + v, 0);
      for (let k = 0; k < nodes; k++) {
        const [f, M2] = [q2[k] / total, at[k]];
        if (f !== 0) for (let i = 0; i < S.length; i++) S[i] += f * M2[i];
      }
      return S;
    };
  };
  const memo = /* @__PURE__ */ new Map();
  const values = (l) => {
    let v = memo.get(l);
    if (!v) memo.set(l, v = kernel.eigvalsSym(matrix(l), r));
    return v;
  };
  const above = (l) => values(l).reduce((c2, v) => c2 + (v > sign ? 1 : 0), 0);
  const pad = 1e-6 * (hi - lo);
  const [a0, b0] = [lo + pad, hi - pad];
  const [nLo, nHi] = [above(a0), above(b0)];
  if (nHi - nLo > 1) interpolateFar();
  const out = [];
  for (let c2 = nLo + 1; c2 <= nHi; c2++) {
    const i = r - c2;
    let [a, b] = [a0, b0];
    let [fa, fb] = [values(a)[i] - sign, values(b)[i] - sign];
    for (let it = 0, side = 0; it < 60 && b - a > 1e-13 * hi; it++) {
      let m = (a * fb - b * fa) / (fb - fa);
      if (!(m > a && m < b) || it % 8 === 7) m = 0.5 * (a + b);
      const f = values(m)[i] - sign;
      if (Math.abs(f) < 1e-13) {
        a = b = m;
      } else if (f < 0) {
        a = m;
        fa = f;
        if (side === -1) fb /= 2;
        side = -1;
      } else {
        b = m;
        fb = f;
        if (side === 1) fa /= 2;
        side = 1;
      }
    }
    const l = 0.5 * (a + b);
    const e = kernel.eigSym(matrix(l), r);
    out.push({ lambda: l, y: Float64Array.from({ length: r }, (_, m) => e.vectors[m * r + i]) });
  }
  return out;
}
var omegaOf = (lambda) => Math.sqrt(Math.max(lambda, 0)) / TAU2;
var lambdaOf = (omega) => (TAU2 * omega) ** 2;
function mesh(eps, L, corner) {
  const { b1, b2 } = eps.lattice;
  const out = [];
  const o = corner ? 1 : 0;
  for (let i = 0; i < L; i++) {
    for (let j = 0; j < L; j++) {
      const p = 2 * (i - (L - 1) / 2) - o;
      const q2 = 2 * (j - (L - 1) / 2) - o;
      const neg = (t) => -t < -L ? -t + 2 * L : -t >= L ? -t - 2 * L : -t;
      const key = (a, b) => a * 1e3 + b;
      const other = key(neg(p), neg(q2));
      if (other > key(p, q2)) continue;
      out.push({ k: [(p * b1[0] + q2 * b2[0]) / (2 * L), (p * b1[1] + q2 * b2[1]) / (2 * L)], pair: other !== key(p, q2) });
    }
  }
  return out;
}
function expansion(eps, points, region, nBands, kernel, tick, known) {
  const r = region.values.length;
  const tables = regionTables(eps, region);
  const sets = [];
  const V2 = new Float64Array(points.length * nBands * r);
  const lambda = new Float64Array(points.length * nBands);
  points.forEach((p, i) => {
    const set = known?.[i] ?? blochSet(eps, p.k, nBands, kernel);
    sets.push(set);
    lambda.set(set.lambda, i * nBands);
    const v = overlaps(eps, set, region, tables);
    if (p.pair) for (let q2 = 0; q2 < v.length; q2++) v[q2] *= Math.SQRT2;
    V2.set(v, i * nBands * r);
    tick();
  });
  return { sets, V: V2, lambda, weight: points.map((p) => p.pair ? Math.SQRT2 : 1) };
}
function parityBlock(V2, region, even) {
  const r = region.values.length;
  const index = region.even.flatMap((e, m) => e === even ? [m] : []);
  const n = V2.length / r;
  const out = new Float64Array(n * index.length);
  for (let a = 0; a < n; a++) index.forEach((m, j) => {
    out[a * index.length + j] = V2[a * r + m];
  });
  return { V: out, index };
}
function cavityLevels(x, region, cells, lo, hi, kernel) {
  return [true, false].flatMap((even) => {
    const b = parityBlock(x.V, region, even);
    return modesInGap(x.lambda, b.V, b.index.length, cells, region.sign, lambdaOf(lo), lambdaOf(hi), kernel).map((l) => ({ ...l, even, V: b.V }));
  }).sort((p, q2) => p.lambda - q2.lambda);
}
function groups(levels) {
  const out = [];
  for (const l of levels) {
    const g = out[out.length - 1];
    if (g && Math.abs(l.lambda - g[0].lambda) < 2e-6 * l.lambda) g.push(l);
    else out.push([l]);
  }
  return out;
}
function synthesise(eps, terms, half2, n) {
  const { a1, a2 } = eps.lattice;
  const det = a1[0] * a2[1] - a1[1] * a2[0];
  const side = 2 * eps.M + 1;
  const re = new Float64Array(n * n);
  const im = new Float64Array(n * n);
  const S = new Float64Array(n * n);
  const T = new Float64Array(n * n);
  const X2 = Float64Array.from({ length: n }, (_, i) => -half2 + (i + 0.5) * 2 * half2 / n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [px, py] = [X2[i], -X2[j]];
    S[j * n + i] = (px * a2[1] - py * a2[0]) / det;
    T[j * n + i] = (a1[0] * py - a1[1] * px) / det;
  }
  const Q = 48;
  const cr = new Float64Array(Q);
  const ci = new Float64Array(Q);
  for (let q2 = 0; q2 < Q; q2++) {
    cr[q2] = Math.cos(TAU2 * q2 / Q);
    ci[q2] = Math.sin(TAU2 * q2 / Q);
  }
  const ur = new Float64Array(Q * Q);
  const ui = new Float64Array(Q * Q);
  for (const { k, coeff } of terms) {
    const Ar = new Float64Array(side * Q);
    const Ai = new Float64Array(side * Q);
    for (let m = 0; m < side; m++) for (let g = 0; g < side; g++) {
      const c2 = coeff[m * side + g];
      if (c2 !== 0) for (let q2 = 0; q2 < Q; q2++) {
        const p = ((g - eps.M) * q2 % Q + Q) % Q;
        Ar[m * Q + q2] += c2 * cr[p];
        Ai[m * Q + q2] += c2 * ci[p];
      }
    }
    ur.fill(0);
    ui.fill(0);
    for (let m = 0; m < side; m++) for (let qs = 0; qs < Q; qs++) {
      const p = ((m - eps.M) * qs % Q + Q) % Q;
      for (let qt = 0; qt < Q; qt++) {
        ur[qt * Q + qs] += Ar[m * Q + qt] * cr[p] - Ai[m * Q + qt] * ci[p];
        ui[qt * Q + qs] += Ar[m * Q + qt] * ci[p] + Ai[m * Q + qt] * cr[p];
      }
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * n + i;
      const s = (S[o] - Math.floor(S[o])) * Q;
      const t = (T[o] - Math.floor(T[o])) * Q;
      const [s0, t0] = [Math.floor(s) % Q, Math.floor(t) % Q];
      const [s1, t1] = [(s0 + 1) % Q, (t0 + 1) % Q];
      const [fs, ft] = [s - Math.floor(s), t - Math.floor(t)];
      const mix = (u) => (1 - ft) * ((1 - fs) * u[t0 * Q + s0] + fs * u[t0 * Q + s1]) + ft * ((1 - fs) * u[t1 * Q + s0] + fs * u[t1 * Q + s1]);
      const [a, b] = [mix(ur), mix(ui)];
      const ph = k[0] * X2[i] - k[1] * X2[j];
      const [c0, s0b] = [Math.cos(ph), Math.sin(ph)];
      re[o] += a * c0 - b * s0b;
      im[o] += a * s0b + b * c0;
    }
  }
  return { re, im };
}
function planeWaves(eps, x, V2, y, lambda) {
  const r = y.length;
  const N = eps.n;
  return x.sets.map((set, i) => {
    const nb = set.lambda.length;
    const f = x.weight[i];
    const coeff = new Float64Array(N);
    for (let a = 0; a < nb; a++) {
      let v = 0;
      for (let m = 0; m < r; m++) v += V2[(i * nb + a) * r + m] * y[m];
      const c2 = f * v / (set.lambda[a] - lambda);
      for (let g = 0; g < N; g++) coeff[g] += c2 * set.coeff[a * N + g];
    }
    return { k: set.k, coeff };
  });
}
function epsilonAt(s, d, x, y) {
  const h2 = s.lattice === "square" ? 1 : Math.sqrt(3) / 2;
  const row0 = Math.round(y / h2);
  for (let row = row0 - 1; row <= row0 + 1; row++) {
    const off = s.lattice === "square" ? 0 : row / 2;
    const col = Math.round(x - off);
    const changed = row === 0 && (d.type === "guide" || col === 0);
    if (Math.hypot(x - off - col, y - row * h2) < (changed ? d.radius : s.radius)) return s.epsIn;
  }
  return s.epsOut;
}
function angularOrder(re, half2, n) {
  const power = new Float64Array(7);
  for (const rho2 of [0.3, 0.45, 0.6, 0.75]) {
    const NP = 72;
    const e = Array.from({ length: NP }, (_, p) => {
      const t = TAU2 * p / NP;
      const i = Math.min(n - 1, Math.max(0, Math.floor((rho2 * Math.cos(t) + half2) / (2 * half2) * n)));
      const j = Math.min(n - 1, Math.max(0, Math.floor((half2 - rho2 * Math.sin(t)) / (2 * half2) * n)));
      return re[j * n + i];
    });
    for (let m = 0; m < power.length; m++) {
      let c2 = 0;
      let s = 0;
      e.forEach((v, p) => {
        c2 += v * Math.cos(TAU2 * m * p / NP);
        s += v * Math.sin(TAU2 * m * p / NP);
      });
      power[m] += (m === 0 ? 0.5 : 1) * (c2 * c2 + s * s) * rho2;
    }
  }
  return power.indexOf(Math.max(...power));
}
function normalised(re, im, half2, n) {
  let max = 0;
  for (let i = 0; i < re.length; i++) max = Math.max(max, Math.hypot(re[i], im ? im[i] : 0));
  const f = max > 0 ? 1 / max : 1;
  return { half: half2, n, re: Float32Array.from(re, (v) => v * f), im: im ? Float32Array.from(im, (v) => v * f) : new Float32Array(re.length) };
}
function widestTmGap(eps, kernel = getKernel()) {
  const path = zonePath(eps.lattice.kind, 20);
  const gaps = findGaps(path.k.map((k) => frequenciesAt(eps, k, "TM", 8, kernel)));
  const open = zoneGaps(eps, "TM", gaps, kernel).filter((g) => g.holds).sort((a, b) => b.gapMidgap - a.gapMidgap);
  return open.length ? { bottom: open[0].bottom, top: open[0].top, betweenBands: open[0].betweenBands } : null;
}
function cavityModes(eps, s, d, region, x0, x1, gap, kernel, samples) {
  const L = d.size;
  const cavity = [];
  const [centre, corner] = [x0, x1].map((x) => ({ g: groups(cavityLevels(x, region, L * L, gap.bottom, gap.top, kernel)) }));
  const flat = (g) => g.flatMap((q2) => q2.map((l) => omegaOf(l.lambda)));
  const [wc, wk] = [flat(centre.g), flat(corner.g)];
  const [pc, pk] = s.lattice === "square" ? [0.5, 0.5] : [0.25, 0.75];
  let at = 0;
  for (const g of centre.g) {
    const l = g[0];
    const partner = wk.length === wc.length ? wk.slice(at, at + g.length).reduce((q2, v) => q2 + v, 0) / g.length : null;
    at += g.length;
    const omegaCentre = omegaOf(l.lambda);
    const half2 = Math.min(L, 7) / 2;
    const n = samples * Math.min(L, 7);
    const f = synthesise(eps, planeWaves(eps, x0, l.V, l.y, l.lambda), half2, n);
    const e = l.even ? f.re : f.im;
    let sum = 0;
    let near2 = 0;
    let peak = 0;
    const da = (2 * half2 / n) ** 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -half2 + (i + 0.5) * 2 * half2 / n;
      const y = half2 - (j + 0.5) * 2 * half2 / n;
      const u = epsilonAt(s, d, x, y) * e[j * n + i] ** 2;
      sum += u * da;
      if (Math.hypot(x, y) < 1) near2 += u * da;
      peak = Math.max(peak, u);
    }
    cavity.push({
      omega: partner === null ? omegaCentre : pc * omegaCentre + pk * partner,
      omegaCentre,
      omegaCorner: partner,
      degeneracy: g.length,
      order: angularOrder(e, half2, n),
      localisation: near2 / sum,
      modeArea: sum / peak,
      field: normalised(e, null, half2, n)
    });
  }
  if (s.lattice === "hex") mergeDoublets(cavity);
  return { modes: cavity, levels: { centre: wc, corner: wk } };
}
var GUIDE_POINTS = 26;
var guidePoint = ({ k, bands, list: list2 }, branch) => ({ k, omega: list2.map((l) => l.omega), inPhase: list2.map((l) => omegaOf(l.lambda)), opposite: list2.map((l) => l.opposite), branch, bands });
function sameModes(a, b) {
  const out = a.map(() => null);
  const pairs = a.flatMap((p, i) => b.map((q2, j) => ({ i, j, o: Math.abs(p.y.reduce((s, v, m) => s + v * q2.y[m], 0)) }))).filter((p) => p.o >= 0.5).sort((p, q2) => q2.o - p.o);
  for (const { i, j } of pairs) if (out[i] === null && !out.includes(j)) out[i] = j;
  return out;
}
function guideWork(s, d, eps, gap, region, kernel) {
  const L = d.size;
  const { b1, b2 } = eps.lattice;
  const kOf = (kx, t) => [kx * b1[0] + t * b2[0], kx * b1[1] + t * b2[1]];
  const expansionAt = (kx, phase2 = 0) => expansion(eps, Array.from({ length: L }, (_, j) => ({ k: kOf(kx, (j - (L - 1) / 2 + phase2) / L), pair: false })), region, eps.n, kernel, () => {
  });
  const at = (i) => {
    const k = i / (2 * (GUIDE_POINTS - 1));
    const scan = Array.from({ length: s.lattice === "square" ? 13 : 24 }, (_, j) => frequenciesAt(eps, kOf(k, j / 24), "TM", 8, kernel));
    const bands = Array.from({ length: 7 }, (_, b) => [Math.min(...scan.map((r) => r[b])), Math.max(...scan.map((r) => r[b]))]);
    const list2 = [];
    if (region) {
      const ranges = openRanges(bands, gap.bottom, gap.top);
      const levelsOf2 = (x) => ranges.flatMap(([lo, hi]) => modesInGap(x.lambda, x.V, region.values.length, L, region.sign, lambdaOf(lo), lambdaOf(hi), kernel, lambdaOf(0.5 * (gap.bottom + gap.top))));
      const inPhase = levelsOf2(expansionAt(k));
      const other = inPhase.length ? levelsOf2(expansionAt(k, 0.5)) : [];
      sameModes(inPhase, other).forEach((j, i2) => {
        const [w, opposite] = [omegaOf(inPhase[i2].lambda), j === null ? null : omegaOf(other[j].lambda)];
        list2.push({ ...inPhase[i2], omega: opposite === null ? w : 0.5 * (w + opposite), opposite });
      });
      list2.sort((p, q2) => p.omega - q2.omega);
    }
    return { k, bands, list: list2 };
  };
  return { at, expansionAt };
}
function solveDefect(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const s = state.structure;
  const d = state.defect ?? DEFAULT_DEFECT;
  const problem = roundProblem(s);
  if (problem) throw new RangeError(problem);
  const M2 = Math.min(state.M, 7);
  const eps = inverseEpsilon(s, M2);
  const nBands = eps.n;
  const item = opts.item ?? direct;
  const gap = widestTmGap(eps, kernel);
  const region = defectRegion(s, d.radius);
  const cavity = [];
  let levels = { centre: [], corner: [] };
  let guide = [];
  let guideField = null;
  const trust = [fillFactorRow(s)];
  if (gap && region && d.type === "cavity") {
    const L = d.size;
    const meshes = [mesh(eps, L, false), mesh(eps, L, true)];
    const total = meshes[0].length + meshes[1].length;
    let done = 0;
    const tick = () => opts.onProgress?.({ done: ++done, total });
    const x = meshes.map((m) => expansion(eps, m, region, nBands, kernel, tick));
    const found = cavityModes(eps, s, d, region, x[0], x[1], gap, kernel, 32);
    cavity.push(...found.modes);
    levels = found.levels;
    trust.push(imagesRow(cavity.map((m) => m.omegaCorner === null ? NaN : (m.omegaCorner - m.omegaCentre) / (2 * m.omega)), L));
    const wc = levels.centre;
    if (wc.length && M2 > 4) {
      const less = inverseEpsilon(s, M2 - 2);
      const w = cavityLevels(expansion(less, mesh(less, L, false), region, less.n, kernel, () => {
      }), region, L * L, gap.bottom, gap.top, kernel).map((l) => omegaOf(l.lambda));
      trust.push(basisRow(w.length === wc.length ? Math.max(...w.map((v, i) => Math.abs(v / wc[i] - 1))) : NaN, M2));
    }
  } else if (gap && d.type === "guide") {
    const work = guideWork(s, d, eps, gap, region, kernel);
    const L = d.size;
    guide = [];
    let best = null;
    let before = [];
    let used = 0;
    for (let i = 0; i < GUIDE_POINTS; i++) {
      const at = item(`g${i}`, () => work.at(i));
      const { k: kx, list: list2 } = at;
      const branch = region ? linkBranches(before, list2.map((l) => l.y), region.mirror).map((b) => b ?? ++used) : [];
      before = list2.map((l, j) => ({ y: l.y, branch: branch[j] }));
      for (const l of list2) {
        const w = l.omega;
        const score = Math.abs(w - 0.5 * (gap.bottom + gap.top));
        if (w > gap.bottom && w < gap.top && (!best || score < best.score)) best = { score, k: kx, omega: w, l };
      }
      guide.push(guidePoint(at, branch));
      opts.onProgress?.({ done: i + 1, total: GUIDE_POINTS, point: guide[i] });
    }
    if (best && region) {
      const half2 = 3.5;
      const n = 224;
      const x = work.expansionAt(best.k);
      const f = synthesise(eps, planeWaves(eps, x, x.V, best.l.y, best.l.lambda), half2, n);
      const pairs = guide.flatMap((g) => g.opposite.map((o, j) => o === null ? NaN : (o - g.inPhase[j]) / (2 * g.omega[j])));
      trust.push(imagesRow(pairs.filter(Number.isFinite), L, pairs));
      if (M2 > 4) {
        const less = guideWork(s, d, inverseEpsilon(s, M2 - 2), gap, region, kernel).expansionAt(best.k);
        const w = omegaOf(best.l.lambda);
        const ws = modesInGap(less.lambda, less.V, region.values.length, L, region.sign, lambdaOf(gap.bottom), lambdaOf(gap.top), kernel).map((l) => Math.abs(omegaOf(l.lambda) / w - 1));
        trust.push(basisRow(ws.length ? Math.min(...ws) : NaN, M2));
      }
      guideField = { k: best.k, omega: best.omega, groupIndex: groupIndexOf(guide, best.k, best.omega), field: normalised(f.re, f.im, half2, n) };
    } else if (region) {
      trust.push(imagesRow([], L));
    }
  }
  const body = {
    kind: "defect",
    request: { structure: s, M: M2, defect: d },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    gap,
    cavity,
    levels,
    guide,
    guideField,
    trust
  };
  return { ...body, hash: hashOf({ ...body, cavity: cavity.map(({ field: _f, ...m }) => m), guideField: guideField ? { ...guideField, field: null } : null }) };
}
function mergeDoublets(modes) {
  for (let i = 0; i + 1 < modes.length; i++) {
    const [a, b] = [modes[i], modes[i + 1]];
    if (a.order === 0 || a.order === 3 || a.order !== b.order || a.degeneracy + b.degeneracy !== 2) continue;
    if (Math.min(b.omega - a.omega, Math.abs(b.omegaCentre - a.omegaCentre)) > 15e-4 * a.omega) continue;
    const corner = a.omegaCorner !== null && b.omegaCorner !== null ? 0.5 * (a.omegaCorner + b.omegaCorner) : null;
    modes.splice(i, 2, { ...a, omega: 0.5 * (a.omega + b.omega), omegaCentre: 0.5 * (a.omegaCentre + b.omegaCentre), omegaCorner: corner, degeneracy: 2 });
  }
}
function openRanges(bands, bottom, top) {
  const mid = 0.5 * (bottom + top);
  const below = Math.max(0, ...bands.filter((b) => b[1] < mid).map((b) => b[1]));
  const above = Math.min(...bands.filter((b) => b[0] > mid).map((b) => b[0]));
  return Number.isFinite(above) && above > below ? [[below, above]] : [];
}
function linkBranches(before, now, mirror) {
  const parity = (y) => {
    const e = y.reduce((s, v, m) => s + (mirror[m] ? v * v : 0), 0) / y.reduce((s, v) => s + v * v, 0);
    return e > 0.9 ? 1 : e < 0.1 ? -1 : 0;
  };
  const [pa, pb] = [before.map((b) => parity(b.y)), now.map(parity)];
  const pairs = before.flatMap((b, i) => now.map((y, j) => ({ i, j, o: pa[i] !== 0 && pa[i] === pb[j] ? Math.abs(y.reduce((s, v, m) => s + v * b.y[m], 0)) : 0 }))).filter((p) => p.o >= 0.8).sort((p, q2) => q2.o - p.o);
  const kept = [];
  for (const p of pairs) {
    if (kept.every((q2) => q2.i !== p.i && q2.j !== p.j && (pa[q2.i] !== pa[p.i] || q2.i < p.i === q2.j < p.j))) kept.push(p);
  }
  return now.map((_, j) => {
    const p = kept.find((q2) => q2.j === j);
    return p ? before[p.i].branch : null;
  });
}
function groupIndexOf(guide, k, omega) {
  const i = guide.findIndex((g) => g.k === k);
  if (i === 0 || i === guide.length - 1) return null;
  const own = guide[i].branch[guide[i].omega.indexOf(omega)];
  const on = (g) => g?.omega[g.branch.indexOf(own)] ?? NaN;
  const [a, b] = [on(guide[i - 1]), on(guide[i + 1])];
  const dk = guide[1].k - guide[0].k;
  const slope = Number.isFinite(a) && Number.isFinite(b) ? (b - a) / (2 * dk) : Number.isFinite(b) ? (b - omega) / dk : (omega - a) / dk;
  return Number.isFinite(slope) ? 1 / Math.abs(slope) : null;
}
function imagesRow(shifts, L, guided) {
  if (!shifts.length && !guided?.length) {
    return { id: "defect-images", label: "Neighbouring copies", value: null, display: "no mode", level: "info", detail: "not applicable: no mode was found in the gap, so there is no frequency for the copies to shift" };
  }
  const v = shifts.length ? Math.max(...shifts.map(Math.abs)) : NaN;
  const ok = Number.isFinite(v);
  return {
    id: "defect-images",
    label: "Neighbouring copies",
    value: ok ? v : null,
    display: ok ? v.toExponential(1) : "not paired",
    level: ok ? level(v, 5e-3, 0.02) : "amber",
    detail: guided ? `the row repeats every ${L} rows; this is how far the copies pull a frequency either way, at the worst point of the curve. The mean of both is shown, which is closer${guided.length > shifts.length ? `, except at ${guided.length - shifts.length} of ${guided.length} points by the crystal's bands, where only one solve finds the mode` : ""}. Green below 5e-3, amber below 2e-2: use more cells` : `the defect repeats every ${L} cells; this is how far the copies pull the frequency either way${shifts.length > 1 || ok ? ". Green below 5e-3, amber below 2e-2: use more cells" : ": a mode sits at the edge of the gap, use more cells"}`
  };
}
function basisRow(v, M2) {
  const ok = Number.isFinite(v);
  return {
    id: "defect-basis",
    label: `Plane waves, M = ${M2 - 2} against ${M2}`,
    value: ok ? v : null,
    display: ok ? v.toExponential(1) : "a mode differs",
    level: ok ? level(v, 5e-3, 0.02) : "amber",
    detail: "relative change of the frequency with fewer plane waves; what is still missing is smaller. Green below 5e-3, amber below 2e-2"
  };
}

// ../../packages/engine/src/edge-strip.ts
var TAU3 = 2 * Math.PI;
function stripWaves(rows, M2) {
  const L = 2 * rows;
  const lat = lattice("hex");
  const reach2 = (2 * M2 + 1) * Math.sqrt(TAU3 * TAU3 / lat.area / Math.PI) * (1 + 1e-9);
  const mMax = Math.floor(reach2 / TAU3);
  const waves = Array.from({ length: L }, () => []);
  let lMax = 0;
  for (let m = -mMax; m <= mMax; m++) {
    const x = TAU3 * m;
    const yMax = Math.sqrt(Math.max(0, reach2 * reach2 - x * x));
    const span = yMax * Math.sqrt(3) / TAU3;
    for (let l = Math.ceil((m - span) * L / 2); l <= Math.floor((m + span) * L / 2); l++) {
      waves[(l % L + L) % L].push({ x, y: TAU3 * (2 * l / L - m) / Math.sqrt(3), m, l });
      lMax = Math.max(lMax, Math.abs(l));
    }
  }
  const mirror = waves.map((set, j) => {
    const at = new Map(waves[(L - j) % L].map((w, i) => [`${w.m},${w.l}`, i]));
    return Int32Array.from(set, (w) => at.get(`${w.m},${w.m * L - w.l}`));
  });
  const share = [new Float64Array(L), new Float64Array(L)];
  for (let r = 1 - rows; r <= rows; r++) for (let d = 0; d < L; d++) share[Math.abs(r) <= (rows - 1) / 2 ? 0 : 1][d] += Math.cos(TAU3 * r * d / L) / L;
  return { waves, mirror, mMax, lMax, H: 4 * mMax + 1, W: 4 * lMax + 1, share };
}
function orthonormal(rows) {
  const out = [];
  const length = (v) => Math.sqrt(v.reduce((a, x) => a + x * x, 0));
  for (const r of rows) {
    const before = length(r);
    if (!(before > 1e-9)) continue;
    const v = r.map((x) => x / before);
    for (let pass = 0; pass < 2; pass++) for (const u of out) {
      let d = 0;
      for (let i = 0; i < v.length; i++) d += u[i] * v[i];
      for (let i = 0; i < v.length; i++) v[i] -= d * u[i];
    }
    const after = length(v);
    if (after > 1e-6) out.push(v.map((x) => x / after));
  }
  return out;
}
function timesRows(A, rows, cols, vs, kernel) {
  if (kernel?.timesRows && vs.length > 2) {
    const all = new Float64Array(vs.length * cols);
    vs.forEach((v, i) => all.set(v, i * cols));
    return kernel.timesRows(A, rows, cols, all);
  }
  const out = new Float64Array(vs.length * rows);
  const four = rows - rows % 4;
  for (let p = 0; p < four; p += 4) {
    const o0 = p * cols;
    const o1 = o0 + cols;
    const o2 = o1 + cols;
    const o3 = o2 + cols;
    for (let at = 0; at < vs.length; at += 2) {
      const v = vs[at];
      const w = vs[at + 1] ?? v;
      let d0 = 0;
      let d1 = 0;
      let d2 = 0;
      let d3 = 0;
      let e0 = 0;
      let e1 = 0;
      let e2 = 0;
      let e3 = 0;
      for (let q2 = 0; q2 < cols; q2++) {
        const x = v[q2];
        const y = w[q2];
        const a0 = A[o0 + q2];
        const a1 = A[o1 + q2];
        const a2 = A[o2 + q2];
        const a3 = A[o3 + q2];
        d0 += a0 * x;
        d1 += a1 * x;
        d2 += a2 * x;
        d3 += a3 * x;
        e0 += a0 * y;
        e1 += a1 * y;
        e2 += a2 * y;
        e3 += a3 * y;
      }
      const o = at * rows + p;
      out[o] = d0;
      out[o + 1] = d1;
      out[o + 2] = d2;
      out[o + 3] = d3;
      if (at + 1 < vs.length) {
        out[o + rows] = e0;
        out[o + rows + 1] = e1;
        out[o + rows + 2] = e2;
        out[o + rows + 3] = e3;
      }
    }
  }
  vs.forEach((v, at) => {
    for (let p = four; p < rows; p++) {
      let d = 0;
      for (let q2 = 0; q2 < cols; q2++) d += A[p * cols + q2] * v[q2];
      out[at * rows + p] = d;
    }
  });
  return out;
}
var dot = (a, b) => {
  let d = 0;
  for (let i = 0; i < a.length; i++) d += a[i] * b[i];
  return d;
};
var halfDot = (a, b) => a.reduce((sum, v, j) => sum + dot(v, b[j]), 0);
var TOO_HIGH = [0.01, 3e-3, 5e-4];
function correctedModes({ pool, between: between2, apply, correction }, parity, range, kernel) {
  const parts = pool.map((p) => p.part(parity));
  const start = parts.map((_, j) => parts.slice(0, j).reduce((a, [from, to]) => a + to - from, 0));
  const n0 = parts.reduce((a, [from, to]) => a + to - from, 0);
  const first = new Float64Array(n0 * n0);
  for (let j = 0; j < pool.length; j++) for (let i = 0; i <= j; i++) {
    const element = between2(parity, i, j);
    for (let r = parts[i][0]; r < parts[i][1]; r++) for (let c2 = parts[j][0]; c2 < parts[j][1]; c2++) {
      const [at, to] = [start[i] + r - parts[i][0], start[j] + c2 - parts[j][0]];
      first[at * n0 + to] = first[to * n0 + at] = element(r, c2);
    }
  }
  const added = [];
  const onStart = (f) => {
    const out = new Float64Array(n0);
    parts.forEach(([from, to], j) => {
      for (let r = from; r < to; r++) out[start[j] + r - from] = dot(pool[j].h[r], f[j]);
    });
    return out;
  };
  const ritz = (top) => {
    const n = n0 + added.length;
    const K2 = new Float64Array(n * n);
    for (let r = 0; r < n0; r++) K2.set(first.subarray(r * n0, (r + 1) * n0), r * n);
    added.forEach(({ row }, v) => row.forEach((x, q2) => {
      K2[(n0 + v) * n + q2] = K2[q2 * n + n0 + v] = x;
    }));
    const { values, vectors } = kernel.eigSym(K2, n);
    return Array.from({ length: n }, (_, v) => v).filter((v) => values[v] > range[0] && values[v] < top).map((v) => {
      const h2 = pool.map((p) => new Float64Array(p.h[0].length));
      const add3 = (f, into, y) => {
        for (let q2 = 0; q2 < f.length; q2++) into[q2] += y * f[q2];
      };
      parts.forEach(([from, to], j) => {
        for (let r = from; r < to; r++) add3(pool[j].h[r], h2[j], vectors[(start[j] + r - from) * n + v]);
      });
      added.forEach((c2, a) => c2.h.forEach((f, j) => add3(f, h2[j], vectors[(n0 + a) * n + v])));
      return { lambda: values[v], h: h2 };
    });
  };
  for (const high of TOO_HIGH) {
    const now = ritz(range[1] * (1 + high) ** 2);
    const images = apply(parity, now.map((m) => m.h));
    const fresh = [];
    now.forEach(({ lambda, h: h2 }, v) => {
      const t = correction(images[v].Kh.map((f, j) => f.map((x, q2) => x - lambda * h2[j][q2])), lambda);
      const before = Math.sqrt(halfDot(t, t));
      for (let pass = 0; pass < 2; pass++) {
        const c2 = onStart(t);
        parts.forEach(([from, to], j) => {
          for (let r = from; r < to; r++) {
            const y = c2[start[j] + r - from];
            const f = pool[j].h[r];
            for (let q2 = 0; q2 < f.length; q2++) t[j][q2] -= y * f[q2];
          }
        });
        for (const u of [...added.map((a) => a.h), ...fresh]) {
          const y = halfDot(u, t);
          u.forEach((f, j) => {
            for (let q2 = 0; q2 < f.length; q2++) t[j][q2] -= y * f[q2];
          });
        }
      }
      const length = Math.sqrt(halfDot(t, t));
      if (length > 1e-6 * before && length > 1e-12) fresh.push(t.map((f) => f.map((x) => x / length)));
    });
    if (!fresh.length) break;
    const of = apply(parity, fresh);
    fresh.forEach((h2, v) => added.push({ h: h2, row: Float64Array.from([...onStart(of[v].Kh), ...added.map((a) => halfDot(a.h, of[v].Kh)), halfDot(h2, of[v].Kh)]) }));
  }
  return ritz(range[1]);
}

// ../../packages/engine/src/edge-te.ts
var TAU4 = 2 * Math.PI;
var START_MODES = 8;
function halfProduct(delta, p, n) {
  const rows = timesRows(p, n, n, Array.from({ length: n }, (_, i) => delta.subarray(i * n, (i + 1) * n)));
  const out = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) out[i * n + j] = out[j * n + i] = 0.5 * (rows[i * n + j] + rows[j * n + i]);
  return out;
}
function teStrip(a, b, rows, M2, across = false) {
  const L = 2 * rows;
  const lat = lattice("hex");
  const { waves, mirror, mMax, lMax, H, W, share } = stripWaves(rows, M2);
  const middle = 2 * mMax * W + 2 * lMax;
  const corners = Array.from({ length: 6 }, (_, i) => [Math.cos((2 * i + 1) * Math.PI / 6) / Math.sqrt(3), Math.sin((2 * i + 1) * Math.PI / 6) / Math.sqrt(3)]);
  const table = new Float64Array(H * W);
  for (let i = 0; i < H; i++) for (let k = 0; k < W; k++) {
    const [dm, dl] = [i - 2 * mMax, k - 2 * lMax];
    const part = share[0][(dl % L + L) % L];
    table[i * W + k] = dm === 0 && dl === 0 ? part : Math.abs(part) < 1e-14 ? 0 : part * polygonIntegral(corners, TAU4 * dm, TAU4 * (2 * dl / L - dm) / Math.sqrt(3)) / lat.area;
  }
  const R = Math.ceil(Math.max(mMax, lMax / L));
  const side = 4 * R + 1;
  const crystals = [a, b].map((s) => {
    const centres = rodCentres(s);
    const [eps, inv] = [new Float64Array(side * side), new Float64Array(side * side)];
    for (let dm = -2 * R; dm <= 2 * R; dm++) for (let dn = -2 * R; dn <= 2 * R; dn++) {
      const at = (dm + 2 * R) * side + dn + 2 * R;
      const [x, y] = [dm * lat.b1[0] + dn * lat.b2[0], dm * lat.b1[1] + dn * lat.b2[1]];
      eps[at] = inclusionCoefficient(s, lat, centres, s.epsIn, s.epsOut, x, y);
      inv[at] = inclusionCoefficient(s, lat, centres, 1 / s.epsIn, 1 / s.epsOut, x, y);
    }
    return { eps, inv, normals: normalTables(s, lat, R) };
  });
  const kappa = waves.slice(0, rows + 1).map((set) => {
    const n = set.length;
    const matrix = (t) => {
      const out = new Float64Array(n * n);
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) out[i * n + k] = t[(set[i].m - set[k].m + 2 * R) * side + (set[i].l - set[k].l) / L + 2 * R];
      return out;
    };
    const one = ({ eps, inv, normals }) => {
      const laurent = matrix(eps);
      const inverse2 = invertSpd(matrix(inv), n);
      const delta = laurent.map((v, i) => v - inverse2[i]);
      const [c2, s] = normals.map((t) => halfProduct(delta, matrix(t), n));
      const full = new Float64Array(4 * n * n);
      for (let i = 0; i < n; i++) for (let k2 = 0; k2 < n; k2++) {
        const o = i * n + k2;
        const mean2 = 0.25 * (laurent[o] + inverse2[o] + laurent[k2 * n + i] + inverse2[k2 * n + i]);
        full[i * 2 * n + k2] = mean2 - c2[o];
        full[(n + i) * 2 * n + n + k2] = mean2 + c2[o];
        full[i * 2 * n + n + k2] = full[(n + i) * 2 * n + k2] = -s[o];
      }
      const k = invertSpd(full, 2 * n);
      const block2 = (r, q2) => {
        const out = new Float64Array(n * n);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out[i * n + j] = 0.5 * (k[(r + i) * 2 * n + q2 + j] + k[(q2 + j) * 2 * n + r + i]);
        return out;
      };
      return { xx: block2(0, 0), yy: block2(n, n), xy: block2(0, n) };
    };
    return [one(crystals[0]), one(crystals[1])];
  });
  const inverses = (set) => crystals.map(({ eps }) => {
    const n = set.length;
    return invertSpd(Float64Array.from({ length: n * n }, (_, o) => {
      const [p, q2] = [set[Math.floor(o / n)], set[o % n]];
      return eps[(p.m - q2.m + 2 * R) * side + (p.l - q2.l) / L + 2 * R];
    }), n);
  });
  return { pol: "TE", crystals: [a, b], rows, waves, mirror, table, width: W, middle, kappa, ...across ? { eta: waves.slice(0, rows + 1).map(inverses) } : {} };
}
function allTeModes(s, j, which, k, kernel) {
  const set = s.waves[j];
  const n = set.length;
  const { xx, yy, xy } = s.kappa[j][which];
  const A = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let l = 0; l <= i; l++) {
    const [xi, yi, xl, yl] = [k + set[i].x, set[i].y, k + set[l].x, set[l].y];
    A[i * n + l] = yi * xx[i * n + l] * yl + xi * yy[i * n + l] * xl - yi * xy[i * n + l] * xl - xi * xy[l * n + i] * yl;
  }
  return kernel.eigSym(A, n);
}
var column = (vectors, n, b) => Float64Array.from({ length: n }, (_, i) => vectors[i * n + b]);
function ownTeModes(s, j, which, k, count, kernel) {
  const { values, vectors } = allTeModes(s, j, which, k, kernel);
  return { lambda: Array.from(values.subarray(0, count), (v) => Math.max(0, v)), c: Array.from({ length: count }, (_, b) => column(vectors, s.waves[j].length, b)) };
}
var matrices = /* @__PURE__ */ new WeakMap();
function matricesOf(s) {
  const known = matrices.get(s);
  if (known) return known;
  const { rows, waves, table, width: width2, middle, kappa } = s;
  const joinedKappa = (of) => kappa.map((_, j) => {
    const n = waves[j].length;
    const [xx, yy, xy] = [of("xx", j), of("yy", j), of("xy", j)];
    const out = new Float64Array(4 * n * n);
    for (let i = 0; i < n; i++) for (let l = 0; l < n; l++) {
      const o = i * n + l;
      out[2 * i * n + l] = xx(o);
      out[2 * (i + n) * n + l + n] = yy(o);
      out[2 * i * n + l + n] = out[2 * (l + n) * n + i] = xy(o);
    }
    return out;
  });
  const self = (j) => j === 0 || j === rows;
  const windows = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: rows + 1 }, (__, j) => {
    const [left, right] = [waves[i], waves[j]];
    const nr = right.length;
    const at = Int32Array.from(right, (w) => w.m * width2 + w.l);
    const image = Int32Array.from(right, (w) => w.m * width2 + 2 * rows * w.m - w.l);
    const f = (self(i) ? Math.SQRT1_2 : 1) * (self(j) ? Math.SQRT1_2 : 1);
    const [sum, difference] = [new Float64Array(left.length * nr), new Float64Array(left.length * nr)];
    for (let p = 0; p < left.length; p++) {
      const from = left[p].m * width2 + left[p].l + middle;
      for (let q2 = 0; q2 < nr; q2++) {
        const [plain, turned] = [f * table[from - at[q2]], f * table[from - image[q2]]];
        sum[p * nr + q2] = plain + turned;
        difference[p * nr + q2] = plain - turned;
      }
    }
    return [sum, difference];
  }));
  const made = {
    base: joinedKappa((part, j) => (o) => kappa[j][1][part][o]),
    change: joinedKappa((part, j) => (o) => kappa[j][0][part][o] - kappa[j][1][part][o]),
    windows
  };
  matrices.set(s, made);
  return made;
}
function through(kappa, ds, kernel) {
  if (!ds.length) return [];
  const n = ds[0][0].length;
  const out = timesRows(kappa, 2 * n, 2 * n, ds.map(([x, y]) => {
    const v = new Float64Array(2 * n);
    v.set(x);
    v.set(y, n);
    return v;
  }), kernel);
  return ds.map((_, v) => [out.subarray(2 * v * n, (2 * v + 1) * n), out.subarray((2 * v + 1) * n, (2 * v + 2) * n)]);
}
function teStripModes(s, kOver, window, kernel, fields, modes) {
  const k = TAU4 * kOver;
  const { rows, waves, mirror } = s;
  const own = Array.from({ length: rows + 1 }, (_, j) => [0, 1].map((w) => allTeModes(s, j, w, k, kernel)));
  const levels = own.map((pair2) => pair2.map(({ values }) => Array.from(values.subarray(0, modes), (v) => Math.max(0, v))));
  const range = window(levels);
  if (!range) return { own: levels, even: [], odd: [] };
  const { base, change, windows } = matricesOf(s);
  const self = (j) => j === 0 || j === rows;
  const curl2 = (h2, j) => {
    const [x, y] = [new Float64Array(h2.length), new Float64Array(h2.length)];
    for (let i = 0; i < h2.length; i++) {
      x[i] = waves[j][i].y * h2[i];
      y[i] = -(k + waves[j][i].x) * h2[i];
    }
    return [x, y];
  };
  const pool = own.map((pair2, j) => {
    const vs = pair2.flatMap(({ vectors }) => Array.from({ length: START_MODES }, (_, b) => column(vectors, waves[j].length, b)));
    const of = (parity) => orthonormal(vs.map((v) => v.map((x, i) => x + parity * v[mirror[j][i]])));
    const [even, odd] = self(j) ? [of(1), of(-1)] : [orthonormal(vs), []];
    const h2 = [...even, ...odd];
    const D = h2.map((c2) => curl2(c2, j));
    return { h: h2, D, base: through(base[j], D, kernel), extra: through(change[j], D, kernel), part: (parity) => !self(j) ? [0, h2.length] : parity > 0 ? [0, even.length] : [even.length, h2.length] };
  });
  const joined = pool.map((right, j) => pool.slice(0, j + 1).map((left, i) => {
    const [nl, nr, ni, nj] = [waves[i].length, waves[j].length, left.h.length, right.h.length];
    return [0, 1].map((part) => windows[i][j].map((w) => {
      const products2 = timesRows(w, nl, nr, [...right.extra.map((e) => e[part]), ...right.D.map((d) => d[part])], kernel);
      const byD = timesRows(products2.subarray(0, nj * nl), nj, nl, left.D.map((d) => d[part]), kernel);
      const byExtra = timesRows(products2.subarray(nj * nl), nj, nl, left.extra.map((e) => e[part]), kernel);
      return Float64Array.from({ length: ni * nj }, (_, o) => 0.5 * (byD[o] + byExtra[o]));
    }));
  }));
  const apply = (parity, hs) => {
    if (!hs.length) return [];
    const sets = Array.from({ length: rows + 1 }, (_, j) => {
      const D = hs.map((h2) => curl2(h2[j], j));
      return { D, extra: through(change[j], D, kernel), E: through(base[j], D, kernel) };
    });
    const which = [parity > 0 ? 1 : 0, parity > 0 ? 0 : 1];
    sets.forEach(({ E }, i) => {
      const n = waves[i].length;
      const sum = hs.map(() => ({ e: [new Float64Array(n), new Float64Array(n)], d: [new Float64Array(n), new Float64Array(n)] }));
      sets.forEach(({ D, extra }, j) => {
        for (const part of [0, 1]) {
          const products2 = timesRows(windows[i][j][which[part]], n, waves[j].length, hs.flatMap((_, v) => [extra[v][part], D[v][part]]), kernel);
          sum.forEach(({ e, d }, v) => {
            const [ep, dp] = [e[part], d[part]];
            for (let q2 = 0; q2 < n; q2++) {
              ep[q2] += products2[2 * v * n + q2];
              dp[q2] += products2[(2 * v + 1) * n + q2];
            }
          });
        }
      });
      const back = through(change[i], sum.map(({ d }) => d), kernel);
      E.forEach((into, v) => {
        for (const part of [0, 1]) for (let q2 = 0; q2 < n; q2++) into[part][q2] += 0.5 * (sum[v].e[part][q2] + back[v][part][q2]);
      });
    });
    return hs.map((_, v) => ({
      Kh: sets.map(({ E }, j) => E[v][0].map((x, i) => waves[j][i].y * x - (k + waves[j][i].x) * E[v][1][i])),
      Ey: sets.map(({ E }) => E[v][1])
    }));
  };
  const correction = (r, lambda) => r.map((v, j) => {
    const n = v.length;
    const out = new Float64Array(n);
    for (const { values, vectors } of own[j]) {
      const c2 = new Float64Array(n);
      for (let i = 0; i < n; i++) for (let b = START_MODES; b < n; b++) c2[b] += vectors[i * n + b] * v[i];
      for (let b = START_MODES; b < n; b++) c2[b] *= -0.5 / (values[b] - lambda);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let b = START_MODES; b < n; b++) sum += vectors[i * n + b] * c2[b];
        out[i] += sum;
      }
    }
    return out;
  });
  const between2 = (parity, i, j) => {
    const [[x0, x1], [y0, y1]] = joined[j][i];
    const [a, b] = [pool[i], pool[j]];
    const nj = b.h.length;
    return (r, c2) => {
      const o = r * nj + c2;
      const inside = i === j ? 0.5 * (dot(a.D[r][0], b.base[c2][0]) + dot(a.D[r][1], b.base[c2][1]) + dot(a.D[c2][0], b.base[r][0]) + dot(a.D[c2][1], b.base[r][1])) : 0;
      return (parity > 0 ? x1[o] + y0[o] : x0[o] + y1[o]) + inside;
    };
  };
  const solve2 = (parity) => {
    const found = correctedModes({ pool, between: between2, apply, correction }, parity, range, kernel);
    return apply(parity, found.map((m) => m.h)).map(({ Ey }, v) => {
      const { lambda, h: h2 } = found[v];
      const mode = { lambda, velocity: -halfDot(h2, Ey) / Math.sqrt(lambda) };
      if (!fields) return mode;
      const coeff = waves.map((set) => new Float64Array(set.length));
      h2.forEach((f, j) => f.forEach((c2, q2) => {
        coeff[j][q2] += self(j) ? c2 : c2 * Math.SQRT1_2;
        if (!self(j)) coeff[2 * rows - j][mirror[j][q2]] += parity * c2 * Math.SQRT1_2;
      }));
      return { ...mode, coeff };
    });
  };
  return { own: levels, even: solve2(1), odd: solve2(-1) };
}

// ../../packages/engine/src/sheet-matrix.ts
function gauss(n) {
  const x = new Float64Array(n);
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let t = Math.cos(Math.PI * (i + 0.75) / (n + 0.5));
    let dp = 0;
    for (let it = 0; it < 50; it++) {
      let [p0, p1] = [1, t];
      for (let j = 2; j <= n; j++) [p0, p1] = [p1, ((2 * j - 1) * t * p1 - (j - 1) * p0) / j];
      dp = n * (t * p1 - p0) / (t * t - 1);
      const dt = p1 / dp;
      t -= dt;
      if (Math.abs(dt) < 1e-15) break;
    }
    x[i] = (1 + t) / 2;
    w[i] = 1 / ((1 - t * t) * dp * dp);
  }
  return { x, w };
}
var NQ = 24;
var { x: ZQ, w: WQ } = gauss(NQ);
var OVERLAP_CUT = 1e-7;
var MOST_FUNCTIONS = 20;
function products(x, r, y, n, out) {
  const at = r * NQ;
  let c2 = 0;
  for (; c2 + 4 <= n; c2 += 4) {
    const [y0, y1, y2, y3] = [c2 * NQ, (c2 + 1) * NQ, (c2 + 2) * NQ, (c2 + 3) * NQ];
    let t0 = 0;
    let t1 = 0;
    let t2 = 0;
    let t3 = 0;
    for (let q2 = 0; q2 < NQ; q2++) {
      const v = x[at + q2];
      t0 += v * y[y0 + q2];
      t1 += v * y[y1 + q2];
      t2 += v * y[y2 + q2];
      t3 += v * y[y3 + q2];
    }
    out[c2] = t0;
    out[c2 + 1] = t1;
    out[c2 + 2] = t2;
    out[c2 + 3] = t3;
  }
  for (; c2 < n; c2++) {
    let t = 0;
    for (let q2 = 0; q2 < NQ; q2++) t += x[at + q2] * y[c2 * NQ + q2];
    out[c2] = t;
  }
}
function assemble(eps, waves, under = null) {
  const at = [];
  let size2 = 0;
  for (const w of waves) {
    at.push(size2);
    size2 += w.s.n + w.p.n;
  }
  const a = new Float64Array(size2 * size2);
  const along = new Float64Array(MOST_FUNCTIONS);
  const up = new Float64Array(MOST_FUNCTIONS);
  const put = (n, B, row, C, col, inPlane, vertical, tail) => {
    for (let r = 0; r < n[0]; r++) {
      products(B.along, r, C.along, n[1], along);
      if (vertical !== 0) products(B.up, r, C.up, n[1], up);
      for (let c2 = 0; c2 < n[1]; c2++) {
        let t = along[c2] * inPlane;
        if (vertical !== 0) t += vertical * up[c2];
        a[(row + r) * size2 + col + c2] += tail ? t + tail[r * n[0] + c2] : t;
      }
    }
  };
  const layer = (crystal, of, tails) => {
    const { n, eta } = crystal;
    const { xx, yy, xy } = teMatrices(crystal);
    for (let i = 0; i < n; i++) {
      const u = waves[i];
      for (let j = 0; j <= i; j++) {
        const v = waves[j];
        const [xxij, yyij, xyij, yxij] = [xx[i * n + j], yy[i * n + j], xy[i * n + j], xy[j * n + i]];
        const ss = u.y * xxij * v.y + u.x * yyij * v.x - u.y * xyij * v.x - u.x * yxij * v.y;
        const sp = u.y * xxij * v.x - u.x * yyij * v.y + u.y * xyij * v.y - u.x * yxij * v.x;
        const ps = u.x * xxij * v.y - u.y * yyij * v.x - u.x * xyij * v.x + u.y * yxij * v.y;
        const pp = u.x * xxij * v.x + u.y * yyij * v.y + u.x * xyij * v.y + u.y * yxij * v.x;
        const own = tails && i === j;
        put([u.s.n, v.s.n], of(u.s), at[i], of(v.s), at[j], ss, 0, own ? u.s.tail : null);
        put([u.s.n, v.p.n], of(u.s), at[i], of(v.p), at[j] + v.s.n, sp, 0, null);
        put([u.p.n, v.s.n], of(u.p), at[i] + u.s.n, of(v.s), at[j], ps, 0, null);
        put([u.p.n, v.p.n], of(u.p), at[i] + u.s.n, of(v.p), at[j] + v.s.n, pp, eta[i * n + j], own ? u.p.tail : null);
      }
    }
  };
  layer(eps, (p) => p, true);
  if (under) layer(under, (p) => p.under, false);
  return { a, size: size2, at };
}

// ../../packages/engine/src/sheet-below.ts
var phase = (eps, top, h2, type, q2, below, above) => {
  const [b, t] = type === "s" ? [1, 1] : [eps, eps / top];
  return q2 * h2 - Math.atan2(b * below, q2) - Math.atan2(t * above, q2);
};
var root = (x) => Math.sqrt(Math.max(x, 0));
function bisect(F, a, b) {
  for (let it = 0; it < 60; it++) {
    const m = (a + b) / 2;
    if (F(m) > 0) b = m;
    else a = m;
  }
  return (a + b) / 2;
}
function filmMode(eps, top, h2, g, type, omega2) {
  const q2 = root(eps * omega2 - g * g);
  const [below, above] = [root(g * g - omega2), root(g * g - top * omega2)];
  const alpha = Math.atan2((type === "s" ? 1 : eps) * below, q2);
  return { eps, omega2, q: q2, alpha, below, above, atBottom: Math.cos(alpha), atTop: Math.cos(q2 * h2 - alpha) };
}
function filmOnBelow(eps, top, h2, g, type, n) {
  if (!(eps > 1)) return null;
  const F = (w) => phase(eps, top, h2, type, root(eps * w - g * g), root(g * g - w), root(g * g - top * w)) - n * Math.PI;
  if (F(g * g * (1 - 1e-9)) <= 0) return null;
  return filmMode(eps, top, h2, g, type, bisect(F, g * g / eps, g * g));
}
function tailMode(decay, top, h2, g, type) {
  const omega2 = g * g - decay * decay;
  const above = root(g * g - top * omega2);
  const epsAt = (q3) => (q3 * q3 + g * g) / omega2;
  const q2 = bisect((x) => phase(epsAt(x), top, h2, type, x, decay, above), 1e-9, Math.PI / h2);
  return filmMode(epsAt(q2), top, h2, g, type, omega2);
}
var counts = (h2, basis, near2) => {
  const more = h2 > 1.5 ? 2 : 0;
  return basis === "full" ? { s: 4 + more, p: 3 + more } : basis === "light" || near2 ? { s: 3 + more, p: 2 + more } : { s: 2 + more, p: 1 + more };
};
var nodesUnder = (depth) => ({ z: Float64Array.from(ZQ, (u) => -depth * u * u), w: Float64Array.from(WQ, (w, j) => 2 * depth * ZQ[j] * w) });
function profile(modes, type, top, h2, g, depth, kernel) {
  const n = modes.length;
  if (n === 0) return { n: 0, along: new Float64Array(0), up: type === "p" ? new Float64Array(0) : null, tail: new Float64Array(0), mirror: new Float64Array(0), middle: new Float64Array(0) };
  const f = new Float64Array(n * NQ);
  const df = new Float64Array(n * NQ);
  modes.forEach((m2, a) => {
    for (let j = 0; j < NQ; j++) {
      const p = m2.q * h2 * ZQ[j] - m2.alpha;
      const weight = Math.sqrt(WQ[j] * h2);
      f[a * NQ + j] = weight * Math.cos(p);
      df[a * NQ + j] = -weight * m2.q * Math.sin(p);
    }
  });
  const dot3 = (u, a, b) => {
    let t = 0;
    for (let j = 0; j < NQ; j++) t += u[a * NQ + j] * u[b * NQ + j];
    return t;
  };
  const turned = (u, a, b) => {
    let t = 0;
    for (let j = 0; j < NQ; j++) t += u[a * NQ + NQ - 1 - j] * u[b * NQ + j];
    return t;
  };
  const [overlap2, tail, mirror] = [0, 1, 2].map(() => new Float64Array(n * n));
  const g2 = g * g;
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const [A, B] = [modes[a], modes[b]];
      const o = a * n + b;
      const under2 = A.atBottom * B.atBottom / (A.below + B.below);
      const deep = depth > 0 ? under2 * Math.exp(-(A.below + B.below) * depth) : under2;
      const over2 = A.atTop * B.atTop / (A.above + B.above);
      const down = A.atBottom * B.atTop / (A.below + B.above);
      const up2 = A.atTop * B.atBottom / (A.above + B.below);
      if (type === "s") {
        overlap2[o] = dot3(df, a, b) + g2 * dot3(f, a, b) + (A.below * B.below + g2) * under2 + (A.above * B.above + g2) * over2;
        tail[o] = A.omega2 * B.omega2 * (deep + top * over2);
        mirror[o] = g2 * turned(f, a, b) - turned(df, a, b) + (A.below * B.above + g2) * down + (A.above * B.below + g2) * up2;
      } else {
        overlap2[o] = dot3(f, a, b) + under2 + over2;
        tail[o] = (A.below * B.below + g2) * deep + (A.above * B.above + g2) * over2 / top;
        mirror[o] = -(turned(f, a, b) + down + up2);
      }
    }
  }
  const scale = Float64Array.from({ length: n }, (_, a) => 1 / Math.sqrt(overlap2[a * n + a]));
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) overlap2[a * n + b] *= scale[a] * scale[b];
  const { values, vectors } = kernel.eigSym(overlap2, n);
  const keep2 = Array.from(values.keys()).filter((c2) => values[c2] > OVERLAP_CUT * values[n - 1]);
  const m = keep2.length;
  const x = Float64Array.from({ length: n * m }, (_, o) => {
    const [a, c2] = [Math.floor(o / m), keep2[o % m]];
    return scale[a] * vectors[a * n + c2] / Math.sqrt(values[c2]);
  });
  const along = new Float64Array(m * NQ);
  const up = type === "p" ? new Float64Array(m * NQ) : null;
  for (let c2 = 0; c2 < m; c2++) {
    for (let a = 0; a < n; a++) {
      const w = x[a * m + c2];
      for (let j = 0; j < NQ; j++) {
        along[c2 * NQ + j] += w * (up ? df[a * NQ + j] : modes[a].eps * modes[a].omega2 * f[a * NQ + j]);
        if (up) up[c2 * NQ + j] += w * g * f[a * NQ + j];
      }
    }
  }
  const among = (T) => {
    const out = new Float64Array(m * m);
    for (let c2 = 0; c2 < m; c2++) for (let d = 0; d < m; d++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) out[c2 * m + d] += x[a * m + c2] * T[a * n + b] * x[b * m + d];
    return out;
  };
  const middle = Float64Array.from({ length: m }, (_, c2) => modes.reduce((t, A, a) => t + x[a * m + c2] * Math.cos(A.q * h2 / 2 - A.alpha), 0));
  const made = { n: m, along, up, tail: among(tail), mirror: among(mirror), middle };
  if (!(depth > 0)) return made;
  const { z, w: dz } = nodesUnder(depth);
  const under = { along: new Float64Array(m * NQ), up: type === "p" ? new Float64Array(m * NQ) : null };
  modes.forEach((A, a) => {
    for (let j = 0; j < NQ; j++) {
      const field = Math.sqrt(dz[j]) * A.atBottom * Math.exp(A.below * z[j]);
      for (let c2 = 0; c2 < m; c2++) {
        under.along[c2 * NQ + j] += x[a * m + c2] * field * (under.up ? A.below : A.omega2);
        if (under.up) under.up[c2 * NQ + j] += x[a * m + c2] * field * g;
      }
    }
  });
  return { ...made, under };
}
function functionsOnBelow(average, high, top, h2, G, g, depth, basis, kernel) {
  const near2 = G < (basis === "fewest" ? 4 : 5) * Math.PI;
  const sheets = [...basis === "fewest" ? [] : [average], high, ...near2 ? [4 * high] : []];
  const tails = G < 3 * Math.PI ? [0.2 * g, 0.6 * g] : [];
  const of = (type) => profile([
    ...sheets.flatMap((e) => Array.from({ length: counts(h2, basis, near2)[type] }, (_, n) => filmOnBelow(e, top, h2, g, type, n)).filter((m) => m !== null)),
    ...tails.map((decay) => tailMode(decay, top, h2, g, type))
  ], type, top, h2, g, depth, kernel);
  return { s: of("s"), p: of("p") };
}
function guidedOnBelow(average, top, h2, g, depth, kernel) {
  const of = (type) => profile(Array.from({ length: counts(h2, "full", true)[type] }, (_, n) => filmOnBelow(average, top, h2, g, type, n)).filter((m) => m !== null), type, top, h2, g, depth, kernel);
  return { s: of("s"), p: of("p") };
}
var MIRROR_PUSH = 1e-4;
function mirrorMatrix({ size: size2, at, functions }) {
  const out = new Float64Array(size2 * size2);
  functions.forEach(({ s, p }, i) => {
    for (const [B, o] of [[s, at[i]], [p, at[i] + s.n]]) for (let r = 0; r < B.n; r++) for (let c2 = 0; c2 < B.n; c2++) out[(o + r) * size2 + o + c2] = B.mirror[r * B.n + c2];
  });
  return out;
}
function modesOnBelow(eps, below, h2, k, count, kernel, basis = "full", holes = null) {
  const { n, gx, gy } = eps;
  const top = 1 / below;
  const [average, high] = [eps.epsilon[0], Math.max(eps.cylinders.epsIn, eps.cylinders.epsOut)];
  const made = /* @__PURE__ */ new Map();
  const waves = Array.from({ length: n }, (_, i) => {
    const [x, y] = [k[0] + gx[i], k[1] + gy[i]];
    const [G, g] = [Math.hypot(gx[i], gy[i]), Math.hypot(x, y)];
    if (g < 1e-9) throw new RangeError("no guided modes at k = 0: the light line is at zero frequency");
    const key = `${G < 5 * Math.PI} ${G < 3 * Math.PI} ${g}`;
    let f = made.get(key);
    if (!f) made.set(key, f = functionsOnBelow(average, high, top, h2, G, g, holes?.depth ?? 0, basis, kernel));
    return { x: x / g, y: y / g, ...f };
  });
  const { a, size: size2, at } = assemble(eps, waves, holes?.eps ?? null);
  const lowest3 = () => kernel.eigvalsSym(a, size2, Math.min(count, size2));
  const values = lowest3();
  const m = mirrorMatrix({ size: size2, at, functions: waves });
  for (let o = 0; o < a.length; o++) a[o] += MIRROR_PUSH * m[o];
  const pushed = lowest3();
  return { f: Array.from(values, (v) => Math.sqrt(Math.max(v, 0)) / (2 * Math.PI)), mirror: Array.from(pushed, (v, i) => (v - values[i]) / MIRROR_PUSH) };
}

// ../../packages/engine/src/sheet.ts
function uniformSheetMode(eps, h2, g, type, cosine, n) {
  if (!(eps > 1)) return null;
  const weight = type === "s" ? 1 : eps;
  const gammaOf = (x2) => Math.sqrt(Math.max(g * g - ((2 * x2 / h2) ** 2 + g * g) / eps, 0));
  const F = cosine ? (x2) => 2 * x2 / h2 * Math.sin(x2) - weight * gammaOf(x2) * Math.cos(x2) : (x2) => 2 * x2 / h2 * Math.cos(x2) + weight * gammaOf(x2) * Math.sin(x2);
  let a = n * Math.PI + (cosine ? 0 : Math.PI / 2);
  let b = Math.min(a + Math.PI / 2, h2 / 2 * g * Math.sqrt(eps - 1));
  if (!(b > a)) return null;
  a += 1e-10;
  b -= 1e-10;
  const fa = F(a);
  if (fa * F(b) > 0) return null;
  for (let it = 0; it < 60; it++) {
    const m = (a + b) / 2;
    if (fa * F(m) <= 0) b = m;
    else a = m;
  }
  const x = (a + b) / 2;
  const gamma = gammaOf(x);
  if (!(gamma > 1e-6 * g)) return null;
  const q2 = 2 * x / h2;
  return { q: q2, gamma, omega2: (q2 * q2 + g * g) / eps, edge: cosine ? Math.cos(x) : Math.sin(x) };
}
var counts2 = (h2) => h2 > 1.5 ? { s: 3, p: 2 } : { s: 2, p: 1 };
function sheetsOf(eps, G) {
  const average = eps.epsilon[0];
  const high = Math.max(eps.cylinders.epsIn, eps.cylinders.epsOut);
  return [average, high, ...G < 5 * Math.PI ? [4 * high] : [], ...G < 3 * Math.PI ? [1 + 0.2 * (average - 1)] : []];
}
function zFunctions(sheets, h2, g, parity, kernel) {
  const block2 = (type) => {
    const cosine = type === "s" === (parity === "even");
    const modes = [];
    for (const eps of sheets) {
      for (let n2 = 0; n2 < counts2(h2)[type]; n2++) {
        const m2 = uniformSheetMode(eps, h2, g, type, cosine, n2);
        if (m2) modes.push({ ...m2, eps });
      }
    }
    const n = modes.length;
    if (n === 0) return { n: 0, along: new Float64Array(0), up: type === "p" ? new Float64Array(0) : null, tail: new Float64Array(0), modes, mix: new Float64Array(0) };
    const f = new Float64Array(n * NQ);
    const df = new Float64Array(n * NQ);
    modes.forEach((m2, a) => {
      for (let j = 0; j < NQ; j++) {
        const phase2 = m2.q * ZQ[j] * (h2 / 2);
        const root2 = Math.sqrt(WQ[j] * h2);
        f[a * NQ + j] = root2 * (cosine ? Math.cos(phase2) : Math.sin(phase2));
        df[a * NQ + j] = root2 * m2.q * (cosine ? -Math.sin(phase2) : Math.cos(phase2));
      }
    });
    const dot3 = (u, a, v, b) => {
      let t = 0;
      for (let j = 0; j < NQ; j++) t += u[a * NQ + j] * v[b * NQ + j];
      return t;
    };
    const outside = (a, b) => 2 * modes[a].edge * modes[b].edge / (modes[a].gamma + modes[b].gamma);
    const overlap2 = new Float64Array(n * n);
    const tail = new Float64Array(n * n);
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        const [A, B] = [modes[a], modes[b]];
        if (type === "s") {
          overlap2[a * n + b] = dot3(df, a, df, b) + g * g * dot3(f, a, f, b) + (A.gamma * B.gamma + g * g) * outside(a, b);
          tail[a * n + b] = A.omega2 * B.omega2 * outside(a, b);
        } else {
          overlap2[a * n + b] = dot3(f, a, f, b) + outside(a, b);
          tail[a * n + b] = (A.gamma * B.gamma + g * g) * outside(a, b);
        }
      }
    }
    const scale = Float64Array.from({ length: n }, (_, a) => 1 / Math.sqrt(overlap2[a * n + a]));
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) overlap2[a * n + b] *= scale[a] * scale[b];
    const { values, vectors } = kernel.eigSym(overlap2, n);
    const keep2 = Array.from(values.keys()).filter((c2) => values[c2] > OVERLAP_CUT * values[n - 1]);
    const m = keep2.length;
    const x = (a, c2) => scale[a] * vectors[a * n + keep2[c2]] / Math.sqrt(values[keep2[c2]]);
    const along = new Float64Array(m * NQ);
    const up = type === "p" ? new Float64Array(m * NQ) : null;
    const out = new Float64Array(m * m);
    for (let c2 = 0; c2 < m; c2++) {
      for (let a = 0; a < n; a++) {
        const w = x(a, c2);
        for (let j = 0; j < NQ; j++) {
          along[c2 * NQ + j] += w * (up ? df[a * NQ + j] : modes[a].eps * modes[a].omega2 * f[a * NQ + j]);
          if (up) up[c2 * NQ + j] += w * g * f[a * NQ + j];
        }
      }
      for (let d = 0; d < m; d++) for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) out[c2 * m + d] += x(a, c2) * tail[a * n + b] * x(b, d);
    }
    return { n: m, along, up, tail: out, modes, mix: Float64Array.from({ length: n * m }, (_, o) => x(Math.floor(o / m), o % m)) };
  };
  return { s: block2("s"), p: block2("p") };
}
function sheetMatrix(eps, h2, k, parity, kernel, image) {
  const { n, gx, gy } = eps;
  const made = /* @__PURE__ */ new Map();
  const functionsOf = (G, g) => {
    const sheets = sheetsOf(eps, G);
    const key = `${sheets.length} ${g}`;
    let f = made.get(key);
    if (!f) made.set(key, f = zFunctions(sheets, h2, g, parity, kernel));
    return f;
  };
  const waves = Array.from({ length: n }, (_, i) => {
    const [x, y] = [k[0] + gx[i], k[1] + gy[i]];
    const g = Math.hypot(x, y);
    if (g < 1e-9) throw new RangeError("no guided modes at k = 0: the light line is at zero frequency");
    const j = image ? Math.min(i, image[i]) : i;
    return { x: x / g, y: y / g, ...j < i ? functionsOf(Math.hypot(gx[j], gy[j]), Math.hypot(k[0] + gx[j], k[1] + gy[j])) : functionsOf(Math.hypot(gx[i], gy[i]), g) };
  });
  return { ...assemble(eps, waves), waves };
}
var lowest = (a, size2, count, kernel) => Array.from(kernel.eigvalsSym(a, size2, Math.min(count, size2)), (v) => Math.sqrt(Math.max(v, 0)) / (2 * Math.PI));
function sheetFrequencies(eps, h2, k, parity, count, kernel = getKernel()) {
  const { a, size: size2 } = sheetMatrix(eps, h2, k, parity, kernel);
  return lowest(a, size2, count, kernel);
}
var aroundProblem = (c2, eps, where = "around") => Math.max(c2.epsIn, c2.epsOut) > eps ? null : `the sheet guides no light: the material ${where} it (\u03B5 = ${eps}) is as dense as the densest in it`;
function inAir(c2, cladding = 1, where = "around") {
  if (cladding === 1) return { structure: c2, n: 1 };
  const problem = aroundProblem(c2, cladding, where);
  if (problem) throw new RangeError(problem);
  return { structure: { ...c2, epsIn: c2.epsIn / cladding, epsOut: c2.epsOut / cladding }, n: Math.sqrt(cladding) };
}
var inUnits = (c2, { cladding, below }) => below === void 0 ? inAir(c2, cladding) : inAir(c2, below, "below");
var etchedInto = (c2) => c2.epsIn < c2.epsOut ? { ...c2, epsOut: 1 } : { ...c2, epsIn: 1 };
var etched = (c2, { etch }, M2) => etch === void 0 ? null : { depth: etch, eps: inverseEpsilon(etchedInto(c2), M2) };
var ofKind = (r, among) => among === "common" ? r.f : r.f.filter((_, j) => r.mirror[j] > 0 === (among === "even"));
var slower = (gaps, n) => n === 1 ? gaps : gaps.map((g) => ({ ...g, bottom: g.bottom / n, top: g.top / n }));
var SHEET_REACH = 5;
var SHEET_BANDS = 8;
var PER_SEGMENT = 20;
var MIN_WIDTH = 0.01;
var sheetParities = (s) => s.polarisation === "both" ? ["even", "odd"] : [s.polarisation === "TE" ? "even" : "odd"];
var sheetM = (M2) => M2 < 7 ? 3 : M2 < 10 ? 4 : 5;
var held = (k, f) => k[0] * k[0] + k[1] * k[1] - (2 * Math.PI * f) ** 2 - 1 / SHEET_REACH ** 2;
var margin = ({ shortest }, k, f) => held(shortest ? shortest(k) : k, f);
var holds = (path, k, f) => margin(path, k, f) >= 0;
function remembered(at) {
  const seen = /* @__PURE__ */ new Map();
  return (k) => {
    const key = `${k[0]} ${k[1]}`;
    let v = seen.get(key);
    if (!v) seen.set(key, v = at(k));
    return v;
  };
}
var crosses = (path, rows, i, j) => {
  const [p, q2] = [rows[i], rows[i + 1]];
  return !!p && !!q2 && holds(path, path.k[i], p[j]) !== holds(path, path.k[i + 1], q2[j]);
};
function crossing(path, rows, i, j, at) {
  const { k } = path;
  const [p, q2] = [rows[i], rows[i + 1]];
  const first = holds(path, k[i], p[j]);
  let [inside, outside] = first ? [k[i], k[i + 1]] : [k[i + 1], k[i]];
  let [f, g] = first ? [p[j], q2[j]] : [q2[j], p[j]];
  for (let it = 0; it < 7; it++) {
    if (path.few && it >= 4 && Math.abs(g - f) <= Math.hypot(outside[0] - inside[0], outside[1] - inside[1]) / (2 * Math.PI)) {
      const [m, l] = [margin(path, inside, f), margin(path, outside, g)];
      return f + m / (m - l) * (g - f);
    }
    const mid = [(inside[0] + outside[0]) / 2, (inside[1] + outside[1]) / 2];
    const v = at(mid)[j];
    if (holds(path, mid, v)) [inside, f] = [mid, v];
    else [outside, g] = [mid, v];
  }
  return f;
}
var midgap = (bottom, top) => 2 * (top - bottom) / (top + bottom);
function atPoints(path, rows, nb) {
  const ends = Array.from({ length: nb }, (_, j) => {
    let [low, high] = [Infinity, -Infinity];
    rows.forEach((r, i) => {
      if (r && holds(path, path.k[i], r[j])) [low, high] = [Math.min(low, r[j]), Math.max(high, r[j])];
    });
    return { low, high };
  });
  let bottom = 0;
  return ends.map(({ low, high }, j) => {
    bottom = Math.max(bottom, high);
    const top = ends[j + 1]?.low ?? Infinity;
    return { low, high, gapAbove: top < Infinity && midgap(bottom, top) > MIN_WIDTH };
  });
}
function sheetCrossings(path, rows, at) {
  const nb = Math.min(...rows.map((r) => r?.length ?? Infinity));
  const wanted = rows.map(() => []);
  const ends = atPoints(path, rows, nb);
  const last = ends.map(({ gapAbove }) => gapAbove).lastIndexOf(true);
  ends.forEach(({ low, high }, j) => rows.forEach((_, i) => {
    if (i + 1 >= rows.length || !crosses(path, rows, i, j)) return;
    const [p, q2] = [rows[i][j], rows[i + 1][j]];
    wanted[i][j] = !!ends[j - 1]?.gapAbove && Math.min(p, q2) < low || j <= last && Math.max(p, q2) > high;
  }));
  return wanted.flatMap((bands, i) => bands.includes(true) ? [{ i, run: () => {
    const solve2 = remembered(at);
    return Array.from({ length: nb }, (_, j) => bands[j] ? crossing(path, rows, i, j, solve2) : null);
  } }] : []);
}
function sheetGaps(path, rows, at, found = () => null) {
  const { k } = path;
  const solve2 = remembered(at);
  const nb = Math.min(...rows.map((r) => r?.length ?? Infinity));
  const extreme = (j, sign) => {
    let best = null;
    rows.forEach((r, i) => {
      if (r && holds(path, k[i], r[j]) && (!best || sign * (r[j] - best.f) > 0)) best = { f: r[j], at: "band" };
    });
    for (let i = 0; i + 1 < rows.length; i++) {
      const [p, q2] = [rows[i], rows[i + 1]];
      if (!p || !q2 || !crosses(path, rows, i, j)) continue;
      const known = best;
      if (known && sign * (p[j] - known.f) <= 0 && sign * (q2[j] - known.f) <= 0) continue;
      const f = found(i)?.[j] ?? crossing(path, rows, i, j, solve2);
      if (!known || sign * (f - known.f) > 0) best = { f, at: "light line" };
    }
    return best;
  };
  const out = [];
  const ends = atPoints(path, rows, nb);
  let [bottom, below] = [0, 0];
  for (let j = 0; j + 1 < nb; j++) {
    if (ends[j + 1].low === Infinity) break;
    if (!ends[j].gapAbove) continue;
    for (; below <= j; below++) bottom = Math.max(bottom, extreme(below, 1)?.f ?? 0);
    const top = extreme(j + 1, -1);
    const gapMidgap = midgap(bottom, top.f);
    if (gapMidgap > MIN_WIDTH) out.push({ betweenBands: [j + 1, j + 2], bottom, top: top.f, gapMidgap, topAt: top.at });
  }
  return out;
}
var isGamma = (k) => Math.hypot(k[0], k[1]) < 1e-9;
var lightAt = (k) => Math.hypot(k[0], k[1]) / (2 * Math.PI);
var sheetSpec = (state) => state.sheet ?? DEFAULT_SHEET;
var guidedOf = (k, row, n = 1) => (row ?? []).filter((f) => f < lightAt(k)).map((f) => f / n);
function sheetWork(state, kernel) {
  const spec = sheetSpec(state);
  const { thickness, below } = spec;
  const M2 = sheetM(state.M);
  const { structure, n } = inUnits(state.structure, spec);
  const eps = inverseEpsilon(structure, M2);
  const path = zonePath(state.structure.lattice, PER_SEGMENT);
  const line = { k: path.k, few: below !== void 0 };
  const light = path.k.map((k) => lightAt(k) / n);
  const parities = sheetParities(state);
  const other = below === void 0 || parities.length === 2 ? void 0 : parities[0] === "even" ? "odd" : "even";
  const holes = etched(structure, spec, M2);
  const mixed = (k) => modesOnBelow(eps, below, thickness, k, 2 * SHEET_BANDS, kernel, "full", holes);
  const once = remembered(mixed);
  const at = below === void 0 ? (among) => (k) => sheetFrequencies(eps, thickness, k, among, SHEET_BANDS, kernel) : (among) => (k) => ofKind(once(k), among);
  const points = (kinds, name2, solve2) => path.k.map((k, index) => ({
    key: `${name2}${index}`,
    index,
    run: () => isGamma(k) ? null : solve2(k),
    progress: (row) => ({
      index,
      total: path.k.length,
      distance: path.distance[index],
      light: light[index],
      ...Object.fromEntries(kinds.map((p) => [p, guidedOf(k, row && ("f" in row ? ofKind(row, p) : row), n)])),
      ...other && row && "f" in row ? { other: guidedOf(k, ofKind(row, other), n) } : {}
    })
  }));
  const rowsOf2 = (found, among) => path.k.map((_, i) => {
    if (below === void 0) return found.get(`${among}${i}`) ?? null;
    const row = found.get(`both${i}`);
    return row ? ofKind(row, among) : null;
  });
  return {
    thickness,
    M: M2,
    eps,
    n,
    path,
    line,
    light,
    at,
    parities,
    other,
    pieces: below === void 0 ? parities.flatMap((p) => points([p], p, (k) => sheetFrequencies(eps, thickness, k, p, SHEET_BANDS, kernel))) : points(parities, "both", mixed),
    /** The rows that gaps are read from, from the results of the pieces by key. */
    rowsOf: rowsOf2,
    /** The bisections by key. On a material those of one step are one piece, because the same solves serve both kinds and their common gap. */
    crossings: (found) => {
      const steps = (among) => sheetCrossings(line, rowsOf2(found, among), at(among));
      if (below === void 0) return parities.flatMap((p) => steps(p).map(({ i, run }) => ({ key: `${p}x${i}`, run })));
      const all = [...parities, "common"].flatMap((among) => steps(among).map((step) => ({ ...step, among })));
      return [...new Set(all.map(({ i }) => i))].map((step) => ({ key: `x${step}`, run: () => Object.fromEntries(all.filter(({ i }) => i === step).map(({ among, run }) => [among, run()])) }));
    },
    /** What they gave for the bands of one kind, null when they were not run. */
    crossed: (item, among, i) => below === void 0 ? item(`${among}x${i}`, () => null) : item(`x${i}`, () => null)?.[among] ?? null
  };
}
function solveSheet(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const problem = roundProblem(state.structure);
  if (problem) throw new RangeError(problem);
  const { cladding, below, etch } = sheetSpec(state);
  const { thickness, M: M2, eps, n, path, line, light, at, parities, other, pieces, rowsOf: rowsOf2, crossed } = sheetWork(state, kernel);
  const found = new Map(pieces.map(({ key, run, progress }) => {
    const row = item(key, run);
    opts.onProgress?.(progress(row));
    return [key, row];
  }));
  const gapsOf = (among, rows) => slower(sheetGaps(line, rows, at(among), (i) => crossed(item, among, i)), n);
  const results = Object.fromEntries(parities.map((parity) => {
    const rows = rowsOf2(found, parity);
    return [parity, { modes: rows.map((r, i) => guidedOf(path.k[i], r, n)), gaps: gapsOf(parity, rows) }];
  }));
  const body = {
    kind: "sheet",
    request: { structure: state.structure, thickness, ...cladding === void 0 ? {} : { cladding }, ...below === void 0 ? {} : { below }, ...etch === void 0 ? {} : { etch }, polarisation: state.polarisation, M: M2, nBands: SHEET_BANDS, nPerSegment: PER_SEGMENT },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    planeWaves: eps.n,
    path,
    light,
    ...results,
    ...below === void 0 ? {} : { common: gapsOf("common", rowsOf2(found, "common")) },
    trust: [
      fillFactorRow(state.structure),
      below === void 0 ? sheetBasisRow(M2, cladding) : belowBasisRow(M2),
      sheetConvergenceRow(null, M2),
      below === void 0 ? sheetModelRow(cladding) : belowModelRow(below, etch, state.structure),
      ...below === void 0 ? [] : [mixingRow(path.k.flatMap((k, i) => {
        const row = found.get(`both${i}`);
        return row ? row.mirror.filter((_, j) => row.f[j] < lightAt(k)) : [];
      }))]
    ]
  };
  return { ...body, hash: hashOf(body), ...other ? { other: rowsOf2(found, other).map((r, i) => guidedOf(path.k[i], r, n)) } : {} };
}
var belowModelRow = (below, etch, { epsIn, epsOut }) => ({
  id: "sheet-model",
  label: "Model",
  value: null,
  display: `sheet on \u03B5 = ${below}, air above${etch === void 0 ? "" : `, ${epsIn < epsOut ? "holes" : "pillars"} ${etch}a into it`}`,
  level: "info",
  detail: `a material of \u03B5 = ${below} below, ${etch === void 0 ? "without holes in it" : epsIn < epsOut ? `with the holes going on ${etch}a into it and whole below that` : `cut away ${etch}a deep between the rods, which stand on pillars of it, and whole below that`}, and air above; straight walls, no absorption. Only modes below the light line of the material below are solved: light above it leaks down into it, so a gap here is one for guided light, not for all light`
});
var belowBasisRow = (M2) => ({
  id: "sheet-basis",
  label: "Basis",
  value: (2 * M2 + 1) ** 2,
  display: `${(2 * M2 + 1) ** 2} waves \xD7 3 sheets`,
  level: "info",
  detail: "each plane wave carries the guided modes of three uniform sheets on the same material: of the average permittivity, of the higher one and of four times that (for wide holes), and two functions with long tails below (for modes close to the light line)"
});
function mixingRow(mirror) {
  const least = mirror.reduce((x, p) => Math.min(x, Math.abs(p)), 1);
  return {
    id: "sheet-mixing",
    label: "TE-like or TM-like",
    value: least,
    display: `least clear |P| = ${least.toFixed(2)}`,
    level: "info",
    detail: "with different materials below and above, every mode is a mixture. P is its symmetry about the middle of the sheet: 1 for a pure even (TE-like) mode, \u22121 for a pure odd (TM-like) one, and its sign is what sorts them. Irregularities can scatter light from one kind to the other, so only the gap common to both holds for all guided light"
  };
}
var sheetModelRow = (cladding) => ({
  id: "sheet-model",
  label: "Model",
  value: null,
  display: cladding === void 0 ? "sheet in air" : `sheet inside \u03B5 = ${cladding}`,
  level: "info",
  detail: `${cladding === void 0 ? "air above and below" : `the same material above and below, \u03B5 = ${cladding}, without holes in it`}, straight walls, no absorption. Only modes below the light line are solved: light above it leaks out, so a gap here is one for guided light, not for all light`
});
var sheetBasisRow = (M2, cladding) => ({
  id: "sheet-basis",
  label: "Basis",
  value: (2 * M2 + 1) ** 2,
  display: `${(2 * M2 + 1) ** 2} waves \xD7 4 sheets`,
  level: "info",
  detail: `each plane wave carries the guided modes of four uniform sheets: of the average permittivity, of the higher one, of four times that (for wide holes) and of nearly ${cladding === void 0 ? "air" : "the material around it"} (for modes close to the light line)`
});
function sheetConvergenceRow(change, M2) {
  const [n, more] = [(2 * M2 + 1) ** 2, (2 * M2 + 3) ** 2];
  return {
    id: "sheet-conv",
    label: "Plane-wave convergence",
    value: change,
    display: change === null ? "not checked" : change.toExponential(1),
    level: change === null ? "info" : level(change, 0.01, 0.02),
    detail: `largest relative change of bands 1 and 2 at the corners of the zone from ${n} to ${more} plane waves; green below 1 %, amber below 2 %`
  };
}
var SHEET_THICKNESSES = Array.from({ length: 24 }, (_, i) => Number((0.1 * 30 ** (i / 23)).toPrecision(4)));

// ../../packages/engine/src/edge-sheet.ts
var TAU5 = 2 * Math.PI;
var START_MODES2 = 8;
var LONG = 2.6;
var ABOVE = 1.25;
var K_LEAST = 1e-4;
var K_STEP = 1e-5;
var NONE = { n: 0, along: new Float64Array(0), up: null, tail: new Float64Array(0), modes: [], mix: new Float64Array(0) };
var NO_P = { ...NONE, up: new Float64Array(0) };
function profiles(lists, kernel) {
  const gram = new Float64Array(NQ * NQ);
  for (const f of lists) for (let o = 0; o < f.length; o += NQ) for (let i = 0; i < NQ; i++) for (let j = 0; j < NQ; j++) gram[i * NQ + j] += f[o + i] * f[o + j];
  const { values, vectors } = kernel.eigSym(gram, NQ);
  const keep2 = Array.from(values.keys()).filter((i) => values[i] > 1e-10 * values[NQ - 1]);
  return { count: keep2.length, v: Float64Array.from({ length: NQ * keep2.length }, (_, o) => vectors[Math.floor(o / keep2.length) * NQ + keep2[o % keep2.length]]) };
}
var inProfiles = (f, { count, v }) => {
  const n = f.length / NQ;
  const out = new Float64Array(n * count);
  for (let r = 0; r < n; r++) for (let q2 = 0; q2 < NQ; q2++) for (let p = 0; p < count; p++) out[r * count + p] += f[r * NQ + q2] * v[q2 * count + p];
  return out;
};
function layoutAt(s, kx, rule, kernel) {
  const made = /* @__PURE__ */ new Map();
  const sets = s.waves.slice(0, s.rows + 1).map((set, j) => {
    const at = new Int32Array(set.length + 1);
    const functions = set.map((w, i) => {
      const g2 = Math.hypot(kx + w.x, w.y);
      const kind = Math.hypot(rule + w.x, w.y) < s.leaves * TAU5 ? 0 : Math.hypot(w.x, w.y) < LONG * TAU5 ? 1 : 2;
      const only = s.only?.[j][i];
      const Q = Math.hypot(w.x, w.y);
      const key = s.functionsAt ? `${Q < 1.5 * TAU5} ${Q < 2.5 * TAU5} ${g2}${only ?? ""}` : `${kind} ${g2}${only ?? ""}`;
      let f = made.get(key);
      if (!f) {
        f = s.functionsAt ? s.functionsAt(Q, g2) : zFunctions([[s.average], [s.average, s.high, 4 * s.high], [s.high]][kind], s.thickness, g2, "even", kernel);
        if (only) f = only === "s" ? { s: f.s, p: NO_P } : { s: NONE, p: f.p };
        made.set(key, f);
      }
      at[i + 1] = at[i] + f.s.n + f.p.n;
      return f;
    });
    const g = Float64Array.from(set, (w) => Math.hypot(kx + w.x, w.y));
    return { n: set.length, size: at[set.length], at, functions, g, x: Float64Array.from(set, (w, i) => (kx + w.x) / g[i]), y: Float64Array.from(set, (w, i) => w.y / g[i]) };
  });
  return layoutOf(sets, kernel);
}
function layoutOf(sets, kernel) {
  const all = [...new Set(sets.flatMap((set) => set.functions))];
  const along = profiles(all.flatMap((f) => [f.s.along, f.p.along]), kernel);
  const up = profiles(all.map((f) => f.p.up), kernel);
  const parts = new Map(all.flatMap((f) => [f.s, f.p]).map((b) => [b, { along: inProfiles(b.along, along), up: b.up && inProfiles(b.up, up) }]));
  return { sets, along: along.count, up: up.count, parts };
}
function layerUnder(l, kernel) {
  const made = /* @__PURE__ */ new Map();
  const below = (b) => {
    let f = made.get(b);
    if (!f) made.set(b, f = b.n === 0 ? b : { ...NONE, n: b.n, ...b.under, tail: new Float64Array(b.n * b.n) });
    return f;
  };
  return layoutOf(l.sets.map((set) => ({ ...set, functions: set.functions.map(({ s, p }) => ({ s: below(s), p: below(p) })) })), kernel);
}
function curl(l, j, h2) {
  const { n, at, functions, x, y } = l.sets[j];
  const make = (count) => Array.from({ length: count }, () => new Float64Array(n));
  const out = [make(l.along), make(l.along), make(l.up)];
  for (let i = 0; i < n; i++) {
    const { s, p } = functions[i];
    const [S, P] = [l.parts.get(s), l.parts.get(p)];
    for (let c2 = 0; c2 < s.n; c2++) for (let q2 = 0; q2 < l.along; q2++) {
      const v = h2[at[i] + c2] * S.along[c2 * l.along + q2];
      out[0][q2][i] -= y[i] * v;
      out[1][q2][i] += x[i] * v;
    }
    for (let c2 = 0; c2 < p.n; c2++) {
      const a = h2[at[i] + s.n + c2];
      for (let q2 = 0; q2 < l.along; q2++) {
        const v = a * P.along[c2 * l.along + q2];
        out[0][q2][i] -= x[i] * v;
        out[1][q2][i] -= y[i] * v;
      }
      for (let q2 = 0; q2 < l.up; q2++) out[2][q2][i] += a * P.up[c2 * l.up + q2];
    }
  }
  return out;
}
function curlBack(l, j, [ex, ey, ez], h2) {
  const { size: size2, n, at, functions, x, y } = l.sets[j];
  const out = air(l, j, h2);
  for (let i = 0; i < n; i++) {
    const { s, p } = functions[i];
    const [S, P] = [l.parts.get(s), l.parts.get(p)];
    for (let c2 = 0; c2 < s.n; c2++) for (let q2 = 0; q2 < l.along; q2++) out[at[i] + c2] += S.along[c2 * l.along + q2] * (x[i] * ey[q2][i] - y[i] * ex[q2][i]);
    for (let c2 = 0; c2 < p.n; c2++) {
      const o = at[i] + s.n + c2;
      for (let q2 = 0; q2 < l.along; q2++) out[o] -= P.along[c2 * l.along + q2] * (x[i] * ex[q2][i] + y[i] * ey[q2][i]);
      for (let q2 = 0; q2 < l.up; q2++) out[o] += P.up[c2 * l.up + q2] * ez[q2][i];
    }
  }
  return out.subarray(0, size2);
}
function air(l, j, h2) {
  const { size: size2, n, at, functions } = l.sets[j];
  const out = new Float64Array(size2);
  for (let i = 0; i < n; i++) for (const [b, o] of [[functions[i].s, at[i]], [functions[i].p, at[i] + functions[i].s.n]]) {
    for (let r = 0; r < b.n; r++) for (let c2 = 0; c2 < b.n; c2++) out[o + r] += b.tail[r * b.n + c2] * h2[o + c2];
  }
  return out;
}
var withZero = (l, j, values, count) => [...l.sets[j].functions.some((f) => f.s.n === 0) ? [0] : [], ...Array.from(values.subarray(0, count), (v) => Math.max(0, v))].slice(0, count);
var productsOf = /* @__PURE__ */ new WeakMap();
function productsAt(l, j, kernel) {
  const set = l.sets[j];
  let made = productsOf.get(set);
  if (!made) {
    const { n, size: size2, at, functions } = set;
    const [along, up] = [new Float64Array(size2 * l.along), new Float64Array(size2 * l.up)];
    for (let i = 0; i < n; i++) {
      const { s, p } = functions[i];
      along.set(l.parts.get(s).along, at[i] * l.along);
      along.set(l.parts.get(p).along, (at[i] + s.n) * l.along);
      up.set(l.parts.get(p).up, (at[i] + s.n) * l.up);
    }
    const all = (f, w) => timesRows(f, size2, w, Array.from({ length: size2 }, (_, r) => f.subarray(r * w, (r + 1) * w)), kernel);
    productsOf.set(set, made = { along: all(along, l.along), up: all(up, l.up) });
  }
  return made;
}
function ownSheetModes(s, l, j, which, kernel) {
  const { n, size: size2, at, functions, x, y } = l.sets[j];
  const { xx, yy, xy } = s.kappa[j][which];
  const eta = s.eta[j][which];
  const { along, up } = productsAt(l, j, kernel);
  const A = new Float64Array(size2 * size2);
  for (let i = 0; i < n; i++) {
    const [xi, yi, i0, i1, i2] = [x[i], y[i], at[i], at[i] + functions[i].s.n, at[i + 1]];
    for (let k = 0; k <= i; k++) {
      const a = xx[i * n + k];
      const b = yy[i * n + k];
      const c2 = xy[i * n + k];
      const d = xy[k * n + i];
      const xk = x[k];
      const yk = y[k];
      const k0 = at[k];
      const k1 = k0 + functions[k].s.n;
      const k2 = at[k + 1];
      const ss = yi * a * yk + xi * b * xk - yi * c2 * xk - xi * d * yk;
      const sp = yi * a * xk - xi * b * yk + yi * c2 * yk - xi * d * xk;
      const ps = xi * a * yk - yi * b * xk - xi * c2 * xk + yi * d * yk;
      const pp = xi * a * xk + yi * b * yk + xi * c2 * yk + yi * d * xk;
      const e = eta[i * n + k];
      for (let r = i0; r < i1; r++) {
        const o = r * size2;
        for (let q2 = k0; q2 < k1; q2++) A[o + q2] = along[o + q2] * ss;
        for (let q2 = k1; q2 < k2; q2++) A[o + q2] = along[o + q2] * sp;
      }
      for (let r = i1; r < i2; r++) {
        const o = r * size2;
        for (let q2 = k0; q2 < k1; q2++) A[o + q2] = along[o + q2] * ps;
        for (let q2 = k1; q2 < k2; q2++) A[o + q2] = along[o + q2] * pp + e * up[o + q2];
      }
    }
    for (const [f, o] of [[functions[i].s, i0], [functions[i].p, i1]]) {
      for (let r = 0; r < f.n; r++) for (let q2 = 0; q2 < f.n; q2++) A[(o + r) * size2 + o + q2] += f.tail[r * f.n + q2];
    }
  }
  return A;
}
function through2(kappa, eta, fields, kernel) {
  if (!fields.length) return [];
  const n = Math.sqrt(eta.length);
  const flat = timesRows(kappa, 2 * n, 2 * n, fields.flatMap(([x, y]) => x.map((f, p) => {
    const v = new Float64Array(2 * n);
    v.set(f);
    v.set(y[p], n);
    return v;
  })), kernel);
  const across = timesRows(eta, n, n, fields.flatMap(([, , z]) => z), kernel);
  const [P, U2] = [fields[0][0].length, fields[0][2].length];
  const take = (from, o) => from.subarray(o * n, (o + 1) * n);
  return fields.map((_, f) => [
    Array.from({ length: P }, (__, p) => take(flat, 2 * (f * P + p))),
    Array.from({ length: P }, (__, p) => take(flat, 2 * (f * P + p) + 1)),
    Array.from({ length: U2 }, (__, p) => take(across, f * U2 + p))
  ]);
}
var PARTS = [0, 1, 2];
var inner = (a, b) => {
  let sum = 0;
  for (const part of PARTS) a[part].forEach((f, p) => {
    sum += dot(f, b[part][p]);
  });
  return sum;
};
function mirrored(s, l, j) {
  const { n, at, functions } = l.sets[j];
  return (v, parity) => {
    const out = v.slice();
    for (let i = 0; i < n; i++) {
      const to = at[s.mirror[j][i]];
      const [ns, all] = [functions[i].s.n, at[i + 1] - at[i]];
      for (let c2 = 0; c2 < all; c2++) out[at[i] + c2] += (c2 < ns ? parity : -parity) * v[to + c2];
    }
    return out;
  };
}
function overlap(type, a, g, b, g2, h2) {
  const [plus, minus] = [a.q + b.q, a.q - b.q].map((q2) => Math.abs(q2) < 1e-9 ? h2 : 2 * Math.sin(q2 * h2 / 2) / q2);
  const [cc, ss] = [(minus + plus) / 2, (minus - plus) / 2];
  const outside = 2 * a.edge * b.edge / (a.gamma + b.gamma);
  return type === "s" ? a.q * b.q * ss + g * g2 * cc + (a.gamma * b.gamma + g * g2) * outside : ss + outside;
}
function carry(from, to, h2, thickness) {
  const made = /* @__PURE__ */ new Map();
  const between2 = (type, A, g, B, g2) => {
    const known = made.get(A)?.get(B);
    if (known) return known;
    const m = new Float64Array(B.n * A.n);
    A.modes.forEach((x, p) => B.modes.forEach((y, q2) => {
      const o = overlap(type, x, g, y, g2, thickness);
      for (let r = 0; r < B.n; r++) for (let c2 = 0; c2 < A.n; c2++) m[r * A.n + c2] += B.mix[q2 * B.n + r] * o * A.mix[p * A.n + c2];
    }));
    made.set(A, (made.get(A) ?? /* @__PURE__ */ new Map()).set(B, m));
    return m;
  };
  return h2.map((v, j) => {
    const [a, b] = [from.sets[j], to.sets[j]];
    const out = new Float64Array(b.size);
    for (let i = 0; i < a.n; i++) for (const type of ["s", "p"]) {
      const [A, B] = [a.functions[i][type], b.functions[i][type]];
      const m = between2(type, A, a.g[i], B, b.g[i]);
      const [oa, ob] = [a.at[i] + (type === "p" ? a.functions[i].s.n : 0), b.at[i] + (type === "p" ? b.functions[i].s.n : 0)];
      for (let r = 0; r < B.n; r++) for (let c2 = 0; c2 < A.n; c2++) out[ob + r] += m[r * A.n + c2] * v[oa + c2];
    }
    return out;
  });
}
var levelsAt = (s, kOver, count, kernel) => {
  const k = TAU5 * Math.max(K_LEAST, kOver);
  const l = layoutAt(s, k, k, kernel);
  return [0, 1].map((which) => l.sets.map(({ size: size2 }, j) => withZero(l, j, kernel.eigvalsSym(ownSheetModes(s, l, j, which, kernel), size2, count), count).map((v) => Math.sqrt(v) / TAU5)));
};
var GAP_STEPS = 4;
function sheetStrip(a, b, rows, thickness, M2, kernel) {
  const te = teStrip(a, b, rows, M2, true);
  const all = {
    ...te,
    eta: te.eta,
    thickness,
    average: inclusionCoefficient(a, lattice("hex"), rodCentres(a), a.epsIn, a.epsOut, 0, 0),
    high: Math.max(a.epsIn, a.epsOut),
    leaves: Infinity
  };
  const at = Array.from({ length: GAP_STEPS + 1 }, (_, i) => levelsAt(all, 0.5 * i / GAP_STEPS, 8, kernel));
  const gaps = [0, 1].map((which) => findGaps(at.flatMap((l) => l[which])));
  const shared = gaps[0].flatMap((g) => gaps[1].filter((h2) => h2.betweenBands[0] === g.betweenBands[0]).map((h2) => {
    const [bottom, top] = [Math.max(g.bottom, h2.bottom), Math.min(g.top, h2.top)];
    return { below: g.betweenBands[0], top, width: (top - bottom) / (top + bottom) };
  })).filter((g) => g.width > 1e-3).sort((g, h2) => h2.width - g.width);
  const gap = shared.find((g) => g.below === 3) ?? shared[0];
  return { strip: { ...all, leaves: ABOVE * (gap?.top ?? 0) }, below: gap?.below ?? null };
}
function sheetSigns(s, which, count, kernel) {
  const k = TAU5 * K_LEAST;
  const l = layoutAt(s, k, k, kernel);
  const { size: size2, n } = l.sets[0];
  const { vectors } = kernel.eigSym(ownSheetModes(s, l, 0, which, kernel), size2);
  const set = s.waves[0];
  const to = new Map(set.map((w, i) => [`${w.m},${w.l}`, i]));
  const signs = Array.from({ length: count }, (_, b) => {
    const c2 = column(vectors, size2, b);
    let sum = 0;
    const z = Float64Array.from({ length: n }, (__, i) => midplane(l.sets[0], i, c2));
    let all = 0;
    for (let i = 0; i < n; i++) {
      sum += z[i] * z[to.get(`${-set[i].m},${-set[i].l}`)];
      all += z[i] * z[i];
    }
    return sum / all;
  });
  return [...l.sets[0].functions.some((f) => f.s.n === 0) ? [1] : [], ...signs].slice(0, count);
}
function midplane({ at, functions, g }, i, h2) {
  const { s: b } = functions[i];
  let z = 0;
  if (b.middle) {
    for (let c2 = 0; c2 < b.n; c2++) z += g[i] * b.middle[c2] * h2[at[i] + c2];
    return z;
  }
  for (let c2 = 0; c2 < b.n; c2++) for (let a = 0; a < b.modes.length; a++) z += g[i] * b.mix[a * b.n + c2] * h2[at[i] + c2];
  return z;
}
var acrossOf = /* @__PURE__ */ new WeakMap();
function etaOf(s) {
  let m = acrossOf.get(s);
  if (!m) acrossOf.set(s, m = { base: s.eta.map(([, b]) => b), change: s.eta.map(([a, b]) => a.map((v, i) => v - b[i])) });
  return m;
}
function sheetStripModes(s, kOver, window, kernel, fields, modes) {
  const k = TAU5 * Math.max(K_LEAST, kOver);
  const { rows, waves, mirror } = s;
  const sets = Array.from({ length: rows + 1 }, (_, j) => j);
  const here = layoutAt(s, k, k, kernel);
  const own = sets.map((j) => [0, 1].map((w) => kernel.eigSym(ownSheetModes(s, here, j, w, kernel), here.sets[j].size)));
  const levels = own.map((pair2, j) => pair2.map(({ values }) => withZero(here, j, values, modes)));
  const range = window(levels);
  if (!range) return { own: levels, even: [], odd: [] };
  const { base, change, windows } = matricesOf(s);
  const eta = etaOf(s);
  const self = (j) => j === 0 || j === rows;
  const pool = own.map((pair2, j) => {
    const { size: size2 } = here.sets[j];
    const vs = pair2.flatMap(({ vectors }) => Array.from({ length: START_MODES2 }, (_, b) => column(vectors, size2, b)));
    const turn2 = self(j) ? mirrored(s, here, j) : null;
    const [even, odd] = turn2 ? [1, -1].map((parity) => orthonormal(vs.map((v) => turn2(v, parity)))) : [orthonormal(vs), []];
    const h2 = [...even, ...odd];
    const D = h2.map((c2) => curl(here, j, c2));
    return {
      h: h2,
      D,
      base: through2(base[j], eta.base[j], D, kernel),
      extra: through2(change[j], eta.change[j], D, kernel),
      air: h2.map((c2) => air(here, j, c2)),
      part: (parity) => !self(j) ? [0, h2.length] : parity > 0 ? [0, even.length] : [even.length, h2.length]
    };
  });
  const joined = pool.map((right, j) => pool.slice(0, j + 1).map((left, i) => {
    const [nl, nr, ni, nj] = [waves[i].length, waves[j].length, left.h.length, right.h.length];
    return PARTS.map((part) => windows[i][j].map((w) => {
      const out = new Float64Array(ni * nj);
      const count = part === 2 ? here.up : here.along;
      const products2 = timesRows(w, nl, nr, [...right.extra, ...right.D].flatMap((f) => f[part]), kernel);
      for (let p = 0; p < count; p++) {
        const on = (fields2, from) => {
          const rowsOf2 = new Float64Array(ni * nl);
          fields2.forEach((f, r) => rowsOf2.set(f[part][p], r * nl));
          return timesRows(rowsOf2, ni, nl, Array.from({ length: nj }, (_, c2) => products2.subarray(((from + c2) * count + p) * nl, ((from + c2) * count + p + 1) * nl)), kernel);
        };
        const [byD, byExtra] = [on(left.D, 0), on(left.extra, nj)];
        for (let c2 = 0; c2 < nj; c2++) for (let r = 0; r < ni; r++) out[r * nj + c2] += 0.5 * (byD[c2 * ni + r] + byExtra[c2 * ni + r]);
      }
      return out;
    }));
  }));
  const which = (parity) => parity > 0 ? [1, 0, 1] : [0, 1, 0];
  const between2 = (parity, i, j) => {
    const m = PARTS.map((part) => joined[j][i][part][which(parity)[part]]);
    const [a, b] = [pool[i], pool[j]];
    const nj = b.h.length;
    return (r, c2) => {
      const o = r * nj + c2;
      return m[0][o] + m[1][o] + m[2][o] + (i === j ? 0.5 * (inner(a.D[r], b.base[c2]) + inner(a.D[c2], b.base[r])) + dot(a.h[r], b.air[c2]) : 0);
    };
  };
  const applyAt = (l) => (parity, hs) => {
    if (!hs.length) return [];
    const of = sets.map((j) => {
      const D = hs.map((h2) => curl(l, j, h2[j]));
      return { D, extra: through2(change[j], eta.change[j], D, kernel), E: through2(base[j], eta.base[j], D, kernel) };
    });
    of.forEach(({ E }, i) => {
      const n = waves[i].length;
      const empty = () => [l.along, l.along, l.up].map((count) => Array.from({ length: count }, () => new Float64Array(n)));
      const sum = hs.map(() => ({ e: empty(), d: empty() }));
      of.forEach(({ D, extra }, j) => {
        for (const part of PARTS) {
          const count = part === 2 ? l.up : l.along;
          const products2 = timesRows(windows[i][j][which(parity)[part]], n, waves[j].length, [...extra, ...D].flatMap((f) => f[part]), kernel);
          sum.forEach(({ e, d }, v) => {
            for (let p = 0; p < count; p++) for (const [into, o] of [[e[part][p], v * count + p], [d[part][p], (hs.length + v) * count + p]]) {
              for (let q2 = 0; q2 < n; q2++) into[q2] += products2[o * n + q2];
            }
          });
        }
      });
      const back = through2(change[i], eta.change[i], sum.map(({ d }) => d), kernel);
      E.forEach((into, v) => {
        for (const part of PARTS) into[part].forEach((f, p) => {
          for (let q2 = 0; q2 < n; q2++) f[q2] += 0.5 * (sum[v].e[part][p][q2] + back[v][part][p][q2]);
        });
      });
    });
    return hs.map((h2, v) => ({ Kh: of.map(({ E }, j) => curlBack(l, j, E[v], h2[j])) }));
  };
  const apply = applyAt(here);
  const correction = (r, lambda) => r.map((v, j) => {
    const n = v.length;
    const out = new Float64Array(n);
    for (const { values, vectors } of own[j]) {
      const c2 = new Float64Array(n);
      for (let i = 0; i < n; i++) for (let b = START_MODES2; b < n; b++) c2[b] += vectors[i * n + b] * v[i];
      for (let b = START_MODES2; b < n; b++) c2[b] *= -0.5 / (values[b] - lambda);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let b = START_MODES2; b < n; b++) sum += vectors[i * n + b] * c2[b];
        out[i] += sum;
      }
    }
    return out;
  });
  let beside = null;
  const solve2 = (parity) => {
    const found = correctedModes({ pool, between: between2, apply, correction }, parity, range, kernel);
    if (!found.length) return [];
    const next = beside ??= layoutAt(s, k + TAU5 * K_STEP, k, kernel);
    const hs = found.map(({ h: h2 }) => carry(here, next, h2, s.thickness));
    const ahead = applyAt(next)(parity, hs).map(({ Kh }, v) => halfDot(hs[v], Kh) / halfDot(hs[v], hs[v]));
    return found.map(({ lambda, h: h2 }, v) => {
      const mode = { lambda, velocity: (ahead[v] - lambda) / (2 * TAU5 * K_STEP * Math.sqrt(lambda)) };
      if (!fields) return mode;
      const coeff = waves.map((set) => new Float64Array(set.length));
      h2.forEach((f, j) => {
        for (let i = 0; i < here.sets[j].n; i++) {
          const z = midplane(here.sets[j], i, f);
          coeff[j][i] += self(j) ? z : z * Math.SQRT1_2;
          if (!self(j)) coeff[2 * rows - j][mirror[j][i]] += parity * z * Math.SQRT1_2;
        }
      });
      return { ...mode, coeff };
    });
  };
  return { own: levels, even: solve2(1), odd: solve2(-1) };
}

// ../../packages/engine/src/edge.ts
var TAU6 = 2 * Math.PI;
var ROW = Math.sqrt(3) / 2;
var EDGE_POINTS = 26;
var EDGE_MODES = 12;
var RIM = 0.01;
var HALF = 3.5;
var inSheet = (s) => "thickness" in s;
function edgeStrip(a, b, rows, M2) {
  const L = 2 * rows;
  const lat = lattice("hex");
  const { waves, mirror, mMax, lMax, H, W, share } = stripWaves(rows, M2);
  const cell = [a, b].map((s) => {
    const table = new Float64Array(H * W);
    for (let dm = -2 * mMax; dm <= 2 * mMax; dm++) for (let dl = -2 * lMax; dl <= 2 * lMax; dl++) {
      const [x, y] = [TAU6 * dm, TAU6 * (2 * dl / L - dm) / Math.sqrt(3)];
      if (s.shape) {
        table[(dm + 2 * mMax) * W + dl + 2 * lMax] = inclusionCoefficient(s, lat, [], s.epsIn, s.epsOut, x, y) - (dm === 0 && dl === 0 ? s.epsOut : 0);
        continue;
      }
      let phase2 = 0;
      for (const [u, v] of rodCentres(s)) phase2 += Math.cos(x * u + y * v);
      table[(dm + 2 * mMax) * W + dl + 2 * lMax] = phase2 * cylinderCoefficient(lat, s.radius, s.epsIn - s.epsOut, 0, x, y);
    }
    return table;
  });
  const index = (p, q2) => (p.m - q2.m + 2 * mMax) * W + p.l - q2.l + 2 * lMax;
  const strip = new Float64Array(H * W);
  for (let i = 0; i < H; i++) for (let k = 0; k < W; k++) {
    const d = ((k - 2 * lMax) % L + L) % L;
    strip[i * W + k] = cell[0][i * W + k] * share[0][d] + cell[1][i * W + k] * share[1][d];
  }
  strip[2 * mMax * W + 2 * lMax] += a.epsOut;
  const eta = waves.slice(0, rows + 1).map((set) => {
    const n = set.length;
    const inverse2 = (table) => {
      const e = new Float64Array(n * n);
      for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) e[i * n + k] = table[index(set[i], set[k])] + (i === k ? a.epsOut : 0);
      return invertSpd(e, n);
    };
    return [inverse2(cell[0]), inverse2(cell[1])];
  });
  return { crystals: [a, b], rows, waves, mirror, table: strip, width: W, middle: 2 * mMax * W + 2 * lMax, eta };
}
function ownModes(s, j, which, k, count, kernel) {
  const set = s.waves[j];
  const n = set.length;
  const eta = s.eta[j][which];
  const q2 = Float64Array.from(set, (w) => Math.max(1e-6, Math.hypot(k + w.x, w.y)));
  const A = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let l = 0; l <= i; l++) A[i * n + l] = q2[i] * eta[i * n + l] * q2[l];
  const { values, vectors } = kernel.eigSym(A, n);
  return { lambda: Array.from(values.subarray(0, count), (v) => Math.max(0, v)), c: Array.from({ length: count }, (_, b) => Float64Array.from(q2, (v, i) => vectors[i * n + b] / v)) };
}
function stripModes(s, kOver, window, kernel, fields = false, modes = EDGE_MODES) {
  if (inSheet(s)) return sheetStripModes(s, kOver, window, kernel, fields, modes);
  if (s.pol === "TE") return teStripModes(s, kOver, window, kernel, fields, modes);
  const k = TAU6 * kOver;
  const { rows, waves, mirror, table, width: width2, middle } = s;
  const own = Array.from({ length: rows + 1 }, (_, j) => [0, 1].map((w) => ownModes(s, j, w, k, modes, kernel)));
  const levels = own.map(([a, b]) => [a.lambda, b.lambda]);
  const range = window(levels);
  const solve2 = (parity) => {
    if (!range) return [];
    const basis = own.map((pair2, j) => {
      const vs = pair2.flatMap((p) => p.c);
      return orthonormal(j === 0 || j === rows ? vs.map((v) => v.map((x, i) => x + parity * v[mirror[j][i]])) : vs);
    });
    const start = basis.map((_, j) => basis.slice(0, j).reduce((a, b) => a + b.length, 0));
    const n = start[rows] + basis[rows].length;
    const E = new Float64Array(n * n);
    const K2 = new Float64Array(n * n);
    for (let j = 0; j <= rows; j++) {
      const right = waves[j];
      const nr = right.length;
      const at = Int32Array.from(right, (w) => w.m * width2 + w.l);
      const image = Int32Array.from(right, (w) => w.m * width2 + 2 * rows * w.m - w.l);
      for (let i = 0; i <= j; i++) {
        const left = waves[i];
        const nl = left.length;
        const f = (i === 0 || i === rows ? Math.SQRT1_2 : 1) * (j === 0 || j === rows ? Math.SQRT1_2 : 1);
        const block2 = new Float64Array(nl * nr);
        for (let p = 0; p < nl; p++) {
          const from = left[p].m * width2 + left[p].l + middle;
          for (let q2 = 0; q2 < nr; q2++) block2[p * nr + q2] = f * (table[from - at[q2]] + parity * table[from - image[q2]]);
        }
        const nj = basis[j].length;
        const ni = basis[i].length;
        const Y = timesRows(block2, nl, nr, basis[j], kernel);
        const D = timesRows(Y, nj, nl, basis[i], kernel);
        for (let c2 = 0; c2 < nj; c2++) for (let r = 0; r < ni; r++) E[(start[i] + r) * n + start[j] + c2] = E[(start[j] + c2) * n + start[i] + r] = D[r * nj + c2];
      }
      basis[j].forEach((v, c2) => basis[j].forEach((u, r) => {
        let d = 0;
        for (let q2 = 0; q2 < nr; q2++) d += u[q2] * v[q2] * ((k + right[q2].x) ** 2 + right[q2].y ** 2);
        K2[(start[j] + r) * n + start[j] + c2] = d;
      }));
    }
    const { values, vectors } = generalised(K2, E, n, kernel, range);
    const found = [];
    for (let v = 0; v < n; v++) {
      if (!(values[v] > range[0] && values[v] < range[1])) continue;
      const coeff = waves.map((set) => new Float64Array(set.length));
      basis.forEach((b, j) => {
        const self = j === 0 || j === rows;
        b.forEach((u, r) => {
          const y = vectors[(start[j] + r) * n + v] * (self ? 1 : Math.SQRT1_2);
          for (let q2 = 0; q2 < u.length; q2++) {
            coeff[j][q2] += y * u[q2];
            if (!self) coeff[2 * rows - j][mirror[j][q2]] += parity * y * u[q2];
          }
        });
      });
      let slope = 0;
      waves.forEach((set, j) => set.forEach((w, q2) => {
        slope += 2 * (k + w.x) * coeff[j][q2] ** 2;
      }));
      found.push({ lambda: values[v], velocity: slope / (2 * Math.sqrt(values[v])), ...fields ? { coeff } : {} });
    }
    return found;
  };
  return { own: levels, even: solve2(1), odd: solve2(-1) };
}
function generalised(K2, E, n, kernel, range) {
  const R = cholesky(E, n, "divide");
  const forward = (X3) => {
    for (let i = 0; i < n; i++) {
      subtractRows(X3, i * n, X3, 0, n, R, i * n, i, n);
      const f = 1 / R[i * n + i];
      for (let c2 = 0; c2 < n; c2++) X3[i * n + c2] *= f;
    }
    return X3;
  };
  const X2 = forward(K2.slice());
  const T = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) T[j * n + i] = X2[i * n + j];
  const { values, vectors } = kernel.eigSym(forward(T), n);
  let from = 0;
  while (from < n && !(values[from] > range[0])) from++;
  let to = from;
  while (to < n && values[to] < range[1]) to++;
  for (let i = n - 1; i >= 0; i--) {
    for (let p = i + 1; p < n; p++) {
      const f2 = R[p * n + i];
      for (let c2 = from; c2 < to; c2++) vectors[i * n + c2] -= f2 * vectors[p * n + c2];
    }
    const f = 1 / R[i * n + i];
    for (let c2 = from; c2 < to; c2++) vectors[i * n + c2] *= f;
  }
  return { values, vectors };
}
var otherCrystal = (s, e) => ({ ...s, spread: e.spread });
function edgeProblem(s, e) {
  if (s.arrangement !== "six") return "the edge is between two crystals of six rods per cell";
  const own = structureProblem(s);
  if (own) return own;
  return structureProblem(otherCrystal(s, e)) && "the rods of the second crystal overlap: give them a smaller radius, or its circle another one";
}
function commonGap(a, b, pol, kernel) {
  const path = zonePath("hex", 8).k;
  const gaps = [a, b].map((s) => {
    const eps = inverseEpsilon(s, 5);
    return findGaps(path.map((k) => Array.from(frequenciesAt(eps, k, pol, 8, kernel))));
  });
  const shared = gaps[0].flatMap((g) => gaps[1].filter((h2) => h2.betweenBands[0] === g.betweenBands[0]).map((h2) => {
    const [bottom, top] = [Math.max(g.bottom, h2.bottom), Math.min(g.top, h2.top)];
    return { below: g.betweenBands[0], width: (top - bottom) / (top + bottom) };
  })).filter((g) => g.width > 1e-3).sort((g, h2) => h2.width - g.width);
  return (shared.find((g) => g.below === 3) ?? shared[0])?.below ?? null;
}
function bandOrder(s, which, below, kernel) {
  if (below !== 3) return null;
  const [, p1, p2, q1, q2] = inSheet(s) ? sheetSigns(s, which, 5, kernel) : signsAtGamma(s, which, kernel);
  if (p1 < -0.9 && p2 < -0.9 && q1 > 0.9 && q2 > 0.9) return "ordinary";
  if (p1 > 0.9 && p2 > 0.9 && q1 < -0.9 && q2 < -0.9) return "topological";
  return null;
}
function signsAtGamma(s, which, kernel) {
  const set = s.waves[0];
  const at = new Map(set.map((w, i) => [`${w.m},${w.l}`, i]));
  const { c: c2 } = s.pol === "TE" ? ownTeModes(s, 0, which, 0, 5, kernel) : ownModes(s, 0, which, 0, 5, kernel);
  return c2.map((v) => v.reduce((a, x, i) => a + x * v[at.get(`${-set[i].m},${-set[i].l}`)], 0) / v.reduce((a, x) => a + x * x, 0));
}
var omegaOf2 = (lambda) => Math.sqrt(lambda) / TAU6;
function projected(own, count) {
  const n = own.length - 1;
  return Array.from({ length: count }, (_, b) => {
    let [lo, hi] = [Infinity, -Infinity];
    for (const which of [0, 1]) {
      const w = own.map((o) => omegaOf2(o[which][b]));
      for (let j = 0; j <= n; j++) {
        lo = Math.min(lo, w[j]);
        hi = Math.max(hi, w[j]);
        const [l, r] = [w[j === 0 ? 1 : j - 1], w[j === n ? n - 1 : j + 1]];
        if ((w[j] - l) * (w[j] - r) <= 0 || l + r === 2 * w[j]) continue;
        const top = w[j] - (r - l) ** 2 / (8 * (l + r - 2 * w[j]));
        lo = Math.min(lo, top);
        hi = Math.max(hi, top);
      }
    }
    return [lo, hi];
  });
}
function pointAt(s, k, below, kernel, fields = false) {
  let bands = [];
  const found = stripModes(s, k, (own) => {
    bands = projected(own, Math.min(below + 4, EDGE_MODES - 2));
    const [lo, hi] = [bands[below - 1][1], bands[below][0]];
    const rim = RIM * (hi - lo);
    return hi > lo ? [(TAU6 * (lo + rim)) ** 2, (TAU6 * (hi - rim)) ** 2] : null;
  }, kernel, fields);
  const pairs = found.even.flatMap((e) => found.odd.map((o) => ({ e, o, d: Math.abs(omegaOf2(e.lambda) - omegaOf2(o.lambda)) + 0.02 * Math.abs(e.velocity - o.velocity) }))).sort((p, q2) => p.d - q2.d);
  const taken = /* @__PURE__ */ new Set();
  const list2 = pairs.filter(({ e, o }) => !taken.has(e) && !taken.has(o) && taken.add(e) && taken.add(o)).map(({ e, o }) => {
    const [we, wo] = [omegaOf2(e.lambda), omegaOf2(o.lambda)];
    return { omega: 0.5 * (we + wo), pull: (wo - we) / (we + wo), velocity: 0.5 * (e.velocity + o.velocity), even: e, odd: o };
  });
  for (const m of [...found.even, ...found.odd]) if (!taken.has(m)) list2.push({ omega: omegaOf2(m.lambda), pull: null, velocity: m.velocity, even: null, odd: null });
  list2.sort((p, q2) => p.omega - q2.omega);
  const work = { k, bands, omega: list2.map((l) => l.omega), pull: list2.map((l) => l.pull), velocity: list2.map((l) => l.velocity) };
  return { work, list: list2 };
}
function stripFor(s, e, M2, kernel) {
  const b = otherCrystal(s, e);
  if (e.thickness !== void 0) {
    const { strip, below: below2 } = sheetStrip(s, b, e.rows, e.thickness, M2, kernel);
    return below2 === null ? null : { strip, below: below2 };
  }
  const below = commonGap(s, b, e.pol ?? "TM", kernel);
  return below === null ? null : { strip: (e.pol === "TE" ? teStrip : edgeStrip)(s, b, e.rows, M2), below };
}
var edgeM = (M2, e) => {
  const most = Math.min(M2, 7);
  return e.thickness === void 0 ? most : sheetM(most);
};
var kAt = (i) => 0.5 * i / (EDGE_POINTS - 1);
function link(before, now, below, next) {
  const out = now.omega.map(() => null);
  if (before) {
    const near2 = 0.1 * (now.bands[below][0] - now.bands[below - 1][1]);
    before.omega.flatMap((w, i) => now.omega.map((v, j) => ({ i, j, d: Math.abs(w + 0.5 * (before.velocity[i] + now.velocity[j]) * (now.k - before.k) - v) }))).filter((p) => p.d < near2).sort((p, q2) => p.d - q2.d).forEach(({ i, j }) => {
      if (out[j] === null && !out.includes(before.branch[i])) out[j] = before.branch[i];
    });
  }
  return out.map((b) => b ?? next());
}
function solveEdge(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const s = state.structure;
  const e = edgeOf(state);
  const problem = edgeProblem(s, e);
  if (problem) throw new RangeError(problem);
  const M2 = edgeM(state.M, e);
  const made = stripFor(s, e, M2, kernel);
  const trust = [fillFactorRow(s)];
  const points = [];
  let gap = null;
  let order = [null, null];
  let field = null;
  if (made) {
    const { strip, below } = made;
    order = [bandOrder(strip, 0, below, kernel), bandOrder(strip, 1, below, kernel)];
    let curves2 = 0;
    for (let i = 0; i < EDGE_POINTS; i++) {
      const work = item(`e${i}`, () => pointAt(strip, kAt(i), below, kernel).work);
      points.push({ ...work, branch: link(points[i - 1], work, below, () => ++curves2) });
      opts.onProgress?.({ done: i + 1, total: EDGE_POINTS, point: points[i] });
    }
    const [bottom, top] = [Math.max(...points.map((p) => p.bands[below - 1][1])), Math.min(...points.map((p) => p.bands[below][0]))];
    gap = top > bottom ? { bottom, top, below } : null;
    const best = gap && points.filter((p) => p.k >= 0.04 - 1e-9).flatMap((p) => p.omega.map((w, i) => ({
      k: p.k,
      w,
      usable: p.pull[i] !== null && p.velocity[i] > 0.02 && w > gap.bottom && w < gap.top,
      room: Math.min(w - p.bands[below - 1][1], p.bands[below][0] - w)
    }))).filter((c2) => c2.usable).sort((p, q2) => q2.room - p.room)[0];
    if (points.some((p) => p.omega.length)) trust.push(edgesRow(points, e.rows));
    if (inSheet(strip)) trust.push(edgeSheetRow);
    if (best) {
      const mode = pointAt(strip, best.k, below, kernel, true).list.find((l) => l.even && Math.abs(l.omega - best.w) < 1e-9);
      field = { k: best.k, omega: mode.omega, velocity: mode.velocity, ...drawEdge(strip, best.k, mode.even.coeff, mode.odd.coeff) };
      const other = inSheet(strip) ? M2 > 3 ? M2 - 1 : M2 + 1 : M2 > 4 ? M2 - 2 : M2 + 2;
      const second = stripFor(s, e, other, kernel);
      const change = (second?.below === below ? pointAt(second.strip, best.k, below, kernel).work.omega : []).map((w) => Math.abs(w / mode.omega - 1));
      trust.push(basisRow2(change.length ? Math.min(...change) : NaN, M2, other));
    }
  }
  const body = {
    kind: "edge",
    request: { structure: s, M: M2, edge: e },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    gap,
    order,
    points,
    ...made && inSheet(made.strip) ? { leaves: made.strip.leaves } : {},
    field,
    trust
  };
  return { ...body, hash: hashOf({ ...body, field: field && { ...field, field: null } }) };
}
function edgeNote(r) {
  const { gap, order, points, field } = r;
  const { structure, edge } = r.request;
  const holes = structure.epsIn < structure.epsOut;
  const triangles = structure.shape === "triangle";
  if (!gap) {
    const none = `The two crystals share no ${edge.pol ?? "TM"} gap${edge.thickness === void 0 ? "" : ` in a sheet ${edge.thickness} a thick`}, so light at the edge spreads into one of them.`;
    if (edge.pol === "TE" && !(triangles && holes)) return `${none} Round rods and holes, six per cell, leave TE light next to no gap: take triangular holes, or TM light with rods.`;
    return `${none} At R/a = 0.333 the gap of six ${holes ? "holes" : "rods"} is closed: give one crystal a smaller circle and the other a larger one.${edge.pol !== "TE" && triangles && holes ? " Triangular holes are for TE light: switch the light to TE." : ""}`;
  }
  const inside = points.some((p) => p.omega.some((w) => w > gap.bottom && w < gap.top));
  const undrawn = inside && !field ? " The curves show light in the shared gap, but none of it can be drawn: no mode there runs to the right at more than 0.02 c and is found as an even and as an odd field." : "";
  if (order[0] && order[0] === order[1]) {
    return `Both crystals have their bands in the same order: both are ${order[0]}. The edge then need not carry light${points.some((p) => p.omega.length) ? "" : ", and here it carries none"}. Move one circle to the other side of R/a = 0.333.${undrawn}`;
  }
  if (undrawn) return undrawn.trim();
  if (field) return null;
  return gap.below === 3 ? "No light runs along this edge inside the gap that the two crystals share." : "The gap after band 3, where the pairs of bands change places, is closed in one of the crystals. In the next gap that they share, no light runs along the edge. Move both circles away from R/a = 0.333, one to each side.";
}
var inRod = (r, radius, x, y) => r.corners ? r.corners.every(([x0, y0], i) => {
  const [x1, y1] = r.corners[(i + 1) % 3];
  return (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0) > 0;
}) : (r.x - x) ** 2 + (r.y - y) ** 2 < radius ** 2;
function edgeRods(s, e, reach2) {
  const out = [];
  const sets = [s, otherCrystal(s, e)].map((c2) => {
    const corners = rodCorners(c2);
    return rodCentres(c2).map(([u, v], i) => ({ u, v, corners: corners[i] }));
  });
  const size2 = s.shape === "triangle" ? 2 * s.radius / Math.sqrt(3) : s.radius;
  const side = Math.ceil(reach2 / ROW) + 1;
  for (let r = 1 - side; r <= side; r++) for (let m = -Math.ceil(reach2) - 2; m <= Math.ceil(reach2) + 2; m++) {
    const other = r > 0;
    for (const { u, v, corners } of sets[other ? 1 : 0]) {
      const [cx, cy] = [m + (r % 2 + 2) % 2 / 2, (r - 0.5) * ROW];
      const [x, y] = [cx + u, cy + v];
      if (Math.abs(x) < reach2 + size2 && Math.abs(y) < reach2 + size2) out.push({ x, y, other, ...corners ? { corners: corners.map(([p, q2]) => [cx + p, cy + q2]) } : {} });
    }
  }
  return out;
}
function drawEdge(s, k, even, odd) {
  const h2 = (s.rows - 1) / 2;
  const edgeY = (h2 + 0.5) * ROW;
  const shiftX = h2 / 2;
  const n = 224;
  const synth = (xs2, ys2, sign2) => {
    const [nx, ny] = [xs2.length, ys2.length];
    const byM = /* @__PURE__ */ new Map();
    s.waves.forEach((set, j) => set.forEach((w, i) => {
      const c2 = (even[j][i] + sign2 * odd[j][i]) * Math.SQRT1_2;
      let t = byM.get(w.m);
      if (!t) byM.set(w.m, t = { re: new Float64Array(ny), im: new Float64Array(ny) });
      for (let y = 0; y < ny; y++) {
        t.re[y] += c2 * Math.cos(w.y * ys2[y]);
        t.im[y] += c2 * Math.sin(w.y * ys2[y]);
      }
    }));
    const re = new Float64Array(nx * ny);
    const im = new Float64Array(nx * ny);
    for (const [m, t] of byM) for (let x = 0; x < nx; x++) {
      const p2 = TAU6 * (k + m) * xs2[x];
      const [c2, d] = [Math.cos(p2), Math.sin(p2)];
      for (let y = 0; y < ny; y++) {
        re[y * nx + x] += t.re[y] * c2 - t.im[y] * d;
        im[y * nx + x] += t.re[y] * d + t.im[y] * c2;
      }
    }
    return { re, im };
  };
  const [cx, cy] = [24, 24 * s.rows];
  const xs = Float64Array.from({ length: cx }, (_, i) => shiftX + (i + 0.5) / cx);
  const ys = Float64Array.from({ length: cy }, (_, i) => edgeY + ((i + 0.5) / cy - 0.5) * s.rows * ROW);
  const rods = edgeRods(s.crystals[0], { spread: s.crystals[1].spread, rows: s.rows }, s.rows);
  const eps = Float64Array.from({ length: cx * cy }, (_, o) => {
    const [x, y] = [xs[o % cx] - shiftX, ys[Math.floor(o / cx)] - edgeY];
    if (s.pol === "TE") return 1;
    return rods.some((r) => inRod(r, s.crystals[0].radius, x, y)) ? s.crystals[0].epsIn : s.crystals[0].epsOut;
  });
  const energy = (sign2) => {
    const f2 = synth(xs, ys, sign2);
    let [near2, all] = [0, 0];
    for (let o = 0; o < eps.length; o++) {
      const u = eps[o] * (f2.re[o] ** 2 + f2.im[o] ** 2);
      all += u;
      if (Math.abs(ys[Math.floor(o / cx)] - edgeY) < 1) near2 += u;
    }
    return { near: near2, all };
  };
  const [p, q2] = [energy(1), energy(-1)];
  const [sign, own] = p.all > q2.all ? [1, p] : [-1, q2];
  const window = Float64Array.from({ length: n }, (_, i) => -HALF + (i + 0.5) * 2 * HALF / n);
  const f = synth(window.map((x) => x + shiftX), window.map((y) => edgeY - y), sign);
  let max = 0;
  for (let o = 0; o < f.re.length; o++) max = Math.max(max, Math.hypot(f.re[o], f.im[o]));
  return { near: own.near / own.all, field: { half: HALF, n, re: Float32Array.from(f.re, (v) => v / max), im: Float32Array.from(f.im, (v) => v / max) } };
}
function edgesRow(points, rows) {
  const pulls = points.flatMap((p) => p.pull);
  const both = pulls.filter((v2) => v2 !== null).map(Math.abs);
  const v = both.length ? Math.max(...both) : NaN;
  const ok = both.length > 0;
  return {
    id: "edge-images",
    label: "The next edge",
    value: ok ? v : null,
    display: ok ? v.toExponential(1) : "no mode",
    level: ok ? level(v, 2e-3, 0.01) : "amber",
    detail: `the edge has a mirror image ${rows} rows away; this is how far the two pull a frequency either way, at the worst point of the curves. The mean of both is shown, which is closer${pulls.length > both.length ? `, except at ${pulls.length - both.length} of ${pulls.length} points by the crystals' bands, where only one solution is in the gap` : ""}. Green below 2e-3, amber below 1e-2: use more rows`
  };
}
var edgeSheetRow = {
  id: "edge-sheet",
  label: "Model",
  value: null,
  display: "sheet in air",
  level: "info",
  detail: "air above and below, straight walls, no absorption, light that is even about the middle of the sheet. This light lies above the light line, so in truth it also leaks out of the sheet: its frequency is given (for single crystals within 1 % of a solution that is exact in height), how fast it leaks is not"
};
function basisRow2(v, M2, other) {
  const ok = Number.isFinite(v);
  return {
    id: "edge-basis",
    label: `Plane waves, M = ${Math.min(M2, other)} against ${Math.max(M2, other)}`,
    value: ok ? v : null,
    display: ok ? v.toExponential(1) : "no mode",
    level: ok ? level(v, 5e-3, 0.02) : "amber",
    detail: `relative change of the drawn mode's frequency with ${other < M2 ? "fewer plane waves; what is still missing is smaller" : "more plane waves"}. Green below 5e-3, amber below 2e-2`
  };
}

// ../../packages/engine/src/design.ts
var DESIGN_FAMILIES = [
  { lattice: "hex", kind: "holes" },
  { lattice: "hex", kind: "rods" },
  { lattice: "square", kind: "holes" },
  { lattice: "square", kind: "rods" },
  { lattice: "square", kind: "holes", shape: "square" },
  { lattice: "square", kind: "rods", shape: "square" },
  { lattice: "hex", kind: "holes", arrangement: "honeycomb" },
  { lattice: "hex", kind: "rods", arrangement: "honeycomb" }
];
var touching = (f) => touchingRadius(designStructure(f, { epsHigh: 1, epsLow: 1 }, 0));
var designRadii = (f) => Array.from({ length: Math.ceil(100 * touching(f)) - 5 }, (_, i) => (5 + i) / 100);
var DESIGN_SHAPES = DESIGN_FAMILIES.reduce((n, f) => n + designRadii(f).length, 0);
var SCAN_M = 5;
var SCAN_PER_SEGMENT = 10;
var N_BANDS = 8;
var MIN_WIDTH2 = 0.01;
var SCAN_SLACK = 0.02;
var designSpec = (state) => state.design ?? DEFAULT_DESIGN;
var designPols = (pol) => pol === "both" ? ["TM", "TE"] : [pol];
function designStructure(f, d, radius) {
  const hi = Math.max(d.epsHigh, d.epsLow);
  const lo = Math.min(d.epsHigh, d.epsLow);
  return {
    lattice: f.lattice,
    radius,
    epsIn: f.kind === "rods" ? hi : lo,
    epsOut: f.kind === "rods" ? lo : hi,
    ...f.shape ? { shape: f.shape } : {},
    ...f.arrangement ? { arrangement: f.arrangement } : {}
  };
}
function designColumn(f, d, radius, kernel = getKernel()) {
  const eps = inverseEpsilon(designStructure(f, d, radius), SCAN_M);
  const { k } = zonePath(f.lattice, SCAN_PER_SEGMENT);
  const pairs = (pol) => {
    const bottom = new Array(N_BANDS - 1).fill(-Infinity);
    const top = new Array(N_BANDS - 1).fill(Infinity);
    for (const p of k) {
      const w = frequenciesAt(eps, p, pol, N_BANDS, kernel);
      for (let j = 0; j < N_BANDS - 1; j++) {
        bottom[j] = Math.max(bottom[j], w[j]);
        top[j] = Math.min(top[j], w[j + 1]);
      }
    }
    return { bottom, top };
  };
  return { radius, ...Object.fromEntries(designPols(d.pol).map((pol) => [pol, pairs(pol)])) };
}
function designScan(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const d = designSpec(state);
  const columns = DESIGN_FAMILIES.map((f, family) => designRadii(f).map((r, i) => {
    const column2 = item(`f${family}r${i}`, () => designColumn(f, d, r, kernel));
    opts.onProgress?.({ family, column: column2 });
    return column2;
  }));
  const body = { request: { epsHigh: d.epsHigh, epsLow: d.epsLow, pol: d.pol }, columns };
  return { ...body, hash: hashOf(body) };
}
function between(columns, r, value) {
  const step = columns[1].radius - columns[0].radius;
  const at = Math.min(columns.length - 4, Math.max(0, Math.floor((r - columns[0].radius) / step) - 1));
  let sum = 0;
  for (let i = at; i < at + 4; i++) {
    let w = 1;
    for (let j = at; j < at + 4; j++) if (j !== i) w *= (r - columns[j].radius) / (columns[i].radius - columns[j].radius);
    sum += w * value(columns[i]);
  }
  return sum;
}
function scannedGap(columns, pair2, r) {
  let bottom = -Infinity;
  let top = Infinity;
  for (const pol of ["TM", "TE"]) {
    const j = pair2[pol];
    if (j === void 0) continue;
    bottom = Math.max(bottom, between(columns, r, (c2) => c2[pol].bottom[j]));
    top = Math.min(top, between(columns, r, (c2) => c2[pol].top[j]));
  }
  return { bottom, top };
}
var width = (g) => 2 * (g.top - g.bottom) / (g.top + g.bottom);
var feature = (f, r) => Math.min(2 * r, 2 * (touching(f) - r));
var fineRadii = (columns) => Array.from({ length: 10 * (columns.length - 1) + 1 }, (_, i) => (50 + i) / 1e3);
function shortlist(f, columns, d) {
  const js = Array.from({ length: N_BANDS - 1 }, (_, j) => j);
  const pairs = d.pol === "both" ? js.flatMap((TM) => js.map((TE) => ({ TM, TE }))) : js.map((j) => ({ [d.pol]: j }));
  let largest = null;
  const fine = fineRadii(columns);
  const best = pairs.flatMap((pair2) => {
    if (!columns.some((c2) => {
      const g = scannedGap(columns, pair2, c2.radius);
      return g.top > g.bottom;
    })) return [];
    let found = null;
    for (const radius of fine) {
      const g = scannedGap(columns, pair2, radius);
      const w = width(g);
      if (!(w > MIN_WIDTH2)) continue;
      const nm = feature(f, radius) * 0.5 * (g.bottom + g.top) * d.lambdaNm;
      largest = Math.max(largest ?? 0, nm);
      if (nm >= d.minNm && (!found || w > found.width)) found = { pair: pair2, radius, width: w };
    }
    return found ? [found] : [];
  });
  return { best: best.sort((a, b) => b.width - a.width), largestFeatureNm: largest };
}
function reach(columns, pair2, r0, omega, shift, sign) {
  const inside = (r) => {
    const g = scannedGap(columns, pair2, r);
    return omega > g.bottom + shift.bottom && omega < g.top + shift.top;
  };
  const step = 2e-3 * sign;
  const end = columns[sign > 0 ? columns.length - 1 : 0].radius;
  let a = r0;
  for (; ; ) {
    let b = a + step;
    if (sign * (b - end) > 0) return { radius: end, open: true };
    if (inside(b)) {
      a = b;
      continue;
    }
    for (let i = 0; i < 12; i++) {
      const m = (a + b) / 2;
      if (inside(m)) a = m;
      else b = m;
    }
    return { radius: a, open: false };
  }
}
var designM = (state) => Math.min(state.M, 10);
function refined(s, ends, M2, kernel) {
  const eps = inverseEpsilon(s, M2);
  return Math.max(...ends.map((e) => Math.abs(frequenciesAt(eps, e.k, e.pol, N_BANDS, kernel)[e.band] / e.omega - 1)));
}
function whyNone(families, minNm) {
  const largest = Math.max(0, ...families.map((f) => f.largestFeatureNm ?? 0));
  return largest <= 0 ? "contrast" : largest < minNm ? "features" : "lost";
}
function designFamily(family, columns, state, kernel = getKernel()) {
  const f = DESIGN_FAMILIES[family];
  const d = designSpec(state);
  const M2 = designM(state);
  const path = zonePath(f.lattice, 20);
  const solve2 = (radius, pair2) => {
    const s = designStructure(f, d, radius);
    const eps = inverseEpsilon(s, M2);
    const gaps = {};
    const ends = [];
    for (const pol of designPols(d.pol)) {
      const bands = path.k.map((k) => Array.from(frequenciesAt(eps, k, pol, N_BANDS, kernel)));
      gaps[pol] = findGaps(bands).filter((g2) => g2.betweenBands[0] === pair2[pol] + 1);
      if (gaps[pol].length === 0) return null;
      const { bottom, top } = gaps[pol][0];
      ends.push({ pol, band: pair2[pol], omega: bottom, k: path.k[bands.findIndex((w) => w[pair2[pol]] === bottom)] }, { pol, band: pair2[pol] + 1, omega: top, k: path.k[bands.findIndex((w) => w[pair2[pol] + 1] === top)] });
    }
    const z = zoneCheck(s, M2, gaps, kernel);
    const open = designPols(d.pol).map((pol) => z[pol][0]);
    if (!open.every((g2) => g2.holds)) return null;
    const g = {
      bottom: Math.max(...open.map((x) => x.bottom)),
      top: Math.min(...open.map((x) => x.top)),
      pathBottom: Math.max(...open.map((x) => x.pathBottom)),
      pathTop: Math.min(...open.map((x) => x.pathTop))
    };
    return width(g) > MIN_WIDTH2 ? { g, ends } : null;
  };
  const corners = path.ticks.map((t) => path.k[t.index]);
  const climb = (from, ends, pair2) => {
    const seen = /* @__PURE__ */ new Map();
    const at = (radius2) => {
      const known = seen.get(radius2);
      if (known !== void 0) return known;
      const eps = inverseEpsilon(designStructure(f, d, radius2), M2);
      let [bottom, top] = [-Infinity, Infinity];
      for (const pol of designPols(d.pol)) for (const k of /* @__PURE__ */ new Set([...ends.filter((e) => e.pol === pol).map((e) => e.k), ...corners])) {
        const w = frequenciesAt(eps, k, pol, N_BANDS, kernel);
        bottom = Math.max(bottom, w[pair2[pol]]);
        top = Math.min(top, w[pair2[pol] + 1]);
      }
      const g = { bottom, top };
      const value = feature(f, radius2) * 0.5 * (bottom + top) * d.lambdaNm >= d.minNm ? width(g) : -Infinity;
      seen.set(radius2, value);
      return value;
    };
    let radius = from;
    for (const step of [4e-3, 1e-3]) for (const sign of [1, -1]) for (; ; ) {
      const next = Math.round(1e4 * (radius + sign * step)) / 1e4;
      if (next < columns[0].radius || next > columns[columns.length - 1].radius || !(at(next) > at(radius))) break;
      radius = next;
    }
    return radius;
  };
  const { best, largestFeatureNm } = shortlist(f, columns, d);
  let widest = null;
  for (const { pair: pair2, radius: r, width: scanned } of best.slice(0, 3)) {
    if (widest && scanned < widest.gapMidgap - SCAN_SLACK) break;
    let radius = r;
    let found = solve2(radius, pair2);
    for (let i = 0; found && i < 3; i++) {
      const least = d.minNm / (0.5 * (found.g.bottom + found.g.top) * d.lambdaNm);
      if (feature(f, radius) >= least) break;
      radius = radius > touching(f) / 2 ? Math.floor(1e4 * (touching(f) - least / 2)) / 1e4 : Math.ceil(1e4 * (least / 2)) / 1e4;
      found = solve2(radius, pair2);
    }
    if (!found) continue;
    if (!isPlain(designStructure(f, d, radius))) {
      const better = climb(radius, found.ends, pair2);
      const again = better === radius ? null : solve2(better, pair2);
      if (again && width(again.g) > width(found.g)) [radius, found] = [better, again];
    }
    const { g, ends } = found;
    const a = Math.round(10 * 0.5 * (g.bottom + g.top) * d.lambdaNm) / 10;
    const omega = a / d.lambdaNm;
    const scan = scannedGap(columns, pair2, radius);
    const shift = { bottom: g.bottom - scan.bottom, top: g.top - scan.top };
    const down = reach(columns, pair2, radius, omega, shift, -1);
    const up = reach(columns, pair2, radius, omega, shift, 1);
    const bands = Object.fromEntries(designPols(d.pol).map((pol) => [pol, [pair2[pol] + 1, pair2[pol] + 2]]));
    const candidate = {
      ...f,
      structure: designStructure(f, d, radius),
      bands,
      ...g,
      gapMidgap: width(g),
      latticeConstantNm: a,
      fromNm: a / g.top,
      toNm: a / g.bottom,
      radiusNm: radius * a,
      radiusFromNm: down.radius * a,
      radiusToNm: up.radius * a,
      open: [down.open, up.open],
      featureNm: feature(f, radius) * a,
      change: isPlain(designStructure(f, d, radius)) ? Math.max(Math.abs(shift.bottom) / g.bottom, Math.abs(shift.top) / g.top) : refined(designStructure(f, d, radius), ends, M2 + 3, kernel)
    };
    if (!widest || candidate.gapMidgap > widest.gapMidgap) widest = candidate;
    if (isPlain(candidate.structure)) break;
  }
  return { ...f, candidate: widest, largestFeatureNm };
}
function designTrust(best, M2) {
  const model = {
    id: "design-2d",
    label: "Model",
    value: null,
    display: "2D",
    level: "info",
    detail: "rods and holes are infinitely tall. In a thin sheet the gap sits at higher frequencies: use the lattice constant as a starting point there"
  };
  if (!best) return [model];
  return [
    fillFactorRow(best.structure),
    {
      id: "design-conv",
      label: isPlain(best.structure) ? "Gap edges, scan to final" : `Gap edges, M = ${M2} against ${M2 + 3}`,
      value: best.change,
      display: best.change.toExponential(1),
      level: level(best.change, 1e-3, 0.01),
      detail: `largest relative change of the best crystal's gap edges from ${(2 * (isPlain(best.structure) ? SCAN_M : M2) + 1) ** 2} to ${(2 * (isPlain(best.structure) ? M2 : M2 + 3) + 1) ** 2} plane waves; green below 1e-3, amber below 1e-2`
    },
    { id: "design-zone", label: "Gap over the whole zone", value: 0, display: "holds", level: "green", detail: "the band edges of every crystal listed were searched over the whole zone; gaps under 1 % are left out" },
    model
  ];
}
function solveDesign(state, scan, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const d = designSpec(state);
  const M2 = designM(state);
  const families = DESIGN_FAMILIES.map((_, family) => {
    const outcome = item(`f${family}`, () => designFamily(family, scan.columns[family], state, kernel));
    opts.onProgress?.({ family, outcome });
    return outcome;
  }).sort((a, b) => (b.candidate?.gapMidgap ?? 0) - (a.candidate?.gapMidgap ?? 0));
  const body = { kind: "design", request: { ...d, M: M2 }, engineVersion: ENGINE_VERSION, kernel: kernel.name, families, trust: designTrust(families[0].candidate, M2) };
  return { ...body, hash: hashOf(body) };
}

// ../../packages/engine/src/complex-levels.ts
var add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
var sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
var mul3 = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
var conj = (a) => [a[0], -a[1]];
var size = (a) => Math.hypot(a[0], a[1]);
var over = (a, b) => {
  const q2 = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / q2, (a[1] * b[0] - a[0] * b[1]) / q2];
};
var complexRoot = ([re, im]) => {
  const r = Math.hypot(re, im);
  return [Math.sqrt(Math.max(0, (r + re) / 2)), Math.sign(im || 1) * Math.sqrt(Math.max(0, (r - re) / 2))];
};
var MOST2 = 60;
function eigenvalues(from) {
  const A = from.map((row) => [...row]);
  const n = A.length;
  const whole = Math.max(...A.map((row) => Math.max(...row.map(size))), Number.MIN_VALUE);
  for (let k = 1; k < n - 1; k++) {
    let p = k;
    for (let i = k; i < n; i++) if (size(A[i][k - 1]) > size(A[p][k - 1])) p = i;
    if (size(A[p][k - 1]) === 0) continue;
    [A[k], A[p]] = [A[p], A[k]];
    for (const row of A) [row[k], row[p]] = [row[p], row[k]];
    for (let i = k + 1; i < n; i++) {
      const f = over(A[i][k - 1], A[k][k - 1]);
      for (let j = k - 1; j < n; j++) A[i][j] = sub2(A[i][j], mul3(f, A[k][j]));
      for (let j = 0; j < n; j++) A[j][k] = add2(A[j][k], mul3(f, A[j][i]));
    }
  }
  const found = [];
  for (let end = n - 1, steps = 0; end >= 0; ) {
    let low = end;
    while (low > 0 && size(A[low][low - 1]) > 1e-15 * (size(A[low][low]) + size(A[low - 1][low - 1]) || whole)) low--;
    if (low === end) {
      found.push(A[end][end]);
      end--;
      steps = 0;
      continue;
    }
    if (++steps > MOST2) throw new Error("the levels with their losses did not settle");
    const [a, b, c2, d] = [A[end - 1][end - 1], A[end - 1][end], A[end][end - 1], A[end][end]];
    const half2 = [(a[0] - d[0]) / 2, (a[1] - d[1]) / 2];
    const root2 = complexRoot(add2(mul3(half2, half2), mul3(b, c2)));
    const [one, two] = [add2(half2, root2), sub2(half2, root2)];
    const mu = steps % 10 === 0 ? add2(d, [size(c2), 0]) : add2(d, size(one) < size(two) ? one : two);
    for (let i = low; i <= end; i++) A[i][i] = sub2(A[i][i], mu);
    const turns = [];
    for (let k = low; k < end; k++) {
      const r = Math.hypot(size(A[k][k]), size(A[k + 1][k]));
      const [g, s] = r === 0 ? [[1, 0], [0, 0]] : [[A[k][k][0] / r, A[k][k][1] / r], [A[k + 1][k][0] / r, A[k + 1][k][1] / r]];
      turns.push([g, s]);
      for (let j = k; j <= end; j++) [A[k][j], A[k + 1][j]] = [add2(mul3(conj(g), A[k][j]), mul3(conj(s), A[k + 1][j])), sub2(mul3(g, A[k + 1][j]), mul3(s, A[k][j]))];
    }
    turns.forEach(([g, s], t) => {
      const k = low + t;
      for (let i = low; i <= Math.min(end, k + 1); i++) [A[i][k], A[i][k + 1]] = [add2(mul3(A[i][k], g), mul3(A[i][k + 1], s)), sub2(mul3(A[i][k + 1], conj(g)), mul3(A[i][k], conj(s)))];
    });
    for (let i = low; i <= end; i++) A[i][i] = add2(A[i][i], mu);
  }
  return found;
}
function solveAt(A, mu, b) {
  const n = b.length;
  const M2 = A.map((row, i) => [...row.map((v, j) => i === j ? sub2(v, mu) : v), b[i]]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k; i < n; i++) if (size(M2[i][k]) > size(M2[p][k])) p = i;
    [M2[k], M2[p]] = [M2[p], M2[k]];
    if (size(M2[k][k]) === 0) M2[k][k] = [Number.EPSILON, 0];
    for (let i = k + 1; i < n; i++) {
      const f = over(M2[i][k], M2[k][k]);
      for (let j = k; j <= n; j++) M2[i][j] = sub2(M2[i][j], mul3(f, M2[k][j]));
    }
  }
  const x = Array.from({ length: n }, () => [0, 0]);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M2[i][n];
    for (let j = i + 1; j < n; j++) sum = sub2(sum, mul3(M2[i][j], x[j]));
    x[i] = over(sum, M2[i][i]);
  }
  return x;
}
function complexLevels(levels, loss) {
  const n = levels.length;
  const A = levels.map((value, i) => levels.map((_, j) => [i === j ? value : 0, -loss[i * n + j]]));
  return eigenvalues(A).sort((a, b) => a[0] - b[0]).map((value, which) => {
    const at = [value[0] + 1e-9 * (size(value) || 1), value[1]];
    let x = levels.map((_, i) => [1 + (i * 7 + which * 3) % 11 / 11, 0]);
    for (let step = 0; step < 3; step++) {
      x = solveAt(A, at, x);
      const length = Math.hypot(...x.map(size));
      x = x.map((v) => [v[0] / length, v[1] / length]);
    }
    const square = x.reduce((sum, v) => add2(sum, mul3(v, v)), [0, 0]);
    const turn2 = -Math.atan2(square[1], square[0]) / 2;
    x = x.map((v) => mul3(v, [Math.cos(turn2), Math.sin(turn2)]));
    return { value, re: Float64Array.from(x, (v) => v[0]), im: Float64Array.from(x, (v) => v[1]) };
  });
}

// ../../packages/engine/src/guide.ts
var TAU7 = 2 * Math.PI;
var TE_GUIDE_POINTS = 26;
var ACROSS = 13;
var K_STEP2 = 1e-5;
var GAPS = { flat: 3, sheet: 2 };
var HALF2 = 3.5;
var guideM = (M2, sheet) => sheet ? Math.min(Math.max(M2 - 4, 2), 4) : Math.min(Math.max(M2 - 3, 3), 5);
var heightOf = (d) => d.width === void 0 ? d.size : d.size - 2 * (1 - d.width);
var rowsMoved = (d) => d.width !== void 0 || d.shift1 !== void 0 || d.shift2 !== void 0;
var towards = (d, n) => {
  const own = (row) => (row === 1 ? d.shift1 : row === 2 ? d.shift2 : void 0) ?? 0;
  return n > d.size / 2 ? -own(d.size - n) : own(n);
};
var rowPlace = (d, n, row) => n < 0 ? -rowPlace(d, -n, row) : n === 0 ? 0 : (n - 1 + (d.width ?? 1)) * row - towards(d, n);
function movedNormals(c2, d, height, turns) {
  const [across, row] = lattice(c2.lattice).a2;
  const L = d.size;
  const [nx, ny] = [64, 32 * L];
  const move = 0.5 * (L - height) * row;
  const ys = Array.from({ length: ny }, (_, i) => (i + 0.5) * 0.5 * height * row / ny);
  const field = ys.map((y0) => Array.from({ length: nx }, (_, j) => {
    const y = Math.max(y0 + move, 0);
    const n = Math.round(y / row);
    const rods = [-1, 0, 1].flatMap((dn) => [-1, 0, 1].map((dm) => {
      const v = y - (n + dn) * row + towards(d, n + dn);
      const x = j / nx - (n + dn) * across;
      const u = x - Math.round(x) - dm;
      return { u, v, d: u * u + v * v };
    }));
    const least = Math.min(...rods.map((r) => r.d));
    const near2 = rods.filter((r) => r.d < least * (1 + 1e-9) + 1e-12);
    const mean2 = (f) => near2.reduce((t, r) => t + (r.d < 1e-12 ? 0 : 0.5 * f(r) / r.d), 0) / near2.length;
    return [mean2(({ u, v }) => u * u - v * v), mean2(({ u, v }) => 2 * u * v)];
  }));
  const lines = /* @__PURE__ */ new Map();
  const line = (dm) => {
    let out = lines.get(dm);
    if (!out) lines.set(dm, out = [0, 1].map((o) => Float64Array.from(field, (at) => at.reduce((t, v, j) => t + v[o] * (o ? Math.sin : Math.cos)(TAU7 * dm * j / nx), 0) / nx)));
    return out;
  };
  const table = (o) => {
    const known = /* @__PURE__ */ new Map();
    return (dm, dl) => {
      const key = dm * 65536 + dl;
      let v = known.get(key);
      if (v === void 0) {
        const [f, g] = [line(dm)[o], turns(dm, dl)];
        v = 0;
        for (let i = 0; i < ny; i++) v += f[i] * (o ? -Math.sin(g * ys[i]) : Math.cos(g * ys[i]));
        known.set(key, v /= ny);
      }
      return v;
    };
  };
  return { cos: table(0), sin: table(1) };
}
function kappaInverse(x, y, mixed, kernel) {
  const [nx, ny] = [x.n, y.n];
  const size2 = nx + ny;
  const full = new Float64Array(size2 * size2);
  const rowsOf2 = (a, rows, cols) => Array.from({ length: rows }, (_, i) => a.subarray(i * cols, (i + 1) * cols));
  const deltas = [x, y].map((p, w) => {
    const m = p.n;
    const inverse2 = invertSpd(p.inv, m, kernel);
    const delta = p.eps.map((v, i) => v - inverse2[i]);
    const at = w * nx;
    const t = timesRows(delta, m, m, rowsOf2(p.cos, m, m), kernel);
    for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) {
      const v = 0.25 * (p.eps[i * m + j] + inverse2[i * m + j] + p.eps[j * m + i] + inverse2[j * m + i]) + (w ? 0.5 : -0.5) * (t[i * m + j] + t[j * m + i]);
      full[(at + i) * size2 + at + j] = full[(at + j) * size2 + at + i] = v;
    }
    return delta;
  });
  const turned = Float64Array.from({ length: nx * ny }, (_, o) => mixed[o % nx * ny + Math.floor(o / nx)]);
  const left = timesRows(deltas[0], nx, nx, rowsOf2(turned, ny, nx), kernel);
  const right = timesRows(deltas[1], ny, ny, rowsOf2(mixed, nx, ny), kernel);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) full[i * size2 + nx + j] = full[(nx + j) * size2 + i] = -0.5 * (left[j * nx + i] + right[i * ny + j]);
  return invertSpd(full, size2, kernel);
}
function kappaOf(x, y, mixed, n, kernel) {
  const [nx, ny] = [x.n, y.n];
  const size2 = nx + ny;
  const k = kappaInverse(x, y, mixed, kernel);
  const pick2 = (r, nr, c2, nc) => {
    const out = new Float64Array(n * n);
    for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) out[i * n + j] = 0.5 * (k[(r + i) * size2 + c2 + j] + k[(c2 + j) * size2 + r + i]);
    return out;
  };
  return { xx: pick2(0, nx, 0, nx), yy: pick2(nx, ny, nx, ny), xy: pick2(0, nx, nx, ny) };
}
function etaOf2(p, n) {
  const inverse2 = invertSpd(p.eps, p.n);
  const out = new Float64Array(n * n);
  for (let i = 0; i < p.n; i++) for (let j = 0; j < p.n; j++) out[i * n + j] = inverse2[i * p.n + j];
  return out;
}
var guideIndex = (d) => d.thickness === void 0 ? 1 : Math.sqrt(d.cladding ?? d.below ?? 1);
function guideStrip(s, d, M2, kernel, inPhaseOnly = false) {
  if (guideIndex(d) === 1) return stripOf(s, d, M2, kernel, inPhaseOnly);
  const { structure, n } = inUnits(s, d);
  const strip = { ...stripOf(structure, d, M2, kernel, inPhaseOnly), index: n };
  if (d.below === void 0) return strip;
  return { ...strip, glass: { top: 1 / d.below, depth: d.etch ?? 0, under: d.etch === void 0 ? null : stripOf(etchedInto(structure), d, M2, kernel, inPhaseOnly) } };
}
function stripOf(s, d, M2, kernel, inPhaseOnly) {
  const L = d.size;
  const height = heightOf(d);
  const lat = lattice(s.lattice);
  const [shift, row] = lat.a2;
  const sheet = d.thickness !== void 0;
  const reach2 = (2 * M2 + 1) * Math.sqrt(TAU7 * TAU7 / lat.area / Math.PI) * (1 + 1e-9);
  const mMax = Math.floor(reach2 / TAU7);
  const disk = (radius, g) => radius === 0 ? 0 : g < 1e-9 ? Math.PI * radius * radius / lat.area : TAU7 * radius * besselJ1(g * radius) / g / lat.area;
  const R = Math.ceil(Math.max(mMax, reach2 / TAU7 * row + shift * mMax) + 1);
  const side = 4 * R + 1;
  const normals = normalTables(s, lat, R);
  const qy = (m, l) => TAU7 * (l - shift * m) / row;
  const step = !rowsMoved(d) ? (m, l) => qy(m, l / L) : (m, l) => TAU7 * (l - shift * L * m) / (height * row);
  const series = (vIn, vOut, own, other, steps) => {
    const known = /* @__PURE__ */ new Map();
    return (dm, dl) => {
      const key = dm * 65536 + dl;
      let v = known.get(key);
      if (v === void 0) {
        const g = Math.hypot(TAU7 * dm, steps === 1 ? qy(dm, dl) : step(dm, dl));
        v = (g < 1e-9 ? vOut : 0) + (vIn - vOut) * (own(dm, dl) * disk(s.radius, g) + other * disk(d.radius, g));
        known.set(key, v);
      }
      return v;
    };
  };
  const normal = (t, steps) => (dm, dl) => dl % steps === 0 ? t[(dm + 2 * R) * side + dl / steps + 2 * R] : 0;
  const tables = (steps, own, other) => ({
    eps: series(s.epsIn, s.epsOut, own, other, steps),
    inv: series(1 / s.epsIn, 1 / s.epsOut, own, other, steps),
    cos: normal(normals[0], steps),
    sin: normal(normals[1], steps)
  });
  const rows = Array.from({ length: (L - 1) / 2 }, (_, i) => i + 1);
  const moved = !rowsMoved(d) ? null : {
    ...tables(L, (dm, dl) => rows.reduce((t, n) => t + 2 * Math.cos(TAU7 * dm * shift * n + step(dm, dl) * rowPlace(d, n, row)), 0) / height, 1 / height),
    ...movedNormals(s, d, height, step)
  };
  const phases = (inPhaseOnly ? [0] : [0, 0.5]).map((phase2) => {
    const waves = [];
    const own = [];
    for (let m = -mMax; m <= mMax; m++) {
      const span = Math.sqrt(Math.max(0, reach2 * reach2 - (TAU7 * m) ** 2)) * row / TAU7;
      for (let l = Math.ceil(L * shift * m - height * span - phase2); l <= Math.floor(L * shift * m + height * span - phase2); l++) {
        const image2 = Math.round(2 * shift * L * m - 2 * phase2) - l;
        if (l >= image2) (l === image2 ? own : waves).push({ m, l, x: TAU7 * m, y: l === image2 ? 0 : step(m, l + phase2) });
      }
    }
    const pairs = waves.length;
    waves.push(...own);
    const n = waves.length;
    const image = waves.map((w) => Math.round(2 * shift * L * w.m - 2 * phase2) - w.l);
    const T2 = moved ?? tables(L, (_, dl) => (dl % L === 0 ? 1 : 0) - 1 / L, 1 / L);
    const f = (i) => i < pairs ? 1 : Math.SQRT1_2;
    const matrix = (t, sign, rows2, cols) => {
      const out = new Float64Array(rows2 * cols);
      for (let i = 0; i < rows2; i++) for (let j = 0; j < cols; j++) {
        const dm = waves[i].m - waves[j].m;
        out[i * cols + j] = f(i) * f(j) * (t(dm, waves[i].l - waves[j].l) + sign * t(dm, waves[i].l - image[j]));
      }
      return out;
    };
    const part = (sign) => {
      const size2 = sign > 0 ? n : pairs;
      return { n: size2, eps: matrix(T2.eps, sign, size2, size2), inv: matrix(T2.inv, sign, size2, size2), cos: matrix(T2.cos, sign, size2, size2) };
    };
    const [sum, difference] = [part(1), part(-1)];
    return {
      even: { waves, kappa: kappaOf(difference, sum, matrix(T2.sin, 1, pairs, n), n, kernel), eta: sheet ? etaOf2(difference, n) : null, only: waves.map((_, i) => i < pairs ? null : "s") },
      odd: { waves, kappa: kappaOf(sum, difference, matrix(T2.sin, -1, n, pairs), n, kernel), eta: sheet ? etaOf2(sum, n) : null, only: waves.map((_, i) => i < pairs ? null : "p") }
    };
  });
  const T = tables(1, () => 1, 0);
  const crystal = Array.from({ length: ACROSS }, (_, a) => {
    const across = a / (2 * (ACROSS - 1));
    const waves = [];
    for (let m = -mMax; m <= mMax; m++) {
      const span = Math.sqrt(Math.max(0, reach2 * reach2 - (TAU7 * m) ** 2)) * row / TAU7;
      for (let l = Math.ceil(shift * m - span - across); l <= Math.floor(shift * m + span - across); l++) waves.push({ m, l, x: TAU7 * m, y: qy(m, l + across) });
    }
    const n = waves.length;
    const matrix = (t) => Float64Array.from({ length: n * n }, (_2, o) => {
      const [p, q2] = [waves[Math.floor(o / n)], waves[o % n]];
      return t(p.m - q2.m, p.l - q2.l);
    });
    const all = { n, eps: matrix(T.eps), inv: matrix(T.inv), cos: matrix(T.cos) };
    return { across, block: { waves, kappa: kappaOf(all, all, matrix(T.sin), n, kernel), eta: sheet ? etaOf2(all, n) : null, only: waves.map(() => null) } };
  });
  return { s, d, M: M2, row, shift, phases, crystal, average: s.epsOut + (s.epsIn - s.epsOut) * disk(s.radius, 0), index: 1, glass: null };
}
var asBlock = (b) => ({ ...b, modes: [], mix: new Float64Array(0) });
function matrixAt(g, pick2, k, rule, kernel) {
  const b = pick2(g);
  const n = b.waves.length;
  if (g.d.thickness !== void 0) {
    const [h2, high, { glass: glass2 }] = [g.d.thickness, Math.max(g.s.epsIn, g.s.epsOut), g];
    const of = (block2) => ({
      waves: [block2.waves],
      rows: 0,
      kappa: [[block2.kappa, block2.kappa]],
      eta: [[block2.eta, block2.eta]],
      only: [block2.only],
      leaves: 0,
      thickness: h2,
      average: g.average,
      high,
      ...glass2 ? { functionsAt: (Q, at) => {
        const f = functionsOnBelow(g.average, high, glass2.top, h2, Q, at, glass2.depth, "few", kernel);
        return { s: asBlock(f.s), p: asBlock(f.p) };
      } } : {}
    });
    const strip = of(b);
    const l = layoutAt(strip, TAU7 * k, TAU7 * rule, kernel);
    const A2 = ownSheetModes(strip, l, 0, 0, kernel);
    if (glass2?.under) {
      const more = ownSheetModes(of(pick2(glass2.under)), layerUnder(l, kernel), 0, 0, kernel);
      for (let o = 0; o < A2.length; o++) A2[o] += more[o];
    }
    return {
      A: A2,
      size: l.sets[0].size,
      coeff: (v) => Float64Array.from({ length: n }, (_, i) => midplane(l.sets[0], i, v)),
      ...glass2 ? { mirror: () => mirrorMatrix(l.sets[0]) } : {}
    };
  }
  const { xx, yy, xy } = b.kappa;
  const size2 = b.only[n - 1] === "p" ? b.only.indexOf("p") : n;
  const A = new Float64Array(size2 * size2);
  for (let i = 0; i < size2; i++) for (let j = 0; j <= i; j++) {
    const [xi, yi, xj, yj, o] = [TAU7 * k + b.waves[i].x, b.waves[i].y, TAU7 * k + b.waves[j].x, b.waves[j].y, i * n + j];
    A[i * size2 + j] = A[j * size2 + i] = yi * xx[o] * yj - yi * xy[o] * xj - xi * xy[j * n + i] * yj + xi * yy[o] * xj;
  }
  return { A, size: size2, coeff: (h2) => Float64Array.from({ length: n }, (_, i) => i < size2 ? h2[i] : 0) };
}
var omegaOf3 = (g) => (lambda) => Math.sqrt(Math.max(lambda, 0)) / TAU7 / g.index;
var lowest2 = (g, pick2, k, count, kernel, rule = k, push = 0) => {
  const { A, size: size2, mirror } = matrixAt(g, pick2, k, rule, kernel);
  if (push > 0) mirror().forEach((v, o) => {
    A[o] += push * v;
  });
  return Array.from(kernel.eigvalsSym(A, size2, Math.min(count, size2)), omegaOf3(g));
};
var lowestMixed = (g, pick2, k, count, kernel) => {
  const { A, size: size2, mirror } = matrixAt(g, pick2, k, k, kernel);
  const most = Math.min(count, size2);
  const values = kernel.eigvalsSym(A, size2, most);
  const m = mirror();
  for (let o = 0; o < A.length; o++) A[o] += MIRROR_PUSH * m[o];
  const pushed = kernel.eigvalsSym(A, size2, most);
  return Array.from(values, (v, i) => ({ omega: omegaOf3(g)(v), mirror: (pushed[i] - v) / MIRROR_PUSH }));
};
var bandsAcross = (g, k, count, kernel) => g.crystal.flatMap(({ across }, a) => {
  const light = Math.hypot(k, across / g.row) / g.index;
  if (g.d.thickness !== void 0 && light < 1e-6) return [];
  const pick2 = (q2) => q2.crystal[a].block;
  if (!g.glass) return [{ light, omega: lowest2(g, pick2, k, count, kernel) }];
  for (let most = 2 * count + 2; ; most *= 2) {
    const all = lowestMixed(g, pick2, k, most, kernel);
    const omega = all.filter((m) => m.mirror > 0).map((m) => m.omega);
    if (omega.length >= count || all.length < most) return [{ light, omega: omega.slice(0, count), all: all.map((m) => m.omega) }];
  }
});
function guideGap(g, kernel) {
  const sheet = g.d.thickness !== void 0;
  const count = GAPS[sheet ? "sheet" : "flat"];
  const at = (g.s.lattice === "hex" ? [0, 1 / 3, 0.5] : [0, 0.5]).flatMap((k) => bandsAcross(g, k, count + 1, kernel));
  let best = null;
  for (let below = 1; below <= count; below++) {
    const seen = (b) => at.filter((p) => !sheet || p.omega[b] < p.light).map((p) => p.omega[b]);
    const [bottom, top] = [Math.max(...seen(below - 1)), Math.min(...seen(below))];
    if (Number.isFinite(top) && (top - bottom) / (0.5 * (top + bottom)) > 1e-3 && (!best || (top - bottom) / (top + bottom) > (best.top - best.bottom) / (best.top + best.bottom))) best = { bottom, top, below };
  }
  return best;
}
function freeOf(all, lo, hi) {
  const free = [];
  for (let n = 1; n < Math.max(...all.map((f) => f.length)); n++) {
    const [from, to] = [Math.max(...all.map((f) => f[n - 1] ?? Infinity)), Math.min(...all.map((f) => f[n] ?? Infinity))];
    const [a, b] = [Math.max(lo, from * (1 + 1e-6)), Math.min(hi, to * (1 - 1e-6))];
    if (b > a) free.push([a, b]);
  }
  return free;
}
function guideAt(g, gap, k, kernel) {
  const sheet = g.d.thickness !== void 0;
  const crystal = bandsAcross(g, k, gap.below + 1, kernel);
  const bands = [Math.max(...crystal.map((p) => p.omega[gap.below - 1])), Math.min(...crystal.map((p) => p.omega[gap.below]))];
  const light = k / g.index;
  const [lo, hi] = [bands[0] * (1 + 1e-6), Math.min(bands[1] * (1 - 1e-6), sheet ? light : Infinity)];
  const all = crystal.flatMap((p) => p.all ? [p.all] : []);
  const free = hi > lo ? all.length ? freeOf(all, lo, hi) : [[lo, hi]] : [];
  const windowOf = (omega) => free.findIndex(([a, b]) => omega > a && omega < b);
  const modes = [];
  if (free.length) {
    const top = free[free.length - 1][1];
    const under = all.length ? Math.max(...all.map((f) => f.filter((v) => v < top).length)) : gap.below;
    for (const parity of ["even", "odd"]) {
      const found = g.phases.map((_, o) => {
        let count = Math.ceil(under * g.d.size / 2) + 4;
        const pick2 = (q2) => q2.phases[o][parity];
        let list2 = lowest2(g, pick2, k, count, kernel);
        while (list2[list2.length - 1] < top && count < pick2(g).waves.length) list2 = lowest2(g, pick2, k, count *= 2, kernel);
        return list2.flatMap((omega, index) => {
          const w = windowOf(omega);
          return w < 0 ? [] : [{ omega, index, w }];
        });
      });
      if (!found[0].length) continue;
      const flat = k < 1e-9 || k > 0.5 - 1e-9;
      const beside = g.phases.map((_, o) => flat || !found[o].length ? null : lowest2(g, (q2) => q2.phases[o][parity], k - K_STEP2, found[o][found[o].length - 1].index + 1, kernel, k));
      const slope = (o, m) => {
        const near2 = beside[o];
        return near2 ? (m.omega - near2[m.index]) / K_STEP2 : 0;
      };
      const pushed = g.glass && lowest2(g, (q2) => q2.phases[0][parity], k, found[0][found[0].length - 1].index + 1, kernel, k, MIRROR_PUSH);
      const left = [...found[1] ?? []];
      for (const { omega, index, w } of found[0]) {
        const others = left.filter((m) => m.w === w);
        const other = others.length ? others.reduce((a, b) => Math.abs(b.omega - omega) < Math.abs(a.omega - omega) ? b : a) : null;
        const same2 = other && found[0].every((q2) => Math.abs(q2.omega - other.omega) >= Math.abs(omega - other.omega)) ? other : null;
        if (same2) left.splice(left.indexOf(same2), 1);
        const mean2 = same2 ? 0.5 * (omega + same2.omega) : omega;
        modes.push({
          omega: mean2,
          pull: same2 ? (same2.omega - omega) / (2 * mean2) : null,
          velocity: same2 ? 0.5 * (slope(0, { omega, index }) + slope(1, same2)) : slope(0, { omega, index }),
          even: parity === "even",
          index,
          ...pushed ? { mirror: (TAU7 * g.index) ** 2 * (pushed[index] ** 2 - omega ** 2) / MIRROR_PUSH } : {}
        });
      }
    }
  }
  modes.sort((p, q2) => p.omega - q2.omega);
  if (!all.length) return { k, bands, modes };
  const edges = [lo, ...free.flat(), hi];
  return { k, bands, taken: hi > lo ? edges.flatMap((v, i) => i % 2 === 0 && edges[i + 1] - v > 1e-5 ? [[v, edges[i + 1]]] : []) : [], modes };
}
var isTeGuide = (d) => d?.type === "guide" && d.pol === "TE";
var kAt2 = (i) => i / (2 * (TE_GUIDE_POINTS - 1));
function guideProblem(s, d) {
  const around2 = d.thickness === void 0 ? null : aroundProblem(s, d.below ?? d.cladding ?? 1, d.below === void 0 ? "around" : "below");
  if (around2) return around2;
  if (!rowsMoved(d)) return roundProblem(s);
  const things = s.epsIn < s.epsOut ? "holes" : "rods";
  if (d.radius > 0) return `A guide of changed width${d.width === void 0 ? ", or with moved rows," : ""} has its row left out; this one has ${things} in it.`;
  return roundProblem(s) ?? (d.width !== void 0 && d.width < leastGuideWidth(s) ? `At a width of ${d.width} the ${things} on both sides of the line meet. With ${things} this wide the least is ${leastGuideWidth(s)}.` : rowsMeet(s, d));
}
function rowsMeet(s, d) {
  const [across, row] = lattice(s.lattice).a2;
  const things = s.epsIn < s.epsOut ? "holes" : "rods";
  const least = 2 * s.radius + 0.05 - 1e-9;
  const at = (n) => rowPlace(d, n, row);
  if (2 * at(1) < least) return `The first row on either side has moved so far towards the line that the ${things} meet across it. Move it less${d.width === void 0 ? "" : ", or make the line wider"}.`;
  for (const [n, name2] of [[1, "first and the second row"], [2, "second and the third row"]]) {
    if (Math.hypot(across, at(n + 1) - at(n)) < Math.min(least, Math.hypot(across, row))) return `The ${things} of the ${name2} beside the line have moved so close that less than 0.05 a is left between them. Move them less.`;
  }
  return null;
}
function solveTeGuide(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const [s, d] = [state.structure, state.defect ?? DEFAULT_DEFECT];
  const problem = guideProblem(s, d);
  if (problem) throw new RangeError(problem);
  const sheet = d.thickness !== void 0;
  const M2 = guideM(state.M, sheet);
  const g = guideStrip(s, d, M2, kernel);
  const gap = guideGap(g, kernel);
  const trust = [fillFactorRow(s)];
  const points = [];
  let field = null;
  if (gap) {
    for (let i = 0; i < TE_GUIDE_POINTS; i++) {
      points.push(item(`w${i}`, () => guideAt(g, gap, kAt2(i), kernel)));
      opts.onProgress?.({ done: i + 1, total: TE_GUIDE_POINTS, point: points[i] });
    }
    trust.push(copiesRow(points, d));
    const widest = !rowsMoved(d) ? void 0 : guideCurves(points, sheet, g.index).filter((c2) => c2.even && !tmLike(c2.points[0])).sort((a, b) => b.to - b.from - (a.to - a.from))[0];
    const best = points.flatMap(({ k, bands, taken = [], modes }) => modes.filter((m) => Math.abs(m.velocity) > 5e-3 && (!widest || m.even && m.index === widest.index)).map((m) => ({ k, m, room: Math.min(m.omega - bands[0], bands[1] - m.omega, sheet ? k / g.index - m.omega : Infinity, ...taken.map(([a, b]) => Math.max(a - m.omega, m.omega - b))) }))).sort((a, b) => Number(tmLike(a.m)) - Number(tmLike(b.m)) || Number(b.m.even) - Number(a.m.even) || b.room - a.room)[0];
    if (best) {
      const { k, m } = best;
      const pick2 = (q2) => q2.phases[0][m.even ? "even" : "odd"];
      const { A, size: size2, coeff } = matrixAt(g, pick2, k, k, kernel);
      const { vectors } = kernel.eigSym(A, size2);
      field = { k, omega: m.omega, velocity: m.velocity, even: m.even, index: m.index, ...drawGuide(g, pick2(g), k, m.even, coeff(Float64Array.from({ length: size2 }, (_, i) => vectors[i * size2 + m.index]))) };
      const other = M2 > (sheet ? 2 : 4) ? M2 - 1 : M2 + 1;
      const more = guideStrip(s, d, other, kernel, true);
      const w = lowest2(more, pick2, k, m.index + 1, kernel)[m.index];
      trust.push(basisRow3(Math.abs(w / (m.omega * (1 - (m.pull ?? 0))) - 1), M2, other));
    } else trust.push(basisRow3(NaN, M2, M2 + 1));
    if (sheet) trust.push(modelRow(d));
  }
  const body = { kind: "guide", request: { structure: s, M: M2, defect: d }, engineVersion: ENGINE_VERSION, kernel: kernel.name, planeWaves: 2 * g.phases[0].even.waves.length, gap, points, field, trust };
  return { ...body, hash: hashOf({ ...body, field: field && { ...field, field: null } }) };
}
function drawGuide(g, b, k, even, c2) {
  const synth = (xs, ys2) => {
    const [re, im] = [new Float64Array(xs.length * ys2.length), new Float64Array(xs.length * ys2.length)];
    const byM = /* @__PURE__ */ new Map();
    b.waves.forEach((w, i) => {
      let t = byM.get(w.m);
      if (!t) byM.set(w.m, t = new Float64Array(ys2.length));
      const f2 = c2[i] * (w.y === 0 ? Math.SQRT1_2 : 1);
      ys2.forEach((y, j) => {
        t[j] += f2 * (even ? Math.cos(w.y * y) : Math.sin(w.y * y));
      });
    });
    for (const [m, t] of byM) xs.forEach((x, i) => {
      const [p, q2] = [Math.cos(TAU7 * (k + m) * x), Math.sin(TAU7 * (k + m) * x)];
      ys2.forEach((_, j) => {
        re[j * xs.length + i] += p * t[j];
        im[j * xs.length + i] += q2 * t[j];
      });
    });
    return { re, im };
  };
  const grid = (count, from, to) => Array.from({ length: count }, (_, i) => from + (i + 0.5) * (to - from) / count);
  const width2 = 0.5 * heightOf(g.d) * g.row;
  const ys = grid(24 * g.d.size, -width2, width2);
  const cell = synth(grid(24, 0, 1), ys);
  let [near2, all] = [0, 0];
  cell.re.forEach((v, o) => {
    const u = v * v + cell.im[o] ** 2;
    all += u;
    if (Math.abs(ys[Math.floor(o / 24)]) < 1) near2 += u;
  });
  const n = 224;
  const f = synth(grid(n, -HALF2, HALF2), grid(n, HALF2, -HALF2));
  let max = 0;
  for (let o = 0; o < f.re.length; o++) max = Math.max(max, Math.hypot(f.re[o], f.im[o]));
  return { near: near2 / all, field: { half: HALF2, n, re: Float32Array.from(f.re, (v) => v / max), im: Float32Array.from(f.im, (v) => v / max) } };
}
var tmLike = (m) => m.mirror !== void 0 && m.mirror < 0;
function guideCurves(points, sheet, refractive = 1) {
  const runs = /* @__PURE__ */ new Map();
  points.forEach(({ k, modes }, i) => modes.forEach(({ omega, velocity, even, index, mirror }) => {
    const id = `${even} ${index}`;
    const list2 = runs.get(id) ?? [];
    const before = i > 0 && points[i - 1].modes.some((m) => m.even === even && m.index === index);
    if (!before || !list2.length) list2.push([]);
    list2[list2.length - 1].push({ k, omega, velocity, ...mirror === void 0 ? {} : { mirror } });
    runs.set(id, list2);
  }));
  return [...runs].flatMap(([id, list2]) => list2.map((pts) => {
    const [even, index] = id.split(" ");
    let [from, to] = [Math.min(...pts.map((p) => p.omega)), Math.max(...pts.map((p) => p.omega))];
    const [first] = pts;
    const i = points.findIndex((p) => p.k === first.k);
    if (sheet && i > 0) {
      const k = (first.omega - first.velocity * first.k) / (1 / refractive - first.velocity);
      const step = first.k - points[i - 1].k;
      const [w, { bands, taken = [] }] = [k / refractive, points[i]];
      if (k < first.k && k >= first.k - step && w < bands[1] && w > bands[0] && !taken.some(([a, b]) => w > a && w < b)) [from, to] = [Math.min(from, w), Math.max(to, w)];
    }
    return { even: even === "true", index: Number(index), points: pts, from, to };
  })).sort((a, b) => b.points.length - a.points.length || a.points[0].omega - b.points[0].omega);
}
function slowRange(curve, index) {
  const ranges = [];
  let open = null;
  const { points } = curve;
  for (let i = 0; i + 1 < points.length; i++) {
    const [p, q2] = [points[i], points[i + 1]];
    const h2 = q2.k - p.k;
    for (let j = 0; j <= 64; j++) {
      const t = j / 64;
      const w = (1 + 2 * t) * (1 - t) ** 2 * p.omega + t * (1 - t) ** 2 * h2 * p.velocity + t * t * (3 - 2 * t) * q2.omega + t * t * (t - 1) * h2 * q2.velocity;
      const v = 6 * t * (t - 1) * (p.omega - q2.omega) / h2 + (1 - t) * (1 - 3 * t) * p.velocity + t * (3 * t - 2) * q2.velocity;
      if (Math.abs(v) * index <= 1) open = open ? [Math.min(open[0], w), Math.max(open[1], w)] : [w, w];
      else if (open) {
        ranges.push(open);
        open = null;
      }
    }
  }
  return open ?? ranges.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? null;
}
function guideNote(r) {
  const { structure: s, defect: d } = r.request;
  const sheet = d.thickness !== void 0;
  const holes = s.epsIn < s.epsOut;
  if (!r.gap) return `This crystal has no TE gap${sheet ? ` for light in a sheet ${d.thickness} a thick` : ""}, so nothing can be guided. ${holes && s.lattice === "hex" ? "Make the holes wider or the material denser." : "A hexagonal pattern of holes in a dense material has a wide one."}`;
  if (Math.abs(d.radius - s.radius) < 1e-9) return `The changed row has the crystal's own radius: nothing is changed yet.`;
  if (r.points.some((p) => p.modes.length)) return null;
  return sheet ? `No light is guided by this row below the light line${d.below === void 0 && d.cladding === void 0 ? "" : ` of the material ${d.below === void 0 ? "around" : "below"} the sheet`}. Light above it leaks out of the sheet and is not calculated.` : `No mode falls inside the gap at this ${!rowsMoved(d) ? "radius" : d.shift1 === void 0 && d.shift2 === void 0 ? "width" : "place of the rows"}. Try another one.`;
}
function copiesRow(points, d) {
  const all = points.flatMap((p) => p.modes.map((m) => m.pull));
  const both = all.filter((v2) => v2 !== null).map(Math.abs);
  if (!all.length) return { id: "guide-images", label: "Neighbouring copies", value: null, display: "no mode", level: "info", detail: "not applicable: no mode was found, so there is no frequency for the copies to shift" };
  const v = both.length ? Math.max(...both) : NaN;
  return {
    id: "guide-images",
    label: "Neighbouring copies",
    value: both.length ? v : null,
    display: both.length ? v.toExponential(1) : "not paired",
    level: both.length ? level(v, 5e-3, 0.02) : "amber",
    detail: `the row repeats every ${d.size} rows; this is how far the copies pull a frequency either way, at the worst point of the curves. The mean of both is shown, which is closer${all.length > both.length ? `, except at ${all.length - both.length} of ${all.length} points by the crystal's bands, where only one solve finds the mode` : ""}. Green below 5e-3, amber below 2e-2: use more cells` + (d.shift1 === void 0 && d.shift2 === void 0 ? "" : ". The group index feels the copies far more than the frequency does when rows have moved, because slow light reaches far into the crystal: take 9 rows for it (SPEC 3.20)")
  };
}
function basisRow3(v, M2, other) {
  const ok = Number.isFinite(v);
  return {
    id: "guide-basis",
    label: `Plane waves, M = ${Math.min(M2, other)} against ${Math.max(M2, other)}`,
    value: ok ? v : null,
    display: ok ? v.toExponential(1) : "no mode",
    level: ok ? level(v, 5e-3, 0.02) : "info",
    detail: `relative change of the drawn mode's frequency with ${other < M2 ? "fewer plane waves; what is still missing is smaller" : "more plane waves"}. Green below 5e-3, amber below 2e-2`
  };
}
function modelRow({ cladding, below, etch }) {
  const around2 = cladding !== void 0 ? `the same material above and below, \u03B5 = ${cladding}, without holes in it` : below === void 0 ? "air above and below" : `a material of \u03B5 = ${below} below${etch === void 0 ? ", without holes in it" : `, with the pattern going on ${etch}a into it`}, and air above`;
  return {
    id: "guide-sheet",
    label: "Model",
    value: null,
    display: cladding !== void 0 ? `sheet inside \u03B5 = ${cladding}` : below === void 0 ? "sheet in air" : `sheet on \u03B5 = ${below}, air above`,
    level: "info",
    detail: `${around2}, straight walls, no absorption, ${below === void 0 ? "light that is even about the middle of the sheet" : "TE-like and TM-like light together, since nothing keeps them apart"}. Only light below the light line${below === void 0 ? "" : " of the material below"} is given: above it the row's light leaks out of the sheet${below === void 0 ? "" : ", and where the crystal's TM-like bands lie it leaks into them. The height is described with few functions, which keeps this fast: against MPB, with five rows, W1's even curve is within 0.2 % and everything below the light line within 0.9 % (SPEC 3.20)"}`
  };
}

// ../../packages/engine/src/nearest.ts
var TOGETHER = 8;
function factor(a, n) {
  const f = new Float64Array(TOGETHER);
  for (let s = 0; s < n; s += TOGETHER) {
    const e = Math.min(s + TOGETHER, n);
    for (let r = s; r < e; r++) {
      const d = 1 / a[r * n + r];
      for (let i = r + 1; i < e; i++) {
        const v = a[r * n + i] * d;
        for (let j = i; j < n; j++) a[i * n + j] -= v * a[r * n + j];
      }
    }
    if (e - s < TOGETHER) return;
    const p = Array.from({ length: TOGETHER }, (_, r) => (s + r) * n);
    const [p0, p1, p2, p3, p4, p5, p6, p7] = p;
    for (let i = e; i < n; i++) {
      for (let r = 0; r < TOGETHER; r++) f[r] = a[p[r] + i] / a[p[r] + s + r];
      const [f0, f1, f2, f3, f4, f5, f6, f7] = f;
      const o = i * n;
      for (let j = i; j < n; j++) {
        a[o + j] -= f0 * a[p0 + j] + f1 * a[p1 + j] + f2 * a[p2 + j] + f3 * a[p3 + j] + f4 * a[p4 + j] + f5 * a[p5 + j] + f6 * a[p6 + j] + f7 * a[p7 + j];
      }
    }
  }
}
function solve(u, n, b) {
  for (let r = 0; r < n; r++) {
    const o = r * n;
    const v = b[r] / u[o + r];
    for (let j = r + 1; j < n; j++) b[j] -= v * u[o + j];
  }
  for (let r = n - 1; r >= 0; r--) {
    const o = r * n;
    let t = b[r];
    for (let j = r + 1; j < n; j++) t -= u[o + j] * b[j];
    b[r] = t / u[o + r];
  }
}
var dot2 = (a, b) => {
  let t = 0;
  for (let i = 0; i < a.length; i++) t += a[i] * b[i];
  return t;
};
var BLOCK = 4;
var STEPS2 = 8;
var MORE = 4;
var MOST3 = 24;
function levelsBetween(A, n, from, to, within, kernel) {
  const shift = (from + to) / 2;
  let u = A.slice();
  for (let i = 0; i < n; i++) u[i * n + i] -= shift;
  if (kernel.factor) u = kernel.factor(u, n);
  else factor(u, n);
  const basis = [];
  const add3 = (v) => {
    for (let pass = 0; pass < 2; pass++) for (const b of basis) {
      const t = dot2(b, v);
      for (let i = 0; i < n; i++) v[i] -= t * b[i];
    }
    const s = 1 / Math.sqrt(dot2(v, v));
    for (let i = 0; i < n; i++) v[i] *= s;
    basis.push(v);
    return v;
  };
  const step = (block3) => {
    let all = new Float64Array(block3.length * n);
    block3.forEach((b, i) => all.set(b, i * n));
    if (kernel.solveRows) all = kernel.solveRows(u, n, all);
    else block3.forEach((_, i) => solve(u, n, all.subarray(i * n, (i + 1) * n)));
    return block3.map((_, i) => add3(all.subarray(i * n, (i + 1) * n)));
  };
  let block2 = step(Array.from({ length: BLOCK }, (_, c2) => Float64Array.from({ length: n }, (__, i) => Math.sin((i + 1) * 12.9898 + c2 * 78.233))));
  const images = [];
  const products2 = [];
  for (let steps = STEPS2; steps <= MOST3; steps += MORE) {
    while (basis.length < BLOCK * steps) block2 = step(block2);
    const [known, m] = [images.length, basis.length];
    const fresh = timesRows(A, n, n, basis.slice(known), kernel);
    for (let i = known; i < m; i++) images.push(fresh.subarray((i - known) * n, (i - known + 1) * n));
    images.forEach((image, i) => {
      const row = products2[i] ??= [];
      for (let j = row.length; j < m; j++) row.push(dot2(image, basis[j]));
    });
    const { values, vectors } = kernel.eigSym(Float64Array.from(products2.flat()), m);
    const levels = [];
    let settled = true;
    for (let c2 = 0; c2 < m && settled; c2++) {
      const value = values[c2];
      if (value < from || value > to) continue;
      const v = new Float64Array(n);
      const rest = new Float64Array(n);
      for (let i = 0; i < m; i++) {
        const z = vectors[i * m + c2];
        const [b, image] = [basis[i], images[i]];
        for (let q2 = 0; q2 < n; q2++) {
          v[q2] += z * b[q2];
          rest[q2] += z * (image[q2] - value * b[q2]);
        }
      }
      levels.push({ value, vector: v });
      settled = Math.sqrt(dot2(rest, rest)) < within;
    }
    if (settled) return levels;
  }
  throw new Error("the levels in the gap did not settle");
}

// ../../packages/engine/src/cavity.ts
var TAU8 = 2 * Math.PI;
var ROW2 = Math.sqrt(3) / 2;
var CAVITY_ROWS = 8;
var M = 2;
var LEAVES = 0.42;
var SETTLED = 1e-4;
var NEAR = 1.5;
var HELD = 0.5;
var SAME = 0.01;
var TWINS = 5e-3;
var WALL = 0.05;
var APART = 1.3;
var WIDE = 0.4;
var SECTORS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
var PHASES = [[0, 0], [0.5, 0.5]];
var CAVITY_PIECES = SECTORS.length * PHASES.length;
var isTeCavity = (d) => d?.type === "cavity" && d.pol === "TE" && d.missing !== void 0 && d.thickness !== void 0;
function cavityHoles(s, d, rows = CAVITY_ROWS) {
  const holes = [];
  const gone = [];
  const end = ((d.missing ?? 1) - 1) / 2;
  const count = Math.max(d.moves?.length ?? 0, d.radii?.length ?? 0);
  for (let row = 1 - rows / 2; row <= rows / 2; row++) for (let m = 0; m < d.size; m++) {
    const y = row * ROW2;
    const x = m - (d.size - 1) / 2 + (row % 2 === 0 ? 0 : 0.5);
    if (row === 0 && Math.abs(x) < end + 0.1) {
      gone.push({ x, y });
      continue;
    }
    const away = Math.hypot(x, y);
    const steps = d.missing === 1 ? Math.round(away) : Math.round(Math.abs(x) - end);
    const on = d.missing === 1 ? Math.abs(away - steps) < 1e-9 && (row === 0 || Math.abs(Math.abs(y / x) - Math.sqrt(3)) < 1e-9) : row === 0;
    const at = on && steps <= count ? steps - 1 : null;
    const out = at === null ? 1 : 1 + (d.moves?.[at] ?? 0) / away;
    holes.push({ x: x * out, y: y * out, r: at === null ? s.radius : d.radii?.[at] ?? s.radius, changed: at });
  }
  return { holes, gone };
}
function cavityProblem(s, d) {
  const round2 = roundProblem(s);
  if (round2) return round2;
  if (s.lattice !== "hex") return "a cavity for TE light is solved in the hexagonal lattice only";
  if (s.epsIn >= s.epsOut) return "a cavity for TE light is solved for holes in a denser sheet, not for rods";
  const { holes, gone } = cavityHoles(s, d);
  const [W, H] = [d.size, CAVITY_ROWS * ROW2];
  const changed = holes.filter((h2) => h2.changed !== null);
  for (const a of changed) for (const b of holes) {
    if (a === b || a.r === 0 || b.r === 0) continue;
    const [x, y] = [a.x - b.x, a.y - b.y];
    const inside = Math.hypot(x, y);
    const nearest = Math.hypot(x - W * Math.round(x / W), y - H * Math.round(y / H));
    if (nearest < inside - 1e-9 && b.changed !== null && nearest < APART) return `the changed holes reach those of the next cavity, ${d.size} cells away: take more cells`;
    if (nearest < a.r + b.r + WALL) return `hole ${a.changed + 1} beside the cavity comes closer than ${WALL}a to another hole`;
  }
  for (const a of changed) if (Math.min(W - 2 * Math.abs(a.x), W) < APART && Math.abs(a.y) < 1e-9) return `the changed holes reach those of the next cavity, ${d.size} cells away: take more cells`;
  if (gone.length === 0) return "no hole is left out";
  return aroundProblem(s, d.below ?? d.cladding ?? 1, d.below === void 0 ? "around" : "below");
}
var mediumOf = (c2, d) => {
  const { structure, n } = inUnits(c2, d);
  const glass2 = d.below === void 0 || d.below === 1 ? null : { top: 1 / d.below, depth: d.etch ?? 0, under: d.etch === void 0 ? null : etchedInto(structure) };
  return { s: structure, n, glass: glass2 };
};
var NORMALS = [32, 28];
function tablesOf(s, d, count = CAVITY_ROWS) {
  const [W, H] = [d.size, count * ROW2];
  const reach2 = (2 * M + 1) * Math.sqrt(TAU8 * TAU8 / ROW2 / Math.PI) * (1 + 1e-9);
  const [tall, wide] = [W, H].map((side) => 2 * Math.ceil(reach2 * side / TAU8) + 2);
  const { holes, gone } = cavityHoles(s, d, count);
  const [eps, inv, cos, sin] = Array.from({ length: 4 }, () => new Float64Array(tall * wide));
  for (const r of new Set(holes.map((h2) => h2.r))) {
    if (r === 0) continue;
    const sum = new Float64Array(tall * wide);
    for (const h2 of holes) {
      if (h2.r !== r) continue;
      const cx = Float64Array.from({ length: tall }, (_, m) => Math.cos(TAU8 * m * h2.x / W));
      const cy = Float64Array.from({ length: wide }, (_, l) => Math.cos(TAU8 * l * h2.y / H));
      for (let m = 0; m < tall; m++) for (let l = 0; l < wide; l++) sum[m * wide + l] += cx[m] * cy[l];
    }
    for (let m = 0; m < tall; m++) for (let l = 0; l < wide; l++) {
      const g = TAU8 * Math.hypot(m / W, l / H);
      const disk = (g === 0 ? Math.PI * r * r : TAU8 * r * besselJ1(g * r) / g) / (W * H) * sum[m * wide + l];
      eps[m * wide + l] += (s.epsIn - s.epsOut) * disk;
      inv[m * wide + l] += (1 / s.epsIn - 1 / s.epsOut) * disk;
    }
  }
  eps[0] += s.epsOut;
  inv[0] += 1 / s.epsOut;
  const centres = [...holes, ...gone];
  const [nx, ny] = [NORMALS[0] * W, NORMALS[1] * count];
  const along = Array.from({ length: tall }, (_, m) => [Math.cos, Math.sin].map((f) => Float64Array.from({ length: nx }, (__, i) => f(TAU8 * m * (i + 0.5) / (2 * nx)) / nx)));
  const rows = [new Float64Array(tall * ny), new Float64Array(tall * ny)];
  for (let j = 0; j < ny; j++) {
    const y = (j + 0.5) * H / 2 / ny;
    const near2 = centres.map((p) => ({ x: p.x, v: y - p.y - H * Math.round((y - p.y) / H) })).filter(({ v }) => Math.abs(v) < APART);
    for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * W / 2 / nx;
      let [best, even, odd] = [Infinity, 0, 0];
      for (const p of near2) {
        const u = x - p.x - W * Math.round((x - p.x) / W);
        const q2 = u * u + p.v * p.v;
        if (q2 < best) [best, even, odd] = [q2, 0.5 * (u * u - p.v * p.v) / q2, u * p.v / q2];
      }
      for (let m = 0; m < tall; m++) {
        rows[0][m * ny + j] += even * along[m][0][i];
        rows[1][m * ny + j] += odd * along[m][1][i];
      }
    }
  }
  for (let l = 0; l < wide; l++) for (let j = 0; j < ny; j++) {
    const p = TAU8 * l * (j + 0.5) / (2 * ny);
    const [c2, t] = [Math.cos(p) / ny, -Math.sin(p) / ny];
    for (let m = 0; m < tall; m++) {
      cos[m * wide + l] += rows[0][m * ny + j] * c2;
      sin[m * wide + l] += rows[1][m * ny + j] * t;
    }
  }
  return { eps, inv, cos, sin, wide, W, H, reach: reach2 };
}
var mediumTables = ({ s, glass: glass2 }, d, rows) => [s, ...glass2?.under ? [glass2.under] : []].map((c2) => tablesOf(c2, d, rows));
function wavesOf({ W, H, reach: reach2 }, phase2, [sx, sy]) {
  const waves = [];
  const only = [];
  const weight = [];
  for (let m = 0; TAU8 * (m + phase2[0]) / W <= reach2; m++) for (let l = 0; ; l++) {
    const [x, y] = [TAU8 * (m + phase2[0]) / W, TAU8 * (l + phase2[1]) / H];
    if (Math.hypot(x, y) > reach2) break;
    const s = (x > 0 || sx > 0) && (y > 0 || sy > 0);
    const p = (x > 0 || sx < 0) && (y > 0 || sy < 0);
    if (!s && !p || x === 0 && y === 0) continue;
    waves.push({ x, y, m, l });
    only.push(s && p ? null : s ? "s" : "p");
    weight.push((x > 0 ? 2 : 1) * (y > 0 ? 2 : 1));
  }
  return { waves, only, weight };
}
var matrixOf = (t, phase2, waves, weight) => {
  const [dm, dl] = [2 * phase2[0], 2 * phase2[1]];
  return (table, odd, rows, cols, [a, b]) => {
    const out = new Float64Array(rows.length * cols.length);
    const at = (m, l) => table[Math.abs(m) * t.wide + Math.abs(l)] * (odd ? Math.sign(m) * Math.sign(l) : 1);
    rows.forEach((i, r) => cols.forEach((j, c2) => {
      const [w, v] = [waves[i], waves[j]];
      const [m1, m2, l1, l2] = [w.m - v.m, w.m + v.m + dm, w.l - v.l, w.l + v.l + dl];
      out[r * cols.length + c2] = 0.25 * Math.sqrt(weight[i] * weight[j]) * (at(m1, l1) + a * at(m2, l1) + b * at(m1, l2) + a * b * at(m2, l2));
    }));
    return out;
  };
};
var partsOf = ([sx, sy]) => [[sx, -sy], [-sx, sy], [-sx, -sy]];
var wavesWith = (waves, [a, b]) => waves.flatMap(({ x, y }, i) => (x > 0 || a > 0) && (y > 0 || b > 0) ? [i] : []);
function sectorOf(t, s, d, phase2, [sx, sy], leaves, kernel) {
  const { waves, only, weight } = wavesOf(t, phase2, [sx, sy]);
  const n = waves.length;
  const inPhase = phase2[0] === 0 && phase2[1] === 0;
  const all = inPhase ? [...waves, { x: 0, y: 0, m: 0, l: 0 }] : waves;
  const weights2 = inPhase ? [...weight, 1] : weight;
  const matrix = matrixOf(t, phase2, all, weights2);
  const [ofX, ofY, ofZ] = partsOf([sx, sy]);
  const [ix, iy, iz] = [ofX, ofY, ofZ].map((of) => wavesWith(all, of));
  const part = (i, signs) => ({ n: i.length, eps: matrix(t.eps, false, i, i, signs), inv: matrix(t.inv, false, i, i, signs), cos: matrix(t.cos, false, i, i, signs) });
  const k = kappaInverse(part(ix, ofX), part(iy, ofY), matrix(t.sin, true, ix, iy, ofY), kernel);
  const size2 = ix.length + iy.length;
  const pick2 = (r, rows, c2, cols) => {
    const out = new Float64Array(n * n);
    rows.forEach((i, a) => cols.forEach((j, b) => {
      if (i < n && j < n) out[i * n + j] = 0.5 * (k[(r + a) * size2 + c2 + b] + k[(c2 + b) * size2 + r + a]);
    }));
    return out;
  };
  const up = invertSpd(matrix(t.eps, false, iz, iz, ofZ), iz.length, kernel);
  const eta = new Float64Array(n * n);
  iz.forEach((i, a) => iz.forEach((j, b) => {
    if (i < n && j < n) eta[i * n + j] = up[a * iz.length + b];
  }));
  const uniform = [ix, iy].map((of, w) => {
    const at = of.indexOf(n);
    if (at < 0) return null;
    const row = (w * ix.length + at) * size2;
    const out = [new Float64Array(n), new Float64Array(n)];
    ix.forEach((j, b) => {
      if (j < n) out[0][j] = k[row + b];
    });
    iy.forEach((j, b) => {
      if (j < n) out[1][j] = k[row + ix.length + b];
    });
    return out;
  });
  const kappa = { xx: pick2(0, ix, 0, ix), yy: pick2(ix.length, iy, ix.length, iy), xy: pick2(0, ix, ix.length, iy) };
  const strip = { waves: [waves], rows: 0, kappa: [[kappa, kappa]], eta: [[eta, eta]], only: [only], leaves, thickness: d.thickness, average: averageOf(s), high: s.epsOut };
  return { strip, waves, weight, uniform };
}
var averageOf = (s) => s.epsOut + (s.epsIn - s.epsOut) * Math.PI * s.radius ** 2 / ROW2;
var GRID = 0.05;
var layerOf = (set, sector, average) => {
  const { n } = set;
  const { xy } = sector.strip.kappa[0][0];
  return { set, sector, average, yx: Float64Array.from(xy, (_, o) => xy[o % n * n + Math.floor(o / n)]) };
};
function displacement(set, v) {
  const n = set.n;
  const D = [0, 1, 2].map(() => new Float64Array(n * NQ));
  for (let i = 0; i < n; i++) {
    const { s: S, p: P } = set.functions[i];
    const [x, y] = [set.x[i], set.y[i]];
    for (let c2 = 0; c2 < S.n; c2++) for (let q2 = 0; q2 < NQ; q2++) {
      const a = v[set.at[i] + c2] * S.along[c2 * NQ + q2];
      D[0][i * NQ + q2] -= y * a;
      D[1][i * NQ + q2] += x * a;
    }
    for (let c2 = 0; c2 < P.n; c2++) for (let q2 = 0; q2 < NQ; q2++) {
      const b = v[set.at[i] + S.n + c2];
      const a = b * P.along[c2 * NQ + q2];
      D[0][i * NQ + q2] -= x * a;
      D[1][i * NQ + q2] -= y * a;
      D[2][i * NQ + q2] += b * P.up[c2 * NQ + q2];
    }
  }
  return D;
}
function insideOf({ set, sector: { strip, uniform }, yx }, v, waves, from, to) {
  const n = set.n;
  const { xx, yy, xy } = strip.kappa[0][0];
  const eta = strip.eta[0][0];
  const D = displacement(set, v);
  const E = [0, 1, 2].map(() => new Float64Array(n * NQ));
  for (const i of waves) for (let j = 0; j < n; j++) {
    const [a, b, c2, e, z] = [xx[i * n + j], xy[i * n + j], yx[i * n + j], yy[i * n + j], eta[i * n + j]];
    for (let q2 = from; q2 < to; q2++) {
      const [o, u] = [j * NQ + q2, i * NQ + q2];
      E[0][u] += a * D[0][o] + b * D[1][o];
      E[1][u] += c2 * D[0][o] + e * D[1][o];
      E[2][u] += z * D[2][o];
    }
  }
  return {
    D,
    E,
    uniform: uniform.map((row) => {
      if (!row) return null;
      const e = new Float64Array(NQ);
      for (let j = 0; j < n; j++) for (let q2 = from; q2 < to; q2++) e[q2] += row[0][j] * D[0][j * NQ + q2] + row[1][j] * D[1][j * NQ + q2];
      return e;
    })
  };
}
var fromEvenSheet = (average, h2) => (w0, g, across, along, up) => {
  const out = Math.sqrt(w0 * w0 - g * g);
  const inside = Math.sqrt(average * w0 * w0 - g * g);
  const [c2, e] = [Math.cos(inside * h2 / 2), Math.sin(inside * h2 / 2)];
  let [I, J] = [0, 0];
  for (let q2 = 0; q2 < NQ; q2++) {
    const z = ZQ[q2] * h2 / 2;
    const w = 0.5 * Math.sqrt(WQ[q2] * h2);
    I += w * Math.cos(inside * z) * across(0, q2);
    J += w * (inside * Math.cos(inside * z) * along(0, q2) - g * Math.sin(inside * z) * up(0, q2));
  }
  const both = out * (w0 * w0 * I * I / (out * out * c2 * c2 + inside * inside * e * e) + J * J / (out * out * average * average * e * e + inside * inside * c2 * c2));
  return [both / 2, both / 2];
};
function fromFilm(average, h2, top, depth, under) {
  const nodes = [{ eps: average, z: Float64Array.from(ZQ, (u) => u * h2), w: Float64Array.from(WQ, (w) => w * h2) }, ...depth > 0 ? [{ eps: under, ...nodesUnder(depth) }] : []];
  return (w0, g, across, along, up) => {
    const k2 = (eps) => eps * w0 * w0 - g * g;
    const power = [0, 0];
    for (const p of [false, true]) {
      const weigh = (eps) => p ? eps : 1;
      const start = (eps, sign) => k2(eps) > 0 ? [1, 0, 0, sign * Math.sqrt(k2(eps)) / weigh(eps)] : [1, 0, -sign * Math.sqrt(-k2(eps)) / weigh(eps), 0];
      const over2 = (eps, dz, [a, b, c2, d]) => {
        const k = Math.sqrt(Math.abs(k2(eps)));
        const real = k2(eps) > 0;
        const [C, S] = real ? [Math.cos(k * dz), Math.sin(k * dz) / k] : [Math.cosh(k * dz), Math.sinh(k * dz) / k];
        const e = weigh(eps);
        const m = -k2(eps) / e;
        return [C * a + S * e * c2, C * b + S * e * d, m * S * a + C * c2, m * S * b + C * d];
      };
      for (const side of ["glass", "above"]) {
        const eps = side === "glass" ? 1 : top;
        if (k2(eps) <= 0) continue;
        const k = Math.sqrt(k2(eps));
        const layers = side === "glass" ? [{ at: h2, eps: average, to: 0 }, ...depth > 0 ? [{ at: 0, eps: under, to: -depth }] : []] : [...depth > 0 ? [{ at: -depth, eps: under, to: 0 }] : [], { at: 0, eps: average, to: h2 }];
        const starts = [];
        let v = side === "glass" ? start(top, 1) : start(1, -1);
        for (const l of layers) {
          starts.push(v);
          v = over2(l.eps, l.to - l.at, v);
        }
        const sign = side === "glass" ? 1 : -1;
        const [dr, di] = [v[2] * weigh(eps) / k, v[3] * weigh(eps) / k];
        const incoming = ((v[0] + sign * di) ** 2 + (v[1] - sign * dr) ** 2) / 4;
        let [re, im] = [0, 0];
        layers.forEach((l, i) => {
          const layer = l.eps === average && (l.at === h2 || l.to === h2) ? 0 : 1;
          const { z, w } = nodes[layer];
          for (let q2 = 0; q2 < NQ; q2++) {
            const u = over2(l.eps, z[q2] - l.at, starts[i]);
            const f = Math.sqrt(w[q2]);
            if (!p) {
              re += f * u[0] * across(layer, q2);
              im += f * u[1] * across(layer, q2);
            } else {
              re += f * (u[2] * along(layer, q2) - g / l.eps * u[0] * up(layer, q2));
              im += f * (u[3] * along(layer, q2) - g / l.eps * u[1] * up(layer, q2));
            }
          }
        });
        power[side === "glass" ? 0 : 1] += (p ? eps : w0 * w0) * (re * re + im * im) / incoming / (8 * k);
      }
    }
    return power;
  };
}
var cavityLeaves = ({ cladding, below }, { top }) => Math.max(LEAVES, cladding === void 0 && below === void 0 ? 0 : top * Math.sqrt(cladding ?? below));
function levelsOf(t, m, d, gap, phase2, signs, rim, held2, kernel) {
  const { s, n: index, glass: glass2 } = m;
  const [bottom, top] = [gap.bottom * index, gap.top * index];
  const leaves = cavityLeaves(d, gap);
  const h2 = d.thickness;
  const average = averageOf(s);
  const sector = sectorOf(t[0], s, d, phase2, signs, leaves, kernel);
  const { waves, weight } = sector;
  const strip = !glass2 ? sector.strip : {
    ...sector.strip,
    functionsAt: (Q, g) => {
      const f = Q < leaves * TAU8 ? guidedOnBelow(average, glass2.top, h2, g, glass2.depth, kernel) : functionsOnBelow(average, s.epsOut, glass2.top, h2, Q, g, glass2.depth, "fewest", kernel);
      return { s: asBlock(f.s), p: asBlock(f.p) };
    }
  };
  const l = layoutAt(strip, 0, 0, kernel);
  const set = l.sets[0];
  const [n, size2] = [set.n, set.size];
  const A = ownSheetModes(strip, l, 0, 0, kernel);
  const layers = [layerOf(set, sector, average)];
  if (glass2?.under) {
    const below = sectorOf(t[1], glass2.under, d, phase2, signs, leaves, kernel);
    const layout = layerUnder(l, kernel);
    ownSheetModes(below.strip, layout, 0, 0, kernel).forEach((v, o) => {
      A[o] += v;
    });
    layers.push(layerOf(layout.sets[0], below, averageOf(glass2.under)));
  }
  for (let i = 0; i < size2; i++) for (let j = 0; j < i; j++) A[j * size2 + i] = A[i * size2 + j];
  const mirror = glass2 ? mirrorMatrix(set) : null;
  const radiate = glass2 ? fromFilm(average, h2, glass2.top, glass2.depth, layers[1]?.average ?? 1) : fromEvenSheet(average, h2);
  const middle = glass2 ? NQ / 2 : ZQ.reduce((b, z, i) => Math.abs(z) < Math.abs(ZQ[b]) ? i : b, 0);
  const { gone } = cavityHoles(s, d);
  const [W, H] = [t[0].W, t[0].H];
  const [nx, ny] = [Math.round(W / 2 / GRID), Math.round(H / 2 / GRID)];
  const isNear = Uint8Array.from({ length: nx * ny }, (_, o) => {
    const [x, y] = [(Math.floor(o / ny) + 0.5) * W / 2 / nx, (o % ny + 0.5) * H / 2 / ny];
    return gone.some((p) => Math.hypot(x - p.x, y - p.y) < NEAR) ? 1 : 0;
  });
  const found = levelsBetween(A, size2, (TAU8 * bottom) ** 2, (TAU8 * top) ** 2, SETTLED, kernel);
  const levels = mirror && rim ? withRim(found, { t: t[0], phase: phase2, signs, waves, weight, set, mirror, eps: s.epsOut, kernel }) : found.map(({ value, vector }) => ({ w0: Math.sqrt(value), sideways: 0, vectors: [vector] }));
  const turned = mirror ? timesRows(mirror, size2, size2, levels.flatMap((l2) => l2.vectors), kernel) : null;
  let before = 0;
  return levels.flatMap(({ w0, sideways, vectors }) => {
    const first = before;
    before += vectors.length;
    const like = turned ? vectors.reduce((all, v, i) => all + dot(v, turned.subarray((first + i) * size2, (first + i + 1) * size2)), 0) : void 0;
    if (held2 && like !== void 0 && !(like > 0)) return [];
    const [u, ...more] = vectors.map(energyOf);
    for (const other of more) other.forEach((e, i) => {
      u[i] += e;
    });
    let [most, near2, sum] = [0, 0, 0];
    for (let o = 0; o < u.length; o++) {
      most = Math.max(most, u[o]);
      sum += u[o];
      if (isNear[o]) near2 += u[o];
    }
    if (held2 && !(near2 / sum > HELD)) return [];
    const omega = w0 / TAU8;
    const powers = vectors.map((v) => powerOf(v, w0));
    const [down, up] = [0, 1].map((k) => powers.reduce((all, power) => all + power[k], 0));
    return [{
      omega: index === 1 ? omega : omega / index,
      loss: 2 * (down + up) / (w0 * w0) + sideways,
      volume: w0 * w0 / most * (omega * Math.sqrt(s.epsOut)) ** 3,
      near: near2 / sum,
      hz: Float64Array.from({ length: n }, (_, i) => midplane(set, i, vectors[0])),
      ...like === void 0 ? {} : { mirror: like, losses: { down: 2 * down / (w0 * w0), up: 2 * up / (w0 * w0), sideways } }
    }];
  });
  function energyOf(v) {
    const { D, E, uniform } = insideOf(layers[0], v, waves.map((_, i) => i), middle, middle + 1);
    const scale = 1 / Math.sqrt(WQ[middle] * h2 * W * H);
    const field = (F, [a, b], all) => onGrid(waves, weight, (i) => F[i * NQ + middle] * scale, [a, b], nx, ny, t[0]).map((f) => f + (all ? all[middle] * scale : 0));
    const [ofX, ofY] = partsOf(signs);
    const [ex, ey, dx, dy] = [field(E[0], ofX, uniform[0]), field(E[1], ofY, uniform[1]), field(D[0], ofX, null), field(D[1], ofY, null)];
    return ex.map((_, i) => ex[i] * dx[i] + ey[i] * dy[i]);
  }
  function powerOf(v, w0) {
    const out = waves.flatMap((_, i) => set.g[i] < w0 ? [i] : []);
    const inside = layers.map((layer) => insideOf(layer, v, out, 0, NQ));
    const power = [0, 0];
    const leaves2 = ([down, up]) => {
      power[0] += down;
      power[1] += up;
    };
    for (const i of out) {
      const [x, y] = [set.x[i], set.y[i]];
      const P = (at, k, q2) => inside[at].D[k][i * NQ + q2] - layers[at].average * inside[at].E[k][i * NQ + q2];
      leaves2(radiate(w0, set.g[i], (at, q2) => -y * P(at, 0, q2) + x * P(at, 1, q2), (at, q2) => x * P(at, 0, q2) + y * P(at, 1, q2), (at, q2) => P(at, 2, q2)));
    }
    for (const part of [0, 1]) if (inside[0].uniform[part]) leaves2(radiate(w0, 0, (at, q2) => -layers[at].average * inside[at].uniform[part][q2], () => 0, () => 0));
    return power;
  }
}
var RIM2 = 1.5;
var RIM_ABSORBS = 1.5;
function withRim(found, { t, phase: phase2, signs, waves, weight, set, mirror, eps, kernel }) {
  const [m, size2] = [found.length, set.size];
  if (m === 0) return [];
  const table = rimOf(t);
  const matrix = matrixOf(t, phase2, waves, weight);
  const mirrored2 = timesRows(mirror, size2, size2, found.map((l) => l.vector), kernel);
  const odd = found.map(({ vector: v }, a) => displacement(set, Float64Array.from(v, (x, i) => (x - mirrored2[a * size2 + i]) / 2)));
  const loss = new Float64Array(m * m);
  partsOf(signs).forEach((of, part) => {
    const those = wavesWith(waves, of);
    const k = those.length;
    const fields = odd.flatMap((D) => Array.from({ length: NQ }, (_, q2) => Float64Array.from(those, (i) => D[part][i * NQ + q2])));
    const kept = timesRows(matrix(table, false, those, those, of), k, k, fields, kernel);
    for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) for (let q2 = 0; q2 < NQ; q2++) loss[a * m + b] += dot(kept.subarray((a * NQ + q2) * k, (a * NQ + q2 + 1) * k), fields[b * NQ + q2]);
  });
  for (let a = 0; a < m; a++) for (let b = 0; b <= a; b++) loss[a * m + b] = loss[b * m + a] = (loss[a * m + b] + loss[b * m + a]) / 2 * (RIM_ABSORBS / eps);
  return complexLevels(found.map((l) => l.value), loss).map(({ value, re, im }) => {
    const [w0, falls] = complexRoot(value);
    const vectors = [re, im].map((c2) => {
      const v = new Float64Array(size2);
      found.forEach(({ vector }, a) => {
        for (let i = 0; i < size2; i++) v[i] += c2[a] * vector[i];
      });
      return v;
    });
    return { w0, sideways: -2 * falls / w0, vectors };
  });
}
function rimOf({ W, H, eps, wide }) {
  const inner2 = (side, count) => Float64Array.from({ length: count }, (_, m) => {
    let sum = 0;
    for (let i = 0; i < 1e3; i++) {
      const x = (i + 0.5) * side / 2e3;
      sum += Math.cos(Math.PI / 2 * Math.max(0, 1 - (side / 2 - x) / RIM2)) ** 2 * Math.cos(TAU8 * m * x / side);
    }
    return sum / 1e3;
  });
  const [across, up] = [inner2(W, eps.length / wide), inner2(H, wide)];
  const out = Float64Array.from(eps, (_, i) => -across[Math.floor(i / wide)] * up[i % wide]);
  out[0] += 1;
  return out;
}
function onGrid(waves, weight, c2, signs, nx, ny, { W, H }) {
  return sums(waves, weight, c2, signs, Float64Array.from({ length: nx }, (_, i) => (i + 0.5) * W / 2 / nx), Float64Array.from({ length: ny }, (_, j) => (j + 0.5) * H / 2 / ny));
}
function sums(waves, weight, c2, [a, b], xs, ys) {
  const [fx, fy] = [a, b].map((sign) => sign > 0 ? Math.cos : Math.sin);
  const columns = /* @__PURE__ */ new Map();
  waves.forEach((w, i) => {
    let col = columns.get(w.x);
    if (!col) columns.set(w.x, col = new Float64Array(ys.length));
    const f = c2(i) * Math.sqrt(weight[i]);
    for (let j = 0; j < ys.length; j++) col[j] += f * fy(w.y * ys[j]);
  });
  const out = new Float64Array(xs.length * ys.length);
  for (const [x, col] of columns) for (let i = 0; i < xs.length; i++) {
    const f = fx(x * xs[i]);
    for (let j = 0; j < ys.length; j++) out[i * ys.length + j] += f * col[j];
  }
  return out;
}
function cavityPieces(state, kernel) {
  const [s, d] = [state.structure, state.defect];
  if (!isTeCavity(d) || cavityProblem(s, d)) return null;
  const gap = crystalGap(s, d, M, kernel);
  if (!gap) return null;
  const medium = mediumOf(s, d);
  let tables;
  return { gap, at: (i) => levelsOf(tables ??= mediumTables(medium, d), medium, d, gap, PHASES[Math.floor(i / SECTORS.length)], SECTORS[i % SECTORS.length], true, true, kernel) };
}
var around = ({ cladding, below, etch }) => ({ ...cladding === void 0 ? {} : { cladding }, ...below === void 0 ? {} : { below }, ...etch === void 0 ? {} : { etch } });
var crystalGap = (s, d, order, kernel) => guideGap(guideStrip(s, { type: "guide", pol: "TE", radius: 0, size: 5, thickness: d.thickness, ...around(d) }, order, kernel, true), kernel);
var FIELD = { half: 3.5, n: 224 };
function drawCavity(hz, t, signs) {
  const { half: half2, n } = FIELD;
  const { waves, weight } = wavesOf(t, PHASES[0], signs);
  const at = Float64Array.from({ length: n / 2 }, (_, i) => (i + 0.5) * 2 * half2 / n);
  const quarter = sums(waves, weight, (i) => hz[i], signs, at, at);
  const most = quarter.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  const re = new Float32Array(n * n);
  for (let i = 0; i < n / 2; i++) for (let j = 0; j < n / 2; j++) {
    const v = quarter[i * n / 2 + j] / most;
    const [right, left, top, bottom] = [n / 2 + i, n / 2 - 1 - i, n / 2 - 1 - j, n / 2 + j];
    re[top * n + right] = v;
    re[top * n + left] = signs[0] * v;
    re[bottom * n + right] = signs[1] * v;
    re[bottom * n + left] = signs[0] * signs[1] * v;
  }
  return { half: half2, n, re, im: new Float32Array(n * n) };
}
var mean = (a, b) => (a + b) / 2;
var meanLosses = (a, b) => a && b ? { losses: { down: mean(a.down, b.down), up: mean(a.up, b.up), sideways: mean(a.sideways, b.sideways) } } : {};
var twins = (a, b) => a[0] * a[1] === b[0] * b[1];
function solveTeCavity(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const item = opts.item ?? direct;
  const [s, d] = [state.structure, state.defect];
  if (!isTeCavity(d)) throw new RangeError("not a cavity for TE light");
  const problem = cavityProblem(s, d);
  if (problem) throw new RangeError(problem);
  const work = cavityPieces(state, kernel);
  const box = { W: d.size, H: CAVITY_ROWS * ROW2, reach: (2 * M + 1) * Math.sqrt(TAU8 * TAU8 / ROW2 / Math.PI) * (1 + 1e-9) };
  const modes = [];
  let unpaired = 0;
  const trust = [fillFactorRow(s)];
  if (work) {
    const pieces = Array.from({ length: CAVITY_PIECES }, (_, i) => {
      const held2 = item(`c${i}`, () => work.at(i));
      opts.onProgress?.({ done: i + 1, total: CAVITY_PIECES, omegas: held2.map((l) => l.omega) });
      return held2;
    });
    const found = [];
    SECTORS.forEach((signs, k) => {
      const [a, b] = [pieces[k], [...pieces[SECTORS.length + k]]];
      const pairs = a.flatMap((p, i) => b.map((q2, j) => ({ i, j, off: Math.abs(q2.omega / p.omega - 1) }))).filter((p) => p.off < SAME).sort((p, q2) => p.off - q2.off);
      const [first, second] = [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()];
      for (const { i, j } of pairs) {
        if (first.has(i) || second.has(j)) continue;
        first.add(i);
        second.add(j);
        const [p, q2] = [a[i], b[j]];
        found.push({
          omega: mean(p.omega, q2.omega),
          omegas: [p.omega, q2.omega],
          Q: 1 / mean(p.loss, q2.loss),
          qs: [1 / p.loss, 1 / q2.loss],
          volume: mean(p.volume, q2.volume),
          near: mean(p.near, q2.near),
          ...meanLosses(p.losses, q2.losses),
          signs,
          field: drawCavity(p.hz, box, signs)
        });
      }
      unpaired += a.length + b.length - 2 * first.size;
    });
    found.sort((p, q2) => p.omega - q2.omega);
    while (found.length > 0) {
      const p = found.shift();
      const at = d.missing === 1 ? found.findIndex((q3) => q3.omega / p.omega - 1 < TWINS && q3.signs !== p.signs && twins(p.signs, q3.signs)) : -1;
      if (at < 0) {
        modes.push({ ...p, degeneracy: 1, inPhase: [[p.omegas[0], p.qs[0]]] });
        continue;
      }
      const [q2] = found.splice(at, 1);
      const both = [0, 1].map((k) => 2 / (1 / p.qs[k] + 1 / q2.qs[k]));
      modes.push({
        ...p,
        omega: mean(p.omega, q2.omega),
        omegas: [mean(p.omegas[0], q2.omegas[0]), mean(p.omegas[1], q2.omegas[1])],
        Q: 2 / (1 / p.Q + 1 / q2.Q),
        qs: both,
        volume: mean(p.volume, q2.volume),
        near: mean(p.near, q2.near),
        ...meanLosses(p.losses, q2.losses),
        degeneracy: 2,
        inPhase: [p, q2].map((m) => [m.omegas[0], m.qs[0]])
      });
    }
    const best = bestMode(modes);
    if (best) trust.push(copiesRow2(best), lossRow(best), ...best.losses ? [sidewaysRow(best.losses)] : []);
    trust.push(basisRow4(work.gap, crystalGap(s, d, M + 1, kernel)));
  }
  trust.push(modelRow2(s, d));
  const request = { structure: s, M, defect: d };
  const body = { kind: "cavity", request, engineVersion: ENGINE_VERSION, kernel: kernel.name, planeWaves: Math.round((2 * M + 1) ** 2 * d.size * CAVITY_ROWS), gap: work?.gap ?? null, modes, unpaired, trust };
  return { ...body, hash: hashOf({ ...body, modes: modes.map((m) => ({ ...m, field: null })) }) };
}
var bestMode = (modes) => modes.reduce((b, m) => !b || m.Q > b.Q ? m : b, null);
var percent = (v) => v < 5e-5 ? "below 0.01 %" : `${(100 * v).toFixed(2)} %`;
var showQ = (q2) => Number(q2.toPrecision(q2 < 100 ? 2 : 3)).toLocaleString("en-US", { maximumFractionDigits: 0 });
function copiesRow2({ omegas: [a, b] }) {
  const v = Math.abs(a - b) / (a + b);
  return {
    id: "cavity-images",
    label: "Neighbouring copies",
    value: v,
    display: `\xB1 ${percent(v)}`,
    level: level(v, 2e-3, 0.01),
    detail: "the cavity is repeated in the calculation: how far the best mode's frequency moves when the copies are in phase and in opposite phase; more cells between them make it smaller"
  };
}
function lossRow({ qs: [a, b] }) {
  const v = Math.abs(a - b) / (a + b);
  return {
    id: "cavity-loss",
    label: "Q at the two phases",
    value: v,
    display: `${showQ(a)} and ${showQ(b)}`,
    level: level(v, 0.3, 0.6),
    detail: "the copies radiate together, so Q depends on the phase between them; the Q given is that of the mean loss. The closer the two, the better it stands for one cavity"
  };
}
function basisRow4(a, b) {
  const v = b ? Math.max(Math.abs(a.bottom / b.bottom - 1), Math.abs(a.top / b.top - 1)) : NaN;
  return {
    id: "cavity-basis",
    label: `Plane waves, M = ${M} against ${M + 1}`,
    value: Number.isFinite(v) ? v : null,
    display: Number.isFinite(v) ? percent(v) : "no gap",
    level: level(v, 0.01, 0.02),
    detail: "how far the edges of the crystal's gap move with more plane waves; the cavity's frequencies move about as far"
  };
}
function sidewaysRow({ down, up, sideways }) {
  const v = sideways / (down + up + sideways);
  return {
    id: "cavity-sideways",
    label: "Light lost within the sheet",
    value: v,
    display: `${Math.round(100 * v)} % of the loss`,
    level: level(v, 0.2, 0.7),
    detail: "on glass a little of the light turns into TM-like light, which the crystal does not hold, and runs off between the holes. It is absorbed near the edge of the calculated piece; how much is known to about a third, the rest of the loss far better"
  };
}
function modelRow2(s, { cladding, below, etch }) {
  const wide = s.radius >= WIDE;
  const sheet = cladding !== void 0 ? `sheet inside \u03B5 = ${cladding}` : below === void 0 ? "sheet in air" : `sheet on \u03B5 = ${below}, air above`;
  const sides = cladding !== void 0 ? `the same material above and below, \u03B5 = ${cladding}, without holes in it` : below === void 0 ? "air above and below" : `a material of \u03B5 = ${below} below${etch === void 0 ? ", without holes in it" : `, with the holes going on ${etch}a into it`}, and air above`;
  const rest = below === void 0 ? "light that is even about the middle of the sheet. Q counts what leaves up and down; a crystal of a few rows also loses light at its sides, and a made cavity loses more" : "modes that are mostly TE-like. Q counts what leaves up, down and as TM-like light within the sheet; a crystal of a few rows also loses TE-like light at its sides, and a made cavity loses more";
  return {
    id: "cavity-model",
    label: "Model",
    value: null,
    display: wide ? "wide holes: Q not checked" : sheet,
    level: wide ? "amber" : "info",
    detail: `${wide ? `for holes of ${WIDE}a or more the quality factor is not checked and can be a third off; ` : ""}${sides}, straight walls, no absorption, no roughness, ${rest}`
  };
}

// ../../packages/engine/src/leaky.ts
var TAU9 = 2 * Math.PI;
var LEAKY_DIRECTIONS = { square: ["X", "M"], hex: ["M", "K"] };
function leakySheet(c2, thickness, M2) {
  const e = inverseEpsilon(c2, M2);
  const { xx, yy, xy } = teMatrices(e);
  const { n } = e;
  const kappa = new Float64Array(4 * n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      kappa[i * 2 * n + j] = xx[i * n + j];
      kappa[(n + i) * 2 * n + n + j] = yy[i * n + j];
      kappa[i * 2 * n + n + j] = xy[i * n + j];
      kappa[(n + j) * 2 * n + i] = xy[i * n + j];
    }
  }
  return { n, M: M2, thickness, eps: invertSpd(kappa, 2 * n), eta: e.eta, average: e.epsilon[0], epsMax: Math.max(c2.epsIn, c2.epsOut), ...gVectors(lattice(c2.lattice), M2), lattice: c2.lattice };
}
function lineOf(sheet, direction, pol, at) {
  const { u, image } = mirrorOf(sheet, direction);
  const waves = [];
  const even = pol === "p";
  image.forEach((b, a) => {
    if (b === a) waves.push({ a, b, l: even, sign: 0 });
    else if (a < b) waves.push({ a, b, l: true, sign: even ? 1 : -1 }, { a, b, l: false, sign: even ? -1 : 1 });
  });
  const along = Float64Array.from(waves, (w) => sheet.gx[w.a] * u[0] + sheet.gy[w.a] * u[1]);
  const g2 = Float64Array.from(waves, (w) => sheet.gx[w.a] ** 2 + sheet.gy[w.a] ** 2);
  return { sheet, pol, u, waves, along, g2, ..."k" in at ? { k: at.k, sin: 0 } : { k: null, sin: at.sin } };
}
function layerAt({ sheet, waves, u }, k) {
  const { n: N, eps, eta, gx, gy } = sheet;
  const n = waves.length;
  const dir = (G, l) => {
    const [x, y] = [gx[G] + k * u[0], gy[G] + k * u[1]];
    const g = Math.hypot(x, y);
    const [c2, s] = g < 1e-12 ? u : [x / g, y / g];
    return l ? [c2, s] : [-s, c2];
  };
  const size2 = (G) => Math.hypot(gx[G] + k * u[0], gy[G] + k * u[1]);
  const [e, up, g2] = [new Float64Array(n * n), new Float64Array(n * n), Float64Array.from(waves, (w) => size2(w.a) ** 2)];
  const first = waves.map((w) => dir(w.a, w.l));
  const second = waves.map((w) => w.sign ? dir(w.b, w.l) : first[0]);
  const root2 = Math.SQRT1_2;
  for (let i = 0; i < n; i++) {
    const p = waves[i];
    const [px, py] = first[i];
    const outer = p.sign ? 1 : root2;
    for (let j = 0; j <= i; j++) {
      const q2 = waves[j];
      const part = (G, [x, y]) => px * (eps[p.a * 2 * N + G] * x + eps[p.a * 2 * N + N + G] * y) + py * (eps[(N + p.a) * 2 * N + G] * x + eps[(N + p.a) * 2 * N + N + G] * y);
      const inner2 = q2.sign ? 1 : Math.SQRT2;
      const v = outer * inner2 * (part(q2.a, first[j]) + (q2.sign ? q2.sign * part(q2.b, second[j]) : 0));
      e[i * n + j] = e[j * n + i] = v;
      if (p.l && q2.l) {
        const w = outer * inner2 * (eta[p.a * N + q2.a] + (q2.sign ? q2.sign * eta[p.a * N + q2.b] : 0)) * Math.sqrt(g2[i] * g2[j]);
        up[i * n + j] = up[j * n + i] = w;
      }
    }
  }
  return { eps: e, up, g2 };
}
var THIN = 2.5;
var [TOP, BELOW] = (() => {
  let [top, below] = [[1], [17]];
  for (let d = 15; d >= 1; d -= 2) {
    const next = Array.from({ length: Math.max(below.length, top.length + 1) }, (_, i) => d * (below[i] ?? 0) - (top[i - 1] ?? 0));
    [top, below] = [below, next];
  }
  return [top, below];
})();
var STEEP = 1e6;
function tangent(whole, z, n) {
  let norm = 0;
  for (let j = 0; j < n; j++) {
    let t2 = 0;
    for (let i = 0; i < n; i++) t2 += Math.abs(whole[i * n + j]);
    norm = Math.max(norm, t2);
  }
  const doublings = Math.max(0, Math.ceil(Math.log2(Math.sqrt(norm) * z / THIN)));
  const x = z / 2 ** doublings;
  const A = whole.map((v) => v * x * x);
  const A2 = multiply(A, A, n, n, n);
  const [A3, A4] = [multiply(A2, A, n, n, n), multiply(A2, A2, n, n, n)];
  const poly = (c2) => A.map((v, i) => (i % (n + 1) === 0 ? c2[0] : 0) + c2[1] * v + c2[2] * A2[i] + c2[3] * A3[i] + c2[4] * A4[i]);
  let t = solveInPlace(poly(BELOW), poly(TOP), n, n);
  for (let d = 0; ; d++) {
    const square = multiply(multiply(A, t, n, n, n), t, n, n, n);
    if (square.some((v) => Math.abs(v) > STEEP)) return null;
    if (d === doublings) return t.map((v) => v * x);
    t = solveInPlace(square.map((v, i) => (i % (n + 1) === 0 ? 1 : 0) - v), t.map((v) => 2 * v), n, n);
  }
}
function returned(line, layer, w, R) {
  const n = line.waves.length;
  const z = line.sheet.thickness / 2;
  const { waves } = line;
  const Q = layer.eps.map((v) => v * w);
  waves.forEach((q2, i) => {
    if (!q2.l) Q[i * n + i] -= layer.g2[i] / w;
  });
  const P = layer.up.map((v) => -v / w);
  for (let i = 0; i < n; i++) P[i * n + i] += w;
  const A = multiply(P, Q, n, n, n);
  const t = tangent(A, z, n);
  if (!t) return null;
  const X2 = shiftedInverse(multiply(Q, t, n, n, n), R, n);
  const V2 = shiftedInverse(multiply(t, P, n, n, n), 1 / R, n);
  for (let i = 0; i < n * n; i++) {
    const one = i % (n + 1) === 0 ? 1 : 0;
    [X2.re[i], X2.im[i]] = [one + 2 * R * X2.im[i], -2 * R * X2.re[i]];
    [V2.re[i], V2.im[i]] = [-one - 2 / R * V2.im[i], 2 / R * V2.re[i]];
  }
  return { even: X2, odd: V2 };
}
function shiftedInverse(S, alpha, n) {
  const re = S;
  const im = new Float64Array(n * n);
  for (let i = 0; i < n; i++) im[i * n + i] = alpha;
  const [cr, ci, dr, di] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let p = 0; p < n; p++) {
    const [pr, pi] = [re[p * n + p], im[p * n + p]];
    const den = pr * pr + pi * pi;
    const [ir, ii] = [pr / den, -pi / den];
    for (let i = 0; i < n; i++) {
      const at = i < p ? p * n + i : i * n + p;
      [cr[i], ci[i]] = [re[at], im[at]];
      [dr[i], di[i]] = [cr[i] * ir - ci[i] * ii, cr[i] * ii + ci[i] * ir];
    }
    for (let i = 0; i < n; i++) {
      if (i === p) continue;
      const [fr, fi, ri] = [dr[i], di[i], i * n];
      for (let j = 0; j <= i; j++) {
        re[ri + j] -= fr * cr[j] - fi * ci[j];
        im[ri + j] -= fr * ci[j] + fi * cr[j];
      }
    }
    for (let i = 0; i < n; i++) {
      const at = i < p ? p * n + i : i * n + p;
      [re[at], im[at]] = [dr[i], di[i]];
    }
    [re[p * n + p], im[p * n + p]] = [-ir, -ii];
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      const at = i * n + j;
      re[j * n + i] = re[at] = -re[at];
      im[j * n + i] = im[at] = -im[at];
    }
  }
  return { re, im };
}
var PROBES = 24;
var FIT = 1e-7;
var LOSS = 1e-5;
var PIECE_SOLVES = 45;
var MOST_SOLVES = 500;
function join(nodes, w, values, at, size2) {
  return combine2(values, weights({ nodes, weights: w, C: [] }, at, 0).c, size2);
}
function fit(x, f, kernel, not = []) {
  const chosen = [];
  const mean2 = { re: new Float64Array(PROBES), im: new Float64Array(PROBES) };
  for (const v of f) for (let p = 0; p < PROBES; p++) {
    mean2.re[p] += v.re[p] / f.length;
    mean2.im[p] += v.im[p] / f.length;
  }
  let now = f.map(() => mean2);
  let weight = { re: new Float64Array(0), im: new Float64Array(0) };
  while (chosen.length < x.length - 2 - not.length) {
    let [worst, most] = [-1, 0.05 * FIT];
    f.forEach((v, i) => {
      if (chosen.includes(i) || not.includes(i)) return;
      const e2 = apart(v, now[i]);
      if (e2 > most) [worst, most] = [i, e2];
    });
    if (worst < 0) break;
    chosen.push(worst);
    const m = chosen.length;
    const [gr, gi] = [new Float64Array(m * m), new Float64Array(m * m)];
    x.forEach((at, s) => {
      if (chosen.includes(s)) return;
      for (let p = 0; p < PROBES; p++) {
        const r = chosen.map((c2) => (f[s].re[p] - f[c2].re[p]) / (at - x[c2]));
        const q2 = chosen.map((c2) => (f[s].im[p] - f[c2].im[p]) / (at - x[c2]));
        for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) {
          gr[i * m + j] += r[i] * r[j] + q2[i] * q2[j];
          gi[i * m + j] += r[i] * q2[j] - q2[i] * r[j];
        }
      }
    });
    const e = kernel.eigHerm(gr, gi, m);
    weight = { re: Float64Array.from({ length: m }, (_, i) => e.vectorsRe[i * m]), im: Float64Array.from({ length: m }, (_, i) => e.vectorsIm[i * m]) };
    const nodes = Float64Array.from(chosen, (c2) => x[c2]);
    const values = chosen.map((c2) => f[c2]);
    now = f.map((v, i) => chosen.includes(i) ? v : join(nodes, weight, values, x[i], PROBES));
  }
  if (not.length < 8 && chosen.length > 2) {
    const size2 = chosen.map((_, i) => Math.hypot(weight.re[i], weight.im[i]));
    const spikes = new Set(chosen.filter((_, i) => size2[i] < 1e-5 * Math.max(...size2)));
    const nodes = chosen.map((c2) => x[c2]);
    const [from, to] = [Math.min(...x), Math.max(...x)];
    const fine = sharpest({ nodes: Float64Array.from(nodes), weights: weight }, from, to);
    const value = (w) => join(Float64Array.from(nodes), weight, chosen.map((c2) => f[c2]), w, PROBES);
    fine.forEach((w, i) => {
      const wide = i ? w - fine[i - 1] : Infinity;
      if (wide > 1e-6 * (to - from) && (wide > 5e-4 * (to - from) || apart(value(w), value(fine[i - 1])) > 1e-3)) return;
      spikes.add(chosen.reduce((near2, c2) => Math.abs(x[c2] - w) < Math.abs(x[near2] - w) ? c2 : near2));
    });
    if (spikes.size) return fit(x, f, kernel, [...not, ...spikes]);
  }
  return { nodes: chosen, weights: weight };
}
var apart = (a, b) => {
  let e = 0;
  for (let p = 0; p < a.re.length; p++) e = Math.max(e, Math.abs(a.re[p] - b.re[p]), Math.abs(a.im[p] - b.im[p]));
  return e;
};
var KEPT = 20;
function travelling(line, most) {
  const high = Math.sqrt(Math.max(line.sheet.epsMax, 1));
  const reach2 = line.waves.map((_, i) => {
    const k = line.k ?? most * line.sin;
    return Math.sqrt(Math.min(line.g2[i], line.g2[i] + 2 * line.along[i] * k + k * k)) / (1.2 * high * most);
  });
  const limit = Math.max(1, [...reach2].sort((p, q2) => p - q2)[Math.min(KEPT, reach2.length) - 1] + 1e-9);
  const all = Array.from(reach2.keys());
  return { kept: all.filter((i) => reach2[i] <= limit), rest: all.filter((i) => reach2[i] > limit) };
}
function without(line, C, kept, rest, R, w) {
  const [n, m, q2] = [line.waves.length, kept.length, rest.length];
  const block2 = (rows, cols) => {
    const at = (x2) => {
      const out2 = new Float64Array(rows.length * cols.length);
      rows.forEach((i, r) => cols.forEach((j, c2) => {
        out2[r * cols.length + c2] = x2[i * n + j];
      }));
      return out2;
    };
    return { re: at(C.re), im: at(C.im) };
  };
  const out = block2(kept, kept);
  if (!q2) return out;
  const [a, b] = [block2(rest, rest), block2(rest, kept)];
  rest.forEach((i, r) => {
    const [p, s] = rho(line, i, R, w, 0);
    for (const [x2, cols] of [[a, q2], [b, m]]) for (let c2 = r * cols; c2 < (r + 1) * cols; c2++) [x2.re[c2], x2.im[c2]] = [p * x2.re[c2] - s * x2.im[c2], p * x2.im[c2] + s * x2.re[c2]];
    a.re[r * q2 + r] += 1;
  });
  const x = complexSolve(a, b, q2, m);
  const left = block2(kept, rest);
  const [rr, ii, ri, ir] = [multiply(left.re, x.re, m, q2, m), multiply(left.im, x.im, m, q2, m), multiply(left.re, x.im, m, q2, m), multiply(left.im, x.re, m, q2, m)];
  return { re: out.re.map((v, i) => v - rr[i] + ii[i]), im: out.im.map((v, i) => v - ri[i] - ir[i]) };
}
function lossAt(j, n, p, q2) {
  const STEPS3 = 150;
  const v = Float64Array.from({ length: n }, (_, i) => (Math.sin((i + 1) * 12.9898) > 0 ? 1 : -1) / Math.sqrt(n));
  const loss = (w) => {
    const { re, im } = combine2(j.C, weights(j, w, 0).c, n * n);
    const [a, b] = [multiply(re, v, n, n, 1), multiply(im, v, n, n, 1)];
    const [rr, ii, ri, ir] = [multiply(re, a, n, n, 1), multiply(im, b, n, n, 1), multiply(re, b, n, n, 1), multiply(im, a, n, n, 1)];
    let most = 0;
    for (let i = 0; i < n; i++) most = Math.max(most, Math.abs(rr[i] + ii[i] - v[i]), Math.abs(ri[i] - ir[i]));
    return most;
  };
  const grid = [...Array.from({ length: STEPS3 }, (_, i) => p + (q2 - p) * (i + 0.5) / STEPS3), ...sharpest(j, p, q2)].sort((a, b) => a - b);
  const losses = grid.map(loss);
  const at = grid.map((w, i) => ({ w, loss: losses[i] })).filter(({ loss: l }, i) => l > LOSS && l >= (losses[i - 1] ?? 0) && l >= (losses[i + 1] ?? 0));
  return { most: Math.max(...losses), at: at.sort((a, b) => b.loss - a.loss).slice(0, 3).map(({ w }) => w) };
}
function response(whole, from, to, kernel) {
  const [a, b] = [TAU9 * from, TAU9 * to];
  const { kept, rest } = travelling(whole, b);
  const line = { ...whole, waves: kept.map((i) => whole.waves[i]), along: Float64Array.from(kept, (i) => whole.along[i]), g2: Float64Array.from(kept, (i) => whole.g2[i]) };
  const n = kept.length;
  const R = Math.sqrt(line.sheet.average);
  const fixed = whole.k === null ? null : layerAt(whole, whole.k);
  const sign = (i, p) => Math.sin((i + 1) * 12.9898 + (p + 1) * 78.233) > 0 ? 1 : -1;
  const [left, right] = [0, 1].map((side) => Float64Array.from({ length: PROBES * n }, (_, i) => sign(i % n, Math.floor(i / n) + 100 * side) / Math.sqrt(n)));
  const probe = (C) => {
    const [re, im] = [new Float64Array(PROBES), new Float64Array(PROBES)];
    for (const [m, out] of [[C.re, re], [C.im, im]]) {
      const half2 = multiply(left, m, PROBES, n, n);
      for (let p = 0; p < PROBES; p++) for (let j = 0; j < n; j++) out[p] += half2[p * n + j] * right[p * n + j];
    }
    return { re, im };
  };
  let [solves, error] = [0, 0];
  const solve2 = (at) => {
    let w = at;
    let full = null;
    for (let i = 0; !full; i++) {
      if (i > 20) throw new Error("the sheet could not be solved at this frequency");
      w = at * (1 + 1e-4 * i);
      solves++;
      full = returned(whole, fixed ?? layerAt(whole, w * whole.sin), w, R);
    }
    const C = { even: without(whole, full.even, kept, rest, R, w), odd: without(whole, full.odd, kept, rest, R, w) };
    return { at, w, C, f: { even: probe(C.even), odd: probe(C.odd) } };
  };
  const parities = ["even", "odd"];
  const piece = (p, q2, known) => {
    const angle = (w) => Math.acos(Math.max(-1, Math.min(1, (2 * w - p - q2) / (q2 - p))));
    const has = known.filter(({ at }) => at >= p && at <= q2);
    const add3 = (samples) => {
      for (const s of samples) if (!has.some(({ w }) => Math.abs(w - s.w) < 1e-9 * w)) has.push(s);
    };
    const more = (count) => {
      const sorted = [p, ...has.map(({ at }) => at), q2].sort((u, v) => u - v);
      const gaps = sorted.slice(1).map((w, i) => ({ at: (w + sorted[i]) / 2, wide: angle(sorted[i]) - angle(w) })).sort((u, v) => v.wide - u.wide);
      return gaps.slice(0, count).map(({ at }) => solve2(at));
    };
    for (const end of [p, q2]) if (!has.some(({ at }) => at === end)) add3([solve2(end)]);
    while (has.length < 10) add3(more(Math.min(has.length - 1, 10 - has.length)));
    const fits = () => {
      const x = has.map(({ w }) => w);
      return parities.map((parity) => {
        const { nodes, weights: w } = fit(x, has.map(({ f }) => f[parity]), kernel);
        return { nodes: Float64Array.from(nodes, (c2) => x[c2]), weights: w, C: nodes.map((c2) => has[c2].C[parity]) };
      });
    };
    let now = fits();
    for (; ; ) {
      const lost = now.map((j) => lossAt(j, n, p, q2));
      const added = [...more(Math.max(3, Math.round(has.length / 5))), ...lost.flatMap((l) => l.at).map(solve2)];
      const [loss, wrong] = [Math.max(...lost.map((l) => l.most)), Math.max(...now.flatMap((j, i) => added.map((s) => apart(s.f[parities[i]], probe(combine2(j.C, weights(j, s.w, 0).c, n * n))))))];
      add3(added);
      const good = wrong <= FIT && loss <= LOSS || has.length >= PIECE_SOLVES && solves >= MOST_SOLVES;
      if (!good && has.length >= PIECE_SOLVES) return [...piece(p, (p + q2) / 2, has), ...piece((p + q2) / 2, q2, has)];
      if (good) {
        error = Math.max(error, wrong, loss > LOSS ? loss : 0);
        return [{ from: p, to: q2, even: now[0], odd: now[1] }];
      }
      now = fits();
    }
  };
  const pieces = piece(a, b, []);
  return { line, R, from, to, pieces, solves, error };
}
var joinedAt = (r, parity, w) => (r.pieces.find((p) => w <= p.to) ?? r.pieces[r.pieces.length - 1])[parity];
function weights(j, wr, wi) {
  const m = j.nodes.length;
  const [c2, d] = [new Float64Array(2 * m), new Float64Array(2 * m)];
  const [qr, qi] = [new Float64Array(m), new Float64Array(m)];
  let [sr, si] = [0, 0];
  for (let i = 0; i < m; i++) {
    let x = wr - j.nodes[i];
    if (wi === 0 && Math.abs(x) < 1e-13) x = 1e-13;
    const den2 = x * x + wi * wi;
    qr[i] = x / den2;
    qi[i] = -wi / den2;
    c2[2 * i] = j.weights.re[i] * qr[i] - j.weights.im[i] * qi[i];
    c2[2 * i + 1] = j.weights.re[i] * qi[i] + j.weights.im[i] * qr[i];
    sr += c2[2 * i];
    si += c2[2 * i + 1];
  }
  const den = sr * sr + si * si;
  let [tr, ti] = [0, 0];
  for (let i = 0; i < m; i++) {
    const [a, b] = [c2[2 * i], c2[2 * i + 1]];
    c2[2 * i] = (a * sr + b * si) / den;
    c2[2 * i + 1] = (b * sr - a * si) / den;
    d[2 * i] = c2[2 * i] * qr[i] - c2[2 * i + 1] * qi[i];
    d[2 * i + 1] = c2[2 * i] * qi[i] + c2[2 * i + 1] * qr[i];
    tr += d[2 * i];
    ti += d[2 * i + 1];
  }
  for (let i = 0; i < m; i++) {
    const [a, b] = [c2[2 * i], c2[2 * i + 1]];
    d[2 * i] = tr * a - ti * b - d[2 * i];
    d[2 * i + 1] = tr * b + ti * a - d[2 * i + 1];
  }
  return { c: c2, d };
}
function combine2(C, w, size2) {
  const [re, im] = [new Float64Array(size2), new Float64Array(size2)];
  const real = w.every((v, i) => i % 2 === 0 || v === 0);
  C.forEach((m, q2) => {
    const [a, b] = [w[2 * q2], w[2 * q2 + 1]];
    if (real) for (let i = 0; i < size2; i++) {
      re[i] += a * m.re[i];
      im[i] += a * m.im[i];
    }
    else for (let i = 0; i < size2; i++) {
      re[i] += a * m.re[i] - b * m.im[i];
      im[i] += a * m.im[i] + b * m.re[i];
    }
  });
  return { re, im };
}
function air2(line, i, wr, wi, leaves) {
  const [kr, ki] = line.k === null ? [wr * line.sin, wi * line.sin] : [line.k, 0];
  const gr = line.g2[i] + 2 * line.along[i] * kr + kr * kr - ki * ki;
  const gi = 2 * line.along[i] * ki + 2 * kr * ki;
  const [qr, qi] = [wr * wr - wi * wi - gr, 2 * wr * wi - gi];
  const open = leaves ?? wr * wr > line.g2[i] + 2 * line.along[i] * kr + kr * kr;
  const size2 = Math.hypot(qr, qi);
  let zr = Math.sqrt(Math.max((size2 + qr) / 2, 0));
  let zi = Math.sqrt(Math.max((size2 - qr) / 2, 0)) * (qi < 0 ? -1 : 1);
  if (open ? zr < 0 : zi < 0) [zr, zi] = [-zr, -zi];
  const [ar, ai, br, bi] = line.waves[i].l ? [wr, wi, zr, zi] : [zr, zi, wr, wi];
  const den = br * br + bi * bi;
  if (den === 0) return { yr: Infinity, yi: 0, open };
  return { yr: (ar * br + ai * bi) / den, yi: (ai * br - ar * bi) / den, open };
}
var [CLOSED, OPEN] = [[0, 0], [1, 0]];
function rho(line, i, R, wr, wi, open = OPEN, leaves) {
  const y = air2(line, i, wr, wi, leaves);
  const { yr, yi } = y;
  let [p, q2] = [-1, 0];
  if (Math.abs(yr) + Math.abs(yi) < 1e150) {
    const [a, b, c2, d] = [R - yr, -yi, R + yr, yi];
    const den = c2 * c2 + d * d;
    [p, q2] = [(a * c2 + b * d) / den, (b * c2 - a * d) / den];
  }
  if (!y.open || open === OPEN) return [p, q2];
  const closed = line.waves[i].l ? -1 : 1;
  return [closed + open[0] * (p - closed) - open[1] * q2, open[0] * q2 + open[1] * (p - closed)];
}
function less4(x, xi, y, r, w, fr, fi, first) {
  const { re, im } = x;
  const { re: ur, im: ui } = y;
  const [a, b, c2, d, e, f, g, h2] = [fr[0], fi[0], fr[1], fi[1], fr[2], fi[2], fr[3], fi[3]];
  const [r0, r1, r2, r3] = [r * w, (r + 1) * w, (r + 2) * w, (r + 3) * w];
  for (let j = first; j < w; j++) {
    const [p0, q0, p1, q1] = [ur[r0 + j], ui[r0 + j], ur[r1 + j], ui[r1 + j]];
    const [p2, q2, p3, q3] = [ur[r2 + j], ui[r2 + j], ur[r3 + j], ui[r3 + j]];
    re[xi + j] -= a * p0 - b * q0 + (c2 * p1 - d * q1) + (e * p2 - f * q2) + (g * p3 - h2 * q3);
    im[xi + j] -= a * q0 + b * p0 + (c2 * q1 + d * p1) + (e * q2 + f * p2) + (g * q3 + h2 * p3);
  }
}
function complexSolve(a, b, n, p) {
  const { re, im } = a;
  const { re: x, im: y } = b;
  const swap = (v, w, i, j) => {
    for (let c2 = 0; c2 < w; c2++) [v[i * w + c2], v[j * w + c2]] = [v[j * w + c2], v[i * w + c2]];
  };
  const [fr, fi] = [new Float64Array(4), new Float64Array(4)];
  const less = (vr, vi, w, i, j, r, q2, first, end = w) => {
    for (let c2 = first; c2 < end; c2++) {
      const [ur, ui] = [vr[j * w + c2], vi[j * w + c2]];
      vr[i * w + c2] -= r * ur - q2 * ui;
      vi[i * w + c2] -= r * ui + q2 * ur;
    }
  };
  for (let s = 0; s < n; s += 4) {
    const e = Math.min(s + 4, n);
    for (let c2 = s; c2 < e; c2++) {
      let [best, most] = [c2, -1];
      for (let i = c2; i < n; i++) {
        const v = Math.abs(re[i * n + c2]) + Math.abs(im[i * n + c2]);
        if (v > most) [best, most] = [i, v];
      }
      if (best !== c2) for (const [v, w] of [[re, n], [im, n], [x, p], [y, p]]) swap(v, w, best, c2);
      const [pr, pi] = [re[c2 * n + c2], im[c2 * n + c2]];
      const den = pr * pr + pi * pi || 1e-300;
      const [ir, ii] = [pr / den, -pi / den];
      for (let i = c2 + 1; i < n; i++) {
        const [ar, ai] = [re[i * n + c2], im[i * n + c2]];
        re[i * n + c2] = ar * ir - ai * ii;
        im[i * n + c2] = ar * ii + ai * ir;
        less(re, im, n, i, c2, re[i * n + c2], im[i * n + c2], c2 + 1, e);
      }
    }
    for (let i = s + 1; i < e; i++) {
      for (let r = s; r < i; r++) {
        const [f, g] = [re[i * n + r], im[i * n + r]];
        less(re, im, n, i, r, f, g, e);
        less(x, y, p, i, r, f, g, 0);
      }
    }
    for (let i = e; i < n; i++) {
      for (let r = 0; r < 4; r++) [fr[r], fi[r]] = [re[i * n + s + r], im[i * n + s + r]];
      less4(a, i * n, a, s, n, fr, fi, e);
      less4(b, i * p, b, s, p, fr, fi, 0);
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (let r = i + 1; r < n; r++) less(x, y, p, i, r, re[i * n + r], im[i * n + r], 0);
    const [pr, pi] = [re[i * n + i], im[i * n + i]];
    const den = pr * pr + pi * pi || 1e-300;
    for (let c2 = i * p; c2 < (i + 1) * p; c2++) [x[c2], y[c2]] = [(x[c2] * pr + y[c2] * pi) / den, (y[c2] * pr - x[c2] * pi) / den];
  }
  return b;
}
var kAt3 = (line, f) => line.k ?? TAU9 * f * line.sin;
function lossless(C, n) {
  const times2 = (a, b, sign) => {
    const [rr, ii, ri, ir] = [multiply(a.re, b.re, n, n, n), multiply(a.im, b.im, n, n, n), multiply(a.re, b.im, n, n, n), multiply(a.im, b.re, n, n, n)];
    return { re: rr.map((v, i) => v - sign * ii[i]), im: ri.map((v, i) => sign * v + ir[i]) };
  };
  const cubed = times2(times2(C, C, -1), C, 1);
  return { re: C.re.map((v, i) => 1.5 * v - 0.5 * cubed.re[i]), im: C.im.map((v, i) => 1.5 * v - 0.5 * cubed.im[i]) };
}
function scattering(r, parity, w) {
  const { line, R } = r;
  const n = line.waves.length;
  const piece = joinedAt(r, parity, w);
  const C = lossless(combine2(piece.C, weights(piece, w, 0).c, n * n), n);
  const y = line.waves.map((_, i) => air2(line, i, w, 0));
  const open = y.flatMap((v, i) => v.open ? [i] : []);
  const m = open.length;
  const [ar, ai, br, bi] = [new Float64Array(n * n), new Float64Array(n * n), new Float64Array(n * m), new Float64Array(n * m)];
  for (let i = 0; i < n; i++) {
    const [p, q2] = rho(line, i, R, w, 0);
    for (let j = 0; j < n; j++) {
      const [a, b] = [C.re[i * n + j], C.im[i * n + j]];
      ar[i * n + j] = p * a - q2 * b + (i === j ? 1 : 0);
      ai[i * n + j] = p * b + q2 * a;
    }
  }
  open.forEach((i, c2) => {
    br[i * m + c2] = 2 * y[i].yr / (R + y[i].yr);
  });
  const g = complexSolve({ re: ar, im: ai }, { re: br, im: bi }, n, m);
  const S = { re: new Float64Array(m * m), im: new Float64Array(m * m) };
  open.forEach((i, a) => {
    for (let c2 = 0; c2 < m; c2++) {
      let [er, ei] = [g.re[i * m + c2], g.im[i * m + c2]];
      for (let j = 0; j < n; j++) {
        er -= C.re[i * n + j] * g.re[j * m + c2] - C.im[i * n + j] * g.im[j * m + c2];
        ei -= C.re[i * n + j] * g.im[j * m + c2] + C.im[i * n + j] * g.re[j * m + c2];
      }
      const power = Math.sqrt(y[i].yr / y[open[c2]].yr);
      S.re[a * m + c2] = (er - (a === c2 ? 1 : 0)) * power;
      S.im[a * m + c2] = ei * power;
    }
  });
  return { open, S };
}
function passed(r, f) {
  const begins = r.line.waves.some((_, i) => Math.abs(1 - (r.line.g2[i] + 2 * r.line.along[i] * kAt3(r.line, f) + kAt3(r.line, f) ** 2) / (TAU9 * f) ** 2) < 1e-10);
  const w = TAU9 * f * (begins ? 1 + 1e-9 : 1);
  const [e, o] = [scattering(r, "even", w), scattering(r, "odd", w)];
  const m = e.open.length;
  const zero = e.open.findIndex((i) => r.line.g2[i] === 0);
  if (zero < 0) throw new RangeError("this light does not reach the sheet: it is below the light line");
  let [T, R, other] = [0, 0, 0];
  for (let a = 0; a < m; a++) {
    const at = a * m + zero;
    const up = ((e.S.re[at] + o.S.re[at]) / 2) ** 2 + ((e.S.im[at] + o.S.im[at]) / 2) ** 2;
    const down = ((e.S.re[at] - o.S.re[at]) / 2) ** 2 + ((e.S.im[at] - o.S.im[at]) / 2) ** 2;
    if (a === zero) [T, R] = [down, up];
    else other += up + down;
  }
  return { T, R, other };
}
function phasesOf(U2, n, kernel) {
  const from = (turn2) => {
    const [c2, s] = [Math.cos(turn2), Math.sin(turn2)];
    const [a, b] = [new Float64Array(n * n), new Float64Array(n * n)];
    for (let i = 0; i < n * n; i++) {
      a[i] = (i % (n + 1) === 0 ? 1 + 1e-15 : 0) - c2 * U2.re[i] - s * U2.im[i];
      b[i] = c2 * U2.im[i] - s * U2.re[i];
    }
    const h2 = solveInPlace(a, b, n, n);
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) h2[i * n + j] = 0.5 * (h2[i * n + j] + h2[j * n + i]);
    return kernel.eigvalsSym(h2, n).map((v) => (2 * Math.atan2(1, v) + turn2) % TAU9).sort();
  };
  const first = from(1);
  if (first.every((t) => Math.abs(t - 1) > 0.15)) return first;
  let [middle, widest] = [0, 0];
  first.forEach((t, i) => {
    const gap = (i + 1 < n ? first[i + 1] : first[0] + TAU9) - t;
    if (gap > widest) [middle, widest] = [(t + gap / 2) % TAU9, gap];
  });
  return from(middle);
}
function closedPhases(r, parity, w, kernel) {
  const { line, R } = r;
  const n = line.waves.length;
  const piece = joinedAt(r, parity, w);
  const { c: c2, d } = weights(piece, w, 0);
  const [C, D] = [combine2(piece.C, c2, n * n), combine2(piece.C, d, n * n)];
  let slope = 0;
  for (let i = 0; i < n * n; i++) slope += C.re[i] * D.im[i] - C.im[i] * D.re[i];
  const [qr, qi] = [new Float64Array(n), new Float64Array(n)];
  for (let i = 0; i < n; i++) {
    const [a, b] = rho(line, i, R, w, 0, CLOSED);
    const half2 = Math.atan2(-b, -a) / 2;
    const [after, before] = [1, -1].map((side) => rho(line, i, R, w * (1 + side * 1e-6), 0, CLOSED));
    slope += Math.asin(Math.max(-1, Math.min(1, after[1] * before[0] - after[0] * before[1]))) / (2e-6 * w);
    qr[i] = Math.cos(half2);
    qi[i] = Math.sin(half2);
  }
  const U2 = { re: new Float64Array(n * n), im: new Float64Array(n * n) };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const [p, q2] = [qr[i] * qr[j] - qi[i] * qi[j], qr[i] * qi[j] + qi[i] * qr[j]];
      const [a, b] = [C.re[i * n + j], C.im[i * n + j]];
      U2.re[i * n + j] = p * a - q2 * b;
      U2.im[i * n + j] = p * b + q2 * a;
    }
  }
  return { phase: phasesOf(U2, n, kernel), slope };
}
function sharpest(j, p, q2) {
  const phase2 = (w) => {
    let [re, im, sign] = [0, 0, 1];
    for (let i = 0; i < j.nodes.length; i++) {
      const x = w - j.nodes[i] || 1e-15;
      re += j.weights.re[i] / x;
      im += j.weights.im[i] / x;
      if (x < 0) sign = -sign;
    }
    return Math.atan2(sign * im, sign * re);
  };
  const out = [];
  const between2 = (a, fa, b, fb, depth) => {
    const turn2 = Math.abs((fb - fa + 3 * Math.PI) % TAU9 - Math.PI);
    if (turn2 < 0.5 || depth > 30) return;
    const [m, fm] = [(a + b) / 2, phase2((a + b) / 2)];
    between2(a, fa, m, fm, depth + 1);
    out.push(m);
    between2(m, fm, b, fb, depth + 1);
  };
  const STEPS3 = 1e3;
  let [last, f] = [p, phase2(p)];
  for (let i = 1; i <= STEPS3; i++) {
    const w = p + (q2 - p) * i / STEPS3;
    const g = phase2(w);
    between2(last, f, w, g, 0);
    [last, f] = [w, g];
  }
  return out;
}
var DEEPEST = 24;
function standingWaves(r, parity, kernel, steps = 40) {
  const n = r.line.waves.length;
  const at = (w) => ({ w, ...closedPhases(r, parity, w, kernel) });
  const passed0 = (a, b) => {
    let [rise, count, furthest] = [(a.slope + b.slope) / 2 * (b.w - a.w), 0, 0];
    for (let j = 0; j < n; j++) rise -= b.phase[j] - a.phase[j];
    for (; count <= n; count++) {
      let least = Infinity;
      furthest = 0;
      for (let j = 0; j < n; j++) {
        const step = (j < n - count ? b.phase[j + count] : b.phase[j + count - n] + TAU9) - a.phase[j];
        [least, furthest] = [Math.min(least, step), Math.max(furthest, step)];
      }
      if (least > -1e-4) break;
    }
    return { count, sure: furthest < 0.6 && Math.abs(rise / TAU9 - count) < 0.06 };
  };
  const roots = [];
  let left = 5e3;
  const passedClose = (a, b) => {
    let [best, least] = [0, Infinity];
    for (let c2 = -1; c2 <= n; c2++) {
      let most = 0;
      for (let j = 0; j < n; j++) {
        const to2 = j + c2;
        most = Math.max(most, Math.abs((to2 < 0 ? b.phase[to2 + n] - TAU9 : to2 < n ? b.phase[to2] : b.phase[to2 - n] + TAU9) - a.phase[j]));
      }
      if (most < least) [best, least] = [c2, most];
    }
    return best;
  };
  const search = (a, b, depth) => {
    const { count: rising, sure } = passed0(a, b);
    const count = depth < DEEPEST || sure ? rising : passedClose(a, b);
    if (depth < DEEPEST && left > 0 && (!sure || count > 1)) {
      left--;
      const m = at((a.w + b.w) / 2);
      search(a, m, depth + 1);
      search(m, b, depth + 1);
      return;
    }
    if (count > 1) for (let i = 0; i < count; i++) roots.push((a.w + b.w) / 2);
    if (count !== 1) return;
    let [lo, hi, u, v] = [a.w, b.w, a.phase[n - 1] - TAU9, b.phase[0]];
    for (let i = 0; i < 12 && hi - lo > 1e-5 * hi; i++) {
      const cut = Math.min(0.95, Math.max(0.05, -u / (v - u)));
      const m = at(lo + cut * (hi - lo));
      if (passed0(a, m).count) [hi, v] = [m.w, m.phase[0]];
      else [lo, u] = [m.w, m.phase[n - 1] - TAU9];
      if (Math.min(-u, v) < 1e-3) break;
    }
    roots.push(-u < v ? lo : hi);
  };
  const [from, to] = [TAU9 * r.from, TAU9 * r.to];
  const even = Array.from({ length: steps + 1 }, (_, i) => from + (to - from) * i / steps);
  const grid = [...even, ...r.pieces.flatMap((p) => [p.to, ...sharpest(p[parity], p.from, p.to)])].sort((a, b) => a - b);
  const samples = grid.filter((w, i) => i === 0 || w - grid[i - 1] > 1e-6 * w).map(at);
  samples.slice(1).forEach((b, i) => search(samples[i], b, 0));
  return roots;
}
var normalised2 = (v) => {
  let t = 0;
  for (let i = 0; i < v.re.length; i++) t += v.re[i] ** 2 + v.im[i] ** 2;
  const f = 1 / Math.sqrt(t);
  return { re: v.re.map((x) => x * f), im: v.im.map((x) => x * f) };
};
function solveAt2(r, parity, { wr, wi, u, leaves }, derivative, open) {
  const { line, R } = r;
  const n = line.waves.length;
  const piece = joinedAt(r, parity, wr);
  const { c: c2, d } = weights(piece, wr, wi);
  const C = combine2(piece.C, c2, n * n);
  const D = derivative ? combine2(piece.C, d, n * n) : null;
  const [are, aim] = [new Float64Array(n * n), new Float64Array(n * n)];
  const b = { re: u.re.slice(), im: u.im.slice() };
  const h2 = 1e-6 * wr;
  for (let i = 0; i < n; i++) {
    const [p, q2] = rho(line, i, R, wr, wi, open, leaves[i]);
    for (let j = 0; j < n; j++) {
      const at = i * n + j;
      are[at] = p * C.re[at] - q2 * C.im[at] + (i === j ? 1 : 0);
      aim[at] = p * C.im[at] + q2 * C.re[at];
    }
    if (!D) continue;
    const [up, down] = [rho(line, i, R, wr + h2, wi, open, leaves[i]), rho(line, i, R, wr - h2, wi, open, leaves[i])];
    const [sp, sq] = [(up[0] - down[0]) / (2 * h2), (up[1] - down[1]) / (2 * h2)];
    let [xr, xi, zr, zi] = [0, 0, 0, 0];
    for (let j = 0; j < n; j++) {
      const at = i * n + j;
      xr += C.re[at] * u.re[j] - C.im[at] * u.im[j];
      xi += C.re[at] * u.im[j] + C.im[at] * u.re[j];
      zr += D.re[at] * u.re[j] - D.im[at] * u.im[j];
      zi += D.re[at] * u.im[j] + D.im[at] * u.re[j];
    }
    b.re[i] = sp * xr - sq * xi + p * zr - q2 * zi;
    b.im[i] = sp * xi + sq * xr + p * zi + q2 * zr;
  }
  return complexSolve({ re: are, im: aim }, b, n, 1);
}
function settle(r, parity, from, open, reach2) {
  const { leaves } = from;
  let { wr, wi, u } = from;
  for (let i = 0; i < 20; i++) {
    const v = solveAt2(r, parity, { wr, wi, u, leaves }, true, open);
    let [br, bi] = [0, 0];
    for (let j = 0; j < u.re.length; j++) {
      br += u.re[j] * v.re[j] + u.im[j] * v.im[j];
      bi += u.re[j] * v.im[j] - u.im[j] * v.re[j];
    }
    const den = br * br + bi * bi;
    const cut = Math.min(1, 0.5 * reach2 / Math.sqrt(1 / den));
    [wr, wi] = [wr - cut * br / den, wi + cut * bi / den];
    u = normalised2(v);
    if (!(Math.hypot(wr - from.wr, wi - from.wi) < reach2)) return null;
    if (1 / Math.sqrt(den) < 1e-7 * wr) return { wr, wi, u, leaves };
  }
  return null;
}
var SIDES = { straight: 0, above: 0.4, below: -0.4, "far above": 1.2, "far below": -1.2, across: 0 };
function opened(r, parity, roots, at, route) {
  const n = r.line.waves.length;
  const root2 = roots[at];
  const w = root2 * (1 + 1e-7);
  const leavesAt = (wr) => r.line.waves.map((_, i) => air2(r.line, i, wr, 0).open);
  let start = { wr: w, wi: 0, u: normalised2({ re: Float64Array.from({ length: n }, (_, i) => Math.sin((i + 1) * (12.9898 + at))), im: new Float64Array(n) }), leaves: leavesAt(w) };
  if (route === "across") {
    const turns = [1 - 1e-3, 1 + 1e-3].map((x) => leavesAt(w * x)).find((v) => v.some((l, i) => l !== start.leaves[i]));
    if (!turns) return null;
    start = { ...start, leaves: turns };
  }
  for (let i = 0; i < 2; i++) start = { ...start, u: normalised2(solveAt2(r, parity, start, false, CLOSED)) };
  const checked = (p) => {
    if (!p) return null;
    const leaves = leavesAt(p.wr);
    if (leaves.every((v, i) => v === p.leaves[i])) return p;
    const other = settle(r, parity, { ...p, leaves }, OPEN, 0.01 * root2);
    return other && leavesAt(other.wr).every((v, i) => v === leaves[i]) ? other : "gone";
  };
  if (route === "at once") return checked(settle(r, parity, start, OPEN, 0.3 * root2));
  const side = SIDES[route];
  const first = settle(r, parity, start, CLOSED, 0.01 * root2);
  if (!first) return null;
  let [open, step, now, before] = [0, 0.03, first, first];
  let last = 0;
  while (open < 1) {
    const next = Math.min(1, open + step);
    const on = last ? (next - open) / last : 0;
    const guess = { wr: now.wr + on * (now.wr - before.wr), wi: now.wi + on * (now.wi - before.wi), u: now.u, leaves: now.leaves };
    const at2 = settle(r, parity, guess, next === 1 ? OPEN : [next, side * next * (1 - next)], 0.1 * root2);
    let [re, im] = [0, 0];
    if (at2) for (let i = 0; i < n; i++) {
      re += now.u.re[i] * at2.u.re[i] + now.u.im[i] * at2.u.im[i];
      im += now.u.re[i] * at2.u.im[i] - now.u.im[i] * at2.u.re[i];
    }
    if (!at2 || Math.hypot(re, im) < 0.98) {
      step = (next - open) / 3;
      if (step < 1e-5) return null;
      continue;
    }
    if (-at2.wi > at2.wr / 6) return "gone";
    [before, now, last, open, step] = [now, at2, next - open, next, 1.5 * (next - open)];
  }
  return checked(now);
}
var HELD2 = 1e6;
var BROAD = 10;
function isAmong(p, others) {
  if (!p || p === "gone") return false;
  const at = others.filter((q2) => !!q2 && q2 !== "gone" && Math.hypot(p.wr - q2.wr, p.wi - q2.wi) < 1e-8 * p.wr);
  const basis = [];
  const rest = ({ re, im }) => {
    const v = { re: re.slice(), im: im.slice() };
    for (const b of basis) {
      let [x, y] = [0, 0];
      for (let i = 0; i < re.length; i++) {
        x += b.re[i] * v.re[i] + b.im[i] * v.im[i];
        y += b.re[i] * v.im[i] - b.im[i] * v.re[i];
      }
      for (let i = 0; i < re.length; i++) {
        v.re[i] -= x * b.re[i] - y * b.im[i];
        v.im[i] -= x * b.im[i] + y * b.re[i];
      }
    }
    return { v, size: Math.hypot(...v.re, ...v.im) };
  };
  for (const { u } of at) {
    const { v, size: size2 } = rest(u);
    if (size2 > 1e-3) basis.push(normalised2(v));
  }
  return at.length > 0 && rest(p.u).size <= 1e-3;
}
function modesOf(r, from, to, kernel) {
  const modes = [];
  let [counted, found, broad] = [0, 0, 0];
  for (const parity of ["even", "odd"]) {
    const roots = standingWaves(r, parity, kernel);
    counted += roots.length;
    const all = (ends2) => ends2.every((p, i) => p && !isAmong(p, ends2.slice(0, i)));
    let ends = roots.map((_, i) => opened(r, parity, roots, i, "at once"));
    ends = ends.map((p, i) => !p || p !== "gone" && p.wi > 1e-6 * p.wr || isAmong(p, ends.filter((_, j) => j !== i)) ? opened(r, parity, roots, i, "straight") : p);
    let distinct = [];
    let gone = Infinity;
    for (const route of ["straight", "above", "below", "across", "far above", "far below"]) {
      if (route === "across") ends = ends.map((p, i) => p ?? opened(r, parity, roots, i, route));
      else if (route !== "straight") ends = roots.map((_, i) => opened(r, parity, roots, i, route));
      for (const p of ends) if (p && p !== "gone" && !isAmong(p, distinct)) distinct.push(p);
      gone = Math.min(gone, ends.filter((p) => p === "gone").length);
      if (all(ends)) break;
    }
    if (all(ends)) {
      distinct = ends.filter((p) => !!p && p !== "gone");
      gone = roots.length - distinct.length;
    }
    gone = Math.min(gone, roots.length - distinct.length);
    found += distinct.length + gone;
    broad += gone;
    for (const { wr, wi } of distinct) {
      const Q = -wr / (2 * wi);
      const frequency = wr / TAU9;
      if (Q > 0 && Q < BROAD) broad++;
      else if (frequency >= from && frequency <= to) modes.push({ frequency, Q: Q > 0 && Q < HELD2 ? Q : Infinity, parity, pol: r.line.pol });
    }
  }
  return { modes: modes.sort((a, b) => a.frequency - b.frequency), counted, found, broad };
}
function spectrumGrid(modes, from, to, total) {
  const narrow = modes.filter(({ Q }) => Number.isFinite(Q));
  const widths = [0, 0.5, -0.5, 1, -1, 2, -2, 4, -4, 8, -8, 16, -16].slice(0, Math.max(1, Math.floor(0.6 * total / Math.max(1, narrow.length))));
  const close = narrow.flatMap(({ frequency, Q }) => widths.map((d) => frequency * (1 + d / (2 * Q)))).filter((f) => f > from && f < to);
  const even = total - close.length;
  return [...close, ...Array.from({ length: even }, (_, i) => from + (to - from) * i / (even - 1))].sort((a, b) => a - b);
}
var leakySpec = (state) => state.sheet?.leaky ?? defaultLeaky(state.structure.lattice);
var thicknessOf = (state) => (state.sheet ?? DEFAULT_SHEET).thickness;
var MARGIN = 0.04;
function lineFor(sheet, spec) {
  const direction = LEAKY_DIRECTIONS[sheet.lattice].indexOf(spec.along) === 1 ? 1 : 0;
  return lineOf(sheet, direction, spec.pol, spec.k === void 0 ? { sin: Math.sin(spec.angleDeg * Math.PI / 180) } : { k: TAU9 * spec.k });
}
function solveLine(line, from, to, kernel) {
  const r = response(line, from * (1 - MARGIN), to * (1 + MARGIN), kernel);
  return { r, found: modesOf(r, from, to, kernel) };
}
function solveLeaky(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const problem = roundProblem(state.structure);
  if (problem) throw new RangeError(problem);
  const spec = leakySpec(state);
  const M2 = sheetM(state.M);
  const thickness = thicknessOf(state);
  const above = Math.max(spec.from, (spec.k ?? 0) * (1 + 1e-6));
  if (!(above < spec.to)) throw new RangeError(`at this wavevector light above the sheet needs a frequency over ${spec.k}, which the range does not reach`);
  const { r, found } = solveLine(lineFor(leakySheet(state.structure, thickness, M2), spec), above, spec.to, kernel);
  const frequencies = spectrumGrid(found.modes, above, spec.to, opts.points ?? 400);
  const points = frequencies.map((f) => passed(r, f));
  const spectrum = { frequencies, T: points.map((p) => p.T), R: points.map((p) => p.R), other: points.map((p) => p.other) };
  const body = {
    kind: "leaky",
    request: { structure: state.structure, thickness, M: M2, ...spec },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    planeWaves: (2 * M2 + 1) ** 2,
    above,
    ...found,
    solves: r.solves,
    spectrum,
    trust: [fillFactorRow(state.structure), leakyCountRow(found), leakyChangeRow(null, M2), powerRow(spectrum), joinRow(r), otherRow(spectrum), leakyModelRow]
  };
  return { ...body, hash: hashOf(body) };
}
function leakySeconds({ structure, sheet }, { from, to }, M2) {
  const F = fillFactor(structure);
  const cubed = F * structure.epsIn ** 1.5 + (1 - F) * structure.epsOut ** 1.5;
  const fit2 = 4 * Math.PI / 3 * cubed * (sheet ?? DEFAULT_SHEET).thickness * lattice(structure.lattice).area * (to ** 3 - from ** 3);
  return 1e-4 * (2 * M2 + 1) ** 3.35 * (fit2 + 8);
}
var CHECK_SECONDS = 25;
var leakyCheckOrder = (state, M2) => leakySeconds(state, leakySpec(state), M2 + 2) < CHECK_SECONDS ? M2 + 2 : M2 + 1;
function checkLeaky(state, base, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const { M: M2, structure, thickness, to } = base.request;
  const more = leakyCheckOrder(state, M2);
  const { found } = solveLine(lineFor(leakySheet(structure, thickness, more), base.request), Math.max(base.above * 0.97, (base.request.k ?? 0) * (1 + 1e-6)), to * 1.03, kernel);
  const left = [...found.modes];
  const modes = base.modes.map((m) => {
    const near2 = left.filter((x) => x.parity === m.parity).sort((x, y) => Math.abs(x.frequency - m.frequency) - Math.abs(y.frequency - m.frequency))[0];
    if (!near2 || Math.abs(near2.frequency / m.frequency - 1) > 0.05) return null;
    left.splice(left.indexOf(near2), 1);
    return { frequency: near2.frequency / m.frequency - 1, Q: Math.min(near2.Q, HELD2) / Math.min(m.Q, HELD2) - 1 };
  });
  return { M: more, modes, row: leakyChangeRow(modes, M2, more) };
}
var Q_SETTLED = 0.05;
var Q_ROUGH = 0.3;
function leakyChangeRow(modes, M2, more = M2 + 2) {
  const id = "leaky-conv";
  const label = "Q with more plane waves";
  const detail = `relative change of each Q from ${(2 * M2 + 1) ** 2} to ${(2 * more + 1) ** 2} plane waves; green when all are below 5 %, amber below 30 %; above that a Q is an order of magnitude only`;
  if (!modes) return { id, label, value: null, display: "not checked", level: "info", detail };
  if (!modes.length) return { id, label, value: null, display: "no modes", level: "info", detail };
  const changes = modes.map((m) => m ? Math.abs(m.Q) : Infinity);
  const worst = Math.max(...changes);
  const lost = modes.filter((m) => !m).length;
  return {
    id,
    label,
    value: lost ? null : worst,
    level: level(worst, Q_SETTLED, Q_ROUGH),
    detail,
    display: `${changes.filter((x) => x < Q_SETTLED).length} of ${modes.length} within 5 %${lost ? `, ${lost} not found again` : worst < Q_SETTLED ? "" : `, worst ${worst < 10 ? `${Number((100 * worst).toPrecision(2))} %` : "over tenfold"}`}`
  };
}
var leakyCountRow = ({ counted, found, broad }) => ({
  id: "leaky-count",
  label: "Modes found of those counted",
  value: counted - found,
  display: `${found} of ${counted}`,
  level: counted === found ? "green" : "red",
  detail: `standing waves of the sheet with closed faces, in and just beside the range, and the resonances they become when the faces open; ${broad} of them leak at once (Q below ${BROAD}) and are not listed as modes. Green when every one was followed`
});
function powerRow({ T, R, other }) {
  const worst = Math.max(0, ...T.map((t, i) => Math.abs(t + R[i] + other[i] - 1)));
  return {
    id: "leaky-power",
    label: "R + T \u2212 1",
    value: worst,
    display: worst === 0 ? "0" : worst.toExponential(1),
    level: level(worst, 1e-9, 1e-6),
    detail: "largest deviation over the spectrum, with the light that leaves in other directions counted in; green below 1e-9, amber below 1e-6"
  };
}
var joinRow = ({ error, solves }) => ({
  id: "leaky-join",
  label: "Joining the solved frequencies",
  value: error,
  display: error.toExponential(1),
  level: level(error, 1e-6, 1e-4),
  detail: `the sheet is solved at ${solves} frequencies and joined by a quotient of polynomials; this is how far off that was at the last ones solved, in the field at the face (1 is all of it), before they were joined in too; green below 1e-6, amber below 1e-4`
});
function otherRow({ frequencies, other }) {
  const worst = Math.max(0, ...other);
  const first = frequencies[other.findIndex((x) => x > 1e-9)];
  return {
    id: "leaky-other",
    label: "Light in other directions",
    value: worst,
    display: worst > 1e-9 ? `up to ${(100 * worst).toPrecision(2)} %` : "none",
    level: "info",
    detail: first === void 0 ? "over this range light leaves only straight on and as from a mirror" : `from a/\u03BB = ${first.toPrecision(3)} on the crystal also sends light in other directions; T and R count the light straight on and as from a mirror`
  };
}
var leakyModelRow = {
  id: "leaky-model",
  label: "Model",
  value: null,
  display: "sheet in air",
  level: "info",
  detail: "air above and below, straight walls, no absorption, endless in both directions: Q counts the light that leaves through the faces, and nothing else"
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

// ../../vendor/pc/src/physics/math.ts
var SQRT_PI = Math.sqrt(Math.PI);
var GAUSSIAN_FWHM_PER_SIGMA = 2 * Math.sqrt(2 * Math.LN2);
var DB_PER_E_FOLD = 10 / Math.LN10;
var LN_FACTORIAL_TABLE = [0];
for (let k = 1; k <= 256; k++) LN_FACTORIAL_TABLE.push(LN_FACTORIAL_TABLE[k - 1] + Math.log(k));

// ../../vendor/pc/src/physics/thin-film/quarter-wave-stack.ts
function stopBandHalfWidth(nH, nL) {
  if (!(nH > 0 && nL > 0)) return NaN;
  return 2 / Math.PI * Math.asin(Math.abs(nH - nL) / (nH + nL));
}

// ../../vendor/pc/src/physics/thin-film/photonic-crystal.ts
function bilayerBlochCos(nH, dH, nL, dL, lambda) {
  if (!(nH > 0 && nL > 0 && dH >= 0 && dL >= 0 && lambda > 0)) return NaN;
  const dhPhase = 2 * Math.PI * nH * dH / lambda;
  const dlPhase = 2 * Math.PI * nL * dL / lambda;
  return Math.cos(dhPhase) * Math.cos(dlPhase) - 0.5 * (nH / nL + nL / nH) * Math.sin(dhPhase) * Math.sin(dlPhase);
}
function quarterWaveGapMidgap(nH, nL) {
  return 2 * stopBandHalfWidth(nH, nL);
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
function gaussian(rng2) {
  const u = 1 - rng2();
  const v = rng2();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ../../packages/engine/src/dft.ts
var chirps = /* @__PURE__ */ new Map();
function bluesteinPlan(n) {
  let p = chirps.get(n);
  if (p) return p;
  let L = 1;
  while (L < 2 * n - 1) L *= 2;
  const wr = new Float64Array(n);
  const wi = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const ang = Math.PI * (j * j % (2 * n)) / n;
    wr[j] = Math.cos(ang);
    wi[j] = -Math.sin(ang);
  }
  const br = new Float64Array(L);
  const bi = new Float64Array(L);
  for (let m = 0; m < n; m++) {
    br[m] = wr[m];
    bi[m] = -wi[m];
    if (m > 0) {
      br[L - m] = wr[m];
      bi[L - m] = -wi[m];
    }
  }
  createFft(L).forward(br, bi);
  p = { L, wr, wi, br, bi };
  chirps.set(n, p);
  return p;
}
function dft(re, im, inverse2 = false) {
  const n = re.length;
  if (n <= 1) return;
  if (isPowerOfTwo(n)) {
    const f = createFft(n);
    if (inverse2) f.inverse(re, im);
    else f.forward(re, im);
    return;
  }
  if (inverse2) for (let i = 0; i < n; i++) im[i] = -im[i];
  const { L, wr, wi, br, bi } = bluesteinPlan(n);
  const ar = new Float64Array(L);
  const ai = new Float64Array(L);
  for (let j = 0; j < n; j++) {
    ar[j] = re[j] * wr[j] - im[j] * wi[j];
    ai[j] = re[j] * wi[j] + im[j] * wr[j];
  }
  const fft = createFft(L);
  fft.forward(ar, ai);
  for (let k = 0; k < L; k++) {
    const xr = ar[k] * br[k] - ai[k] * bi[k];
    const xi = ar[k] * bi[k] + ai[k] * br[k];
    ar[k] = xr;
    ai[k] = xi;
  }
  fft.inverse(ar, ai);
  for (let k = 0; k < n; k++) {
    re[k] = ar[k] * wr[k] - ai[k] * wi[k];
    im[k] = ar[k] * wi[k] + ai[k] * wr[k];
  }
  if (inverse2) for (let i = 0; i < n; i++) {
    re[i] /= n;
    im[i] = -im[i] / n;
  }
}
function fftshift(re, im, inverse2 = false) {
  const n = re.length;
  const s = inverse2 ? n - Math.floor(n / 2) : Math.floor(n / 2);
  const r = re.slice();
  const i2 = im.slice();
  for (let i = 0; i < n; i++) {
    re[(i + s) % n] = r[i];
    im[(i + s) % n] = i2[i];
  }
}

// ../../packages/engine/src/paraxial.ts
var constantQ = (Q) => () => Q;
var linearChirp = (Q0, Q1, Zend) => (Z) => Q0 + (Q1 - Q0) * Z / Zend;
function propagateModal(K2, f, qpar, Zend, opts = {}, onStep) {
  const nl = opts.nl ?? 3;
  const n = 2 * nl + 1;
  const nz = Math.max(1, Math.round(Zend / (opts.dZ ?? 0.05)));
  const dZ = Zend / nz;
  const nK = K2.length;
  const lam = new Float64Array(n);
  const U2 = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    lam[j] = 2 * Math.cos((j + 1) * Math.PI / (n + 1));
    for (let i = 0; i < n; i++) U2[i * n + j] = Math.sqrt(2 / (n + 1)) * Math.sin((i + 1) * (j + 1) * Math.PI / (n + 1));
  }
  const re = new Float64Array(nK * n);
  const im = new Float64Array(nK * n);
  const hr = new Float64Array(nK * n);
  const hi = new Float64Array(nK * n);
  for (let k = 0; k < nK; k++) {
    re[k * n + nl] = 1;
    for (let i = 0; i < n; i++) {
      const D = (K2[k] + i - nl) ** 2;
      hr[k * n + i] = Math.cos(-D * dZ / 2);
      hi[k * n + i] = Math.sin(-D * dZ / 2);
    }
  }
  const Pr = new Float64Array(n * n);
  const Pi = new Float64Array(n * n);
  const tr = new Float64Array(n);
  const ti = new Float64Array(n);
  const ec = new Float64Array(n);
  const es = new Float64Array(n);
  let cumQ = 0;
  const every = Math.max(1, Math.floor(nz / 50));
  for (let s = 0; s < nz; s++) {
    const Zm = (s + 0.5) * dZ;
    const Q = qpar(Zm);
    cumQ += Q;
    const phi = cumQ * dZ - 0.5 * Q * dZ;
    const theta = 2 * f * Math.cos(phi) * dZ;
    for (let j = 0; j < n; j++) {
      ec[j] = Math.cos(theta * lam[j]);
      es[j] = Math.sin(theta * lam[j]);
    }
    for (let a = 0; a < n; a++) {
      for (let b = a; b < n; b++) {
        let sr = 0;
        let si = 0;
        for (let j = 0; j < n; j++) {
          const w = U2[a * n + j] * U2[b * n + j];
          sr += w * ec[j];
          si += w * es[j];
        }
        Pr[a * n + b] = Pr[b * n + a] = sr;
        Pi[a * n + b] = Pi[b * n + a] = si;
      }
    }
    for (let k = 0; k < nK; k++) {
      const o = k * n;
      for (let i = 0; i < n; i++) {
        const xr = re[o + i];
        const xi = im[o + i];
        tr[i] = xr * hr[o + i] - xi * hi[o + i];
        ti[i] = xr * hi[o + i] + xi * hr[o + i];
      }
      for (let a = 0; a < n; a++) {
        let sr = 0;
        let si = 0;
        for (let b = 0; b < n; b++) {
          const pr = Pr[a * n + b];
          const pi = Pi[a * n + b];
          sr += pr * tr[b] - pi * ti[b];
          si += pr * ti[b] + pi * tr[b];
        }
        re[o + a] = sr * hr[o + a] - si * hi[o + a];
        im[o + a] = sr * hi[o + a] + si * hr[o + a];
      }
    }
    if (onStep && (s % every === 0 || s === nz - 1)) onStep((s + 1) / nz);
  }
  const T = new Float64Array(nK);
  let energyError = 0;
  let outer = 0;
  for (let k = 0; k < nK; k++) {
    for (const i of [k * n, k * n + n - 1]) outer = Math.max(outer, re[i] ** 2 + im[i] ** 2);
    let e = 0;
    for (let i = 0; i < n; i++) e += re[k * n + i] ** 2 + im[k * n + i] ** 2;
    energyError = Math.max(energyError, Math.abs(e - 1));
    T[k] = re[k * n + nl] ** 2 + im[k * n + nl] ** 2;
  }
  return { nl, re, im, T, energyError, outer, steps: nz };
}
var OUTER_LIGHT = 3e-3;
var outerIf = (x) => x > OUTER_LIGHT ? { outer: x } : {};
var ORDERS = { usual: 3, settled: 1e-5, max: 16, longest: 8e3, fit: 8 };
var mostOrders = (Zend) => {
  let nl = ORDERS.usual;
  for (; nl < ORDERS.max; nl++) {
    const r = (2 * nl + 3) / (2 * ORDERS.usual + 1);
    if (Zend * (2 * r ** 2 + 0.8 * r ** 3) > ORDERS.longest) break;
  }
  return nl;
};
function propagateEnough(K2, f, qpar, Zend, opts = {}, onStep) {
  const usual = propagateModal(K2, f, qpar, Zend, opts, onStep);
  const most = mostOrders(Zend);
  if (opts.nl !== void 0 || !(usual.outer > OUTER_LIGHT) || most === ORDERS.usual) return { run: usual };
  const some = K2.length <= 16 ? K2 : Array.from(K2).filter((_, i) => i % 8 === 0 || i === K2.length - 1);
  let nl = ORDERS.usual + 1;
  while (nl < most && propagateModal(some, f, qpar, Zend, { ...opts, nl }).outer > ORDERS.settled) nl++;
  let run = propagateModal(K2, f, qpar, Zend, { ...opts, nl }, onStep);
  while (nl < most && run.outer > 10 * ORDERS.settled) run = propagateModal(K2, f, qpar, Zend, { ...opts, nl: ++nl }, onStep);
  return { run, moved: run.T.reduce((m, t, i) => Math.max(m, Math.abs(t - usual.T[i])), 0) };
}
function bandBelow(K2, T, level2) {
  const Kp = [];
  const Tp = [];
  for (let i = 0; i < K2.length; i++) if (K2[i] > 0) {
    Kp.push(K2[i]);
    Tp.push(T[i]);
  }
  const out = [];
  let start = null;
  for (let i = 0; i < Kp.length; i++) {
    const m = Tp[i] < level2;
    if (m && start === null) start = Kp[i];
    if ((!m || i === Kp.length - 1) && start !== null) {
      out.push([start, m ? Kp[i] : Kp[i - 1]]);
      start = null;
    }
  }
  return out;
}
function twoLevelTransfer(beta, smax = 60, ds = 4e-3) {
  const n = Math.ceil((smax - -smax) / ds);
  let a1r = 1, a1i = 0, a2r = 0, a2i = 0;
  const bx = 1 / beta;
  for (let i = 0; i < n; i++) {
    const s = -smax + i * ds + ds / 2;
    const a = s / 2 / beta;
    const bz = -s / 2 / beta;
    const bn = Math.sqrt(bx * bx + bz * bz) * ds;
    const c2 = Math.cos(bn);
    const sn = Math.sin(bn) / (bn / ds);
    const pr = Math.cos(a * ds);
    const pi = Math.sin(a * ds);
    const u1r = c2 * a1r - sn * bz * a1i - sn * bx * a2i;
    const u1i = c2 * a1i + sn * bz * a1r + sn * bx * a2r;
    const u2r = -sn * bx * a1i + c2 * a2r + sn * bz * a2i;
    const u2i = sn * bx * a1r + c2 * a2i - sn * bz * a2r;
    a1r = pr * u1r - pi * u1i;
    a1i = pr * u1i + pi * u1r;
    a2r = pr * u2r - pi * u2i;
    a2i = pr * u2i + pi * u2r;
  }
  return a2r * a2r + a2i * a2i;
}
function threshold(betas, P, level2) {
  for (let i = 0; i < betas.length - 1; i++) {
    if ((P[i] - level2) * (P[i + 1] - level2) < 0) {
      const t = (P[i] - level2) / (P[i] - P[i + 1]);
      return Math.exp(Math.log(betas[i]) + t * (Math.log(betas[i + 1]) - Math.log(betas[i])));
    }
  }
  return null;
}
var landauZenerBeta = (P) => 2 * Math.PI / -Math.log(1 - P);
function normalised3(g, dParUm, dnRel) {
  const k = 2 * Math.PI * g.n0 / g.lambdaUm;
  const qp = 2 * Math.PI / g.dPerpUm;
  const ql = 2 * Math.PI / dParUm;
  return { f: k * k * dnRel / (2 * qp * qp), Qpar: 2 * k * ql / (qp * qp), zPerPeriod: qp * qp * dParUm / (2 * k), k, qPerp: qp };
}
var dParFromQ = (g, Q) => 2 * g.n0 * g.dPerpUm ** 2 / (g.lambdaUm * Q);
var qFromDPar = (g, dParUm) => 2 * g.n0 * g.dPerpUm ** 2 / (g.lambdaUm * dParUm);
var couplingF = (g, dnRel) => normalised3(g, 1, dnRel).f;
function filterAngles(g, Q) {
  const s = g.lambdaUm / g.n0 * Math.abs(Q - 1) / (2 * g.dPerpUm);
  return {
    internalDeg: s <= 1 ? Math.asin(s) * 180 / Math.PI : null,
    externalDeg: g.n0 * s <= 1 ? Math.asin(g.n0 * s) * 180 / Math.PI : null
  };
}
function angleFromK(g, K2, external = true) {
  const k = 2 * Math.PI * g.n0 / g.lambdaUm;
  let s = K2 * (2 * Math.PI / g.dPerpUm) / k;
  if (external) s = Math.min(1, Math.max(-1, g.n0 * s));
  return Math.asin(s) * 180 / Math.PI;
}
function voxelDn(dnPeak, n0, dutyX, dutyZ) {
  const factor3 = 2 * Math.sin(Math.PI * dutyX) / Math.PI * (2 * Math.sin(Math.PI * dutyZ) / Math.PI);
  return { factor: factor3, dnRel: dnPeak / n0 * factor3 };
}
var zEnd = (s) => 4 * Math.PI * s.N / (s.Q0 + s.Q1);
var lengthUm = (s) => s.N * dParFromQ(s, 0.5 * (s.Q0 + s.Q1));
var linspace2 = (a, b, n) => Array.from({ length: n }, (_, i) => n === 1 ? a : a + (b - a) * i / (n - 1));
function filterTransfer(s, nK = 241, Kmax = 0.6, opts = {}, onStep) {
  const f = couplingF(s, s.dnRel);
  const Ze = zEnd(s);
  const K2 = linspace2(-Kmax, Kmax, nK);
  const { run: r, moved } = propagateEnough(K2, f, linearChirp(s.Q0, s.Q1, Ze), Ze, opts, onStep);
  const T = Array.from(r.T);
  let iMin = 0;
  T.forEach((t, i) => {
    if (t < T[iMin]) iMin = i;
  });
  const ext = (k) => angleFromK(s, k, true);
  const half2 = bandBelow(K2, T, 0.5);
  const rej = bandBelow(K2, T, 0.1);
  return {
    f,
    Zend: Ze,
    lengthUm: lengthUm(s),
    K: K2,
    T,
    internalDeg: K2.map((k) => angleFromK(s, k, false)),
    externalDeg: K2.map(ext),
    TOnAxis: T[Math.floor(nK / 2)],
    minT: T[iMin],
    kAtMinT: Math.abs(K2[iMin]),
    externalAtMinTDeg: Math.abs(ext(K2[iMin])),
    halfTBandsK: half2,
    halfTBandsExtDeg: half2.map(([a, b]) => [ext(a), ext(b)]),
    rejection10dBExtDeg: rej.map(([a, b]) => [ext(a), ext(b)]),
    beta: (s.Q1 - s.Q0) / Ze / (f * f),
    energyError: r.energyError,
    nl: r.nl,
    ...moved === void 0 ? {} : { moved },
    ...outerIf(r.outer)
  };
}
function resonanceT(f, Q, N, opts = {}) {
  const Kres = (Q - 1) / 2;
  return propagateModal([Kres], f, constantQ(Q), N * 2 * Math.PI / Q, opts).T[0];
}
function resonanceSeries(f, Q, Ns, opts = {}) {
  const nl = opts.nl ?? 3;
  const n = 2 * nl + 1;
  const Kres = (Q - 1) / 2;
  const Zp = 2 * Math.PI / Q;
  const m = Math.max(1, Math.round(Zp / (opts.dZ ?? 0.05)));
  const dZ = Zp / m;
  const lam = new Float64Array(n);
  const U2 = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    lam[j] = 2 * Math.cos((j + 1) * Math.PI / (n + 1));
    for (let i = 0; i < n; i++) U2[i * n + j] = Math.sqrt(2 / (n + 1)) * Math.sin((i + 1) * (j + 1) * Math.PI / (n + 1));
  }
  const hr = new Float64Array(n);
  const hi = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const D = (Kres + i - nl) ** 2;
    hr[i] = Math.cos(-D * dZ / 2);
    hi[i] = Math.sin(-D * dZ / 2);
  }
  const Mr = new Float64Array(n * n);
  const Mi = new Float64Array(n * n);
  for (let c2 = 0; c2 < n; c2++) Mr[c2 * n + c2] = 1;
  const Pr = new Float64Array(n * n);
  const Pi = new Float64Array(n * n);
  const tr = new Float64Array(n);
  const ti = new Float64Array(n);
  let cr = new Float64Array(n);
  let ci = new Float64Array(n);
  const ec = new Float64Array(n);
  const es = new Float64Array(n);
  for (let s = 0; s < m; s++) {
    const theta = 2 * f * Math.cos(Q * (s + 0.5) * dZ) * dZ;
    for (let j = 0; j < n; j++) {
      ec[j] = Math.cos(theta * lam[j]);
      es[j] = Math.sin(theta * lam[j]);
    }
    for (let a = 0; a < n; a++) {
      for (let b = a; b < n; b++) {
        let sr = 0;
        let si = 0;
        for (let j = 0; j < n; j++) {
          const w = U2[a * n + j] * U2[b * n + j];
          sr += w * ec[j];
          si += w * es[j];
        }
        Pr[a * n + b] = Pr[b * n + a] = sr;
        Pi[a * n + b] = Pi[b * n + a] = si;
      }
    }
    for (let c2 = 0; c2 < n; c2++) {
      for (let i = 0; i < n; i++) {
        const xr = Mr[i * n + c2];
        const xi = Mi[i * n + c2];
        tr[i] = xr * hr[i] - xi * hi[i];
        ti[i] = xr * hi[i] + xi * hr[i];
      }
      for (let a = 0; a < n; a++) {
        let sr = 0;
        let si = 0;
        for (let b = 0; b < n; b++) {
          sr += Pr[a * n + b] * tr[b] - Pi[a * n + b] * ti[b];
          si += Pr[a * n + b] * ti[b] + Pi[a * n + b] * tr[b];
        }
        Mr[a * n + c2] = sr * hr[a] - si * hi[a];
        Mi[a * n + c2] = sr * hi[a] + si * hr[a];
      }
    }
  }
  const want = /* @__PURE__ */ new Map();
  for (const N of Ns) want.set(N, NaN);
  const Nmax = Math.max(...Ns);
  let vr = new Float64Array(n);
  let vi = new Float64Array(n);
  vr[nl] = 1;
  let outer = 0;
  for (let N = 1; N <= Nmax; N++) {
    for (let a = 0; a < n; a++) {
      let sr = 0;
      let si = 0;
      for (let b = 0; b < n; b++) {
        sr += Mr[a * n + b] * vr[b] - Mi[a * n + b] * vi[b];
        si += Mr[a * n + b] * vi[b] + Mi[a * n + b] * vr[b];
      }
      cr[a] = sr;
      ci[a] = si;
    }
    [vr, cr] = [cr, vr];
    [vi, ci] = [ci, vi];
    if (!want.has(N)) continue;
    want.set(N, vr[nl] * vr[nl] + vi[nl] * vi[nl]);
    outer = Math.max(outer, vr[0] ** 2 + vi[0] ** 2, vr[n - 1] ** 2 + vi[n - 1] ** 2);
  }
  return { T: Ns.map((N) => want.get(N)), outer };
}
var FIT_SCAN = { pointsPerWell: 8, wells: 12, maxWork: 15e6, maxRefineSteps: 25e4, moreOrders: 6 };
function fitScanPlan(Q, Ns, fMin = 5e-3, fMax = 0.5) {
  const Nmax = Math.max(...Ns);
  const df = Q / (4 * Nmax * FIT_SCAN.pointsPerWell);
  const points = Math.ceil((fMax - fMin) / df) + 1;
  const m = Math.max(1, Math.round(2 * Math.PI / Q / 0.05));
  const work = points * (m + Nmax / 8);
  const ok = work <= FIT_SCAN.maxWork;
  const reason = ok ? "" : `with periods up to ${Nmax} at Q\u2225 = ${Q.toPrecision(3)} the least-squares wells are about ${(Q / (4 * Nmax)).toPrecision(2)} wide in f, and resolving them over f in [${fMin}, ${fMax}] needs ${points} scan points, too many to run here; a coarser scan can return a side minimum far from the true f. Fit the points with fewer periods (the first dips), or a narrower range of f.`;
  return { points, work, ok, reason };
}
function fitCoupling(Q, series, fMin = 5e-3, fMax = 0.5) {
  if (series.length === 0) throw new RangeError("fit_coupling needs at least one (N, T) pair");
  const odd = series.find((p) => !(Number.isInteger(p.N) && p.N >= 1 && p.T >= 0 && p.T <= 1));
  if (odd) throw new RangeError(`each pair needs a whole number of periods from 1 and a transmission from 0 to 1 (got ${odd.N} and ${odd.T})`);
  const Ns = series.map((p) => p.N);
  const plan = fitScanPlan(Q, Ns, fMin, fMax);
  if (!plan.ok) throw new RangeError(`fit_coupling: ${plan.reason}`);
  const stepsOf = [...new Set(Ns)].map((N) => Math.round(N * 2 * Math.PI / Q / 0.05));
  const long = stepsOf.reduce((s, x) => s + x, 0) > FIT_SCAN.maxRefineSteps;
  const direct2 = (f, nl) => {
    const T = new Map([...new Set(Ns)].map((N) => [N, resonanceT(f, Q, N, { nl, dZ: 0.05 })]));
    return series.reduce((s, p) => s + (T.get(p.N) - p.T) ** 2, 0);
  };
  const scan = (f, nl) => {
    const r = resonanceSeries(f, Q, Ns, { nl, dZ: 0.05 });
    return { cost: r.T.reduce((s, T, i) => s + (T - series[i].T) ** 2, 0), outer: r.outer };
  };
  const logGrid = Array.from({ length: 81 }, (_, i) => fMin * (fMax / fMin) ** (i / 80));
  const lin = Array.from({ length: plan.points }, (_, i) => fMin + (fMax - fMin) * i / (plan.points - 1));
  const grid = [.../* @__PURE__ */ new Set([...logGrid, ...lin])].sort((x, y) => x - y);
  const usual = fitOn(grid.map((f) => ({ nl: ORDERS.usual, cost: scan(f, ORDERS.usual).cost })));
  if (usual.outer === void 0 && usual.rms <= OUTER_LIGHT) return usual;
  if (plan.work > FIT_SCAN.maxWork / FIT_SCAN.moreOrders) return usual;
  const more = fitOn(grid.map((f) => {
    let nl = ORDERS.usual;
    let r = scan(f, nl);
    while (nl < ORDERS.fit && r.outer > (nl === ORDERS.usual ? OUTER_LIGHT : 10 * ORDERS.settled)) r = scan(f, ++nl);
    return { nl, cost: r.cost };
  }));
  return more.rms < (usual.outer === void 0 ? 1 : 2) * usual.rms ? more : usual;
  function fitOn(scanned) {
    const costs = scanned.map((s) => s.cost);
    const wells = grid.map((_, i) => i).filter((i) => (i === 0 || costs[i] <= costs[i - 1]) && (i === grid.length - 1 || costs[i] <= costs[i + 1])).sort((x, y) => costs[x] - costs[y]).slice(0, FIT_SCAN.wells);
    const refine = (fn, a2, b2) => {
      const g = (Math.sqrt(5) - 1) / 2;
      let c2 = b2 - g * (b2 - a2);
      let d = a2 + g * (b2 - a2);
      let fc = fn(c2);
      let fd = fn(d);
      for (let i = 0; i < 60 && b2 - a2 > 1e-10 * b2; i++) {
        if (fc < fd) {
          b2 = d;
          d = c2;
          fd = fc;
          c2 = b2 - g * (b2 - a2);
          fc = fn(c2);
        } else {
          a2 = c2;
          c2 = d;
          fc = fd;
          d = a2 + g * (b2 - a2);
          fd = fn(d);
        }
      }
      return [a2, b2];
    };
    const bracket = (i) => [grid[Math.max(0, i - 1)], grid[Math.min(grid.length - 1, i + 1)]];
    let best = wells[0];
    let bestCost = Infinity;
    const ordersAt = (i) => Math.max(...scanned.slice(Math.max(0, i - 1), i + 2).map((s) => s.nl));
    for (const i of wells) {
      const cost2 = (f2) => scan(f2, ordersAt(i)).cost;
      const [a2, b2] = refine(cost2, ...bracket(i));
      const c2 = cost2(0.5 * (a2 + b2));
      if (c2 < bestCost) {
        bestCost = c2;
        best = i;
      }
    }
    const nl = ordersAt(best);
    const cost = (f2) => long ? scan(f2, nl).cost : direct2(f2, nl);
    const [a, b] = refine(cost, ...bracket(best));
    const f = 0.5 * (a + b);
    const outer = Math.max(...(long ? [Math.min(...Ns)] : [...new Set(Ns)]).map((N) => propagateModal([(Q - 1) / 2], f, constantQ(Q), N * 2 * Math.PI / Q, { nl }).outer));
    return { f, rms: Math.sqrt(cost(f) / series.length), nFullTransfer: Q / (4 * f), ...nl > ORDERS.usual ? { nl } : {}, ...outerIf(outer) };
  }
}

// ../../packages/engine/src/beam.ts
function spectrumOf(re, im) {
  const r = re.slice();
  const i = im.slice();
  fftshift(r, i, true);
  dft(r, i);
  fftshift(r, i);
  for (let k = 0; k < r.length; k++) {
    r[k] /= r.length;
    i[k] /= r.length;
  }
  return { re: r, im: i };
}
function fieldOf(re, im) {
  const r = re.slice();
  const i = im.slice();
  fftshift(r, i, true);
  dft(r, i, true);
  fftshift(r, i);
  for (let k = 0; k < r.length; k++) {
    r[k] *= r.length;
    i[k] *= r.length;
  }
  return { re: r, im: i };
}
function noisyBeam(spec = {}) {
  const dK = spec.dK ?? 5e-3;
  const Kmax = spec.Kmax ?? 2;
  const sigX = spec.sigmaX ?? 40;
  const rms = spec.noiseRms ?? 0.6;
  const w = spec.noiseWidth ?? 0.12;
  const n = Math.round(2 * Kmax / dK);
  const K2 = Float64Array.from({ length: n }, (_, i) => (i - Math.floor(n / 2)) * dK);
  const X2 = Float64Array.from({ length: n }, (_, i) => (i - Math.floor(n / 2)) * (2 * Math.PI / (n * dK)));
  const rng2 = createRng(spec.seed ?? 1);
  const nr = Float64Array.from({ length: n }, () => gaussian(rng2));
  const ni = Float64Array.from({ length: n }, () => gaussian(rng2));
  dft(nr, ni);
  fftshift(nr, ni);
  for (let i = 0; i < n; i++) {
    const g = Math.exp(-(K2[i] * K2[i]) / (2 * w * w));
    nr[i] *= g;
    ni[i] *= g;
  }
  fftshift(nr, ni, true);
  dft(nr, ni, true);
  let p = 0;
  for (let i = 0; i < n; i++) p += nr[i] * nr[i] + ni[i] * ni[i];
  const scale = rms / Math.sqrt(p / n);
  const fieldRe = new Float64Array(n);
  const fieldIm = new Float64Array(n);
  const cleanFieldRe = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const b = Math.exp(-(X2[i] * X2[i]) / (2 * sigX * sigX));
    cleanFieldRe[i] = b;
    fieldRe[i] = b * (1 + nr[i] * scale);
    fieldIm[i] = b * ni[i] * scale;
  }
  const s = spectrumOf(fieldRe, fieldIm);
  const c2 = spectrumOf(cleanFieldRe, new Float64Array(n));
  return { n, dK, K: K2, X: X2, fieldRe, fieldIm, specRe: s.re, specIm: s.im, cleanRe: c2.re, cleanIm: c2.im };
}
function filterSpectrum(beam, f, qpar, Zend, opts = {}, onStep) {
  const P = Math.round(1 / beam.dK);
  if (Math.abs(P * beam.dK - 1) > 1e-9) throw new RangeError("1/dK must be an integer so that the orders K + l land on the grid");
  const m = propagateModal(beam.K, f, qpar, Zend, opts, onStep);
  const n = beam.n;
  const nl = m.nl;
  const w = 2 * nl + 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const leaves = nl > 3;
  for (let j = 0; j < w; j++) {
    const shift = (j - nl) * P;
    for (let i = 0; i < n; i++) {
      if (leaves && (i + shift < 0 || i + shift >= n)) continue;
      const ar = m.re[i * w + j];
      const ai = m.im[i * w + j];
      const t = ((i + shift) % n + n) % n;
      re[t] += ar * beam.specRe[i] - ai * beam.specIm[i];
      im[t] += ar * beam.specIm[i] + ai * beam.specRe[i];
    }
  }
  return { re, im, modal: m };
}
function varianceX(re, im, K2, Z, fr, fi) {
  const n = K2.length;
  const m = Math.floor(n / 2);
  for (let k = 0; k < n; k++) {
    const ph = -K2[k] * K2[k] * Z - 2 * Math.PI * (k * m % n) / n;
    const c3 = Math.cos(ph);
    const sn = Math.sin(ph);
    fr[k] = re[k] * c3 - im[k] * sn;
    fi[k] = re[k] * sn + im[k] * c3;
  }
  dft(fr, fi, true);
  const dK = K2[1] - K2[0];
  const L = 2 * Math.PI / dK;
  const dX = L / n;
  let w = 0, cr = 0, ci = 0;
  for (let j = 0; j < n; j++) {
    const p = fr[j] * fr[j] + fi[j] * fi[j];
    const t = 2 * Math.PI * (j - m) / n;
    w += p;
    cr += p * Math.cos(t);
    ci += p * Math.sin(t);
  }
  const c2 = Math.atan2(ci, cr) / (2 * Math.PI) * L;
  let d1 = 0, d2 = 0;
  for (let j = 0; j < n; j++) {
    const p = fr[j] * fr[j] + fi[j] * fi[j];
    let d = (j - m) * dX - c2;
    d -= L * Math.floor(d / L + 0.5);
    d1 += p * d;
    d2 += p * d * d;
  }
  d1 /= w;
  return d2 / w - d1 * d1;
}
var WAIST_SEARCH = { halfWidth: 400, points: 81, maxWindows: 400 };
function secondMoments(re, im, K2, zHint = 0) {
  const n = K2.length;
  let norm = 0;
  let k1 = 0;
  for (let i = 0; i < n; i++) {
    const p = re[i] * re[i] + im[i] * im[i];
    norm += p;
    k1 += K2[i] * p;
  }
  const Kc = k1 / norm;
  let k2 = 0;
  for (let i = 0; i < n; i++) k2 += (K2[i] - Kc) ** 2 * (re[i] * re[i] + im[i] * im[i]);
  const sK = Math.sqrt(k2 / norm);
  const fr = new Float64Array(n);
  const fi = new Float64Array(n);
  const v = (Z) => varianceX(re, im, K2, Z, fr, fi);
  const { halfWidth: H, points: nZ, maxWindows } = WAIST_SEARCH;
  const h2 = 2 * H / (nZ - 1);
  let centre = zHint;
  let best = { v: Infinity, Z: zHint };
  let vals = [];
  let at = 0;
  for (let it = 0; it < maxWindows; it++) {
    vals = Array.from({ length: nZ }, (_, s) => v(centre - H + h2 * s));
    at = 0;
    for (let s = 1; s < nZ; s++) if (vals[s] < vals[at]) at = s;
    best = { v: vals[at], Z: centre - H + h2 * at };
    if (at > 0 && at < nZ - 1) break;
    centre = best.Z;
  }
  if (at > 0 && at < nZ - 1) {
    const den = vals[at - 1] - 2 * vals[at] + vals[at + 1];
    if (den > 0) {
      const Z = best.Z + 0.5 * h2 * (vals[at - 1] - vals[at + 1]) / den;
      const vz = v(Z);
      if (vz < best.v) best = { v: vz, Z };
    }
  }
  const sX = Math.sqrt(Math.max(best.v, 0));
  return { sigmaK: sK, sigmaX: sX, zWaist: best.Z, M2: 2 * sK * sX };
}
var masked = (re, im, m) => ({
  re: re.map((v, i) => m(i) ? v : 0),
  im: im.map((v, i) => m(i) ? v : 0)
});
function cleaningMetrics(beam, out, aperture = 0.5, band = [0.05, 0.185], zEnd2 = 0) {
  const { K: K2 } = beam;
  const ap = (i) => Math.abs(K2[i]) < aperture;
  const inBand = (i) => Math.abs(K2[i]) > band[0] && Math.abs(K2[i]) < band[1];
  let pin = 0, pkept = 0, bandIn = 0, bandOut = 0;
  for (let i = 0; i < beam.n; i++) {
    const a = beam.specRe[i] ** 2 + beam.specIm[i] ** 2;
    const b = out.re[i] ** 2 + out.im[i] ** 2;
    pin += a;
    if (ap(i)) pkept += b;
    if (inBand(i)) {
      bandIn += a;
      bandOut += b;
    }
  }
  const sIn = masked(beam.specRe, beam.specIm, ap);
  const sOut = masked(out.re, out.im, ap);
  const sClean = masked(beam.cleanRe, beam.cleanIm, ap);
  const before = secondMoments(sIn.re, sIn.im, K2);
  const after = secondMoments(sOut.re, sOut.im, K2, -zEnd2);
  const clean = secondMoments(sClean.re, sClean.im, K2);
  return {
    energyKeptInAperture: pkept / pin,
    energyInBandBefore: bandIn / pin,
    energyInBandAfter: bandOut / pin,
    M2In: before.M2,
    M2Out: after.M2,
    M2CleanGaussian: clean.M2,
    before,
    after
  };
}

// ../../packages/engine/src/filter-rcwa.ts
function harmonicLayer(c2, dn, n0, M2, thickness, key) {
  const size2 = 4 * M2 + 1;
  const re = new Float64Array(size2);
  const im = new Float64Array(size2);
  const e = n0 * n0;
  re[2 * M2] = e * (1 + dn * dn * c2 * c2 / 2);
  if (M2 >= 1) re[2 * M2 + 1] = re[2 * M2 - 1] = e * dn * c2;
  if (M2 >= 1) re[2 * M2 + 2] = re[2 * M2 - 2] = e * dn * dn * c2 * c2 / 4;
  return { key, thickness, re, im };
}
function harmonicCrystalLayers(s, M2 = 8, slicesPerPeriod = 16) {
  const dn = s.dnRel;
  if (s.Q0 === s.Q1) {
    const dPar = dParFromQ(s, s.Q0) / s.dPerpUm;
    const period2 = Array.from({ length: slicesPerPeriod }, (_, j) => {
      const c2 = Math.cos(2 * Math.PI * (j + 0.5) / slicesPerPeriod);
      return harmonicLayer(c2, dn, s.n0, M2, dPar / slicesPerPeriod, `h${c2.toPrecision(17)}`);
    });
    return { period: period2, repeats: s.N };
  }
  const nrm = normalised3(s, 1, dn);
  const Ze = zEnd(s);
  const lengthD = Ze * 2 * nrm.k / (nrm.qPerp * nrm.qPerp) / s.dPerpUm;
  const nSlices = Math.max(slicesPerPeriod, Math.round(s.N * slicesPerPeriod));
  const dz = lengthD / nSlices;
  const period = Array.from({ length: nSlices }, (_, j) => {
    const Z = (j + 0.5) / nSlices * Ze;
    const phi = s.Q0 * Z + (s.Q1 - s.Q0) * Z * Z / (2 * Ze);
    return harmonicLayer(Math.cos(phi), dn, s.n0, M2, dz, `c${j}`);
  });
  return { period, repeats: 1 };
}
function rcwaFilterT0(s, thetasRad, M2 = 8, slicesPerPeriod = 16, kernel = getKernel(), onPoint) {
  const { period, repeats } = harmonicCrystalLayers(s, M2, slicesPerPeriod);
  const w = s.dPerpUm / s.lambdaUm;
  const T0 = [];
  const T = [];
  const R = [];
  for (const th of thetasRad) {
    const p = slabPoint(period, repeats, M2, w, th, s.n0, kernel);
    T0.push(p.Tm[M2]);
    T.push(p.T);
    R.push(p.R);
    onPoint?.({ ...p, T0: p.Tm[M2], theta: th });
  }
  return { T0, T, R };
}

// ../../packages/engine/src/filter-solve.ts
function filterSpecOf(s) {
  const fl = s.filter;
  const dn = fl.voxel ? voxelDn(fl.voxel.dnPeak, fl.n0, fl.voxel.dutyX, fl.voxel.dutyZ).dnRel : fl.dnRel;
  return { n0: fl.n0, lambdaUm: fl.lambdaNm / 1e3, dPerpUm: fl.dPerpUm, Q0: fl.Q0, Q1: fl.Q1, dnRel: dn, N: fl.N };
}
function kMaxFor(s) {
  const edge = Math.max(Math.abs(s.Q0 - 1), Math.abs(s.Q1 - 1)) / 2;
  const kq = 2 * Math.PI * s.n0 / s.lambdaUm / (2 * Math.PI / s.dPerpUm);
  return Math.min(Math.max(0.3, 1.5 * edge + 0.1), 0.35 * kq);
}
function resonanceBandK(s) {
  const a = Math.abs(s.Q0 - 1) / 2;
  const b = Math.abs(s.Q1 - 1) / 2;
  if ((s.Q0 - 1) * (s.Q1 - 1) < 0) return [0, Math.max(a, b)];
  return [Math.min(a, b), Math.max(a, b)];
}
var intDeg = (s, k) => angleFromK(s, k, false);
function refineDip(s, tr, opts = {}) {
  const Ze = zEnd(s);
  const q2 = linearChirp(s.Q0, s.Q1, Ze);
  const T = (K3) => propagateModal([K3], tr.f, q2, Ze, { nl: tr.nl, ...opts }).T[0];
  let i = -1;
  tr.K.forEach((k, j) => {
    if (k >= 0 && (i < 0 || tr.T[j] < tr.T[i])) i = j;
  });
  let a = tr.K[Math.max(i - 1, 0)];
  let b = tr.K[Math.min(i + 1, tr.K.length - 1)];
  a = Math.max(a, 0);
  const g = (Math.sqrt(5) - 1) / 2;
  let c2 = b - g * (b - a);
  let d = a + g * (b - a);
  let fc = T(c2);
  let fd = T(d);
  for (let it = 0; it < 40 && b - a > 1e-9; it++) {
    if (fc < fd) {
      b = d;
      d = c2;
      fd = fc;
      c2 = b - g * (b - a);
      fc = T(c2);
    } else {
      a = c2;
      c2 = d;
      fc = fd;
      d = a + g * (b - a);
      fd = T(d);
    }
  }
  const K2 = fc < fd ? c2 : d;
  const best = Math.min(fc, fd, tr.T[i]);
  const Kb = best === tr.T[i] ? tr.K[i] : K2;
  return { K: Kb, T: best, internalDeg: angleFromK(s, Kb, false), externalDeg: angleFromK(s, Kb, true) };
}
function transferSummary(s, tr) {
  const pos = tr.K.map((k, i) => [k, tr.T[i]]).filter(([k]) => k >= 0);
  const dip = pos.reduce((a, b) => b[1] < a[1] ? b : a);
  const atEdge = dip === pos[pos.length - 1] && pos.length > 1;
  const aI = filterAngles(s, s.Q0);
  const aE = filterAngles(s, s.Q1);
  return {
    f: tr.f,
    beta: tr.beta,
    lengthMm: tr.lengthUm / 1e3,
    dParUm: [dParFromQ(s, s.Q0), dParFromQ(s, s.Q1)],
    dipInternalDeg: intDeg(s, dip[0]),
    dipExternalDeg: angleFromK(s, dip[0], true),
    dipT: dip[1],
    ...atEdge ? { dipAtEdge: true } : {},
    TOnAxis: tr.TOnAxis,
    predicted: { internalDeg: [aI.internalDeg, aE.internalDeg], externalDeg: [aI.externalDeg, aE.externalDeg] },
    halfTBandsExtDeg: tr.halfTBandsExtDeg,
    rejection10dBExtDeg: tr.rejection10dBExtDeg,
    halfTBandsIntDeg: tr.halfTBandsK.map(([a, b]) => [intDeg(s, a), intDeg(s, b)])
  };
}
function solveFilter(state, opts = {}) {
  const kernel = opts.kernel ?? getKernel();
  const s = filterSpecOf(state);
  const Kmax = kMaxFor(s);
  const tr = filterTransfer(s, 241, Kmax, {}, (fraction) => opts.onProgress?.({ phase: "transfer", fraction }));
  const summary = transferSummary(s, tr);
  const b = state.filter.beam;
  const beam = noisyBeam({ sigmaX: b.sigmaX, noiseRms: b.noiseRms, noiseWidth: b.noiseWidth, seed: b.seed });
  const Ze = zEnd(s);
  const out = filterSpectrum(beam, tr.f, linearChirp(s.Q0, s.Q1, Ze), Ze, { nl: tr.nl }, (fraction) => opts.onProgress?.({ phase: "beam", fraction }));
  const ends = [Math.min(s.Q0, s.Q1) / 2 - 0.5, Math.max(s.Q0, s.Q1) / 2 - 0.5].map(Math.abs).sort((x, y) => x - y);
  const crossing2 = (s.Q0 - 1) * (s.Q1 - 1) < 0;
  const resonance = crossing2 ? [0, ends[1]] : ends;
  const bandK = resonance[1] > resonance[0] + 1e-9 ? resonance : [Math.max(0, resonance[0] - 0.02), resonance[0] + 0.02];
  const metrics = cleaningMetrics(beam, out, b.aperture, bandK, Ze);
  const Kgrid = Math.max(...beam.K.map(Math.abs));
  const bandRow = beamBandRow(bandK, Kgrid);
  const qp = 2 * Math.PI / s.dPerpUm;
  const apMask = (re, im) => ({
    re: re.map((v, i) => Math.abs(beam.K[i]) < b.aperture ? v : 0),
    im: im.map((v, i) => Math.abs(beam.K[i]) < b.aperture ? v : 0)
  });
  const waist = (spec, Z) => {
    const m = apMask(spec.re, spec.im);
    for (let i = 0; i < beam.n; i++) {
      const ph = -beam.K[i] * beam.K[i] * Z;
      const c2 = Math.cos(ph);
      const sn = Math.sin(ph);
      const r = m.re[i];
      m.re[i] = r * c2 - m.im[i] * sn;
      m.im[i] = r * sn + m.im[i] * c2;
    }
    return fieldOf(m.re, m.im);
  };
  const nb = waist({ re: beam.specRe, im: beam.specIm }, metrics.before.zWaist);
  const na = waist(out, metrics.after.zWaist);
  const step = 2;
  const idx = Array.from({ length: Math.floor(beam.n / step) }, (_, i) => i * step);
  const xr = 4 * b.sigmaX;
  const xi = idx.filter((i) => Math.abs(beam.X[i]) <= xr);
  const ki = Array.from({ length: beam.n }, (_, i) => i).filter((i) => Math.abs(beam.K[i]) <= Math.max(b.aperture, Kmax));
  const p2 = (re, im, i) => re[i] * re[i] + im[i] * im[i];
  const result = {
    kind: "filter",
    request: { spec: s, beam: b },
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    transfer: tr,
    summary,
    beam: {
      metrics,
      xUm: xi.map((i) => beam.X[i] / qp),
      nearBefore: xi.map((i) => p2(nb.re, nb.im, i)),
      nearAfter: xi.map((i) => p2(na.re, na.im, i)),
      angleDeg: ki.map((i) => angleFromK(s, beam.K[i], true)),
      farBefore: ki.map((i) => p2(beam.specRe, beam.specIm, i)),
      farAfter: ki.map((i) => p2(out.re, out.im, i)),
      bandK,
      ...bandRow ? { bandOffGrid: bandK[0] >= Kgrid ? "whole" : "part" } : {}
    },
    trust: [
      couplingRow(tr.f),
      ...nonNull(ordersKeptRow(tr)),
      ...nonNull(outerOrdersRow(tr.outer, tr.nl)),
      obliquityRow(Kmax * (2 * Math.PI / s.dPerpUm) / (2 * Math.PI * s.n0 / s.lambdaUm)),
      ...nonNull(resonanceRangeRow(resonanceBandK(s), Kmax)),
      ...nonNull(bandRow),
      modalEnergyRow(Math.max(tr.energyError, out.modal.energyError)),
      paraxialConvergenceRow(null)
    ]
  };
  return { ...result, hash: hashOf(result) };
}
var nonNull = (x) => x === null ? [] : [x];
var spanFits = (mid, span) => mid - span / 2 >= LIMITS.Q[0] && mid + span / 2 <= LIMITS.Q[1];
function filterSweep(state, param, values, onRow) {
  const base = filterSpecOf(state);
  const mid = 0.5 * (base.Q0 + base.Q1);
  return values.slice(0, 16).filter((v) => param !== "chirpSpan" || spanFits(mid, v)).map((v, i) => {
    const s = param === "dPerpUm" ? { ...base, dPerpUm: v } : param === "dnRel" ? { ...base, dnRel: v } : param === "N" ? { ...base, N: Math.round(v) } : { ...base, Q0: mid - v / 2, Q1: mid + v / 2 };
    const t = filterTransfer(s, 161, kMaxFor(s), { dZ: 0.1 });
    const row = {
      value: v,
      f: t.f,
      beta: t.beta,
      lengthMm: t.lengthUm / 1e3,
      minT: t.minT,
      TOnAxis: t.TOnAxis,
      width10dBExtDeg: t.rejection10dBExtDeg.reduce((a, [lo, hi]) => a + hi - lo, 0),
      halfTBandsExtDeg: t.halfTBandsExtDeg,
      ...t.moved !== void 0 ? { nl: t.nl, moved: t.moved } : {},
      ...t.outer !== void 0 ? { outer: t.outer } : {}
    };
    onRow?.(row, i);
    return row;
  });
}
function filterFit(state, series) {
  const s = filterSpecOf(state);
  const fit2 = fitCoupling(0.5 * (s.Q0 + s.Q1), series);
  return { ...fit2, dnRel: fit2.f / couplingF(s, 1) };
}

// ../../packages/engine/src/validation-data.ts
var VALIDATION_DATA = { "convergence": { "reference": { "TM_b1": 0.2747065704339872, "TM_b2": 0.5488375551550362, "TE_b2": 0.46168110547351504, "TE_b1": 0.5488555872912552 }, "rows": { "M5": { "TM_b1": 0.27474077399429997, "TM_b2": 0.5492358352159673, "TE_b2": 0.46182611028773396, "TE_b1": 0.5494135955631999 }, "M7": { "TM_b1": 0.27471870758984557, "TM_b2": 0.5489825675781639, "TE_b2": 0.46172781290147624, "TE_b1": 0.5490266325010715 }, "M10": { "TM_b1": 0.2747108931945537, "TM_b2": 0.5488825403956622, "TE_b2": 0.4616965727034948, "TE_b1": 0.5489106683117893 } } }, "limits": { "thetaDeg": [0, 0.125, 0.25, 0.37500000000000006, 0.5, 0.625, 0.7500000000000001, 0.875, 1, 1.125, 1.25, 1.375, 1.5000000000000002, 1.625, 1.75, 1.8749999999999998, 2, 2.125, 2.25, 2.375, 2.5, 2.625, 2.75, 2.875, 3.0000000000000004, 3.125, 3.25, 3.375, 3.5, 3.6250000000000004, 3.7499999999999996, 3.875, 4, 4.125, 4.25, 4.375, 4.5, 4.625, 4.75, 4.875, 5], "rows": [{ "dnRel": 1e-3, "f": 0.025776880573212643, "rcwa": [1, 0.998, 0.9935, 0.9903, 0.9912, 0.9957, 0.9997, 0.9982, 0.9895, 0.9785, 0.9737, 0.9808, 0.9949, 0.998, 0.9661, 0.883, 0.7544, 0.6126, 0.5056, 0.4747, 0.5335, 0.6595, 0.8059, 0.9245, 0.9879, 0.999, 0.9824, 0.966, 0.9654, 0.9786, 0.9936, 1, 0.9963, 0.9891, 0.986, 0.9893, 0.9958, 0.9998, 0.9988, 0.9949, 0.9923], "paraxial": [1, 0.9981, 0.9939, 0.9906, 0.991, 0.995, 0.9993, 0.999, 0.9919, 0.9811, 0.974, 0.9776, 0.9905, 0.9996, 0.9824, 0.9192, 0.8071, 0.6682, 0.5441, 0.4789, 0.498, 0.5951, 0.7345, 0.8687, 0.9606, 0.9979, 0.994, 0.9752, 0.9641, 0.9689, 0.9835, 0.9963, 0.9999, 0.995, 0.9883, 0.9862, 0.9901, 0.9962, 0.9998, 0.9989, 0.9952] }, { "dnRel": 2e-3, "f": 0.051553761146425285, "rcwa": [0.9989, 0.9921, 0.9764, 0.9637, 0.9643, 0.9787, 0.9956, 0.9972, 0.9729, 0.9314, 0.8993, 0.9029, 0.9438, 0.9878, 0.9758, 0.8525, 0.609, 0.3114, 0.0755, 5e-3, 0.1349, 0.4085, 0.709, 0.9234, 0.9993, 0.9636, 0.892, 0.8556, 0.8794, 0.9386, 0.9879, 0.9989, 0.9771, 0.9509, 0.9453, 0.9634, 0.9882, 0.9999, 0.9925, 0.9769, 0.9688], "paraxial": [0.998, 0.9919, 0.978, 0.9658, 0.9644, 0.9762, 0.9929, 0.9982, 0.9802, 0.9427, 0.906, 0.896, 0.9254, 0.9756, 0.9926, 0.9134, 0.7115, 0.4277, 0.1578, 0.0106, 0.0521, 0.2659, 0.5624, 0.8263, 0.9746, 0.9942, 0.9354, 0.8729, 0.8587, 0.8974, 0.956, 0.9948, 0.9961, 0.9717, 0.9488, 0.9472, 0.9663, 0.9896, 1, 0.9928, 0.9779] }, { "dnRel": 5e-3, "f": 0.12888440286606323, "rcwa": [0.844, 0.8723, 0.931, 0.9631, 0.9279, 0.8468, 0.7926, 0.8131, 0.89, 0.9721, 0.9806, 0.818, 0.5596, 0.3923, 0.3237, 0.2919, 0.2966, 0.3461, 0.3994, 0.3999, 0.3599, 0.2909, 0.2102, 0.1728, 0.2284, 0.3942, 0.6348, 0.866, 0.9906, 0.9679, 0.84, 0.707, 0.6662, 0.7444, 0.8821, 0.9835, 0.9888, 0.9145, 0.8337, 0.8157, 0.8725], "paraxial": [0.8436, 0.8717, 0.9349, 0.9733, 0.9387, 0.8572, 0.7952, 0.7954, 0.8689, 0.9696, 0.9597, 0.7804, 0.593, 0.4857, 0.3875, 0.3078, 0.2989, 0.3486, 0.3946, 0.4076, 0.3935, 0.3378, 0.2552, 0.1904, 0.1883, 0.2856, 0.4829, 0.7252, 0.9216, 0.9991, 0.9415, 0.8057, 0.6918, 0.6765, 0.7665, 0.8988, 0.9884, 0.9872, 0.9142, 0.8364, 0.8168] }, { "dnRel": 0.01, "f": 0.25776880573212646, "rcwa": [0.6621, 0.6534, 0.6872, 0.7524, 0.7349, 0.7125, 0.7632, 0.7533, 0.7363, 0.9014, 0.7252, 0.1149, 0.1407, 0.6098, 0.6238, 0.4323, 0.3167, 0.2573, 0.2962, 0.2473, 0.0746, 43e-4, 0.0153, 0.0504, 0.1628, 0.3061, 0.5127, 0.7432, 0.9049, 0.9928, 0.9397, 0.7568, 0.5377, 0.3709, 0.3458, 0.4881, 0.7293, 0.9357, 0.988, 0.8727, 0.6981], "paraxial": [0.6322, 0.6672, 0.7216, 0.7278, 0.7357, 0.7556, 0.7097, 0.6702, 0.8197, 0.8358, 0.3022, 0.0277, 0.5059, 0.7806, 0.6154, 0.471, 0.3625, 0.323, 0.3288, 0.2055, 0.0511, 0.0117, 59e-4, 0.0236, 0.0936, 0.1972, 0.3769, 0.587, 0.7834, 0.9491, 0.9943, 0.9083, 0.7307, 0.5149, 0.3644, 0.3602, 0.5096, 0.7391, 0.9259, 0.9767, 0.8965] }, { "dnRel": 0.02, "f": 0.5155376114642529 }, { "dnRel": 0.05, "f": 1.2888440286606322 }, { "dnRel": 0.1, "f": 2.5776880573212644 }, { "dnRel": 0.2, "f": 5.155376114642529 }] }, "noisySeed1": { "energyKeptInAperture": 0.7996316257582936, "energyInBandBefore": 0.04331505561270586, "energyInBandAfter": 0.004506935414011695, "M2In": 2.003779506441124, "M2Out": 2.082393008047533, "M2CleanGaussian": 1.0000000000000215 }, "supercollimation": { "eps12.1_bulkSi_r0.25": { "omega": 0.19039548771963766, "sOverGM": 0.8175813124080544 }, "eps12.1_bulkSi_r0.3": { "omega": 0.18784904733479252, "sOverGM": 0.7496221436184332 }, "eps12.1_bulkSi_r0.35": { "omega": 0.1908713820868001, "sOverGM": 0.69437958552259 }, "eps8.4_slab_effective_r0.25": { "omega": 0.23005530086436277, "sOverGM": 0.8308272413438968 }, "eps8.4_slab_effective_r0.3": { "omega": 0.2273835417846553, "sOverGM": 0.7669230395810793 }, "eps8.4_slab_effective_r0.35": { "omega": 0.2308829628678461, "sOverGM": 0.7146733584649609 } } };

// ../../packages/engine/src/validation.ts
var fmt = (x, digits = 6) => {
  if (!Number.isFinite(x)) return String(x);
  const a = Math.abs(x);
  return a !== 0 && (a < 1e-3 || a >= 1e5) ? x.toExponential(3) : Number(x.toFixed(digits)).toString();
};
function near(name2, got, want, tol, expected = `${fmt(want)} \xB1 ${fmt(tol)}`) {
  return { name: name2, raw: got, value: fmt(got), expected, pass: Math.abs(got - want) <= tol };
}
function rel(name2, got, want, r) {
  return { name: name2, raw: got, value: fmt(got, 9), expected: `${fmt(want, 9)} to ${fmt(r)} relative`, pass: Math.abs(got - want) <= r * Math.abs(want) };
}
function atMost(name2, got, bound, expected = `\u2264 ${fmt(bound)}`) {
  return { name: name2, raw: got, value: fmt(got), expected, pass: got <= bound };
}
function atLeast(name2, got, bound, expected = `\u2265 ${fmt(bound)}`) {
  return { name: name2, raw: got, value: fmt(got), expected, pass: got >= bound };
}
function same(name2, got, want) {
  return { name: name2, value: got, expected: want, pass: got === want };
}
var linspace3 = (a, b, n) => Array.from({ length: n }, (_, i) => n === 1 ? a : a + (b - a) * i / (n - 1));
var RODS = { lattice: "square", radius: 0.2, epsIn: 8.9, epsOut: 1 };
var X = [Math.PI, 0];
var M_PT = [Math.PI, Math.PI];
var rodsGap = {
  id: "3.1",
  section: "\xA73.1",
  title: "Square lattice of \u03B5 = 8.9 rods: the TM gap",
  estimateSeconds: 2.9,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const tm = bandStructure({ structure: RODS, polarisation: "TM", M: 10 }, kernel);
    const te = bandStructure({ structure: RODS, polarisation: "TE", M: 10 }, kernel);
    record("TM bands, M = 10", tm.bands.flat());
    record("TE bands, M = 10", te.bands.flat());
    const gaps = findGaps(tm.bands, { maxBand: 4 });
    const g = gaps[0];
    const label = (i) => tm.path.ticks.find((t) => t.index === i)?.label ?? "between points";
    return [
      same("TM gaps among bands 1\u20134 (M = 10)", String(gaps.length), "1"),
      near("TM gap bottom (a/\u03BB)", g?.bottom ?? NaN, 0.3224, 5e-4),
      near("TM gap top (a/\u03BB)", g?.top ?? NaN, 0.4425, 5e-4),
      near("gap/midgap (%)", 100 * (g?.gapMidgap ?? NaN), 31.4, 0.1),
      same("band-1 maximum at", label(g?.bottomAt), "M"),
      same("band-2 minimum at", label(g?.topAt), "X"),
      same("TE gaps among bands 1\u20134", String(findGaps(te.bands, { maxBand: 4 }).length), "0")
    ];
  }
};
var convergence = {
  id: "3.2",
  section: "\xA73.2",
  title: "Plane-wave convergence of the TM and TE band edges",
  estimateSeconds: 0.2,
  usesKernel: true,
  run(kernel) {
    const edges = [["TM_b1", "TM", X, 0], ["TM_b2", "TM", M_PT, 1], ["TE_b2", "TE", X, 1], ["TE_b1", "TE", M_PT, 0]];
    const out = [];
    for (const M2 of [5, 7, 10]) {
      const eps = inverseEpsilon(RODS, M2);
      const row = VALIDATION_DATA.convergence.rows[`M${M2}`];
      for (const [key, pol, k, j] of edges) {
        const got = frequenciesAt(eps, k, pol, 4, kernel)[j];
        const want = row[key];
        out.push(rel(`M = ${M2}, ${key.replace("_b", " band ")}: \xA72.2 column`, got, want, 1e-8));
        if (M2 === 7) {
          const ref = VALIDATION_DATA.convergence.reference[key];
          out.push(atMost(`M = 7, ${key.replace("_b", " band ")}: error against M = 20`, Math.abs(got - ref) / ref, pol === "TM" ? 3e-4 : 5e-4));
        }
      }
    }
    return out;
  }
};
var hexHoles = {
  id: "3.3",
  section: "\xA73.3",
  title: "Hexagonal lattice of air holes in \u03B5 = 13: TE and complete gaps",
  estimateSeconds: 2.8,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const bs = (r, pol) => {
      const b = bandStructure({ structure: { lattice: "hex", radius: r, epsIn: 1, epsOut: 13 }, polarisation: pol, M: 8, nPerSegment: 24 }, kernel);
      record(`${pol} bands, r = ${r}`, b.bands.flat());
      return b;
    };
    const te = findGaps(bs(0.48, "TE").bands, { maxBand: 4 });
    const tm = findGaps(bs(0.48, "TM").bands, { maxBand: 4 });
    const te12 = te.find((x) => x.betweenBands[0] === 1);
    const tm23 = tm.find((x) => x.betweenBands[0] === 2);
    const complete = completeGaps(te, tm);
    return [
      near("r = 0.48: TE gap bottom", te12?.bottom ?? NaN, 0.36314, 5e-4),
      near("r = 0.48: TE gap top", te12?.top ?? NaN, 0.53028, 5e-4),
      near("r = 0.48: TM gap bottom (bands 2\u20133)", tm23?.bottom ?? NaN, 0.42977, 5e-4),
      near("r = 0.48: TM gap top", tm23?.top ?? NaN, 0.52006, 5e-4),
      near("r = 0.48: complete gap/midgap (%)", 100 * (complete[0]?.gapMidgap ?? NaN), 19, 0.1),
      same("r = 0.30: TM gaps among bands 1\u20134", String(findGaps(bs(0.3, "TM").bands, { maxBand: 4 }).length), "0")
    ];
  }
};
var bragg = {
  id: "3.4",
  section: "\xA73.4",
  title: "1D Bragg stack against the analytic dispersion",
  estimateSeconds: 0.05,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const nH = 2.3, nL = 1.45;
    const cell = quarterWaveCell(nH, nL, 1);
    const L = cell[0].thickness + cell[1].thickness;
    const f = (nu) => bilayerBlochCos(nH, cell[0].thickness, nL, cell[1].thickness, L / nu) + 1;
    const root2 = (a, b) => {
      let fa = f(a);
      for (let i = 0; i < 200 && b - a > 1e-16; i++) {
        const m = 0.5 * (a + b);
        const fm = f(m);
        if (fm * fa > 0) {
          a = m;
          fa = fm;
        } else b = m;
      }
      return 0.5 * (a + b);
    };
    const lo = root2(0.15, L);
    const hi = root2(L, 0.45);
    const [atPi] = bands1D(cell, [Math.PI], 40, 4, kernel);
    const T = response1D({ incident: 1, layers: periodicLayers(cell, 20), exit: 1 }, 1).T;
    record("1D PWE bands at k = \u03C0/\u039B and 0.7, M = 40", [...atPi, ...bands1D(cell, [0.7], 40, 4, kernel)[0]]);
    return [
      near("quarterWaveGapMidgap(2.3, 1.45), vendored", quarterWaveGapMidgap(nH, nL), 0.291131, 5e-7),
      rel("1D PWE (M = 40) lower edge vs analytic", atPi[0], lo, 1e-5),
      rel("1D PWE upper edge vs analytic", atPi[1], hi, 1e-5),
      rel("TMM midgap T, 20 periods", T, 387e-10, 0.01)
    ];
  }
};
var slab = {
  id: "3.5",
  section: "\xA73.5",
  title: "PWE against RCWA on 8 rows of the rod lattice: normal incidence",
  estimateSeconds: 3.2,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const row = rodRowLayers(0.2, 8.9, 1, 12, 16);
    const ws = linspace3(0.2, 0.55, 176);
    const pts = ws.map((w) => slabPoint(row, 8, 12, w, 0, 1, kernel));
    record("T, normal incidence, 8 rows", pts.map((p) => p.T));
    record("R, normal incidence, 8 rows", pts.map((p) => p.R));
    const below = ws.filter((_, i) => pts[i].T < 0.01);
    const fX = frequenciesAt(inverseEpsilon(RODS, 10), X, "TM", 2, kernel);
    const energy = Math.max(...pts.map((p) => Math.abs(p.R + p.T - 1)));
    const app = rodRowLayers(0.2, 8.9, 1, 12, 16, 0.5, sliceRule("TM"));
    const appBelow = ws.filter((w) => Math.min(Math.abs(w - fX[0]), Math.abs(w - fX[1])) < 0.02 && slabPoint(app, 8, 12, w, 0, 1, kernel).T < 0.01);
    return [
      same("frequencies with T < 1e-2 form one range", String(below.length === ws.filter((w) => w >= Math.min(...below) && w <= Math.max(...below)).length), "true"),
      near("stop band (T < 1e-2) lower edge vs band 1 at X", Math.min(...below), fX[0], 0.01, `${fmt(fX[0], 5)} \xB1 0.01`),
      near("stop band upper edge vs band 2 at X", Math.max(...below), fX[1], 0.01, `${fmt(fX[1], 5)} \xB1 0.01`),
      near("lower edge with the app's own slices", Math.min(...appBelow), fX[0], 0.01, `${fmt(fX[0], 5)} \xB1 0.01`),
      near("upper edge with the app's own slices", Math.max(...appBelow), fX[1], 0.01, `${fmt(fX[1], 5)} \xB1 0.01`),
      atMost("max |R + T \u2212 1|", energy, 1e-10)
    ];
  }
};
var slab30 = {
  id: "3.5b",
  section: "\xA73.5",
  title: "PWE against RCWA on 8 rows: projected bands at 30\xB0",
  estimateSeconds: 21,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const row = rodRowLayers(0.2, 8.9, 1, 12, 16);
    const th = Math.PI / 6;
    const w30 = linspace3(0.22, 0.5, 113);
    const eps7 = inverseEpsilon(RODS, 7);
    const pts = w30.map((w) => slabPoint(row, 8, 12, w, th, 1, kernel));
    const allowed = w30.map((w) => projectedAllowed(eps7, 2 * Math.PI * w * Math.sin(th), w, "TM", 25, 4, kernel));
    const T30 = pts.map((p) => p.T);
    record("T at 30\xB0, 8 rows", T30);
    record("projected-band mask at 30\xB0", allowed.map(Number));
    const forb = T30.filter((_, i) => !allowed[i]);
    const allw = T30.filter((_, i) => allowed[i]);
    return [
      same("forbidden \u03C9 with T < 0.05", `${forb.filter((t) => t < 0.05).length} of ${forb.length}`, `${forb.length} of ${forb.length}`),
      atLeast("allowed \u03C9 with T > 0.05 (fraction)", allw.filter((t) => t > 0.05).length / allw.length, 0.85),
      atMost("max |R + T \u2212 1|", Math.max(...pts.map((p) => Math.abs(p.R + p.T - 1))), 1e-10)
    ];
  }
};
var selfCollimation = {
  id: "3.6",
  section: "\xA73.6",
  title: "Self-collimation of the rod lattice, TM band 1",
  estimateSeconds: 8.9,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const eps = inverseEpsilon(RODS, 10);
    const c2 = curvatureAlongGM(eps, "TM", 0, {}, kernel);
    record("\u03C9 along \u0393\u2013M", c2.omega);
    record("\u03C9\u2225 along \u0393\u2013M", c2.omegaPar);
    record("\u03C9\u22A5\u22A5 along \u0393\u2013M", c2.omegaPerp2);
    const sc = selfCollimationPoints(c2);
    const fl = sc.length ? contourFlatness(eps, "TM", 0, sc[0].omega, 1, 11, kernel) : null;
    if (fl) record("contour k\u2225(t) at \u03C9_sc", fl.kPar);
    const flat = fl ? fl.flatHalfWidth : NaN;
    const free = curvatureAlongGM(inverseEpsilon({ lattice: "square", radius: 0.2, epsIn: 1, epsOut: 1 }, 4), "TM", 0, { n: 5 }, kernel);
    const freeErr = Math.max(...free.sOverGM.map((s, i) => {
      const w = s * Math.PI * Math.SQRT2 / (2 * Math.PI);
      return Math.abs(free.omega[i] - w) / w;
    }));
    return [
      same("zeros of \u03C9\u22A5\u22A5 on \u0393\u2013M", String(sc.length), "1"),
      near("\u03C9_sc (a/\u03BB)", sc[0]?.omega ?? NaN, 0.2986, 1e-3),
      near("s/|\u0393M|", sc[0]?.sOverGM ?? NaN, 0.728, 0.01),
      atLeast("flat half-width (1/a)", flat, 0.7),
      atMost("free space: \u03C9\u0303 against |k|/2\u03C0 (relative)", freeErr, 1e-12)
    ];
  }
};
var staliunas = {
  id: "3.7",
  section: "\xA73.7",
  title: "Staliunas & S\xE1nchez-Morcillo 2009: the chirped filter",
  estimateSeconds: 3.5,
  usesKernel: false,
  run(_kernel, record = () => {
  }) {
    const K2 = Array.from({ length: 401 }, (_, i2) => -0.5 + i2 * 25e-4);
    const a = propagateModal(K2, 0.022, constantQ(0.92), 500);
    let i = 0;
    a.T.forEach((t, j) => {
      if (t < a.T[i]) i = j;
    });
    const b = propagateModal(K2, 0.022, linearChirp(0.61, 0.92, 500), 500);
    record("T(K), unchirped", a.T);
    record("T(K), chirped", b.T);
    const band = bandBelow(K2, b.T, 0.5);
    const betas = Array.from({ length: 120 }, (_, j) => Math.exp(Math.log(0.3) + j * (Math.log(40) - Math.log(0.3)) / 119));
    const P = betas.map((x) => twoLevelTransfer(x, 600));
    const out = [
      near("(a) dip at |K|", Math.abs(K2[i]), 0.04, 25e-4),
      same("(b) half-T bands", String(band.length), "1"),
      near("(b) half-T band start", band[0]?.[0] ?? NaN, 0.045, 0.01),
      near("(b) half-T band end", band[0]?.[1] ?? NaN, 0.1925, 0.01),
      near("(b) T(0)", b.T[200], 0.83, 0.01),
      atMost("energy conservation", Math.max(a.energyError, b.energyError), 1e-9)
    ];
    for (const level2 of [0.99, 0.9, 0.5]) {
      const got = threshold(betas, P, level2) ?? NaN;
      out.push(near(
        `two-level threshold for ${level2 * 100} % (sweep \xB1600) vs Landau\u2013Zener`,
        got,
        landauZenerBeta(level2),
        0.03 * landauZenerBeta(level2),
        `${fmt(landauZenerBeta(level2), 4)} \xB1 3 %`
      ));
    }
    return out;
  }
};
var glass = {
  id: "3.8",
  section: "\xA73.8",
  title: "Gailevi\u010Dius 2019: filters in glass",
  estimateSeconds: 0.2,
  usesKernel: false,
  run(_kernel, record = () => {
  }) {
    const geo = { n0: 1.515, lambdaUm: 0.633, dPerpUm: 3 };
    const out = [];
    for (const [Q, want] of [[1.2, 0.8], [1.6, 2.39], [2, 3.99]]) {
      out.push(near(`internal angle, Q\u2225 = ${Q} (\xB0)`, filterAngles(geo, Q).internalDeg ?? NaN, want, 0.01));
    }
    const T = Array.from({ length: 30 }, (_, j) => resonanceT(0.05, 1.6, j + 1));
    const iMin = T.indexOf(Math.min(...T));
    const after = T.slice(iMin);
    out.push(same("dip vs N (f = 0.05): first minimum at N", String(iMin + 1), "8"));
    out.push(same("dip vs N: revival at N", String(iMin + after.indexOf(Math.max(...after)) + 1), "16"));
    const s = { ...geo, dnRel: 0.001939722685139801, N: 30, Q0: 1.2, Q1: 2 };
    const t = filterTransfer(s, 241, 0.6);
    record("dip vs N", T);
    record("T0, chirped N = 30", t.T);
    out.push(atLeast("chirped 1.2 \u2192 2.0, N = 30: T(0)", t.TOnAxis, 0.9));
    out.push(atMost("chirped: min T0", t.minT, 1e-3));
    return out;
  }
};
function filteredBy(modal, beam) {
  const n = beam.n;
  const w = 2 * modal.nl + 1;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let j = 0; j < w; j++) {
    const sh = (j - modal.nl) * 200;
    for (let i = 0; i < n; i++) {
      const t = ((i + sh) % n + n) % n;
      re[t] += modal.re[i * w + j] * beam.specRe[i] - modal.im[i * w + j] * beam.specIm[i];
      im[t] += modal.re[i * w + j] * beam.specIm[i] + modal.im[i * w + j] * beam.specRe[i];
    }
  }
  return { re, im };
}
var noisy = {
  id: "3.9",
  section: "\xA73.9",
  title: "Cleaning a noisy beam; M\xB2",
  estimateSeconds: 1.8,
  usesKernel: false,
  run(_kernel, record = () => {
  }) {
    const modal = propagateModal(noisyBeam().K, 0.022, linearChirp(0.61, 0.92, 500), 500);
    const metrics = (seed) => {
      const beam = noisyBeam({ seed });
      return cleaningMetrics(beam, filteredBy(modal, beam), 0.5, [0.05, 0.185], 500);
    };
    const m1 = metrics(1);
    record("seed 1 metrics", [m1.energyKeptInAperture, m1.energyInBandBefore, m1.energyInBandAfter, m1.M2In, m1.M2Out, m1.M2CleanGaussian]);
    const again = metrics(1);
    const ratios = Array.from({ length: 16 }, (_, i) => {
      const m = i === 0 ? m1 : metrics(i + 1);
      return m.energyInBandBefore / m.energyInBandAfter;
    }).sort((x, y) => x - y);
    const ref = VALIDATION_DATA.noisySeed1;
    const worstRef = Math.max(...Object.keys(ref).map((k) => Math.abs(m1[k] - ref[k])));
    return [
      near("M\xB2 of the clean Gaussian", m1.M2CleanGaussian, 1, 0.02),
      same("seed 1 twice: identical numbers", JSON.stringify(again) === JSON.stringify(m1) ? "identical" : "different", "identical"),
      atMost("seed 1 against the Python port of the generator", worstRef, 1e-6),
      atLeast("band energy before/after, median of seeds 1\u201316", 0.5 * (ratios[7] + ratios[8]), 10)
    ];
  }
};
var limits = {
  id: "3.10",
  section: "\xA73.10",
  title: "Where the paraxial model stops: RCWA at increasing \u0394n",
  estimateSeconds: 2,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const th = VALIDATION_DATA.limits.thetaDeg.map((d) => d * Math.PI / 180);
    const out = [];
    for (const row of VALIDATION_DATA.limits.rows.slice(0, 4)) {
      const s = { n0: 1.515, lambdaUm: 0.633, dPerpUm: 3, dnRel: row.dnRel, N: 8, Q0: 1.6, Q1: 1.6 };
      const r = rcwaFilterT0(s, th, 8, 16, kernel);
      const nrm = normalised3(s, dParFromQ(s, 1.6), s.dnRel);
      const K2 = th.map((x) => nrm.k * Math.sin(x) / nrm.qPerp);
      const p = propagateModal(K2, nrm.f, constantQ(nrm.Qpar), 8 * 2 * Math.PI / nrm.Qpar, { nl: 4, dZ: 0.02 });
      record(`RCWA T0, \u0394n = ${row.dnRel}`, r.T0);
      record(`RCWA R, \u0394n = ${row.dnRel}`, r.R);
      const rc = "rcwa" in row ? row.rcwa : [];
      const px = "paraxial" in row ? row.paraxial : [];
      out.push(atMost(`\u0394n = ${row.dnRel}: RCWA T0, max difference over 41 angles`, Math.max(...r.T0.map((t, i) => Math.abs(t - rc[i]))), 0.01));
      out.push(atMost(`\u0394n = ${row.dnRel}: paraxial T0, max difference`, Math.max(...p.T.map((t, i) => Math.abs(t - px[i]))), 0.01));
    }
    const levels = VALIDATION_DATA.limits.rows.map((row) => {
      const s = { n0: 1.515, lambdaUm: 0.633, dPerpUm: 3 };
      return couplingRow(normalised3(s, dParFromQ(s, 1.6), row.dnRel).f).level;
    });
    out.push(same("validity flags of the eight rows", levels.join(", "), "green, green, amber, amber, amber, red, red, red"));
    return out;
  }
};
var supercollimation = {
  id: "3.11",
  section: "\xA73.11",
  title: "Supercollimation proxy: air holes in silicon, TE band 1",
  estimateSeconds: 3.6,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const out = [];
    for (const [key, ref] of Object.entries(VALIDATION_DATA.supercollimation)) {
      const m = /^eps([\d.]+)_.*_r([\d.]+)$/.exec(key);
      const eps = inverseEpsilon({ lattice: "square", radius: Number(m[2]), epsIn: 1, epsOut: Number(m[1]) }, 10);
      const j = Math.floor((ref.sOverGM - 0.04) / 0.02);
      const c2 = curvatureAlongGM(eps, "TE", 0, { n: 4, from: 0.04 + 0.02 * (j - 1), to: 0.04 + 0.02 * (j + 2) }, kernel);
      record(`\u03C9\u22A5\u22A5 samples, ${key}`, c2.omegaPerp2);
      record(`\u03C9 samples, ${key}`, c2.omega);
      const sc = selfCollimationPoints(c2);
      out.push(near(`\u03B5 = ${m[1]}, r/a = ${m[2]}: \u03C9_sc`, sc.length === 1 ? sc[0].omega : NaN, ref.omega, 1e-3));
    }
    return out;
  }
};
var glassGrating = {
  id: "3.12",
  section: "\xA73.12",
  title: "Diffraction orders of a glass grating on glass, against Meep's printed results",
  estimateSeconds: 0.5,
  usesKernel: true,
  run(kernel, record = () => {
  }) {
    const M2 = 45;
    const ridge = [{ center: 0.5, width: 0.5 }];
    const layer = { key: "ridges", thickness: 0.05, ...gratingCoefficients(ridge, 2.25, 1, M2), inv: gratingCoefficients(ridge, 1 / 2.25, 1, M2) };
    const at = (deg2) => slabPoint([layer], 1, M2, 20, deg2 * Math.PI / 180, 1.5, kernel, "TM", 1);
    const normal = at(0);
    const oblique = at(10.7);
    record("transmitted orders at 0\xB0", normal.Tm);
    record("transmitted orders at 10.7\xB0", oblique.Tm);
    const out = [[1, 0.3891], [3, 0.04287], [5, 0.0152], [7, 76e-4]].map(([m, t]) => near(`order ${m} at 0\xB0`, normal.Tm[M2 + m], t, 5e-4, `${t} \xB1 5e-4 (Meep)`));
    out.push(near("R at 10.7\xB0", oblique.R, 0.061063, 3e-3, "0.0611 \xB1 3e-3 (Meep)"));
    out.push(near("T at 10.7\xB0", oblique.T, 0.938384, 3e-3, "0.9384 \xB1 3e-3 (Meep)"));
    out.push(atMost("max |R + T \u2212 1|", Math.max(...[normal, oblique].map((p) => Math.abs(p.R + p.T - 1))), 1e-10));
    return out;
  }
};
var VALIDATION_CASES = [
  rodsGap,
  convergence,
  hexHoles,
  bragg,
  slab,
  slab30,
  selfCollimation,
  staliunas,
  glass,
  noisy,
  limits,
  supercollimation,
  glassGrating
];
function runValidationCase(c2, kernel = getKernel(), record) {
  const t0 = performance.now();
  try {
    const checks = c2.run(kernel, record);
    return { id: c2.id, section: c2.section, title: c2.title, pass: checks.every((x) => x.pass), checks, seconds: (performance.now() - t0) / 1e3 };
  } catch (err) {
    return {
      id: c2.id,
      section: c2.section,
      title: c2.title,
      pass: false,
      checks: [],
      seconds: (performance.now() - t0) / 1e3,
      error: err instanceof Error ? err.message : String(err)
    };
  }
}
function runValidation(ids, kernel = getKernel(), onCase) {
  const t0 = performance.now();
  const list2 = ids ? VALIDATION_CASES.filter((c2) => ids.includes(c2.id)) : VALIDATION_CASES;
  const cases = list2.map((c2, i) => {
    const r = runValidationCase(c2, kernel);
    onCase?.(r, i, list2.length);
    return r;
  });
  const passed2 = cases.filter((c2) => c2.pass).length;
  return {
    kind: "validation",
    engineVersion: ENGINE_VERSION,
    kernel: kernel.name,
    pass: passed2 === cases.length && cases.length > 0,
    passed: passed2,
    total: cases.length,
    cases,
    seconds: (performance.now() - t0) / 1e3
  };
}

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

// ../../vendor/pc/src/physics/materials/sellmeier-data.ts
var MATERIALS = {
  fusedSilica: {
    name: "Fused silica (SiO\u2082)",
    // Malitson measured 0.21–3.71 µm; the fit is not validated beyond (review 2026-11 P2-M7).
    model: fromResonanceWavelengths(1, [0.6961663, 0.4079426, 0.8974794], [0.0684043, 0.1162414, 9.896161], [0.21, 3.71]),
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
function schott(name2, B, C, range_um, nd, vd, density, thermal) {
  return { name: name2, model: fromSquaredForm(1, B, C, range_um), reference: SCHOTT_REFERENCE, temperature_C: 20, nd, vd, density, thermal };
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

// ../../packages/engine/src/records.ts
var DOI = /^10\.\d{4,9}\/\S+$/;
var pair = (v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && v[0] < v[1];
function measuredProblems(m) {
  const e = [];
  if (typeof m.label !== "string" || !m.label) e.push("measured.label: required");
  if (m.param !== "radius") e.push("measured.param: radius");
  if (m.lattice !== "square" && m.lattice !== "hex") e.push("measured.lattice: square or hex");
  if (!(m.period_nm > 0) || !(m.epsIn >= 1) || !(m.reading_error > 0)) e.push("measured: period_nm, epsIn and reading_error, positive");
  if (!pair(m.epsOut) || !pair(m.bands?.TE) || !pair(m.bands?.TM)) e.push("measured: epsOut and bands as [lower, upper]");
  if (!Array.isArray(m.points) || m.points.length === 0) return [...e, "measured.points: at least one"];
  m.points.forEach((p, i) => {
    if (!(p.r_over_a > 0 && p.r_over_a <= 0.5) || i > 0 && !(p.r_over_a > m.points[i - 1].r_over_a)) e.push(`measured.points[${i}].r_over_a: rising, at most 0.5`);
    for (const k of ["TE", "TM"]) if (p[k] !== null && !pair(p[k])) e.push(`measured.points[${i}].${k}: null or [lower, upper]`);
  });
  return e;
}
function validateRecord(r) {
  const e = [];
  const o = r ?? {};
  if (typeof o.id !== "string" || !/^[a-z0-9-]+$/.test(o.id)) e.push("id: lower-case letters, digits and dashes");
  if (typeof o.name !== "string" || !o.name) e.push("name: required");
  if (o.kind !== "material" && o.kind !== "preset") e.push("kind: material or preset");
  if (!Array.isArray(o.sources)) e.push("sources: an array");
  for (const [i, s] of (o.sources ?? []).entries()) {
    if (typeof s.citation !== "string" || !s.citation) e.push(`sources[${i}].citation: required`);
    if (s.doi !== null && !(typeof s.doi === "string" && DOI.test(s.doi))) e.push(`sources[${i}].doi: null or a DOI (10.xxxx/\u2026)`);
    if (typeof s.verified !== "boolean") e.push(`sources[${i}].verified: boolean`);
    if (s.verified && !s.checked_on) e.push(`sources[${i}]: verified without checked_on`);
    if (s.checked_on !== null && !/^\d{4}-\d{2}-\d{2}$/.test(String(s.checked_on))) e.push(`sources[${i}].checked_on: null or YYYY-MM-DD`);
    if (typeof s.what_it_supports !== "string") e.push(`sources[${i}].what_it_supports: required`);
  }
  if (o.kind === "preset") {
    if (!VIEWS.includes(o.screen)) e.push("screen: one of the views");
    if (typeof o.available !== "boolean") e.push("available: boolean");
    if (!o.state || typeof o.state !== "object") e.push("state: an object");
    if (!Array.isArray(o.parameters)) e.push("parameters: an array");
    if (!Array.isArray(o.sources) || o.sources.length === 0) e.push("a preset needs at least one source");
    for (const [i, p] of (o.parameters ?? []).entries()) {
      if (typeof p.name !== "string" || typeof p.value !== "string" || typeof p.verified !== "boolean") e.push(`parameters[${i}]: name, value, verified`);
    }
    if (o.measured !== void 0) e.push(...measuredProblems(o.measured));
  }
  if (o.kind === "material") {
    const m = o.material ?? {};
    const f = m.sellmeier;
    if (f && typeof f === "object") {
      const lists = [f.B, f.resonance_um];
      if (!Number.isFinite(f.A) || !lists.every((l) => Array.isArray(l) && l.length > 0 && l.every(Number.isFinite)) || f.B.length !== f.resonance_um.length) e.push("material.sellmeier: A, and as many B as resonance_um");
      if (!pair(m.valid_range_nm)) e.push("material.sellmeier: needs valid_range_nm");
    } else if (!(typeof m.eps === "number" || typeof m.n === "number" || typeof f === "string")) e.push("material: eps, n or sellmeier");
  }
  return e;
}
function badges(r) {
  const withDoi = r.sources.filter((s) => s.doi);
  return {
    doiChecked: withDoi.length > 0 && withDoi.every((s) => s.verified),
    hasSourceWithoutDoi: r.sources.some((s) => !s.doi),
    unverifiedSources: r.sources.filter((s) => !s.verified).length,
    unverifiedParameters: r.kind === "preset" ? r.parameters.filter((p) => !p.verified).length : 0
  };
}
function merge(base, patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return patch === void 0 ? base : patch;
  const out = { ...base && typeof base === "object" ? base : {} };
  for (const [k, v] of Object.entries(patch)) out[k] = merge(out[k], v);
  return out;
}
function presetState(p, from = DEFAULT_STATE) {
  const mode = p.state.mode ?? (p.screen === "filter" ? from.mode : "2d");
  const base = { ...from, mode };
  const defaults = DEFAULT_STATE;
  for (const [k, v] of Object.entries(p.state)) if (v && typeof v === "object" && !Array.isArray(v) && k in defaults) base[k] = defaults[k];
  return normaliseState(merge(base, { ...p.state, view: p.screen === "crystal" && mode === "1d" ? "crystal" : p.screen }));
}

// ../../packages/engine/src/exports.ts
var OUTLINE_PY = `# the slices of a row follow its rods: edges at equal steps of the angle around a rod (where the next row's rods reach in,
# of both angles added), one slice for the space beside the rods; a rod is as wide in a slice as on average over it
def area(z):
    z = np.clip(z, -R, R)
    y = np.sqrt((R - z) * (R + z))
    return z * y + R**2 * np.arctan2(z, y)

def chord(z, d):
    return (area(abs(z) + d / 2) - area(abs(z) - d / 2)) / d if abs(z) - d / 2 < R else 0.0

def angle(u):
    return np.arccos(np.clip(-u / R, -1, 1)) / np.pi

def between(a, b, n, f):  # n slices at equal steps of f, which rises from a to b
    out = [a]
    for k in range(1, n):
        lo, hi = a, b
        for _ in range(60):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if f(mid) < f(a) + (f(b) - f(a)) * k / n else (lo, mid)
        out.append((lo + hi) / 2)
    return out + [b]

def row_edges(h):  # from the row's centre, -h/2 to h/2
    if R <= 0:
        return [-h / 2, h / 2]
    if R <= h / 2:
        m = max(2, min(SLICES, int(np.ceil(2 * R * SLICES / h - 1e-9))))
        gap = [-h / 2] if h / 2 - R > 1e-9 else []
        return gap + between(-R, R, m, angle) + [-u for u in gap]
    m, end, both = max(2, SLICES - 2), min(R - h, 0.0), lambda u: angle(u) + angle(u + h)
    if end > -1e-9:
        left = between(-h / 2, 0.0, max(1, round(m / 2)), both)
        return left + [-u for u in left[-2::-1]]
    n = max(1, int(np.floor(m * (both(end) - both(-h / 2)) + 0.5)))
    left = between(-h / 2, end, n, both)
    return left[:-1] + between(end, -end, max(1, m - 2 * n), angle) + [-u for u in left[-2::-1]]
`;
var SQUARE_OUTLINE_PY = `${OUTLINE_PY}
row = []
at = row_edges(1.0)
for a, b in zip(at, at[1:]):
    w = chord((a + b) / 2, b - a)
    row.append((toeplitz_from(eps_fourier_1d([(0.5, w)] if w > 0 else [], EPS_IN, EPS_OUT, M), M), b - a))
layers = row * ROWS`;
var HEX_OUTLINE_PY = `${OUTLINE_PY}
# hexagonal rows cut along a1 (v1.1): rows H apart, rods at x = 0.5 (even rows) and 0 (odd rows); a slice takes every rod
# that crosses it, and rods with R > H/2 stand out of the first and last row by E
H = np.sqrt(3) / 2
E = max(0.0, R - H / 2)

def layer(j, a, b):
    cw = []
    for k, z in ((j - 1, (a + b) / 2 + H), (j, (a + b) / 2), (j + 1, (a + b) / 2 - H)):
        w = chord(z, b - a) if 0 <= k < ROWS else 0.0
        if w > 0:
            cw.append((0.5 if k % 2 == 0 else 0.0, w))
    return (toeplitz_from(eps_fourier_1d(sorted(cw), EPS_IN, EPS_OUT, M), M), b - a)

at = row_edges(H)
cap = between(-R, -H / 2, max(2, int(np.ceil(SLICES * E / H))), angle) if E > 0 else []
layers = [layer(0, a, b) for a, b in zip(cap, cap[1:])]
for j in range(ROWS):
    layers += [layer(j, a, b) for a, b in zip(at, at[1:])]
layers += [layer(ROWS - 1, -b, -a) for a, b in list(zip(cap, cap[1:]))[::-1]]`;

// ../../packages/engine/src/comparisons.ts
function offBy({ unit, measured, ours }) {
  if (typeof measured !== "number" || typeof ours !== "number") return null;
  return 100 * ((unit === "a/\u03BB" ? measured / ours : ours / measured) - 1);
}
function differenceOf(c2) {
  const off = offBy(c2);
  if (off === null) return null;
  return c2.unit === "%" ? { by: c2.ours - c2.measured, in: "points" } : { by: off, in: "%" };
}
function offRange(c2) {
  const off = offBy(c2);
  if (off === null || !c2.shift) return null;
  const all = [c2.shift.radius, c2.shift.thickness ?? [0, 0]];
  const end = (sign) => sign * Math.hypot(...all.map((pair2) => Math.max(0, ...pair2.map((v) => sign * v))));
  const at = (shift) => 100 * ((1 + off / 100) * (1 + shift / 100) - 1);
  return [at(end(-1)), at(end(1))];
}
function withinSizes(c2) {
  const range = offRange(c2);
  return range !== null && range[0] <= 0 && range[1] >= 0;
}
function wavelengthSummary(experiments) {
  const all = experiments.flatMap((e) => e.comparisons.filter((c2) => c2.group !== void 0));
  if (!all.length) return null;
  const off = all.map((c2) => Math.abs(offBy(c2))).sort((a, b) => a - b);
  const mid = off.length / 2;
  return { count: off.length, median: off.length % 2 ? off[Math.floor(mid)] : (off[mid - 1] + off[mid]) / 2, worst: off[off.length - 1], within: all.filter(withinSizes).length };
}
function openedExperiment(o, presets2, from = DEFAULT_STATE) {
  return presetState(o.preset ? presets2.find((p) => p.id === o.preset) : { screen: o.screen, state: o.state }, from);
}

// ../../packages/kernel-wasm/pkg/lattice_kernel.js
function eig_herm(re, im, n) {
  const ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
  const len1 = WASM_VECTOR_LEN;
  const ret = wasm.eig_herm(ptr0, len0, ptr1, len1, n);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v3;
}
function eig_sym(a, n) {
  const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.eig_sym(ptr0, len0, n);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}
function eigvals_herm(re, im, n, count) {
  const ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
  const len1 = WASM_VECTOR_LEN;
  const ret = wasm.eigvals_herm(ptr0, len0, ptr1, len1, n, isLikeNone(count) ? Number.MAX_SAFE_INTEGER : count >>> 0);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v3;
}
function eigvals_sym(a, n, count) {
  const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.eigvals_sym(ptr0, len0, n, isLikeNone(count) ? Number.MAX_SAFE_INTEGER : count >>> 0);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}
function factor2(a, n) {
  const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.factor(ptr0, len0, n);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}
function fft22(re, im, rows, cols, inverse2) {
  var ptr0 = passArrayF64ToWasm0(re, wasm.__wbindgen_malloc);
  var len0 = WASM_VECTOR_LEN;
  var ptr1 = passArrayF64ToWasm0(im, wasm.__wbindgen_malloc);
  var len1 = WASM_VECTOR_LEN;
  const ret = wasm.fft2(ptr0, len0, re, ptr1, len1, im, rows, cols, inverse2);
  if (ret[1]) {
    throw takeFromExternrefTable0(ret[0]);
  }
}
function invert_spd(a, n) {
  const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ret = wasm.invert_spd(ptr0, len0, n);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v2 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v2;
}
function solve_rows(u, n, vs) {
  const ptr0 = passArrayF64ToWasm0(u, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ptr1 = passArrayF64ToWasm0(vs, wasm.__wbindgen_malloc);
  const len1 = WASM_VECTOR_LEN;
  const ret = wasm.solve_rows(ptr0, len0, n, ptr1, len1);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v3;
}
function star_product(a, b, n) {
  const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ptr1 = passArrayF64ToWasm0(b, wasm.__wbindgen_malloc);
  const len1 = WASM_VECTOR_LEN;
  const ret = wasm.star_product(ptr0, len0, ptr1, len1, n);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v3;
}
function times_rows(a, rows, cols, vs) {
  const ptr0 = passArrayF64ToWasm0(a, wasm.__wbindgen_malloc);
  const len0 = WASM_VECTOR_LEN;
  const ptr1 = passArrayF64ToWasm0(vs, wasm.__wbindgen_malloc);
  const len1 = WASM_VECTOR_LEN;
  const ret = wasm.times_rows(ptr0, len0, rows, cols, ptr1, len1);
  if (ret[3]) {
    throw takeFromExternrefTable0(ret[2]);
  }
  var v3 = getArrayF64FromWasm0(ret[0], ret[1]).slice();
  wasm.__wbindgen_free(ret[0], ret[1] * 8, 8);
  return v3;
}
function __wbg_get_imports() {
  const import0 = {
    __proto__: null,
    __wbg_Error_30c8987f7c2ed4e2: function(arg0, arg1) {
      const ret = Error(getStringFromWasm0(arg0, arg1));
      return ret;
    },
    __wbg___wbindgen_copy_to_typed_array_88899a52af046901: function(arg0, arg1, arg2) {
      new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(getArrayU8FromWasm0(arg0, arg1));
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
    "./lattice_kernel_bg.js": import0
  };
}
function getArrayF64FromWasm0(ptr, len) {
  ptr = ptr >>> 0;
  return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}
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
function isLikeNone(x) {
  return x === void 0 || x === null;
}
function passArrayF64ToWasm0(arg, malloc) {
  const ptr = malloc(arg.length * 8, 8) >>> 0;
  getFloat64ArrayMemory0().set(arg, ptr / 8);
  WASM_VECTOR_LEN = arg.length;
  return ptr;
}
function takeFromExternrefTable0(idx) {
  const value = wasm.__wbindgen_externrefs.get(idx);
  wasm.__externref_table_dealloc(idx);
  return value;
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
function pack(s) {
  const nn = s.n * s.n;
  const out = new Float64Array(8 * nn);
  [s.s11, s.s12, s.s21, s.s22].forEach((m, i) => {
    out.set(m.re.subarray(0, nn), 2 * i * nn);
    out.set(m.im.subarray(0, nn), (2 * i + 1) * nn);
  });
  return out;
}
function unpack(buf, n) {
  const nn = n * n;
  const m = (i) => ({ n, re: buf.subarray(2 * i * nn, (2 * i + 1) * nn), im: buf.subarray((2 * i + 1) * nn, (2 * i + 2) * nn) });
  return { n, s11: m(0), s12: m(1), s21: m(2), s22: m(3) };
}
var wasmKernel = Object.freeze({
  name: "wasm",
  eigvalsSym: (a, n, count) => eigvals_sym(a, n, count),
  eigSym: (a, n) => {
    const out = eig_sym(a, n);
    return { values: out.subarray(0, n), vectors: out.subarray(n, n + n * n) };
  },
  eigvalsHerm: (re, im, n, count) => eigvals_herm(re, im, n, count),
  eigHerm: (re, im, n) => {
    const out = eig_herm(re, im, n);
    return { values: out.subarray(0, n), vectorsRe: out.subarray(n, n + n * n), vectorsIm: out.subarray(n + n * n, n + 2 * n * n) };
  },
  starProduct: (a, b) => {
    if (a.n !== b.n) throw new RangeError(`starProduct: sizes ${a.n} and ${b.n} differ`);
    return unpack(star_product(pack(a), pack(b), a.n), a.n);
  },
  fft2: (re, im, rows, cols, inverse2 = false) => fft22(re, im, rows, cols, inverse2),
  timesRows: (a, rows, cols, vs) => times_rows(a, rows, cols, vs),
  factor: (a, n) => factor2(a, n),
  solveRows: (u, n, vs) => solve_rows(u, n, vs),
  invertSpd: (a, n) => invert_spd(a, n)
});
function wasmKernelFromBytes(bytes) {
  const module = bytes instanceof WebAssembly.Module ? bytes : new WebAssembly.Module(bytes);
  initSync({ module });
  return wasmKernel;
}

// ../../data/measured/experiments.json
var experiments_default = {
  _note: "Measured numbers and this program's for the same crystals (SPEC \xA73.21). Every 'ours' is for the sizes and indices the source gives, or those its note names; nothing is adjusted to fit, and 'why' says what could explain a difference. Tests compute every 'ours', some with fewer waves, except those of the silicon cavity, which take too long. A wavelength is in the chart if it has a group; 'a/\u03BB' counts as one. 'ours' and 'measured' may be ranges. 'shift' is how far our wavelength moves, in per cent, when the radius or the thickness is smaller and when it is larger by 'size_error_percent'. That size is our assumption for what is usual in making such crystals, not the sources' (SPEC \xA73.21). Pores that would overlap are taken where they touch.",
  size_error_percent: 3,
  experiments: [
    {
      id: "pores",
      title: "Pores in silicon",
      made: "17 crystals of holes etched 100 \xB5m deep into silicon, 1.5 \xB5m apart, with holes of different width",
      groups: { thick: "Pores in silicon, r up to 0.44a", thin: "Pores in silicon, thin walls (r above 0.44a)" },
      finding: "Close as long as the walls between the holes are thick. In the six crystals with the thinnest walls the lower edge of the TE gap is up to 15 % away.",
      why: "Mostly the real size of the holes. In the crystal that is 15 % off, holes 20 nm smaller in radius than printed (712 nm instead of 732) bring all four edges within 2 %. One other radius per crystal, at most 20 nm away from the printed one, brings 14 of the 17 within 5 %. Three stay 6 to 10 % off at any radius (r/a = 0.456, 0.464 and 0.472): their TE gap asks for smaller holes and their TM gap for larger ones. The direction of the light and holes with flatter sides do not explain that. The authors call these samples very fragile and put the differences down to the real pore sizes.",
      citation: "Birner, Wehrspohn, G\xF6sele & Busch, Adv. Mater. 13, 377 (2001), Fig. 5, read to \xB1 0.002",
      doi: "10.1002/1521-4095(200103)13:6<377::AID-ADMA377>3.0.CO;2-X",
      open: [
        { label: "Gap map", preset: "measured-silicon-pores" }
      ],
      comparisons: [
        { group: "thick", what: "r = 0.360a, TE lower edge", unit: "a/\u03BB", measured: 0.22, ours: 0.2271, shift: { radius: [1.86, -2.04] } },
        { group: "thick", what: "r = 0.360a, TE upper edge", unit: "a/\u03BB", measured: 0.341, ours: 0.3462, shift: { radius: [4.4, -4.31] } },
        { group: "thick", what: "r = 0.368a, TE lower edge", unit: "a/\u03BB", measured: 0.229, ours: 0.2306, shift: { radius: [2.06, -2.27] } },
        { group: "thick", what: "r = 0.368a, TE upper edge", unit: "a/\u03BB", measured: 0.356, ours: 0.3576, shift: { radius: [4.58, -4.46] } },
        { group: "thick", what: "r = 0.376a, TE lower edge", unit: "a/\u03BB", measured: 0.239, ours: 0.2344, shift: { radius: [2.3, -2.53] } },
        { group: "thick", what: "r = 0.376a, TE upper edge", unit: "a/\u03BB", measured: 0.375, ours: 0.3696, shift: { radius: [4.75, -4.6] } },
        { group: "thick", what: "r = 0.384a, TE lower edge", unit: "a/\u03BB", measured: 0.246, ours: 0.2386, shift: { radius: [2.55, -2.82] } },
        { group: "thick", what: "r = 0.384a, TE upper edge", unit: "a/\u03BB", measured: 0.397, ours: 0.3822, shift: { radius: [4.91, -4.71] } },
        { group: "thick", what: "r = 0.392a, TE lower edge", unit: "a/\u03BB", measured: 0.246, ours: 0.2433, shift: { radius: [2.85, -3.16] } },
        { group: "thick", what: "r = 0.392a, TE upper edge", unit: "a/\u03BB", measured: 0.409, ours: 0.3952, shift: { radius: [5.05, -4.79] } },
        { group: "thick", what: "r = 0.400a, TE lower edge", unit: "a/\u03BB", measured: 0.26, ours: 0.2485, shift: { radius: [3.18, -3.53] } },
        { group: "thick", what: "r = 0.400a, TE upper edge", unit: "a/\u03BB", measured: 0.417, ours: 0.4087, shift: { radius: [5.15, -4.83] } },
        { group: "thick", what: "r = 0.408a, TE lower edge", unit: "a/\u03BB", measured: 0.252, ours: 0.2544, shift: { radius: [3.56, -3.96] } },
        { group: "thick", what: "r = 0.408a, TE upper edge", unit: "a/\u03BB", measured: 0.427, ours: 0.4224, shift: { radius: [5.22, -4.81] } },
        { group: "thick", what: "r = 0.416a, TE lower edge", unit: "a/\u03BB", measured: 0.253, ours: 0.261, shift: { radius: [3.99, -4.45] } },
        { group: "thick", what: "r = 0.416a, TE upper edge", unit: "a/\u03BB", measured: 0.434, ours: 0.4364, shift: { radius: [5.23, -4.75] } },
        { group: "thick", what: "r = 0.424a, TE lower edge", unit: "a/\u03BB", measured: 0.265, ours: 0.2686, shift: { radius: [4.48, -5.03] } },
        { group: "thick", what: "r = 0.424a, TE upper edge", unit: "a/\u03BB", measured: 0.449, ours: 0.4503, shift: { radius: [5.19, -4.63] } },
        { group: "thick", what: "r = 0.424a, TM lower edge", unit: "a/\u03BB", measured: 0.38, ours: 0.3791, shift: { radius: [2.23, -2.65] } },
        { group: "thick", what: "r = 0.424a, TM upper edge", unit: "a/\u03BB", measured: 0.391, ours: 0.3941, shift: { radius: [4.84, -5.19] } },
        { group: "thick", what: "r = 0.432a, TE lower edge", unit: "a/\u03BB", measured: 0.269, ours: 0.2771, shift: { radius: [5.06, -5.73] } },
        { group: "thick", what: "r = 0.432a, TE upper edge", unit: "a/\u03BB", measured: 0.46, ours: 0.4642, shift: { radius: [5.09, -4.45] } },
        { group: "thick", what: "r = 0.432a, TM lower edge", unit: "a/\u03BB", measured: 0.382, ours: 0.3853, shift: { radius: [2.57, -3.07] } },
        { group: "thick", what: "r = 0.432a, TM upper edge", unit: "a/\u03BB", measured: 0.403, ours: 0.4072, shift: { radius: [5.31, -5.75] } },
        { group: "thick", what: "r = 0.440a, TE lower edge", unit: "a/\u03BB", measured: 0.272, ours: 0.287, shift: { radius: [5.75, -6.59] } },
        { group: "thick", what: "r = 0.440a, TE upper edge", unit: "a/\u03BB", measured: 0.476, ours: 0.4777, shift: { radius: [4.94, -4.21] } },
        { group: "thick", what: "r = 0.440a, TM lower edge", unit: "a/\u03BB", measured: 0.394, ours: 0.3925, shift: { radius: [2.97, -3.55] } },
        { group: "thick", what: "r = 0.440a, TM upper edge", unit: "a/\u03BB", measured: 0.41, ours: 0.422, shift: { radius: [5.87, -6.42] } },
        { group: "thin", what: "r = 0.448a, TE lower edge", unit: "a/\u03BB", measured: 0.28, ours: 0.2986, shift: { radius: [6.59, -7.68] } },
        { group: "thin", what: "r = 0.448a, TE upper edge", unit: "a/\u03BB", measured: 0.487, ours: 0.4906, shift: { radius: [4.72, -3.91] } },
        { group: "thin", what: "r = 0.448a, TM lower edge", unit: "a/\u03BB", measured: 0.405, ours: 0.4008, shift: { radius: [3.44, -4.13] } },
        { group: "thin", what: "r = 0.448a, TM upper edge", unit: "a/\u03BB", measured: 0.427, ours: 0.4387, shift: { radius: [6.55, -7.21] } },
        { group: "thin", what: "r = 0.456a, TE lower edge", unit: "a/\u03BB", measured: 0.289, ours: 0.3124, shift: { radius: [7.65, -9.1] } },
        { group: "thin", what: "r = 0.456a, TE upper edge", unit: "a/\u03BB", measured: 0.492, ours: 0.5029, shift: { radius: [4.44, -3.56] } },
        { group: "thin", what: "r = 0.456a, TM lower edge", unit: "a/\u03BB", measured: 0.427, ours: 0.4105, shift: { radius: [3.99, -4.82] } },
        { group: "thin", what: "r = 0.456a, TM upper edge", unit: "a/\u03BB", measured: 0.488, ours: 0.458, shift: { radius: [7.36, -8.11] } },
        { group: "thin", what: "r = 0.464a, TE lower edge", unit: "a/\u03BB", measured: 0.292, ours: 0.3292, shift: { radius: [9.03, -11.01] } },
        { group: "thin", what: "r = 0.464a, TE upper edge", unit: "a/\u03BB", measured: 0.503, ours: 0.5141, shift: { radius: [4.09, -3.18] } },
        { group: "thin", what: "r = 0.464a, TM lower edge", unit: "a/\u03BB", measured: 0.415, ours: 0.4219, shift: { radius: [4.65, -5.65] } },
        { group: "thin", what: "r = 0.464a, TM upper edge", unit: "a/\u03BB", measured: 0.518, ours: 0.4803, shift: { radius: [8.31, -9.06] } },
        { group: "thin", what: "r = 0.472a, TE lower edge", unit: "a/\u03BB", measured: 0.323, ours: 0.3503, shift: { radius: [10.88, -13.69] } },
        { group: "thin", what: "r = 0.472a, TE upper edge", unit: "a/\u03BB", measured: 0.508, ours: 0.5243, shift: { radius: [3.7, -2.8] } },
        { group: "thin", what: "r = 0.472a, TM lower edge", unit: "a/\u03BB", measured: 0.447, ours: 0.4355, shift: { radius: [5.45, -6.66] } },
        { group: "thin", what: "r = 0.472a, TM upper edge", unit: "a/\u03BB", measured: 0.53, ours: 0.5063, shift: { radius: [9.4, -9.91] } },
        { group: "thin", what: "r = 0.480a, TE lower edge", unit: "a/\u03BB", measured: 0.351, ours: 0.3779, shift: { radius: [13.47, -17.79] } },
        { group: "thin", what: "r = 0.480a, TE upper edge", unit: "a/\u03BB", measured: 0.528, ours: 0.5332, shift: { radius: [3.29, -2.46] } },
        { group: "thin", what: "r = 0.480a, TM lower edge", unit: "a/\u03BB", measured: 0.446, ours: 0.4518, shift: { radius: [6.43, -7.9] } },
        { group: "thin", what: "r = 0.480a, TM upper edge", unit: "a/\u03BB", measured: 0.552, ours: 0.5364, shift: { radius: [10.55, -10.29] } },
        { group: "thin", what: "r = 0.488a, TE lower edge", unit: "a/\u03BB", measured: 0.352, ours: 0.4159, shift: { radius: [17.33, -19.66] } },
        { group: "thin", what: "r = 0.488a, TE upper edge", unit: "a/\u03BB", measured: 0.524, ours: 0.5411, shift: { radius: [2.89, -1.86] } },
        { group: "thin", what: "r = 0.488a, TM lower edge", unit: "a/\u03BB", measured: 0.448, ours: 0.4715, shift: { radius: [7.63, -7.58] } },
        { group: "thin", what: "r = 0.488a, TM upper edge", unit: "a/\u03BB", measured: 0.525, ours: 0.57, shift: { radius: [11.51, -8.25] } }
      ]
    },
    {
      id: "nitride-glass",
      title: "Silicon nitride in glass",
      made: "two crystals in a film 250 nm thick, between layers of silica; the gaps seen by a beam that runs through 32 and 40 rows",
      groups: { B: "Nitride in glass, a = 260 nm", A: "Nitride in glass, a = 300 nm" },
      finding: "One crystal agrees within 2 %. The other is 7 to 9 % off for both polarisations. The short-wavelength ends are not in the chart: beyond them the light leaks out of the film, so a measurement goes on seeing little light.",
      why: "Not explained, but it is not the size of the holes: even holes of 20 nm radius instead of 75 would put the end of the TE gap at 814 nm, not at 870. A period of 325 nm instead of 300 would give both polarisations within 2 %, and so would a film with an index of 2.24 instead of 2.02. But with such a film the other crystal would be 8 % off or more. So the printed description of this sample does not fit its measured gap, and we cannot tell which of the two is wrong.",
      citation: "Netti, Charlton, Parker & Baumberg, Appl. Phys. Lett. 76, 991 (2000)",
      doi: "10.1063/1.125916",
      note: "Calculated for that beam. The screen shows the gap for light in every direction, which is narrower.",
      open: [
        { label: "a = 260 nm", screen: "bands", state: { structure: { lattice: "hex", radius: 0.2885, epsIn: 1, epsOut: 4.0804 }, polarisation: "both", M: 7, latticeConstantNm: 260, sheet: { thickness: 0.9615, cladding: 2.1316 } } },
        { label: "a = 300 nm", screen: "bands", state: { structure: { lattice: "hex", radius: 0.25, epsIn: 1, epsOut: 4.0804 }, polarisation: "both", M: 7, latticeConstantNm: 300, sheet: { thickness: 0.8333, cladding: 2.1316 } } }
      ],
      comparisons: [
        { group: "B", what: "a = 260 nm, TE gap, long end", unit: "nm", measured: 682, ours: 684, shift: { radius: [0.5, -0.54], thickness: [-0.29, 0.28] } },
        { group: "B", what: "a = 260 nm, TM gap, long end", unit: "nm", measured: 641, ours: 650, shift: { radius: [0.46, -0.49], thickness: [-0.38, 0.36] } },
        { group: "A", what: "a = 300 nm, TE gap, long end", unit: "nm", measured: 870, ours: 793, shift: { radius: [0.28, -0.3], thickness: [-0.32, 0.31] } },
        { group: "A", what: "a = 300 nm, TM gap, long end", unit: "nm", measured: 806, ours: 750, shift: { radius: [0.3, -0.31], thickness: [-0.41, 0.39] } },
        { what: "a = 260 nm, TE gap, short end", unit: "nm", measured: 488, ours: 599 },
        { what: "a = 260 nm, TM gap, short end", unit: "nm", measured: 529, ours: 572 },
        { what: "a = 300 nm, TE gap, short end", unit: "nm", measured: 780, ours: 707 },
        { what: "a = 300 nm, TM gap, short end", unit: "nm", measured: 760, ours: 679 }
      ]
    },
    {
      id: "gaas-oxide",
      title: "Gallium arsenide on oxide",
      made: "three crystals with periods of 400, 430 and 460 nm, on aluminium oxide with air above: round holes of radius 0.3a in a sheet 0.5a thick that go on about 0.66a into the oxide, light through 9 rows",
      groups: { on: "Gallium arsenide on oxide" },
      finding: "The upper edge of the TE gap agrees within 2 %. The lower edge was measured 7 % below ours, and the paper's own calculation lies 5 % above it as well.",
      why: "Partly the real sizes: holes of 0.27a instead of 0.3a in a sheet 0.55a thick instead of 0.5a leave 2.5 %. About another 1 % is how the edge is read, where a tenth of the light passes. That these were the sizes is not shown. The two edges were seen in two different crystals, so one of them may differ from what the paper states.",
      citation: "Chow, Lin, Johnson et al., Nature 407, 983 (2000)",
      doi: "10.1038/35039583",
      note: "The paper gives both edges to two digits, and the depth of its holes as about 0.5 \xB5m: 0.66a into the oxide at a period of 430 nm. The last two rows show what the holes in the oxide do: they raise the upper edge by 2.5 % and leave the lower one where it is, so they do not explain it. Another paper of the group gives 0.255 and 0.325 for the same kind of crystal.",
      open: [
        { label: "The crystal", screen: "bands", state: { structure: { lattice: "hex", radius: 0.3, epsIn: 1, epsOut: 11.56 }, polarisation: "both", M: 7, latticeConstantNm: 430, sheet: { thickness: 0.5, below: 2.25, etch: 0.66 } } },
        { label: "With holes only in the sheet", screen: "bands", state: { structure: { lattice: "hex", radius: 0.3, epsIn: 1, epsOut: 11.56 }, polarisation: "both", M: 7, latticeConstantNm: 430, sheet: { thickness: 0.5, below: 2.25 } } }
      ],
      comparisons: [
        { group: "on", what: "Lower edge of the TE gap", unit: "a/\u03BB", measured: 0.25, ours: 0.268, shift: { radius: [0.76, -0.83], thickness: [-0.69, 0.67] } },
        { group: "on", what: "Upper edge of the TE gap", unit: "a/\u03BB", measured: 0.34, ours: 0.346, shift: { radius: [2.55, -2.57], thickness: [-0.57, 0.55] } },
        { what: "TE gap, lower edge, with holes only in the sheet", unit: "a/\u03BB", measured: 0.25, ours: 0.268 },
        { what: "TE gap, upper edge, with holes only in the sheet", unit: "a/\u03BB", measured: 0.34, ours: 0.338 }
      ]
    },
    {
      id: "gaas-rods",
      title: "Rods of gallium arsenide on oxide",
      made: "a square grid of round rods, 500 nm apart, 285 nm wide and 500 nm high, each on a pillar of aluminium oxide 800 nm high, with air above: TM light from a narrow guide through 4 rows",
      groups: { rods: "Gallium arsenide rods on oxide" },
      finding: "The measured dip lies inside the range where a straight beam should be stopped and near its middle, but it is only a quarter as wide. Its long end is 4 % short of ours. Light from a narrow guide spreads, and light in every direction is stopped only below 1364\xA0nm, so the dip depends on how the light went through the rods, which was not measured. This crystal therefore cannot explain the 7 % of the one before it.",
      citation: "Assefa et al., Appl. Phys. Lett. 85, 6110 (2004)",
      doi: "10.1063/1.1840107",
      note: "The paper gives no indices: 3.4 for the rods and 1.5 for the oxide are our assumption. The short end is not in the chart: there our band leaks into the oxide. The screen shows the gap for light in every direction.",
      open: [
        { label: "The rods", screen: "bands", state: { structure: { lattice: "square", radius: 0.285, epsIn: 11.56, epsOut: 1 }, polarisation: "both", M: 7, latticeConstantNm: 500, sheet: { thickness: 1, below: 2.25, etch: 1.6 } } }
      ],
      comparisons: [
        { group: "rods", what: "TM gap of a straight beam, long end", unit: "nm", measured: 1482, ours: 1537, shift: { radius: [-1, 1.02], thickness: [-0.97, 0.97] } },
        { what: "TM gap of a straight beam, short end", unit: "nm", measured: 1448, ours: 1408 },
        { what: "TM gap for light in every direction, long end", unit: "nm", measured: 1482, ours: 1364 }
      ]
    },
    {
      id: "silicon-glass",
      title: "Silicon in glass",
      made: "holes with a radius of 90 nm, 380 nm apart, in silicon 200 nm thick between layers of glass; light from a guide 2 \xB5m wide through 10 rows",
      groups: { silicon: "Silicon in glass" },
      finding: "The long end of the TE gap agrees within the reading of the paper's figure. A straight beam should be stopped down to 1329 nm, but below about 1445 nm more of it came through again.",
      why: "Probably the beam was not straight: light from a guide 2 \xB5m wide spreads. Our gap for light in every direction ends at 1412 nm, 2 % from the measured end.",
      citation: "Huang et al., Chin. Opt. Lett. 6, 704 (2008)",
      doi: "10.3788/COL20080610.0704",
      note: "Both measured ends are read off the figure, halfway down the dip in decibels, to about 20 nm. The paper does not say whether the glass above fills the holes; here it does. With air in them our long end is 1535 nm.",
      open: [
        { label: "The crystal", screen: "bands", state: { structure: { lattice: "hex", radius: 0.2368, epsIn: 2.085, epsOut: 12.11 }, polarisation: "both", M: 7, latticeConstantNm: 380, sheet: { thickness: 0.5263, cladding: 2.085 } } }
      ],
      comparisons: [
        { group: "silicon", what: "TE gap of a straight beam, long end", unit: "nm", measured: 1540, ours: 1539, shift: { radius: [0.26, -0.29], thickness: [-0.66, 0.64] } },
        { group: "silicon", what: "TE gap of a straight beam, short end", unit: "nm", measured: 1445, ours: 1329, shift: { radius: [1.03, -1.05], thickness: [-0.59, 0.57] } },
        { what: "TE gap for light in every direction, short end", unit: "nm", measured: 1445, ours: 1412 }
      ]
    },
    {
      id: "nitride-waveguides",
      title: "Waveguides in silicon-rich nitride",
      made: "one row of holes left out of a film 300 nm thick, in air; holes with a radius of 170 nm",
      groups: { w1: "W1 waveguide, three periods", w07: "W0.7 waveguide" },
      finding: "How much the narrow guide slows the light agrees within 7 %. The longest wavelength that a guide carries (its cut-off) does not agree as well: W1 is 0.3 to 2.3 % off, more for the larger periods, and W0.7 is 6 % off.",
      why: "About half of it could be one and the same cause: holes of 187 nm radius instead of 170 would put W1 at 1584 nm, as measured, and W0.7 at 1649 nm, 3 % off. A thinner film or a lower index would move both in the same way. The other half is not explained. A second program (MPB) gives the W0.7 cut-off as we do, so it is not our calculation.",
      citation: "Debnath et al., Opt. Express 25, 3214 (2017), and its data",
      doi: "10.1364/OE.25.003214",
      open: [
        { label: "W1", screen: "defect", state: { structure: { lattice: "hex", radius: 0.2931, epsIn: 1, epsOut: 6.4516 }, polarisation: "TE", M: 7, latticeConstantNm: 580, defect: { type: "guide", radius: 0, size: 7, pol: "TE", thickness: 0.5172 } } },
        { label: "W0.7", screen: "defect", state: { structure: { lattice: "hex", radius: 0.2931, epsIn: 1, epsOut: 6.4516 }, polarisation: "TE", M: 7, latticeConstantNm: 580, defect: { type: "guide", radius: 0, size: 7, pol: "TE", thickness: 0.5172, width: 0.7 } } }
      ],
      comparisons: [
        { group: "w1", what: "W1, a = 560 nm, cut-off", unit: "nm", measured: 1560, ours: 1564, shift: { radius: [0.69, -0.71], thickness: [-0.64, 0.62] } },
        { group: "w1", what: "W1, a = 570 nm, cut-off", unit: "nm", measured: 1572, ours: 1593, shift: { radius: [0.67, -0.68], thickness: [-0.65, 0.63] } },
        { group: "w1", what: "W1, a = 580 nm, cut-off", unit: "nm", measured: 1584.5, ours: 1621, shift: { radius: [0.65, -0.66], thickness: [-0.66, 0.63] } },
        { group: "w07", what: "W0.7, a = 580 nm, cut-off", unit: "nm", measured: 1600, ours: 1703, shift: { radius: [0.9, -0.93], thickness: [-0.66, 0.64] } },
        { what: "W0.7, group index 65 nm before the cut-off", unit: "", measured: 4.01, ours: 4 },
        { what: "W0.7, group index 55 nm before the cut-off", unit: "", measured: 4.22, ours: 4.2 },
        { what: "W0.7, group index 45 nm before the cut-off", unit: "", measured: 4.58, ours: 4.4 },
        { what: "W0.7, group index 35 nm before the cut-off", unit: "", measured: 5.15, ours: 4.8 }
      ]
    },
    {
      id: "silicon-waveguides",
      title: "Waveguides in silicon, in glass and in air",
      made: "one row of holes left out of silicon 210 nm thick, 0.98 of the normal width, holes 420 nm apart and 240 nm wide under the microscope: two guides in glass, and the second again after its glass was etched away",
      groups: { glass: "W0.98 waveguides in silicon, in glass", air: "One of them with the glass removed" },
      finding: "In glass the cut-off of both guides agrees within 1 %. With the glass taken away the same guide is 3 % off.",
      why: "Not explained. Taking the glass away moved the measured cut-off by about 82 nm and ours by 50 nm, and a second program (MPB) gives the 50 nm as well. No other hole size or film thickness does both: what brings the guide in air closer takes the one in glass further away. So either the etching changed more than the glass, or the glass was not what we assume.",
      citation: "Ooka, Tetsumoto, Fushimi, Yoshiki & Tanabe, Sci. Rep. 5, 11312 (2015)",
      doi: "10.1038/srep11312",
      note: "The cut-offs of the second guide are read off a figure, to about 1 nm. The holes were designed 246 nm wide; with that ours are 1591 nm in glass and 1541 nm in air.",
      open: [
        { label: "In glass", screen: "defect", state: { structure: { lattice: "hex", radius: 0.2857, epsIn: 2.0736, epsOut: 12.0409 }, polarisation: "TE", M: 7, latticeConstantNm: 420, defect: { type: "guide", radius: 0, size: 7, pol: "TE", thickness: 0.5, width: 0.98, cladding: 2.0736 } } },
        { label: "In air", screen: "defect", state: { structure: { lattice: "hex", radius: 0.2857, epsIn: 1, epsOut: 12.0409 }, polarisation: "TE", M: 7, latticeConstantNm: 420, defect: { type: "guide", radius: 0, size: 7, pol: "TE", thickness: 0.5, width: 0.98 } } }
      ],
      comparisons: [
        { group: "glass", what: "first guide, in glass, cut-off", unit: "nm", measured: 1615, ours: 1599, shift: { radius: [0.63, -0.64], thickness: [-0.65, 0.63] } },
        { group: "glass", what: "second guide, in glass, cut-off", unit: "nm", measured: 1588.5, ours: 1599, shift: { radius: [0.63, -0.64], thickness: [-0.65, 0.63] } },
        { group: "air", what: "second guide, glass removed, cut-off", unit: "nm", measured: 1506, ours: 1550, shift: { radius: [0.65, -0.66], thickness: [-0.72, 0.69] } }
      ]
    },
    {
      id: "silicon-cavity",
      title: "A cavity in silicon",
      made: "21 copies of one cavity in a silicon sheet 220 nm thick in air, holes 200 nm wide and 400 nm apart: three holes in a row left out, five on each side moved",
      groups: { cavity: "L3 cavity in silicon, in air" },
      finding: "The mean wavelength of the 21 copies agrees within 0.2 %. The light stays in them for a shorter time than we calculate: a Q of 1.1 million at the median and 2.0 million at best, where we get 4.0 million.",
      why: "The 0.2 % is partly luck: these copies are one of eight groups with slightly different holes, and holes 2 nm larger in radius make the wavelength 5 nm shorter. Our Q is for a perfect sample. It is the most such a cavity can reach, because light that is absorbed or scattered by rough holes is not in it. A calculated Q this high is itself only good to about 20 %.",
      citation: "Lai, Pirotta, Urbinati, Gerace, Minkov, Savona, Badolato & Galli, Appl. Phys. Lett. 104, 241101 (2014)",
      doi: "10.1063/1.4882860",
      note: "Calculated once, in a block of 15 by 15 holes; the tests do not repeat it. There is nothing to open: the cavity screen takes three moved holes on each side, and this one has five.",
      open: [],
      comparisons: [
        { group: "cavity", what: "wavelength, mean of 21", unit: "nm", measured: 1548.1, ours: 1545.5, shift: { radius: [0.51, -0.5], thickness: [-0.69, 0.67] } },
        { what: "Q in millions, median of 21", unit: "", measured: 1.06, ours: 3.98 },
        { what: "Q in millions, the best", unit: "", measured: 1.96, ours: 3.98 }
      ]
    },
    {
      id: "nitride-membrane",
      title: "A silicon nitride membrane seen from above",
      made: "a free film of silicon nitride 50 nm thick with holes 290 nm wide on a square grid, 967 nm apart; light straight on",
      groups: { dip: "Nitride membrane, dip for light straight on" },
      finding: "The dip in the light that passes lies 2 % short of ours. The authors' own simulation has it where we do.",
      why: "Probably the film: one 41 nm thick instead of 50, or one with an index of 2.0 instead of 2.15, would put the dip where it was measured. The holes do not explain it: 40 nm more in width move it by 4 nm only. The authors put the difference down to how the sample was made.",
      citation: "Bui, Zheng, Hoch, Lee, Harris & Wong, Appl. Phys. Lett. 100, 021110 (2012)",
      doi: "10.1063/1.3658731",
      note: "1035 nm is the number in the paper's text; in its figure the dip is at 1032 nm. There is nothing to open: the site takes sheets from a tenth of the distance between the holes, and this film is half of that.",
      open: [],
      comparisons: [
        { group: "dip", what: "dip, light straight on", unit: "nm", measured: 1035, ours: 1059, shift: { radius: [0.09, -0.09], thickness: [-0.4, 0.4] } }
      ]
    },
    {
      id: "edge",
      title: "Light along the edge between two crystals",
      made: "triangular holes in a silicon sheet 220 nm thick, 800 nm apart, seen by the light that leaks out of it",
      finding: "The gaps agree within a quarter of a percentage point, but this calculation itself is only good to about one. The light runs along the edge as fast as measured.",
      citation: "Parappurath, Alpeggiani, Kuipers & Verhagen, Sci. Adv. 6, eaaw4137 (2020)",
      doi: "10.1126/sciadv.aaw4137",
      note: "The speed was measured at their other edge, along the armchair direction.",
      open: [
        { label: "The edge", screen: "defect", state: { structure: { lattice: "hex", radius: 0.15625, epsIn: 1, epsOut: 12.1104, shape: "triangle", arrangement: "six", spread: 0.36375 }, edge: { spread: 0.30375, rows: 7, pol: "TE", thickness: 0.275 } } }
      ],
      comparisons: [
        { what: "gap of the crystal with the wider circles", unit: "%", measured: 8.9, ours: 8.8 },
        { what: "gap of the crystal with the narrower circles", unit: "%", measured: 4.4, ours: 4.2 },
        { what: "gap left at the edge, at k = 0", unit: "%", measured: 0.6, ours: 0.7 },
        { what: "group index near k = 0.04", unit: "", measured: [5.3, 6.3], ours: [5.3, 5.8] }
      ]
    },
    {
      id: "glass-filters",
      title: "Filters written in glass",
      made: "layers written into glass by a laser, 3 \xB5m apart, that take one angle out of a beam of 633 nm",
      finding: "We are 10 to 13 % above the measured angles.",
      why: "Not explained. All three are off by nearly the same factor, so one cause for all three is likely. The paper does not say whether its angles are inside the glass or outside; these are outside. Inside they would be a quarter too small.",
      citation: "Gailevi\u010Dius, Purlys & Staliunas, Opt. Lett. 44, 4969 (2019)",
      doi: "10.1364/OL.44.004969",
      note: "The index of the glass, 1.515, is our assumption.",
      open: [
        { label: "The filter", preset: "glass-633" }
      ],
      comparisons: [
        { what: "angle taken out, Q\u2225 = 1.2", unit: "\xB0", measured: 1.08, ours: 1.21 },
        { what: "angle taken out, Q\u2225 = 1.6", unit: "\xB0", measured: 3.2, ours: 3.63 },
        { what: "angle taken out, Q\u2225 = 2.0", unit: "\xB0", measured: 5.5, ours: 6.06 }
      ]
    }
  ]
};

// src/limits.ts
var LIMITS2 = {
  /** N = (2M+1)² plane waves: M ≤ 15. */
  planeWaves: 961,
  kPoints: 121,
  bands: 8,
  gapMapValues: 32,
  /** The gap map solves count × 2 polarisations × 61 k-points: N ≤ 441 (M ≤ 10). At M = 10 the time allows 19 values (`WORK.gapMap`). */
  gapMapPlaneWaves: 441,
  /** The isofrequency tool solves the 231-point wedge and the Γ–M curvature: N ≤ 441 (M ≤ 10). */
  isofrequencyPlaneWaves: 441,
  /** Cells between the copies of a changed row in defect_modes: a waveguide in large holes takes over half a minute (owner, 2026-12-22). */
  waveguideCells: 7,
  /** The same for TE light: 9 in a sheet take about 20 s on one free core. */
  waveguideCellsTE: 9,
  /** a TE cavity in a sheet: 9 cells take about 20 s on one free core, and up to 1.8 times that on the host */
  cavityCellsTE: 9,
  /** and as long with 7 when it lies on glass: both kinds of light are solved together (2027-01-01) */
  cavityCellsGlass: 7,
  /** And on glass, where both kinds of light are solved together: 5 take up to 40 s, 7 up to 57 s (2026-12-31). */
  waveguideCellsGlass: 5,
  /** Rows of each crystal between two edges in edge_modes: 11 take 35 s, 9 take 25 s, on one free core. */
  edgeRows: 9,
  /** TE light takes about three times as long as TM. */
  edgeRowsTE: 7,
  /** In a sheet of finite thickness: rows with 81 plane waves per cell (plane_wave_order 7), and with 49 (up to 6). */
  edgeRowsSheet: 5,
  edgeRowsSheetFewer: 7,
  /** 2M + 1 RCWA harmonics. */
  rcwaHarmonics: 41,
  rcwaRows: 32,
  rcwaSlices: 32,
  slabPoints: 256,
  /** Frequencies per slab_transmission call at which the diffracted orders are listed. */
  slabOrderFrequencies: 16,
  sweepValues: 16,
  fitSeries: 64,
  periods: 2e3,
  /** The sum of the case estimates of one get_validation_report call. */
  validationSeconds: 50,
  /** The estimated work of one gap_map, slab_transmission or filter call: past it the 60 s would run out, so it is refused at once. */
  workSeconds: 50,
  /** What the host gives a call (`maxDuration` of the route). */
  timeoutSeconds: 60,
  /** A computation is stopped here. At 60 s the host ends the call itself, with a bare 504 (seen on 1 January 2027). */
  stopSeconds: 55
};
var APP_URL = "https://lattice.photonicscalculators.com";
var REPO_URL = "https://github.com/Lazfiz/lattice-sim";
function permalink(state) {
  const q2 = stateQuery(state);
  return q2 ? `${APP_URL}/?${q2}` : `${APP_URL}/`;
}
var stateFrom = (patch) => normaliseState({ ...DEFAULT_STATE, ...patch });
var InputError = class extends Error {
};
var Refusal = class extends Error {
  constructor(reason, link2) {
    super(`Refused: ${reason} This endpoint's limits are those of SPEC \xA74.3. The permalink opens it in the browser app, which computes on your machine and has wider limits for some settings; a value over the app's own limit opens at that limit: ${link2}`);
    this.reason = reason;
    this.link = link2;
  }
  reason;
  link;
};
var WORK = {
  /** Per value of a gap map: 2 × 61 eigenproblems of N plane waves. */
  gapMap: (N) => 3e-8 * N ** 3,
  /** Per point of a slab: one S-matrix of n harmonics for each different layer, and the joins. */
  slab: (layers, n, pol) => layers * (pol === "curved" ? 1e-7 * n ** 3 + 23e-7 * n ** 2 : pol === "TE" ? 49e-9 * n ** 3 + 184e-8 * n ** 2 : 28e-9 * n ** 3 + 175e-8 * n ** 2),
  /** Of a filter, per unit of its normalised length Z: its 241 angles, those and the beam, or one row of a sweep. */
  filter: 24e-4,
  beam: 62e-4,
  sweepRow: 4e-4
};
function refuseLong(seconds, advice, link2) {
  if (seconds > LIMITS2.workSeconds) throw new Refusal(`this takes about ${Math.round(seconds)} s, and a call may use ${LIMITS2.timeoutSeconds} s. ${advice}`, link2);
}
function num(args2, key, spec = {}) {
  const raw = args2[key];
  if (raw === void 0 || raw === null) {
    if (spec.default !== void 0) return spec.default;
    throw new InputError(`${key} is required.`);
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) throw new InputError(`${key} must be a finite number.`);
  if (spec.integer && !Number.isInteger(raw)) throw new InputError(`${key} must be an integer.`);
  const lo = spec.min ?? -Infinity;
  const hi = spec.max ?? Infinity;
  if ((spec.exclusiveMin ? raw <= lo : raw < lo) || raw > hi) {
    throw new InputError(`${key} must be ${spec.exclusiveMin ? "greater than" : "at least"} ${lo}${Number.isFinite(hi) ? ` and at most ${hi}` : ""} (got ${raw}).`);
  }
  return raw;
}
var optNum = (args2, key, spec = {}) => args2[key] === void 0 || args2[key] === null ? null : num(args2, key, spec);
function choice(args2, key, options, fallback) {
  const raw = args2[key];
  if (raw === void 0 || raw === null) {
    if (fallback !== void 0) return fallback;
    throw new InputError(`${key} is required: one of ${options.join(", ")}.`);
  }
  if (typeof raw !== "string" || !options.includes(raw)) throw new InputError(`${key} must be one of ${options.join(", ")}.`);
  return raw;
}
function bool(args2, key, fallback) {
  const raw = args2[key];
  if (raw === void 0 || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new InputError(`${key} must be true or false.`);
  return raw;
}
function list(args2, key) {
  const raw = args2[key];
  if (raw === void 0 || raw === null) return null;
  if (!Array.isArray(raw)) throw new InputError(`${key} must be an array.`);
  return raw;
}
var round = (x, digits) => Number.isFinite(x) ? Number(x.toFixed(digits)) : x;
var sig = (x, digits = 4) => Number.isFinite(x) && x !== 0 ? Number(x.toPrecision(digits)) : x;
var roundT = (x) => Math.abs(x) < 1e-3 ? sig(x, 4) : round(x, 4);

// ../../data/presets/index.json
var presets_default = {
  note: "The presets of SPEC \xA75.3, in the order shown. Written with the records; scripts/crossref.ts updates the sources.",
  presets: [
    "square-rods-tm-gap",
    "hex-holes-complete-gap",
    "hex-holes-te-gap",
    "honeycomb-complete-gap",
    "topological-six-rods",
    "topological-edge",
    "triangle-edge",
    "measured-silicon-pores",
    "missing-rod-cavity",
    "missing-row-waveguide",
    "w1-silicon-sheet",
    "quarter-wave-bragg",
    "eight-rows",
    "self-collimation-rods",
    "supercollimation-si-slab",
    "chirped-filter-normalised",
    "glass-633",
    "glass-970",
    "paraxial-fails"
  ]
};

// ../../data/presets/square-rods-tm-gap.json
var square_rods_tm_gap_default = {
  id: "square-rods-tm-gap",
  name: "Square rods, TM gap",
  kind: "preset",
  available: true,
  screen: "bands",
  state: {
    structure: {
      lattice: "square",
      radius: 0.2,
      epsIn: 8.9,
      epsOut: 1
    },
    polarisation: "both",
    M: 7
  },
  look_at: "The TM gap between bands 1 and 2, bounded by band 1 at M and band 2 at X; no TE gap among the lowest bands.",
  parameters: [
    {
      name: "lattice",
      value: "square, a",
      verified: true,
      note: "SPEC \xA73.1"
    },
    {
      name: "r/a",
      value: "0.2",
      verified: true,
      note: "SPEC \xA73.1"
    },
    {
      name: "\u03B5 (rods)",
      value: "8.9",
      verified: true,
      note: "SPEC \xA73.1"
    },
    {
      name: "book's gap/midgap",
      value: "not yet read",
      verified: false,
      note: "SPEC \xA78 item 1: the book value is (verify); the computed 31.4 % stands on its own"
    }
  ],
  sources: [
    {
      citation: "J. D. Joannopoulos, S. G. Johnson, J. N. Winn, R. D. Meade, Photonic Crystals: Molding the Flow of Light, 2nd ed. (Princeton University Press, 2008), ch. 5",
      doi: "10.2307/j.ctvcm4gz9",
      url: null,
      isbn: "978-0-691-12456-8",
      what_it_supports: "the structure and its TM gap (the book's figure of the square lattice of dielectric columns)",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        title: "Photonic Crystals: Molding the Flow of Light",
        isbn: "978-0-691-12456-8",
        first_author: "Joannopoulos"
      },
      note: "A book: its Crossref record carries the ISBN of this printed edition. The record is dated 2011, when the book went online, so the year is not compared."
    }
  ],
  published: "0.32 to 0.44 c/a (the owner's note); computed 0.3224 to 0.4425, 31.4 %"
};

// ../../data/presets/hex-holes-complete-gap.json
var hex_holes_complete_gap_default = {
  id: "hex-holes-complete-gap",
  name: "Triangular holes, complete gap",
  kind: "preset",
  available: true,
  screen: "bands",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.48,
      epsIn: 1,
      epsOut: 13
    },
    polarisation: "both",
    M: 7
  },
  look_at: "A frequency range forbidden for both polarisations: the TE gap of bands 1\u20132 overlaps the TM gap of bands 2\u20133.",
  parameters: [
    {
      name: "lattice",
      value: "hexagonal (triangular)",
      verified: true
    },
    {
      name: "r/a",
      value: "0.48",
      verified: true,
      note: "SPEC \xA73.3"
    },
    {
      name: "\u03B5 (background)",
      value: "13",
      verified: true,
      note: "SPEC \xA73.3"
    },
    {
      name: "book's complete-gap width",
      value: "not yet read",
      verified: false,
      note: "SPEC \xA78 item 1"
    }
  ],
  sources: [
    {
      citation: "J. D. Joannopoulos, S. G. Johnson, J. N. Winn, R. D. Meade, Photonic Crystals: Molding the Flow of Light, 2nd ed. (Princeton University Press, 2008), ch. 5",
      doi: "10.2307/j.ctvcm4gz9",
      url: null,
      isbn: "978-0-691-12456-8",
      what_it_supports: "the triangular lattice of air columns with a complete gap",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        title: "Photonic Crystals: Molding the Flow of Light",
        isbn: "978-0-691-12456-8",
        first_author: "Joannopoulos"
      },
      note: "A book: its Crossref record carries the ISBN of this printed edition. The record is dated 2011, when the book went online, so the year is not compared."
    }
  ],
  published: "computed 0.4298 to 0.5201 (19.0 %) at M = 8"
};

// ../../data/presets/hex-holes-te-gap.json
var hex_holes_te_gap_default = {
  id: "hex-holes-te-gap",
  name: "Triangular holes, TE gap",
  kind: "preset",
  available: true,
  screen: "bands",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.3,
      epsIn: 1,
      epsOut: 13
    },
    polarisation: "TE",
    M: 7
  },
  look_at: "The TE gap used by slab devices; no TM gap at this radius.",
  parameters: [
    {
      name: "r/a",
      value: "0.30",
      verified: true,
      note: "SPEC \xA73.3"
    },
    {
      name: "\u03B5 (background)",
      value: "13",
      verified: true,
      note: "SPEC \xA73.3"
    }
  ],
  sources: [
    {
      citation: "J. D. Joannopoulos, S. G. Johnson, J. N. Winn, R. D. Meade, Photonic Crystals: Molding the Flow of Light, 2nd ed. (Princeton University Press, 2008), ch. 5",
      doi: "10.2307/j.ctvcm4gz9",
      url: null,
      isbn: "978-0-691-12456-8",
      what_it_supports: "the triangular lattice of air columns, TE gap",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        title: "Photonic Crystals: Molding the Flow of Light",
        isbn: "978-0-691-12456-8",
        first_author: "Joannopoulos"
      },
      note: "A book: its Crossref record carries the ISBN of this printed edition. The record is dated 2011, when the book went online, so the year is not compared."
    }
  ],
  published: "computed 0.1990 to 0.2657 (28.7 %) at M = 8"
};

// ../../data/presets/honeycomb-complete-gap.json
var honeycomb_complete_gap_default = {
  id: "honeycomb-complete-gap",
  name: "Honeycomb of rods, complete gap",
  kind: "preset",
  available: true,
  screen: "bands",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.2033,
      epsIn: 13.6,
      epsOut: 1,
      arrangement: "honeycomb"
    },
    polarisation: "both",
    M: 10
  },
  look_at: "Rods, not holes, with a gap for both polarisations: two GaAs rods per cell, arranged like the atoms of graphite.",
  parameters: [
    {
      name: "lattice",
      value: "honeycomb, two rods per cell",
      verified: true,
      note: "the paper calls it the graphite structure"
    },
    {
      name: "\u03B5 (GaAs rods)",
      value: "13.6",
      verified: true,
      note: "read from the paper"
    },
    {
      name: "r/a",
      value: "0.2033",
      verified: true,
      note: "the paper gives the filling, \u03B2 = 30 %"
    },
    {
      name: "a",
      value: "\u221A3 times theirs",
      verified: true,
      note: "the paper measures lengths by the distance of neighbours"
    }
  ],
  sources: [
    {
      citation: "D. Cassagne, C. Jouanin, D. Bertho, Hexagonal photonic-band-gap structures, Phys. Rev. B 53, 7134 (1996)",
      doi: "10.1103/PhysRevB.53.7134",
      url: null,
      isbn: null,
      what_it_supports: "the complete gap of rods on the graphite structure, its middle and width (p. 7141)",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        journal: "Physical Review B",
        volume: "53",
        page: "7134",
        year: 1996,
        first_author: "Cassagne"
      }
    }
  ],
  published: "complete gap at 0.37 (distance of neighbours over \u03BB), 10 % wide; computed 0.360 and 11.7 %. Their expansion converges slowly: redone, it gives 0.369 and 10.1 %"
};

// ../../data/presets/topological-edge.json
var topological_edge_default = {
  id: "topological-edge",
  name: "Light along the edge of a topological crystal",
  kind: "preset",
  available: true,
  screen: "defect",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.12,
      epsIn: 11.7,
      epsOut: 1,
      arrangement: "six",
      spread: 0.345
    },
    edge: {
      spread: 0.32,
      rows: 7
    },
    polarisation: "TM",
    M: 7
  },
  look_at: "Two curves cross the gap: light that runs right and light that runs left. Give the second crystal a circle of 0.345 as well and they are gone.",
  parameters: [
    {
      name: "\u03B5 (silicon rods)",
      value: "11.7",
      verified: true,
      note: "read from the paper"
    },
    {
      name: "R/a of the two crystals",
      value: "0.345 and 0.32",
      verified: true,
      note: "a/R = 2.9 and 3.125, as in Fig. 5. Seven rows of each here; the paper has 45 and 6"
    },
    {
      name: "r/a",
      value: "0.12",
      verified: true,
      note: "rods of 0.24 \xB5m at a = 1 \xB5m, as the caption of Fig. 5 says"
    }
  ],
  sources: [
    {
      citation: "L.-H. Wu, X. Hu, Scheme for achieving a topological photonic crystal by using dielectric material, Phys. Rev. Lett. 114, 223901 (2015)",
      doi: "10.1103/PhysRevLett.114.223901",
      url: null,
      isbn: null,
      what_it_supports: "two crystals side by side and the light at their edge (p. 223901-4, Fig. 5a, b)",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        journal: "Physical Review Letters",
        volume: "114",
        page: "223901",
        year: 2015,
        first_author: "Wu"
      }
    }
  ],
  published: "the curves of Fig. 5a meet at 0.476 a/\u03BB; computed 0.461. The figure fits thinner rods, r near 0.113a"
};

// ../../data/presets/triangle-edge.json
var triangle_edge_default = {
  id: "triangle-edge",
  name: "TE light along an edge in a silicon sheet",
  kind: "preset",
  available: true,
  screen: "defect",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.15625,
      epsIn: 1,
      epsOut: 7.93,
      shape: "triangle",
      arrangement: "six",
      spread: 0.36375
    },
    edge: {
      spread: 0.30375,
      rows: 7,
      pol: "TE"
    },
    polarisation: "TE",
    M: 7
  },
  look_at: 'Triangular holes hold TE light, the kind that a thin sheet guides. Two curves cross the gap, as for the rods of Wu & Hu, and the table compares them with the crystals that were made. This is the quick calculation in two dimensions; choose holes "in a sheet" for the real thickness.',
  parameters: [
    {
      name: "a",
      value: "800 nm",
      verified: true,
      note: "read from the paper (Materials and Methods)"
    },
    {
      name: "r/a (half a side)",
      value: "0.15625",
      verified: true,
      note: "triangles of 250 nm; their corners are rounded with 25 nm in the paper and sharp here"
    },
    {
      name: "R/a of the two crystals",
      value: "0.36375 and 0.30375",
      verified: true,
      note: "291 and 243 nm from the middle of the cell"
    },
    {
      name: "\u03B5 of the sheet",
      value: "7.93",
      verified: true,
      note: "not from the paper, which has 220 nm of silicon (index 3.48) in three dimensions: the square of the index of the TE light that such a sheet guides at 1550 nm"
    }
  ],
  sources: [
    {
      citation: "N. Parappurath, F. Alpeggiani, L. Kuipers, E. Verhagen, Direct observation of topological edge states in silicon photonic crystals: Spin, dispersion, and chiral routing, Sci. Adv. 6, eaaw4137 (2020)",
      doi: "10.1126/sciadv.aaw4137",
      url: null,
      isbn: null,
      what_it_supports: "the two crystals (Materials and Methods), their gaps, and the light at the zigzag edge between them (Fig. 3B)",
      verified: true,
      checked_on: "2026-12-26",
      expect: {
        journal: "Science Advances",
        volume: "6",
        year: 2020,
        first_author: "Parappurath"
      }
    }
  ],
  published: "gaps of 4.7 % and 7.8 % calculated in three dimensions, here 4.4 % and 6.2 %; the curves meet at 0.514 a/\u03BB (read from Fig. 3B), here at 0.490"
};

// ../../data/presets/topological-six-rods.json
var topological_six_rods_default = {
  id: "topological-six-rods",
  name: "Six rods per cell: a topological crystal",
  kind: "preset",
  available: true,
  screen: "bands",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.1149,
      epsIn: 11.7,
      epsOut: 1,
      arrangement: "six",
      spread: 0.3448
    },
    polarisation: "TM",
    M: 10
  },
  look_at: "The gap between bands 3 and 4 is topological. Set R/a to 0.333 and it closes at \u0393; below that it opens again as an ordinary gap, with the pairs of bands beside it the other way round.",
  parameters: [
    {
      name: "\u03B5 (silicon rods)",
      value: "11.7",
      verified: true,
      note: "read from the paper"
    },
    {
      name: "R/a",
      value: "1/2.9 = 0.3448",
      verified: true,
      note: "the paper gives a/R = 2.9"
    },
    {
      name: "r/a",
      value: "0.1149",
      verified: true,
      note: "rods of diameter 2R/3, as the caption of Fig. 3 says. The printed gap fits r = 0.12a better"
    }
  ],
  sources: [
    {
      citation: "L.-H. Wu, X. Hu, Scheme for achieving a topological photonic crystal by using dielectric material, Phys. Rev. Lett. 114, 223901 (2015)",
      doi: "10.1103/PhysRevLett.114.223901",
      url: null,
      isbn: null,
      what_it_supports: "the exchange of the p and d bands at a/R = 3 and the gap at a/R = 2.9 (p. 223901-3, Fig. 3)",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        journal: "Physical Review Letters",
        volume: "114",
        page: "223901",
        year: 2015,
        first_author: "Wu"
      }
    }
  ],
  published: "gap of 5.47 THz at 138.77 THz for a = 1 \xB5m; computed 5.74 at 142.18, or 5.69 at 138.48 with r = 0.12a"
};

// ../../data/presets/measured-silicon-pores.json
var measured_silicon_pores_default = {
  id: "measured-silicon-pores",
  name: "Measured: pores in silicon",
  kind: "preset",
  available: true,
  screen: "gapmap",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.456,
      epsIn: 1,
      epsOut: 11.7
    },
    gapmap: {
      param: "radius",
      from: 0.352,
      to: 0.496,
      count: 19,
      M: 7
    }
  },
  look_at: "The marks are gap edges measured on 17 silicon crystals, the bands are computed. They agree within about 5 % up to r = 0.44a. In the thin-walled crystals beyond, the lower TE edge was measured up to 15 % below the calculation.",
  parameters: [
    {
      name: "lattice",
      value: "hexagonal, a = 1.5 \xB5m, pores 100 \xB5m deep",
      verified: true,
      note: "section 4.2 and Fig. 5"
    },
    {
      name: "r/a",
      value: "0.360 to 0.488 in steps of 0.008",
      verified: true,
      note: "read off Fig. 5"
    },
    {
      name: "gap edges",
      value: "17 samples, read to \xB1 0.002 in a/\u03BB",
      verified: true,
      note: "read off Fig. 5. The TM marks at r/a = 0.408 and 0.416 lie under the printed curves and are left out, as are the marks of the higher TM gaps."
    },
    {
      name: "\u03B5 (silicon)",
      value: "11.7",
      verified: false,
      note: "The paper does not print the value it used. 11.7 is silicon at 5 \xB5m (Salzberg & Villa, the material record); between 2.7 and 6.8 \xB5m, where the gaps lie, it is 11.81 to 11.69."
    }
  ],
  sources: [
    {
      citation: "A. Birner, R. B. Wehrspohn, U. M. G\xF6sele, K. Busch, Silicon-based photonic crystals, Adv. Mater. 13, 377 (2001)",
      doi: "10.1002/1521-4095(200103)13:6<377::AID-ADMA377>3.0.CO;2-X",
      url: null,
      isbn: null,
      what_it_supports: "the measured and calculated gap edges against r/a (Fig. 5), and the centre of the complete gap at 3.2 \xB5m for pores 1.36 \xB5m wide",
      verified: true,
      checked_on: "2026-12-22",
      expect: {
        journal: "Advanced Materials",
        volume: "13",
        page: "377",
        year: 2001,
        first_author: "Birner"
      }
    }
  ],
  published: "measured complete gap centred at 3.2 \xB5m for pores 1.36 \xB5m wide (r/a = 0.453), none for 1.06 \xB5m (0.353); widest complete gap calculated at r/a = 0.478 (Fig. 5)",
  measured: {
    label: "Birner 2001",
    period_nm: 1500,
    param: "radius",
    lattice: "hex",
    epsIn: 1,
    epsOut: [
      11.4,
      12.2
    ],
    reading_error: 2e-3,
    bands: {
      TE: [
        1,
        2
      ],
      TM: [
        2,
        3
      ]
    },
    points: [
      { r_over_a: 0.36, TE: [0.22, 0.341], TM: null },
      { r_over_a: 0.368, TE: [0.229, 0.356], TM: null },
      { r_over_a: 0.376, TE: [0.239, 0.375], TM: null },
      { r_over_a: 0.384, TE: [0.246, 0.397], TM: null },
      { r_over_a: 0.392, TE: [0.246, 0.409], TM: null },
      { r_over_a: 0.4, TE: [0.26, 0.417], TM: null },
      { r_over_a: 0.408, TE: [0.252, 0.427], TM: null },
      { r_over_a: 0.416, TE: [0.253, 0.434], TM: null },
      { r_over_a: 0.424, TE: [0.265, 0.449], TM: [0.38, 0.391] },
      { r_over_a: 0.432, TE: [0.269, 0.46], TM: [0.382, 0.403] },
      { r_over_a: 0.44, TE: [0.272, 0.476], TM: [0.394, 0.41] },
      { r_over_a: 0.448, TE: [0.28, 0.487], TM: [0.405, 0.427] },
      { r_over_a: 0.456, TE: [0.289, 0.492], TM: [0.427, 0.488] },
      { r_over_a: 0.464, TE: [0.292, 0.503], TM: [0.415, 0.518] },
      { r_over_a: 0.472, TE: [0.323, 0.508], TM: [0.447, 0.53] },
      { r_over_a: 0.48, TE: [0.351, 0.528], TM: [0.446, 0.552] },
      { r_over_a: 0.488, TE: [0.352, 0.524], TM: [0.448, 0.525] }
    ]
  }
};

// ../../data/presets/missing-rod-cavity.json
var missing_rod_cavity_default = {
  id: "missing-rod-cavity",
  name: "One rod missing: a cavity",
  kind: "preset",
  available: true,
  screen: "defect",
  state: {
    structure: {
      lattice: "square",
      radius: 0.2,
      epsIn: 11.56,
      epsOut: 1
    },
    M: 7,
    defect: {
      type: "cavity",
      radius: 0,
      size: 7
    }
  },
  look_at: "Light trapped where a rod is missing. Then slide the rod's radius: thinner rods trap a round mode, thicker ones a pair with two lobes.",
  parameters: [
    {
      name: "lattice",
      value: "square, a",
      verified: true,
      note: "SPEC \xA71.11"
    },
    {
      name: "r/a",
      value: "0.2",
      verified: true,
      note: "Villeneuve et al. 1996, section III"
    },
    {
      name: "\u03B5 (rods)",
      value: "11.56 (n = 3.4)",
      verified: true,
      note: "Villeneuve et al. 1996, section III"
    },
    {
      name: "the paper's mode frequencies",
      value: "0.38 with the rod removed, 0.33 at radius 0.10a; gap 0.29 to 0.42",
      verified: true,
      note: "Read in the paper 2026-12-22 (section III A and Fig. 1): the same crystal and the same 7 \xD7 7 cells"
    }
  ],
  sources: [
    {
      citation: "P. R. Villeneuve, S. Fan, J. D. Joannopoulos, Microcavities in photonic crystals: mode symmetry, tunability, and coupling efficiency, Phys. Rev. B 54, 7837 (1996)",
      doi: "10.1103/PhysRevB.54.7837",
      url: null,
      isbn: null,
      what_it_supports: "tuning a cavity by the radius of one rod, and the symmetry of its modes",
      verified: true,
      checked_on: "2026-12-22",
      expect: {
        title: "Microcavities in photonic crystals: Mode symmetry, tunability, and coupling efficiency",
        year: 1996,
        first_author: "Villeneuve"
      }
    }
  ],
  published: "Villeneuve et al. 1996: 0.38, in the gap 0.29 to 0.42; computed 0.3780, in the gap 0.286 to 0.421"
};

// ../../data/presets/missing-row-waveguide.json
var missing_row_waveguide_default = {
  id: "missing-row-waveguide",
  name: "One row missing: a waveguide",
  kind: "preset",
  available: true,
  screen: "defect",
  state: {
    structure: {
      lattice: "square",
      radius: 0.18,
      epsIn: 11.56,
      epsOut: 1
    },
    M: 7,
    defect: {
      type: "guide",
      radius: 0,
      size: 7
    }
  },
  look_at: "The bright curve crosses the gap: light at those frequencies runs along the missing row and cannot leave it.",
  parameters: [
    {
      name: "lattice",
      value: "square, a",
      verified: true,
      note: "SPEC \xA71.11"
    },
    {
      name: "r/a",
      value: "0.18",
      verified: true,
      note: "Mekis et al. 1996, p. 3787"
    },
    {
      name: "\u03B5 (rods)",
      value: "11.56 (n = 3.4)",
      verified: true,
      note: "Mekis et al. 1996, p. 3787"
    },
    {
      name: "the paper's guided mode",
      value: "from 0.312 at k = 0 to the top of the gap at k = 0.38 \xB7 2\u03C0/a; gap 0.302 to 0.443",
      verified: true,
      note: "Read in the paper 2026-12-22 (p. 3787): the same crystal"
    }
  ],
  sources: [
    {
      citation: "A. Mekis, J. C. Chen, I. Kurland, S. Fan, P. R. Villeneuve, J. D. Joannopoulos, High transmission through sharp bends in photonic crystal waveguides, Phys. Rev. Lett. 77, 3787 (1996)",
      doi: "10.1103/PhysRevLett.77.3787",
      url: null,
      isbn: null,
      what_it_supports: "a missing row of rods as a waveguide",
      verified: true,
      checked_on: "2026-12-22",
      expect: {
        title: "High Transmission through Sharp Bends in Photonic Crystal Waveguides",
        year: 1996,
        first_author: "Mekis"
      }
    }
  ],
  published: "Mekis et al. 1996: one guided mode from 0.312, in the gap 0.302 to 0.443; computed: from 0.312, in the gap 0.303 to 0.445"
};

// ../../data/presets/quarter-wave-bragg.json
var quarter_wave_bragg_default = {
  id: "quarter-wave-bragg",
  name: "Quarter-wave Bragg mirror",
  kind: "preset",
  available: true,
  screen: "crystal",
  state: {
    mode: "1d",
    stack: {
      nH: 2.3,
      nL: 1.45,
      lambda0Nm: 1e3,
      periods: 20,
      incident: 1,
      exit: 1
    }
  },
  look_at: "|cos K\u039B| > 1 inside the first gap; T at the design wavelength falls by (nL/nH)\xB2 per period.",
  parameters: [
    {
      name: "nH, nL",
      value: "2.3, 1.45",
      verified: true,
      note: "SPEC \xA73.4"
    },
    {
      name: "quarter-wave at \u03BB0",
      value: "yes",
      verified: true,
      note: "SPEC \xA73.4"
    }
  ],
  sources: [
    {
      citation: "P. Yeh, A. Yariv, C.-S. Hong, J. Opt. Soc. Am. 67, 423 (1977)",
      doi: "10.1364/JOSA.67.000423",
      url: null,
      isbn: null,
      what_it_supports: "the Bloch dispersion of a periodic bilayer",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Journal of the Optical Society of America",
        volume: "67",
        page: "423",
        year: 1977,
        first_author: "Yeh"
      },
      note: "The DOI is the one recorded in the vendored photonics-calculators file thin-film/photonic-crystal.ts."
    }
  ],
  published: "first gap/midgap (4/\u03C0) asin(0.85/3.75) = 0.291131; T(20 periods, midgap) = 3.87e-8"
};

// ../../data/presets/eight-rows.json
var eight_rows_default = {
  id: "eight-rows",
  name: "Eight rows of rods",
  kind: "preset",
  available: true,
  screen: "slab",
  state: {
    structure: {
      lattice: "square",
      radius: 0.2,
      epsIn: 8.9,
      epsOut: 1
    },
    slab: {
      rows: 8,
      thetaDeg: 0,
      nRef: 1,
      omegaMin: 0.2,
      omegaMax: 0.55,
      points: 141,
      harmonics: 12,
      slices: 16
    }
  },
  look_at: "Transmission against the projected bands: the stop band runs from band 1 at X to band 2 at X.",
  parameters: [
    {
      name: "rows",
      value: "8",
      verified: true,
      note: "SPEC \xA73.5"
    },
    {
      name: "harmonics, slices",
      value: "25, 16 per row",
      verified: true,
      note: "SPEC \xA72.5"
    }
  ],
  sources: [
    {
      citation: "M. G. Moharam, T. K. Gaylord, J. Opt. Soc. Am. 71, 811 (1981)",
      doi: "10.1364/josa.71.000811",
      url: null,
      isbn: null,
      what_it_supports: "RCWA of planar gratings",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Journal of the Optical Society of America",
        volume: "71",
        page: "811",
        year: 1981,
        first_author: "Moharam"
      }
    },
    {
      citation: "J. D. Joannopoulos, S. G. Johnson, J. N. Winn, R. D. Meade, Photonic Crystals: Molding the Flow of Light, 2nd ed. (Princeton University Press, 2008), ch. 5",
      doi: "10.2307/j.ctvcm4gz9",
      url: null,
      isbn: "978-0-691-12456-8",
      what_it_supports: "the crystal (SPEC \xA73.1)",
      verified: true,
      checked_on: "2026-12-23",
      expect: {
        title: "Photonic Crystals: Molding the Flow of Light",
        isbn: "978-0-691-12456-8",
        first_author: "Joannopoulos"
      },
      note: "A book: its Crossref record carries the ISBN of this printed edition. The record is dated 2011, when the book went online, so the year is not compared."
    }
  ],
  published: "this document, SPEC \xA73.5: T < 1e-2 from 0.280 to 0.442"
};

// ../../data/presets/self-collimation-rods.json
var self_collimation_rods_default = {
  id: "self-collimation-rods",
  name: "Self-collimation in rods",
  kind: "preset",
  available: true,
  screen: "isofreq",
  state: {
    structure: {
      lattice: "square",
      radius: 0.2,
      epsIn: 8.9,
      epsOut: 1
    },
    polarisation: "TM",
    M: 7,
    isofreq: {
      band: 1,
      nk: 41,
      omega: null
    }
  },
  look_at: "The contour at \u03C9_sc is a straight line across \u0393\u2013M: D = 0, the crystal cancels diffraction.",
  parameters: [
    {
      name: "structure",
      value: "SPEC \xA73.1 rods",
      verified: true
    },
    {
      name: "published \u03C9_sc for this lattice",
      value: "not yet read",
      verified: false,
      note: "SPEC \xA78 item 11 (Witzens, Lon\u010Dar & Scherer 2002 is the likely source)"
    }
  ],
  sources: [
    {
      citation: "H. Kosaka et al., Appl. Phys. Lett. 74, 1212 (1999)",
      doi: "10.1063/1.123502",
      url: null,
      isbn: null,
      what_it_supports: "self-collimation in photonic crystals (the effect)",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Applied Physics Letters",
        volume: "74",
        page: "1212",
        year: 1999,
        first_author: "Kosaka"
      }
    }
  ],
  published: "computed \u03C9_sc = 0.2986 at s/|\u0393M| = 0.728 (M = 10)"
};

// ../../data/presets/supercollimation-si-slab.json
var supercollimation_si_slab_default = {
  id: "supercollimation-si-slab",
  name: "Supercollimation in a silicon slab (2D proxy)",
  kind: "preset",
  available: true,
  screen: "isofreq",
  state: {
    structure: {
      lattice: "square",
      radius: 0.3,
      epsIn: 1,
      epsOut: 8.4
    },
    polarisation: "TE",
    M: 7,
    isofreq: {
      band: 1,
      nk: 41,
      omega: null
    }
  },
  look_at: "A 2D TE proxy of a slab device: holes in an effective-index background of \u03B5 = 8.4. It brackets the published a/\u03BB \u2248 0.233; it does not reproduce a slab.",
  parameters: [
    {
      name: "a",
      value: "\u2248 350 nm",
      verified: false,
      note: "SPEC \xA73.11 (verify)"
    },
    {
      name: "\u03BB",
      value: "\u2248 1500 nm",
      verified: false,
      note: "SPEC \xA73.11 (verify)"
    },
    {
      name: "r/a",
      value: "0.30",
      verified: false,
      note: "chosen for the proxy (SPEC \xA73.11 table); the paper's value is (verify)"
    },
    {
      name: "slab thickness, effective \u03B5",
      value: "\u03B5 = 8.4 assumed",
      verified: false,
      note: "SPEC \xA78 item 2"
    }
  ],
  sources: [
    {
      citation: "P. T. Rakich et al., Nat. Mater. 5, 93 (2006)",
      doi: "10.1038/nmat1568",
      url: null,
      isbn: null,
      what_it_supports: "supercollimation of light in a silicon photonic crystal",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Nature Materials",
        volume: "5",
        page: "93",
        year: 2006,
        first_author: "Rakich"
      }
    }
  ],
  published: "a/\u03BB \u2248 0.233 (verify); 2D proxy \u03C9_sc = 0.2274 at r = 0.30, \u03B5 = 8.4"
};

// ../../data/presets/w1-silicon-sheet.json
var w1_silicon_sheet_default = {
  id: "w1-silicon-sheet",
  name: "W1: one row of holes left out of a silicon sheet",
  kind: "preset",
  available: true,
  screen: "defect",
  state: {
    structure: {
      lattice: "hex",
      radius: 0.3,
      epsIn: 1,
      epsOut: 12.1
    },
    polarisation: "TE",
    M: 7,
    latticeConstantNm: 400,
    defect: {
      type: "guide",
      radius: 0,
      size: 7,
      pol: "TE",
      thickness: 0.55
    }
  },
  look_at: "Light runs along the row where the holes are missing. Below the light line it cannot leave the sheet. The even curve flattens towards the end of the zone: there the light is slow, and the card says in which wavelengths.",
  parameters: [
    {
      name: "lattice",
      value: "hexagonal, holes, a = 400 nm",
      verified: true,
      note: "SPEC \xA71.17; chosen so that the slow light lies near 1500 nm"
    },
    {
      name: "r/a",
      value: "0.3",
      verified: true,
      note: "a common choice for such guides; this program's own example, not a paper's"
    },
    {
      name: "\u03B5 (silicon)",
      value: "12.1 (n = 3.48)",
      verified: true,
      note: "the silicon record gives 12.09 at 1550 nm"
    },
    {
      name: "thickness",
      value: "0.55 a = 220 nm",
      verified: true,
      note: "the usual silicon layer of photonic chips"
    }
  ],
  sources: [
    {
      citation: "S. G. Johnson, P. R. Villeneuve, S. Fan, J. D. Joannopoulos, Linear waveguides in photonic-crystal slabs, Phys. Rev. B 62, 8212 (2000)",
      doi: "10.1103/PhysRevB.62.8212",
      url: null,
      isbn: null,
      what_it_supports: "a changed row in a crystal sheet as a waveguide below the light line. Only its Crossref record was read, not its text, so no number is compared with it",
      verified: true,
      checked_on: "2026-12-28",
      expect: {
        title: "Linear waveguides in photonic-crystal slabs",
        year: 2e3,
        first_author: "Johnson"
      }
    }
  ]
};

// ../../data/presets/chirped-filter-normalised.json
var chirped_filter_normalised_default = {
  id: "chirped-filter-normalised",
  name: "Chirped filter, normalised",
  kind: "preset",
  available: true,
  screen: "filter",
  state: {
    filter: {
      n0: 1.515,
      lambdaNm: 633,
      dPerpUm: 3,
      Q0: 0.61,
      Q1: 0.92,
      N: 61,
      dnRel: 8534779814615124e-19,
      outside: false,
      voxel: null
    }
  },
  look_at: "One dip (Q\u2225 = 0.92) against a rejection band (chirp 0.61 \u2192 0.92): f = 0.022, Z \u2248 500.",
  parameters: [
    {
      name: "f",
      value: "0.022",
      verified: true,
      note: "read from the paper's text (SPEC \xA73.7)"
    },
    {
      name: "Q\u2225",
      value: "0.61 \u2192 0.92",
      verified: true,
      note: "SPEC \xA73.7"
    },
    {
      name: "definition of f",
      value: "f = k\xB2\u0394n/(2q\u22A5\xB2)",
      verified: false,
      note: "derived from Eq. (1) (SPEC \xA78 item 3)"
    },
    {
      name: "physical units",
      value: "N-BK7 at 633 nm, d\u22A5 = 3 \xB5m, N = 61",
      verified: false,
      note: "an illustration: the figure is in normalised units"
    }
  ],
  sources: [
    {
      citation: "K. Staliunas, V. J. S\xE1nchez-Morcillo, Phys. Rev. A 79, 053807 (2009)",
      doi: "10.1103/PhysRevA.79.053807",
      url: null,
      isbn: null,
      what_it_supports: "the paraxial model and the chirped filter, Fig. 3",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Physical Review A",
        volume: "79",
        page: "053807",
        year: 2009,
        first_author: "Staliunas"
      }
    }
  ],
  published: "dip at K = 0.04; \u03B2 \u2248 1.24"
};

// ../../data/presets/glass-633.json
var glass_633_default = {
  id: "glass-633",
  name: "Filters in glass, 633 nm",
  kind: "preset",
  available: true,
  screen: "filter",
  state: {
    filter: {
      n0: 1.515,
      lambdaNm: 633,
      dPerpUm: 3,
      Q0: 1.2,
      Q1: 2,
      N: 30,
      dnRel: 0.0019397226851398,
      voxel: null
    }
  },
  look_at: "Dip depth oscillating with the number of periods; the chirp 1.2 \u2192 2.0 rejects a band of about 4\xB0.",
  parameters: [
    {
      name: "\u03BB, d\u22A5",
      value: "633 nm, 3 \xB5m",
      verified: true,
      note: "read from the paper (SPEC \xA73.8)"
    },
    {
      name: "Q\u2225",
      value: "1.2, 1.6, 2.0; chirp 1.2 \u2192 2.0",
      verified: true,
      note: "SPEC \xA73.8"
    },
    {
      name: "n0",
      value: "1.515",
      verified: false,
      note: "SPEC \xA78 item 4"
    },
    {
      name: "\u0394n",
      value: "1.94e-3 (f = 0.05 from the deepest dip at N = 8)",
      verified: false,
      note: "inferred; the voxel estimate gives half (SPEC \xA73.8)"
    },
    {
      name: "angles inside or outside",
      value: "outside assumed",
      verified: false,
      note: "SPEC \xA78 item 4"
    }
  ],
  sources: [
    {
      citation: "D. Gailevi\u010Dius, V. Purlys, K. Staliunas, Opt. Lett. 44, 4969 (2019)",
      doi: "10.1364/OL.44.004969",
      url: null,
      isbn: null,
      what_it_supports: "the filters in glass, angles and dip versus N",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Optics Letters",
        volume: "44",
        page: "4969",
        year: 2019,
        first_author: "Gailevi\u010Dius"
      }
    }
  ],
  published: "predicted 0.8 / 2.4 / 4.0\xB0, measured 1.08 / 3.2 / 5.5\xB0; deepest dip at 8 periods, revival at 14"
};

// ../../data/presets/glass-970.json
var glass_970_default = {
  id: "glass-970",
  name: "Filter at 970 nm, M\xB2 47 \u2192 28",
  kind: "preset",
  available: true,
  screen: "filter",
  state: {
    filter: {
      n0: 1.52,
      lambdaNm: 970,
      dPerpUm: 3,
      Q0: 1.15,
      Q1: 1.27,
      N: 80,
      dnRel: 1e-3,
      voxel: null
    }
  },
  look_at: "Beam cleaning in physical units: a rejected band of 1.5\xB0 to 2.5\xB0 outside the glass.",
  parameters: [
    {
      name: "\u03BB",
      value: "970 nm",
      verified: true,
      note: "SPEC \xA73.8"
    },
    {
      name: "n0",
      value: "1.52",
      verified: false,
      note: "SPEC \xA78 item 5"
    },
    {
      name: "d\u22A5, Q\u2225",
      value: "3 \xB5m; 1.15 \u2192 1.27",
      verified: false,
      note: "SPEC \xA78 item 5"
    },
    {
      name: "\u0394n",
      value: "1e-3",
      verified: false,
      note: "assumed: not given in SPEC"
    },
    {
      name: "N",
      value: "80",
      verified: false,
      note: "assumed"
    }
  ],
  sources: [
    {
      citation: "S. Gawali et al., Appl. Phys. Lett. 115, 141104 (2019)",
      doi: "10.1063/1.5113780",
      url: null,
      isbn: null,
      what_it_supports: "the 970 nm filter and its M\xB2 reduction",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Applied Physics Letters",
        volume: "115",
        page: "141104",
        year: 2019,
        first_author: "Gawali"
      }
    }
  ],
  published: "rejected band 1.5\xB0 to 2.5\xB0; M\xB2 from 47 to 28"
};

// ../../data/presets/paraxial-fails.json
var paraxial_fails_default = {
  id: "paraxial-fails",
  name: "Low-contrast crystal where paraxial fails",
  kind: "preset",
  available: true,
  screen: "filter",
  state: {
    filter: {
      n0: 1.515,
      lambdaNm: 633,
      dPerpUm: 3,
      Q0: 1.6,
      Q1: 1.6,
      N: 8,
      dnRel: 0.05,
      voxel: null,
      outside: false
    }
  },
  look_at: "At \u0394n = 5e-2 (f \u2248 1.3) the paraxial model is qualitatively wrong: press \u201CCross-check with RCWA\u201D. The trust panel shows the coupling in red.",
  parameters: [
    {
      name: "\u0394n",
      value: "5e-2",
      verified: true,
      note: "SPEC \xA73.10"
    },
    {
      name: "geometry",
      value: "Gailevi\u010Dius-like, Q\u2225 = 1.6, 8 periods",
      verified: true,
      note: "SPEC \xA73.10"
    }
  ],
  sources: [
    {
      citation: "K. Staliunas, V. J. S\xE1nchez-Morcillo, Phys. Rev. A 79, 053807 (2009)",
      doi: "10.1103/PhysRevA.79.053807",
      url: null,
      isbn: null,
      what_it_supports: "the paraxial model whose limit is shown",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Physical Review A",
        volume: "79",
        page: "053807",
        year: 2009,
        first_author: "Staliunas"
      }
    },
    {
      citation: "M. G. Moharam, T. K. Gaylord, J. Opt. Soc. Am. 71, 811 (1981)",
      doi: "10.1364/josa.71.000811",
      url: null,
      isbn: null,
      what_it_supports: "the full-wave RCWA",
      verified: true,
      checked_on: "2026-11-21",
      expect: {
        journal: "Journal of the Optical Society of America",
        volume: "71",
        page: "811",
        year: 1981,
        first_author: "Moharam"
      }
    }
  ],
  published: "this document, SPEC \xA73.10"
};

// src/presets.ts
var RECORDS = {
  "square-rods-tm-gap": square_rods_tm_gap_default,
  "hex-holes-complete-gap": hex_holes_complete_gap_default,
  "hex-holes-te-gap": hex_holes_te_gap_default,
  "honeycomb-complete-gap": honeycomb_complete_gap_default,
  "topological-six-rods": topological_six_rods_default,
  "topological-edge": topological_edge_default,
  "triangle-edge": triangle_edge_default,
  "measured-silicon-pores": measured_silicon_pores_default,
  "quarter-wave-bragg": quarter_wave_bragg_default,
  "eight-rows": eight_rows_default,
  "self-collimation-rods": self_collimation_rods_default,
  "supercollimation-si-slab": supercollimation_si_slab_default,
  "missing-rod-cavity": missing_rod_cavity_default,
  "missing-row-waveguide": missing_row_waveguide_default,
  "w1-silicon-sheet": w1_silicon_sheet_default,
  "chirped-filter-normalised": chirped_filter_normalised_default,
  "glass-633": glass_633_default,
  "glass-970": glass_970_default,
  "paraxial-fails": paraxial_fails_default
};
var cache2 = null;
function presets() {
  if (cache2) return cache2;
  cache2 = presets_default.presets.map((id) => {
    const record = RECORDS[id];
    if (!record) throw new Error(`data/presets/index.json lists ${id}, which is not imported in apps/mcp/src/presets.ts`);
    const problems = validateRecord(record);
    if (problems.length) throw new Error(`data/presets/${id}.json: ${problems.join("; ")}`);
    return record;
  });
  return cache2;
}

// src/tools.ts
var fail = (error) => ({ ok: false, error });
function guarded(fn) {
  return async (args2, ctx) => {
    try {
      return { ok: true, data: await fn(args2, ctx) };
    } catch (err) {
      if (err instanceof InputError || err instanceof Refusal) return fail(err.message);
      throw err;
    }
  };
}
function envelope(tool2, request, body, trust, state) {
  const out = {
    tool: tool2,
    engine_version: ENGINE_VERSION,
    kernel: getKernel().name,
    request,
    ...body,
    trust: trust.map((t) => ({ id: t.id, label: t.label, level: t.level, value: t.value === null ? null : sig(t.value, 3), display: t.display, detail: t.detail })),
    permalink: permalink(state)
  };
  return { ...out, hash: hashOf(out) };
}
var TWO_PI = 2 * Math.PI;
var deg = (rad) => rad * 180 / Math.PI;
var STRUCTURE_PROPS = {
  lattice: { type: "string", enum: ["square", "hex"], default: "square", description: "square (\u0393\u2013X\u2013M\u2013\u0393) or hex, the triangular lattice (\u0393\u2013M\u2013K\u2013\u0393)." },
  radius_over_a: { type: "number", exclusiveMinimum: 0, maximum: 0.5, description: "Radius of the rods or holes over the lattice constant a." },
  eps_in: { type: "number", minimum: 1, maximum: 30, description: "Permittivity inside the circles (rods: high; holes: 1)." },
  eps_out: { type: "number", minimum: 1, maximum: 30, description: "Permittivity of the background." }
};
var SHAPES = ["round", "square", "ring", "honeycomb", "six", "triangles"];
var SHAPE_PROPS = {
  in_each_cell: {
    type: "string",
    enum: SHAPES,
    default: "round",
    description: "round: one round rod or hole. square (square lattice only): a square one with its sides along the axes, radius_over_a being half its side. ring (both lattices): a tube, radius_over_a being its outer radius. honeycomb (hex only): two round rods, as the atoms of graphite; a is the hexagonal period, \u221A3 times the distance of neighbours. six (hex only): six round rods on a circle about the cell's centre. triangles (hex only; not in slab_transmission): six equilateral ones on that circle, a corner of each towards the cell's centre, radius_over_a being half a side."
  },
  inner_over_outer: { type: "number", minimum: 0.05, maximum: 0.95, default: 0.5, description: "ring only: the inner radius over the outer one." },
  circle_radius_over_a: { type: "number", minimum: 0.2, maximum: 0.45, default: 1 / 3, description: "six and triangles only: radius R of the circle on which the rods' centres lie. At 1/3 the crystal is a honeycomb of period a/\u221A3; TM bands of p and d symmetry change places there." }
};
var SHAPED_STRUCTURE_PROPS = {
  ...STRUCTURE_PROPS,
  radius_over_a: { ...STRUCTURE_PROPS.radius_over_a, description: "Radius of the rods or holes over the lattice constant a (a square or triangle: half its side; a ring: its outer radius). Neighbours may not overlap." },
  eps_in: { ...STRUCTURE_PROPS.eps_in, description: "Permittivity inside the rods or holes (rods: high; holes: 1)." },
  ...SHAPE_PROPS
};
var ORDER = { bands: [7, 10], gapMap: [5, 7], isofrequency: [7, 10] };
var defaultOrder = (what, s) => ORDER[what][isPlain(s) ? 0 : 1];
var M_PROP = (dflt, maxN, shaped) => ({
  type: "integer",
  minimum: 2,
  maximum: (Math.sqrt(maxN) - 1) / 2,
  default: dflt,
  description: `Plane-wave order M: N = (2M+1)\xB2 plane waves, at most ${maxN} here (SPEC \xA72.2: 7 interactive, 10 accurate, 15 export).` + (shaped ? ` Default ${dflt}, or ${shaped} when in_each_cell is not round.` : "")
});
function shapeOf2(args2, lattice2, allowed) {
  const id = choice(args2, "in_each_cell", SHAPES, "round");
  const given = (key) => args2[key] !== void 0 && args2[key] !== null;
  if (!allowed && (id !== "round" || given("inner_over_outer") || given("circle_radius_over_a"))) {
    throw new InputError("this tool takes one round rod or hole per cell; the other shapes (in_each_cell) work in bands, gap_map, isofrequency and slab_transmission.");
  }
  if (id !== "ring" && given("inner_over_outer")) throw new InputError('inner_over_outer belongs to in_each_cell "ring".');
  if (id === "triangles" && allowed === "slab") throw new InputError('slabs do not take in_each_cell "triangles"; bands, gap_map, isofrequency and edge_modes do.');
  const onCircle = id === "six" || id === "triangles";
  if (!onCircle && given("circle_radius_over_a")) throw new InputError('circle_radius_over_a belongs to in_each_cell "six" or "triangles".');
  if (id === "square" && lattice2 !== "square") throw new InputError('in_each_cell "square" needs lattice "square".');
  if ((id === "honeycomb" || onCircle) && lattice2 !== "hex") throw new InputError(`in_each_cell "${id}" needs lattice "hex".`);
  switch (id) {
    case "square":
      return { shape: "square" };
    case "ring":
      return { shape: "ring", inner: num(args2, "inner_over_outer", { min: 0.05, max: 0.95, default: 0.5 }) };
    case "honeycomb":
      return { arrangement: "honeycomb" };
    case "six":
    case "triangles":
      return { ...id === "triangles" ? { shape: "triangle" } : {}, arrangement: "six", spread: num(args2, "circle_radius_over_a", { min: 0.2, max: 0.45, default: 1 / 3 }) };
    default:
      return {};
  }
}
var shapeArgs = (s) => isPlain(s) ? {} : {
  in_each_cell: s.shape === "triangle" ? "triangles" : s.shape ?? s.arrangement,
  ...s.shape === "ring" ? { inner_over_outer: s.inner } : {},
  ...s.arrangement === "six" ? { circle_radius_over_a: s.spread } : {}
};
function shapeNote(s, te, M2) {
  if (s.shape === "triangle" && te && M2 < 13) return `At plane_wave_order ${M2} the TE bands 1 to 8 of triangles can be off by ${M2 >= 10 ? "up to about 0.7 %" : M2 >= 7 ? "up to about 4 %" : M2 >= 5 ? "up to about 7 %" : "more than 7 %"}, of rods more than of holes; at 13 they are within 0.3 % (SPEC \xA73.13).`;
  if (isPlain(s) || !te || M2 >= 10) return null;
  return `At plane_wave_order ${M2} the TE bands 1 to 8 of this shape can be off by ${M2 >= 7 ? "up to about 2 %" : M2 >= 5 ? "up to about 5 %" : "more than 5 %"}; at 10 they are within 0.5 % (SPEC \xA73.13).`;
}
function structureOf(args2, opts = {}) {
  const { skip } = opts;
  const lattice2 = choice(args2, "lattice", ["square", "hex"], "square");
  const s = {
    lattice: lattice2,
    radius: skip === "radius" ? 0.2 : num(args2, "radius_over_a", { min: 0, exclusiveMin: true, max: 0.5 }),
    epsIn: skip === "epsIn" ? 1 : num(args2, "eps_in", { min: 1, max: 30 }),
    epsOut: num(args2, "eps_out", { min: 1, max: 30 }),
    ...shapeOf2(args2, lattice2, opts.shapes ?? false)
  };
  if (skip !== "radius") {
    const problem = structureProblem(s);
    if (problem) throw new InputError(problem);
  }
  return s;
}
function orderOf(args2, dflt, maxN, state, what = "this tool") {
  const M2 = num(args2, "plane_wave_order", { min: 2, integer: true, default: dflt });
  const N = (2 * M2 + 1) ** 2;
  if (N > maxN) throw new Refusal(`plane_wave_order ${M2} means N = ${N} plane waves; ${what} takes at most ${maxN}.`, permalink(state(Math.min(M2, 15))));
  return M2;
}
function gapsOut(gaps, labels, zone) {
  return gaps.map((g, i) => ({
    bands: g.betweenBands,
    bottom_a_over_lambda: round(g.bottom, 5),
    top_a_over_lambda: round(g.top, 5),
    gap_midgap_percent: round(100 * g.gapMidgap, 2),
    bottom_at: labels(g.bottomAt),
    top_at: labels(g.topAt),
    ...zone ? { open_over_whole_zone: zone[i].holds, whole_zone_bottom_a_over_lambda: round(zone[i].bottom, 5), whole_zone_top_a_over_lambda: round(zone[i].top, 5) } : {}
  }));
}
var ZONE_M = { bands: 10, gapMap: 5 };
var bandsTool = {
  name: "bands",
  title: "Photonic band structure (2D plane-wave expansion)",
  description: "Band frequencies a/\u03BB of a 2D photonic crystal of round rods or holes (square or triangular lattice), or of the other shapes of in_each_cell (squares, rings, honeycomb, six per cell), TM (E along the rods) and/or TE (H along the rods), by plane-wave expansion with Li's factorisation rules. Default: the standard path (\u0393\u2013X\u2013M\u2013\u0393 or \u0393\u2013M\u2013K\u2013\u0393, 61 points); or your own k_points. Returns up to 8 bands at up to 121 k-points, the gaps (gap/midgap, the k-points where the edges sit), complete gaps on the path, the trust flags and a permalink.",
  inputSchema: {
    type: "object",
    properties: {
      ...SHAPED_STRUCTURE_PROPS,
      polarisation: { type: "string", enum: ["TM", "TE", "both"], default: "both" },
      plane_wave_order: M_PROP(ORDER.bands[0], LIMITS2.planeWaves, ORDER.bands[1]),
      n_bands: { type: "integer", minimum: 1, maximum: LIMITS2.bands, default: 8 },
      points_per_segment: { type: "integer", minimum: 1, maximum: 40, default: 20, description: "Points per path segment: 3n + 1 k-points." },
      k_points: {
        type: "array",
        maxItems: LIMITS2.kPoints,
        items: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 },
        description: "Bloch vectors [kx, ky] in units of 2\u03C0/a (X of the square lattice is [0.5, 0]). Any k: one outside the first zone is solved at its equal inside. Replaces the path; gaps are then over these points only, and the permalink opens the standard path."
      },
      check_convergence: { type: "boolean", default: false, description: "Also solve the path with M + 3 and report the change of the 4 lowest band edges (SPEC \xA72.7)." }
    },
    required: ["radius_over_a", "eps_in", "eps_out"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      const structure = structureOf(args2, { shapes: true });
      return stateFrom({ view: "bands", structure, polarisation: choice(args2, "polarisation", ["TM", "TE", "both"], "both"), M: args2.plane_wave_order ?? defaultOrder("bands", structure) });
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const structure = structureOf(args2, { shapes: true });
    const polarisation = choice(args2, "polarisation", ["TM", "TE", "both"], "both");
    const stateAt = (M3) => stateFrom({ view: "bands", structure, polarisation, M: M3 });
    const M2 = orderOf(args2, defaultOrder("bands", structure), LIMITS2.planeWaves, stateAt, "bands");
    const state = stateAt(M2);
    const nBandsRaw = num(args2, "n_bands", { min: 1, integer: true, default: 8 });
    if (nBandsRaw > LIMITS2.bands) throw new Refusal(`n_bands ${nBandsRaw} is over the limit of ${LIMITS2.bands} bands.`, permalink(state));
    const kRaw = list(args2, "k_points");
    let ks;
    let labels;
    let distance = null;
    if (kRaw) {
      if (kRaw.length === 0) throw new InputError("k_points must hold at least one [kx, ky].");
      if (kRaw.length > LIMITS2.kPoints) throw new Refusal(`${kRaw.length} k-points is over the limit of ${LIMITS2.kPoints}.`, permalink(state));
      ks = kRaw.map((k, i) => {
        if (!Array.isArray(k) || k.length !== 2 || !k.every((x) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 10)) {
          throw new InputError(`k_points[${i}] must be [kx, ky], two numbers in units of 2\u03C0/a with |k| \u2264 10.`);
        }
        return [TWO_PI * k[0], TWO_PI * k[1]];
      });
      labels = () => null;
    } else {
      const n = num(args2, "points_per_segment", { min: 1, integer: true, default: 20 });
      if (3 * n + 1 > LIMITS2.kPoints) throw new Refusal(`points_per_segment ${n} gives ${3 * n + 1} k-points; the limit is ${LIMITS2.kPoints}.`, permalink(state));
      const path = zonePath(structure.lattice, n);
      ks = path.k;
      distance = path.distance;
      labels = (i) => path.ticks.find((t) => t.index === i)?.label ?? null;
    }
    const checkConv = bool(args2, "check_convergence", false);
    if (checkConv && kRaw) throw new InputError("check_convergence works on the standard path; leave k_points out.");
    if (checkConv && (2 * (M2 + 3) + 1) ** 2 > LIMITS2.planeWaves) {
      throw new Refusal(`check_convergence solves with M + 3 = ${M2 + 3}, over the limit of ${LIMITS2.planeWaves} plane waves; use plane_wave_order \u2264 12.`, permalink(state));
    }
    const kernel = getKernel();
    const eps = inverseEpsilon(structure, M2);
    const inZone2 = ks.map((k) => foldK(eps.lattice, k));
    const pols2 = polarisation === "both" ? ["TM", "TE"] : [polarisation];
    const bands = {};
    const gaps = {};
    let hidden = 0;
    let gammaWorst = 0;
    for (const pol of pols2) {
      const rows = inZone2.map((k) => Array.from(frequenciesAt(eps, k, pol, nBandsRaw, kernel)));
      bands[pol] = rows;
      gaps[pol] = findGaps(rows);
      hidden += findGaps(rows, { minRelativeWidth: 0 }).length - gaps[pol].length;
      gammaWorst = Math.max(gammaWorst, Math.abs(kernel.eigvalsSym(operatorMatrix(eps, [0, 0], pol), eps.n, 1)[0]));
    }
    let convergence2 = pweConvergenceRow(null, null, M2);
    if (checkConv) {
      const more = inverseEpsilon(structure, M2 + 3);
      const nCheck = Math.max(3, nBandsRaw);
      for (const pol of pols2) {
        const base = nCheck === nBandsRaw ? bands[pol] : ks.map((k) => Array.from(frequenciesAt(eps, k, pol, nCheck, kernel)));
        const row = pweConvergenceRow(bandEdges(base), bandEdges(ks.map((k) => Array.from(frequenciesAt(more, k, pol, nCheck, kernel)))), M2);
        if (convergence2.value === null || (row.value ?? 0) > convergence2.value) convergence2 = row;
      }
    }
    const zone = !kRaw && M2 <= ZONE_M.bands ? zoneCheck(structure, M2, gaps, kernel) : null;
    const complete = bands.TM && bands.TE ? zone?.complete ?? completeGaps(gaps.TE, gaps.TM) : [];
    return envelope("bands", {
      lattice: structure.lattice,
      radius_over_a: structure.radius,
      eps_in: structure.epsIn,
      eps_out: structure.epsOut,
      ...shapeArgs(structure),
      polarisation,
      plane_wave_order: M2,
      n_bands: nBandsRaw,
      k_points: kRaw ? "given" : "standard path"
    }, {
      plane_waves: eps.n,
      k: ks.map((k, i) => ({
        kx_2pi_over_a: round(k[0] / TWO_PI, 6),
        ky_2pi_over_a: round(k[1] / TWO_PI, 6),
        label: labels(i),
        ...distance ? { distance_2pi_over_a: round(distance[i] / TWO_PI, 6) } : {}
      })),
      bands_a_over_lambda: Object.fromEntries(Object.entries(bands).map(([p, rows]) => [p, rows.map((r) => r.map((w) => round(w, 5)))])),
      gaps: Object.fromEntries(Object.entries(gaps).map(([p, g]) => [p, gapsOut(g, labels, zone ? zone[p] : null)])),
      complete_gaps: complete.map((g) => ({ bottom_a_over_lambda: round(g.bottom, 5), top_a_over_lambda: round(g.top, 5), gap_midgap_percent: round(100 * g.gapMidgap, 2) })),
      ...shapeNote(structure, polarisation !== "TM", M2) ? { accuracy_note: shapeNote(structure, polarisation !== "TM", M2) } : {},
      note: kRaw ? "Gaps are taken over the given k-points only; a gap of the crystal needs the whole zone boundary." : "Gaps are taken over the standard path (SPEC \xA71.1); edges narrower than 1e-3 relative are degeneracies, not gaps. " + (zone ? "The band edges were then searched over the whole zone: a gap with open_over_whole_zone false exists only on the sampled path, and complete_gaps leaves it out." : `The search over the whole zone runs up to plane_wave_order ${ZONE_M.bands}: narrow gaps here may close off the sampled points.`)
    }, [fillFactorRow(structure), gammaZeroRow(gammaWorst), gapRuleRow(hidden), ...zone ? [zoneRow(zone)] : [], convergence2], state);
  })
};
var gapMapTool = {
  name: "gap_map",
  title: "Gap map against r/a or \u03B5",
  description: `TE, TM and complete gaps of a 2D crystal as a function of the radius r/a or of \u03B5 inside the rods or holes (round, or a shape of in_each_cell), at most ${LIMITS2.gapMapValues} values, each a band calculation on the standard path with 8 bands. Gaps narrower than 1e-3 relative are ignored.`,
  inputSchema: {
    type: "object",
    properties: {
      ...SHAPED_STRUCTURE_PROPS,
      parameter: { type: "string", enum: ["radius_over_a", "eps_in"], default: "radius_over_a", description: "The swept quantity; its fixed value is then not needed." },
      from: { type: "number", description: "First value of the parameter." },
      to: { type: "number", description: "Last value of the parameter." },
      count: { type: "integer", minimum: 2, maximum: LIMITS2.gapMapValues, default: 32, description: `Values between from and to. At plane_wave_order 10 at most ${Math.floor(LIMITS2.workSeconds / WORK.gapMap(LIMITS2.gapMapPlaneWaves))} fit in a call.` },
      plane_wave_order: M_PROP(ORDER.gapMap[0], LIMITS2.gapMapPlaneWaves, ORDER.gapMap[1])
    },
    required: ["from", "to", "eps_out"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return gapMapState(args2).state;
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const { state, param } = gapMapState(args2);
    const count = num(args2, "count", { min: 2, integer: true, default: 32 });
    if (count > LIMITS2.gapMapValues) throw new Refusal(`count ${count} is over the limit of ${LIMITS2.gapMapValues} values.`, permalink(state));
    const M2 = orderOf(args2, defaultOrder("gapMap", state.structure), LIMITS2.gapMapPlaneWaves, (m) => stateFrom({ ...state, gapmap: { ...state.gapmap, M: Math.min(m, 10) } }), "gap_map");
    const s = stateFrom({ ...state, gapmap: { ...state.gapmap, count, M: M2 } });
    const each = WORK.gapMap((2 * M2 + 1) ** 2);
    refuseLong(count * each, `At plane_wave_order ${M2} at most ${Math.floor(LIMITS2.workSeconds / each)} values fit; or ask for the range in parts.`, permalink(s));
    const r = solveGapMap(s);
    const zone = M2 <= ZONE_M.gapMap ? zoneGapMap(s, r.columns) : null;
    const columns = zone ? zone.map((z, i) => ({ value: r.columns[i].value, TM: z.TM.filter((x) => x.holds), TE: z.TE.filter((x) => x.holds), complete: z.complete })) : r.columns;
    const g = (x) => ({
      ...x.betweenBands ? { bands: x.betweenBands } : {},
      bottom_a_over_lambda: round(x.bottom, 5),
      top_a_over_lambda: round(x.top, 5),
      gap_midgap_percent: round(100 * x.gapMidgap, 2)
    });
    return envelope("gap_map", {
      lattice: s.structure.lattice,
      parameter: param,
      from: s.gapmap.from,
      to: s.gapmap.to,
      count,
      plane_wave_order: M2,
      ...param === "radius_over_a" ? { eps_in: s.structure.epsIn } : { radius_over_a: s.structure.radius },
      eps_out: s.structure.epsOut,
      ...shapeArgs(s.structure)
    }, {
      plane_waves: (2 * M2 + 1) ** 2,
      ...shapeNote(s.structure, true, M2) ? { accuracy_note: shapeNote(s.structure, true, M2) } : {},
      note: zone ? "Gaps are read on the standard path; those under 3 % were then searched over the whole zone, and the ones that close there are left out." : `Gaps are read on the standard path only (the search over the whole zone runs up to plane_wave_order ${ZONE_M.gapMap}): narrow gaps, under about 1 %, may not be real.`,
      columns: columns.map((c2) => ({ [param]: round(c2.value, 6), TM: c2.TM.map(g), TE: c2.TE.map(g), complete: c2.complete.map(g) }))
    }, [], s);
  })
};
function gapMapState(args2) {
  const param = choice(args2, "parameter", ["radius_over_a", "eps_in"], "radius_over_a");
  const structure = structureOf(args2, { skip: param === "radius_over_a" ? "radius" : "epsIn", shapes: true });
  const range = param === "radius_over_a" ? { min: 0, exclusiveMin: true, max: 0.5 } : { min: 1, max: 30 };
  const from = num(args2, "from", range);
  const to = num(args2, "to", range);
  if (!(to > from)) throw new InputError("to must be greater than from.");
  const touch = touchingRadius(structure);
  if (param === "radius_over_a" && to > touch + 1e-12) throw new InputError(`the rods or holes overlap above radius_over_a = ${round(Math.floor(touch * 1e5) / 1e5, 5)}; to must not be greater.`);
  return {
    param,
    // a swept radius leaves the crystal's own at a stand-in, which must fit too: the permalink opens with it
    state: stateFrom({ view: "gapmap", structure: { ...structure, radius: Math.min(structure.radius, touch) }, gapmap: { param: param === "radius_over_a" ? "radius" : "epsIn", from, to, count: 32, M: defaultOrder("gapMap", structure) } })
  };
}
var designTool = {
  name: "design_crystal",
  title: "Crystal for a wavelength",
  description: "The 2D photonic crystal with the widest band gap at a wavelength, from two materials: a search over the size of rods and holes: round ones in the hexagonal and square lattices, square ones in the square lattice, and a honeycomb of round ones. The best of each is solved again and checked over the whole zone. Returns, widest first, the lattice constant and radius in metres, the wavelengths blocked, the range of radii for which the wavelength stays blocked, and the smallest feature. The crystal is infinitely tall: for a thin sheet the numbers are a starting point. A call takes 10 to 40 s.",
  inputSchema: {
    type: "object",
    properties: {
      wavelength_m: { type: "number", minimum: 1e-7, maximum: 2e-5, description: "Vacuum wavelength to block, in metres (1.55e-6 for 1550 nm)." },
      eps_material: { type: "number", minimum: 1, maximum: 30, description: "Relative permittivity of the solid at that wavelength (silicon at 1550 nm: 12.1)." },
      eps_background: { type: "number", minimum: 1, maximum: 30, default: 1, description: "Relative permittivity of what surrounds the rods or fills the holes." },
      polarisation: { type: "string", enum: ["TE", "TM", "both"], default: "TE", description: "TE: H along the holes; TM: E along the rods; both: a complete gap." },
      min_feature_m: { type: "number", minimum: 0, maximum: 2e-6, default: 0, description: "Smallest rod, hole or wall that can be made, in metres; 0 for no limit." }
    },
    required: ["wavelength_m", "eps_material"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return designStateOf(args2);
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const state = designStateOf(args2);
    const d = state.design;
    const r = solveDesign(state, designScan(state));
    const m = (nm) => sig(nm * 1e-9, 5);
    const crystals = r.families.flatMap(({ candidate: c2 }) => c2 ? [{
      lattice: c2.lattice,
      kind: c2.kind,
      lattice_constant_m: m(c2.latticeConstantNm),
      radius_m: m(c2.radiusNm),
      radius_over_a: c2.structure.radius,
      eps_in: c2.structure.epsIn,
      eps_out: c2.structure.epsOut,
      ...shapeArgs(c2.structure),
      gap_bands: c2.bands,
      gap_bottom_a_over_lambda: round(c2.bottom, 5),
      gap_top_a_over_lambda: round(c2.top, 5),
      gap_midgap_percent: round(100 * c2.gapMidgap, 2),
      blocked_from_m: m(c2.fromNm),
      blocked_to_m: m(c2.toNm),
      radius_from_m: m(c2.radiusFromNm),
      radius_to_m: m(c2.radiusToNm),
      smallest_feature_m: m(c2.featureNm)
    }] : []);
    const largest = Math.max(0, ...r.families.map((f) => f.largestFeatureNm ?? 0));
    const why = whyNone(r.families, d.minNm);
    return envelope("design_crystal", {
      wavelength_m: num(args2, "wavelength_m"),
      eps_material: d.epsHigh,
      eps_background: d.epsLow,
      polarisation: d.pol,
      min_feature_m: num(args2, "min_feature_m", { default: 0 })
    }, {
      crystals,
      note: crystals.length ? "The permittivities are taken as constant over the blocked range. Gaps under 1 % are left out. The bands tool shows a crystal's whole diagram: give it in_each_cell where a crystal here has it. The radius of a square rod or hole is half its side." : why === "features" ? `Every crystal with such a gap has features under min_feature_m; the coarsest has ${m(largest)} m.` : why === "lost" ? "No crystal with features of min_feature_m or more keeps such a gap wider than 1 % once it is solved accurately. Allow smaller features." : "No size gives such a gap wider than 1 %: the two materials are too alike for it."
    }, r.trust, state);
  })
};
function designStateOf(args2) {
  const nm = (x) => Number((x * 1e9).toPrecision(10));
  return stateFrom({
    view: "design",
    design: {
      lambdaNm: nm(num(args2, "wavelength_m", { min: 1e-7, max: 2e-5 })),
      epsHigh: num(args2, "eps_material", { min: 1, max: 30 }),
      epsLow: num(args2, "eps_background", { min: 1, max: 30, default: 1 }),
      pol: choice(args2, "polarisation", ["TE", "TM", "both"], "TE"),
      minNm: nm(num(args2, "min_feature_m", { min: 0, max: 2e-6, default: 0 }))
    }
  });
}
var SHEET_STATE_M = 5;
var AROUND_PROPS = {
  cladding_eps: { type: "number", minimum: LIMITS.cladding[0], maximum: LIMITS.cladding[1], default: 1, description: "Relative permittivity of the material above and below the sheet, the same on both sides and without holes: 1 for air, about 2.1 for glass. Holes keep eps_in; give it the same value if the material fills them." },
  below_eps: { type: "number", minimum: LIMITS.below[0], maximum: LIMITS.below[1], default: 1, description: "Relative permittivity of the material under a sheet with air above it, without holes unless etch_over_a is given: about 2.1 for a sheet that lies on glass. Not together with cladding_eps." },
  etch_over_a: { type: "number", minimum: LIMITS.etch[0], maximum: LIMITS.etch[1], default: 0, description: "How far the holes go on into the material below the sheet, in units of the lattice constant, as when it is etched too; it is whole below that. Under rods, how deep it is cut away between them. Only with below_eps." }
};
function aroundOf2(args2, { epsIn, epsOut }) {
  const cladding = optNum(args2, "cladding_eps", { min: LIMITS.cladding[0], max: LIMITS.cladding[1] }) ?? 1;
  const below = optNum(args2, "below_eps", { min: LIMITS.below[0], max: LIMITS.below[1] }) ?? 1;
  const etch = optNum(args2, "etch_over_a", { min: LIMITS.etch[0], max: LIMITS.etch[1] }) ?? 0;
  if (etch > 0 && !(below > 1)) throw new InputError("etch_over_a needs below_eps: it is how far the holes go on into the material below the sheet.");
  if (cladding > 1 && below > 1) throw new InputError("Give cladding_eps (the same material above and below) or below_eps (air above), not both.");
  if (!(Math.max(epsIn, epsOut) > Math.max(cladding, below))) throw new InputError(`${cladding > below ? "cladding_eps" : "below_eps"} must be less than the larger of eps_in and eps_out (${Math.max(epsIn, epsOut)}): otherwise the sheet guides no light.`);
  return cladding > 1 ? { cladding } : below > 1 ? { below, ...etch > 0 ? { etch } : {} } : {};
}
var aroundNamed = (s) => ({
  ...s.cladding === void 0 ? {} : { cladding_eps: s.cladding },
  ...s.below === void 0 ? {} : { below_eps: s.below },
  ...s.etch === void 0 ? {} : { etch_over_a: s.etch }
});
var sheetTool = {
  name: "sheet_bands",
  title: "Guided modes of a photonic-crystal sheet",
  description: "The modes a photonic crystal of finite thickness guides: a sheet with holes, or rods of finite height, in air on both sides (a photonic-crystal slab or membrane), in one other material on both sides, such as glass (cladding_eps), or on one material with air above, as on most chips (below_eps), into which the holes can go on (etch_over_a). Even modes are TE-like (use them for holes), odd modes TM-like (rods). Returns the gaps between guided modes over the path \u0393\u2013X\u2013M\u2013\u0393 or \u0393\u2013M\u2013K\u2013\u0393, the modes below the light line at the corners of the zone and, for a wavelength, the lattice constant and thickness in metres that put the widest gap there. Frequencies are within 2 % of a full 3D calculation up to a relative permittivity of about 13, and up to 3.5 % too high at the largest, 30. With below_eps no mode is purely even or odd: even then means mostly TE-like and odd mostly TM-like, light can turn from one into the other at a flaw or an edge, and gaps.common, free of both, is the gap that holds. The bands tool treats the same crystal as infinitely tall, whose gap lies about 20 % lower.",
  inputSchema: {
    type: "object",
    properties: {
      ...STRUCTURE_PROPS,
      thickness_over_a: { type: "number", minimum: 0.1, maximum: 3, description: "Thickness of the sheet, or height of the rods, in units of the lattice constant (a typical membrane: 0.6)." },
      ...AROUND_PROPS,
      modes: { type: "string", enum: ["even", "odd", "both"], default: "both", description: "even: TE-like; odd: TM-like." },
      wavelength_m: { type: "number", minimum: 1e-7, maximum: 2e-5, description: "Optional vacuum wavelength in metres: also return the size that centres the widest gap on it." }
    },
    required: ["radius_over_a", "eps_in", "eps_out", "thickness_over_a"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return sheetStateOf(args2);
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const state = sheetStateOf(args2);
    const lambda = optNum(args2, "wavelength_m", { min: 1e-7, max: 2e-5 });
    const r = solveSheet(state);
    const { thickness } = r.request;
    const parities = ["even", "odd"].filter((p) => r[p]);
    const size2 = (g) => {
      const a = 0.5 * (g.bottom + g.top) * lambda;
      return { lattice_constant_m: sig(a, 4), thickness_m: sig(a * thickness, 4), radius_m: sig(a * state.structure.radius, 4), blocked_from_m: sig(a / g.top, 4), blocked_to_m: sig(a / g.bottom, 4) };
    };
    const listed = (gaps2) => gaps2.map((g) => ({
      between_bands: g.betweenBands,
      bottom_a_over_lambda: round(g.bottom, 4),
      top_a_over_lambda: round(g.top, 4),
      gap_midgap_percent: round(100 * g.gapMidgap, 1),
      upper_edge_at: g.topAt
    }));
    const gaps = { ...Object.fromEntries(parities.map((p) => [p, listed(r[p].gaps)])), ...r.common ? { common: listed(r.common) } : {} };
    const widest = parities.flatMap((p) => r[p].gaps.map((g) => ({ p, g }))).sort((x, y) => y.g.gapMidgap - x.g.gapMidgap)[0];
    return envelope("sheet_bands", { structure: state.structure, thickness_over_a: thickness, ...aroundNamed(r.request), modes: choice(args2, "modes", ["even", "odd", "both"], "both"), wavelength_m: lambda, plane_wave_order: r.request.M }, {
      gaps,
      corners: r.path.ticks.slice(1, 3).map((t) => ({ point: t.label, light_line_a_over_lambda: round(r.light[t.index], 4), ...Object.fromEntries(parities.map((p) => [`${p}_a_over_lambda`, r[p].modes[t.index].map((f) => round(f, 4))])) })),
      ...lambda && widest ? { size: { modes: widest.p, ...size2(widest.g) } } : {},
      note: (widest ? "" : "No gap wider than 1 % between guided modes. ") + "A gap holds for light guided by the sheet; light above the light line can leave it at any frequency." + (r.common ? " The sheet lies on a material with air above, so its modes are TE-like (even) or TM-like (odd) only for the most part; gaps.common holds for both kinds together." : "")
    }, r.trust, state);
  })
};
function sheetStateOf(args2) {
  const structure = structureOf(args2);
  const around2 = aroundOf2(args2, structure);
  const modes = choice(args2, "modes", ["even", "odd", "both"], "both");
  return stateFrom({
    view: "bands",
    structure,
    polarisation: modes === "both" ? "both" : modes === "even" ? "TE" : "TM",
    M: SHEET_STATE_M,
    sheet: { thickness: num(args2, "thickness_over_a", { min: 0.1, max: 3 }), ...around2 }
  });
}
var SHEET_ORDERS = { 3: 5, 4: 7, 5: 10 };
var LEAKY_SPREAD = 4;
var sheetResonancesTool = {
  name: "sheet_resonances",
  title: "Light leaking out of a photonic-crystal sheet",
  description: "The modes a photonic-crystal sheet in air holds only for a while, above the light line, where sheet_bands stops: their frequency, quality factor Q and line width, and the transmission and reflection of the sheet, in which each of them is a sharp line. For light at an angle (angle_rad, 0 is straight down) or with a fixed wavevector along the sheet (wavevector_2pi_over_a), leaning towards one symmetry direction, over a range of frequencies. held: true marks modes that do not leak at all by symmetry (bound states in the continuum). For grating couplers, guided-mode resonance filters, photonic-crystal lasers and mirrors. Read q_settled: Q converges far more slowly than frequency, and a high Q in a crystal of large holes or high permittivity can be an order of magnitude only.",
  inputSchema: {
    type: "object",
    properties: {
      ...STRUCTURE_PROPS,
      thickness_over_a: { type: "number", minimum: 0.1, maximum: 3, description: "Thickness of the sheet, or height of the rods, in units of the lattice constant (a typical membrane: 0.6)." },
      direction: { type: "string", enum: ["X", "M", "K"], description: "Where the light leans, from \u0393: X or M (square), M or K (hex). Default X (square), M (hex). Without meaning straight down." },
      polarisation: { type: "string", enum: ["s", "p"], default: "s", description: "s: E across the plane in which the light leans; p: E in it." },
      angle_rad: { type: "number", minimum: 0, maximum: 85 * Math.PI / 180, default: 0, description: "Angle of the light in air from the normal. Not together with wavevector_2pi_over_a." },
      wavevector_2pi_over_a: { type: "number", minimum: 0, maximum: LIMITS.leakyK[1], description: "Wavevector along the sheet, instead of an angle: a point of the band diagram. Modes above the light line have a/\u03BB larger than this number." },
      omega_min_a_over_lambda: { type: "number", minimum: LIMITS.leakyOmega[0], maximum: LIMITS.leakyOmega[1], default: 0.2 },
      omega_max_a_over_lambda: { type: "number", minimum: LIMITS.leakyOmega[0], maximum: LIMITS.leakyOmega[1], default: 0.6 },
      plane_wave_order: { type: "integer", minimum: 3, maximum: 5, default: 3, description: "M: (2M+1)\xB2 plane waves. Each result is also compared with more plane waves where time allows." },
      wavelength_m: { type: "number", minimum: 1e-7, maximum: 2e-5, description: "Optional vacuum wavelength in metres: also return, for each mode, the lattice constant and thickness that put it there and its line width in metres." }
    },
    required: ["radius_over_a", "eps_in", "eps_out", "thickness_over_a"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return sheetResonancesStateOf(args2);
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const state = sheetResonancesStateOf(args2);
    const lambda = optNum(args2, "wavelength_m", { min: 1e-7, max: 2e-5 });
    const spec = leakySpec(state);
    const M2 = num(args2, "plane_wave_order", { min: 3, max: 5, integer: true, default: 3 });
    if (spec.k !== void 0 && spec.k >= spec.to) {
      throw new InputError(`omega_max_a_over_lambda must be greater than wavevector_2pi_over_a (${spec.k}): below that frequency the sheet holds its light, and sheet_bands gives its modes.`);
    }
    const seconds = LEAKY_SPREAD * leakySeconds(state, spec, M2);
    refuseLong(seconds, "Ask for a narrower range of frequencies, a thinner sheet or a lower plane_wave_order.", permalink(state));
    const r = solveLeaky(state, { points: 200 });
    const check = seconds + LEAKY_SPREAD * leakySeconds(state, spec, leakyCheckOrder(state, M2)) < LIMITS2.workSeconds ? checkLeaky(state, r) : null;
    const { thickness } = r.request;
    const { frequencies, T, R, other } = r.spectrum;
    return envelope("sheet_resonances", {
      structure: state.structure,
      thickness_over_a: thickness,
      direction: spec.along,
      polarisation: spec.pol,
      ...spec.k === void 0 ? { angle_rad: spec.angleDeg * Math.PI / 180 } : { wavevector_2pi_over_a: spec.k },
      omega_min_a_over_lambda: spec.from,
      omega_max_a_over_lambda: spec.to,
      wavelength_m: lambda,
      plane_wave_order: M2
    }, {
      modes: r.modes.map((m, i) => {
        const change = check?.modes[i];
        const held2 = !Number.isFinite(m.Q);
        const a = lambda ? m.frequency * lambda : 0;
        return {
          a_over_lambda: round(m.frequency, 6),
          held: held2,
          q: held2 ? null : sig(m.Q, 4),
          line_width_a_over_lambda: held2 ? 0 : sig(m.frequency / m.Q, 3),
          symmetry: m.parity,
          ...check ? {
            q_settled: !change ? "not found again" : Math.abs(change.Q) < Q_SETTLED ? "yes" : Math.abs(change.Q) < Q_ROUGH ? "roughly" : "no: order of magnitude only",
            change_with_more_waves: change ? { frequency_percent: sig(100 * change.frequency, 2), q_percent: sig(100 * change.Q, 2) } : null
          } : {},
          ...lambda ? { size: { lattice_constant_m: sig(a, 4), thickness_m: sig(a * thickness, 4), radius_m: sig(a * state.structure.radius, 4), line_width_m: held2 ? 0 : sig(lambda / m.Q, 3) } } : {}
        };
      }),
      modes_counted: { standing_waves: r.counted, followed: r.found, leaking_at_once: r.broad },
      spectrum: { a_over_lambda: frequencies.map((f) => sig(f, 9)), transmission: T.map(roundT), reflection: R.map(roundT), ...other.some((x) => x > 1e-9) ? { other_directions: other.map(roundT) } : {} },
      ...r.above > spec.from ? { above_the_light_line_from_a_over_lambda: round(r.above, 6) } : {},
      note: `${r.modes.length ? "" : "No mode with Q over 10 in this range. "}even and odd are the symmetry of E about the middle of the sheet. The sheet has air on both sides and absorbs nothing, so Q counts only the light that leaves through its faces.${check ? "" : " There was no time to compare with more plane waves: ask for a narrower range to learn how settled each Q is."}`
    }, check ? r.trust.map((t) => t.id === check.row.id ? check.row : t) : r.trust, state);
  })
};
function sheetResonancesStateOf(args2) {
  const structure = structureOf(args2);
  const directions2 = LEAKY_DIRECTIONS[structure.lattice];
  const along = choice(args2, "direction", ["X", "M", "K"], directions2[0]);
  if (!directions2.includes(along)) throw new InputError(`direction must be ${directions2.join(" or ")} for lattice "${structure.lattice}".`);
  const angle = optNum(args2, "angle_rad", { min: 0, max: 85 * Math.PI / 180 });
  const k = optNum(args2, "wavevector_2pi_over_a", { min: LIMITS.leakyK[0], max: LIMITS.leakyK[1] });
  if (angle !== null && k !== null) throw new InputError("give angle_rad or wavevector_2pi_over_a, not both.");
  const [min, max] = LIMITS.leakyOmega;
  const from = num(args2, "omega_min_a_over_lambda", { min, max, default: 0.2 });
  const to = num(args2, "omega_max_a_over_lambda", { min, max, default: 0.6 });
  if (!(to - from >= 0.01)) throw new InputError("omega_max_a_over_lambda must be at least 0.01 above omega_min_a_over_lambda.");
  const order = num(args2, "plane_wave_order", { min: 3, max: 5, integer: true, default: 3 });
  return stateFrom({
    view: "bands",
    structure,
    polarisation: "both",
    M: SHEET_ORDERS[order],
    sheet: {
      thickness: num(args2, "thickness_over_a", { min: 0.1, max: 3 }),
      leaky: { along, pol: choice(args2, "polarisation", ["s", "p"], "s"), angleDeg: (angle ?? 0) * 180 / Math.PI, ...k === null ? {} : { k }, from, to }
    }
  });
}
var shiftProp = (row) => ({ type: "number", minimum: LIMITS.guideShift[0], maximum: LIMITS.guideShift[1], default: 0, description: `TE only, with defect_radius_over_a 0: how far the ${row} row of holes on either side has moved towards the line, in units of a; negative is away from it.` });
var SHIFT_PROPS = { first_row_shift_over_a: shiftProp("first"), second_row_shift_over_a: shiftProp("second") };
var CAVITY_LISTS = {
  moved_out_over_a: { limits: LIMITS.cavityMove, what: "How far the nearest, second and third holes beside the cavity have moved outwards, in units of a (negative: inwards)" },
  radii_over_a: { limits: LIMITS.cavityRadius, what: "The radii of the nearest, second and third holes beside the cavity (those not given keep radius_over_a)" }
};
var CAVITY_PROPS = {
  holes_left_out: { type: "integer", enum: [1, 3], default: 1, description: "Cavity in TE only: one hole (H1), or three in a row (L3)." },
  ...Object.fromEntries(Object.entries(CAVITY_LISTS).map(([key, { limits: limits2, what }]) => [key, { type: "array", items: { type: "number", minimum: limits2[0], maximum: limits2[1] }, maxItems: 3, description: `Cavity in TE only. ${what}: along the six directions of the lattice for one hole left out, at the two ends of the row for three.` }]))
};
var defectTool = {
  name: "defect_modes",
  title: "Cavity and waveguide modes (TM and TE)",
  description: "The light trapped by one changed rod (a cavity) or guided by one changed row of rods (a waveguide) in a 2D photonic crystal, TM (E along the rods), inside the crystal's widest TM gap. defect_radius_over_a 0 removes the rod or the row. A cavity returns each mode's frequency a/\u03BB, degeneracy, angular order (0 monopole, 1 dipole, 2 quadrupole), mode area and the energy within one a; a waveguide returns \u03C9(k) along the row, the curve (branch) each frequency belongs to, and the group index in the middle of the gap. The crystal is periodic in 2D: no out-of-plane loss, so no Q. With polarisation TE (H along the holes: holes in a dense material) a cavity is one in a sheet of thickness_over_a, hexagonal lattice only, in air, in one other material (cladding_eps) or on glass with air above (below_eps, etch_over_a), with holes_left_out 1 (H1) or 3 in a row (L3), solved in three dimensions: each mode's frequency, its quality factor Q for the light that leaks out of the sheet (with glass also how the loss is shared between below, above and within the sheet), and its mode volume. moved_out_over_a and radii_over_a move and resize the holes beside it, which is how a high Q is made: a published L3 in GaAs is radius_over_a 0.304, eps_out 12.6, thickness_over_a 0.696, holes_left_out 3, moved_out_over_a [0.183]. A waveguide in TE is solved with its group velocity at every k, the range it guides and where it is slow; with thickness_over_a it is a sheet of that thickness, solved in three dimensions, in air, in one other material (cladding_eps) or on glass with air above (below_eps, etch_over_a), and only light below the light line of the material around it, which stays in the sheet, is returned: W1 is radius_over_a 0.3, defect_radius_over_a 0, eps_out 12.1, thickness_over_a 0.55. width moves the two halves of the crystal together or apart: W0.7 is width 0.7. first_row_shift_over_a and second_row_shift_over_a move the rows beside the line, which shapes slow light: -0.117 and 0.039 with radius_over_a 0.27, thickness_over_a 0.537 and cells 9 is a published design with a group index near 38 (with fewer cells the group index is off). On glass the light line lies lower and light is only mostly TE-like or TM-like: each curve says which, and a row that guides TE-like light in air may hold hardly any there.",
  inputSchema: {
    type: "object",
    properties: {
      ...STRUCTURE_PROPS,
      defect: { type: "string", enum: ["cavity", "waveguide"], default: "cavity" },
      defect_radius_over_a: { type: "number", minimum: 0, maximum: 0.5, default: 0, description: "Radius of the changed rod or row; 0 removes it." },
      polarisation: { type: "string", enum: ["TM", "TE"], default: "TM", description: "E along the rods (TM) or H along the holes (TE)." },
      thickness_over_a: { type: "number", minimum: LIMITS.edgeSheet[0], maximum: LIMITS.edgeSheet[1], description: "TE only: thickness of the sheet, in air unless cladding_eps or below_eps is given. A cavity in TE needs it; leave it out for a waveguide in endless holes (2D)." },
      ...AROUND_PROPS,
      width: { type: "number", minimum: LIMITS.guideWidth[0], maximum: LIMITS.guideWidth[1], default: 1, description: "TE only, with defect_radius_over_a 0: the distance between the two rows beside the line, as a share of the crystal's own. 0.7 is the guide called W0.7." },
      ...SHIFT_PROPS,
      ...CAVITY_PROPS,
      cells: { type: "integer", enum: [5, 7, 9, 11], default: 7, description: "Cells between the periodic copies of the defect; a waveguide takes at most 7 (TE: 9; with below_eps 5, which is then the default). A call may use 55 s: a cavity takes 2 to 15 s, a waveguide 10 to 35 s (longest in large holes), a TE waveguide 4 to 30 s (longest in a sheet with 9; 10 to 40 s with below_eps), a TE cavity 10 to 40 s and at most 9, with below_eps 7, and more on a busy server." }
    },
    required: ["radius_over_a", "eps_in", "eps_out"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return defectState(args2);
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const state = defectState(args2);
    const d = state.defect;
    if (isTeGuide(d)) return teGuide(state);
    if (isTeCavity(d)) return teCavity(state);
    if (d.type === "guide" && d.size > LIMITS2.waveguideCells) {
      throw new Refusal(`a waveguide with ${d.size} cells between its copies; defect_modes takes at most ${LIMITS2.waveguideCells} for a waveguide.`, permalink(state));
    }
    const r = solveDefect(state);
    return envelope("defect_modes", {
      lattice: state.structure.lattice,
      radius_over_a: state.structure.radius,
      eps_in: state.structure.epsIn,
      eps_out: state.structure.epsOut,
      defect: d.type === "guide" ? "waveguide" : "cavity",
      defect_radius_over_a: d.radius,
      cells: d.size
    }, {
      gap: r.gap ? { bands: r.gap.betweenBands, bottom_a_over_lambda: round(r.gap.bottom, 5), top_a_over_lambda: round(r.gap.top, 5) } : null,
      ...d.type === "cavity" ? {
        modes: r.cavity.map((m) => ({
          omega_a_over_lambda: round(m.omega, 5),
          degeneracy: m.degeneracy,
          angular_order: m.order,
          energy_within_one_a: round(m.localisation, 3),
          mode_area_a2: round(m.modeArea, 3)
        }))
      } : {
        guided: r.guide.map((g) => ({ k_2pi_over_a: round(g.k, 3), omega_a_over_lambda: g.omega.map((w) => round(w, 5)), branch: g.branch, ...g.opposite.includes(null) ? { from_one_solve: g.opposite.map((w) => w === null) } : {} })),
        mid_gap: r.guideField ? { k_2pi_over_a: round(r.guideField.k, 3), omega_a_over_lambda: round(r.guideField.omega, 5), group_index: r.guideField.groupIndex === null ? null : round(r.guideField.groupIndex, 2) } : null
      },
      note: !r.gap ? "This crystal has no TM gap, so nothing is trapped or guided." : d.radius === state.structure.radius ? "The defect has the crystal's own radius: nothing is changed." : "Frequencies are for the infinite 2D crystal: the coupling between periodic copies is averaged out by two solves (from_one_solve marks a waveguide's points by the crystal's bands where only one of them finds the mode)."
    }, r.trust, state);
  })
};
function defectState(args2) {
  const structure = structureOf(args2);
  const known = Object.keys(defectTool.inputSchema.properties);
  const extra = Object.keys(args2).filter((k) => !known.includes(k) && args2[k] !== void 0 && args2[k] !== null);
  if (extra.length) throw new InputError(`defect_modes takes no ${extra.join(", ")}; it takes ${known.join(", ")}.`);
  const onGlass = typeof args2.below_eps === "number" && args2.below_eps > 1;
  const size2 = num(args2, "cells", { min: 5, max: 11, integer: true, default: onGlass ? LIMITS2.waveguideCellsGlass : 7 });
  if (size2 % 2 === 0) throw new InputError("cells must be 5, 7, 9 or 11.");
  const type = choice(args2, "defect", ["cavity", "waveguide"], "cavity") === "waveguide" ? "guide" : "cavity";
  const pol = choice(args2, "polarisation", ["TM", "TE"], "TM");
  const given = args2.thickness_over_a !== void 0 && args2.thickness_over_a !== null;
  if (given && pol !== "TE") throw new InputError("thickness_over_a is for a waveguide or a cavity in TE; leave it out in TM.");
  if (pol === "TE" && type === "cavity") return teCavityState(args2, structure);
  for (const key of Object.keys(CAVITY_PROPS)) if (args2[key] !== void 0 && args2[key] !== null) throw new InputError(`${key} is for a cavity in TE; leave it out otherwise.`);
  const width2 = num(args2, "width", { min: LIMITS.guideWidth[0], max: LIMITS.guideWidth[1], default: 1 });
  if (width2 !== 1) {
    if (pol !== "TE") throw new InputError("width is for a waveguide in TE; leave it out in TM.");
    if (num(args2, "defect_radius_over_a", { min: 0, max: 0.5, default: 0 }) > 0) throw new InputError("width needs the row left out: defect_radius_over_a 0.");
    const least = leastGuideWidth(structure);
    if (width2 < least) throw new InputError(`width must be at least ${least} for this radius_over_a, or the holes beside the line meet.`);
  }
  const [shift1, shift2] = Object.keys(SHIFT_PROPS).map((key) => {
    const shift = num(args2, key, { min: LIMITS.guideShift[0], max: LIMITS.guideShift[1], default: 0 });
    if (shift && pol !== "TE") throw new InputError(`${key} is for a waveguide in TE; leave it out in TM.`);
    if (shift && num(args2, "defect_radius_over_a", { min: 0, max: 0.5, default: 0 }) > 0) throw new InputError(`${key} needs the row left out: defect_radius_over_a 0.`);
    return shift;
  });
  if (!given) {
    for (const key of Object.keys(AROUND_PROPS)) if (args2[key] !== void 0 && args2[key] !== null) throw new InputError(`${key} is for a waveguide in a sheet: give thickness_over_a with it.`);
  }
  const around2 = given ? aroundOf2(args2, structure) : {};
  const te = pol === "TE" ? { pol, ...width2 === 1 ? {} : { width: width2 }, ...shift1 ? { shift1 } : {}, ...shift2 ? { shift2 } : {}, ...given ? { thickness: num(args2, "thickness_over_a", { min: LIMITS.edgeSheet[0], max: LIMITS.edgeSheet[1] }), ...around2 } : {} } : {};
  const defect = { type, radius: num(args2, "defect_radius_over_a", { min: 0, max: 0.5, default: 0 }), size: size2, ...te };
  const problem = shift1 || shift2 ? guideProblem(structure, defect) : null;
  if (problem) throw new InputError(problem);
  return stateFrom({ view: "defect", structure, defect });
}
var GUIDE_ONLY = ["width", ...Object.keys(SHIFT_PROPS)];
function teCavityState(args2, structure) {
  for (const key of GUIDE_ONLY) if (args2[key] !== void 0 && args2[key] !== null) throw new InputError(`${key} is for a waveguide in TE, not for a cavity.`);
  if (num(args2, "defect_radius_over_a", { min: 0, max: 0.5, default: 0 }) > 0) throw new InputError("a cavity in TE has its holes left out: defect_radius_over_a 0. radii_over_a changes the holes beside it.");
  if (args2.thickness_over_a === void 0 || args2.thickness_over_a === null) throw new InputError("without a thickness, polarisation TE takes defect waveguide; for a cavity in a sheet give thickness_over_a.");
  const missing = num(args2, "holes_left_out", { min: 1, max: 3, integer: true, default: 1 });
  if (missing !== 1 && missing !== 3) throw new InputError("holes_left_out must be 1 or 3.");
  const size2 = num(args2, "cells", { min: 7, max: 11, integer: true, default: 7 });
  if (size2 % 2 === 0) throw new InputError("cells must be 7 or 9 for a cavity in TE.");
  const [moves, radii] = Object.keys(CAVITY_LISTS).map((key) => {
    const [given, [min, max]] = [args2[key] ?? [], CAVITY_LISTS[key].limits];
    if (!Array.isArray(given) || given.length > 3 || given.some((v) => typeof v !== "number" || !(v >= min && v <= max))) throw new InputError(`${key} must be a list of at most three numbers from ${min} to ${max}.`);
    return given;
  });
  const defect = { type: "cavity", radius: 0, size: size2, pol: "TE", thickness: num(args2, "thickness_over_a", { min: LIMITS.edgeSheet[0], max: LIMITS.edgeSheet[1] }), missing, ...moves.length ? { moves } : {}, ...radii.length ? { radii } : {}, ...aroundOf2(args2, structure) };
  const problem = cavityProblem(structure, defect);
  if (problem) throw new InputError(`${problem}.`);
  return stateFrom({ view: "defect", structure, defect });
}
var besideNamed = ({ missing, moves, radii }) => ({ holes_left_out: missing, ...moves ? { moved_out_over_a: moves } : {}, ...radii ? { radii_over_a: radii } : {} });
var lossShares = ({ down, up, sideways }) => {
  const part = (v) => round(v / (down + up + sideways), 3);
  return { down_into_the_glass: part(down), up_into_the_air: part(up), within_the_sheet: part(sideways) };
};
function teCavity(state) {
  const d = state.defect;
  const most = d.below === void 0 ? LIMITS2.cavityCellsTE : LIMITS2.cavityCellsGlass;
  if (d.size > most) throw new Refusal(`a cavity in TE${d.below === void 0 ? "" : " on glass"} with ${d.size} cells between its copies; defect_modes takes at most ${most}.`, permalink(state));
  const r = solveTeCavity(state);
  const Q = (q2) => Number(q2.toPrecision(3));
  return envelope("defect_modes", {
    lattice: state.structure.lattice,
    radius_over_a: state.structure.radius,
    eps_in: state.structure.epsIn,
    eps_out: state.structure.epsOut,
    defect: "cavity",
    polarisation: "TE",
    thickness_over_a: d.thickness,
    ...aroundNamed(d),
    ...besideNamed(d),
    cells: d.size
  }, {
    gap: r.gap ? { bottom_a_over_lambda: round(r.gap.bottom, 5), top_a_over_lambda: round(r.gap.top, 5) } : null,
    modes: r.modes.map((m) => ({
      omega_a_over_lambda: round(m.omega, 5),
      quality_factor: Q(m.Q),
      quality_factor_copies_in_phase_and_opposite: m.qs.map(Q),
      mode_volume_cubic_wavelengths_in_the_sheet: round(m.volume, 3),
      degeneracy: m.degeneracy,
      energy_within_1_5_a_of_a_left_out_hole: round(m.near, 3),
      ...m.losses ? { share_of_the_loss: lossShares(m.losses) } : {}
    })),
    note: [
      !r.gap ? `This crystal has no TE gap below the light line of ${guideIndex(d) > 1 ? "the glass" : "air"}, so nothing is trapped.` : r.modes.length === 0 ? "No light is held at the cavity." : "Q counts the light that leaves a perfect sheet upwards and downwards, in a crystal without an end; a made cavity loses more. The cavity is repeated, so Q depends on the phase of the copies: the closer the two values, the better the mean stands for one cavity, and more cells bring them together.",
      r.modes.some((m) => m.losses) ? "Within the sheet is light that turns into TM-like light, for which the crystal has no gap; how much is known to about a third." : "",
      r.unpaired > 0 ? `${r.unpaired} more levels in the gap change with the phase of the copies and are not given; more cells settle them.` : ""
    ].filter(Boolean).join(" ")
  }, r.trust, state);
}
var movedNamed = ({ width: width2, shift1, shift2 }) => ({ ...width2 === void 0 ? {} : { width: width2 }, ...shift1 === void 0 ? {} : { first_row_shift_over_a: shift1 }, ...shift2 === void 0 ? {} : { second_row_shift_over_a: shift2 } });
function teGuide(state) {
  const d = state.defect;
  const sheet = d.thickness !== void 0;
  const most = d.below === void 0 ? LIMITS2.waveguideCellsTE : LIMITS2.waveguideCellsGlass;
  if (d.size > most) throw new Refusal(`a waveguide with ${d.size} cells between its copies; defect_modes takes at most ${most} for a waveguide in TE${d.below === void 0 ? "" : " on a material (below_eps)"}.`, permalink(state));
  const r = solveTeGuide(state);
  const range = (v) => v && [round(v[0], 5), round(v[1], 5)];
  return envelope("defect_modes", {
    lattice: state.structure.lattice,
    radius_over_a: state.structure.radius,
    eps_in: state.structure.epsIn,
    eps_out: state.structure.epsOut,
    defect: "waveguide",
    defect_radius_over_a: d.radius,
    polarisation: "TE",
    ...sheet ? { thickness_over_a: d.thickness, ...aroundNamed(d) } : {},
    ...movedNamed(d),
    cells: d.size
  }, {
    units: "Frequencies are a/\u03BB, k is along the row in units of 2\u03C0/a, velocities are group velocities in units of c (negative: the frequency falls with k).",
    gap: r.gap ? { bands: [r.gap.below, r.gap.below + 1], bottom_a_over_lambda: round(r.gap.bottom, 5), top_a_over_lambda: round(r.gap.top, 5) } : null,
    curves: guideCurves(r.points, sheet, guideIndex(d)).map((c2) => ({
      about_the_row: c2.even ? "even" : "odd",
      ...d.below === void 0 ? {} : { mostly: c2.points.some(tmLike) ? "TM-like" : "TE-like" },
      [sheet ? "guided_below_the_light_line_a_over_lambda" : "covers_a_over_lambda"]: range([c2.from, c2.to]),
      group_index_above_20_a_over_lambda: range(slowRange(c2, 20)),
      k_2pi_over_a: c2.points.map((p) => round(p.k, 3)),
      omega_a_over_lambda: c2.points.map((p) => round(p.omega, 5)),
      group_velocity_over_c: c2.points.map((p) => round(p.velocity, 4))
    })),
    mode: r.field ? { about_the_row: r.field.even ? "even" : "odd", k_2pi_over_a: round(r.field.k, 3), omega_a_over_lambda: round(r.field.omega, 5), group_index: round(1 / Math.abs(r.field.velocity), 2), share_of_h_z_squared_within_one_a_of_the_row: round(r.field.near, 3) } : null,
    note: [guideNote(r), `Even and odd are the symmetry of H_z about the row; light from a plain strip of the material enters the even curves only.${sheet ? ` Light above the light line${guideIndex(d) === 1 ? "" : ", here a/\u03BB = k / \u221A\u03B5 of the material around or below the sheet,"} leaks out of the sheet and is not calculated.${d.below === void 0 ? "" : " The gap is that of the crystal's TE-like light below that line; a curve is guided where neither TE-like nor TM-like light spreads into the crystal."}` : " A 2D model: infinitely tall, no loss."}`].filter(Boolean).join(" ")
  }, r.trust, state);
}
var EDGE_M = 7;
var EDGE_SHAPES = ["six", "triangles"];
var edgeTool = {
  name: "edge_modes",
  title: "Light along the edge between two crystals (TM or TE)",
  description: `The light that runs along the straight join of two 2D crystals of six rods or holes per hexagonal cell: TM (E along the rods; Wu & Hu 2015), or TE (H along the holes) with in_each_cell triangles, the crystals made in silicon sheets (Parappurath et al. 2020). With thickness_over_a the TE crystals are a sheet of that thickness in air, solved in three dimensions. Both have the same rods; the circles on which their centres lie differ: circle_radius_over_a in crystal A, other_circle_radius_over_a in crystal B. With one below 1/3 and one above, the bands around the gap stand in opposite order and the edge carries light. Returns the gap both crystals share, the band order of each, \u03C9(k) of the edge's light with its group velocity for k from 0 to 0.5, and the mode farthest from the bands. Units: lengths in the lattice constant a, frequencies a/\u03BB, k along the edge in 2\u03C0/a, velocities in c. Limits: without thickness_over_a a 2D model, infinitely tall; no loss, though light in a sheet lies above the light line and in truth leaks out; not one-way light; light within 1 % of the local gap from the crystals' bands is left out; at most ${LIMITS2.edgeRows} rows of each crystal between two edges, ${LIMITS2.edgeRowsTE} in TE, and in a sheet ${LIMITS2.edgeRowsSheet} (${LIMITS2.edgeRowsSheetFewer} with plane_wave_order 6 or less). For a sheet give thickness_over_a and eps_out of the material; without a thickness eps_out has to be the square of the index of the light that the sheet guides, and the frequencies are then good to about 5 %. Convergence: at plane_wave_order 7 the strip's bands agree with MPB within 4e-4, in TE within 2e-3; the trust flags compare with another order and give the pull of the next edge. Takes 5 to 35 s of the 55 s a call may use; TE and sheets are the slower ones, so take 5 rows, and in a sheet plane_wave_order 6, if it runs out of time. The same engine code as the app's edge screen.`,
  inputSchema: {
    type: "object",
    properties: {
      in_each_cell: { type: "string", enum: EDGE_SHAPES, default: "six", description: "six: round rods or holes. triangles: equilateral ones, a corner of each towards the cell's centre; holes of this shape have the TE gap." },
      polarisation: { type: "string", enum: ["TM", "TE"], description: "TM: E along the rods. TE: H along them. Default TM, or TE with triangles. Six round rods or holes have next to no TE gap." },
      radius_over_a: { type: "number", exclusiveMinimum: 0, maximum: 0.29, description: "Radius of the rods (of a triangle: half its side) over the hexagonal lattice constant a, the same in both crystals. Neighbouring rods may not overlap in either: round ones at most 1/6 with circles of 1/3, triangles 0.288, less with others." },
      eps_in: STRUCTURE_PROPS.eps_in,
      eps_out: STRUCTURE_PROPS.eps_out,
      circle_radius_over_a: { type: "number", minimum: 0.2, maximum: 0.45, description: "Crystal A, below the edge: radius of the circle on which its six rods lie. At 1/3 the gap is closed." },
      other_circle_radius_over_a: { type: "number", minimum: 0.2, maximum: 0.45, description: "Crystal B, above the edge: the same." },
      thickness_over_a: { type: "number", minimum: LIMITS.edgeSheet[0], maximum: LIMITS.edgeSheet[1], description: "TE only: thickness of the sheet, in air, that both crystals are made in. Leave it out for endless holes (2D)." },
      rows: { type: "integer", enum: [5, 7, 9], description: "Rows of cells of each crystal between one edge and the next: 7 if left out, 5 in a sheet. More rows, less pull between them, more time." },
      plane_wave_order: { type: "integer", minimum: 2, maximum: EDGE_M, default: EDGE_M, description: "In a sheet 7 means 81 plane waves per cell and less means 49. Otherwise Plane-wave order M: as many plane waves per cell as (2M+1)\xB2. Fewer give frequencies that are too high: at 3 by about 0.3 %, at 2 by about 3 %." }
    },
    required: ["radius_over_a", "eps_in", "eps_out", "circle_radius_over_a", "other_circle_radius_over_a"],
    additionalProperties: false
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return edgeStateOf(args2);
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const state = edgeStateOf(args2);
    const e = state.edge;
    const te = e.pol === "TE";
    const sheet = e.thickness !== void 0;
    const most = sheet ? state.M < 7 ? LIMITS2.edgeRowsSheetFewer : LIMITS2.edgeRowsSheet : te ? LIMITS2.edgeRowsTE : LIMITS2.edgeRows;
    if (e.rows > most) throw new Refusal(`${e.rows} rows of each crystal; edge_modes takes at most ${most}${sheet ? ` in a sheet at plane_wave_order ${state.M}` : te ? " in TE" : ""}.`, permalink(state));
    const r = solveEdge(state);
    const { structure: s } = r.request;
    const f = r.field;
    const triangles = s.shape === "triangle";
    const checked = `where the strip's bands agree with MPB within ${te ? "2e-3 (SPEC \xA73.17)" : "4e-4 (SPEC \xA73.14)"}. See the trust flags edge-basis and edge-images for this case.`;
    return envelope("edge_modes", {
      ...triangles ? { in_each_cell: "triangles" } : {},
      ...te || triangles ? { polarisation: te ? "TE" : "TM" } : {},
      radius_over_a: s.radius,
      eps_in: s.epsIn,
      eps_out: s.epsOut,
      circle_radius_over_a: s.spread,
      other_circle_radius_over_a: e.spread,
      ...sheet ? { thickness_over_a: e.thickness } : {},
      rows: e.rows,
      plane_wave_order: sheet ? state.M : r.request.M
    }, {
      units: "Frequencies are a/\u03BB, k is along the edge in units of 2\u03C0/a, velocities are group velocities in units of c, lengths in units of a.",
      shared_gap: r.gap ? { bands: [r.gap.below, r.gap.below + 1], bottom_a_over_lambda: round(r.gap.bottom, 5), top_a_over_lambda: round(r.gap.top, 5) } : null,
      band_order: { crystal: r.order[0], other_crystal: r.order[1] },
      edge_light: r.points.map((p) => ({
        k_2pi_over_a: round(p.k, 3),
        crystal_bands_below_and_above_a_over_lambda: r.gap ? [round(p.bands[r.gap.below - 1][1], 5), round(p.bands[r.gap.below][0], 5)] : null,
        omega_a_over_lambda: p.omega.map((w) => round(w, 5)),
        group_velocity_over_c: p.velocity.map((v) => round(v, 4)),
        branch: p.branch,
        ...p.pull.includes(null) ? { from_one_solve: p.pull.map((v) => v === null) } : {}
      })),
      mode: f ? { k_2pi_over_a: round(f.k, 3), omega_a_over_lambda: round(f.omega, 5), group_velocity_over_c: round(f.velocity, 4), energy_within_one_a_of_the_edge: round(f.near, 3) } : null,
      note: [edgeNote(r), "The same light runs the other way at \u2212k with the same frequency and the opposite velocity. shared_gap holds for every k; light outside it but between the bands at its own k is listed too."].filter(Boolean).join(" "),
      limits: (sheet ? `Sheet ${e.thickness} a thick in air, straight walls, light even about its middle (TE-like). It lies above the light line and leaks out of the sheet: only its frequency and speed are given.` : `2D model: infinitely tall ${s.epsIn < s.epsOut ? "holes" : "rods"}, no loss, ${te ? "TE" : "TM"}.`) + " The sixfold symmetry is broken at the edge, so a small gap stays where the two curves meet and a corner or a fault can send light back. Modes within 1 % of the local gap from the crystals' bands are left out.",
      convergence: sheet ? "In a sheet plane_wave_order 7 means 81 plane waves per cell, 6 and less 49. The frequencies of single crystals are within 1 % of a solution that is exact in height, and those of the joined strip within 1.2 % of MPB where the sheet holds the light (SPEC \xA73.18). See the trust flags edge-basis and edge-images for this case." : r.request.M === EDGE_M ? `At plane_wave_order 7, ${checked}` : `plane_wave_order ${r.request.M} is below the checked 7, ${checked}`
    }, r.trust, state);
  })
};
function edgeStateOf(args2) {
  const known = Object.keys(edgeTool.inputSchema.properties);
  const extra = Object.keys(args2).filter((key) => !known.includes(key) && args2[key] !== void 0 && args2[key] !== null);
  if (extra.length) throw new InputError(`edge_modes takes no ${extra.join(", ")}; it takes ${known.join(", ")}. The lattice is hexagonal with six rods or holes per cell.`);
  const triangles = choice(args2, "in_each_cell", EDGE_SHAPES, "six") === "triangles";
  const pol = choice(args2, "polarisation", ["TM", "TE"], triangles ? "TE" : "TM");
  const circle = (key) => num(args2, key, { min: 0.2, max: 0.45 });
  const [spread, other] = [circle("circle_radius_over_a"), circle("other_circle_radius_over_a")];
  const structure = {
    lattice: "hex",
    ...triangles ? { shape: "triangle" } : {},
    arrangement: "six",
    spread,
    radius: num(args2, "radius_over_a", { min: 0, exclusiveMin: true, max: 0.5 }),
    epsIn: num(args2, "eps_in", { min: 1, max: 30 }),
    epsOut: num(args2, "eps_out", { min: 1, max: 30 })
  };
  for (const [key, R] of [["circle_radius_over_a", spread], ["other_circle_radius_over_a", other]]) {
    const touching2 = touchingRadius({ ...structure, spread: R });
    if (structure.radius > touching2 + 1e-12) throw new InputError(`the rods overlap at ${key} = ${R}: radius_over_a may be at most ${(Math.floor(1e4 * touching2) / 1e4).toFixed(4)} there (got ${structure.radius}).`);
  }
  const given = args2.thickness_over_a !== void 0 && args2.thickness_over_a !== null;
  if (given && pol !== "TE") throw new InputError("thickness_over_a is for TE light; leave it out in TM.");
  const thickness = given ? { thickness: num(args2, "thickness_over_a", { min: LIMITS.edgeSheet[0], max: LIMITS.edgeSheet[1] }) } : {};
  const rows = num(args2, "rows", { min: 5, max: 11, integer: true, default: given ? LIMITS2.edgeRowsSheet : 7 });
  if (rows % 2 === 0) throw new InputError(`rows must be odd: 5, 7 or 9 (got ${rows}).`);
  const M2 = num(args2, "plane_wave_order", { min: 2, max: EDGE_M, integer: true, default: EDGE_M });
  return stateFrom({ view: "defect", polarisation: pol, structure, M: M2, edge: { spread: other, rows, ...pol === "TE" ? { pol, ...thickness } : {} } });
}
var isofrequencyTool = {
  name: "isofrequency",
  title: "Isofrequency contours, curvature and self-collimation",
  description: "One band's \u03C9(k), for round rods or holes or a shape of in_each_cell, over the whole zone (41 \xD7 41 grid from the 231-point irreducible wedge), the contour at a frequency, and along \u0393\u2013M of the square lattice the curvature: \u03C9_\u2225 (group velocity), \u03C9_\u22A5\u22A5 and the diffraction coefficient D = \u03C9_\u22A5\u22A5/\u03C9_\u2225, with the self-collimation frequencies \u03C9_sc (D = 0) and the flat half-width of the contour there.",
  inputSchema: {
    type: "object",
    properties: {
      ...SHAPED_STRUCTURE_PROPS,
      polarisation: { type: "string", enum: ["TM", "TE"], default: "TM" },
      band: { type: "integer", minimum: 1, maximum: 4, default: 1 },
      plane_wave_order: M_PROP(ORDER.isofrequency[0], LIMITS2.isofrequencyPlaneWaves, ORDER.isofrequency[1]),
      omega_a_over_lambda: { type: "number", minimum: 5e-3, maximum: 1.5, description: "Frequency of the contour; default \u03C9_sc, else the band's middle." },
      include_map: { type: "boolean", default: false, description: "Also return the 41 \xD7 41 map (5 decimals; NaN outside the zone as null)." }
    },
    required: ["radius_over_a", "eps_in", "eps_out"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return isoState(args2, defaultOrder("isofrequency", structureOf(args2, { shapes: true })));
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const M2 = orderOf(args2, defaultOrder("isofrequency", structureOf(args2, { shapes: true })), LIMITS2.isofrequencyPlaneWaves, (m) => isoState(args2, m), "isofrequency");
    const state = isoState(args2, M2);
    const r = solveIsofreq(state);
    const k2 = (x) => round(x / TWO_PI, 5);
    const nk = r.map.nk;
    const inBand = r.map.bands[state.isofreq.band - 1].filter(Number.isFinite);
    const [low, high] = [Math.min(...inBand), Math.max(...inBand)];
    return envelope("isofrequency", {
      lattice: state.structure.lattice,
      radius_over_a: state.structure.radius,
      eps_in: state.structure.epsIn,
      eps_out: state.structure.epsOut,
      ...shapeArgs(state.structure),
      polarisation: r.request.polarisation,
      band: state.isofreq.band,
      plane_wave_order: M2,
      omega_a_over_lambda: state.isofreq.omega
    }, {
      self_collimation: r.selfCollimation.map((p) => ({
        omega_a_over_lambda: round(p.omega, 5),
        s_over_GM: round(p.sOverGM, 4),
        group_velocity_c: round(p.groupVelocity, 4)
      })),
      flat_halfwidth_1_over_a: r.flatness ? round(r.flatness.flatHalfWidth, 3) : null,
      curvature_along_GM: r.curvature ? r.curvature.sOverGM.map((s, i) => ({
        s_over_GM: round(s, 3),
        omega_a_over_lambda: round(r.curvature.omega[i], 5),
        omega_par: sig(r.curvature.omegaPar[i], 5),
        omega_perp2: sig(r.curvature.omegaPerp2[i], 5),
        D_a: sig(r.curvature.D[i], 5)
      })) : null,
      contour: {
        omega_a_over_lambda: round(r.level, 5),
        segments_2pi_over_a: r.contour.map(([p, q2]) => [[k2(p[0]), k2(p[1])], [k2(q2[0]), k2(q2[1])]])
      },
      ...bool(args2, "include_map", false) ? { map: {
        nk,
        kx_2pi_over_a: r.map.kx.map(k2),
        ky_2pi_over_a: r.map.ky.map(k2),
        note: "values[iy][ix]; null outside the first zone",
        values_a_over_lambda: Array.from({ length: nk }, (_, iy) => r.map.bands[state.isofreq.band - 1].slice(iy * nk, iy * nk + nk).map((w) => Number.isFinite(w) ? round(w, 5) : null))
      } } : {},
      ...shapeNote(state.structure, r.request.polarisation === "TE", M2) ? { accuracy_note: shapeNote(state.structure, true, M2) } : {},
      note: [
        state.structure.lattice === "hex" ? "The \u0393\u2013M curvature is defined for the square lattice; the hexagonal map and contour are returned." : "",
        r.contour.length === 0 ? `Band ${state.isofreq.band} runs from ${round(low, 5)} to ${round(high, 5)}: at ${round(r.level, 5)} it has no contour. The app then draws \u03C9_sc or the band's middle instead.` : ""
      ].filter(Boolean).join(" ") || void 0
    }, r.trust, state);
  })
};
function isoState(args2, M2) {
  const structure = structureOf(args2, { shapes: true });
  const pol = choice(args2, "polarisation", ["TM", "TE"], "TM");
  const band = num(args2, "band", { min: 1, max: 4, integer: true, default: 1 });
  const omega = optNum(args2, "omega_a_over_lambda", { min: 5e-3, max: 1.5 });
  return stateFrom({ view: "isofreq", structure, polarisation: pol, M: M2, isofreq: { band, nk: 41, omega } });
}
var slabTool = {
  name: "slab_transmission",
  title: "Transmission of a finite slab of rods (RCWA, TM or TE)",
  description: 'T(\u03C9) of N rows of rods or holes of the square or hexagonal lattice, TM (E along the rods) or TE (H along the rods), by RCWA with S-matrices, at one or several angles of incidence (T(\u03C9, \u03B8)); at most 256 points in all. Returns T and R per frequency, max |R + T \u2212 1|, and the PWE-forbidden ranges of \u03C9 at the same k_x (the projected-band overlay, M = 5, or 7 for shapes: a guide, not a measurement). in_each_cell takes squares, rings, honeycombs and six rods per cell: a row is then a line of cells, of a honeycomb a line of neighbouring pairs (zigzag along \u0393\u2013M). TE frequencies are typically 0.3 % off for round rods and holes, with slices_per_row 32 0.1 % (0.4 % at worst); surface: "stairs" gives the older staircase of slices, typically 1 % off, 2.4 % at worst. The slab may stand on a substrate (n_exit), and diffraction_at_a_over_lambda adds the angle and power of every diffracted order.',
  inputSchema: {
    type: "object",
    properties: {
      ...SHAPED_STRUCTURE_PROPS,
      lattice: { type: "string", enum: ["square", "hex"], default: "square", description: "Rows of the square lattice, or (v1.1) of the hexagonal lattice cut along a1: rows \u221A3/2 a apart, alternately shifted by a/2, so that normal incidence is along \u0393\u2013M (or along \u0393\u2013K: see cut)." },
      polarisation: { type: "string", enum: ["TM", "TE"], default: "TM", description: "TM: E along the rods (version 1). TE: H along the rods (session 11), with Li's factorisation rules; the projected-band overlay is then the TE bands (12 bands counted)." },
      cut: { type: "string", enum: ["GM", "GK"], default: "GM", description: "Hexagonal rows only (v1.2): GM, the rows along a1 above; GK, the face perpendicular to a1 (period \u221A3 a; each row is two planes of rods a/2 apart, a thick in all, and slices_per_row counts per plane), normal incidence along \u0393\u2013K, with the projected bands scanned along \u0393\u2013K\u2013M. Ignored for square rows." },
      rows: { type: "integer", minimum: 1, maximum: LIMITS2.rcwaRows, default: 8 },
      angles_rad: { type: "array", items: { type: "number", minimum: 0, maximum: 1.4835 }, default: [0], description: "Angles of incidence (radians) in the medium of index n_ref." },
      n_ref: { type: "number", minimum: 1, maximum: 4, default: 1, description: "Index of the medium in front of the slab, and behind it unless n_exit is given." },
      n_exit: { type: "number", minimum: 1, maximum: 4, description: "Index of the medium behind the slab (a substrate, e.g. 1.45 for glass). Default: n_ref. For light through the substrate, give its index as n_ref and 1 here." },
      diffraction_at_a_over_lambda: { type: "array", items: { type: "number", minimum: 5e-3, maximum: 1.5 }, maxItems: LIMITS2.slabOrderFrequencies, description: "Also list, at these frequencies and each angle, the diffracted orders that propagate: angle from the normal in front (reflected) and behind (transmitted), and share of the incident power." },
      omega_min_a_over_lambda: { type: "number", minimum: 5e-3, maximum: 1.5, default: 0.2 },
      omega_max_a_over_lambda: { type: "number", minimum: 5e-3, maximum: 1.5, default: 0.55 },
      omega_points: { type: "integer", minimum: 8, default: 141, description: "Frequencies per angle; angles \xD7 points \u2264 256, and fewer for slabs of many slices and harmonics_order near 20 (a refusal says how many)." },
      harmonics_order: { type: "integer", minimum: 2, maximum: (LIMITS2.rcwaHarmonics - 1) / 2, default: 12, description: "M: 2M + 1 harmonics (SPEC \xA72.5: 12 for rod slabs)." },
      slices_per_row: { type: "integer", minimum: 4, maximum: LIMITS2.rcwaSlices, default: 16, description: "How finely the round rods are cut. In TM the slices follow the rod's outline: thin rods take fewer. With in_each_cell they do in TE too, and are shared by all rods of a row; a square is one slice, a ring takes half as many again." },
      surface: { type: "string", enum: ["curved", "stairs"], default: "curved", description: "TE only: curved, slices that know the slope of the round surfaces; stairs, slices with upright walls, less accurate, as this tool computed TE before it had the choice, in about half the time or a little more. Ignored in TM and for squares." }
    },
    required: ["radius_over_a", "eps_in", "eps_out"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf(args2) {
    try {
      return slabState(args2).state;
    } catch {
      return null;
    }
  },
  call: guarded((args2) => {
    const { state, angles } = slabState(args2);
    const link2 = permalink(state);
    const sl = state.slab;
    const rows = num(args2, "rows", { min: 1, integer: true, default: 8 });
    if (rows > LIMITS2.rcwaRows) throw new Refusal(`${rows} rows is over the limit of ${LIMITS2.rcwaRows}.`, link2);
    const M2 = num(args2, "harmonics_order", { min: 2, integer: true, default: 12 });
    if (2 * M2 + 1 > LIMITS2.rcwaHarmonics) throw new Refusal(`harmonics_order ${M2} means ${2 * M2 + 1} harmonics; the limit is ${LIMITS2.rcwaHarmonics}.`, link2);
    const slices = num(args2, "slices_per_row", { min: 4, integer: true, default: 16 });
    if (slices > LIMITS2.rcwaSlices) throw new Refusal(`${slices} slices per row is over the limit of ${LIMITS2.rcwaSlices}.`, link2);
    const points = num(args2, "omega_points", { min: 8, integer: true, default: 141 });
    if (points * angles.length > LIMITS2.slabPoints) {
      throw new Refusal(`${angles.length} angles \xD7 ${points} frequencies = ${points * angles.length} points; the limit is ${LIMITS2.slabPoints}.`, link2);
    }
    const at = (list(args2, "diffraction_at_a_over_lambda") ?? []).map((w, i) => {
      if (typeof w !== "number" || !(w >= 5e-3 && w <= 1.5)) throw new InputError(`diffraction_at_a_over_lambda[${i}] must be between 0.005 and 1.5.`);
      return w;
    });
    if (at.length > LIMITS2.slabOrderFrequencies) throw new Refusal(`${at.length} frequencies in diffraction_at_a_over_lambda; the limit is ${LIMITS2.slabOrderFrequencies}.`, link2);
    const full = stateFrom({ ...state, slab: { ...sl, rows, harmonics: M2, slices, points } });
    const each = WORK.slab(slabLayers(full), 2 * M2 + 1, slabCurved(full) ? "curved" : slabPol(full));
    refuseLong(each * angles.length * (points + at.length), `At these settings at most ${Math.floor(LIMITS2.workSeconds / each)} points fit, angles \xD7 (frequencies + diffraction frequencies); a smaller harmonics_order or slices_per_row costs less.`, permalink(full));
    const side = (angle, power) => angle === null ? null : { angle_deg: round(angle, 2), power: roundT(power) };
    const runs = angles.map((a) => solveSlab(stateFrom({ ...state, slab: { ...sl, rows, harmonics: M2, slices, points, thetaDeg: deg(a) } })));
    const all = runs.flatMap((r) => r.points);
    const worst = Math.max(...all.map((p) => Math.abs(p.R + p.T - 1)));
    const trust = [
      fillFactorRow(state.structure),
      energyRow(all),
      slicesRow(null, null, slices, slabCurved(full)),
      harmonicsRow(null, null, M2),
      ...slabCurved(full) ? [] : stairsRow(state.structure, slabPol(full)),
      ...angles.flatMap((a) => [full.slab.omegaMax, ...at].flatMap((w) => ordersRows(full, w, a))).sort((p, q2) => q2.value - p.value).slice(0, 1)
    ];
    return envelope("slab_transmission", {
      lattice: state.structure.lattice,
      radius_over_a: state.structure.radius,
      eps_in: state.structure.epsIn,
      eps_out: state.structure.epsOut,
      ...shapeArgs(state.structure),
      ...sl.cut ? { cut: sl.cut } : {},
      ...sl.pol ? { polarisation: sl.pol } : {},
      rows,
      angles_rad: angles,
      n_ref: sl.nRef,
      ...sl.nExit !== void 0 ? { n_exit: sl.nExit } : {},
      omega_min_a_over_lambda: sl.omegaMin,
      omega_max_a_over_lambda: sl.omegaMax,
      omega_points: points,
      harmonics_order: M2,
      slices_per_row: slices,
      ...slabPol(full) === "TE" && curves(full.structure) ? { surface: slabCurved(full) ? "curved" : "stairs" } : {},
      ...at.length ? { diffraction_at_a_over_lambda: at } : {}
    }, {
      ...angles.length > 1 ? { note: `The permalink opens the first angle, ${round(deg(angles[0]), 2)}\xB0; the angle is a slider there.` } : {},
      max_energy_error: sig(worst, 3),
      spectra: runs.map((r, i) => ({
        angle_rad: angles[i],
        angle_deg: round(deg(angles[i]), 2),
        omega_a_over_lambda: r.points.map((p) => round(p.omega, 5)),
        T: r.points.map((p) => roundT(p.T)),
        R: r.points.map((p) => roundT(p.R)),
        pwe_forbidden_a_over_lambda: r.forbidden.map(([a, b]) => [round(a, 4), round(b, 4)]),
        ...at.length ? {
          diffraction: at.map((w) => ({
            a_over_lambda: w,
            orders: slabOrders(full, w, angles[i]).map((o) => ({ order: o.m, reflected: side(o.reflectedDeg, o.R), transmitted: side(o.transmittedDeg, o.T) }))
          }))
        } : {}
      }))
    }, trust, full);
  })
};
function slabState(args2) {
  const structure = structureOf(args2, { shapes: "slab" });
  const raw = list(args2, "angles_rad") ?? [0];
  if (raw.length === 0) throw new InputError("angles_rad must hold at least one angle.");
  const angles = raw.map((a, i) => {
    if (typeof a !== "number" || !Number.isFinite(a) || a < 0 || a > 85 * Math.PI / 180) throw new InputError(`angles_rad[${i}] must be between 0 and 1.4835 (85\xB0).`);
    return a;
  });
  const omegaMin = num(args2, "omega_min_a_over_lambda", { min: 5e-3, max: 1.5, default: 0.2 });
  const omegaMax = num(args2, "omega_max_a_over_lambda", { min: 5e-3, max: 1.5, default: 0.55 });
  if (!(omegaMax > omegaMin)) throw new InputError("omega_max_a_over_lambda must be greater than omega_min_a_over_lambda.");
  const nRef = num(args2, "n_ref", { min: 1, max: 4, default: 1 });
  const nExit = optNum(args2, "n_exit", { min: 1, max: 4 });
  const cut = choice(args2, "cut", ["GM", "GK"], "GM");
  const pol = choice(args2, "polarisation", ["TM", "TE"], "TM");
  const surface = choice(args2, "surface", ["curved", "stairs"], "curved");
  return {
    angles,
    state: stateFrom({
      view: "slab",
      structure,
      polarisation: "TM",
      slab: {
        rows: args2.rows ?? 8,
        thetaDeg: deg(angles[0]),
        nRef,
        omegaMin,
        omegaMax,
        points: args2.omega_points ?? 141,
        harmonics: args2.harmonics_order ?? 12,
        slices: args2.slices_per_row ?? 16,
        ...cut === "GK" ? { cut } : {},
        ...pol === "TE" ? { pol } : {},
        ...surface === "curved" ? { surface } : {},
        ...nExit !== null ? { nExit } : {}
      }
    })
  };
}
var FILTER_PROPS = {
  n0: { type: "number", minimum: 1, maximum: 4, description: "Refractive index of the glass." },
  wavelength_m: { type: "number", minimum: 1e-7, maximum: 2e-5, description: "Vacuum wavelength (m), e.g. 6.33e-7." },
  period_perp_m: { type: "number", minimum: 2e-7, maximum: 2e-4, description: "Transverse period d\u22A5 (m), e.g. 3e-6." },
  Q_par: { type: "number", minimum: 0.05, maximum: 20, description: "Q\u2225 = 2 n0 d\u22A5\xB2/(\u03BB d\u2225) at the entrance. Give this or period_par_m." },
  period_par_m: { type: "number", exclusiveMinimum: 0, description: "Longitudinal period d\u2225 (m) at the entrance, instead of Q_par." },
  Q_par_end: { type: "number", minimum: 0.05, maximum: 20, description: "Q\u2225 at the exit (a linear chirp); default: unchirped." },
  period_par_end_m: { type: "number", exclusiveMinimum: 0, description: "d\u2225 at the exit (m), instead of Q_par_end." },
  dn_rel: { type: "number", minimum: 1e-6, maximum: 0.5, description: "Relative first-harmonic index modulation \u0394n (n = n0[1 + \u0394n cos q\u22A5x cos q\u2225z]). Give this or voxel." },
  voxel: {
    type: "object",
    description: "Rectangular laser-written voxels instead of dn_rel: \u0394n = (\u0394n_peak/n0)(2 sin \u03C0D_x/\u03C0)(2 sin \u03C0D_z/\u03C0) (SPEC \xA71.7).",
    properties: { dn_peak: { type: "number", minimum: 1e-6, maximum: 0.5 }, duty_x: { type: "number", minimum: 0.01, maximum: 0.99 }, duty_z: { type: "number", minimum: 0.01, maximum: 0.99 } },
    required: ["dn_peak", "duty_x", "duty_z"]
  },
  periods: { type: "integer", minimum: 1, maximum: LIMITS2.periods, description: "Number of longitudinal periods N (the mean number for a chirp). Long filters of small Q\u2225 do not fit in a call; a refusal says how many periods do." }
};
var FILTER_REQUIRED = ["n0", "wavelength_m", "period_perp_m", "periods"];
function filterOf(args2, base = {}) {
  const n0 = num(args2, "n0", { min: 1, max: 4 });
  const lambdaM = num(args2, "wavelength_m", { min: 1e-7, max: 2e-5 });
  const dPerpM = num(args2, "period_perp_m", { min: 2e-7, max: 2e-4 });
  const g = { n0, lambdaUm: lambdaM * 1e6, dPerpUm: dPerpM * 1e6 };
  const q2 = (qKey, dKey, fallback) => {
    const Q = optNum(args2, qKey, { min: 0.05, max: 20 });
    const d = optNum(args2, dKey, { min: 0, exclusiveMin: true });
    if (Q !== null && d !== null) throw new InputError(`Give ${qKey} or ${dKey}, not both.`);
    const v = Q ?? (d !== null ? qFromDPar(g, d * 1e6) : fallback);
    if (v === null) throw new InputError(`${qKey} (or ${dKey}) is required.`);
    if (!(v >= 0.05 && v <= 20)) throw new InputError(`${dKey} gives Q\u2225 = ${v.toPrecision(4)}, outside 0.05 to 20.`);
    return v;
  };
  const Q0 = q2("Q_par", "period_par_m", null);
  const Q1 = q2("Q_par_end", "period_par_end_m", Q0);
  let dnRel;
  let voxel = null;
  const vx = args2.voxel;
  if (vx !== void 0 && vx !== null) {
    if (args2.dn_rel !== void 0 && args2.dn_rel !== null) throw new InputError("Give dn_rel or voxel, not both.");
    if (typeof vx !== "object" || Array.isArray(vx)) throw new InputError("voxel must be an object {dn_peak, duty_x, duty_z}.");
    const v = vx;
    voxel = { dnPeak: num(v, "dn_peak", { min: 1e-6, max: 0.5 }), dutyX: num(v, "duty_x", { min: 0.01, max: 0.99 }), dutyZ: num(v, "duty_z", { min: 0.01, max: 0.99 }) };
    dnRel = voxelDn(voxel.dnPeak, n0, voxel.dutyX, voxel.dutyZ).dnRel;
  } else {
    dnRel = num(args2, "dn_rel", { min: 1e-6, max: 0.5 });
  }
  const N = num(args2, "periods", { min: 1, integer: true });
  const state = stateFrom({
    view: "filter",
    filter: { ...stateFrom({}).filter, ...base, n0, lambdaNm: lambdaM * 1e9, dPerpUm: dPerpM * 1e6, Q0, Q1, dnRel, N: Math.min(N, LIMITS2.periods), outside: true, voxel }
  });
  if (N > LIMITS2.periods) throw new Refusal(`${N} periods is over the limit of ${LIMITS2.periods}.`, permalink(state));
  const spec = filterSpecOf(state);
  return {
    spec,
    state,
    request: { n0, wavelength_m: lambdaM, period_perp_m: dPerpM, Q_par: Q0, Q_par_end: Q1, dn_rel: spec.dnRel, ...voxel ? { voxel: { dn_peak: voxel.dnPeak, duty_x: voxel.dutyX, duty_z: voxel.dutyZ } } : {}, periods: N }
  };
}
var filterStateOf = (args2) => {
  try {
    return filterOf(args2).state;
  } catch {
    return null;
  }
};
var bandsDeg = (b) => b.map(([x, y]) => [round(x, 2), round(y, 2)]);
var filterTool = {
  name: "filter_transfer",
  title: "Low-contrast spatial filter: angular transfer T0(\u03B8)",
  description: "The paraxial (Staliunas) model of a weakly modulated glass crystal, n = n0[1 + \u0394n cos q\u22A5x cos q\u2225z], unchirped or linearly chirped Q0 \u2192 Q1, from physical inputs (SPEC \xA71.7). Returns T0 against the angle inside and outside the glass, the predicted filtering angles, the dip angle and depth, the half-T and 10 dB bands, \u03B2, the crystal length, the coupling f and its validity flag (f < 0.06 green, < 0.6 amber, else outside the validated range).",
  inputSchema: { type: "object", properties: FILTER_PROPS, required: FILTER_REQUIRED },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf: filterStateOf,
  call: guarded((args2) => {
    const { spec, state, request } = filterOf(args2);
    refuseLong(WORK.filter * zEnd(spec), shorter(spec, WORK.filter), permalink(state));
    const Kmax = kMaxFor(spec);
    const tr = filterTransfer(spec, 241, Kmax);
    const sm = transferSummary(spec, tr);
    const dip = refineDip(spec, tr);
    const half2 = tr.K.map((k, i) => i).filter((i) => tr.K[i] >= 0);
    const flag = couplingRow(tr.f);
    return envelope("filter_transfer", request, {
      coupling_f: sig(tr.f, 4),
      validity: flag.level,
      beta: sig(tr.beta, 4),
      length_m: sig(tr.lengthUm * 1e-6, 4),
      period_par_m: sm.dParUm.map((d) => sig(d * 1e-6, 5)),
      predicted_angle_inside_deg: sm.predicted.internalDeg.map((a) => a === null ? null : round(a, 2)),
      predicted_angle_outside_deg: sm.predicted.externalDeg.map((a) => a === null ? null : round(a, 2)),
      ...sm.predicted.externalDeg.includes(null) || sm.predicted.internalDeg.includes(null) ? { predicted_angle_note: "null: no such angle, |Q\u2225 \u2212 1| \u03BB/(2 n0 d\u22A5) puts it beyond total internal reflection outside the glass (or beyond grazing inside)." } : {},
      dip: sm.dipAtEdge ? null : {
        angle_inside_deg: round(dip.internalDeg, 2),
        angle_outside_deg: round(dip.externalDeg, 2),
        T0: roundT(dip.T),
        K: round(dip.K, 5),
        note: "The minimum of T0 for K \u2265 0, refined between grid points (golden section on the same model)."
      },
      ...sm.dipAtEdge ? { dip_note: "No dip on the angular grid: T0 is smallest at its edge, where |k\u2093|/k reaches 0.35; the resonance lies beyond the paraxial range (see the trust rows)." } : {},
      T0_on_axis: roundT(sm.TOnAxis),
      half_T_bands_inside_deg: bandsDeg(sm.halfTBandsIntDeg),
      half_T_bands_outside_deg: bandsDeg(sm.halfTBandsExtDeg),
      rejection_10dB_bands_outside_deg: bandsDeg(sm.rejection10dBExtDeg),
      transfer: {
        note: "T0(K) is even in K; the K \u2265 0 half is returned. K = k_x/q\u22A5.",
        K: half2.map((i) => round(tr.K[i], 5)),
        angle_inside_deg: half2.map((i) => round(tr.internalDeg[i], 3)),
        angle_outside_deg: half2.map((i) => round(tr.externalDeg[i], 3)),
        T0: half2.map((i) => roundT(tr.T[i]))
      }
    }, [
      flag,
      ...nonNullRow(ordersKeptRow(tr)),
      ...nonNullRow(outerOrdersRow(tr.outer, tr.nl)),
      obliquityRow(Kmax * TWO_PI / spec.dPerpUm / (TWO_PI * spec.n0 / spec.lambdaUm)),
      ...nonNullRow(resonanceRangeRow(resonanceBandK(spec), Kmax)),
      modalEnergyRow(tr.energyError),
      paraxialConvergenceRow(null)
    ], state);
  })
};
var nonNullRow = (r) => r === null ? [] : [r];
var shorter = (spec, perZ) => `The work grows with periods / Q\u2225: at this Q\u2225 at most ${Math.floor(spec.N * LIMITS2.workSeconds / (perZ * zEnd(spec)))} periods fit.`;
var cleanBeamTool = {
  name: "clean_beam",
  title: "Clean a noisy beam with a filter: energies and M\xB2",
  description: "The noisy-beam metrics of SPEC \xA73.9 for a filter given as in filter_transfer: a Gaussian with multiplicative noise (seeded: the same seed gives the same numbers) through the complex zero-order transfer function, then to its waist. Returns the energy kept in the aperture, the energy in the rejected band before and after, and M\xB2 before and after.",
  inputSchema: {
    type: "object",
    properties: {
      ...FILTER_PROPS,
      beam_sigma_m: { type: "number", exclusiveMinimum: 0, description: "Gaussian width \u03C3 (m) of the field; default 40/q\u22A5 (19.1 \xB5m for d\u22A5 = 3 \xB5m)." },
      noise_rms_rel: { type: "number", minimum: 0, maximum: 2, default: 0.6, description: "Relative rms of the multiplicative noise." },
      noise_width_K: { type: "number", minimum: 0.01, maximum: 1, default: 0.25, description: "Spectral width of the noise in K = k_x/q\u22A5." },
      seed: { type: "integer", minimum: 0, maximum: 4294967295, default: 1 },
      aperture_K: { type: "number", minimum: 0.05, maximum: 1.9, default: 0.6, description: "Aperture in K for the kept energy and M\xB2." }
    },
    required: FILTER_REQUIRED
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf: filterStateOf,
  call: guarded((args2) => {
    const f0 = filterOf(args2);
    const qPerp = TWO_PI / (f0.spec.dPerpUm * 1e-6);
    const sigmaM = optNum(args2, "beam_sigma_m", { min: 0, exclusiveMin: true });
    const sigmaX = sigmaM === null ? 40 : sigmaM * qPerp;
    if (sigmaX < 5 || sigmaX > 200) {
      throw new InputError(`beam_sigma_m must be between ${(5 / qPerp).toPrecision(3)} and ${(200 / qPerp).toPrecision(3)} m here (5 to 200 in units of 1/q\u22A5).`);
    }
    const beam = {
      sigmaX,
      noiseRms: num(args2, "noise_rms_rel", { min: 0, max: 2, default: 0.6 }),
      noiseWidth: num(args2, "noise_width_K", { min: 0.01, max: 1, default: 0.25 }),
      seed: num(args2, "seed", { min: 0, max: 4294967295, integer: true, default: 1 }),
      aperture: num(args2, "aperture_K", { min: 0.05, max: 1.9, default: 0.6 })
    };
    const state = stateFrom({ ...f0.state, filter: { ...f0.state.filter, beam } });
    refuseLong(WORK.beam * zEnd(f0.spec), shorter(f0.spec, WORK.beam), permalink(state));
    const r = solveFilter(state);
    const m = r.beam.metrics;
    const offGrid = r.beam.bandOffGrid === "whole";
    return envelope("clean_beam", {
      ...f0.request,
      beam_sigma_m: sig(sigmaX / qPerp, 5),
      noise_rms_rel: beam.noiseRms,
      noise_width_K: beam.noiseWidth,
      seed: beam.seed,
      aperture_K: beam.aperture
    }, {
      rejected_band_K: r.beam.bandK.map((k) => round(k, 4)),
      energy_kept_in_aperture: round(m.energyKeptInAperture, 4),
      // the band beyond the beam's K grid (bug review 2026-12-18, F4): no values, and the trust row "beam-band" says why
      energy_in_band_before: offGrid ? null : sig(m.energyInBandBefore, 4),
      energy_in_band_after: offGrid ? null : sig(m.energyInBandAfter, 4),
      band_energy_ratio: offGrid || !(m.energyInBandAfter > 0) ? null : sig(m.energyInBandBefore / m.energyInBandAfter, 4),
      M2_before: round(m.M2In, 3),
      M2_after: round(m.M2Out, 3),
      M2_clean_gaussian_check: round(m.M2CleanGaussian, 3),
      note: "M\xB2 = 2\u03C3_X\u03C3_K within the aperture, \u03C3_X at the waist (SPEC \xA71.8). One noise realization: see SPEC \xA73.9 on the spread between seeds."
    }, r.trust, state);
  })
};
var fitTool = {
  name: "fit_coupling",
  title: "Fit the coupling f (effective \u0394n) to a measured dip series",
  description: "The coupling f, hence the effective first-harmonic \u0394n, that best reproduces a measured series of resonance transmission (dip depth) against the number of periods N of an unchirped filter, by least squares on the same modal model as filter_transfer. Give the geometry as in filter_transfer (Q_par or period_par_m; no \u0394n).",
  inputSchema: {
    type: "object",
    properties: {
      n0: FILTER_PROPS.n0,
      wavelength_m: FILTER_PROPS.wavelength_m,
      period_perp_m: FILTER_PROPS.period_perp_m,
      Q_par: FILTER_PROPS.Q_par,
      period_par_m: FILTER_PROPS.period_par_m,
      series: {
        type: "array",
        minItems: 2,
        maxItems: LIMITS2.fitSeries,
        description: "Measured points: transmission at the resonance angle after N periods.",
        items: { type: "object", properties: { periods: { type: "integer", minimum: 1, maximum: LIMITS2.periods }, transmission: { type: "number", minimum: 0, maximum: 1 } }, required: ["periods", "transmission"] }
      }
    },
    required: ["n0", "wavelength_m", "period_perp_m", "series"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf: (args2) => filterStateOf({ ...args2, dn_rel: 1e-3, periods: 8 }),
  call: guarded((args2) => {
    for (const key of ["Q_par_end", "period_par_end_m", "voxel", "dn_rel"]) {
      if (args2[key] !== void 0 && args2[key] !== null) throw new InputError(`fit_coupling takes no ${key}: the filter is unchirped, and its \u0394n is what is fitted.`);
    }
    const raw = list(args2, "series");
    if (!raw || raw.length < 2) throw new InputError("series must hold at least two points {periods, transmission}.");
    const { state, request } = filterOf({ ...args2, dn_rel: 1e-3, periods: 8 });
    if (raw.length > LIMITS2.fitSeries) throw new Refusal(`${raw.length} points is over the limit of ${LIMITS2.fitSeries}.`, permalink(state));
    const series = raw.map((p, i) => {
      if (!p || typeof p !== "object") throw new InputError(`series[${i}] must be {periods, transmission}.`);
      const o = p;
      const N = num(o, "periods", { min: 1, integer: true });
      if (N > LIMITS2.periods) throw new Refusal(`series[${i}] has ${N} periods, over the limit of ${LIMITS2.periods}.`, permalink(state));
      return { N, T: num(o, "transmission", { min: 0, max: 1 }) };
    });
    const plan = fitScanPlan(0.5 * (state.filter.Q0 + state.filter.Q1), series.map((p) => p.N));
    if (!plan.ok) throw new Refusal(`fit_coupling: ${plan.reason}`, permalink(state));
    const fit2 = filterFit(state, series);
    const flag = couplingRow(fit2.f);
    const { n0, wavelength_m, period_perp_m, Q_par } = request;
    return envelope("fit_coupling", { n0, wavelength_m, period_perp_m, Q_par, series: series.map((s) => ({ periods: s.N, transmission: s.T })) }, {
      coupling_f: sig(fit2.f, 5),
      dn_rel: sig(fit2.dnRel, 5),
      rms_residual: sig(fit2.rms, 3),
      periods_full_transfer: round(fit2.nFullTransfer, 2),
      validity: flag.level,
      note: "f is fitted on [0.005, 0.5]: a scan fine enough to resolve every well of the least-squares cost (step Q\u2225/(32\xB7N_max)), then golden section. dn_rel = f / (k\xB2/2q\u22A5\xB2)."
    }, [flag, ...nonNullRow(ordersKeptRow(fit2)), ...nonNullRow(outerOrdersRow(fit2.outer, fit2.nl))], stateFrom({ ...state, filter: { ...state.filter, dnRel: fit2.dnRel } }));
  })
};
var SWEEP_MAP = {
  period_perp_m: { param: "dPerpUm", scale: 1e6, spec: { min: 2e-7, max: 2e-4 } },
  dn_rel: { param: "dnRel", scale: 1, spec: { min: 1e-6, max: 0.5 } },
  periods: { param: "N", scale: 1, spec: { min: 1, max: LIMITS2.periods, integer: true } },
  chirp_span: { param: "chirpSpan", scale: 1, spec: { min: 0, max: 10 } }
};
var sweepTool = {
  name: "sweep",
  title: "Sweep one filter parameter",
  description: `One parameter of a filter (given as in filter_transfer) over at most ${LIMITS2.sweepValues} values: d\u22A5, \u0394n, N or the chirp span Q1 \u2212 Q0 about the mean Q\u2225. Each row: the 10 dB rejection width outside the glass (the metric of screen 6), min T0, T0 on axis, f, \u03B2, crystal length and the half-T bands. 161 angles and dZ = 0.1 per row, as the reference sweeps.`,
  inputSchema: {
    type: "object",
    properties: {
      ...FILTER_PROPS,
      parameter: { type: "string", enum: Object.keys(SWEEP_MAP) },
      values: { type: "array", items: { type: "number" }, minItems: 1, maxItems: LIMITS2.sweepValues }
    },
    required: [...FILTER_REQUIRED, "parameter", "values"]
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf: filterStateOf,
  call: guarded((args2) => {
    const key = choice(args2, "parameter", Object.keys(SWEEP_MAP));
    const m = SWEEP_MAP[key];
    const raw = list(args2, "values");
    if (!raw || raw.length === 0) throw new InputError("values must hold at least one number.");
    const values = raw.map((v, i) => num({ [`values[${i}]`]: v }, `values[${i}]`, m.spec));
    const { state, request } = filterOf(args2, { sweep: { param: m.param, values: values.slice(0, LIMITS2.sweepValues).map((v) => v * m.scale) } });
    if (values.length > LIMITS2.sweepValues) throw new Refusal(`${values.length} values is over the limit of ${LIMITS2.sweepValues}.`, permalink(state));
    if (m.param === "chirpSpan") {
      const mid = 0.5 * (state.filter.Q0 + state.filter.Q1);
      const bad = values.find((v) => !spanFits(mid, v));
      if (bad !== void 0) throw new InputError(`chirp_span ${bad} about the mean Q\u2225 ${mid.toPrecision(4)} gives Q\u2225 outside 0.05 to 20.`);
    }
    const held2 = Object.fromEntries(["period_par_m", "period_par_end_m"].flatMap((key2) => {
      const v = optNum(args2, key2);
      return v === null ? [] : [[key2, v]];
    }));
    const keepsDPar = m.param === "dPerpUm" && Object.keys(held2).length > 0;
    const each = values.map((v) => keepsDPar ? filterOf({ ...args2, period_perp_m: v }).spec : { ...filterSpecOf(state), ...m.param === "N" ? { N: v } : {} });
    refuseLong(WORK.sweepRow * each.reduce((s, x) => s + zEnd(x), 0), "The work grows with the sum of periods / Q\u2225 over the values: use fewer values or periods.", permalink(state));
    const rows = keepsDPar ? values.map((v) => filterSweep(filterOf({ ...args2, period_perp_m: v }).state, m.param, [v * m.scale])[0]) : filterSweep(state, m.param, values.map((v) => v * m.scale));
    return envelope("sweep", { ...request, ...keepsDPar ? held2 : {}, parameter: key, values }, {
      ...keepsDPar ? { note: `${Object.keys(held2).join(" and ")} is held while period_perp_m changes, so Q\u2225 and \u03B2 change with it; the request's Q_par is that at its own period_perp_m. The permalink's sweep holds Q\u2225 instead: its other rows differ.` } : {},
      rows: rows.map((r, i) => ({
        [key]: values[i],
        width_10dB_outside_deg: round(r.width10dBExtDeg, 2),
        min_T0: roundT(r.minT),
        T0_on_axis: roundT(r.TOnAxis),
        coupling_f: sig(r.f, 4),
        validity: couplingRow(r.f).level,
        beta: sig(r.beta, 4),
        length_m: sig(r.lengthMm * 1e-3, 4),
        half_T_bands_outside_deg: bandsDeg(r.halfTBandsExtDeg),
        ...r.nl ? { orders_kept: r.nl } : {}
      }))
    }, [
      ...nonNullRow(ordersKeptRow({ nl: Math.max(3, ...rows.map((r) => r.nl ?? 3)), moved: Math.max(...rows.map((r) => r.moved ?? 0)) })),
      ...nonNullRow(outerOrdersRow(rows.reduce((a, r) => r.outer !== void 0 && !(a >= r.outer) ? r.outer : a, void 0), Math.max(3, ...rows.map((r) => r.nl ?? 3))))
    ], state);
  })
};
var crystalArgs = (s) => ({ lattice: s.structure.lattice, radius_over_a: s.structure.radius, eps_in: s.structure.epsIn, eps_out: s.structure.epsOut, ...shapeArgs(s.structure) });
function toolRequestFor(p) {
  return requestOf(presetState(p), p.screen);
}
function requestOf(s, screen) {
  if (s.mode === "1d") return null;
  switch (screen) {
    case "bands":
    case "crystal":
      if (s.sheet) return { tool: "sheet_bands", arguments: { ...crystalArgs(s), thickness_over_a: s.sheet.thickness, ...aroundNamed(s.sheet), modes: s.polarisation === "TE" ? "even" : s.polarisation === "TM" ? "odd" : "both" } };
      return { tool: "bands", arguments: { ...crystalArgs(s), polarisation: s.polarisation, plane_wave_order: s.M } };
    case "gapmap":
      return { tool: "gap_map", arguments: { ...crystalArgs(s), parameter: s.gapmap.param === "radius" ? "radius_over_a" : "eps_in", from: s.gapmap.from, to: s.gapmap.to, count: s.gapmap.count, plane_wave_order: s.gapmap.M } };
    case "isofreq":
      return { tool: "isofrequency", arguments: { ...crystalArgs(s), polarisation: s.polarisation === "TE" ? "TE" : "TM", band: s.isofreq.band, plane_wave_order: Math.min(s.M, 10) } };
    case "slab":
      return {
        tool: "slab_transmission",
        arguments: {
          ...crystalArgs(s),
          rows: s.slab.rows,
          angles_rad: [s.slab.thetaDeg * Math.PI / 180],
          n_ref: s.slab.nRef,
          omega_min_a_over_lambda: s.slab.omegaMin,
          omega_max_a_over_lambda: s.slab.omegaMax,
          omega_points: s.slab.points,
          harmonics_order: s.slab.harmonics,
          slices_per_row: s.slab.slices,
          ...s.slab.cut ? { cut: s.slab.cut } : {}
        }
      };
    case "defect": {
      if (!isPlain(s.structure)) {
        const { spread, rows, pol, thickness } = edgeOf(s);
        const { radius, epsIn, epsOut, spread: own, shape } = s.structure;
        return { tool: "edge_modes", arguments: {
          ...shape === "triangle" ? { in_each_cell: "triangles" } : {},
          ...pol || shape === "triangle" ? { polarisation: pol ?? "TM" } : {},
          radius_over_a: radius,
          eps_in: epsIn,
          eps_out: epsOut,
          circle_radius_over_a: own,
          other_circle_radius_over_a: spread,
          ...thickness === void 0 ? {} : { thickness_over_a: thickness },
          rows,
          plane_wave_order: thickness !== void 0 && rows > LIMITS2.edgeRowsSheet ? Math.min(s.M, 6) : s.M
        } };
      }
      const d = s.defect ?? DEFAULT_DEFECT;
      return { tool: "defect_modes", arguments: { ...crystalArgs(s), defect: d.type === "guide" ? "waveguide" : "cavity", defect_radius_over_a: d.radius, ...d.pol ? { polarisation: d.pol, ...d.thickness === void 0 ? {} : { thickness_over_a: d.thickness }, ...isTeCavity(d) ? { ...aroundNamed(d), ...besideNamed(d) } : movedNamed(d) } : {}, cells: d.size } };
    }
    case "filter": {
      const f = s.filter;
      return {
        tool: "filter_transfer",
        arguments: {
          n0: f.n0,
          wavelength_m: f.lambdaNm * 1e-9,
          period_perp_m: f.dPerpUm * 1e-6,
          Q_par: f.Q0,
          Q_par_end: f.Q1,
          ...f.voxel ? { voxel: { dn_peak: f.voxel.dnPeak, duty_x: f.voxel.dutyX, duty_z: f.voxel.dutyZ } } : { dn_rel: f.dnRel },
          periods: f.N
        }
      };
    }
    default:
      return null;
  }
}
function presetSummary(p) {
  const b = badges(p);
  return {
    id: p.id,
    name: p.name,
    available: p.available,
    screen: p.screen,
    look_at: p.look_at,
    citations: p.sources.map((s) => ({ citation: s.citation, doi: s.doi, doi_verified: s.verified })),
    badges: { doi_checked: b.doiChecked, unverified_sources: b.unverifiedSources, unverified_parameters: b.unverifiedParameters }
  };
}
var listPresetsTool = {
  name: "list_presets",
  title: "List the classic experiments",
  description: "The presets of SPEC \xA75.3 (Joannopoulos rods and holes, Bragg stack, self-collimation, supercollimation, the Staliunas and Gailevi\u010Dius filters, ...) with their citations, whether each DOI has been checked, and how many parameters are still unverified. get_preset gives one in full with the tool call that reproduces it.",
  inputSchema: { type: "object", properties: {} },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  inline: true,
  call: () => ({ ok: true, data: { presets: presets().map(presetSummary) } })
};
var getPresetTool = {
  name: "get_preset",
  title: "One classic experiment in full",
  description: "A preset of SPEC \xA75.3 in full: its sources (citation, DOI, what each supports, verified or not), its parameters with their verification status, the published numbers (and gap edges measured on real crystals, where a record has them), the app permalink, and the tool call (tool and arguments) that reproduces it here.",
  inputSchema: { type: "object", properties: { id: { type: "string", description: 'A preset id from list_presets, e.g. "square-rods-tm-gap".' } }, required: ["id"] },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  inline: true,
  call(args2) {
    const p = presets().find((x) => x.id === args2.id);
    if (!p) return fail(`No preset "${String(args2.id)}". Ids: ${presets().map((x) => x.id).join(", ")}.`);
    return {
      ok: true,
      data: {
        ...presetSummary(p),
        published: p.published ?? null,
        note: p.note ?? null,
        parameters: p.parameters,
        sources: p.sources,
        ...p.measured ? { measured: p.measured } : {},
        permalink: p.available ? permalink(presetState(p)) : null,
        request: p.available ? toolRequestFor(p) : null,
        ...p.available ? {} : { unavailable: "Listed with its citation; its parameters have not been read from the source yet (SPEC \xA78)." }
      }
    };
  }
};
var EXPERIMENTS = experiments_default.experiments;
function howFar(experiments) {
  const s = wavelengthSummary(experiments);
  return s && { count: s.count, half_within_percent: round(s.median, 1), farthest_percent: round(s.worst, 1) };
}
var experimentSummary = (e) => ({
  id: e.id,
  title: e.title,
  made: `Measured on ${e.made}.`,
  finding: e.finding,
  possible_explanation: e.why ?? null,
  citation: e.citation,
  doi: e.doi,
  comparisons: e.comparisons.length,
  wavelengths: howFar([e]),
  differences_within_size_error: wavelengthSummary([e])?.within ?? null
});
var measurementsTool = {
  name: "list_measurements",
  title: "Measured crystals beside this program's numbers",
  description: "How far to trust a number here: what others measured on real photonic crystals, and what this program gives for the same ones (SPEC \xA73.21), with what does not agree and what could explain it. Without an argument: every experiment with its source, its finding and how far its wavelengths are off. With experiment: every number of that one, measured and calculated, their difference, and for its crystals the permalink and the tool call. Stored numbers, computed beforehand and checked by the tests; nothing is computed in this call.",
  inputSchema: {
    type: "object",
    properties: { experiment: { type: "string", enum: EXPERIMENTS.map((e) => e.id), description: "One experiment in full; leave it out for the overview of all." } }
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  inline: true,
  call: guarded((args2) => {
    if (args2.experiment === void 0 || args2.experiment === null) {
      return {
        wavelengths: howFar(EXPERIMENTS),
        note: "wavelengths: where a gap or a guided curve ends, a cavity's resonance and the dip of a film, the only numbers here that can be put together. All of this program's are for the sizes the sources give: a possible_explanation is not built into them. An experiment with null has none of them; its finding says how far off it is.",
        size_error: {
          percent: experiments_default.size_error_percent,
          differences_within: wavelengthSummary(EXPERIMENTS).within,
          note: "How many of the differences a radius and a thickness that are this far off could make up, each difference taken by itself. The size of the error is an assumption of this program, the same for every sample, not a figure of the sources. Errors in the period, in the refractive index and in reading the measurement are not included."
        },
        experiments: EXPERIMENTS.map(experimentSummary)
      };
    }
    const id = choice(args2, "experiment", EXPERIMENTS.map((e2) => e2.id));
    const e = EXPERIMENTS.find((x) => x.id === id);
    return {
      ...experimentSummary(e),
      note: e.note ?? null,
      numbers: e.comparisons.map((c2) => {
        const d = differenceOf(c2);
        const range = offRange(c2);
        return {
          what: c2.what,
          unit: c2.unit || null,
          measured: c2.measured,
          calculated: c2.ours,
          ...d?.in === "points" ? { difference_points: round(d.by, 1) } : { difference_percent: d && round(d.by, 1) },
          counted: c2.group !== void 0,
          ...c2.shift && range ? { size_error: { radius_shifts_percent: c2.shift.radius, ...c2.shift.thickness ? { thickness_shifts_percent: c2.shift.thickness } : {}, difference_percent_range: range.map((v) => round(v, 1)), could_be_the_cause: withinSizes(c2) } } : {}
        };
      }),
      reading: `difference: calculated minus measured, in per cent of the measured number, or in percentage points where that is itself in per cent; of a frequency a/\u03BB it is that of the wavelength, so negative means a shorter wavelength here; null where either is a range. counted: among the wavelengths of the summary. size_error: how far the calculated wavelength moves with the radius ${experiments_default.size_error_percent} % smaller and ${experiments_default.size_error_percent} % larger, and with such a thickness; where the difference could lie with both off; and whether that alone could be its cause. request: the call for the same crystal. A call computes light in every direction with this server's number of waves, so it can differ a little from a number here, and more from one for a straight beam (see note and what).`,
      crystals: e.open.map((o) => {
        const s = openedExperiment(o, presets());
        const request = requestOf(s, s.view);
        const order = request?.arguments.plane_wave_order;
        return {
          name: o.label,
          ...s.latticeConstantNm ? { lattice_constant_m: sig(s.latticeConstantNm * 1e-9, 6) } : {},
          permalink: permalink(s),
          request,
          ...request?.tool === "edge_modes" && order !== s.M ? { request_note: `plane_wave_order is ${order} here, the most this server takes with so many rows; the numbers above and the permalink use ${s.M}.` } : {}
        };
      })
    };
  })
};
var DEFAULT_CASES = VALIDATION_CASES.filter((c2) => c2.id !== "3.5b").map((c2) => c2.id);
var validationTool = {
  name: "get_validation_report",
  title: "Validation report: the cases of SPEC \xA73, run now",
  description: `Runs the validation cases of SPEC \xA73 on this server's engine and reports each check against the documented numbers (pass or fail), with timings. Default: every case except 3.5b (the 30\xB0 projected bands, about 20 s), which you can ask for by id. One call runs at most about ${LIMITS2.validationSeconds} s of estimated work.`,
  inputSchema: {
    type: "object",
    properties: {
      cases: { type: "array", items: { type: "string", enum: VALIDATION_CASES.map((c2) => c2.id) }, description: `Case ids; default ${DEFAULT_CASES.join(", ")}.` }
    }
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  stateOf: () => stateFrom({}),
  call: guarded((args2) => {
    const raw = list(args2, "cases");
    const ids = raw ? raw.map(String) : DEFAULT_CASES;
    const unknown = ids.filter((id) => !VALIDATION_CASES.some((c2) => c2.id === id));
    if (unknown.length) throw new InputError(`Unknown case ${unknown.join(", ")}. Cases: ${VALIDATION_CASES.map((c2) => c2.id).join(", ")}.`);
    const estimate = VALIDATION_CASES.filter((c2) => ids.includes(c2.id)).reduce((a, c2) => a + c2.estimateSeconds, 0);
    if (estimate > LIMITS2.validationSeconds) {
      throw new Refusal(
        `those cases take about ${Math.round(estimate)} s, over the ${LIMITS2.validationSeconds} s a call may use; split them over two calls.`,
        `${APP_URL}/?validation`
      );
    }
    const r = runValidation(ids);
    return {
      engine_version: r.engineVersion,
      kernel: r.kernel,
      pass: r.pass,
      passed: r.passed,
      total: r.total,
      seconds: round(r.seconds, 2),
      cases: r.cases.map((c2) => ({ ...c2, seconds: round(c2.seconds, 2) })),
      not_run: VALIDATION_CASES.filter((c2) => !ids.includes(c2.id)).map((c2) => c2.id),
      spec: "docs/SPEC.md \xA73 states each case and its acceptance criteria."
    };
  })
};
var RateLimiter = class {
  constructor(max, windowMs) {
    this.max = max;
    this.windowMs = windowMs;
  }
  max;
  windowMs;
  hits = /* @__PURE__ */ new Map();
  allow(key, now = Date.now()) {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
};
var reportLimiter = new RateLimiter(5, 60 * 60 * 1e3);
var EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;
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
      permalink: { type: "string", description: `A permalink from a result (${APP_URL}/?s=\u2026).` },
      contact: { type: "string", maxLength: 200, description: "Optional e-mail address for a reply." }
    },
    required: ["tool", "message"]
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  inline: true,
  async call(args2, ctx) {
    const names = ["general", ...tools.map((t) => t.name)];
    if (typeof args2.tool !== "string" || !names.includes(args2.tool)) return fail(`tool must be one of ${names.join(", ")}.`);
    const message = typeof args2.message === "string" ? args2.message.trim() : "";
    if (message.length < 10 || message.length > 4e3) return fail("message must be 10 to 4000 characters.");
    const argText = args2.arguments === void 0 ? "" : JSON.stringify(args2.arguments);
    if (argText.length > 4e3) return fail("arguments are too long (4000 characters of JSON at most).");
    const link2 = typeof args2.permalink === "string" ? args2.permalink.trim() : "";
    if (link2 && !link2.startsWith(`${APP_URL}/`)) return fail(`permalink must be a link to ${APP_URL}.`);
    if (link2.length > 4e3) return fail("permalink is too long.");
    const contact = typeof args2.contact === "string" ? args2.contact.trim() : "";
    if (contact && (contact.length > 200 || !EMAIL.test(contact))) return fail("contact must be an e-mail address (or left out).");
    if (!ctx.sendReport) {
      return fail(`Reports can't be sent from this deployment. Please open an issue at ${REPO_URL}/issues with the message, the arguments and the permalink.`);
    }
    if (!reportLimiter.allow(ctx.ip)) return fail("Too many reports from this address; please try again in an hour.");
    const sent = await ctx.sendReport({ tool: args2.tool, message, arguments: argText, permalink: link2, contact });
    if (!sent.ok) return fail(`The report couldn't be sent just now. Please try again later or open an issue at ${REPO_URL}/issues.`);
    return { ok: true, data: { sent: true, note: "Thank you; the report was sent to the maintainer." } };
  }
};
var tools = [
  listPresetsTool,
  getPresetTool,
  measurementsTool,
  bandsTool,
  gapMapTool,
  designTool,
  sheetTool,
  sheetResonancesTool,
  defectTool,
  edgeTool,
  isofrequencyTool,
  slabTool,
  filterTool,
  cleanBeamTool,
  fitTool,
  sweepTool,
  validationTool,
  reportTool
];

// src/worker.ts
var { name, args } = workerData;
var tool = tools.find((t) => t.name === name);
var WASM_CANDIDATES = [
  new URL("./lattice_kernel_bg.wasm", import.meta.url),
  new URL("../../../packages/kernel-wasm/pkg/lattice_kernel_bg.wasm", import.meta.url)
];
(async () => {
  if (!tool) throw new Error(`no tool ${name}`);
  const wasm2 = WASM_CANDIDATES.find((u) => existsSync(u));
  const { rejected } = await selectKernel(wasm2 ? [() => wasmKernelFromBytes(readFileSync(wasm2))] : []);
  const result = await tool.call(args, { ip: "worker" });
  if (!result.ok || result.data.kernel !== "ts") return result;
  const reason = rejected[0]?.reason ?? "the file lattice_kernel_bg.wasm is missing";
  return { ...result, data: { ...result.data, warning: `Computed on the slower TypeScript solver, because the WebAssembly solver could not be used on this server: ${reason}. The two agree to rounding error, but this one is slower and reaches the time limit sooner. Please report it with report_problem.` } };
})().then(
  (result) => parentPort.postMessage({ result }),
  (err) => parentPort.postMessage({ error: err instanceof Error ? err.stack ?? err.message : String(err) })
);
