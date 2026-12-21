// The launcher's no-model baseline: the site search picks the calculator, plain code reads the numbers and units out
// of the question and fills the page's inputs through its URL query (the keys `useURLState` reads). No model, no API
// key, no network. It is the bar a model has to beat: `npx tsx scripts/launcher/score.ts` scores it on
// `scripts/launcher/questions.json`. `fillInputs` also reads the inputs for the Jev launcher (jev.ts), which only picks
// the page. Server-side only: the launcher preview's API route imports it, no client component does.
import { rankCalculators } from "../mcp/tools";
import { T0_CELSIUS } from "../physics/constants";
import { findSchema } from "../schemas";
import type { CalculatorSchema, ChoiceSpec, InputSpec } from "../schemas/types";

/** A unit as the question or a schema writes it: its dimension and its size in that dimension's base unit. */
interface Unit {
  dim: string;
  factor: number;
  /** Added after scaling (°C to K). */
  offset?: number;
}

// [spellings, dimension, factor]. Spellings are matched case-sensitively first (mW is not MW), then, for the ones
// marked "ci", in any case ("NM", "Khz", "mw" typed in a hurry).
const UNIT_TABLE: [string[], string, number, ("ci" | "")?][] = [
  [["pm"], "length", 1e-12],
  [["nm", "nanometer", "nanometers", "nanometre", "nanometres"], "length", 1e-9, "ci"],
  [["µm", "um", "micron", "microns", "micrometer", "micrometers"], "length", 1e-6, "ci"],
  [["mm", "millimeter", "millimeters"], "length", 1e-3, "ci"],
  [["cm", "centimeter", "centimeters"], "length", 1e-2, "ci"],
  [["dm"], "length", 0.1],
  [["m", "meter", "meters", "metre", "metres"], "length", 1],
  [["km", "kilometer", "kilometers"], "length", 1e3, "ci"],
  [["nW"], "power", 1e-9],
  [["µW", "uW"], "power", 1e-6],
  [["mW", "mw", "milliwatt", "milliwatts"], "power", 1e-3],
  [["W", "w", "watt", "watts"], "power", 1],
  [["kW", "kw", "kilowatt", "kilowatts"], "power", 1e3],
  [["MW", "megawatt", "megawatts"], "power", 1e6],
  [["GW"], "power", 1e9],
  [["fJ"], "energy", 1e-15],
  [["pJ"], "energy", 1e-12],
  [["nJ"], "energy", 1e-9, "ci"],
  [["µJ", "uJ"], "energy", 1e-6, "ci"],
  [["mJ", "mj", "millijoule", "millijoules"], "energy", 1e-3],
  [["J", "joule", "joules"], "energy", 1],
  [["fs", "femtosecond", "femtoseconds"], "time", 1e-15, "ci"],
  [["ps", "picosecond", "picoseconds"], "time", 1e-12, "ci"],
  [["ns", "nanosecond", "nanoseconds"], "time", 1e-9, "ci"],
  [["µs", "us", "microsecond", "microseconds"], "time", 1e-6, "ci"],
  [["ms", "millisecond", "milliseconds"], "time", 1e-3, "ci"],
  [["s", "sec", "second", "seconds"], "time", 1],
  [["h", "hour", "hours"], "time", 3600],
  [["Hz", "hz"], "frequency", 1],
  [["kHz", "khz"], "frequency", 1e3],
  [["MHz", "mhz"], "frequency", 1e6],
  [["GHz", "ghz"], "frequency", 1e9],
  [["THz", "thz"], "frequency", 1e12],
  [["Mcps"], "rate", 1e6],
  [["cps", "counts/s"], "rate", 1],
  [["µrad", "urad"], "angle", 1e-6, "ci"],
  [["mrad"], "angle", 1e-3, "ci"],
  [["rad"], "angle", 1, "ci"],
  [["°", "deg", "degree", "degrees"], "angle", Math.PI / 180, "ci"],
  [["dBm", "dbm"], "dBm", 1, "ci"],
  [["dB", "db"], "dB", 1, "ci"],
  [["dB/km", "db/km"], "dB/km", 1, "ci"],
  [["%", "percent"], "%", 1, "ci"],
  [["K", "kelvin"], "temperature", 1],
  [["°C", "C", "degC", "celsius"], "temperature", 1, ""],
  [["cm⁻¹", "cm-1", "/cm", "1/cm", "cm^-1"], "wavenumber", 100, "ci"],
  [["lines/mm", "l/mm", "gr/mm", "grooves/mm", "lines per mm", "lp/mm"], "lines", 1e3, "ci"],
  [["ps/(nm·km)", "ps/nm/km", "ps/(nm km)", "ps/nm·km", "ps/nm-km", "ps/(nm*km)"], "dispersion", 1e-6, "ci"],
  [["ps/√km", "ps/sqrt(km)", "ps/km^0.5", "ps/rtkm"], "pmd", 1, "ci"],
  [["Gb/s", "gbps", "Gbit/s"], "bitrate", 1e9, "ci"],
  [["Mb/s", "Mbps", "Mbit/s"], "bitrate", 1e6],
  [["pA"], "current", 1e-12],
  [["nA"], "current", 1e-9],
  [["µA", "uA"], "current", 1e-6],
  [["mA"], "current", 1e-3],
  [["A", "amp", "amps"], "current", 1],
  [["mV"], "voltage", 1e-3],
  [["V", "volt", "volts"], "voltage", 1],
  [["Ω", "ohm", "ohms"], "resistance", 1, "ci"],
  [["kΩ", "kohm", "kohms"], "resistance", 1e3, "ci"],
  [["MΩ", "Mohm"], "resistance", 1e6],
  [["fF"], "capacitance", 1e-15],
  [["pF"], "capacitance", 1e-12, "ci"],
  [["nF"], "capacitance", 1e-9],
  [["A/W"], "responsivity", 1, "ci"],
  [["mA/W"], "responsivity", 1e-3],
  [["W/cm²", "W/cm2", "W/cm^2"], "irradiance", 1e4, "ci"],
  [["mW/cm²", "mW/cm2"], "irradiance", 10],
  [["kW/cm²", "kW/cm2"], "irradiance", 1e7],
  [["MW/cm²", "MW/cm2"], "irradiance", 1e10],
  [["GW/cm²", "GW/cm2"], "irradiance", 1e13],
  [["W/m²", "W/m2"], "irradiance", 1],
  [["J/cm²", "J/cm2", "J/cm^2"], "fluence", 1e4, "ci"],
  [["mJ/cm²", "mJ/cm2"], "fluence", 10],
  [["J/m²", "J/m2"], "fluence", 1],
  [["mol/L", "M", "molar"], "concentration", 1],
  [["mM"], "concentration", 1e-3],
  [["µM", "uM"], "concentration", 1e-6],
  [["nM"], "concentration", 1e-9],
  [["mm²", "mm2", "mm^2"], "area", 1e-6, "ci"],
  [["µm²", "um2", "µm2", "um^2"], "area", 1e-12, "ci"],
  [["cm²", "cm2"], "area", 1e-4],
  [["e⁻", "e-", "electrons", "e"], "electrons", 1],
  [["e⁻/s", "e-/s", "e/s", "electrons/s"], "electron rate", 1],
  [["photons"], "photons", 1],
  [["×", "x", "X"], "times", 1],
  [["eV"], "photon energy", 1],
  [["ppm/K", "ppm/°C", "×10⁻⁶/K", "1e-6/K"], "expansion", 1],
  [["/K", "1/K", "/°C", "1/°C"], "expansion", 1e6],
  [["m^(−2/3)", "m^-2/3", "m⁻²ᐟ³"], "structure constant", 1],
];

