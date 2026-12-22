/**
 * Energy check shared by the optically pumped laser pages and their API schemas.
 *
 * Model tier: exact. One pump photon gives at most one laser photon, so the slope efficiency can't exceed λ_p/λ_l, and a
 * four-level or quasi-three-level laser needs λ_l > λ_p.
 */
export const PUMP_TOO_LONG =
  "The laser wavelength is shorter than the pump wavelength: a pump photon then carries less energy than a laser photon, " +
  "so this laser can't work and the efficiency and output shown break energy conservation.";

/** The warning when a pump photon (vacuum wavelength lambdaPump) carries less energy than a laser photon (lambda), else null. */
export function pumpWavelengthWarning(lambda: number, lambdaPump: number): string | null {
  return lambda < lambdaPump ? PUMP_TOO_LONG : null;
}
