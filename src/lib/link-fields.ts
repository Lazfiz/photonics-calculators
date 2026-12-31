import { parseParam } from "./url-state-store";

/** A field a link can set, from the page's schema. The calculator shell passes the list to the page's client code. */
export interface LinkField {
  key: string;
  label: string;
  /** A number's unit; "" for a pure number and for a menu. */
  unit: string;
  default: number | string;
  min?: number;
  max?: number;
  /** A menu's values. */
  allowed?: readonly string[];
  /** The names a comma list may hold. */
  names?: readonly string[];
  /** The label of a menu's default. */
  defaultLabel?: string;
}

/** A value in the link that the page does not use as given. */
export interface LinkProblem {
  key: string;
  text: string;
  /** What the page uses instead. The message goes once the field holds something else. */
  used: number | string;
}

/** What the page uses for `field` when its parameter is `raw`. */
export const usedValue = (field: LinkField, raw: string | null): number | string => parseParam<number | string>(raw, field.default, field);

const LONGEST = 40;
const quoted = (raw: string) => `“${raw.length > LONGEST ? `${raw.slice(0, LONGEST)}…` : raw}”`;
/** The label without its note in brackets at the end: "Density (0 = the material's preset)" is "Density" in a sentence. */
const shortLabel = (label: string) => label.replace(/\s*\([^()]*\)$/, "") || label;

/**
 * Compares the link's own parameters with what the page uses now, after its fields have settled (`current` reads a
 * parameter from the page's state). A field may hold a narrower limit than its schema, so the value in use decides.
 */
export function linkProblems(fields: readonly LinkField[], search: string, current: (key: string) => string | null): LinkProblem[] {
  const link = new URLSearchParams(search);
  const problems: LinkProblem[] = [];
  for (const field of fields) {
    const raw = link.get(field.key);
    if (raw === null) continue;
    const used = usedValue(field, current(field.key));
    const say = (text: string) => problems.push({ key: field.key, used, text: `${shortLabel(field.label)}: ${text}` });
    if (typeof field.default === "number") {
      const withUnit = (x: number | string) => (field.unit ? `${x} ${field.unit}` : `${x}`);
      const asked = raw.trim() === "" ? NaN : Number(raw);
      if (!Number.isFinite(asked)) say(`${raw.trim() === "" ? "the link gives no value" : `the link says ${quoted(raw)}, which is not a number`}. The page uses its default, ${withUnit(used)}.`);
      else if (asked !== used) say(`the link says ${withUnit(asked)}, which is outside the limits. The page uses ${withUnit(used)}.`);
    } else if (field.allowed && !field.allowed.includes(raw)) {
      say(`the link says ${quoted(raw)}, which is not one of the choices. The page uses its default, ${field.defaultLabel}.`);
    } else if (field.names) {
      const unknown = raw.split(",").filter((name) => name !== "" && !field.names!.includes(name));
      if (unknown.length > 0) say(`the page does not know ${quoted(unknown.join(", "))} from the link and leaves it out.`);
    }
  }
  return problems;
}
