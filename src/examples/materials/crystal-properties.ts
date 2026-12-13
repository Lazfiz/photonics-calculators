import { defineExample } from "../types";

const DEG = Math.PI / 180;

export default defineExample({
  href: "/materials/crystal-properties",
  title: "A 20 mm calcite beam displacer at 633 nm",
  scenario:
    "A calcite crystal 20 mm long, cut with its optic axis at 45° to the beam, is used as a beam displacer for a " +
    "633 nm HeNe. How far apart are the ordinary and extraordinary beams when they leave it?",
  inputs: { crystal: "calcite", wavelength: 633, angle: 45, thickness: 20 },
  results: [["no", 4], ["ne", 4], "walkoff", "displacement"],
  steps(c) {
    return [
      `At 633 nm calcite has nₒ = ${c.output("no", 4)} and nₑ = ${c.output("ne", 4)}, a birefringence of ` +
        `${c.output("deltaN")}. At 45° to the axis the extraordinary wave sees nₑ(θ) = ${c.output("neTheta", 4)}.`,
      `Its energy flow tilts away from the wave normal by the walk-off angle ρ = ${c.output("walkoff")}. The ordinary ` +
        "beam goes straight through.",
      `Over 20 mm the two beams separate by L tan ρ = ${c.output("displacement")}, and they leave the crystal ` +
        `parallel. The largest walk-off, ${c.output("maxWalkoff")}, comes at θ = ${c.output("maxWalkoffAngle")}, ` +
        "so 45° is close to the best cut.",
    ];
  },
  check(c) {
    const r = (c.out("no") / c.out("ne")) ** 2;
    const t = Math.tan((c.inputs.angle as number) * DEG);
    const rho = Math.atan(((r - 1) * t) / (1 + r * t * t));
    const sep = (c.inputs.thickness as number) * Math.tan(rho);
    return {
      text:
        `tan ρ = ((nₒ/nₑ)² − 1) tan θ/(1 + (nₒ/nₑ)² tan² θ) gives ρ = ${c.value(rho / DEG, "°", 4)}, and ` +
        `20 mm × tan ρ = ${c.value(sep, "mm", 4)}.`,
      pass: Math.abs(rho / DEG / c.out("walkoff") - 1) < 1e-9 && Math.abs(sep / c.out("displacement") - 1) < 1e-9,
    };
  },
});
