import type { LinkField } from "../lib/link-fields";
import { findSchema } from "./index";

/** The fields a link to the page can set, for the calculator shell: the schema's inputs and choices, without its code. */
export function linkFields(href: string): LinkField[] {
  const schema = findSchema(href);
  if (!schema) return [];
  return [
    ...schema.inputs.map(({ key, label, unit, default: value, min, max }) => ({ key, label, unit, default: value, min, max })),
    ...(schema.choices ?? []).map(({ key, label, options, default: value, accepts }): LinkField => {
      const values = options.map((option) => option.value);
      const field = { key, label, unit: "", default: value };
      if (accepts === "text") return field;
      if (accepts === "names") return { ...field, names: [...new Set(values.flatMap((list) => list.split(",")))] };
      return { ...field, allowed: values, defaultLabel: options.find((option) => option.value === value)?.label };
    }),
  ];
}
