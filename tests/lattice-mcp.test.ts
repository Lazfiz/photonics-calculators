// Lattice's MCP server at /lattice/mcp (lattice-sim docs/mcp-route.md; owner decisions A3, A4, B16): the route file
// against the vendored bundle in vendor/lattice-mcp, Request in and Response out, as Next calls it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { GET, OPTIONS, POST, dynamic, maxDuration, runtime } from "../src/app/lattice/mcp/route";

const URL_LATTICE = "https://photonicscalculators.com/lattice/mcp";
const VENDOR = join(process.cwd(), "vendor", "lattice-mcp");

let nextIp = 1;
/** A fresh address per call: the bundle's rate limiters live in the module. */
async function rpc(method: string, params?: Record<string, unknown>) {
  const res = await POST(new Request(URL_LATTICE, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${nextIp++ % 250}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: 3, method, ...(params ? { params } : {}) }),
  }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.jsonrpc, "2.0");
  assert.equal(body.id, 3);
  return body;
}

async function call(name: string, args: Record<string, unknown>) {
  const { result } = await rpc("tools/call", { name, arguments: args });
  return result as { content: { type: string; text: string }[]; structuredContent: Record<string, unknown>; isError?: boolean };
}

test("Lattice MCP: the vendored bundle matches its manifest", () => {
  const manifest = JSON.parse(readFileSync(join(VENDOR, "MANIFEST.json"), "utf8")) as { commit: string; files: Record<string, string> };
  assert.match(manifest.commit, /^[0-9a-f]{40}$/);
  assert.deepEqual(Object.keys(manifest.files).sort(), ["lattice-mcp-worker.mjs", "lattice-mcp.mjs", "lattice_kernel_bg.wasm"]);
  for (const [file, sha] of Object.entries(manifest.files)) {
    assert.equal(createHash("sha256").update(readFileSync(join(VENDOR, file))).digest("hex"), sha, file);
  }
});

test("Lattice MCP: Node runtime with 60 s; initialize and tools/list round trip; GET 405, OPTIONS 204", async () => {
  assert.equal(runtime, "nodejs");
  assert.equal(maxDuration, 60);
  assert.equal(dynamic, "force-dynamic");
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
  assert.equal(init.result.serverInfo.name, "lattice");
  assert.equal(init.result.protocolVersion, "2025-06-18");
  const names = ((await rpc("tools/list")).result.tools as { name: string }[]).map((t) => t.name);
  assert.equal(names.length, 18);
  for (const name of ["bands", "gap_map", "design_crystal", "sheet_bands", "sheet_resonances", "defect_modes", "edge_modes", "slab_transmission", "list_measurements", "get_validation_report", "report_problem"]) assert.ok(names.includes(name), name);
  const { experiments } = (await call("list_measurements", {})).structuredContent as { experiments: { id: string; doi: string; comparisons: number }[] };
  assert.equal(experiments.length, 11);
  assert.ok(experiments.every((e) => e.doi.startsWith("10.") && e.comparisons > 0), "each experiment names its paper and holds rows");
  assert.equal((await GET(new Request(URL_LATTICE))).status, 405);
  assert.equal((await OPTIONS(new Request(URL_LATTICE, { method: "OPTIONS" }))).status, 204);
});

test("Lattice MCP: bands on the WASM kernel gives the Joannopoulos rod-lattice TM values (SPEC §3.1)", async () => {
  // The same call and values as lattice-sim's apps/mcp/test/route.test.ts: TM band 1 at X and M, to 5 digits.
  const result = await call("bands", {
    lattice: "square", radius_over_a: 0.2, eps_in: 8.9, eps_out: 1,
    plane_wave_order: 7, polarisation: "TM", n_bands: 2, k_points: [[0.5, 0], [0.5, 0.5]],
  });
  assert.notEqual(result.isError, true, result.content[0].text);
  assert.equal(result.structuredContent.kernel, "wasm");
  const tm = (result.structuredContent.bands_a_over_lambda as { TM: number[][] }).TM;
  assert.deepEqual(tm.map((row) => row[0]), [0.27472, 0.32242]);
});

