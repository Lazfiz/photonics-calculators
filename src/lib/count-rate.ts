/** The recorded and incident count rates in one unit chosen by the incident rate, so that a low rate does not round to 0.000 Mcps. */
export function countRatePair(recorded: number, incident: number): string {
  const [unit, scale] = incident >= 1e5 ? ["Mcps", 1e6] as const : incident >= 1e3 ? ["kcps", 1e3] as const : ["cps", 1] as const;
  return `${(recorded / scale).toFixed(3)} of ${(incident / scale).toFixed(3)} ${unit}`;
}