/** NFKC with ASCII minus signs, so "cm⁻¹", "cm−1" and "cm-1" are one spelling. */
const plain = (text: string) => text.normalize("NFKC").replace(/−/g, "-").replace(/⁄|ᐟ/g, "/");

const UNITS = new Map<string, Unit>();
const UNITS_CI = new Map<string, Unit>();
for (const [spellings, dim, factor, ci] of UNIT_TABLE) {
  for (const s of spellings) {
    const key = plain(s);
    const unit = s === "°C" || s === "C" || s === "degC" || s === "celsius" ? { dim, factor, offset: T0_CELSIUS } : { dim, factor };
    UNITS.set(key, unit);
    if (ci === "ci") UNITS_CI.set(key.toLowerCase(), unit);
  }
}

/** The longest unit the text starts with, and its length there: exact spelling before any-case. */
function readUnit(rest: string, spaced: boolean): { unit: Unit; length: number } | undefined {
  for (const { spelling, pattern } of SPELLINGS) {
    const typed = pattern.exec(rest)?.[0];
    if (typed === undefined) continue;
    const unit = pattern.ignoreCase ? UNITS_CI.get(spelling) : UNITS.get(spelling);
    // A unit ends the word: "5 W" but not "5 Watt…" read as "W", "2 m" but not "2 mirrors".
    if (!unit || /^[\p{L}\p{N}]/u.test(rest.slice(typed.length))) continue;
    // "e", "x", "h" and "M" only right after the number ("100e", "10x", "1M"), never as the next word.
    if (/^(e|x|X|h|M)$/.test(spelling) && spaced) continue;
    return { unit, length: typed.length };
  }
  return undefined;
}

