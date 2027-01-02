// Continuum's MCP server at /continuum/mcp (continuum-sim docs/mcp-route.md; owner decisions A3, A4, A6): the route
// file against the vendored bundle in vendor/continuum-mcp, Request in and Response out, as Next calls it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { GET, OPTIONS, POST, dynamic, maxDuration, runtime } from "../src/app/continuum/mcp/route";

const URL_CONTINUUM = "https://photonicscalculators.com/continuum/mcp";
const VENDOR = join(process.cwd(), "vendor", "continuum-mcp");

let nextIp = 1;
/** A fresh address per call: the bundle's rate limiter lives in the module. */
async function rpc(method: string, params?: Record<string, unknown>) {
  const res = await POST(new Request(URL_CONTINUUM, {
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

test("Continuum MCP: the vendored bundle matches its manifest", () => {
  const manifest = JSON.parse(readFileSync(join(VENDOR, "MANIFEST.json"), "utf8")) as {
    commit: string; dirty: boolean; files: Record<string, { bytes: number; sha256: string }>;
  };
  assert.match(manifest.commit, /^[0-9a-f]{40}$/);
  assert.equal(manifest.dirty, false);
  assert.deepEqual(Object.keys(manifest.files).sort(), ["continuum-mcp.mjs", "continuum_kernel_bg.wasm", "worker.mjs"]);
  for (const [file, { bytes, sha256 }] of Object.entries(manifest.files)) {
    assert.equal(statSync(join(VENDOR, file)).size, bytes, file);
    assert.equal(createHash("sha256").update(readFileSync(join(VENDOR, file))).digest("hex"), sha256, file);
  }
});

test("Continuum MCP: Node runtime with 60 s; initialize and tools/list round trip; GET 405, OPTIONS 204", async () => {
  assert.equal(runtime, "nodejs");
  assert.equal(maxDuration, 60);
  assert.equal(dynamic, "force-dynamic");
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } });
  assert.equal(init.result.serverInfo.name, "continuum");
  assert.equal(init.result.protocolVersion, "2025-06-18");
  const names = ((await rpc("tools/list")).result.tools as { name: string }[]).map((t) => t.name);
  assert.equal(names.length, 11);
  for (const name of ["run_simulation", "run_ensemble", "sweep", "get_validation_report", "report_problem"]) assert.ok(names.includes(name), name);
  assert.equal((await GET(new Request(URL_CONTINUUM))).status, 405);
  assert.equal((await OPTIONS(new Request(URL_CONTINUUM, { method: "OPTIONS" }))).status, 204);
});

test("Continuum MCP: the soliton-fission preset runs on the WASM kernel, with a permalink to the app", async () => {
  const preset = await call("get_preset", { id: "soliton-fission" });
  const run = await call("run_simulation", { request: preset.structuredContent.request, spectrum_points: 64 });
  assert.notEqual(run.isError, true, run.content[0].text);
  assert.equal(run.structuredContent.kernel, "wasm");
  assert.match(run.structuredContent.output_hash as string, /^[0-9a-f]{64}$/);
  assert.match(run.structuredContent.permalink as string, /^https:\/\/continuum\.photonicscalculators\.com\//);
});

test("Continuum MCP: SMF-28 follows Corning's datasheet formula D = (S0/4)(λ − λ0⁴/λ³), λ0 = 1314 nm, S0 = 0.092", async () => {
  const fibre = await call("get_fibre", { id: "corning-smf-28" });
  assert.notEqual(fibre.isError, true, fibre.content[0].text);
  const { dispersion_curve: curve, zero_dispersion_nm: zero } = fibre.structuredContent as {
    dispersion_curve: { wavelength_nm: number; D_ps_per_nm_km: number }[]; zero_dispersion_nm: number[];
  };
  // The record is an expansion about 1550 nm, so it is compared where that is accurate, 1500 nm and up.
  const near = curve.filter((p) => p.wavelength_nm >= 1500);
  assert.ok(near.length > 5);
  for (const { wavelength_nm: l, D_ps_per_nm_km: D } of near) {
    const datasheet = (0.092 / 4) * (l - 1314 ** 4 / l ** 3);
    assert.ok(Math.abs(D - datasheet) < 0.01, `D(${l} nm) = ${D}, datasheet formula ${datasheet}`);
  }
  // Corning gives 1304 to 1324 nm; the expansion's own zero is at 1320 nm.
  assert.equal(zero.length, 1);
  assert.ok(zero[0] > 1304 && zero[0] < 1324, `zero dispersion ${zero[0]} nm`);
});

test("Continuum MCP: a soliton stopped at the second zero of dispersion gets a usable grid, and the pulse is launched whole", async () => {
  // Continuum's own fix: the predicted band was infinite here, with a time step of 1e-10 fs or 1e14 fs.
  const request = {
    fibre: { id: "generic-silica-pcf", length_m: 0.044 },
    pulse: { shape: "sech", wavelength_m: 1550e-9, fwhm_s: 50e-15, energy_J: 651e-12 },
    numerics: { preset: "preview", frame: "centred", save_planes: 20 },
  };
  const scales = await call("analyse_scales", { request });
  assert.notEqual(scales.isError, true, scales.content[0].text);
  const grid = scales.structuredContent.suggested_grid as { dt_fs: number; within_limits: boolean };
  assert.ok(grid.dt_fs > 0.1 && grid.dt_fs < 25, `time step ${grid.dt_fs} fs`);
  assert.equal(grid.within_limits, true);
  // A grid too coarse for its pulse is refused rather than run with the wrong energy.
  const coarse = await call("run_simulation", { request: {
    fibre: { id: "corning-smf-28", length_m: 10 },
    pulse: { shape: "sech", wavelength_m: 1550e-9, fwhm_s: 37e-15, energy_J: 100e-12 },
    numerics: { preset: "preview", frame: "centred", save_planes: 20 },
  } });
  assert.equal(coarse.isError, true, "a step too long for a 37 fs pulse");
});

test("Continuum MCP: analyse_scales says beforehand what run_simulation refuses, and a weak pulse gets no Raman shift", async () => {
  const request = (length_m: number) => ({
    fibre: { id: "corning-smf-28", length_m },
    pulse: { shape: "sech", wavelength_m: 1550e-9, fwhm_s: 37e-15, energy_J: 100e-12 },
    numerics: { preset: "preview", frame: "auto", save_planes: 2 },
  });
  const gridOf = async (length_m: number) => (await call("analyse_scales", { request: request(length_m) })).structuredContent
    .suggested_grid as { window_ps: number; warnings: string[]; reasons: string[]; refused_because: string | null };
  // N = 0.24: too weak for a soliton. A shift "to 0 nm" was predicted here, with a window of 3225 ps.
  const weak = await gridOf(10);
  assert.match(weak.reasons[0], /No soliton: the pulse disperses/);
  assert.ok(weak.window_ps < 250, `window ${weak.window_ps} ps`);
  // Over 100 m the Preview step is far longer than the pulse: the reason given is the run's own.
  const long = await gridOf(100);
  const run = await call("run_simulation", { request: request(100) });
  assert.equal(run.isError, true);
  assert.equal(long.refused_because, run.content[0].text);
  assert.ok(long.warnings.some((w) => /cannot resolve a 37\.0 fs pulse/.test(w)), long.warnings.join(" "));
  // Over 0.5 m the grid holds the pulse, and the run goes through.
  assert.equal((await gridOf(0.5)).refused_because, null);
  assert.notEqual((await call("run_simulation", { request: request(0.5) })).isError, true);
});

test("Continuum MCP: near zero dispersion Preview keeps the pulse out of its absorbing window", async () => {
  // All light lags the pump there: the moved frame put the pump at the window's edge, where the absorber took it.
  const { structuredContent, isError, content } = await call("run_simulation", { request: {
    fibre: { id: "generic-step-index", length_m: 63.6 },
    pulse: { shape: "sech", wavelength_m: 1300e-9, fwhm_s: 77e-15, energy_J: 2e-12 },
    numerics: { preset: "preview", frame: "auto", save_planes: 2 },
  } });
  assert.notEqual(isError, true, content[0].text);
  const metrics = structuredContent.metrics as { absorbed_fraction: number };
  assert.ok(metrics.absorbed_fraction < 1e-3, `absorbed ${metrics.absorbed_fraction}`);
});

test("Continuum MCP: an ensemble's link carries its noise, and a phase that was not measured is said", async () => {
  // The link used to open the app's own noise and seed, and only run_simulation said that the phase was assumed.
  const power = Array.from({ length: 41 }, (_, i) => Math.exp(-(((i - 20) * 5) ** 2) / 2 / 25 ** 2));
  const { structuredContent, isError, content } = await call("run_ensemble", {
    request: {
      fibre: { id: "corning-smf-28", length_m: 0.01 },
      pulse: { shape: "measured", wavelength_m: 1550e-9, peak_power_W: 1000, measured: { step_fs: 5, power, phase_assumed: true } },
      numerics: { preset: "preview", frame: "auto", save_planes: 2 },
    },
    realisations: 2, seed: 41, noise: "half-photon", power_rms_percent: 1.5,
  });
  assert.notEqual(isError, true, content[0].text);
  const sent = new URL(structuredContent.permalink as string).searchParams.get("r");
  assert.ok(sent, "the link holds the request");
  assert.deepEqual(JSON.parse(Buffer.from(sent, "base64url").toString()).noise, { model: "half-photon", seed: 41, power_rms_percent: 1.5 });
  assert.equal(structuredContent.input_phase, "not measured: taken as flat");
});

test("Continuum MCP: past the end of a PCF's area fit the area goes on rising, and geometry a fibre has not is refused", async () => {
  // The fit ends at V_PCF = 0.5. For the default fibre the tool gave no area beyond that wavelength.
  const { structuredContent, isError, content } = await call("get_fibre", { id: "generic-silica-pcf", wavelength_m: 850e-9 });
  assert.notEqual(isError, true, content[0].text);
  const { aeff_fit_end_nm: end, dispersion_curve: curve } = structuredContent as {
    aeff_fit_end_nm: number; dispersion_curve: { wavelength_nm: number; aeff_um2: number | null }[];
  };
  assert.ok(end > 3100 && end < 3250, `the fit ends at ${end} nm`);
  const areas = curve.toSorted((a, b) => a.wavelength_nm - b.wavelength_nm), past = areas.filter((p) => p.wavelength_nm > end);
  assert.ok(past.length > 0, "the curve reaches past the fit");
  assert.ok(areas.every((p) => p.aeff_um2 !== null && p.aeff_um2 > 0), "an area at every wavelength");
  const inside = areas[areas.length - past.length - 1];
  for (const p of past) assert.ok(p.aeff_um2! > inside.aeff_um2!, `${p.aeff_um2} µm² at ${p.wavelength_nm} nm`);
  // SMF-28's record is a dispersion curve and has no pitch: such a parameter used to be ignored without a word.
  const refused = await call("run_simulation", { request: {
    fibre: { id: "corning-smf-28", length_m: 0.01, params: { pitch_um: 2 } },
    pulse: { shape: "sech", wavelength_m: 1550e-9, fwhm_s: 100e-15, peak_power_W: 100 },
    numerics: { preset: "preview", frame: "auto", save_planes: 2 },
  } });
  assert.equal(refused.isError, true);
  assert.match(refused.content[0].text, /pitch/);
});

test("Continuum MCP: ZBLAN has a Raman response, which moves a strong pulse to the red and can be turned off", async () => {
  // Agger et al., J. Opt. Soc. Am. B 29, 635 (2012), Eq. (11) and Table 1: fR = 0.062, bands at 17.4 and 12.4 THz.
  const fibre = await call("get_fibre", { id: "generic-zblan-step-index" });
  const raman = fibre.structuredContent.raman as { fR: number; bands: { shiftTHz: number }[] } | null;
  assert.ok(raman, "ZBLAN had no Raman response");
  assert.equal(raman.fR, 0.062);
  assert.deepEqual(raman.bands.map((b) => b.shiftTHz), [17.4, 12.4]);
  const strongest = async (extra: Record<string, unknown>) => {
    const { structuredContent, isError, content } = await call("run_simulation", { request: {
      fibre: { id: "generic-zblan-step-index", length_m: 0.2, ...extra },
      pulse: { shape: "sech", wavelength_m: 2000e-9, fwhm_s: 100e-15, peak_power_W: 20e3 },
      numerics: { preset: "standard", frame: "auto", save_planes: 2 },
    }, spectrum_points: 64 });
    assert.notEqual(isError, true, content[0].text);
    const { solitons } = structuredContent.metrics as { solitons: { centre_nm: number; peak_W: number }[] };
    return solitons.toSorted((a, b) => b.peak_W - a.peak_W)[0].centre_nm;
  };
  const [on, off] = [await strongest({}), await strongest({ raman: "none" })];
  assert.ok(on - off > 10 && on - off < 25, `strongest pulse at ${on} nm with Raman, ${off} nm without`);
});

test("Continuum MCP: the highly nonlinear fibre has its maker's values, and assumptions are told from unverified sources", async () => {
  // Lightera (formerly OFS), Standard Highly-Non-Linear Optical Fiber: slope 0.019 ps/(nm²·km), 11.5 /(W·km), 0.8 dB/km
  const fibre = (await call("get_fibre", { id: "hnlf-1550", wavelength_m: 1.55e-6 })).structuredContent as {
    gamma_per_W_m: number; loss_dB_per_km: number; zero_dispersion_nm: number[]; sources_unverified: number; sources_assumed: number;
    dispersion_curve: { wavelength_nm: number; D_ps_per_nm_km: number }[];
  };
  assert.ok(Math.abs(fibre.gamma_per_W_m - 0.0115) < 1e-9 && fibre.loss_dB_per_km === 0.8, `γ ${fibre.gamma_per_W_m}, loss ${fibre.loss_dB_per_km}`);
  const curve = fibre.dispersion_curve;
  const [first, last] = [curve[0], curve[curve.length - 1]];
  const slope = (last.D_ps_per_nm_km - first.D_ps_per_nm_km) / (last.wavelength_nm - first.wavelength_nm);
  assert.ok(Math.abs(slope - 0.019) < 1e-5, `slope ${slope}`);
  assert.ok(Math.abs(fibre.zero_dispersion_nm[0] - 1550) < 0.1, `zero dispersion at ${fibre.zero_dispersion_nm} nm`);
  assert.deepEqual([fibre.sources_unverified, fibre.sources_assumed], [0, 2]);
  const presets = (await call("list_presets", {})).structuredContent.presets as { id: string; unverified_parameters: number; assumed_parameters: number }[];
  const counts = (id: string) => { const p = presets.find((x) => x.id === id)!; return [p.unverified_parameters, p.assumed_parameters]; };
  assert.deepEqual(counts("soliton-trapping"), [0, 3]); // Dudley's values, read in the paper
  assert.deepEqual(counts("peregrine-soliton"), [0, 0]); // all its values read in the paper
});

test("Continuum MCP: a fibre's stated range ends where its source's does, and a run past it is flagged", async () => {
  const range = async (args: Record<string, unknown>) =>
    (await call("get_fibre", args)).structuredContent.valid_range_nm as [number, number];
  // Malitson 1965 measured fused silica from 0.21 to 3.71 µm; the range was stated to 6.7 µm.
  assert.deepEqual(await range({ id: "large-core-silica", wavelength_m: 1.55e-6 }), [210, 3710]);
  // Saitoh & Koshiba 2005: V > 0.85 and W > 0.1, which small holes leave well before λ = 2Λ.
  const small = await range({ id: "generic-silica-pcf", wavelength_m: 1e-6, params: { pitch_um: 2, d_over_pitch: 0.2 } });
  assert.ok(Math.abs(small[1] - 1504) < 5, `d/Λ = 0.2: to ${small[1]} nm`);
  assert.equal((await range({ id: "generic-silica-pcf", wavelength_m: 1e-6 }))[1], 3200);
  const { structuredContent, isError, content } = await call("run_simulation", { request: {
    fibre: { id: "large-core-silica", length_m: 0.01 },
    pulse: { shape: "sech", wavelength_m: 3600e-9, fwhm_s: 50e-15, peak_power_W: 1e5 },
    numerics: { preset: "standard", frame: "auto", save_planes: 2 },
  }, spectrum_points: 64 });
  assert.notEqual(isError, true, content[0].text);
  const { checks } = structuredContent.trust as { checks: { id: string; flag: string }[] };
  assert.equal(checks.find((c) => c.id === "dispersion-range")?.flag, "red");
});

test("Continuum MCP: the all-normal preset runs, with a width within 10 % of the measured one, and says what it assumes", async () => {
  // Heidt et al., Opt. Express 19, 3775 (2011): 905 nm wide at −20 dB with 7.8 nJ (p. 3779); about 650 nm with 2.1 nJ (read off Fig. 2a)
  type Request = { numerics: Record<string, unknown> };
  const preset = (await call("get_preset", { id: "all-normal-supercontinuum" })).structuredContent as {
    runnable: boolean; parameters: { name: string; status: string }[]; request: Request; variants: { request: Request }[];
  };
  assert.equal(preset.runnable, true);
  assert.equal(preset.parameters.find((p) => p.name === "Energy in the fibre")?.status, "assumed");
  for (const [request, measured] of [[preset.request, 905], [preset.variants[0].request, 650]] as const) {
    const run = await call("run_simulation", { request: { ...request, numerics: { ...request.numerics, save_planes: 2 } }, spectrum_points: 64 });
    assert.notEqual(run.isError, true, run.content[0].text);
    const out = run.structuredContent as { metrics: { edges_nm: Record<string, [number, number]> }; trust: { checks: { flag: string }[] } };
    const [from, to] = out.metrics.edges_nm["-20dB"];
    assert.ok(Math.abs((to - from) / measured - 1) < 0.1, `${from} to ${to} nm`);
    assert.ok(out.trust.checks.every((c) => c.flag === "green"));
  }
});

test("Continuum MCP: the chalcogenide fibre has the paper's numbers and runs, and a pulse strong enough to collapse gets a warning", async () => {
  // Petersen et al., Nat. Photonics 8, 830 (2014): zero dispersion at 5.83 µm and γ = 0.04 /(W·m) at 6.3 µm; 2.29 MW in the fibre
  const id = "chalcogenide-step-index";
  const fibre = (await call("get_fibre", { id, wavelength_m: 6.3e-6 })).structuredContent as { gamma_per_W_m: number; zero_dispersion_nm: number[]; collapse_power_W: number };
  assert.ok(Math.abs(fibre.zero_dispersion_nm[0] / 5830 - 1) < 0.01, `${fibre.zero_dispersion_nm}`);
  assert.ok(Math.abs(fibre.gamma_per_W_m / 0.04 - 1) < 0.02, `${fibre.gamma_per_W_m}`);
  const request = (peak_power_W: number) => ({
    fibre: { id, length_m: 0.085 }, pulse: { shape: "sech", wavelength_m: 6.3e-6, fwhm_s: 1e-13, peak_power_W }, numerics: { preset: "standard", frame: "auto", save_planes: 2 },
  });
  const result = await call("run_simulation", { request: request(2e4), spectrum_points: 64 });
  assert.notEqual(result.isError, true, result.content[0].text);
  const run = result.structuredContent as { high_power_warning?: string; metrics: { edges_nm: Record<string, [number, number]> }; trust: { checks: { flag: string }[] } };
  assert.ok(run.trust.checks.every((c) => c.flag === "green"));
  assert.equal(run.high_power_warning, undefined);
  const [from, to] = run.metrics.edges_nm["-20dB"];
  assert.ok(from < 3200 && to > 10_400, `${from} to ${to} nm`);
  // 0.149 λ²/(n·n2) with n = 2.75 and n2 = 4.893e-18 m²/W
  assert.ok(Math.abs(fibre.collapse_power_W / ((0.149 * 6.3e-6 ** 2) / (2.75 * 4.893e-18)) - 1) < 0.02);
  const strong = (await call("analyse_scales", { request: request(2.29e6) })).structuredContent as { scales: { high_power_warning?: string } };
  assert.match(strong.scales.high_power_warning ?? "", /self-focusing/);
});

test("Continuum MCP: five presets run from their papers' numbers and give what the papers print", async () => {
  type Preset = { runnable: boolean; request: Record<string, unknown>; variants: { label: string; request: Record<string, unknown> }[]; ensemble?: { realisations: number; compare: unknown } };
  type Metrics = { edges_nm: Record<string, [number, number]>; solitons: { fwhm_fs: number }[] };
  const get = async (id: string) => {
    const p = (await call("get_preset", { id })).structuredContent as unknown as Preset;
    assert.equal(p.runnable, true, id);
    return p;
  };
  const run = async (request: Record<string, unknown>) => {
    const r = await call("run_simulation", { request, spectrum_points: 64 });
    assert.notEqual(r.isError, true, r.content[0].text);
    return r.structuredContent.metrics as Metrics;
  };
  const near = (value: number, paper: number, within: number, what: string) => assert.ok(Math.abs(value - paper) <= within, `${what}: ${value}, paper ${paper}`);

  // Mollenauer et al., Phys. Rev. Lett. 45, 1095 (1980), Fig. 2: 2 ps out of the fibre at 5 W
  const solitons = await get("first-solitons");
  near((await run(solitons.variants.find((v) => v.label.startsWith("5 W"))!.request)).solitons[0].fwhm_fs, 2000, 100, "width at 5 W, fs");
  // Akhmediev & Karlsson, Phys. Rev. A 51, 2602 (1995), Eq. (5a): the radiation at 1472 nm, the blue end of the −20 dB span
  near((await run((await get("dispersive-wave")).request)).edges_nm["-20dB"][0], 1472, 5, "dispersive wave, nm");
  // Tomlinson et al., Opt. Lett. 10, 457 (1985), Figs. 2 and 3: side lobes appear once the wave has broken (z/z0 > 0.006)
  const breaking = await get("wave-breaking");
  const span = (m: Metrics) => m.edges_nm["-20dB"][1] - m.edges_nm["-20dB"][0];
  const [broken, before] = [span(await run(breaking.request)), span(await run(breaking.variants[0].request))];
  assert.ok(broken > 1.5 * before, `the lobes widen the spectrum: ${broken} nm after breaking, ${before} nm before`);
  // Tai et al., Phys. Rev. Lett. 56, 135 (1986): sidebands 1/(2.28 ps) = 0.44 THz (2.5 nm) either side of 1319 nm
  const [blue, red] = (await run((await get("modulation-instability")).request)).edges_nm["-30dB"];
  near((red - blue) / 2, 2.55, 0.4, "sidebands, nm from the pump");
  // Dudley et al., Opt. Express 16, 3644 (2008): only set up here, one shot takes seconds
  const rogue = await get("rogue-waves");
  assert.equal(rogue.ensemble?.realisations, 20);
  const scales = await call("analyse_scales", { request: rogue.request });
  assert.equal((scales.structuredContent.suggested_grid as { refused_because: string | null }).refused_because, null);
});

test("Continuum MCP: the self-frequency-shift preset moves its soliton as far to the red as Gordon's formula says", async () => {
  const preset = (await call("get_preset", { id: "soliton-self-frequency-shift" })).structuredContent as unknown as { request: Record<string, unknown>; shows: string };
  const run = await call("run_simulation", { request: preset.request });
  assert.notEqual(run.isError, true, run.content[0].text);
  const { wavelength_nm, level_db } = run.structuredContent.output_spectrum as { wavelength_nm: number[]; level_db: number[] };
  let sum = 0, moment = 0;
  wavelength_nm.forEach((nm, i) => {
    const power = 10 ** (level_db[i] / 10);
    sum += power;
    moment += power * (299792.458 / nm);
  });
  const shift = 299792.458 / 1550 - moment / sum;
  // Gordon, Opt. Lett. 11, 662 (1986): 0.0436/τ⁴ THz/km for D = 15 ps/(nm·km) at 1.5 µm, τ the FWHM in ps; it goes as
  // β2, and the preset has −20 ps²/km, T0 = 0.1 ps and 5 m
  const beta2 = (15 * 1500 ** 2) / (2 * Math.PI * 299792.458), tau = 0.1 * 2 * Math.acosh(Math.SQRT2);
  const gordon = (0.0436 / tau ** 4) * (20 / beta2) * 5e-3;
  assert.ok(Math.abs(shift / gordon - 1) < 0.05, `${shift} THz, Gordon ${gordon}`);
  assert.match(preset.shows, /0\.26 THz over the 5 m, where Gordon's formula gives 0\.25/);
});

test("Continuum MCP: with no Raman model named, a soliton in SMF-28 moves to the red by about what Gordon's formula says", async () => {
  const fibre = (await call("get_fibre", { id: "corning-smf-28" })).structuredContent as { raman: string; gamma_per_W_m: number };
  assert.equal(fibre.raman, "hollenbeck");
  const c = 299792.458, tau = 0.2, length_m = 5; // c in nm·THz, tau in ps
  // ps²/km, from Corning's D formula as in the SMF-28 test
  const beta2 = -(((0.092 / 4) * (1550 - 1314 ** 4 / 1550 ** 3)) * 1550 ** 2) / (2 * Math.PI * c);
  const T0 = tau / (2 * Math.acosh(Math.SQRT2));
  const shift = async (raman?: string) => {
    const run = await call("run_simulation", { request: {
      fibre: { id: "corning-smf-28", length_m, ...(raman ? { raman } : {}) },
      pulse: { shape: "sech", wavelength_m: 1.55e-6, fwhm_s: tau * 1e-12, peak_power_W: -beta2 / 1e3 / (fibre.gamma_per_W_m * T0 ** 2) },
      numerics: { preset: "standard" },
    } });
    assert.notEqual(run.isError, true, run.content[0].text);
    const { wavelength_nm, level_db } = run.structuredContent.output_spectrum as { wavelength_nm: number[]; level_db: number[] };
    const power = level_db.map((db) => 10 ** (db / 10));
    return c / 1550 - power.reduce((s, p, i) => s + (p * c) / wavelength_nm[i], 0) / power.reduce((s, p) => s + p, 0);
  };
  // Gordon, Opt. Lett. 11, 662 (1986), as in the test above. The Blow–Wood form gives about half, and is still there by name
  const gordon = (0.0436 / tau ** 4) * (-beta2 / ((15 * 1500 ** 2) / (2 * Math.PI * c))) * (length_m / 1e3);
  const own = (await shift()) / gordon, blowWood = (await shift("blowwood")) / gordon;
  assert.ok(Math.abs(own - 1) < 0.1, `${own} of Gordon's shift`);
  assert.ok(blowWood < 0.6, `${blowWood} of Gordon's shift with Blow–Wood`);
});

test("Continuum MCP: the Peregrine preset runs from its paper's numbers, and without loss its wave grows to the breather's peak", async () => {
  // Kibler et al., Nat. Phys. 6, 790 (2010), Methods: 0.3 W at 1554.53 nm and one sideband 241 GHz away; β2 = −0.885 ps²/km,
  // γ = 10 /(W·km), 1 dB/km, 900 m
  const beta2 = 0.885e-3, gamma = 0.01, P0 = 0.3, offset_THz = 0.241;
  const preset = (await call("get_preset", { id: "peregrine-soliton" })).structuredContent as unknown as {
    runnable: boolean;
    unverified_parameters: number;
    assumed_parameters: number;
    request: { fibre: Record<string, unknown>; pulse: { modulation: Record<string, unknown> } };
  };
  assert.deepEqual([preset.runnable, preset.unverified_parameters, preset.assumed_parameters], [true, 0, 0]);
  // the breather's peak power over the pump's: (1 + 2√(2a))², 2a = 1 − (ω/ω_c)², ω_c² = 4γP0/|β2|
  const a2 = 1 - ((2 * Math.PI * offset_THz) ** 2 * beta2) / (4 * gamma * P0);
  const gain = (1 + 2 * Math.sqrt(a2)) ** 2;
  const scales = (await call("analyse_scales", { request: preset.request })).structuredContent.scales as { breather_peak_W: number; soliton_order?: number };
  assert.ok(Math.abs(scales.breather_peak_W / (gain * P0) - 1) < 1e-3, `${scales.breather_peak_W} W, closed form ${gain * P0}`);
  assert.equal(scales.soliton_order, undefined);

  type Metrics = { highest_peak_power_W: number; at_z_m: number; solitons: unknown[] };
  const run = await call("run_simulation", { request: preset.request });
  assert.notEqual(run.isError, true, run.content[0].text);
  const m = run.structuredContent.metrics as Metrics;
  // as the preset says: 2.4 W, 8 times the pump's power, after about 850 m
  assert.ok(Math.abs(m.highest_peak_power_W - 2.44) < 0.05 && m.at_z_m > 800 && m.at_z_m < 900, `${m.highest_peak_power_W} W at ${m.at_z_m} m`);
  assert.deepEqual(m.solitons, []);
  assert.equal((run.structuredContent.trust as { worst: string }).worst, "green");

  // a weak sideband and no loss: the closed form's own case; the weaker the sideband, the longer it takes to peak
  const lossless = {
    ...preset.request,
    fibre: { ...preset.request.fibre, length_m: 2600, loss_table: { wavelength_nm: [1000, 2000], loss_dB_per_m: [0, 0] } },
    pulse: { ...preset.request.pulse, modulation: { ...preset.request.pulse.modulation, amplitude: 0.005 } },
  };
  const weak = await call("run_simulation", { request: lossless });
  assert.notEqual(weak.isError, true, weak.content[0].text);
  const peak = (weak.structuredContent.metrics as Metrics).highest_peak_power_W;
  assert.ok(Math.abs(peak / (gain * P0) - 1) < 0.01, `${peak} W, breather ${gain * P0} W`);
});

test("Continuum MCP: pulses are called solitons only where a soliton can form, and an ensemble's note counts its cases", async () => {
  type Preset = { request: Record<string, unknown>; ensemble?: { note: string; compare?: unknown } };
  const get = async (id: string) => (await call("get_preset", { id })).structuredContent as unknown as Preset;
  const metrics = async (id: string) => {
    const r = await call("run_simulation", { request: (await get(id)).request, spectrum_points: 64 });
    assert.notEqual(r.isError, true, r.content[0].text);
    return r.structuredContent.metrics as { solitons: unknown[]; pulses?: unknown[] };
  };
  // Wave breaking runs at 532 nm in silica, where the dispersion is normal over the whole output
  const normal = await metrics("wave-breaking");
  assert.deepEqual(normal.solitons, []);
  assert.ok(normal.pulses!.length > 0);
  const anomalous = await metrics("soliton-fission");
  assert.ok(anomalous.solitons.length > 0);
  assert.equal(anomalous.pulses, undefined);

  const pair = (await get("coherence")).ensemble!, single = (await get("rogue-waves")).ensemble!;
  assert.ok(pair.compare);
  assert.match(pair.note, /^Two cases/);
  assert.ok(!single.compare);
  assert.match(single.note, /^One case/);
});

test("Continuum MCP: the gallium phosphide crystal has its papers' values, checked, and says what it assumes", async () => {
  // Rutkauskas, Srivastava & Reid, Optica 7, 172 (2020): d14 = 70.6 pm/V (p. 172), n2 = 6.5e-14 cm²/W (p. 174)
  const crystal = (await call("get_fibre", { id: "gallium-phosphide", wavelength_m: 1.04e-6 })).structuredContent as {
    d_eff_pm_per_V: number; n2_m2_per_W: number; n_at_pump: number; sources_unverified: number; sources_assumed: number;
  };
  assert.deepEqual([crystal.d_eff_pm_per_V, crystal.n2_m2_per_W], [70.6, 6.5e-18]);
  // Wei et al., Opt. Mater. Express 8, 485 (2018), Eq. (3) with Table 2, at 295 K
  const T = 295, l2 = 1.04 ** 2;
  const n = Math.sqrt(10.926 + 7.0787e-4 * T + 1.8594e-7 * T ** 2 + (0.53718 + 5.8035e-5 * T + 1.9819e-7 * T ** 2) / (l2 - 0.0911014)
    + (1504 + 0.25935 * T - 2.3326e-4 * T ** 2) / (l2 - 758.048));
  assert.ok(Math.abs(crystal.n_at_pump - n) < 1e-6, `n ${crystal.n_at_pump}, from the paper ${n}`);
  assert.deepEqual([crystal.sources_unverified, crystal.sources_assumed], [0, 1]);
  const { presets } = (await call("list_presets", {})).structuredContent as { presets: { id: string; unverified_parameters: number; assumed_parameters: number }[] };
  const slab = presets.find((x) => x.id === "op-gap-supercontinuum")!;
  assert.deepEqual([slab.unverified_parameters, slab.assumed_parameters], [0, 9]);
});

test("Continuum MCP: a crystal run warns when its beam would collapse inside the crystal, at the distance the formula gives", async () => {
  const { request } = (await call("get_preset", { id: "op-gap-supercontinuum" })).structuredContent as unknown as {
    request: { fibre: { length_m: number; slab: { spot_radius_m: number } }; pulse: { wavelength_m: number; fwhm_s: number; energy_J: number } };
  };
  const crystal = (await call("get_fibre", { id: "gallium-phosphide", wavelength_m: request.pulse.wavelength_m })).structuredContent as { n2_m2_per_W: number; n_at_pump: number };
  // Marburger, Prog. Quantum Electron. 4, 35 (1975): P_cr = 3.77 λ²/(8π n n2) for a Gaussian beam, and the collapse distance
  const l = request.pulse.wavelength_m, n = crystal.n_at_pump;
  const ratio = (peak: number) => peak / ((3.77 * l * l) / (8 * Math.PI * n * crystal.n2_m2_per_W));
  const peak = (0.8813736 * request.pulse.energy_J) / request.pulse.fwhm_s; // sech²
  const distance_mm = (1e3 * 0.367 * Math.PI * n * request.fibre.slab.spot_radius_m ** 2) / l / Math.sqrt((Math.sqrt(ratio(peak)) - 0.852) ** 2 - 0.0219);
  const warning = async (energy_J: number) =>
    ((await call("analyse_scales", { request: { ...request, pulse: { ...request.pulse, energy_J } } })).structuredContent.scales as { high_power_warning?: string }).high_power_warning;
  const said = (await warning(request.pulse.energy_J)) ?? "";
  assert.ok(Math.abs(Number(/after about ([\d.]+) mm/.exec(said)?.[1]) / distance_mm - 1) < 0.02, `${said} (formula: ${distance_mm} mm)`);
  assert.equal(await warning(request.pulse.energy_J / 100), undefined); // the beam survives a hundredth of the energy
});

test("Continuum MCP: a fibre of the user's own carries a soliton as its closed form says, with one strength or a table of them", async () => {
  // β2 = −20 ps²/km at every wavelength, as D = −2πc β2/λ²; γ = 2 /(W·m); a 1 ps pulse at the N = 1 power |β2|/(γ T0²)
  const beta2 = -20e-27, gamma = 2, fwhm_s = 1e-12, t0 = fwhm_s / 1.762747, power = -beta2 / (gamma * t0 * t0);
  const nm = Array.from({ length: 41 }, (_, i) => 1350 + 10 * i);
  const own = { name: "test chip", loss_dB_per_m: 0, wavelength_nm: nm, d_ps_per_nm_km: nm.map((l) => (-2 * Math.PI * 299792458 * beta2 * 1e6) / (l * 1e-9) ** 2) };
  const request = (strength: Record<string, unknown>) => ({
    fibre: { id: "own", length_m: (5 * t0 * t0) / -beta2, own: { ...own, ...strength } },
    pulse: { shape: "sech", wavelength_m: 1.55e-6, fwhm_s, peak_power_W: power },
    numerics: { preset: "standard", save_planes: 5 },
  });
  type Run = { metrics: { highest_peak_power_W: number; energy_out_over_in: number }; trust: { checks: { id: string }[] }; output_hash: string };
  const run = async (strength: Record<string, unknown>) => {
    const r = await call("run_simulation", { request: request(strength) });
    assert.notEqual(r.isError, true, r.content[0].text);
    return r.structuredContent as unknown as Run;
  };
  const analysed = await call("analyse_scales", { request: request({ gamma_per_W_m: gamma }) });
  assert.notEqual(analysed.isError, true, analysed.content[0].text);
  const scales = analysed.structuredContent.scales as { N: number; L_NL_m: number };
  assert.ok(Math.abs(scales.N - 1) < 1e-3, `N = ${scales.N}`);
  assert.ok(Math.abs(scales.L_NL_m * gamma * power - 1) < 1e-4, `L_NL ${scales.L_NL_m} m, 1/γP ${1 / (gamma * power)} m`);
  const one = await run({ gamma_per_W_m: gamma });
  assert.ok(Math.abs(one.metrics.highest_peak_power_W / power - 1) < 0.01, `a soliton keeps its ${power} W: ${one.metrics.highest_peak_power_W}`);
  // γ ∝ 1/λ is what one value of γ already means (a constant n2 and area), so a table of it changes nothing
  const at = [1350, 1550, 1750], table = (f: (l: number) => number) => ({ gamma_table: { wavelength_nm: at, gamma_per_W_m: at.map(f) } });
  const same = await run(table((l) => (gamma * 1550) / l));
  assert.ok(Math.abs(same.metrics.highest_peak_power_W / one.metrics.highest_peak_power_W - 1) < 1e-5);
  // a strength that falls faster changes the run, and the trust report then covers the table's range
  const steep = await run(table((l) => gamma * (1550 / l) ** 6));
  assert.notEqual(steep.output_hash, same.output_hash);
  assert.ok(steep.trust.checks.some((c) => c.id === "strength-range") && !one.trust.checks.some((c) => c.id === "strength-range"));
  // what cannot be run is refused with its reason
  const refused = async (strength: Record<string, unknown>, reason: RegExp) => {
    const r = await call("run_simulation", { request: request(strength) });
    assert.ok(r.isError && reason.test(r.content[0].text), r.content[0].text);
  };
  await refused({}, /gamma/);
  await refused({ gamma_table: { wavelength_nm: [1600, 1700], gamma_per_W_m: [2, 1.8] } }, /1550|pump/);
});

test("Continuum MCP: when the solver's file does not load the tools say so and compute nothing, and the next call tries again", async () => {
  // A slower kernel used to take its place without a word (CONTRIBUTING.md, "No fallbacks").
  const dir = mkdtempSync(join(tmpdir(), "continuum-mcp-")), wasm = "continuum_kernel_bg.wasm";
  try {
    for (const file of ["continuum-mcp.mjs", "worker.mjs"]) copyFileSync(join(VENDOR, file), join(dir, file));
    const { createContinuumHandler } = (await import(pathToFileURL(join(dir, "continuum-mcp.mjs")).href)) as {
      createContinuumHandler: (o: { dir: string }) => (request: Request) => Promise<Response>;
    };
    const handler = createContinuumHandler({ dir });
    const ask = async (name: string, args: Record<string, unknown>) => {
      const res = await handler(new Request(URL_CONTINUUM, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
      }));
      return (await res.json()).result as Awaited<ReturnType<typeof call>>;
    };
    const { request } = (await ask("get_preset", { id: "soliton-fission" })).structuredContent;
    const sweep = { request, parameter: "pulse.peak_power_W", values: [5000], metric: "steps" };
    const computing = [["run_simulation", { request }], ["run_ensemble", { request, realisations: 2 }], ["sweep", sweep], ["get_validation_report", { cases: ["3.7"] }]] as const;
    for (const [name, args] of computing) {
      const failed = await ask(name, args);
      assert.equal(failed.isError, true, name);
      assert.equal(failed.structuredContent, undefined, name);
      assert.match(failed.content[0].text, /^The solver did not load on the server, so nothing was computed\..*try again/, name);
    }
    copyFileSync(join(VENDOR, wasm), join(dir, wasm));
    const run = await ask("run_simulation", { request });
    assert.notEqual(run.isError, true, run.content[0].text);
    assert.equal(run.structuredContent.kernel, "wasm");
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("Continuum MCP: validation cases of its SPEC §3 pass in the vendored build", async () => {
  const report = await call("get_validation_report", { cases: ["3.1", "3.7"] });
  assert.notEqual(report.isError, true, report.content[0].text);
  assert.equal(report.structuredContent.all_pass, true, report.content[0].text);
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

test("Continuum MCP report_problem: emails through the site's sender, source continuum-mcp", async () => {
  const sent = await withResend(async () => {
    const result = await call("report_problem", {
      tool: "run_simulation",
      message: "A test report from photonics-calculators' Continuum route test.",
      permalink: "https://continuum.photonicscalculators.com/?view=evolution",
    });
    assert.notEqual(result.isError, true, result.content[0].text);
    assert.equal(result.structuredContent.sent, true);
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].subject, "Problem report (Continuum MCP): /continuum/mcp");
  assert.deepEqual(sent[0].to, ["owner@example.org"]);
  assert.match(sent[0].text as string, /^Page: https:\/\/photonicscalculators\.com\/continuum\/mcp\?tool=run_simulation\nSource: continuum-mcp\n/);
  assert.match(sent[0].text as string, /A test report from photonics-calculators' Continuum route test\./);
});
