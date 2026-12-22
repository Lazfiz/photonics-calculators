"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import { useURLState } from "../../../hooks/use-url-state";
import { cutoffWavelength } from "../../../physics/detectors/ingaas";
import { SEMICONDUCTOR_GAPS, type SemiconductorGap, type SemiconductorId } from "../../../physics/materials/bandgap";
import { T0_CELSIUS } from "../../../physics/constants";

export const COLORS: Record<SemiconductorId, string> = {
  GaAs: "#f87171", InP: "#60a5fa", GaP: "#34d399", Si: "#f59e0b", Ge: "#22d3ee",
  InAs: "#ec4899", GaSb: "#84cc16", InSb: "#fb923c", GaN: "#06b6d4", InGaAs: "#c77a4a",
};
// Band-gap sets live in materials/bandgap.ts (Si, Ge: Sze 1981; III–V: Vurgaftman et al. 2001; GaP is its X (indirect) gap).
const SEMICONDUCTORS: Record<string, SemiconductorGap & { color: string }> = Object.fromEntries(
  (Object.keys(SEMICONDUCTOR_GAPS) as SemiconductorId[]).map((id) => [id, { ...SEMICONDUCTOR_GAPS[id], color: COLORS[id] }]),
);

/** Absorption edge hc/E_g in nm for E_g in eV. */
const egToWavelength = (eg: number) => cutoffWavelength(eg) * 1e9;

const T_MIN = 10;
const T_MAX = 700;
/** Chart temperatures, K: T_MIN to T_MAX in 3 K steps. */
const TEMPS = Array.from({ length: (T_MAX - T_MIN) / 3 + 1 }, (_, i) => T_MIN + i * 3);

export default function SemiconductorBandgapPage() {
  const [materialsParam, setMaterials] = useURLState("materials", "GaAs,InP,Si,GaN,InGaAs");
  const selected = useMemo(() => Object.keys(SEMICONDUCTORS).filter((id) => materialsParam.split(",").includes(id)), [materialsParam]);
  const [temperatureRaw, setTemperature] = useURLState("temperature", 300);
  const temperature = Number.isFinite(temperatureRaw) ? Math.min(T_MAX, Math.max(T_MIN, temperatureRaw)) : 300;

  const toggle = (key: string) =>
    setMaterials(Object.keys(SEMICONDUCTORS).filter((id) => (id === key ? !selected.includes(id) : selected.includes(id))).join(","));

  const bandgaps = useMemo(() => {
    return selected.map(key => {
      const s = SEMICONDUCTORS[key];
      return { key, ...s, Eg: s.bandGap(temperature) };
    });
  }, [selected, temperature]);

  // The charts span the slider (T_MIN–T_MAX) and mark the selected temperature.
  const chartData = useMemo(() => {
    return selected.flatMap(key => {
      const s = SEMICONDUCTORS[key];
      return [
        { x: TEMPS, y: TEMPS.map(s.bandGap), type: "scatter" as const, mode: "lines" as const, name: s.name, line: { color: s.color, width: 2 } },
        { x: [temperature], y: [s.bandGap(temperature)], type: "scatter" as const, mode: "markers" as const, name: `${s.name} at ${temperature} K`, showlegend: false, marker: { color: s.color, size: 8 } },
      ];
    });
  }, [selected, temperature]);

  const wlChart = useMemo(() => {
    return selected.flatMap(key => {
      const s = SEMICONDUCTORS[key];
      return [
        { x: TEMPS, y: TEMPS.map(T => egToWavelength(s.bandGap(T))), type: "scatter" as const, mode: "lines" as const, name: s.name, line: { color: s.color, width: 2, dash: "dash" } },
        { x: [temperature], y: [egToWavelength(s.bandGap(temperature))], type: "scatter" as const, mode: "markers" as const, name: `${s.name} at ${temperature} K`, showlegend: false, marker: { color: s.color, size: 8 } },
      ];
    });
  }, [selected, temperature]);

  // Visible band, λ = 380–750 nm across the whole temperature axis.
  const visRegion = useMemo(() => [{ x: [T_MIN, T_MAX, T_MAX, T_MIN], y: [380, 380, 750, 750], type: "scatter" as const, fill: "toself" as const, fillcolor: "rgba(250,204,21,0.08)", line: { color: "transparent" }, name: "Visible", showlegend: false, hoverinfo: "skip" as const }], []);

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        {Object.entries(SEMICONDUCTORS).map(([key, s]) => (
          <button key={key} onClick={() => toggle(key)} aria-pressed={selected.includes(key)} className={`px-3 py-1.5 rounded text-sm border ${selected.includes(key) ? "border-phosphor-dim bg-phosphor/10 text-phosphor" : "border-legend-3/35 text-legend-3"}`}>{s.name}{s.direct ? "" : " (ind)"}</button>
        ))}
      </div>

      <div className="mb-8">
        <label className="block text-sm text-legend-2 mb-1">Temperature: {temperature} K ({(temperature - T0_CELSIUS).toFixed(0)} °C)</label>
        <input type="range" aria-label="Temperature (K)" min={T_MIN} max={T_MAX} step={5} value={temperature} onChange={e => setTemperature(+e.target.value)} />
      </div>

      <div className="bg-module rounded-lg p-4 mb-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        {bandgaps.map(b => (
          <div key={b.key}>
            <div className="text-xs text-legend-3">{b.name}</div>
            <div className="text-lg font-bold">{b.Eg.toFixed(3)} eV</div>
            <div className="text-xs text-legend-3">λ<sub>edge</sub> = {egToWavelength(b.Eg).toFixed(0)} nm | {b.direct ? "Direct" : "Indirect"}</div>
          </div>
        ))}
      </div>

      <div className="bg-module rounded-lg p-4 mb-6">
        <h2 className="text-sm font-bold mb-2">Bandgap Energy vs Temperature</h2>
        <ChartPanel data={chartData} layout={{ paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#9ca3af" }, xaxis: { title: "Temperature (K)", gridcolor: "#374151" }, yaxis: { title: "E_g (eV)", gridcolor: "#374151" }, legend: { orientation: "h", y: -0.25 }, margin: { t: 20, b: 70, l: 60, r: 20 } }} />
      </div>

      <div className="bg-module rounded-lg p-4">
        <h2 className="text-sm font-bold mb-2">Absorption Edge Wavelength vs Temperature (shaded: visible, 380–750 nm)</h2>
        <ChartPanel data={[...wlChart, ...visRegion]} layout={{ paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#9ca3af" }, xaxis: { title: "Temperature (K)", gridcolor: "#374151" }, yaxis: { title: "λ_edge (nm)", gridcolor: "#374151", type: "log" }, legend: { orientation: "h", y: -0.25 }, margin: { t: 20, b: 70, l: 60, r: 20 } }} />
      </div>

      <div className="mt-8 bg-module rounded-lg p-4 text-sm text-legend-2">
        <p className="font-mono bg-raised p-2 rounded mb-2">E<sub>g</sub>(T) = E<sub>g0</sub> − αT² / (T + β)</p>
        <p className="font-mono bg-raised p-2 rounded mb-2">λ<sub>edge</sub> = hc / E<sub>g</sub> = 1239.84 / E<sub>g</sub>(eV) nm</p>
        <p className="font-mono bg-raised p-2 rounded">E<sub>g</sub>(In<sub>x</sub>Ga<sub>1−x</sub>As) = (1−x)·E<sub>g,GaAs</sub> + x·E<sub>g,InAs</sub> − 0.477·x(1−x) eV</p>
      </div>
    </>
  );
}