/** What is left of a unit the table doesn't list: an exponent ("m" of "m^-3") or another unit ("pm/V", "MHz·km"). */
function compoundTail(after: string): number {
  const exponent = /^\^\s*\(?[-+]?\d+(?:[./]\d+)?\)?/.exec(after)?.[0].length ?? 0;
  const second = /^[/·*](?=\p{L})/u.test(after.slice(exponent)) ? readUnit(after.slice(exponent + 1), false) : undefined;
  return exponent + (second ? second.length + 1 : 0);
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** Each spelling as a pattern, longest first; an exponent may be typed with a caret ("cm^-1", "W/cm^2"). */
const SPELLINGS = [
  ...[...UNITS.keys()].map((spelling) => ({ spelling, flags: "u" })),
  ...[...UNITS_CI.keys()].map((spelling) => ({ spelling, flags: "iu" })),
]
  .sort((a, b) => b.spelling.length - a.spelling.length)
  .map(({ spelling, flags }) => ({
    spelling,
    pattern: new RegExp(`^${escape(spelling).replace(/(?<=\p{L})(?=-?\d)/gu, "\\^?")}`, flags),
  }));

/** A schema input's unit, read with the same table ("e⁻ rms" is "e⁻"). Undefined for a unit the table doesn't know. */
export function inputUnit(unit: string): Unit | undefined {
  const u = plain(unit).replace(/\s+rms$/, "").trim();
  return UNITS.get(u) ?? UNITS_CI.get(u.toLowerCase());
}

/** A number found in the question, with its unit (if any) and the words around it. */
export interface Quantity {
  value: number;
  unit?: Unit;
  /** The unit as typed. */
  unitText?: string;
  /** Up to three words before and two after, lower case, for matching to input labels. */
  context: string[];
  /** How much each context word counts: the word right after the unit most ("1.2 mrad divergence"), then the one right
   * before ("NA 0.25"), less the further ones. */
  weights: number[];
  /** Position in the question. */
  index: number;
}

// A number may carry a power of ten as people and this site write it: "1e-14", "1.2 × 10^3", "1x10^-14", "×10-14". A
// bare power is a number too ("Cn² of 10^-14"). "2 × 100" and "2 x 10 mm" are two numbers, not a power.
const POWER = String.raw`(?:e|\s*[×x*·]\s*10\s*\^\s*|\s*×\s*10(?=[-+]))[-+]?\d+`;
const NUMBER = new RegExp(String.raw`(?<![\w.])[-+]?(?:10\s*\^\s*[-+]?\d+|(?:\d{1,3}(?:,\d{3})+|\d+)(?:[.,]\d+)?(?:${POWER})?)`, "gi");

/** The question with its superscript powers of ten written out ("10⁻¹⁴" as "10^-14") before NFKC flattens them. */
const readable = (question: string) =>
  plain(question.replace(/(?<=(?<!\d)10\s?)[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (power) => `^${power}`));

function toNumber(text: string): number {
  const power = /^([-+]?)10\s*\^\s*([-+]?\d+)$/.exec(text);
  if (power) return Number(`${power[1]}1e${power[2]}`);
  let t = text.replace(/\s*[×x*·]\s*10\s*\^?\s*/i, "e");
  if (/^[-+]?\d{1,3}(?:,\d{3})+(?![\d,])/.test(t)) t = t.replace(/,/g, "");
  else t = t.replace(",", ".");
  return Number(t);
}

const CLAUSE = /[,;]|\band\b/;

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}²]+/u).filter(Boolean);

