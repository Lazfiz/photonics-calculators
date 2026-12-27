/**
 * The note shown by the pages and the API where the ultraviolet exposure limit of IEC 60825-1:2014 (Annex A) is stricter
 * than the ICNIRP 2013 limit the calculators use (`stricterIecUv` in `laser-classes.ts`). The results don't change.
 */
import { exposureLimit, eyeLimits, limitingAperture, T_MAX } from "./eye-exposure-limits";
import { stricterIecUv } from "./laser-classes";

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
