"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { gtiGdd, gtiGroupDelay, gtiPhase, gtiRoundTripPhase } from "../../../physics/wave-optics/gires-tournois";

export default function GiresTournoisPage() {
  const [reflectivity, setReflectivity] = useURLState("reflectivity", 0.7, { min: 0.01, max: 0.99 });
  const [thickness, setThickness] = useURLState("thickness", 500, { min: 0, max: 1e6 }); // nm
  const [n, setN] = useURLState("n", 2.3, { min: 1, max: 10 }); // refractive index of coating
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 100, max: 20000 }); // nm center
  const [bandwidth, setBandwidth] = useURLState("bandwidth", 100, { min: 0.1, max: 20000 }); // nm range to plot

  // Lossless GTI: front reflector R₁, 100 % back mirror (src/physics/wave-optics/gires-tournois.ts).
  const gti = useMemo(() => ({ R: reflectivity, n, d: thickness * 1e-9 }), [reflectivity, n, thickness]);
  // The plotted span is capped at λ, so the window never starts below λ/2.
  const span = Math.min(bandwidth, wavelength);
  const lambdas = useMemo(
    () => Array.from({ length: 400 }, (_, i) => wavelength - span / 2 + i * span / 400),
    [wavelength, span],
  );

  // The phase is wrapped to (−π, π], so it jumps by about 2π at each branch cut and a plain line would draw a vertical
  // stroke there. A null point breaks the line wherever |Δφ| between neighbouring points exceeds π.
  const phaseTrace = useMemo(() => {
    const x: number[] = [];
    const y: (number | null)[] = [];
    let prev = NaN;
    for (const l of lambdas) {
      const phi = gtiPhase(gti, l * 1e-9);
      if (!Number.isFinite(phi)) continue;
      if (Number.isFinite(prev) && Math.abs(phi - prev) > Math.PI) {
        x.push(l);
        y.push(null);
      }
      x.push(l);
      y.push(phi);
      prev = phi;
    }
    return { x, y, type: "scatter", mode: "lines", name: "Phase φ(λ)", line: { color: "#60a5fa", width: 2 }, yaxis: "y" };
  }, [gti, lambdas]);

  const chartData = useMemo(() => [
    phaseTrace,
    { x: lambdas, y: lambdas.map((l) => gtiGdd(gti, l * 1e-9) * 1e30), type: "scatter", mode: "lines", name: "GDD (fs²)", line: { color: "#f87171", width: 2 }, yaxis: "y2" },
  ], [gti, lambdas, phaseTrace]);

  const gdData = useMemo(() => [
    { x: lambdas, y: lambdas.map((l) => gtiGroupDelay(gti, l * 1e-9) * 1e15), type: "scatter", mode: "lines", name: "Group Delay (fs)", line: { color: "#fbbf24", width: 2 } },
  ], [gti, lambdas]);

  const layout1 = {
    paper_bgcolor: "transparent", plot_bgcolor: "transparent",
    font: { color: "#9ca3af" },
    xaxis: { title: "Wavelength (nm)", gridcolor: "#374151" },
    yaxis: { title: "Phase (rad)", gridcolor: "#374151" },
    yaxis2: { title: "GDD (fs²)", overlaying: "y", side: "right", gridcolor: "transparent", titlefont: { color: "#f87171" }, tickfont: { color: "#f87171" } },
    margin: { t: 30, r: 70, b: 50, l: 70 },
    legend: { x: 0.01, y: 0.99, bgcolor: "transparent" },
  };

  const layout2 = {
    paper_bgcolor: "transparent", plot_bgcolor: "transparent",
    font: { color: "#9ca3af" },
    xaxis: { title: "Wavelength (nm)", gridcolor: "#374151" },
    yaxis: { title: "Group Delay (fs)", gridcolor: "#374151" },
    margin: { t: 30, r: 30, b: 50, l: 70 },
  };

  const deltaCenter = gtiRoundTripPhase(gti, wavelength * 1e-9);
  const tauCenter = gtiGroupDelay(gti, wavelength * 1e-9) * 1e15; // fs
  const gddCenter = gtiGdd(gti, wavelength * 1e-9) * 1e30; // fs²

  return (
    <>
            
      <div className="bg-module border border-seam rounded-lg p-4 mb-6 text-sm text-legend space-y-1">
        <p><span className="text-legend">δ</span> = 4πnL / λ (round-trip phase)</p>
        <p><span className="text-legend">φ(δ)</span> = 2 arctan[(1−√R)/(1+√R) · tan(δ/2)]</p>
        <p><span className="text-legend">τ</span> = dφ/dω = (2nL/c)·(1−R) / (1+R+2√R·cos δ)</p>
        <p><span className="text-legend">GDD</span> = dτ/dω = 8n²L²√R(1−R)·sin δ / [c²·(1+R+2√R·cos δ)²]</p>
        <p className="text-legend">Key: a lossless GTI reflects all the power (|r|² = 1) at every δ; R₁ sets how sharply the phase varies</p>
        <p className="text-legend-2 text-xs">Model: lossless GTI with a front reflector of reflectance R₁ and a 100 % back mirror; the thickness is an effective optical thickness (a different mirror phase shifts the whole pattern). The front and back reflections have the same sign here, as for a dielectric layer on a metal mirror, so the delay peaks at δ = π; with opposite signs (the form in Kuhl &amp; Heppner 1986) it peaks at δ = 2πm instead.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Front Surface R₁" value={reflectivity} onChange={setReflectivity} min={0.01} max={0.99} step="0.01" />
        <ValidatedNumberInput label="Coating Thickness (nm)" value={thickness} onChange={setThickness} min={0} max={1e6} />
        <ValidatedNumberInput label="Refractive Index n" value={n} onChange={setN} min={1} max={10} step="0.01" />
        <ValidatedNumberInput label="Center λ (nm)" value={wavelength} onChange={setWavelength} min={100} max={20000} />
        <ValidatedNumberInput label="Plot Bandwidth (nm)" value={bandwidth} onChange={setBandwidth} min={0.1} max={20000} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Group Delay at Center λ</p>
          <p className="text-xl font-bold text-legend">{tauCenter.toFixed(2)} fs</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Round-trip Phase δ₀</p>
          <p className="text-xl font-bold text-legend">{(deltaCenter % (2 * Math.PI)).toFixed(3)} rad</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">GDD at Center λ</p>
          <p className="text-xl font-bold text-legend">{gddCenter.toFixed(1)} fs²</p>
        </div>
      </div>

      <div className="bg-module rounded-lg p-4 mb-8">
        <h2 className="text-sm text-legend-2 mb-2">Phase & GDD vs Wavelength</h2>
        <ChartPanel data={chartData} layout={layout1} />
      </div>

      <div className="bg-module rounded-lg p-4">
        <h2 className="text-sm text-legend-2 mb-2">Group Delay</h2>
        <ChartPanel data={gdData} layout={layout2} />
      </div>
    </>
  );
}
