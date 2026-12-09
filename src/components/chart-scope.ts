/**
 * The scope look applied to a whole chart: the data and layout a page hands ChartPanel, with every old-palette colour
 * replaced by the job it does there (chart-colors.ts). Backgrounds become the screen, grid and zero lines the
 * graticule, axis lines the dim green, font colours the legend greys, and data colours the series palette. Colours
 * outside the old palette stay, above all the true colours of wavelengths. No scanlines or glow on charts (rule 6).
 * Loaded with the chart code, after hydration: it isn't in the pages' initial JS.
 */

import { SCOPE, SERIES, familyOf, seriesColor, seriesColors } from "./chart-colors";

type Role = "paper" | "plot" | "grid" | "axis" | "text" | "series";

function roleOf(path: string[]): Role {
  const key = path[path.length - 1] ?? "";
  const parent = path[path.length - 2] ?? "";
  if (key === "paper_bgcolor") return "paper";
  if (/bgcolor$/i.test(key)) return "plot"; // the plot area, a legend or a hover label: the screen
  if (/^(gridcolor|zerolinecolor|bordercolor)$/i.test(key)) return "grid";
  if (/^(linecolor|tickcolor)$/i.test(key)) return "axis";
  if (key === "color" && /font$/i.test(parent)) return "text";
  return "series";
}

/** "#rrggbb" or "#rgb" with alpha 1, or an rgb()/rgba() colour split into its hex and alpha. */
function split(color: string): { hex: string; a: number } | null {
  const c = color.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) return { hex: c, a: 1 };
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(c);
  if (!m) return null;
  const hex = `#${[m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, "0")).join("")}`;
  return { hex, a: m[4] === undefined ? 1 : +m[4] };
}

function withAlpha(hex: string, a: number): string {
  if (a >= 1) return hex;
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `rgba(${n(1)},${n(3)},${n(5)},${a})`;
}

/** One colour in its role. Colours outside the old palette, and ones this can't read, are left as they are. */
export function scopeColor(color: string, role: Role): string {
  const parts = split(color);
  const family = parts && parts.a > 0 ? familyOf(parts.hex) : undefined;
  if (!parts || !family) return color;
  const grey = family === "dark" || family === "mid" || family === "light";
  if (role === "paper") return "transparent"; // the chart's card shows through
  if (role === "plot") return withAlpha(SCOPE.screen, parts.a);
  if (grey && role === "grid") return withAlpha(SCOPE.grid, parts.a);
  if (grey && role === "axis") return withAlpha(SCOPE.axis, parts.a);
  if (grey && role === "text") return family === "light" ? SCOPE.title : SCOPE.text;
  return withAlpha(seriesColor(parts.hex), parts.a);
}

const SKIP = new Set(["colorscale", "colorbar", "x", "y", "z", "text", "customdata", "hovertemplate"]);

function walk(value: unknown, path: string[]): unknown {
  const key = path[path.length - 1] ?? "";
  // Plotly 3 reads a title only as { text }; a plain string (the pages' axis titles) would draw no title at all.
  if (typeof value === "string" && key === "title") return { text: value };
  if (typeof value === "string") return /color$/i.test(key) ? scopeColor(value, roleOf(path)) : value;
  if (Array.isArray(value)) {
    // marker.color as a list of colours, one per point
    if (/color$/i.test(key)) return value.map((v) => (typeof v === "string" ? scopeColor(v, "series") : v));
    return value.map((v, i) => walk(v, [...path, String(i)]));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = SKIP.has(k) ? v : walk(v, [...path, k]);
    return out;
  }
  return value;
}

/** The colours SimpleChart gives traces that name none (chart-axes PALETTE), in the same order. */
const DEFAULT_ORDER = ["#60a5fa", "#f97316", "#10b981", "#c77a4a", "#ef4444", "#06b6d4", "#eab308", "#ec4899"];
const FIELDS = new Set(["heatmap", "contour", "surface", "histogram2d", "histogram2dcontour"]);

/**
 * A chart's data and layout in the scope colours. A trace that names no colour gets the scope colour of the one it
 * would have drawn in; a chart whose only visible trace is blue or green draws it in phosphor.
 */
export function scopeChart(data: Record<string, unknown>[], layout: Record<string, unknown> = {}) {
  const traces = (data ?? []).map((t, i) => {
    const out = walk(t, []) as Record<string, unknown>;
    const line = out.line as Record<string, unknown> | undefined;
    const marker = out.marker as Record<string, unknown> | undefined;
    if (line?.color || marker?.color || FIELDS.has(String(t.type))) return out;
    const color = seriesColor(DEFAULT_ORDER[i % DEFAULT_ORDER.length]);
    const mode = typeof t.mode === "string" ? t.mode : "";
    return mode.includes("lines") || !mode ? { ...out, line: { ...line, color } } : { ...out, marker: { ...marker, color } };
  });
  // Old colours of one family share a scope colour; give a later series the next free one (seriesColors).
  const sources = (data ?? []).map((t, i) => {
    if (FIELDS.has(String(t.type))) return undefined;
    const c = (t.line as { color?: unknown } | undefined)?.color ?? (t.marker as { color?: unknown } | undefined)?.color;
    return typeof c === "string" ? c : c === undefined ? DEFAULT_ORDER[i % DEFAULT_ORDER.length] : undefined;
  });
  const listed = sources.filter((c): c is string => c !== undefined);
  const distinct = seriesColors(listed);
  sources.forEach((source, i) => {
    if (source === undefined) return;
    const target = distinct[listed.indexOf(source)];
    const mapped = seriesColor(source);
    if (target === mapped) return;
    for (const part of ["line", "marker"] as const) {
      const o = traces[i][part] as Record<string, unknown> | undefined;
      if (o?.color === mapped) traces[i] = { ...traces[i], [part]: { ...o, color: target } };
    }
  });
  const shown = traces.filter((t) => t.visible !== false && t.showlegend !== false);
  const only = shown.length === 1 ? (shown[0].line as { color?: string } | undefined) : undefined;
  if (only && (only.color === SERIES.blue || only.color === SERIES.green)) only.color = SCOPE.trace;
  return { data: traces, layout: walk(layout, []) as Record<string, unknown> };
}
