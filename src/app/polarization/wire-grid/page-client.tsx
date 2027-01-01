"use client";

import { useMemo } from "react";

import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { fix } from "../../../components/polarization-format";
import type { Complex } from "../../../physics/complex";
import { inTabulatedRange, RAKIC_LD, type RakicMetal } from "../../../physics/materials/lorentz-drude";
import { fieldDepth, FILL_RANGE, wireGridResponse, wireGridSpectrum, type WireGrid } from "../../../physics/polarization/wire-grid";
import { gridMetalPermittivity } from "../../../schemas/polarization/wire-grid";

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const pct = (v: number, digits = 2) => (Number.isFinite(v) ? `${fix(v * 100, digits)} %` : "—");
const dB = (ratio: number) => (Number.isFinite(ratio) && ratio > 0 ? 10 * Math.log10(ratio) : NaN);

const METALS = [
  { value: "Al", name: "Aluminium" },
  { value: "Au", name: "Gold" },
  { value: "Ag", name: "Silver" },
  { value: "Cu", name: "Copper" },
  { value: "conductivity", name: "Own metal, from its conductivity" },
];

/** Transmittances and extinction from 1.1 p to 100 p, widened to include the current wavelength λ (m), marked on each series. */
function spectralCurves(grid: WireGrid, lambda: number, permittivity: (lambda: number) => Complex) {
  const lo = Math.min(1.1 * grid.period, 0.8 * lambda), hi = Math.max(100 * grid.period, 1.25 * lambda);
  const l = Array.from({ length: 60 }, (_, i) => lo * (hi / lo) ** (i / 59));
  const [now, ...r] = wireGridSpectrum(grid, [lambda, ...l].map((x) => ({ lambda: x, permittivity: permittivity(x) })));
  const mark = (y: number, name: string, color: string, yaxis?: string) => (
    { x: [lambda * 1e6], y: [y], type: "scatter" as const, mode: "markers" as const, name, marker: { color, size: 9 }, showlegend: false, ...(yaxis ? { yaxis } : {}) }
  );
  const um = l.map((x) => x * 1e6);
  return [
    { x: um, y: r.map((q) => q.perpendicular.T), type: "scatter" as const, mode: "lines" as const, name: "T (E ⟂ strips)", line: { color: "#34d399", width: 2 } },
    { x: um, y: r.map((q) => q.parallel.T), type: "scatter" as const, mode: "lines" as const, name: "T (E ∥ strips)", line: { color: "#f87171", width: 2 } },
    { x: um, y: r.map((q) => dB(q.extinction)), type: "scatter" as const, mode: "lines" as const, name: "Extinction (dB)", line: { color: "#c77a4a", dash: "dash" }, yaxis: "y2" },
    mark(now.perpendicular.T, "Current λ, T ⟂", "#34d399"),
    mark(now.parallel.T, "Current λ, T ∥", "#f87171"),
    mark(dB(now.extinction), "Current λ, extinction", "#c77a4a", "y2"),
  ];
}

/** Extinction and T⟂ against the fill factor w/p at wavelength λ (m). */
function fillCurves(grid: WireGrid, lambda: number, permittivity: Complex) {
  const f = Array.from({ length: 31 }, (_, i) => 0.05 + i * 0.03);
  const r = f.map((x) => wireGridResponse({ ...grid, width: x * grid.period }, lambda, permittivity));
  return [
    { x: f, y: r.map((q) => dB(q.extinction)), type: "scatter" as const, mode: "lines" as const, name: "Extinction (dB)", line: { color: "#c77a4a", width: 2 } },
    { x: f, y: r.map((q) => q.perpendicular.T * 100), type: "scatter" as const, mode: "lines" as const, name: "T ⟂ (%)", line: { color: "#34d399", dash: "dash" }, yaxis: "y2" },
  ];
}

