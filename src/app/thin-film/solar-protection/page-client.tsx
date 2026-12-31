"use client";

import { useEffect, useMemo, useState } from "react";
import ChartPanel from "../../../components/chart-panel";
import FailureMessage from "../../../components/failure-message";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { clampToRange } from "../../../lib/number-input";
import {
  bareGlassTransmittance,
  solarProtectionDesign,
  solarProtectionMeans,
  thirdOrderZones,
} from "../../../physics/thin-film/solar-protection";

const NM = 1e-9;
type G173 = typeof import("../../../physics/astm-g173");
const pct = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)} %` : "—");

export default function SolarProtectionPage() {
  const [nH, setNH] = useURLState("nH", 2.35, { min: 1, max: 5 });
  const [nL, setNL] = useURLState("nL", 1.45, { min: 1, max: 5 });
  const [nSub, setNSub] = useURLState("nSub", 1.52, { min: 1, max: 5 });
  const [uvFrom, setUvFrom] = useURLState("uvFrom", 300, { min: 200, max: 4000 });
  const [uvTo, setUvTo] = useURLState("uvTo", 400, { min: 200, max: 4000 });
  const [irFrom, setIrFrom] = useURLState("irFrom", 720, { min: 200, max: 4000 });
  const [irTo, setIrTo] = useURLState("irTo", 1300, { min: 200, max: 4000 });
  const [uvPairsRaw, setUvPairs] = useURLState("uvPairs", 8);
  const [irPairsRaw, setIrPairs] = useURLState("irPairs", 10);

  // The ASTM G173 table (2002 points) loads after hydration, outside the page bundle.
  const [g173, setG173] = useState<G173 | null>(null);
  const [g173Error, setG173Error] = useState<Error | null>(null);
  useEffect(() => {
    if (g173Error) return;
    let alive = true;
    import("../../../physics/astm-g173").then(
      (m) => { if (alive) setG173(m); },
      (error: Error) => { if (alive) setG173Error(error); },
    );
    return () => {
      alive = false;
    };
  }, [g173Error]);

  // The URL isn't range-checked: integer periods per stack in 1–40.
  const uvPairs = Math.round(clampToRange(uvPairsRaw, 1, 40));
  const irPairs = Math.round(clampToRange(irPairsRaw, 1, 40));
  // Outer face: long-pass stacks reflecting the UV band. Inner face: short-pass stacks reflecting the near IR.
  // T(λ) of the coated pane (λ in m) is cached because every result reuses the same G173 wavelengths.
  const design = useMemo(
    () => solarProtectionDesign({ nH, nL, nSub, uvFrom: uvFrom * NM, uvTo: uvTo * NM, irFrom: irFrom * NM, irTo: irTo * NM, uvPairs, irPairs }),
    [nH, nL, nSub, uvFrom, uvTo, irFrom, irTo, uvPairs, irPairs],
  );
  const { valid, uvCentres, irCentres, tooBig, ready, transmittance } = design;

  const solar = useMemo(() => {
    if (!ready || !g173) return null;
    return solarProtectionMeans(transmittance, g173.solarWeightedMean);
  }, [ready, g173, transmittance]);

  const bareGlass = bareGlassTransmittance(nSub); // two uncoated faces, incoherent: 2n/(n² + 1)

  // Third-order zones of the IR stacks, g = λ₀/λ in 3 ± Δg, that reach the visible.
  const thirdOrder = thirdOrderZones(tooBig ? [] : irCentres, nH, nL)
    .map((z) => ({ from: z.from / NM, to: z.to / NM }))
    .filter((z) => z.to > 400 && z.from < 700);

  const chartData = useMemo(() => {
    if (!ready) return [];
    const wls = Array.from({ length: 1501 }, (_, i) => 280 + (2220 * i) / 1500);
    const traces: Record<string, unknown>[] = [
      { x: wls, y: wls.map((wl) => transmittance(wl * NM)), type: "scatter", mode: "lines", name: "Coated pane", line: { color: "#60a5fa", width: 2 } },
    ];
    if (g173) {
      const idx = g173.G173_WAVELENGTHS_NM.flatMap((w, i) => (w <= 2500 ? [i] : []));
      const peak = Math.max(...idx.map((i) => g173.G173_GLOBAL_TILT[i]));
      traces.push({
        x: idx.map((i) => g173.G173_WAVELENGTHS_NM[i]),
        y: idx.map((i) => g173.G173_GLOBAL_TILT[i] / peak),
        type: "scatter", mode: "lines", name: "Sunlight", line: { color: "#fbbf24", width: 1 },
      });
    }
    return traces;
  }, [ready, transmittance, g173]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label={<>n<sub>H</sub> (high index)</>} value={nH} onChange={setNH} min={1} max={5} step="0.01" />
        <ValidatedNumberInput label={<>n<sub>L</sub> (low index)</>} value={nL} onChange={setNL} min={1} max={5} step="0.01" />
        <ValidatedNumberInput label={<>n<sub>glass</sub></>} value={nSub} onChange={setNSub} min={1} max={5} step="0.01" />
        <div />
        <ValidatedNumberInput label="UV reflector: from (nm)" value={uvFrom} onChange={setUvFrom} min={200} max={4000} step="10" />
        <ValidatedNumberInput label="UV reflector: to (nm)" value={uvTo} onChange={setUvTo} min={200} max={4000} step="10" />
        <ValidatedNumberInput label="IR reflector: from (nm)" value={irFrom} onChange={setIrFrom} min={200} max={4000} step="10" />
        <ValidatedNumberInput label="IR reflector: to (nm)" value={irTo} onChange={setIrTo} min={200} max={4000} step="10" />
        <ValidatedNumberInput label="UV periods per stack" value={uvPairs} onChange={setUvPairs} min={1} max={40} step="1" />
        <ValidatedNumberInput label="IR periods per stack" value={irPairs} onChange={setIrPairs} min={1} max={40} step="1" />
      </div>

      <div className="space-y-1 mb-6 text-sm text-signal">
        {!valid && <p>Set n<sub>H</sub> above n<sub>L</sub> and each band&apos;s &quot;from&quot; below its &quot;to&quot;.</p>}
        {tooBig && <p>Too many stacks to compute here; narrow the bands or use fewer periods.</p>}
        {thirdOrder.map((z) => (
          <p key={z.from}>A third-order zone of the IR reflector, {z.from.toFixed(0)}–{z.to.toFixed(0)} nm, blocks visible light.</p>
        ))}
      </div>
      {g173Error && (
        <FailureMessage
          what="The solar spectrum (ASTM G173), which the solar results and its curve on the chart need,"
          error={g173Error}
          retry={() => setG173Error(null)}
          className="mb-6"
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2">Solar transmittance (AM1.5 G, 280–4000 nm)</p>
          <p className="text-3xl font-bold text-legend">{pct(solar?.total ?? NaN)}</p>
          <p className="text-sm text-legend-3 mt-1">Uncoated glass: {pct(bareGlass)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2">Solar energy reflected</p>
          <p className="text-3xl font-bold text-legend">{pct(solar ? 1 - solar.total : NaN)}</p>
          <p className="text-sm text-legend-3 mt-1">Lossless layers and glass: nothing is absorbed</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">UV, 280–400 nm</p>
          <p className="text-xl font-bold text-legend">T = {pct(solar?.uv ?? NaN)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Visible, 400–700 nm</p>
          <p className="text-xl font-bold text-legend">T = {pct(solar?.vis ?? NaN)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Near IR, 700–4000 nm</p>
          <p className="text-xl font-bold text-legend">T = {pct(solar?.nir ?? NaN)}</p>
        </div>
      </div>

      <div className="bg-module rounded p-4 mb-6 space-y-1">
        <p className="text-legend">Outer face: {uvCentres.length} × (H/2 L H/2)<sup>{uvPairs}</sup> at λ₀ = <span className="text-legend font-mono">{uvCentres.map((c) => (c / NM).toFixed(1)).join(", ") || "—"} nm</span></p>
        <p className="text-legend">Inner face: {irCentres.length} × (L/2 H L/2)<sup>{irPairs}</sup> at λ₀ = <span className="text-legend font-mono">{irCentres.map((c) => (c / NM).toFixed(1)).join(", ") || "—"} nm</span></p>
        <p className="text-legend text-xs mt-2">
          Each band is covered by edge-filter stacks in series. The two faces add in intensity, T = T₁T₂/(1 − R₁R₂), and every
          transmittance is weighted by the ASTM G173 global-tilt spectrum: T = ∫T(λ)E(λ)dλ / ∫E(λ)dλ over the band.
          The chart&apos;s sunlight curve is that spectrum scaled to its peak.
        </p>
      </div>

      <ChartPanel data={chartData} layout={{
        paper_bgcolor: "#111827", plot_bgcolor: "#111827", font: { color: "#9ca3af" },
        xaxis: { title: "Wavelength (nm)", gridcolor: "#374151" },
        yaxis: { title: "Transmittance", gridcolor: "#374151", range: [0, 1.05] },
        margin: { t: 20, b: 40, l: 50, r: 20 }, autosize: true,
        legend: { x: 0.6, y: 0.99, bgcolor: "rgba(0,0,0,0.3)", font: { size: 11 } },
      }} />
    </>
  );
}
