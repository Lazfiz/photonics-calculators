/**
 * Field outside a homogeneous sphere in a plane wave (Mie theory). SI units: lengths in m, permittivities relative.
 *
 * C. F. Bohren, D. R. Huffman, Absorption and Scattering of Light by Small Particles, Wiley 1983, ch. 4,
 * doi:10.1002/9783527618156. The wave travels along z with its field along x. The scattered field is
 *   E_s = Σ E_n (i a_n N_e1n − b_n M_o1n),  E_n = iⁿ (2n + 1)/(n(n + 1)),
 * with outgoing spherical Hankel functions. With ψ_n, ξ_n the Riccati-Bessel functions, x = k a, m the relative index
 * and D_n(mx) = ψ_n′(mx)/ψ_n(mx),
 *   a_n = [(D_n/m + n/x) ψ_n − ψ_(n−1)]/[(D_n/m + n/x) ξ_n − ξ_(n−1)],
 *   b_n = [(m D_n + n/x) ψ_n − ψ_(n−1)]/[(m D_n + n/x) ξ_n − ξ_(n−1)].
 */
import { add, complex, div, mul, scale, sqrt, sub, type Complex } from "../complex";

export interface SphereField {
  /** Size parameter x = 2π n_m a/λ. */
  x: number;
  /** Dipole strength (3i/2) a₁/x³. It tends to the electrostatic (ε − ε_m)/(ε + 2ε_m) for a small sphere. */
  dipole: Complex;
  /**
   * |E/E₀|² = P cos²φ + Q sin²φ at polar angle θ from the beam, on the sphere r = a + distance; φ is counted from the
   * direction of the incident field.
   */
  at(cosTheta: number): { P: number; Q: number };
}

const positive = (v: number) => Number.isFinite(v) && v > 0;

export function sphereField(eps: Complex, epsMedium: number, radius: number, wavelength: number, distance: number): SphereField | null {
  if (!positive(epsMedium) || !positive(radius) || !positive(wavelength) || !(Number.isFinite(distance) && distance >= 0)) return null;
  if (!Number.isFinite(eps.re) || !Number.isFinite(eps.im)) return null;
  const k = (2 * Math.PI * Math.sqrt(epsMedium)) / wavelength;
  const x = k * radius;
  const rho = k * (radius + distance);
  const m = sqrt(scale(eps, 1 / epsMedium));
  const mx = scale(m, x);
  const N = Math.ceil(x + 4 * Math.cbrt(x) + 4);

  // Logarithmic derivatives by downward recurrence, D_(n−1) = n/z − 1/(D_n + n/z), for z = mx and z = x.
  const start = Math.ceil(Math.max(N, Math.hypot(mx.re, mx.im))) + 16;
  const Dm: Complex[] = Array(start + 1), Dx: number[] = Array(start + 1);
  Dm[start] = complex(0);
  Dx[start] = 0;
  for (let n = start; n > 0; n--) {
    const q = div(complex(n), mx);
    Dm[n - 1] = sub(q, div(complex(1), add(Dm[n], q)));
    Dx[n - 1] = n / x - 1 / (Dx[n] + n / x);
  }

  // Riccati-Bessel functions: ψ from the ratio ψ_n = ψ_(n−1)/(D_n + n/x), −y-type by upward recurrence; ξ = ψ − iχ.
  const outgoing = (z: number, D: (n: number) => number) => {
    const psi = [Math.sin(z)], chi = [Math.cos(z)];
    for (let n = 1; n <= N; n++) {
      psi[n] = psi[n - 1] / (D(n) + n / z);
      chi[n] = n === 1 ? chi[0] / z + Math.sin(z) : ((2 * n - 1) / z) * chi[n - 1] - chi[n - 2];
    }
    return { psi, chi };
  };
  const inner = outgoing(x, (n) => Dx[n]);
  let outer = inner;
  if (distance > 0) {
    const D: number[] = Array(start + 1);
    D[start] = 0;
    for (let n = start; n > 0; n--) D[n - 1] = n / rho - 1 / (D[n] + n / rho);
    outer = outgoing(rho, (n) => D[n]);
  }
  const xi = (f: { psi: number[]; chi: number[] }, n: number) => complex(f.psi[n], -f.chi[n]);

  // Radial weight of each order: R for E_r, T and M for the two parts of the tangential field.
  const R: Complex[] = [], T: Complex[] = [], M: Complex[] = [];
  let dipole = complex(0);
  let phase = complex(1);
  for (let n = 1; n <= N; n++) {
    phase = mul(phase, complex(0, 1));
    const coefficient = (L: Complex) => {
      const f = add(L, complex(n / x));
      return div(sub(scale(f, inner.psi[n]), complex(inner.psi[n - 1])), sub(mul(f, xi(inner, n)), xi(inner, n - 1)));
    };
    const a = coefficient(div(Dm[n], m));
    const b = coefficient(mul(Dm[n], m));
    if (n === 1) dipole = mul(complex(0, 1.5 / x ** 3), a);
    const En = scale(phase, (2 * n + 1) / (n * (n + 1)));
    const h = scale(xi(outer, n), 1 / rho);
    const dh = scale(sub(xi(outer, n - 1), scale(xi(outer, n), n / rho)), 1 / rho); // [ρh]′/ρ
    const ia = mul(mul(complex(0, 1), a), En);
    R[n] = scale(mul(ia, h), (n * (n + 1)) / rho);
    T[n] = mul(ia, dh);
    M[n] = scale(mul(mul(b, En), h), -1);
  }

  const at = (mu: number) => {
    const c = Math.cos(rho * mu), s = Math.sin(rho * mu);
    let rRe = c, rIm = s, tRe = mu * c, tIm = mu * s, pRe = c, pIm = s;
    let before = 0, pi = 1;
    for (let n = 1; n <= N; n++) {
      const tau = n * mu * pi - (n + 1) * before;
      rRe += R[n].re * pi; rIm += R[n].im * pi;
      tRe += T[n].re * tau + M[n].re * pi; tIm += T[n].im * tau + M[n].im * pi;
      pRe += T[n].re * pi + M[n].re * tau; pIm += T[n].im * pi + M[n].im * tau;
      const next = ((2 * n + 1) * mu * pi - (n + 1) * before) / n;
      before = pi;
      pi = next;
    }
    return { P: (1 - mu * mu) * (rRe * rRe + rIm * rIm) + tRe * tRe + tIm * tIm, Q: pRe * pRe + pIm * pIm };
  };
  return { x, dipole, at };
}