/** The words around a number and their weights: three before (0.5, 1, 1.5 nearest), two after (2, 0.5). */
function around(before: string, after: string): { context: string[]; weights: number[] } {
  const b = words(before).slice(-3);
  const a = words(after).slice(0, 2);
  return { context: [...b, ...a], weights: [...[0.5, 1, 1.5].slice(3 - b.length), ...[2, 0.5].slice(0, a.length)] };
}

/**
 * The numbers of a question with their units: "5 W", "532nm", "1.2 mrad", "-28 dBm", "0.2 dB/km", "1e-14", "f/2.8"
 * (an f-number), "λ/10" (a wavefront error in waves). A number with no unit keeps its neighbouring words, which is
 * how "NA 0.25" or "n = 1.5" find their inputs.
 */
export function parseQuantities(question: string): Quantity[] {
  const q = readable(question);
  const out: Quantity[] = [];
  // Each number with its unit. A digit inside a unit ("cm-1", "W/cm^2", "m^-2/3") is not the next number.
  const matches: { text: string; index: number; space: string; unit?: Unit; unitText?: string; end: number }[] = [];
  for (const m of q.matchAll(NUMBER)) {
    const index = m.index ?? 0;
    if (index < (matches.at(-1)?.end ?? 0)) continue;
    const from = index + m[0].length;
    const space = /^\s*/.exec(q.slice(from))![0];
    const rest = q.slice(from + space.length);
    const read = readUnit(rest, space.length > 0);
    const tail = read ? compoundTail(rest.slice(read.length)) : 0;
    const length = (read?.length ?? 0) + tail;
    matches.push({
      text: m[0], index, space, end: from + space.length + length,
      // "30 pm/V" is not a length: a compound the table doesn't list fits no input.
      ...(read ? { unit: tail > 0 ? { dim: "other", factor: 1 } : read.unit, unitText: rest.slice(0, length) } : {}),
    });
  }
  matches.forEach((m, k) => {
    const { index, unit, unitText } = m;
    const value = toNumber(m.text);
    if (!Number.isFinite(value)) return;
    const start = k > 0 ? matches[k - 1].index + matches[k - 1].text.length : 0;
    const end = k + 1 < matches.length ? matches[k + 1].index : q.length;
    // A number's words stop at the neighbouring numbers and at a comma, semicolon or "and": in "2 mm beam, 633 nm",
    // "beam" is not the wavelength's.
    const before = q.slice(start, index).split(CLAUSE).pop() ?? "";
    // "f/2.8", "f/#4": an f-number; "λ/10": a fraction of a wave
    if (/\bf\s*\/\s*#?\s*$/i.test(before)) {
      out.push({ value, context: ["f", "number"], weights: [1, 1], index });
      return;
    }
    if (/(?:λ|lambda)\s*\/\s*$/i.test(before)) {
      out.push({ value: 1 / value, unitText: "waves", unit: { dim: "waves", factor: 1 }, ...around(before, ""), index });
      return;
    }
    const after = q.slice(Math.min(m.end, end), end).split(CLAUSE)[0];
    out.push({ value, unit, unitText, ...around(before, after), index });
  });
  return out;
}

