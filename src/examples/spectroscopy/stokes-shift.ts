import { hc_eV_nm, k_B_eV } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/spectroscopy/stokes-shift",
  title: "Filters for a green dye with a 24 nm Stokes shift",
  scenario:
    "A green dye absorbs most strongly at 495 nm and glows most strongly at 519 nm. A filter set has to pass the glow and block the excitation light. " +
    "How much room is there between the two?",
  inputs: { absPeak: 495, emPeak: 519 },
  results: ["shiftNm", "shiftCm", "shiftEv"],
  steps(c) {
    return [
      `The peaks are ${c.output("shiftNm")} apart. That is little: an edge filter takes a few nanometres to switch from blocking to passing.`,
      `In energy the shift is 1/λ_abs − 1/λ_em = ${c.output("shiftCm")}, or ${c.output("shiftEv")}. The dye turns this much into heat for each photon.`,
      `So even at one photon out for one in, at most ${c.value((100 * 495) / 519, "%")} of the absorbed energy comes back as light.`,
      "In practice the dye is excited below its peak, for example at 488 or 470 nm. That costs some absorption and gives the filter the room it needs.",
    ];
  },
  check(c) {
    const absorbed = hc_eV_nm / 495;
    const emitted = hc_eV_nm / 519;
    const thermal = c.out("shiftEv") / (k_B_eV * 293);
    return {
      text:
        `A photon at 495 nm carries ${c.value(absorbed, "eV", 4)} and one at 519 nm ${c.value(emitted, "eV", 4)}. The difference is ${c.value(thermal, "", 2)} times the thermal energy at ` +
        "room temperature, too much for warmth alone to bridge. The absorption band is broad, though, and still overlaps the emission.",
      pass: Math.abs((absorbed - emitted) / c.out("shiftEv") - 1) < 1e-6 && thermal > 3,
    };
  },
});
