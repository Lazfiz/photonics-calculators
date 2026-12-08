import test from "node:test";
import assert from "node:assert/strict";

import {
  CAVITY_DEFAULTS, editCavityLink, resolveCavityLink, type CavityKey, type LegacyKey,
} from "../src/lib/cavity-legacy-link";
import { currentQuery, parseParam, readParam, writeParam } from "../src/lib/url-state-store";

// Bug hunt 2026-12: on an old cavity-stability link (?L=200) the page could not take 1550 nm, 150 mm or R = 100 mm.
// Setting a new key to its default removes it from the URL, and the old link's value (or 1064 nm) came back. These
// drive the real URL store as the page does (useURLState reads parseParam(readParam(…)) and writes writeParam).
const PATH = "/wave-optics/cavity-mode-spacing";

function stubWindow(query: string) {
  const location = new URL(`${PATH}${query}`, "https://example.test");
  const history = {
    state: null,
    replaceState(_s: unknown, _t: string, url: string) { location.href = new URL(url, location.href).href; },
  };
  Object.assign(globalThis, { window: { location, history } });
}

const defaults: Record<CavityKey | LegacyKey, number> = { ...CAVITY_DEFAULTS, L: NaN, r1: NaN, r2: NaN };
const read = () => {
  const v = (k: CavityKey | LegacyKey) => parseParam(readParam(PATH, k), defaults[k]);
  return resolveCavityLink(
    { cavityLength: v("cavityLength"), R1: v("R1"), R2: v("R2"), wavelength: v("wavelength") }, { L: v("L"), r1: v("r1"), r2: v("r2") },
  );
};
const write = (k: CavityKey | LegacyKey, value: number) => writeParam(PATH, k, String(value), String(defaults[k]));
const edit = (key: CavityKey, value: number) => editCavityLink(write, read(), key, value);

test("old cavity-stability link: its values show, and the first edit keeps them while any value can be set", async () => {
  stubWindow("?L=200");
  // The old page's values: L = 200 mm, its default radii 1000 mm, its fixed 1064 nm.
  assert.deepEqual(read(), { inputs: { cavityLength: 200, R1: 1000, R2: 1000, wavelength: 1064 }, oldLink: true });
  edit("wavelength", 1550);
  assert.deepEqual(read().inputs, { cavityLength: 200, R1: 1000, R2: 1000, wavelength: 1550 }, "1550 nm (the new default) sticks");
  edit("cavityLength", 150);
  edit("R1", 100);
  assert.deepEqual(read().inputs, { cavityLength: 150, R1: 100, R2: 1000, wavelength: 1550 }, "150 mm and 100 mm stick");
  assert.equal(read().oldLink, false);
  assert.equal(currentQuery(PATH), "R2=1000", "the old keys are gone; only the non-default value is left");
  await new Promise((resolve) => setTimeout(resolve, 150)); // the store's 100 ms flush to the address bar
  assert.equal((globalThis as unknown as { window: { location: URL } }).window.location.search, "?R2=1000");
  assert.deepEqual(read().inputs, { cavityLength: 150, R1: 100, R2: 1000, wavelength: 1550 }, "after a reload");
});

test("new links are untouched by the old-link handling", () => {
  stubWindow("?cavityLength=300");
  assert.deepEqual(read(), { inputs: { cavityLength: 300, R1: 100, R2: 100, wavelength: 1550 }, oldLink: false });
  edit("R2", 50);
  assert.equal(currentQuery(PATH), "cavityLength=300&R2=50");
});