// Short words people type for a quantity, spelt out as the input labels say it.
const ALIASES: Record<string, string[]> = {
  na: ["numerical", "aperture", "na"],
  n: ["index", "n"],
  neff: ["effective", "index"],
  index: ["index", "n"],
  r: ["reflectance", "reflectivity", "r"],
  reflectivity: ["reflectance", "reflectivity"],
  reflectance: ["reflectance", "reflectivity"],
  qe: ["quantum", "efficiency"],
  m2: ["m²", "m2", "quality"],
  "m²": ["m²", "m2", "quality"],
  divergence: ["divergence", "angle"],
  waist: ["waist", "radius"],
  spot: ["diameter", "spot", "beam"],
  beam: ["beam", "diameter"],
  diameter: ["diameter", "dia"],
  radius: ["radius"],
  long: ["length"],
  length: ["length", "long"],
  cavity: ["cavity", "spacing", "length"],
  spacing: ["spacing", "length", "distance"],
  thick: ["thickness", "gap"],
  thickness: ["thickness", "gap"],
  etalon: ["gap", "thickness"],
  pulse: ["pulse"],
  pulses: ["pulse"],
  rep: ["repetition", "rate"],
  bandwidth: ["bandwidth"],
  dark: ["dark"],
  read: ["read"],
  noise: ["noise"],
  well: ["well"],
  pixel: ["pixel"],
  pixels: ["pixel"],
  focal: ["focal"],
  lens: ["focal", "lens"],
  slit: ["slit"],
  pinhole: ["pinhole"],
  offset: ["offset"],
  bend: ["bend"],
  range: ["range", "distance"],
  distance: ["distance", "range"],
  visibility: ["visibility"],
  receiver: ["rx", "receiver", "aperture"],
  rx: ["rx", "receiver", "aperture"],
  tx: ["tx", "transmitter"],
  pairs: ["pairs"],
  order: ["order"],
  temperature: ["temperature"],
  x: ["magnification"],
  objective: ["objective", "magnification", "na"],
  sensor: ["sensor"],
  path: ["path"],
  cn2: ["cn²"],
};

function labelWords(input: InputSpec | ChoiceSpec): Set<string> {
  const key = input.key.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return new Set([...words(input.label), ...words(key)]);
}

/** Label words found near the number, each weighted by its place and counted once per form ("receiver" → RX aperture). */
function contextScore(q: Quantity, input: InputSpec): number {
  const label = labelWords(input);
  let score = 0;
  q.context.forEach((word, k) => {
    const forms = ALIASES[word] ?? [word];
    score += q.weights[k] * forms.filter((form) => label.has(form)).length;
  });
  return score;
}

/** Option values that are also everyday words ("in" is indium, "be" beryllium): they count only as "off state". */
const EVERYDAY = new Set(["in", "be", "on", "off", "no", "yes", "one", "both"]);

const FRACTION_LABEL = /reflect|transmi|efficien|fill factor|quantum|qe\b|fraction/i;

/** The page value of a quantity for one input, or undefined when the units don't fit or it is out of range. */
function pageValue(q: Quantity, input: InputSpec): number | undefined {
  const target = inputUnit(input.unit);
  let value: number | undefined;
  if (q.unit && target && q.unit.dim === target.dim) {
    value = (q.value * q.unit.factor + (q.unit.offset ?? 0) - (target.offset ?? 0)) / target.factor;
  } else if (q.unit?.dim === "%" && input.unit === "" && FRACTION_LABEL.test(input.label)) {
    value = q.value / 100;
  } else if (q.unit?.dim === "times" && (input.unit === "" || input.unit === "×") && /magnif/i.test(input.label)) {
    value = q.value;
  } else if (!q.unit && (input.unit === "" || !target || target.dim === "structure constant" || (input.unit === "nm" && /wavelength|λ/i.test(input.label)))) {
    value = q.value;
  }
  if (value === undefined || !Number.isFinite(value)) return undefined;
  value = +value.toPrecision(12);
  return value >= input.min && value <= input.max ? value : undefined;
}