test("Lattice MCP: slab_transmission takes cut GK on hexagonal rows (lattice-sim v1.2)", async () => {
  // The same call and values as lattice-sim's apps/mcp/test/tools.test.ts: 8 hexagonal rows of rods cut along Γ–K,
  // opaque inside the band the plane-wave solver marks forbidden.
  const slab = ((await rpc("tools/list")).result.tools as { name: string; inputSchema: { properties: Record<string, { enum?: string[] }> } }[])
    .find((t) => t.name === "slab_transmission");
  assert.deepEqual(slab?.inputSchema.properties.cut.enum, ["GM", "GK"]);
  const result = await call("slab_transmission", {
    lattice: "hex", cut: "GK", radius_over_a: 0.2, eps_in: 8.9, eps_out: 1,
    omega_min_a_over_lambda: 0.37, omega_max_a_over_lambda: 0.42, omega_points: 8,
  });
  assert.notEqual(result.isError, true, result.content[0].text);
  assert.equal((result.structuredContent.request as { cut?: string }).cut, "GK");
  const spectrum = (result.structuredContent.spectra as { T: number[]; pwe_forbidden_a_over_lambda: number[][] }[])[0];
  assert.ok(spectrum.T.every((t) => t < 1e-3), JSON.stringify(spectrum.T));
  assert.deepEqual(spectrum.pwe_forbidden_a_over_lambda, [[0.37, 0.42]]);
});

test("Lattice MCP: defect_modes finds the missing-rod mode and the missing-row mode, and refuses a waveguide over 7 cells", async () => {
  // The same calls and values as lattice-sim's apps/mcp/test/tools.test.ts: one monopole at 0.3757 in the TM gap of
  // rods of epsilon 12, r = 0.2 a.
  const crystal = { lattice: "square", radius_over_a: 0.2, eps_in: 12, eps_out: 1 };
  const result = await call("defect_modes", { ...crystal, cells: 5 });
  assert.notEqual(result.isError, true, result.content[0].text);
  const modes = result.structuredContent.modes as { omega_a_over_lambda: number; angular_order: number }[];
  assert.equal(modes.length, 1);
  assert.ok(Math.abs(modes[0].omega_a_over_lambda - 0.3757) < 2e-4, String(modes[0].omega_a_over_lambda));
  assert.equal(modes[0].angular_order, 0);
  // A missing row in rods of epsilon 11.56, r = 0.18 a: the guided mode starts at 0.312 (Mekis et al., Phys. Rev. Lett.
  // 77, 3787 (1996), as quoted by the missing-row-waveguide preset). One solve gave 0.3114, the mean of two gives 0.3119.
  const guide = await call("defect_modes", { ...crystal, radius_over_a: 0.18, eps_in: 11.56, defect: "waveguide", cells: 7 });
  assert.notEqual(guide.isError, true, guide.content[0].text);
  const start = (guide.structuredContent.guided as { omega_a_over_lambda: number[] }[])[0].omega_a_over_lambda;
  assert.equal(start.length, 1);
  assert.ok(Math.abs(start[0] - 0.312) < 2e-4, String(start[0]));
  const over = await call("defect_modes", { ...crystal, defect: "waveguide", cells: 9 });
  assert.equal(over.isError, true);
  assert.match(over.content[0].text, /^Refused: .*at most 7 for a waveguide/);
});

