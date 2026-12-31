// A link can hold a value its page can't use: text for a number, a number outside the limits, a menu value that doesn't
// exist. The page then uses something else, and says so above the calculator (src/components/link-problems.tsx).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";

import { Children, createElement, isValidElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import * as urlState from "../src/hooks/use-url-state";
import { linkProblems, type LinkField } from "../src/lib/link-fields";
import { parseParam } from "../src/lib/url-state-store";
import { schemas } from "../src/schemas";
import { linkFields } from "../src/schemas/link-fields";

const requireModule = createRequire(join(process.cwd(), "tests/link-problems.test.ts"));

const FIELDS: LinkField[] = [
  { key: "wavelength", label: "Wavelength", unit: "nm", default: 532, min: 200, max: 2000 },
  { key: "density", label: "Density (0 = the material's preset)", unit: "", default: 0, min: 0, max: 30 },
  { key: "mode", label: "Mode", unit: "", default: "fwhm", allowed: ["fwhm", "slit"], defaultLabel: "Line width" },
  { key: "plotted", label: "Materials on the charts", unit: "", default: "Be,Si", names: ["Be", "Si", "Au"] },
  { key: "delays", label: "Delays", unit: "", default: "1,2" },
];
/** The messages for a link, when the page's fields hold `settled` after they have loaded. */
function messages(search: string, settled: Record<string, string> = {}): string[] {
  const link = new URLSearchParams(search);
  return linkProblems(FIELDS, search, (key) => settled[key] ?? link.get(key)).map((problem) => problem.text);
}

test("a link the page can use as it is gives no message", () => {
  assert.deepEqual(messages(""), []);
  assert.deepEqual(messages("?wavelength=1064&density=2.5&mode=slit&plotted=Au,Be&delays=5&utm_source=x"), []);
  assert.deepEqual(messages("?wavelength=2e3&plotted="), []);
});

test("each value the page can't use is named, with what it uses instead", () => {
  assert.deepEqual(messages("?wavelength=abc"), ["Wavelength: the link says “abc”, which is not a number. The page uses its default, 532 nm."]);
  assert.deepEqual(messages("?wavelength="), ["Wavelength: the link gives no value. The page uses its default, 532 nm."]);
  assert.deepEqual(messages("?wavelength=99999&density=-1"), [
    "Wavelength: the link says 99999 nm, which is outside the limits. The page uses 2000 nm.",
    "Density: the link says -1, which is outside the limits. The page uses 0.",
  ]);
  assert.deepEqual(messages("?mode=nonsense"), ["Mode: the link says “nonsense”, which is not one of the choices. The page uses its default, Line width."]);
  assert.deepEqual(messages("?plotted=Be,Xx"), ["Materials on the charts: the page does not know “Xx” from the link and leaves it out."]);
  assert.match(messages(`?mode=${"x".repeat(500)}`)[0], /“x{40}…”/);
});

test("a field with a narrower limit than its schema is reported with the value it settled on", () => {
  assert.deepEqual(messages("?wavelength=1500", { wavelength: "1100" }), ["Wavelength: the link says 1500 nm, which is outside the limits. The page uses 1100 nm."]);
});

test("a menu value that doesn't exist gives the default, and other text is kept", () => {
  assert.equal(parseParam("nonsense", "a", { allowed: ["a", "b"] }), "a");
  assert.equal(parseParam("b", "a", { allowed: ["a", "b"] }), "b");
  assert.equal(parseParam("1,2,3", "1,2"), "1,2,3");
});

// The page's menus and buttons may write only values the link check accepts; any other would jump back to the default.
test("every value a page's menus and buttons can write is one of its schema's options", () => {
  type Props = { onClick?: (event: object) => void; onChange?: (event: object) => void; disabled?: boolean; children?: ReactNode; type?: string; "aria-label"?: string };
  const controls: (() => void)[] = [];
  /** The values of the options inside a select. */
  const optionValues = (children: ReactNode): string[] => Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value?: unknown; children?: ReactNode }>(child)) return [];
    if (child.type === "option") return [String(child.props.value ?? child.props.children)];
    return optionValues(child.props.children);
  });
  const see = (type: unknown, props: Props | null) => {
    // A chart's two download buttons need a browser, and write no field.
    if (type === "button" && props?.onClick && !props.disabled && !props["aria-label"]?.startsWith("Download chart")) controls.push(() => props.onClick!({ preventDefault() {} }));
    if (type === "input" && props?.onChange && (props.type === "checkbox" || props.type === "radio")) {
      const value = (props as { value?: unknown }).value;
      for (const checked of [true, false]) controls.push(() => props.onChange!({ target: { checked, value }, currentTarget: { checked, value } }));
    }
    if (type === "select" && props?.onChange) {
      for (const value of optionValues(props.children)) controls.push(() => props.onChange!({ target: { value }, currentTarget: { value } }));
    }
  };
  const runtime = requireModule("react/jsx-runtime") as Record<string, (type: unknown, props: Props, key?: string) => unknown>;
  for (const name of ["jsx", "jsxs"]) {
    const original = runtime[name];
    runtime[name] = (type, props, key) => { see(type, props); return original(type, props, key); };
  }

  let start: Record<string, number | string> = {};
  let write: (key: string, value: unknown) => void = () => {};
  const hook = requireModule.resolve("../src/hooks/use-url-state.ts");
  requireModule.cache[hook]!.exports = {
    ...urlState,
    __esModule: true,
    useURLState: (key: string, initial: number | string) => {
      const value = start[key] ?? initial;
      return [value, (next: unknown) => write(key, typeof next === "function" ? next(value) : next)];
    },
  };

  const problems = new Set<string>();
  const written = new Set<string>();
  let menus = 0;
  for (const { href, inputs, choices = [] } of schemas) {
    const allowed = new Map(linkFields(href).flatMap((field) => (field.allowed ? [[field.key, field.allowed] as const] : [])));
    if (allowed.size === 0) continue;
    menus += allowed.size;
    write = (key, value) => {
      written.add(`${href} ${key}`);
      if (allowed.has(key) && !allowed.get(key)!.includes(String(value))) problems.add(`${href} ${key}: ${String(value)}`);
    };
    const Page = (requireModule(`../src/app${href}/page-client.tsx`) as { default: ComponentType }).default;
    // As it opens, with every number at its highest (a menu for a fourth dye shows with four dyes), and with each option.
    const starts = [{}, Object.fromEntries(inputs.map((input) => [input.key, input.max])), ...choices.flatMap((choice) => (allowed.has(choice.key) ? choice.options.map((option) => ({ [choice.key]: option.value })) : []))];
    for (start of starts) {
      controls.length = 0;
      renderToStaticMarkup(createElement(Page));
      for (const control of [...controls]) control();
    }
    for (const key of allowed.keys()) if (!written.has(`${href} ${key}`)) problems.add(`${href} ${key}: no control of the page writes it`);
  }
  assert.ok(menus > 180, `only ${menus} menus`);
  assert.deepEqual([...problems], []);
});
