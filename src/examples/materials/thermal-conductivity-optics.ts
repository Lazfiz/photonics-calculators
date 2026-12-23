import { defineExample } from "../types";

export default defineExample({
  href: "/materials/thermal-conductivity-optics",
  title: "Thermal lens in a ZnSe window of a CO₂ laser",
  scenario:
    "A 2 kW CO₂ laser beam, 10 mm wide, passes a ZnSe window 5 mm thick. The coated window absorbs 0.2 %, or 4 W, and is cooled at its edge. " +
    "How warm does the centre get, and does the window act as a lens?",
  inputs: { material: "znse", thickness: 5, area: 78.5, power: 4 },
  results: ["centreRise", "focalLength"],
  steps(c) {
    return [
      `The heat flows outwards through the window. The centre of the beam ends up P/(4πkd) = ${c.output("centreRise")} warmer than its edge.`,
      `The index of ZnSe rises with temperature, so the window becomes a weak converging lens with a focal length of ${c.output("focalLength")}.`,
      `A focusing lens of 200 mm behind it then focuses about ${c.value((200 * 200) / (c.out("focalLength") * 1000), "mm", 2)} too short, which matters in precise cutting.`,
      "The effect grows in proportion to the absorbed power. A dirty window that absorbs three times as much gives a third of the focal length. " +
        "The bulging of the surfaces is not included and adds to it.",
    ];
  },
  check(c) {
    const area = 78.5e-6;
    const k = 0.005 / (c.out("resistance") * area);
    const dndT = (2 * k * area) / (4 * c.out("focalLength"));
    const path = (area / Math.PI / (2 * c.out("focalLength"))) * 1e6;
    return {
      text:
        `The conductivity behind these numbers is ${c.value(k, "W/(m·K)")}. The warmer centre delays the light by ΔT · dn/dT · d = ` +
        `${c.value(c.out("centreRise") * dndT * 0.005 * 1e6, "µm")}. A lens of that focal length delays it by r²/2f = ${c.value(path, "µm")}, a tenth of the 10.6 µm wavelength.`,
      pass: Math.abs(4 / (4 * Math.PI * k * 0.005) / c.out("centreRise") - 1) < 1e-6 && Math.abs((c.out("centreRise") * dndT * 0.005 * 1e6) / path - 1) < 1e-6 && Math.abs(path / 10.6 - 0.1) < 0.01,
    };
  },
});
