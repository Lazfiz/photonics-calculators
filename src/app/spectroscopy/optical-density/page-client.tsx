"use client";

import SimpleLineChart from "../../../components/simple-line-chart";
import ResultCard from "../../../components/result-card";
import InputSlider from "../../../components/input-slider";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { absorbanceFromTransmittance, attenuationDb, transmittance } from "../../../physics/spectroscopy/lambert-beer-law";

const odPresets = [0.1, 0.3, 1, 2, 3, 4, 6];
const OD_MAX = 8, T_MIN = 1e-6, T_MAX = 100; // T in percent; T_MIN is OD 8
const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const round6 = (v: number) => +v.toPrecision(6); // the field that follows the other one
const fmtPct = (t: number) => (t >= 0.01 ? t.toPrecision(4) : t.toExponential(3));

export default function OpticalDensityPage() {
  const [transmissionRaw, setTransmission] = useURLState("transmission", 1); // %
  const [absorbanceRaw, setAbsorbance] = useURLState("absorbance", 2);
  const [modeRaw, setMode] = useURLState("mode", "abs");

  const mode = modeRaw === "trans" ? "trans" : "abs";
  const transmission = clamp(transmissionRaw, T_MIN, T_MAX, 1);
  const absorbance = clamp(absorbanceRaw, 0, OD_MAX, 2);
  const od = mode === "abs" ? absorbance : absorbanceFromTransmittance(transmission / 100);
  const trans = mode === "trans" ? transmission : transmittance(absorbance) * 100;
  const filterFactor = 100 / trans;
  const stops = od * Math.log2(10);

  const grid = Array.from({ length: 300 }, (_, i) => (i / 299) * OD_MAX);
  const series = [
    { name: "Transmission (%)", color: "#60a5fa", points: grid.map((x) => ({ x, y: transmittance(x) * 100 })) },
    { name: "Absorbed or scattered (%)", color: "#f87171", dashed: true, points: grid.map((x) => ({ x, y: x > 0 ? (1 - transmittance(x)) * 100 : null })) }, // log axis: skip 0
    { name: "Current", color: "#34d399", showPoints: true, points: [{ x: od, y: trans }] },
  ];

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        {odPresets.map((preset) => (
          <button key={preset} onClick={() => { setAbsorbance(preset); setMode("abs"); }} aria-pressed={mode === "abs" && absorbance === preset} className={`rounded-full border px-3 py-1 text-sm transition ${mode === "abs" && absorbance === preset ? "border-phosphor-dim bg-phosphor/10 text-phosphor" : "border-legend-3/35 bg-module text-legend hover:border-legend-3"}`}>
            OD {preset}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <InputSlider label="Optical density (OD)" value={mode === "abs" ? absorbanceRaw : round6(od)} onChange={(v) => { setAbsorbance(v); setMode("abs"); }} min={0} max={OD_MAX} step={0.01} />
        <ValidatedNumberInput label="Transmission (%)" value={mode === "trans" ? transmissionRaw : round6(trans)} onChange={(v) => { setTransmission(v); setMode("trans"); }} min={T_MIN} max={T_MAX} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ResultCard label="Optical density" value={od.toFixed(3)} subtext="OD = −log₁₀ T" />
        <ResultCard label="Transmission" value={`${fmtPct(trans)} %`} subtext={`blocked ${fmtPct(100 - trans)} %`} />
        <ResultCard label="Attenuation" value={`${attenuationDb(od).toFixed(1)} dB`} subtext="10 · OD" />
        <ResultCard label="Filter factor 1/T" value={filterFactor < 1e5 ? filterFactor.toPrecision(4) : filterFactor.toExponential(3)} subtext={`${stops.toFixed(2)} photographic stops (log₂ 1/T)`} />
      </div>

      <div className="bg-module rounded-lg p-4 mb-6">
        <h3 className="text-lg font-semibold mb-2">Reference Values</h3>
        <div className="grid grid-cols-2 gap-1 text-sm text-legend">
          {odPresets.map((p) => (
            <p key={p}>OD <span className="text-legend">{p}</span> → <span className="text-legend">{(transmittance(p) * 100).toPrecision(4)}%</span> T</p>
          ))}
        </div>
      </div>

      <div className="bg-module rounded-lg p-4 mb-6 text-sm text-legend space-y-1">
        <p><span className="text-legend font-mono">OD = −log₁₀(T)</span></p>
        <p><span className="text-legend font-mono">T = 10^(−OD)</span></p>
        <p><span className="text-legend font-mono">Attenuation (dB) = 10 log₁₀(1/T) = 10 × OD</span></p>
        <p>
          A neutral-density filter labelled &quot;ND 2.0&quot; or &quot;OD 2&quot; transmits 1 %. Photographic ND numbers
          are filter factors instead (ND8 = 1/T = 8, three stops, OD 0.9). For a sample, OD counts everything that
          leaves the beam, scattering included; absorbance counts only absorption, and the two agree for a clear
          solution. The transmission entered here can&apos;t exceed 100 %.
        </p>
        <p className="text-legend-3">Reference: IUPAC Compendium of Chemical Terminology (Gold Book), &quot;absorbance&quot; and &quot;transmittance&quot;.</p>
      </div>

      <SimpleLineChart title="Transmission and loss vs optical density" xLabel="Optical Density (OD)" yLabel="Percentage (%)" yScale="log" series={series} />
    </>
  );
}
