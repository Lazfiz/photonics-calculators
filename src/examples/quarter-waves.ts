/**
 * Reflectance (0 to 1) of a lossless stack at normal incidence, for the sanity checks of the thin-film examples. It carries
 * the admittance from the substrate to the front face, layer by layer, and shares no code with src/physics/thin-film.
 * Layers are [index, thickness in quarter waves at λ₀], front face first; `g` = λ₀/λ.
 */
export function stackReflectance(layers: readonly (readonly [n: number, quarters: number])[], nSub: number, g = 1, nInc = 1): number {
  let re = nSub, im = 0;
  for (const [n, quarters] of [...layers].reverse()) {
    const cos = Math.cos((Math.PI / 2) * quarters * g), sin = Math.sin((Math.PI / 2) * quarters * g);
    // Y′ = (Y cos δ + i n sin δ)/(cos δ + i (Y/n) sin δ)
    const a = re * cos, b = im * cos + n * sin, p = cos - (im / n) * sin, q = (re / n) * sin;
    const d = p * p + q * q;
    [re, im] = [(a * p + b * q) / d, (b * p - a * q) / d];
  }
  return ((nInc - re) ** 2 + im * im) / ((nInc + re) ** 2 + im * im);
}