/**
 * The inputs of one calculator read from the question. Each number goes to at most one input and each input takes at
 * most one number: the pairs with the most label words near the number go first, then a number with a unit goes to the
 * first free input of its dimension. A bare number needs at least one label word ("NA 0.25"); a wavelength-sized length
 * prefers a wavelength input.
 */
export function fillInputs(schema: CalculatorSchema, question: string): Record<string, number | string> {
  const quantities = parseQuantities(question);
  const pairs: { qi: number; ii: number; score: number; value: number }[] = [];
  quantities.forEach((q, qi) => {
    schema.inputs.forEach((input, ii) => {
      const value = pageValue(q, input);
      if (value === undefined) return;
      let score = contextScore(q, input);
      const isWavelength = /wavelength|λ/i.test(input.label);
      // "at 1550", "1064": a bare number the size of a wavelength in nm is read as one when nothing else claims it.
      const bareWavelength = !q.unit && isWavelength && input.unit === "nm" && q.value >= 190 && q.value <= 12000;
      if (!q.unit && score === 0 && !bareWavelength) return;
      if (bareWavelength) score += 0.25;
      // A wavelength-sized length in nm or µm leans to a wavelength input, below any label word next to it.
      const metres = q.unit?.dim === "length" ? q.value * q.unit.factor : NaN;
      if (isWavelength && metres >= 150e-9 && metres <= 20e-6 && q.unit!.factor <= 1e-6) score += 0.5;
      pairs.push({ qi, ii, score, value });
    });
  });
  pairs.sort((a, b) => b.score - a.score || a.qi - b.qi || a.ii - b.ii);
  const usedQ = new Set<number>();
  const usedI = new Set<number>();
  const filled: Record<string, number | string> = {};
  for (const p of pairs) {
    if (usedQ.has(p.qi) || usedI.has(p.ii)) continue;
    usedQ.add(p.qi);
    usedI.add(p.ii);
    filled[schema.inputs[p.ii].key] = p.value;
  }
  // Choices: an option value typed in the question ("OM3", "quartz", "fwhm", "pv").
  const typed = new Set(words(question));
  for (const choice of schema.choices ?? []) {
    const hit = choice.options.find((o) => {
      const value = o.value.toLowerCase();
      if (EVERYDAY.has(value)) return new RegExp(`\\b${value}[- ]state\\b`, "i").test(question);
      return value.length >= 2 && typed.has(value);
    });
    if (hit) filled[choice.key] = hit.value;
  }
  return filled;
}

export interface LaunchResult {
  /** Best first; at most 3 `<category>/<slug>`. Empty when the baseline says no calculator fits. */
  candidates: string[];
  /** The top candidate's inputs, by URL key, in the page's units. */
  inputs: Record<string, number | string>;
  /** The page with those inputs in its query, as a shared link would carry them. */
  url: string | null;
}

/**
 * The baseline's answer to a question: the site search's top three pages, and the first one's inputs. It says "no
 * calculator" when the search finds nothing, or when its best page matches under `declineBelow` of the query's
 * words. The default 0 declines only when the search finds nothing, as the site search shows its closest pages; 0.5
 * declines more of the questions no calculator answers but also more that one does; 1 whenever no page has every word.
 */
export function launch(question: string, declineBelow = 0): LaunchResult {
  const ranked = rankCalculators(question, 3);
  const top = ranked.results[0];
  if (!top || (ranked.closest && top.matched < ranked.terms * declineBelow)) return { candidates: [], inputs: {}, url: null };
  const candidates = ranked.results.map((r) => r.item.href.replace(/^\//, ""));
  const schema = findSchema(top.item.href);
  const inputs = schema ? fillInputs(schema, question) : {};
  const query = new URLSearchParams(Object.entries(inputs).map(([k, v]) => [k, String(v)])).toString();
  return { candidates, inputs, url: `${top.item.href}${query ? `?${query}` : ""}` };
}
