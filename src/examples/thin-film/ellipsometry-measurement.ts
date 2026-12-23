import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/ellipsometry-measurement",
  title: "Measuring a 25 nm oxide with an ellipsometer",
  scenario:
    "An ellipsometer looks at an oxidized silicon wafer at 70° with a red laser of 632.8 nm. It reads Ψ = 15.11° and Δ = 122.37°. " +
    "The oxide has an index of 1.457. How thick is it?",
  inputs: { psiDeg: 15.11, deltaDeg: 122.37 },
  results: ["thickness", "period", "absX", "pseudoN"],
  steps(c) {
    return [
      `The two angles describe how differently the two polarizations are reflected. For the known indices they fit an oxide of ${c.output("thickness")}.`,
      `The same reading returns every ${c.output("period")}. A thicker film needs a second angle or wavelength to tell the cases apart.`,
      `The fit reports |X| = ${c.output("absX", 4)}. A value of 1 means that the indices and the reading agree; a badly wrong index would show up here.`,
      `Read as bare silicon, the wafer would seem to have an index of ${c.output("pseudoN")} instead of 3.88. A thin film changes the reading that much.`,
    ];
  },
  check(c) {
    // Forward calculation with real indices: r = (r₁ + r₂e^(−2iβ))/(1 + r₁r₂e^(−2iβ)) for both polarizations.
    const sin = Math.sin((70 * Math.PI) / 180);
    const cos0 = Math.cos((70 * Math.PI) / 180), cos1 = Math.sqrt(1 - (sin / 1.457) ** 2), cos2 = Math.sqrt(1 - (sin / 3.882) ** 2);
    const angle = (thickness: number) => {
      const phase = (-4 * Math.PI * 1.457 * thickness * cos1) / 632.8;
      const film = (r1: number, r2: number) => {
        const top = [r1 + r2 * Math.cos(phase), r2 * Math.sin(phase)], bottom = [1 + r1 * r2 * Math.cos(phase), r1 * r2 * Math.sin(phase)];
        return { size: Math.hypot(top[0], top[1]) / Math.hypot(bottom[0], bottom[1]), arg: Math.atan2(top[1], top[0]) - Math.atan2(bottom[1], bottom[0]) };
      };
      const p = film((1.457 * cos0 - cos1) / (1.457 * cos0 + cos1), (3.882 * cos1 - 1.457 * cos2) / (3.882 * cos1 + 1.457 * cos2));
      const s = film((cos0 - 1.457 * cos1) / (cos0 + 1.457 * cos1), (1.457 * cos1 - 3.882 * cos2) / (1.457 * cos1 + 3.882 * cos2));
      const delta = ((p.arg - s.arg) * 180) / Math.PI;
      return { psi: (Math.atan(p.size / s.size) * 180) / Math.PI, delta: ((delta % 360) + 360) % 360 };
    };
    const back = angle(25), bare = angle(0);
    return {
      text:
        `The other way round, Fresnel's formulas for 25 nm of oxide give Ψ = ${c.value(back.psi, "°", 4)} and Δ = ${c.value(back.delta, "°", 4)}, without the weak absorption of silicon. ` +
        `Without oxide Δ would be ${c.value(bare.delta, "°")}. The film moves it by about ${c.value((bare.delta - back.delta) / 25, "°", 2)} per nanometre, which is why the method resolves fractions of one.`,
      pass: Math.abs(back.psi - 15.11) < 0.3 && Math.abs(back.delta - 122.37) < 0.5 && Math.abs(c.out("thickness") - 25) < 0.1,
    };
  },
});
