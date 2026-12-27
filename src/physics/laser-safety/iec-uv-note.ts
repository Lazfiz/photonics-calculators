/**
 * Where the ultraviolet exposure limit of IEC 60825-1:2014 (Annex A) is stricter than the ICNIRP 2013 limit the calculators
 * use, and the note the pages and the API show there. The results don't change. Kept apart from `laser-classes.ts`, so the
 * pages that only show the note don't load the class limits.
 */
import {
  averagedOnly, exposureLimit, eyeLimits, limitingAperture, limitMaxPower, T_MAX, T_MIN,
} from "./eye-exposure-limits";

/** IEC's averaging aperture for the eye at 180–400 nm, m (Table A.6). */
const IEC_UV_APERTURE = 1e-3;

/** IEC 60825-1:2014, Table A.1, 180–400 nm: the limit at λ (nm) and t (s, from 1 ns), J/m², with C₁, C₂ and T₁ of Table 9. */
function iecUvLimit(nm: number, t: number): number {
  const c1 = 5.6e3 * Math.pow(t, 0.25);
  if (nm < 302.5) return 30;
  if (nm < 315) return t <= Math.pow(10, 0.8 * (nm - 295)) * 1e-15 ? c1 : Math.pow(10, 0.2 * (nm - 295));
  return t < 10 ? c1 : 1e4;
}

export interface StricterIecUv {
  /** IEC's limit as a radiant exposure at t, J/m², where it is below ICNIRP's; null: it isn't. */
  readonly radiantExposure: number | null;
  /** Largest power of a beam inside IEC's aperture, W, where it is below ICNIRP's; null: it isn't. */
  readonly power: number | null;
  /** ICNIRP's largest power of the same beam, W. */
  readonly icnirpPower: number;
  /** IEC's aperture, m. */
  readonly stop: number;
}

/** Closer than this the two standards are called equal: just below a whole nanometre they differ by under 1 %. */
const IEC_UV_MARGIN = 0.01;

/**
 * Where IEC's ultraviolet eye limit is stricter than ICNIRP's at λ (m), for a point source and one exposure of t (s): below
 * 315 nm by its continuous C₂ against ICNIRP's 1 nm steps, and from 0.35 s by its aperture, 1 mm against up to 3.5 mm. Null
 * outside 180–400 nm and 1 ns – 30 000 s, or where IEC isn't stricter (short pulses).
 */
export function stricterIecUv(lambda: number, t: number): StricterIecUv | null {
  const nm = Math.round(lambda * 1e15) / 1e6; // to 1 fm, as in `eye-exposure-limits.ts`
  if (!(nm < 400 && t >= T_MIN && t <= T_MAX)) return null;
  const [icnirp] = eyeLimits(lambda);
  if (!icnirp) return null;
  const H = iecUvLimit(nm, t);
  const icnirpPower = limitMaxPower({ ...icnirp, apertures: averagedOnly(icnirp.apertures) }, 0, t);
  const below = (iec: number, other: number) => (iec < other * (1 - IEC_UV_MARGIN) ? iec : null);
  const radiantExposure = below(H, exposureLimit(icnirp, t));
  const power = below((H * Math.PI * IEC_UV_APERTURE * IEC_UV_APERTURE) / 4 / t, icnirpPower);
  return radiantExposure === null && power === null ? null : { radiantExposure, power, icnirpPower, stop: IEC_UV_APERTURE };
}

/** "exposure": only the radiant exposures are compared, for the skin (3.5 mm in both) and for diffuse reflections. */
export type IecUvScope = "beam" | "exposure";

const round = (x: number) => String(Number(x.toPrecision(3)));

function withPrefix(x: number, unit: string): string {
  const [factor, prefix] = x < 0.9995e-6 ? [1e9, "n"] : x < 0.9995e-3 ? [1e6, "µ"] : x < 0.9995 ? [1e3, "m"] : [1, ""];
  return `${round(x * factor)} ${prefix}${unit}`;
}

/**
 * The note for one wavelength λ (m) and exposure time t (s, above 30 000 s taken as 30 000 s); undefined where IEC isn't
 * stricter.
 */
export function iecUvNote(lambda: number, t: number, scope: IecUvScope = "beam"): string | undefined {
  const time = Math.min(t, T_MAX);
  const iec = stricterIecUv(lambda, time);
  if (!iec) return undefined;
  const [icnirp] = eyeLimits(lambda);
  const parts: string[] = [];
  if (iec.radiantExposure !== null) {
    parts.push(`the limit is ${round(iec.radiantExposure)} J/m² instead of ${round(exposureLimit(icnirp, time))} J/m²`);
  }
  if (scope === "beam" && iec.power !== null) {
    const aperture = limitingAperture(icnirp, time);
    parts.push(
      `a narrow beam held on the eye may carry ${withPrefix(iec.power, "W")} instead of ${withPrefix(iec.icnirpPower, "W")}` +
      (aperture > iec.stop * 1.01 ? ` (averaged over ${round(iec.stop * 1e3)} mm, not ${round(aperture * 1e3)} mm)` : ""),
    );
  }
  if (parts.length === 0) return undefined;
  return `At ${Number((lambda * 1e9).toPrecision(6))} nm IEC 60825-1:2014 (Annex A) is stricter than the ICNIRP 2013 limit used here. ` +
    `Over ${withPrefix(time, "s")} ${parts.join(", and ")}.`;
}

/** `iecUvNote` as the first entries of a calculator's warnings, one for each wavelength (m) where IEC is stricter. */
export const iecUvNotes = (lambdas: number | readonly number[], t: number, scope?: IecUvScope): string[] =>
  [...new Set([lambdas].flat())].map((l) => iecUvNote(l, t, scope)).filter((note) => note !== undefined);
