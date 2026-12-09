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
 * Series colours by hue family, so "the blue curve" stays blue. Green, blue, yellow and pink pass every check of the
 * dataviz palette validator against the screen colour as adjacent pairs (lightness band, chroma, CVD ΔE ≥ 11.5,
 * normal-vision ΔE ≥ 19.3, contrast ≥ 3:1); teal and copper are the fifth and sixth, with a CVD warning. Orange is the
 * warning colour, for a limit or a hazard only: a chart sets it on purpose (the laser-safety charts' limit lines), and
 * the old oranges, which were plain series, become copper. Indigo goes to blue; violet, purple and fuchsia to copper.
 */
export const SERIES = {
  green: "#38b05c",
  blue: "#4a9fe8",
  yellow: "#b8921c",
  pink: "#d9668a",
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
  pink: "fca5a5 f87171 ef4444 b91c1c fb7185 f43f5e f472b6 ec4899",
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
const SPARE: string[] = [SERIES.green, SERIES.blue, SERIES.yellow, SERIES.pink, SERIES.teal, SERIES.copper, SCOPE.trace, SCOPE.title];

/**
 * One chart's series colours, in order. Two old colours of the same family (orange and violet both become copper, red
 * and pink both pink) would draw two series alike, so a later one takes the first series colour still free.
 */
export function seriesColors(sources: string[]): string[] {
  const bySource = new Map<string, string>();
  const used = new Set<string>();
  return sources.map((source) => {
    const key = source.trim().toLowerCase();
    const known = bySource.get(key);
    if (known) return known;
    let color = seriesColor(source);
    if (used.has(color) && SPARE.includes(color)) color = SPARE.find((c) => !used.has(c)) ?? color;
    bySource.set(key, color);
    used.add(color);
    return color;
  });
}
