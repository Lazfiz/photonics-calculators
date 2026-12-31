// Machine-readable calculators (Phase 11): the inputs, outputs and reference checks of a page, so that
// `/api/v1/<category>/<slug>` can run it and `/openapi.json` can describe it. No registry imports here: page
// clients may import a schema later, and `tests/registry.test.ts` keeps the registry out of client code.

/** A number the page reads from its URL query. The API takes the same key, in the same unit. */
export interface InputSpec<K extends string = string> {
  /** The page's `useURLState` key. */
  key: K;
  label: string;
  /** The unit the page shows and the query uses ("nm", "µm"); "" for a pure number. */
  unit: string;
  /** SI value = value × toSI. */
  toSI: number;
  /** "" for a pure number. */
  siUnit: string;
  /** The page's default. */
  default: number;
  /** The page's input range; the API answers 400 outside it. */
  min: number;
  max: number;
}

/** A choice the page reads from its URL query ("solve", "apodization"). The API takes the same key and values. */
export interface ChoiceSpec<C extends string = string> {
  /** The page's `useURLState` key. */
  key: C;
  label: string;
  options: readonly { value: string; label: string }[];
  /** The page's default; one of the option values. */
  default: string;
  /**
   * The page takes more than the options, which are examples: a comma list of the option names ("names"), or text the
   * reader writes, such as a list of numbers ("text"). Without it, the page uses its default for any other value.
   */
  accepts?: "names" | "text";
}

/** What `validate` and `compute` get: numbers in SI, choices as their option values. */
export type SchemaInputs<I extends string = string, C extends string = string> = {
  [K in I | C]: K extends C ? string : number;
};

/** A result the page shows, in the page's unit. */
export interface OutputSpec<K extends string = string> {
  key: K;
  label: string;
  unit: string;
  /** SI value = value × toSI. */
  toSI: number;
  siUnit: string;
}

/**
 * A reference case that `tests/api-schemas.test.ts` runs through the API code path and `/checks.json` will
 * publish. Inputs left out take their defaults; values are in the page's units.
 */
export interface ReferenceCheck<I extends string = string, O extends string = string, C extends string = string> {
  /** Citation (authors, year, title, venue, equation or table), as in the registry's references. */
  source: string;
  /** "printed": the source prints the expected value. "computed": worked by hand from the source's equations. */
  basis: "printed" | "computed";
  inputs: Partial<SchemaInputs<I, C>>;
  expect: Partial<Record<O, number>>;
  /** Largest relative difference accepted; it covers the rounding of a printed value. */
  tolerance: number;
}

export interface ComputeResult<O extends string = string> {
  /** SI values. A non-finite value means "no result" and goes out as null; add a warning that says why. */
  values: Record<O, number>;
  warnings?: string[];
  /**
   * For an output that comes out null, the warning that says why (added to `warnings` if it isn't there). It is used for
   * any null of that output, so it must cover every way the output can be NaN; otherwise build `reasons` conditionally.
   */
  reasons?: Partial<Record<O, string>>;
}

export interface CalculatorSchema<I extends string = string, O extends string = string, C extends string = string> {
  /** `/<category>/<slug>`, the registry href. */
  href: string;
  inputs: readonly InputSpec<I>[];
  /** Inputs that take one of a few named values. */
  choices?: readonly ChoiceSpec<C>[];
  outputs: readonly OutputSpec<O>[];
  /** Rejects input combinations the ranges can't express; returns the reason. */
  validate?(si: SchemaInputs<NoInfer<I>, NoInfer<C>>): string | undefined;
  /** SI in, SI out, through the same `src/physics/` functions the page calls. */
  compute(si: SchemaInputs<NoInfer<I>, NoInfer<C>>): ComputeResult<NoInfer<O>>;
  /** 1–3 reference cases. */
  checks: readonly ReferenceCheck<NoInfer<I>, NoInfer<O>, NoInfer<C>>[];
}

/** Infers the input and output keys, so a typo in `compute` or `checks` fails tsc. */
export function defineSchema<I extends string, O extends string, C extends string = never>(
  schema: CalculatorSchema<I, O, C>,
): CalculatorSchema {
  return schema as unknown as CalculatorSchema;
}
