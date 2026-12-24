import { hc_eV_nm, m_e, q } from "../../physics/constants";
import { defineExample } from "../types";

export default defineExample({
  href: "/detectors/vacuum-photodiode",
  title: "Watching the shape of a UV laser pulse",
  scenario:
    "A small part of a 266 nm laser pulse, 1 W at its peak, falls on a vacuum photodiode with 2500 V across a 3 mm gap. An oscilloscope with 50 Ω input records it. " +
    "Which details of the pulse can it show?",
  inputs: { wavelength: 266, quantumEff: 0.1, incidentPower: 1, workFunction: 3.5, anodeVoltage: 2500, gap: 3 },
  results: ["photocurrent", "transitTime", "bandwidth", "spaceChargeLimit"],
  steps(c) {
    return [
      `The peak drives ${c.value(c.out("photocurrent") * 1000, "mA")}, which gives ${c.output("loadDrop")} at the oscilloscope. No amplifier is needed.`,
      `The electrons cross the gap in ${c.output("transitTime")}. That, and not the capacitance of ${c.output("capacitance")}, limits the speed.`,
      `The bandwidth is ${c.output("bandwidth")}. The shortest rise it can show is about 0.35 divided by that, ${c.value(350 / c.out("bandwidth"), "ps", 2)}.`,
      `The tube carries up to ${c.output("spaceChargeLimit")} before the electron cloud holds itself back, so the signal stays proportional. Cables and holder add their own capacitance, which is left out here.`,
    ];
  },
  check(c) {
    const v = Math.sqrt((2 * q * 2500) / m_e), t = (2 * 3e-3) / v;
    return {
      text:
        `At the anode an electron has 2500 eV and flies at ${c.value(v, "m/s")}. It starts at rest, so its average speed is half of that, and 3 mm take ${c.value(t * 1e12, "ps")}. ` +
        `Light of 266 nm carries ${c.value(hc_eV_nm / 266, "eV")}, enough for the threshold of 3.5 eV.`,
      pass: Math.abs((t * 1e12) / c.out("transitTime") - 1) < 1e-3 && hc_eV_nm / 266 > 3.5,
    };
  },
});
