"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { filmPathDifference, firstReflectionExtrema, netReflectionPhase } from "../../../physics/thin-film/interference";
import { reflectanceSpectrum } from "../../../physics/thin-film/transfer-matrix";

export default function InterferenceConditionsPage() {
  const [nFilm, setNFilm] = useURLState("nFilm", 1.38, { min: 0.1, max: 10 });
  const [thickness, setThickness] = useURLState("thickness", 100, { min: 1, max: 1e5 });
  const [nIncident, setNIncident] = useURLState("nIncident", 1.0, { min: 0.1, max: 10 });
  const [nSubstrate, setNSubstrate] = useURLState("nSubstrate", 1.52, { min: 0.1, max: 10 });

  const chartData = useMemo(() => {
    const wls = Array.from({ length: 300 }, (_, i) => 300 + i * 2);
    // Exact single-film reflectance; its extrema are the interference conditions below.
    const stack = { incident: nIncident, layers: [{ n: nFilm, thickness: thickness * 1e-9 }], substrate: { n: nSubstrate } };
    const R = reflectanceSpectrum(stack, wls.map((wl) => wl * 1e-9));
    return [
      { x: wls, y: R, type: "scatter" as const, mode: "lines" as const, name: "Reflectance", line: { color: "#60a5fa" } },
    ];
  }, [nFilm, thickness, nIncident, nSubstrate]);

  const opd = filmPathDifference(nFilm, thickness * 1e-9) * 1e9; // nm
  const phase = netReflectionPhase(nIncident, nFilm, nSubstrate);
  const extrema = firstReflectionExtrema(nIncident, nFilm, nSubstrate, thickness * 1e-9);
  const formatNm = (m: number) => (Number.isFinite(m) ? `${(m * 1e9).toFixed(1)} nm` : "—");

  return (
    <>
            
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label="n (film)" value={nFilm} onChange={setNFilm} min={0.1} max={10} step="0.01" />
        <ValidatedNumberInput label="Thickness (nm)" value={thickness} onChange={setThickness} min={1} max={1e5} step="1" />
        <ValidatedNumberInput label="n (incident)" value={nIncident} onChange={setNIncident} min={0.1} max={10} step="0.01" />
        <ValidatedNumberInput label="n (substrate)" value={nSubstrate} onChange={setNSubstrate} min={0.1} max={10} step="0.01" />
        <div className="rounded-lg border border-seam bg-module p-4">
          <p className="text-sm text-legend">Net reflection phase shift (from the index order)</p>
          <p className="mt-3 font-mono text-legend">{Number.isNaN(phase) ? "— (a face doesn’t reflect)" : phase === 0 ? "0 (both or neither reflection off a higher index)" : "π (one reflection off a higher index)"}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Optical Path Difference</p>
          <p className="text-xl font-bold text-legend">{opd.toFixed(1)} nm</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Longest constructive λ (m = 1)</p>
          <p className="text-xl font-bold text-legend">{formatNm(extrema.constructive)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Longest destructive λ</p>
          <p className="text-xl font-bold text-legend">{formatNm(extrema.destructive)}</p>
        </div>
      </div>

      <div className="bg-module rounded-lg p-4 mb-6">
        <h2 className="text-lg font-semibold mb-3 text-legend">Interference Conditions</h2>
        <div className="space-y-2 text-sm text-legend font-mono">
          <p>OPD = 2·n·d (normal incidence)</p>
          <p>Net phase 0: constructive 2nd = mλ, destructive 2nd = (m+½)λ</p>
          <p>Net phase π: constructive 2nd = (m+½)λ, destructive 2nd = mλ</p>
          <p>Each reflection off a higher index adds π</p>
        </div>
      </div>

      <div className="bg-module rounded-lg p-4">
        <ChartPanel data={chartData} layout={{
          paper_bgcolor: "transparent", plot_bgcolor: "transparent",
          font: { color: "#9ca3af" },
          xaxis: { title: "Wavelength (nm)", gridcolor: "#374151" },
          yaxis: { title: "Reflectance", gridcolor: "#374151" },
          margin: { t: 30, r: 30, b: 50, l: 70 },
          legend: { x: 0.02, y: 0.98 },
        }} />
      </div>
    </>
  );
}
