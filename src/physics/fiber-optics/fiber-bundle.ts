/**
 * Fibre bundles and tapered-fibre-bundle pump combiners. SI units: diameters in m, étendue in m²·sr.
 * Model tier: textbook (equal round fibres in touching hexagonal rings, a hexagonal array cut to a circle, or a square grid; étendue π·A·NA² of a fibre in
 * air; adiabatic taper that scales NA by the taper ratio).
 *
 * Sources:
 * - Hexagonal bundles: n full rings hold 3n(n + 1) + 1 fibres (1, 7, 19, 37, …) and the outermost fibre centres sit at
 *   n·d, so the bundle spans (2n + 1)·d. The infinite-array packing fraction is π/(2√3) ≈ 0.9069.
 * - Round edge: fibre centres of the hexagonal array lie at r² = (a² + ab + b²)·d² from a central fibre (the Löschian
 *   numbers, OEIS A003136), so N fibres fit in a circle of 2r + d, with r the N-th smallest distance.
 * - Étendue G = π·A·NA² and its conservation in an N×1 combiner, N·(d_p·NA_p)² ≤ (d_out·NA_out)²; the taper of ratio
 *   D_bundle/d_out raises the pump NA by the same ratio, which must stay ≤ NA_out (A. Kosterin, V. Temyanko,
 *   M. Fallahi, M. Mansuripur, Appl. Opt. 43, 3893 (2004), doi:10.1364/AO.43.003893).
 */

/** Infinite hexagonal-array packing fraction π/(2√3). */
export const HEX_PACKING_LIMIT = Math.PI / (2 * Math.sqrt(3));

/** Number of hexagonal rings around the central fibre needed for N fibres: the smallest n with 3n(n + 1) + 1 ≥ N. */
export function hexRingCount(fiberCount: number): number {
  if (!(fiberCount >= 1) || !Number.isFinite(fiberCount)) return NaN;
  const n = Math.ceil((-3 + Math.sqrt(9 + 12 * (Math.ceil(fiberCount) - 1))) / 6 - 1e-12);
  return Math.max(n, 0);
}

/** Fibres held by n full hexagonal rings, 3n(n + 1) + 1. */
export function hexFiberCount(rings: number): number {
  return 3 * rings * (rings + 1) + 1;
}

/** Diameter (2n + 1)·d of the circle around a hexagonal bundle of N fibres of outer diameter d. */
export function hexBundleDiameter(fiberCount: number, fiberDiameter: number): number {
  return fiberDiameter > 0 ? (2 * hexRingCount(fiberCount) + 1) * fiberDiameter : NaN;
}

/**
 * Diameter 2r + d of the circle around the N fibres nearest a central fibre of a hexagonal array of pitch d. Equal to the
 * full-ring diameter for 7, 19, 37, 61, … fibres and never larger; tends to d·√(N/(π/(2√3))) for large N.
 */
export function roundBundleDiameter(fiberCount: number, fiberDiameter: number): number {
  const n = hexRingCount(fiberCount);
  if (!Number.isFinite(n) || !(fiberDiameter > 0)) return NaN;
  // A circle of radius n·d holds the n full rings, so r²/d² ≤ n² and |a|, |b| ≤ 2n/√3.
  const perShell = new Array<number>(n * n + 1).fill(0);
  const reach = Math.floor((2 * n) / Math.sqrt(3));
  for (let a = -reach; a <= reach; a++) {
    for (let b = -reach; b <= reach; b++) {
      const shell = a * a + a * b + b * b;
      if (shell <= n * n) perShell[shell]++;
    }
  }
  let held = 0;
  let shell = -1;
  while (held < Math.ceil(fiberCount)) held += perShell[++shell];
  return (2 * Math.sqrt(shell) + 1) * fiberDiameter;
}

