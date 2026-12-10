import { defineExample } from "../types";

export default defineExample({
  href: "/spatial-light-modulators/lcos-beam-steering",
  title: "Steering 1550 nm light with an 8 µm LCOS for a fibre switch",
  scenario:
    "A free-space fibre switch steers a 1550 nm beam with a phase-only LCOS: 8 µm pixels, 1920 across, 93 % fill " +
    "factor, a 4 µm liquid-crystal layer with Δn ≈ 0.2. A blazed grating 8 pixels long sends the beam to an output " +
    "fibre behind a 200 mm Fourier lens.",
  inputs: { wavelength: 1550, pitch: 8, period: 8, fill: 93, deltaN: 0.2, thickness: 4, focal: 200, pixels: 1920, gap: "absorbing" },
  results: ["angle", "spotShift", "stroke", "efficiency"],
  steps(c) {
    return [
      `The grating period is N d = ${c.output("periodLength")}, so the first order leaves at arcsin(λ/(N d)) = ` +
        `${c.output("angle")}. Behind the lens that is f tan θ = ${c.output("spotShift")} off axis.`,
      `In reflection the phase stroke is 4πΔn t/λ, or ${c.output("stroke")} at 1550 nm: just over one wave, so the ` +
        "blaze can reach its full 2π depth.",
      `Eight phase steps per period approximate the blaze: sinc²(π/N) = ${c.output("pixelation")} of the light would ` +
        `reach the first order with no dead space. With the fill factor F, F² sinc²(π√F/N) = ${c.output("efficiency")} ` +
        `does, and the alias order on the other side takes ${c.output("aliasEfficiency")}.`,
    ];
  },
  check(c) {
    const lambda = (c.inputs.wavelength as number) * 1e-9;
    const nd = (c.inputs.period as number) * (c.inputs.pitch as number) * 1e-6;
    const theta = (Math.asin(lambda / nd) * 180) / Math.PI;
    const F = (c.inputs.fill as number) / 100;
    const x = (Math.PI * Math.sqrt(F)) / (c.inputs.period as number);
    const eff = 100 * F * F * (Math.sin(x) / x) ** 2;
    return {
      text:
        `arcsin(1.55 µm / 64 µm) = ${c.value(theta, "°")} and ${c.value(F, "", 2)}² × sinc²(π√${c.value(F, "", 2)}/8) = ` +
        `${c.value(eff, "%")}, as above. The stroke of ${c.output("stroke")} is at least one wave.`,
      pass: Math.abs(theta / c.out("angle") - 1) < 1e-9 && Math.abs(eff / c.out("efficiency") - 1) < 1e-9 && c.out("stroke") >= 1,
    };
  },
});
