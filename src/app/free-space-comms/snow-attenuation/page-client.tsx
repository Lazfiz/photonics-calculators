"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { DB_PER_E_FOLD, KOSCHMIEDER } from "../../../physics/free-space-comms/atmospheric-attenuation";
import {
  MM_PER_HOUR, type SnowType, snowPowerLaw, snowSpecificAttenuation,
} from "../../../physics/free-space-comms/precipitation";

const fmt = (x: number, digits = 3) =>
  !Number.isFinite(x) ? "—" : x === 0 ? "0" : Math.abs(x) >= 0.01 && Math.abs(x) < 1e5 ? x.toPrecision(digits) : x.toExponential(2);
const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);

const SNOW_CURVES: readonly [SnowType, string, string][] = [
  ["dry", "dry snow", "#06b6d4"], ["wet", "wet snow", "#f43f5e"], ["dry-graz", "dry, older law", "#f59e0b"],
];

export default function SnowAttenuationPage() {
  const [rateRaw, setSnowRate] = useURLState("snowRate", 1); // mm/h water equivalent
  const [lambdaRaw, setWavelength] = useURLState("wavelength", 1550); // nm
  const [rangeRaw, setRange] = useURLState("range", 1); // km
  const [typeRaw, setSnowType] = useURLState("type", "dry");
  const snowRate = clamp(rateRaw, 0, 10, 1);
  const wavelength = clamp(lambdaRaw, 400, 2000, 1550);
  const range = clamp(rangeRaw, 0, 20, 1);
  const snowType: SnowType = typeRaw === "wet" || typeRaw === "dry-graz" ? typeRaw : "dry";

  const calc = useMemo(() => {
    const lambda = wavelength * 1e-9;
    const specific = snowSpecificAttenuation(snowRate * MM_PER_HOUR, lambda, snowType) * 1e3; // dB/km
    const total = specific * range;
    // Visibility whose Koschmieder extinction 3.912/V equals this (wavelength-flat) extinction.
    const visibility = specific > 0 ? KOSCHMIEDER / (specific / DB_PER_E_FOLD) : Infinity;
    return { ...snowPowerLaw(lambda, snowType), specific, total, transmittance: 10 ** (-total / 10), visibility };
  }, [snowRate, wavelength, range, snowType]);

  const plotData = useMemo(() => {
    const rates = Array.from({ length: 100 }, (_, i) => 0.1 + i * 0.1);
    const lambda = wavelength * 1e-9;
    return SNOW_CURVES.map(([t, name, color]) => ({
      x: rates,
      y: rates.map((S) => snowSpecificAttenuation(S * MM_PER_HOUR, lambda, t) * 1e3),
      type: "scatter", mode: "lines", name,
      line: { color, width: t === snowType ? 3 : 1.5 },
    }));
  }, [wavelength, snowType]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ValidatedNumberInput label="Snowfall rate (mm/h water equiv.)" value={snowRate} onChange={setSnowRate} min={0} max={10} step="0.1" />
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={400} max={2000} />
        <ValidatedNumberInput label="Link length (km)" value={range} onChange={setRange} min={0} max={20} step="0.1" />
        <div>
          <label htmlFor="snow-type" className="block text-sm text-legend-2 mb-1">Snow type</label>
          <select id="snow-type" value={snowType} onChange={(e) => setSnowType(e.target.value)}
            className="w-full bg-raised border border-legend-3/35 rounded-lg px-3 py-2 text-legend">
            <option value="dry">Dry snow</option>
            <option value="wet">Wet snow</option>
            <option value="dry-graz">Dry snow, older laser-link law (too low in light snow)</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <ResultCard label="Specific attenuation γ" value={`${fmt(calc.specific)} dB/km`}
          subtext={`a = ${calc.a.toFixed(4)}, b = ${calc.b}`} />
        <ResultCard main label="Path attenuation" value={`${fmt(calc.total)} dB`} subtext={`over ${range} km`} />
        <ResultCard label="Transmittance" value={`${fmt(calc.transmittance * 100, 4)} %`} />
        <ResultCard label="Koschmieder-equivalent visibility" value={Number.isFinite(calc.visibility) ? `${fmt(calc.visibility)} km` : "—"}
 subtext="3.912/V = this extinction; not a forecast" />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <h2 className="text-lg font-semibold mb-3">Specific attenuation at {wavelength} nm</h2>
        <ChartPanel bare data={plotData} layout={{
          xaxis: { title: "Snowfall rate (mm/h water equiv.)", color: "#9ca3af", gridcolor: "#374151" },
          yaxis: { title: "γ (dB/km)", color: "#9ca3af", gridcolor: "#374151" },
          paper_bgcolor: "transparent", plot_bgcolor: "transparent",
          margin: { t: 20, r: 20, b: 40, l: 60 }, font: { color: "#9ca3af" },
        }} />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 text-sm text-legend space-y-2">
        <h2 className="text-lg font-semibold">Model</h2>
        <p className="font-mono">γ = a·S^b [dB/km];  dry: a = 14.16, b = 0.915;  wet: a = 1.023×10⁻⁴ λ + 3.7855466, b = 0.72;  older dry law: a = 5.42×10⁻⁵ λ + 5.4958776, b = 1.38</p>
        <p>
          Dry snow follows snowflakes counted and measured with a camera in Oklahoma (Bukovčić et al., 2021): visibility
          V = 1.2 S<sup>−0.915</sup> km, turned into loss with 3.912/V. Seven of nine older visibility laws lie close to it. Snowflakes are much
          larger than the wavelength, so this law has no wavelength in it.
        </p>
        <p>
          Wet snow, and the older dry-snow law, come from the TU Graz FSO group (Sheikh Muhammad et al., ICTON 2005; Awan, PhD thesis 2010, eq. 3.29),
          λ in nm; Awan applies wet snow below 500 m elevation and dry snow above. The source calls S the precipitation rate recorded at weather stations without saying more; it is read
          here as mm/h of melted water, and λ changes a by under 3 % across 780–1600 nm. Papers on laser links often quote the
          older dry-snow law. In light snow it gives far too little loss: at 0.1 mm/h it means a visibility of 73 km, where the
          measurements give about 10 km.
        </p>
        <p className="text-legend-3">
          Snowflake density, size and wetness vary widely, so at one and the same rate the real loss can be two to three times higher or lower.
          Snow on the windows of the terminals, a common cause of outages, is not modelled.
        </p>
      </div>
    </>
  );
}