test("Lattice MCP: bands and slab_transmission take a honeycomb of rods, and a tool that knows round rods only refuses it", async () => {
  // The complete gap of GaAs rods on the honeycomb (Cassagne et al., Phys. Rev. B 53, 7134 (1996)): middle at d/λ = 0.36,
  // d = a/√3 being the distance of neighbours, and 11.7 % wide when converged (lattice-sim SPEC §3.13; the paper prints 0.37 and 10 %).
  const honeycomb = { lattice: "hex", radius_over_a: 0.203346, eps_in: 13.6, eps_out: 1, in_each_cell: "honeycomb" };
  const result = await call("bands", { ...honeycomb, points_per_segment: 8 });
  assert.notEqual(result.isError, true, result.content[0].text);
  const [gap] = result.structuredContent.complete_gaps as { bottom_a_over_lambda: number; top_a_over_lambda: number; gap_midgap_percent: number }[];
  assert.ok(Math.abs((gap.bottom_a_over_lambda + gap.top_a_over_lambda) / 2 / Math.sqrt(3) - 0.36) < 1e-3, JSON.stringify(gap));
  assert.ok(Math.abs(gap.gap_midgap_percent - 11.7) < 0.1, JSON.stringify(gap));
  const slab = await call("slab_transmission", { ...honeycomb, rows: 4, omega_points: 12 });
  assert.notEqual(slab.isError, true, slab.content[0].text);
  const sheet = await call("sheet_bands", { ...honeycomb, thickness_over_a: 0.5 });
  assert.equal(sheet.isError, true);
});

test("Lattice MCP: design_crystal finds the printed widest TM gap, and also searches square rods and the honeycomb", async () => {
  // MPB's Python tutorial, "Maximizing the First TM Gap": hexagonal rods, eps 12, r = 0.176a, gap 48.6252611051049 %.
  const result = await call("design_crystal", { wavelength_m: 1.55e-6, eps_material: 12, polarisation: "TM" });
  assert.notEqual(result.isError, true, result.content[0].text);
  const crystals = result.structuredContent.crystals as { lattice: string; kind: string; radius_over_a: number; gap_midgap_percent: number; in_each_cell?: string }[];
  const [best] = crystals;
  assert.deepEqual([best.lattice, best.kind, best.in_each_cell], ["hex", "rods", undefined]);
  assert.ok(Math.abs(best.radius_over_a - 0.176) < 0.02 && Math.abs(best.gap_midgap_percent - 48.63) < 0.3, JSON.stringify(best));
  for (const shape of ["square", "honeycomb"]) assert.ok(crystals.some((c) => c.in_each_cell === shape && c.kind === "rods"), shape);
});

test("Lattice MCP: edge_modes carries TE light along the edge of two crystals of triangular holes, one curve each way", async () => {
  // The crystals of Parappurath et al., Sci. Adv. 6, eaaw4137 (2020), 250 nm triangles on circles of 291 and 243 nm, a = 800 nm, in two
  // dimensions with permittivity 7.93 (lattice-sim SPEC §3.17). Five rows and few waves, for speed: the published run is slower.
  const result = await call("edge_modes", { in_each_cell: "triangles", radius_over_a: 0.15625, eps_in: 1, eps_out: 7.93, circle_radius_over_a: 0.36375,
    other_circle_radius_over_a: 0.30375, rows: 5, plane_wave_order: 4 });
  assert.notEqual(result.isError, true, result.content[0].text);
  const { request, band_order, edge_light } = result.structuredContent as { request: { polarisation: string }; band_order: unknown;
    edge_light: { k_2pi_over_a: number; group_velocity_over_c: number[] }[] };
  assert.equal(request.polarisation, "TE");
  assert.deepEqual(band_order, { crystal: "topological", other_crystal: "ordinary" });
  const speeds = edge_light.find((p) => p.k_2pi_over_a === 0.02)!.group_velocity_over_c;
  assert.deepEqual(speeds.map(Math.sign), [-1, 1], "one curve each way");
});