export default function WireGridPage() {
  const [wavelengthIn, setWavelength] = useURLState("wavelength", 10.6);
  const [periodIn, setPeriod] = useURLState("wireSpacing", 0.83);
  const [widthIn, setWidth] = useURLState("stripWidth", 0.415);
  const [thicknessIn, setThickness] = useURLState("stripThickness", 0.1);
  const [nIn, setN] = useURLState("substrateIndex", 1);
  const [metalIn, setMetal] = useURLState("metal", "Al");
  const [sigmaIn, setSigma] = useURLState("wireConductivity", 3.77e7);
  const [plasmaIn, setPlasma] = useURLState("plasmaEnergy", 10.83);

  // useURLState doesn't clamp: keep URL values inside the input ranges.
  const lambdaUm = clamp(wavelengthIn, 0.2, 3000);
  const periodUm = clamp(periodIn, 0.01, 1000);
  const widthUm = clamp(widthIn, 0.001, 1000);
  const thicknessUm = clamp(thicknessIn, 0.001, 100);
  const n = clamp(nIn, 1, 4.5);
  const sigma = clamp(sigmaIn, 1e4, 1e9);
  const plasma = clamp(plasmaIn, 0.1, 30);
  const metal = METALS.some((m) => m.value === metalIn) ? metalIn : "Al";
  const own = metal === "conductivity";
  const lambda = lambdaUm * 1e-6;

  const { g, depth, spectral, fill } = useMemo(() => {
    const grid = { period: periodUm * 1e-6, width: widthUm * 1e-6, thickness: thicknessUm * 1e-6, substrateIndex: n };
    const permittivity = (l: number) => gridMetalPermittivity(metal, l, sigma, plasma);
    const here = permittivity(lambda);
    return {
      g: wireGridResponse(grid, lambda, here),
      depth: fieldDepth(here, lambda),
      spectral: spectralCurves(grid, lambda, permittivity),
      fill: fillCurves(grid, lambda, here),
    };
  }, [periodUm, widthUm, thicknessUm, n, metal, sigma, plasma, lambda]);
  const ratio = widthUm / periodUm;
  const widthOk = ratio > FILL_RANGE[0] - 1e-9 && ratio < FILL_RANGE[1] + 1e-9;
  const diffracts = periodUm >= lambdaUm;
  const splits = !diffracts && periodUm * n >= lambdaUm;
  const absorbs = (a: number) => (splits ? "" : `, absorbs ${pct(a, 2)}`);

  const layout = (x: string, y: string, y2: string, logX = false, y2Range?: [number, number]) => ({
    paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#9ca3af" },
    xaxis: { title: x, gridcolor: "#374151", ...(logX ? { type: "log" as const } : {}) },
    yaxis: { title: y, gridcolor: "#374151" },
    yaxis2: { title: y2, overlaying: "y" as const, side: "right" as const, gridcolor: "transparent", ...(y2Range ? { range: y2Range } : {}) },
    margin: { t: 20, r: 60, b: 50, l: 60 }, height: 300, legend: { orientation: "h" as const, y: -0.3 },
  });

  return (
    <>
      <div className="bg-module border border-seam rounded-lg p-4 mb-6 text-legend text-sm space-y-1">
        <p>Maxwell&apos;s equations solved in full for rectangular strips at normal incidence: the currents in the metal, the field in the gaps and the height of the strips are all included.</p>
        <p className="font-mono">extinction = T⟂/T∥, &nbsp;A = 1 − T − R, &nbsp;valid for p &lt; λ</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-2">
        <ValidatedNumberInput label="Wavelength (µm)" value={wavelengthIn} onChange={setWavelength} min={0.2} max={3000} step="0.1" />
        <ValidatedNumberInput label="Period p (µm)" value={periodIn} onChange={setPeriod} min={0.01} max={1000} step="0.01" />
        <ValidatedNumberInput label="Strip width w (µm)" value={widthIn} onChange={setWidth} min={0.001} max={1000} step="0.01" />
        <ValidatedNumberInput label="Strip height h (µm)" value={thicknessIn} onChange={setThickness} min={0.001} max={100} step="0.01" />
        <ValidatedNumberInput label="Refractive index of the substrate (1: free-standing)" value={nIn} onChange={setN} min={1} max={4.5} step="0.01" />
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Metal</span>
          <select value={metal} onChange={(e) => setMetal(e.target.value)} className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            {METALS.map((m) => <option key={m.value} value={m.value}>{m.name}</option>)}
          </select>
        </label>
        {own && <ValidatedNumberInput label="DC conductivity (S/m)" value={sigmaIn} onChange={setSigma} min={1e4} max={1e9} step="1e5" />}
        {own && <ValidatedNumberInput label="Plasma energy (eV)" value={plasmaIn} onChange={setPlasma} min={0.1} max={30} step="0.01" />}
      </div>
      <p className="text-xs text-legend-3 mb-6">
        {own
          ? "Free-electron metal: the plasma energy sets how the conductivity falls with frequency. Use it for the far infrared and terahertz, where the metal data end. Plasma energy of the free electrons: 10.83 eV in aluminium, 7.87 in gold, 8.28 in silver, 8.21 in copper."
          : "Optical data from films measured by Rakić et al. (1998). Films differ: a rougher or finer-grained metal absorbs more."}
        {" "}Light comes from the air side. The back face of the substrate is left out: T is what enters the substrate.
        The result depends strongly on the real strip width and height; strips 10 % wider and higher can double the extinction.
      </p>

      {!widthOk && <p className="text-sm text-signal mb-4">The strips must fill between 1 % and 99 % of the period.</p>}
      {diffracts && <p className="text-sm text-signal mb-4">p ≥ λ: the grating sends light out at other angles and no longer works as a polarizer (no result).</p>}
      {splits && <p className="text-sm text-signal mb-4">p·n ≥ λ: part of the light leaves into the substrate at an angle. T and R are the straight beams only.</p>}
      {!own && !inTabulatedRange(metal as RakicMetal, lambda) && (
        <p className="text-sm text-signal mb-4">
          The data for this metal cover {fix(RAKIC_LD[metal as RakicMetal].tabulated[0] * 1e6, 2)} to {fix(RAKIC_LD[metal as RakicMetal].tabulated[1] * 1e6, 1)} µm; outside, they are extrapolated.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">T (E ⟂ strips, passed)</p>
          <p className="text-2xl font-bold text-legend">{pct(g.perpendicular.T, 2)}</p>
          <p className="text-xs text-legend-3">reflects {pct(g.perpendicular.R, 2)}{absorbs(g.perpendicular.A)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">T (E ∥ strips, blocked)</p>
          <p className="text-2xl font-bold text-legend">{pct(g.parallel.T, 3)}</p>
          <p className="text-xs text-legend-3">reflects {pct(g.parallel.R, 2)}{absorbs(g.parallel.A)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Extinction ratio T⟂/T∥</p>
          <p className="text-2xl font-bold text-legend">{Number.isFinite(dB(g.extinction)) ? `${fix(dB(g.extinction), 1)} dB` : "—"}</p>
          <p className="text-xs text-legend-3">p/λ = {fix(g.periodRatio, 3)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Field depth in the metal (1/e)</p>
          <p className="text-2xl font-bold text-legend">{fix(depth * 1e9, 1)} nm</p>
          <p className="text-xs text-legend-3">strips are {fix((thicknessUm * 1e-6) / depth, 1)} depths high</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-sm text-legend-2 mb-2">Against wavelength, from 1.1 p to 100 p (this grating)</h2>
          <ChartPanel data={spectral} layout={layout("Wavelength (µm)", "Transmittance", "Extinction (dB)", true)} />
        </div>
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-sm text-legend-2 mb-2">Against the fill factor w/p (this wavelength)</h2>
          <ChartPanel data={fill} layout={layout("Fill factor w/p", "Extinction (dB)", "T ⟂ (%)", false, [0, 100])} />
        </div>
      </div>
    </>
  );
}
