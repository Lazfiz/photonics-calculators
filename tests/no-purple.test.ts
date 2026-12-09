import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Design direction B has no purple: series take the scope palette (src/components/chart-colors.ts), states the
// phosphor and signal tokens. The class sweep missed 117 purple hex colours handed to the charts; this keeps them out.
// It flags any hex or rgb() colour whose hue lies in the indigo–violet–purple–fuchsia band, and Tailwind's
// indigo/violet/purple/fuchsia classes, anywhere in src/.

// The home page's chip art draws the visible spectrum (spectrometer pads, dispersed rays); its short-wavelength end is
// violet because 400–450 nm light is. That is a wavelength's true colour, the one exception chart-colors.ts allows.
const ALLOWED = new Set(["src/components/home/photonic-chip-art.tsx"]);

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

/** Hue in degrees of a #rgb / #rrggbb or r, g, b colour, or undefined for a grey (max − min channel < 0.15). */
function hue(r: number, g: number, b: number): number | undefined {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const d = max - Math.min(R, G, B);
  if (d < 0.15) return undefined;
  const h = 60 * (max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4);
  return h < 0 ? h + 360 : h;
}

// Tailwind indigo-400 (#818cf8) sits at 235°, fuchsia-500 (#d946ef) at 292°; pink (#ec4899, 330°) and sky blue
// (#38bdf8, 199°) stay out.
const purple = (h: number | undefined) => h !== undefined && h >= 232 && h <= 320;

function purplesIn(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const hex = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    if (purple(hue(r, g, b))) found.push(m[0]);
  }
  for (const m of text.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi)) {
    if (purple(hue(+m[1], +m[2], +m[3]))) found.push(m[0]);
  }
  for (const m of text.matchAll(/\b[\w:-]*-(?:indigo|violet|purple|fuchsia)-\d{2,3}\b/g)) found.push(m[0]);
  return found;
}

test("the purple check catches the old chart colours and passes the scope palette", () => {
  for (const c of ["#a78bfa", "#C084FC", "#8b5cf6", "#a855f7", "#818cf8", "#6366f1", "#4f46e5", "#e879f9", "#d946ef", "#a8f"]) {
    assert.deepEqual(purplesIn(`color: "${c}"`), [c], c);
  }
  assert.equal(purplesIn("rgba(167, 139, 250, 0.4)").length, 1);
  assert.deepEqual(purplesIn('className="text-violet-400 hover:bg-purple-500/20"'), ["text-violet-400", "hover:bg-purple-500"]);
  // The scope palette and tokens, pink and sky blue, greys
  const fine = "#38b05c #4a9fe8 #b8921c #d95f55 #26a6b0 #c77a4a #ff6b1a #7dff9b #e4dfd4 #070d09 #ec4899 #38bdf8 #9ca3af #333";
  assert.deepEqual(purplesIn(fine), []);
});

test("no purple, violet, indigo or fuchsia colours in src/", () => {
  const hits = files("src")
    .filter((f) => /\.(tsx?|css|m?js)$/.test(f) && !ALLOWED.has(f.replaceAll("\\", "/")))
    .flatMap((f) => purplesIn(readFileSync(f, "utf8")).map((c) => `${f}: ${c}`));
  assert.deepEqual(hits, [], "map each to the scope palette in src/components/chart-colors.ts by what it shows");
});
