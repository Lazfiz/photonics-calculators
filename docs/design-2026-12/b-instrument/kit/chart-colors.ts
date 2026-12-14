// Copied from Lazfiz/photonics-calculators, src/components/chart-colors.ts at commit 900ff83 (redesign B), verbatim
// below this note. Reference for chart colours; the parts an app needs are SCOPE, SEQUENTIAL and SERIES. The
// calculators' Plotly mapping table at the end is not needed elsewhere.
/**
 * The oscilloscope colours of the charts (design direction B) and the table that maps the old Tailwind chart colours
 * onto them. Small on purpose: SimpleLineChart and the chart frames import it into the pages' initial JS; the walk over
 * a whole Plotly layout (chart-scope.ts) loads with the chart code, after hydration.
 */

export const SCOPE = {
  screen: "#070d09",
  grid: "#1d3826",
  axis: "#3f6b4c",
  text: "#b8b2a6",
  title: "#e4dfd4",
  /** a chart's only trace: the phosphor */
  trace: "#7dff9b",
} as const;

/**
 * The one sequential scale, for heatmaps of a magnitude: screen black through dim green to the phosphor, one hue with
 * lightness rising evenly (OKLab L 0.15, 0.47, 0.71, 0.90), so zero reads as a dark screen. It replaces Viridis and
 * Inferno, whose dark ends are purple. Diverging maps (two-dimensional spectroscopy) keep their two poles.
 */
export const SEQUENTIAL: [number, string][] = [[0, SCOPE.screen], [0.35, "#1f6b35"], [0.7, "#3fbf62"], [1, SCOPE.trace]];

/**
 * Series colours by hue family, so "the blue curve" and "the red curve" stay blue and red. In the order green, blue,
 * yellow, red, teal, copper they pass the dataviz palette validator against the screen colour as adjacent pairs
 * (lightness band, chroma, normal-vision ΔE ≥ 15.4, contrast ≥ 3:1), with a CVD warning (red and yellow ΔE 6.2 for
 * deutan, so the charts keep their legends). Red and copper, and teal and blue, are too close to share a chart:
 * seriesColors keeps them apart. Orange is the
 * warning colour, for a limit or a hazard only: a chart sets it on purpose (the laser-safety charts' limit lines), and
 * the old oranges, which were plain series, become copper. Indigo goes to blue; violet, purple and fuchsia to copper.
 */
export const SERIES = {
  green: "#38b05c",
  blue: "#4a9fe8",
  yellow: "#b8921c",
  red: "#d95f55",
  teal: "#26a6b0",
  copper: "#c77a4a",
  orange: "#ff6b1a",
} as const;

/** The old palette by family. Any colour not listed is deliberate (a wavelength's true colour, say) and is kept. */
const FAMILIES: Record<Exclude<keyof typeof SERIES, "orange"> | "dark" | "mid" | "light", string> = {
  blue: "93c5fd 60a5fa 3b82f6 2563eb 1d4ed8 38bdf8 0ea5e9 818cf8 6366f1 4f46e5",
  teal: "22d3ee 06b6d4 14b8a6",
  green: "4ade80 22c55e 34d399 10b981 a3e635 84cc16",
  yellow: "facc15 eab308 fbbf24 f59e0b",
  red: "fca5a5 f87171 ef4444 b91c1c fb7185 f43f5e f472b6 ec4899",
  copper: "fdba74 fb923c f97316 a78bfa 8b5cf6 c084fc a855f7 e879f9 d946ef",
  // Tailwind's greys, by lightness
  dark: "030712 111827 1f2937 374151 333333 333 000000 000",
  mid: "4b5563 6b7280 9ca3af",
  light: "cbd5e1 d1d5db e5e7eb f3f4f6 f9fafb cccccc ccc ffffff fff",
};

export type Family = keyof typeof FAMILIES;

const FAMILY_OF = new Map<string, Family>(
  (Object.keys(FAMILIES) as Family[]).flatMap((f) => FAMILIES[f].split(" ").map((h) => [`#${h}`, f] as const)),
);

/** The family of an old-palette hex colour (any case), or undefined for any other colour. */
export const familyOf = (hex: string): Family | undefined => FAMILY_OF.get(hex.trim().toLowerCase());

/** A colour as a data series: an old-palette colour in its scope colour; greys become the graticule or legend greys. */
export function seriesColor(color: string): string {
  const f = familyOf(color);
  if (!f) return color;
  return f === "dark" ? SCOPE.axis : f === "mid" ? SCOPE.text : f === "light" ? SCOPE.title : SERIES[f];
}

// The six series colours, then the phosphor and the legend white for a seventh and eighth series.
const SPARE: string[] = [SERIES.green, SERIES.blue, SERIES.yellow, SERIES.red, SERIES.teal, SERIES.copper, SCOPE.trace, SCOPE.title];
// Pairs the validator can't tell apart in one chart (normal-vision ΔE 7.1 and 9.7).
const CLASH = new Map<string, string>([
  [SERIES.red, SERIES.copper], [SERIES.copper, SERIES.red], [SERIES.teal, SERIES.blue], [SERIES.blue, SERIES.teal],
]);
const taken = (color: string, used: Set<string>) => used.has(color) || used.has(CLASH.get(color) ?? "");

/**
 * One chart's series colours, in order. Two old colours of one family (orange and violet both become copper, red and
 * pink both red), or of two families too close to share a chart, would draw two series alike, so one of them takes the
 * first series colour still free. Green, blue, yellow and red keep theirs, since captions name them ("the red curve");
 * teal and copper, which stand in for cyan, orange and violet, give way first.
 */
export function seriesColors(sources: string[]): string[] {
  const keys = sources.map((s) => s.trim().toLowerCase());
  const unique = [...new Set(keys)];
  const color = new Map(unique.map((k) => [k, seriesColor(k)] as const));
  const used = new Set<string>();
  const yielding = (c: string) => c === SERIES.teal || c === SERIES.copper;
  const settle = (k: string) => {
    let c = color.get(k)!;
    if (SPARE.includes(c) && taken(c, used)) c = SPARE.find((x) => !taken(x, used)) ?? c;
    color.set(k, c);
    used.add(c);
  };
  for (const k of unique) if (!yielding(color.get(k)!)) settle(k);
  for (const k of unique) if (yielding(color.get(k)!)) settle(k);
  return keys.map((k) => color.get(k)!);
}
