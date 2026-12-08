// Links from the retired cavity-stability page (redirected to /wave-optics/cavity-mode-spacing) carry L, r1, r2 (mm)
// at a fixed 1064 nm instead of cavityLength, R1, R2 (mm) and wavelength (nm).

export const CAVITY_DEFAULTS = { cavityLength: 150, R1: 100, R2: 100, wavelength: 1550 } as const;
export type CavityKey = keyof typeof CAVITY_DEFAULTS;
export type LegacyKey = "L" | "r1" | "r2";
export type CavityInputs = Record<CavityKey, number>;
export interface CavityLink { inputs: CavityInputs; oldLink: boolean }

const CAVITY_KEYS = Object.keys(CAVITY_DEFAULTS) as CavityKey[];
const LEGACY_KEYS: LegacyKey[] = ["L", "r1", "r2"];

/**
 * The page's inputs from the new keys `raw` (their defaults when absent) and the old keys `old` (NaN when absent). A new
 * key at its default is absent from the URL (the store drops default values), so there an old link's value applies:
 * L, r1, r2 or the old page's defaults 500, 1000, 1000 mm, and 1064 nm.
 */
export function resolveCavityLink(raw: CavityInputs, old: Record<LegacyKey, number>): CavityLink {
  const oldLink = LEGACY_KEYS.some((k) => Number.isFinite(old[k]));
  if (!oldLink) return { inputs: raw, oldLink };
  const pick = (k: CavityKey, oldValue: number, oldDefault: number) =>
    raw[k] === CAVITY_DEFAULTS[k] ? (Number.isFinite(oldValue) ? oldValue : oldDefault) : raw[k];
  return {
    inputs: {
      cavityLength: pick("cavityLength", old.L, 500),
      R1: pick("R1", old.r1, 1000),
      R2: pick("R2", old.r2, 1000),
      wavelength: pick("wavelength", NaN, 1064),
    },
    oldLink,
  };
}

/**
 * Set input `key` to `value` through `write` (a URL-state setter by key; NaN clears an old key). The first edit of an
 * old link writes all four inputs and drops L, r1, r2: otherwise a value set back to its default leaves the URL and the
 * old link's value returns, so 1550 nm or 150 mm could not be entered.
 */
export function editCavityLink(
  write: (key: CavityKey | LegacyKey, value: number) => void, link: CavityLink, key: CavityKey, value: number,
): void {
  if (link.oldLink) {
    for (const k of CAVITY_KEYS) write(k, link.inputs[k]);
    for (const k of LEGACY_KEYS) write(k, NaN);
  }
  write(key, value);
}
