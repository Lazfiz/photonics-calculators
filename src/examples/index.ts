// The worked examples by page (docs/worked-examples.md). The first ten, for review before the rest are written.
import nohd from "./laser-safety/nohd";
import laserOpticalDensity from "./laser-safety/optical-density";
import gaussianBeam from "./wave-optics/gaussian-beam";
import couplingEfficiency from "./fiber-optics/coupling-efficiency";
import linkBudget from "./fiber-optics/link-budget";
import singleAr from "./thin-film/single-ar";
import etalonFsr from "./spectroscopy/etalon-fsr";
import airyDisk from "./imaging/airy-disk";
import lambertBeerLaw from "./spectroscopy/lambert-beer-law";
import blackbody from "./spectroscopy/blackbody";
import type { WorkedExample } from "./types";

export const examples: readonly WorkedExample[] = [
  nohd, laserOpticalDensity, gaussianBeam, couplingEfficiency, linkBudget, singleAr, etalonFsr, airyDisk, lambertBeerLaw,
  blackbody,
];

const byHref = new Map(examples.map((e) => [e.href, e]));

export const findExample = (href: string): WorkedExample | undefined => byHref.get(href);
