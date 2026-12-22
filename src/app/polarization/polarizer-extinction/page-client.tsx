"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  analyzerTransmission, cascade, contrastDb as contrastDbOf, extinctionRatioFromDb,
} from "../../../physics/polarization/polarizer-extinction";

const DEG = Math.PI / 180;

export default function PolarizerExtinctionPage() {
  const [extinctionRatioDb, setExtinctionRatioDb] = useURLState("extinctionRatioDb", 30, { min: 0, max: 100 });
  const [transmissionPercent, setTransmissionPercent] = useURLState("transmissionPercent", 95, { min: 0, max: 100 });
  const [numPolarizersRaw, setNumPolarizers] = useURLState("numPolarizers", 2, { min: 1, max: 10 });
  const numPolarizers = Math.round(numPolarizersRaw);
  const [angleDeg, setAngleDeg] = useURLState("angleDeg", 0, { min: 0, max: 90 });

  const T_parallel = transmissionPercent / 100;
  const ER_linear = extinctionRatioFromDb(extinctionRatioDb);
  const T_perp = T_parallel / ER_linear;

  const transmitted = analyzerTransmission(T_parallel, T_perp, angleDeg * DEG);
  const contrastDb = contrastDbOf(T_parallel, transmitted);

  const { erDb: cascadedERdb, tPar: cascadedT } = cascade(T_parallel, extinctionRatioDb, numPolarizers);

  const angles = Array.from({ length: 361 }, (_, i) => i);
  const chartData = [
    {
      x: angles,
      y: angles.map(a => analyzerTransmission(T_parallel, T_perp, a * DEG) * 100),
      type: "scatter" as const, mode: "lines" as const,
      name: "Transmission",
      line: { color: "#60a5fa", width: 2 },
    },
    {
      x: [angleDeg], y: [transmitted * 100],
      type: "scatter" as const, mode: "markers" as const,
      name: "Current Angle",
      marker: { color: "#f87171", size: 10 },
    },
  ];

  const cascadedChart = useMemo(() => {
    const ns = Array.from({ length: 10 }, (_, i) => i + 1);
    return [
      {
        x: ns, y: ns.map(n => cascade(T_parallel, extinctionRatioDb, n).erDb),
        type: "bar" as const, name: "Cascaded ER (dB)",
        marker: { color: "#34d399" },
      },
    ];
  }, [T_parallel, extinctionRatioDb]);

  return (
    <>
            
      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <p className="text-legend text-sm font-mono">ER = T_max / T_min &nbsp;[linear]</p>
        <p className="text-legend text-sm font-mono mt-1">T(θ) = T∥·cos²θ + T⊥·sin²θ</p>
        <p className="text-legend text-sm font-mono mt-1">ER_cascaded = ER^n</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ValidatedNumberInput label="Extinction Ratio (dB)" value={extinctionRatioDb} onChange={setExtinctionRatioDb} min={0} max={100} step="0.1" />
        <ValidatedNumberInput label="Max Transmission (%)" value={transmissionPercent} onChange={setTransmissionPercent} min={0} max={100} step="0.1" />
        <ValidatedNumberInput label="Analyzer Angle (°)" value={angleDeg} onChange={setAngleDeg} min={0} max={90} step="0.1" />
        <ValidatedNumberInput label="Cascade Count" value={numPolarizersRaw} onChange={setNumPolarizers} min={1} max={10} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">T_parallel</p>
          <p className="text-2xl font-bold text-legend">{(T_parallel * 100).toFixed(1)}%</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">T_perpendicular</p>
          <p className="text-2xl font-bold text-legend">{(T_perp * 100).toExponential(2)}%</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Contrast T∥/T(θ) at {angleDeg}°</p>
          <p className="text-2xl font-bold text-legend">{Number.isFinite(contrastDb) ? `${contrastDb.toFixed(1)} dB` : "—"}</p>
          {!Number.isFinite(contrastDb) && (
            <p className="text-xs text-legend-3">
              {T_parallel === 0 ? "no transmission (T∥ = 0)" : "transmission at this angle underflows to 0: contrast unbounded"}
            </p>
          )}
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Cascaded ER</p>
          <p className="text-2xl font-bold text-legend">{cascadedERdb.toFixed(1)} dB</p>
          <p className="text-xs text-legend-3">T = {(cascadedT * 100).toFixed(1)}%</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-sm text-legend-2 mb-2">Transmission vs Angle</h2>
          <ChartPanel data={chartData} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            font: { color: "#9ca3af" },
            xaxis: { title: "Angle (°)", gridcolor: "#374151" },
            yaxis: { title: "Transmission (%)", gridcolor: "#374151" },
            margin: { t: 20, r: 20, b: 40, l: 60 },
          }} />
        </div>
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-sm text-legend-2 mb-2">Cascaded Extinction Ratio</h2>
          <ChartPanel data={cascadedChart} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            font: { color: "#9ca3af" },
            xaxis: { title: "Number of Polarizers", gridcolor: "#374151", dtick: 1 },
            yaxis: { title: "ER (dB)", gridcolor: "#374151" },
            margin: { t: 20, r: 20, b: 40, l: 60 },
          }} />
        </div>
      </div>
    </>
  );
}
