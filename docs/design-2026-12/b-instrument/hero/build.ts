/**
 * Builds hero.js for b-instrument/home-with-hero.html: the site's real hero art, unchanged in geometry and logic,
 * with only its colours and glow radii mapped to direction B. Also writes branches.js, the three hero branches as
 * the registry defines them.
 *
 * Usage (from the repository root): npx tsx docs/design-2026-12/b-instrument/hero/build.ts
 *
 * The colour map below is the spec for doing the same restyle in src/ later: every colour of the art and what it
 * becomes. The grating fan, the detector pads and the bay-01 rainbow are a real spectrum, so they keep their colours.
 */
import { build, type Plugin } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { heroBranches } from "../../../../src/lib/home-categories";

const here = dirname(fileURLToPath(import.meta.url));
const ART = "photonic-chip-art.tsx";

/** Accent and neutral colours chosen by hand. Rack tokens are in ../rack.css. */
const EXPLICIT: Record<string, string> = {
  // cyan and sky: light, so phosphor
  "#00f2ff": "#7dff9b",
  "#38bdf8": "#5fe383",
  "#7dd3fc": "#a8f5bb",
  "#bae6fd": "#cdf7d6",
  "#67e8f9": "#9dffb3",
  "#0284c7": "#1f8a45",
  "#082f49": "#14301c",
  // purple, violet and indigo outside the spectrum
  "#a78bfa": "#7dff9b", // MZI arm gradient
  "#9333ea": "#3fbf62", // MZI arm gradient
  "#a855f7": "#3fbf62", // Gaussian caustic, far end
  "#7e22ce": "#145a2a", // sensor heat map
  "#ddd6fe": "#e9ffee", // MZI hot core
  "#c4b5fd": "#c9f7d3", // MZI hot core
  "#7c3aed": "#8a8478", // phase-shifter electrodes: metal traces, not light
  // amber status LEDs: B's LEDs are phosphor when on
  "#ffbe2e": "#7dff9b",
  // photon packets and hot cores
  "#ffffff": "#f4fff6",
  // slate greys to the rack's warm greys
  "#e2e8f0": "#e4dfd4",
  "#cbd5e1": "#d6d0c4",
  "#94a3b8": "#b8b2a6",
  "#64748b": "#7d776c",
  "#475569": "#5a554c",
  "#334155": "#3d3a34",
  // label badges
  "#0b0f17": "#1c1b19",
};

/** Glow radii: the four Gaussian glows become a slight phosphor bloom. */
const BLOOM: [string, string][] = [
  ['stdDeviation="9" result="blur1"', 'stdDeviation="2.4" result="blur1"'],
  ['stdDeviation="3.5" result="blur2"', 'stdDeviation="1" result="blur2"'],
  ['stdDeviation="14" result="blur1"', 'stdDeviation="3.6" result="blur1"'],
  ['stdDeviation="5" result="blur2"', 'stdDeviation="1.4" result="blur2"'],
  ['stdDeviation="5" result="glow"', 'stdDeviation="1.6" result="glow"'],
];

/**
 * Fix, not restyle: the input beam's glow filter is sized to the group's bounding box, which has zero height for a
 * straight horizontal line, so the site's input beam (x 0–622) does not render at all. Sizing the two beam glows to
 * the viewBox draws it. The same one-line change is needed in src/.
 */
const FIXES: [string, string][] = [
  ['<filter id="cyanOuterGlow" x="-40%" y="-40%" width="180%" height="180%">', '<filter id="cyanOuterGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">'],
  ['<filter id="cyanIntenseGlow" x="-60%" y="-60%" width="220%" height="220%">', '<filter id="cyanIntenseGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="1600" height="900">'],
];

/**
 * Light that follows the beam. On the site the MZI arms, the caustic's far end, the Airy spot and the etalon hotspot
 * are fixed violet and cyan whatever λ is; here they take the beam's colour, so the light on the chip is one colour.
 */
const BEAM: [RegExp, string][] = [
  [/stopColor="#a78bfa"/, "stopColor={beamTheme.glow}"],
  [/stopColor="#9333ea"/, "stopColor={beamTheme.deep}"],
  [/offset="92%" stopColor="#38bdf8"/, 'offset="92%" stopColor={beamTheme.glow}'],
  [/stopColor="#ddd6fe"/, "stopColor={beamTheme.core}"],
  [/stopColor="#c4b5fd"/, "stopColor={beamTheme.core}"],
  [/stopColor="#a855f7"/, "stopColor={beamTheme.deep}"],
  [/fill="#00f2ff"/g, "fill={beamTheme.glow}"],
];

/** Regions that are a spectrum: left as they are. */
const SPECTRUM = [/rainbowColors: \[[^\]]*\]/, /const rainbow = \[[^\]]*\]/, /const stops = \[[\s\S]*?\];/];

function hsl(hexColour: string): [number, number, number] {
  const n = parseInt(hexColour.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
}

/** Navy and slate darks become warm graphite of the same lightness. */
function mapColour(c: string): string {
  const lower = c.toLowerCase();
  if (EXPLICIT[lower]) return EXPLICIT[lower];
  const [h, s, l] = hsl(lower);
  if (lower === "#000000") return lower;
  if (h >= 190 && h <= 260) return fromHsl(38, Math.min(s, 0.09), l);
  throw new Error(`No B colour for ${c}`);
}

export function restyle(source: string): { code: string; map: Record<string, string> } {
  const kept: string[] = [];
  let code = source;
  for (const re of SPECTRUM) {
    code = code.replace(re, (m) => {
      kept.push(m);
      return `__SPECTRUM_${kept.length - 1}__`;
    });
  }
  for (const [re, to] of BEAM) {
    if (!re.test(code)) throw new Error(`Beam colour not found: ${re}`);
    re.lastIndex = 0;
    code = code.replace(re, to);
  }
  const used: Record<string, string> = {};
  code = code.replace(/#[0-9a-fA-F]{6}\b/g, (c) => (used[c.toLowerCase()] = mapColour(c)));
  for (const [from, to] of [...BLOOM, ...FIXES]) {
    if (!code.includes(from)) throw new Error(`Glow filter not found: ${from}`);
    code = code.replace(from, to);
  }
  code = code.replace(/__SPECTRUM_(\d+)__/g, (_, i: string) => kept[Number(i)]);
  return { code, map: used };
}

const restylePlugin: Plugin = {
  name: "b-restyle",
  setup(b) {
    b.onLoad({ filter: /photonic-chip-art\.tsx$/ }, (args) => {
      const { code, map } = restyle(readFileSync(args.path, "utf8"));
      writeFileSync(join(here, "colour-map.json"), JSON.stringify(map, null, 2) + "\n");
      return { contents: code, loader: "tsx" };
    });
  },
};

async function main() {
  await build({
    entryPoints: [join(here, "entry.tsx")],
    outfile: join(here, "hero.js"),
    bundle: true,
    minify: true,
    format: "iife",
    target: "es2019",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    banner: { js: `/* eslint-disable */\n/* Built by build.ts from src/components/home/${ART} (recoloured) and src/lib/hero-optics.ts. Includes React and React DOM (MIT). */` },
    legalComments: "none",
    plugins: [restylePlugin],
  });
  writeFileSync(
    join(here, "branches.js"),
    `/* The three hero branches from src/lib/home-categories.ts (heroBranches). Written by build.ts. */\nwindow.HERO_BRANCHES = ${JSON.stringify(heroBranches, null, 2)};\n`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
