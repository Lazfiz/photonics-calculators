// Worked examples (docs/worked-examples.md): one realistic case per calculator page, computed by the page's own schema
// (src/schemas/), so the numbers on the page can never drift from what the calculator gives. Server-side only: the
// calculator shell renders them, the page's client code never imports them.

/** What an example's steps and check read: the run of the page's schema, and formatters that print as the page does. */
export interface ExampleContext {
  /** Every input in the page's units, defaults filled in; choices as their option values. */
  inputs: Record<string, number | string>;
  /** An output in the page's units. Throws when the calculator gives no result, so a broken example fails its test. */
  out(key: string): number;
  /** An input as typed, with its unit: "5000 mW". */
  input(key: string): string;
  /** An output to `digits` significant figures, with its unit: "283 m". */
  output(key: string, digits?: number): string;
  /** Any value to `digits` significant figures, with a unit: "4.59 MW/m²" stays as given. */
  value(x: number, unit: string, digits?: number): string;
}

export interface Check {
  /** One or two sentences: an independent estimate or a limit the result must respect, with its numbers. */
  text: string;
  /** Whether the result passes it; tests/worked-examples.test.ts fails the build otherwise. */
  pass: boolean;
}

export interface WorkedExample {
  /** The calculator page, `/<category>/<slug>`; it must have a schema. */
  href: string;
  /** The scenario as a short noun phrase: "Green DPSS laser on an open optical table". */
  title: string;
  /** Who is doing what and why, in one or two sentences. The input values are listed from `inputs`, not repeated. */
  scenario: string;
  /** The inputs the example sets, by URL key in the page's units; the rest keep the page's defaults. */
  inputs: Record<string, number | string>;
  /** The outputs shown as the result, in order: a key, or [key, significant figures] (1 for a whole number). */
  results: readonly (string | readonly [key: string, digits: number])[];
  /** The working, one formula or decision per step, in words with the numbers filled in from the run. */
  steps(c: ExampleContext): string[];
  check(c: ExampleContext): Check;
}

export const defineExample = (example: WorkedExample) => example;