test("Lattice MCP: slab_transmission in TE uses curved slices unless asked for the staircase, and edge_modes takes a sheet", async () => {
  // Round rods at a resonance: 16 curved slices agree with 32, the staircase does not (lattice-sim SPEC §3.19).
  const rods = { radius_over_a: 0.2, eps_in: 12, eps_out: 1, polarisation: "TE", rows: 4, omega_min_a_over_lambda: 0.5, omega_max_a_over_lambda: 0.55, omega_points: 8 };
  const run = async (more: Record<string, unknown>) => {
    const result = await call("slab_transmission", { ...rods, ...more });
    assert.notEqual(result.isError, true, result.content[0].text);
    return result.structuredContent as { request: { surface: string }; spectra: { T: number[] }[] };
  };
  const [curved, fine, stairs] = [await run({}), await run({ slices_per_row: 32 }), await run({ surface: "stairs" })];
  assert.deepEqual([curved.request.surface, stairs.request.surface], ["curved", "stairs"]);
  const apart = (a: typeof fine) => Math.max(...a.spectra[0].T.map((t, i) => Math.abs(t - fine.spectra[0].T[i])));
  assert.ok(apart(curved) < 0.1 && apart(stairs) > 0.5, `${apart(curved)}, ${apart(stairs)}`);
  const thick = await call("edge_modes", { in_each_cell: "triangles", radius_over_a: 0.15625, eps_in: 1, eps_out: 12.1104, circle_radius_over_a: 0.36375,
    other_circle_radius_over_a: 0.30375, thickness_over_a: 0.275, rows: 5, plane_wave_order: 2 });
  assert.notEqual(thick.isError, true, thick.content[0].text);
  assert.equal((thick.structuredContent.request as { thickness_over_a: number }).thickness_over_a, 0.275);
});

test("Lattice MCP: defect_modes takes TE light: W1, a row of holes left out of a silicon sheet", async () => {
  // MPB in three dimensions puts the end of the even curve at a/λ = 0.2651 (lattice-sim SPEC §3.20).
  const w1 = { lattice: "hex", radius_over_a: 0.3, eps_in: 1, eps_out: 12.1, defect: "waveguide", defect_radius_over_a: 0, polarisation: "TE", thickness_over_a: 0.55, cells: 5 };
  const result = await call("defect_modes", w1);
  assert.notEqual(result.isError, true, result.content[0].text);
  const { curves } = result.structuredContent as { curves: { about_the_row: string; k_2pi_over_a: number[]; omega_a_over_lambda: number[] }[] };
  const even = curves.find((c) => c.about_the_row === "even")!;
  assert.equal(even.k_2pi_over_a.at(-1), 0.5);
  assert.ok(Math.abs(even.omega_a_over_lambda.at(-1)! / 0.2651 - 1) < 3e-3, String(even.omega_a_over_lambda.at(-1)));
  const misspelt = await call("defect_modes", { ...w1, polarisation: undefined, thickness_over_a: undefined, polarization: "TE" });
  assert.equal(misspelt.isError, true, "an argument it does not have is refused, not ignored");
});

/** Runs `fn` with the Resend env set and `fetch` replaced; returns the bodies posted to it. */
async function withResend(fn: () => Promise<void>) {
  const saved = { fetch: globalThis.fetch, key: process.env.RESEND_API_KEY, to: process.env.REPORT_TO_EMAIL };
  const sent: Record<string, unknown>[] = [];
  process.env.RESEND_API_KEY = "re_test";
  process.env.REPORT_TO_EMAIL = "owner@example.org";
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string));
    return new Response("{}", { status: 200 });
  }) as typeof fetch;
  try {
    await fn();
  } finally {
    globalThis.fetch = saved.fetch;
    if (saved.key === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = saved.key;
    if (saved.to === undefined) delete process.env.REPORT_TO_EMAIL;
    else process.env.REPORT_TO_EMAIL = saved.to;
  }
  return sent;
}

test("Lattice MCP report_problem: emails through the site's sender, source lattice-mcp", async () => {
  const sent = await withResend(async () => {
    const result = await call("report_problem", {
      tool: "bands",
      message: "A test report from photonics-calculators' Lattice route test.",
      permalink: "https://lattice.photonicscalculators.com/?s=abc",
    });
    assert.notEqual(result.isError, true, result.content[0].text);
    assert.equal(result.structuredContent.sent, true);
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].subject, "Problem report (Lattice MCP): /lattice/mcp");
  assert.deepEqual(sent[0].to, ["owner@example.org"]);
  assert.match(sent[0].text as string, /^Page: https:\/\/photonicscalculators\.com\/lattice\/mcp\?s=abc\nSource: lattice-mcp\n/);
  assert.match(sent[0].text as string, /Lattice MCP, tool bands:\nA test report/);
});
