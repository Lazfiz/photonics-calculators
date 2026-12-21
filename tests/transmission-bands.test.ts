import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import TransmissionBands from "../src/components/transmission-bands";

// The redesign's colour sweep left the caption naming the old marker colour, and the selected material's bands in the
// screen colour, near-black on a near-black track (docs/audit/review-2026-12.md, R1 and R2).

const css = readFileSync("src/app/globals.css", "utf8");
const token = (name: string) => {
  const hex = new RegExp(`--color-${name}: #([0-9a-f]{6})`).exec(css)?.[1];
  assert.ok(hex, `no colour ${name}`);
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const html = renderToStaticMarkup(createElement(TransmissionBands, {
  rows: [{ key: "a", name: "A", bands: [[0.2, 2]], selected: true }, { key: "b", name: "B", bands: [[0.5, 5]] }], markerUm: 1.55,
}));

test("transmission bands: the caption names the marker's colour", () => {
  const marker = /w-px bg-([a-z0-9-]+)/.exec(html)![1];
  const [r, g, b] = token(marker);
  assert.ok(g > r && g > b, `${marker} is not green`);
  assert.match(html, /the green line marks 1\.55 µm/);
});

test("transmission bands: every band stands out from its track, the selected one included", () => {
  const track = /flex-1 rounded bg-([a-z0-9-]+)/.exec(html)![1];
  const bands = [...html.matchAll(/rounded-sm bg-([a-z0-9-]+)/g)].map((m) => m[1]);
  assert.equal(bands.length, 2);
  for (const band of bands) assert.ok(contrast(band, track) >= 3, `${band} on ${track}: ${contrast(band, track).toFixed(2)}:1`);
});
