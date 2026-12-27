"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  type BundlePacking, bundleDiameter, bundleFill, bundleSummary, hexFiberCount,
} from "../../../physics/fiber-optics/fiber-bundle";

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

function Card({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: string }) {
  return (
    <div className="bg-module border border-seam rounded-lg p-4">
      <p className="text-sm text-legend-2">{label}</p>
      <p className={`text-xl font-bold ${tone}`}>{value}</p>
      {sub && <p className="text-xs text-legend-2">{sub}</p>}
    </div>
  );
}

export default function FiberBundlePage() {
  const [countRaw, setFiberCount] = useURLState("fiberCount", 37);
  const [coreRaw, setFiberCoreDia] = useURLState("fiberCoreDia", 62.5); // µm
  const [cladRaw, setFiberCladDia] = useURLState("fiberCladDia", 125); // µm
  const [naRaw, setNa] = useURLState("na", 0.22);
  const [packingRaw, setPacking] = useURLState("packing", "hexagonal");
  const packing: BundlePacking = packingRaw === "square" || packingRaw === "round" ? packingRaw : "hexagonal";

  const N = Math.round(clamp(countRaw, 1, 10000));
  const dClad_um = clamp(cladRaw, 1, 5000);
  const dCore_um = clamp(coreRaw, 0.1, dClad_um);
  const na = clamp(naRaw, 0.01, 1);

  const calc = useMemo(() => {
    const r = bundleSummary(N, dCore_um * 1e-6, dClad_um * 1e-6, na, packing);
    return { ...r, etendue: r.etendue * 1e6 }; // mm²·sr
  }, [N, dCore_um, dClad_um, na, packing]);

  const chartData = useMemo(() => {
    // Full bundles of the selected packing: 0–12 rings (hex, and the same counts with a round edge) or 1–12 per side (square), extended to include N.
    const hex = packing !== "square";
    const steps = Math.max(12, hex ? calc.rings : Math.ceil(Math.sqrt(N)));
    const counts = hex ? Array.from({ length: steps + 1 }, (_, n) => hexFiberCount(n)) : Array.from({ length: steps }, (_, i) => (i + 1) ** 2);
    const diameters = counts.map(n => bundleDiameter(n, dClad_um * 1e-3, packing) * 1e3); // mm
    const fills = counts.map((n, i) => bundleFill(n, dCore_um * 1e-3, diameters[i] * 1e-3) * 100);
    const dot = (color: string) => ({ color, size: 11, symbol: "diamond" as const, line: { color: "#ffffff", width: 1 } });
    return [
      { x: counts, y: diameters, type: "scatter" as const, mode: "lines+markers" as const, name: "Bundle Ø (mm)", line: { color: "#f87171" }, yaxis: "y" },
      { x: counts, y: fills, type: "scatter" as const, mode: "lines+markers" as const, name: "Core fill (%)", line: { color: "#60a5fa" }, yaxis: "y2" },
      { x: [N], y: [calc.D * 1e3], type: "scatter" as const, mode: "markers" as const, name: "Current bundle Ø", marker: dot("#f87171"), yaxis: "y" },
      { x: [N], y: [calc.coreFill * 100], type: "scatter" as const, mode: "markers" as const, name: "Current core fill", marker: dot("#60a5fa"), yaxis: "y2" },
    ];
  }, [dCore_um, dClad_um, packing, N, calc.rings, calc.D, calc.coreFill]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label="Number of Fibers" value={countRaw} onChange={setFiberCount} min={1} max={10000} />
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Packing Geometry</span>
          <select value={packing} onChange={e => setPacking(e.target.value)}
            className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            <option value="hexagonal">Hexagonal rings</option>
            <option value="round">Hexagonal array, round edge (large bundles)</option>
            <option value="square">Square grid</option>
          </select>
        </label>
        <ValidatedNumberInput label="Fiber Cladding Ø (µm)" value={cladRaw} onChange={setFiberCladDia} min={1} max={5000} step="any" />
        <ValidatedNumberInput label="Fiber Core Ø (µm)" value={coreRaw} onChange={setFiberCoreDia} min={0.1} max={5000} step="any" />
        <ValidatedNumberInput label="Fiber NA" value={naRaw} onChange={setNa} min={0.01} max={1} step="any" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <Card label="Bundle Ø" value={`${(calc.D * 1e3).toFixed(3)} mm`}
          sub={packing === "hexagonal" ? `${calc.rings} ring(s); full at ${calc.fullCount} fibres` : packing === "round" ? "circle cut from the hexagonal array" : "circle around the square grid"} tone="text-legend" />
        <Card label="Cladding Fill" value={`${(calc.cladFill * 100).toFixed(1)} %`} sub="N·(d_clad/D)²" tone="text-legend" />
        <Card label="Core Fill" value={`${(calc.coreFill * 100).toFixed(2)} %`} sub="N·(d_core/D)²: light-guiding area" tone="text-legend" />
        <Card label="Packing-Fraction Loss" value={`${calc.packingLoss.toFixed(2)} dB`} sub="uniform spot filling the bundle circle" tone="text-legend" />
        <Card label="Total Étendue" value={`${calc.etendue.toExponential(3)} mm²·sr`} sub="N·π·A_core·NA²" tone="text-legend" />
        <Card label="Infinite-Array Core Fill" value={`${(calc.arrayLimit * 100).toFixed(2)} %`} sub="π/(2√3)·(d_core/d_clad)²" tone="text-legend" />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-8">
        <h2 className="text-lg font-semibold mb-3">Formulas</h2>
        <div className="text-sm text-legend space-y-2 font-mono">
          <p>Hexagonal rings: n full rings hold 3n(n + 1) + 1 fibres (1, 7, 19, 37, 61, …)</p>
          <p>Bundle diameter: D = (2n + 1)·d_clad (hex); D = ((m − 1)√2 + 1)·d_clad, m = ⌈√N⌉ (square)</p>
          <p>Round edge: D = 2r + d_clad, r the distance to the N-th nearest fibre, r² = (a² + ab + b²)·d_clad²</p>
          <p>Core fill: N·(d_core/D)²; packing loss = −10·log₁₀(core fill)</p>
          <p>Étendue: G = π·A_core·NA² per fibre (in air)</p>
        </div>
        <p className="text-xs text-legend-2 mt-3">
          Touching fibres with no glue or buffer. A partly filled outer ring is taken as needing the full ring diameter (a
          model assumption; edge sites sit closer in). Full hexagonal rings fill 75–78 % of their circle, tending to 3/4, so a large bundle with
          a round edge is about 10 % smaller in diameter; the round-edge option gives that size.
        </p>
      </div>

      <ChartPanel data={chartData} layout={{
        paper_bgcolor: "transparent", plot_bgcolor: "transparent",
        font: { color: "#9ca3af" },
        title: { text: packing === "hexagonal" ? "Full Hexagonal Bundles" : packing === "round" ? "Round-Edge Bundles" : "Full Square-Grid Bundles", font: { color: "#e5e7eb", size: 14 } },
        xaxis: { title: "Number of Fibers", gridcolor: "#374151" },
        yaxis: { title: "Bundle Diameter (mm)", gridcolor: "#374151" },
        yaxis2: { title: "Core Fill (%)", overlaying: "y", side: "right", gridcolor: "#374151" },
        legend: { x: 0.01, y: 0.99 },
        margin: { t: 40, r: 60 },
      }} />
    </>
  );
}