/** Diameter (m − 1)√2·d + d of the circle around an m × m square grid, m = ⌈√N⌉. */
export function squareBundleDiameter(fiberCount: number, fiberDiameter: number): number {
  if (!(fiberCount >= 1) || !(fiberDiameter > 0)) return NaN;
  const m = Math.ceil(Math.sqrt(Math.ceil(fiberCount)) - 1e-12);
  return ((m - 1) * Math.SQRT2 + 1) * fiberDiameter;
}

/**
 * Diameter d·√N of N equal fibres fused into one round rod: the glass area is kept and the gaps close (Kosterin et al. 2004, p. 3894:
 * 3, 4, 7 and 19 fibres of 125 µm need taper ratios of 0.49, 0.42, 0.317 and 0.193 to reach 105 µm).
 */
export function fusedBundleDiameter(fiberCount: number, fiberDiameter: number): number {
  return fiberCount >= 1 && fiberDiameter > 0 ? fiberDiameter * Math.sqrt(Math.ceil(fiberCount)) : NaN;
}

/** Area fraction N·(d/D)² of N discs of diameter d inside a circle of diameter D (core or cladding fill). */
export function bundleFill(fiberCount: number, diameter: number, bundleDiameter: number): number {
  return bundleDiameter > 0 ? fiberCount * (diameter / bundleDiameter) ** 2 : NaN;
}

/** Étendue π·A·NA² = π²d²NA²/4 of a core of diameter d and numerical aperture NA (in air), m²·sr. */
export function fiberEtendue(coreDiameter: number, na: number): number {
  return coreDiameter > 0 && na > 0 && na <= 1 ? (Math.PI ** 2 * coreDiameter ** 2 * na ** 2) / 4 : NaN;
}

/** Étendue used by N pump fibres in the output pump guide, N·(d_p·NA_p)²/(d_out·NA_out)²; must be ≤ 1. */
export function combinerEtendueRatio(
  ports: number, pumpCore: number, pumpNA: number, outputDiameter: number, outputNA: number,
): number {
  return (ports * fiberEtendue(pumpCore, pumpNA)) / fiberEtendue(outputDiameter, outputNA);
}

/** Pump NA after tapering a bundle of diameter D_bundle down to d_out: NA_p·max(1, D_bundle/d_out). */
export function taperedPumpNA(pumpNA: number, bundleDiameter: number, outputDiameter: number): number {
  return bundleDiameter > 0 && outputDiameter > 0 ? pumpNA * Math.max(1, bundleDiameter / outputDiameter) : NaN;
}

export type BundlePacking = "hexagonal" | "round" | "square";

/** Circumscribing diameter of N fibres of outer diameter d in the chosen packing. */
export function bundleDiameter(fiberCount: number, fiberDiameter: number, packing: BundlePacking): number {
  if (packing === "square") return squareBundleDiameter(fiberCount, fiberDiameter);
  return (packing === "round" ? roundBundleDiameter : hexBundleDiameter)(fiberCount, fiberDiameter);
}

/**
 * Bundle summary used by the fibre-bundle page and its API schema. Fibre count (rounded up to a whole number), core and
 * cladding diameters in m, NA dimensionless; packing "hexagonal", "round" or "square".
 * Returns the circumscribing diameter D (m), ring count, full-ring fibre count, cladding fill, core fill, packing loss
 * -10 log10(core fill) in dB, total étendue N·π·A_core·NA² (m²·sr) and the infinite-array core fill.
 */
export function bundleSummary(fiberCount: number, coreDiameter: number, claddingDiameter: number, na: number, packing: BundlePacking) {
  const D = bundleDiameter(fiberCount, claddingDiameter, packing);
  const rings = hexRingCount(fiberCount);
  const coreFill = bundleFill(fiberCount, coreDiameter, D);
  return {
    D,
    rings,
    fullCount: hexFiberCount(rings),
    cladFill: bundleFill(fiberCount, claddingDiameter, D),
    coreFill,
    packingLoss: -10 * Math.log10(coreFill),
    etendue: fiberCount * fiberEtendue(coreDiameter, na),
    arrayLimit: HEX_PACKING_LIMIT * (coreDiameter / claddingDiameter) ** 2,
  };
}
