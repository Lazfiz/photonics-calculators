import { defineExample } from "../types";

export default defineExample({
  href: "/imaging/3d-reconstruction",
  title: "Sampling and data size of a light-sheet stack",
  scenario:
    "A light-sheet microscope with a 1.0 NA water detection objective images a 40 µm field at 550 nm. The sheet comes " +
    "from a 0.1 NA beam. The stack has 200 planes 0.4 µm apart, with 0.1 µm pixels at the sample.",
  inputs: {
    method: "lightsheet", numSlices: 200, sliceSpacing: 0.4, xyResolution: 0.1, na: 1, wavelengthNm: 550,
    refractiveIndex: 1.33, pinholeAU: 1, excitationNA: 0.1, fovUm: 40,
  },
  results: ["lateral", "axial", "sheetLength", "volumeSize"],
  steps(c) {
    return [
      `The detection optics resolve ${c.output("lateral")} laterally; the thin sheet brings the axial FWHM to ` +
        `${c.output("axial")}.`,
      "A 0.4 µm step is under half the axial FWHM, so the stack samples the axial resolution fully.",
      `The sheet stays thin over 2z_R = ${c.output("sheetLength")}, longer than the 40 µm field.`,
      `A ${c.output("pixelsPerSide")} square image × 200 planes is ${c.output("totalVoxels")}, ` +
        `${c.output("volumeSize")} at 16 bits per voxel.`,
    ];
  },
  check(c) {
    const side = (c.inputs.fovUm as number) / (c.inputs.xyResolution as number);
    const voxels = side * side * (c.inputs.numSlices as number);
    const mb = (voxels * 2) / 1e6;
    return {
      text:
        `40 µm/0.1 µm = ${c.value(side, "px")}, ${c.value(side, "", 3)}² × 200 = ${c.value(voxels, "voxels")} and 2 bytes each ` +
        `make ${c.value(mb, "MB")}. The step is ${c.value((c.inputs.sliceSpacing as number) * 1000 / c.out("axial"), "", 2)} of the axial FWHM.`,
      pass: Math.abs(voxels / c.out("totalVoxels") - 1) < 1e-9 && Math.abs(mb / c.out("volumeSize") - 1) < 1e-9 &&
        (c.inputs.sliceSpacing as number) * 1000 <= c.out("axial") / 2 && c.out("sheetLength") > (c.inputs.fovUm as number),
    };
  },
});
