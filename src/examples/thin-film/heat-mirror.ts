import { defineExample } from "../types";

export default defineExample({
  href: "/thin-film/heat-mirror",
  title: "A window that keeps the heat in",
  scenario:
    "A window pane gets a 12 nm thin silver layer between two 30 nm layers of titanium dioxide. It should let daylight in but keep the warmth of the room from radiating out. " +
    "How well does it do both?",
  inputs: { nD: 2.35, dOuter: 30, dAg: 12, dInner: 30, temp: 300 },
  results: ["Tvis", "TvisBare", "emittance", "emittanceBare", "Tsol"],
  steps(c) {
    return [
      `Silver alone would act as a mirror. The layers on both sides cancel its reflection in visible light, so ${c.value(100 * c.out("Tvis"), "%")} pass, as much as through the bare pane (${c.value(100 * c.out("TvisBare"), "%")}).`,
      `For heat radiation the titanium dioxide is far too thin to matter, and the silver reflects it. The emittance drops from ${c.output("emittanceBare")} to ${c.output("emittance")}.`,
      `Of the sun's total energy ${c.value(100 * c.out("Tsol"), "%")} still come in. The silver turns back mainly the infrared part, which only heats the room.`,
      "This is the best case. Real silver films this thin conduct less well, absorb more light and radiate somewhat more. The coated side also has to face the gap of a double window, where it can't be scratched.",
    ];
  },
  check(c) {
    const T = (2 * 1.52) / (1.52 ** 2 + 1);
    const e = 1 - (0.52 / 2.52) ** 2;
    return {
      text:
        `For the bare pane both values follow from the index alone: 2n/(n² + 1) = ${c.value(100 * T, "%")} light and 1 − ((n − 1)/(n + 1))² = ${c.value(e, "")} emittance. ` +
        `With the coating, light passed and reflected add up to ${c.value(100 * (c.out("Tvis") + c.out("Rvis")), "%")}. The rest is absorbed in the silver.`,
      pass: Math.abs(T / c.out("TvisBare") - 1) < 1e-3 && Math.abs(e / c.out("emittanceBare") - 1) < 1e-3 && c.out("Tvis") + c.out("Rvis") < 1,
    };
  },
});
