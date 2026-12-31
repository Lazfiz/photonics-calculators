"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import { finiteXY, fmtNum, fmtPower, fmtTime } from "../../../components/eye-limit-labels";
import LaserSafetyDisclaimer from "../../../components/laser-safety-disclaimer";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  AMBIENT_C, FILTER_MATERIALS, filterTemperatureRise, timeToTemperatureRise, type FilterMaterialKey, type HeatDeposition,
} from "../../../physics/laser-safety/filter-heating";

export default function ThermalLensHazardPage() {
  const [power, setPower] = useURLState("power", 2000, { min: 0, max: 1e9 }); // mW
  const [beamDiameter, setBeamDiameter] = useURLState("beamDiameter", 5, { min: 0.001, max: 1e4 }); // mm, 1/e²
  const [exposureTime, setExposureTime] = useURLState("exposureTime", 5, { min: 1e-9, max: 30000 }); // s
  const [materialKey, setMaterialKey] = useURLState("material", "polycarbonate");
  const [absorption, setAbsorption] = useURLState("absorption", 0.95, { min: 0, max: 1 }); // fraction of the incident power
  const [depositionKey, setDepositionKey] = useURLState("deposition", "surface");
  const [thickness, setThickness] = useURLState("thickness", 3, { min: 0.01, max: 1000 }); // mm

  // Gaussian beam heating an insulated plate: src/physics/laser-safety/filter-heating.ts. SI inside.
  const key: FilterMaterialKey = Object.hasOwn(FILTER_MATERIALS, materialKey) ? (materialKey as FilterMaterialKey) : "polycarbonate";
  const material = FILTER_MATERIALS[key];
  const deposition: HeatDeposition = depositionKey === "volume" ? "volume" : "surface";
  const pAbs = Math.max(power, 0) * 1e-3 * Math.min(Math.max(absorption, 0), 1);
  const d = Math.max(beamDiameter, 1e-3) * 1e-3;
  const L = Math.max(thickness, 0.01) * 1e-3;
  const t = Math.min(Math.max(exposureTime, 1e-9), 3e4);
  const dTAllowed = material.tg - AMBIENT_C;

  const dT = filterTemperatureRise(pAbs, d, L, t, material, deposition);
  const tSoft = useMemo(() => timeToTemperatureRise(dTAllowed, pAbs, d, L, material, deposition), [dTAllowed, pAbs, d, L, material, deposition]);
  const pMaxAbs = dT > 0 ? (pAbs * dTAllowed) / dT : Infinity;
  const fails = dT >= dTAllowed;
  const meanIrradiance = (Math.max(power, 0) * 1e-3) / ((Math.PI * d * d) / 4) / 1e4; // W/cm²

  const chartData = useMemo(() => {
    const tMin = Math.min(1e-3, t / 3); // s, the range always contains the exposure time
    const tMax = Math.max(1e3, 3 * t);
    const ts = Array.from({ length: 121 }, (_, i) => tMin * Math.pow(tMax / tMin, i / 120));
    const rise = finiteXY(ts, ts.map((x) => filterTemperatureRise(pAbs, d, L, x, material, deposition)));
    const here = finiteXY([t], [filterTemperatureRise(pAbs, d, L, t, material, deposition)]);
    return [
      { ...rise, type: "scatter", mode: "lines", name: "ΔT", line: { color: "#f87171" } },
      { x: [tMin, tMax], y: [dTAllowed, dTAllowed], type: "scatter", mode: "lines", name: "To T_g", line: { color: "#fbbf24", dash: "dash" } },
      { ...here, type: "scatter", mode: "markers", name: "Your exposure", marker: { color: "#ffffff", size: 8 } },
    ];
  }, [pAbs, d, L, t, material, deposition, dTAllowed]);

  const selectClass = "mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend";
  return (
    <>
      <LaserSafetyDisclaimer />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Laser power on the filter (mW)" value={power} onChange={setPower} min={0} max={1e9} step="any" />
        <ValidatedNumberInput label="Beam diameter on the filter, 1/e² (mm)" value={beamDiameter} onChange={setBeamDiameter} min={0.001} max={1e4} step="any" />
        <div>
          <ValidatedNumberInput label="Exposure time (s)" value={exposureTime} onChange={setExposureTime} min={1e-9} max={30000} step="any" />
          <p className="text-xs text-legend-3 mt-2">EN 207 tests eyewear against a CW beam for 5 s (50 pulses for pulsed lasers).</p>
        </div>
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Filter or lens material</span>
          <select value={key} onChange={(e) => setMaterialKey(e.target.value)} className={selectClass}>
            {(Object.keys(FILTER_MATERIALS) as FilterMaterialKey[]).map((k) => (
              <option key={k} value={k}>
                {FILTER_MATERIALS[k].label}
              </option>
            ))}
          </select>
        </label>
        <div>
          <ValidatedNumberInput label="Fraction of the power absorbed" value={absorption} onChange={setAbsorption} min={0} max={1} step="any" />
          <p className="text-xs text-legend-3 mt-2">
            An absorbing filter at its design wavelength takes nearly all of it (the rest is reflected); a clear lens a
            fraction of a percent.
          </p>
        </div>
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">The power is absorbed</span>
          <select value={deposition} onChange={(e) => setDepositionKey(e.target.value)} className={selectClass}>
            <option value="surface">near the front face (absorbing filter)</option>
            <option value="volume">evenly through the thickness (weak absorber)</option>
          </select>
        </label>
        <ValidatedNumberInput label="Thickness (mm)" value={thickness} onChange={setThickness} min={0.01} max={1000} step="any" />
      </div>

      {Number.isFinite(dT) ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
          <ResultCard
            label={`Temperature rise at the beam centre after ${fmtTime(t)}`}
            value={`${fmtNum(dT)} K`}
            status={fails ? "red" : dT > dTAllowed / 2 ? "yellow" : "green"}
            subtext={`${fmtNum(AMBIENT_C + dT)} °C against T_g = ${material.tg} °C: ${fails ? "the filter softens" : "below the glass transition"}`}
          />
          <ResultCard label={`Time to reach T_g (${material.tg} °C)`} value={fmtTime(tSoft)} status={fails ? "red" : "blue"} />
          <ResultCard
            label={`Largest absorbed power for ${fmtTime(t)}`}
            value={fmtPower(pMaxAbs)}

            subtext={`Absorbed now: ${fmtPower(pAbs)}`}
          />
          <ResultCard label="Mean irradiance on the filter, P/(πd²/4)" value={`${fmtNum(meanIrradiance)} W/cm²`} />
        </div>
      ) : (
        <p className="text-signal mb-6">Enter a positive beam diameter and thickness.</p>
      )}

      <ChartPanel
        data={chartData}
        layout={{ xaxis: { title: "Exposure time (s)", type: "log" }, yaxis: { title: "Temperature rise (K)", type: "log" } }}
        title="Temperature rise at the beam centre"
      />
      <p className="text-xs text-legend-3 mt-2 mb-6">
        Rise against exposure time (log scales); dashed: the rise that takes the material from {AMBIENT_C} °C to its glass
        transition.
      </p>

      <div className="text-sm text-legend-2 space-y-2">
        <p>
          Heat conduction from a Gaussian beam into a laterally infinite plate with insulated faces (Carslaw &amp; Jaeger).
          Absorbed near the front face, the rise is √2 P/(π<sup>1.5</sup>{" "}K w) · arctan(√(8κt)/w) while the heat stays
          within the thickness (it tends to Lax&apos;s P/(√(2π) K w)), plus the heat reflected by the back face; absorbed
          evenly, it is P/(4πKL) · ln(1 + 8κt/w²). w is the 1/e² radius, κ = K/(ρc).
        </p>
        <p>
          The rise is proportional to the absorbed power. No cooling by air or the frame is included, so long exposures
          are overstated. Plastics soften at their glass transition (polycarbonate ≈ 145 °C, PMMA ≈ 105 °C), and dyes can
          bleach before that; glass can crack from thermal stress at a far smaller rise than its 557 °C transition. These
          are estimates: eyewear is rated by test (EN 207 LB numbers), and the rating on the frame takes precedence.
        </p>
        <p>
          Checked against a range, not an exact value: a US government test of 1979 (HEW Publication (FDA) 79-8086, pp. 15–16)
          does not name the plastics it exposed. First visible damage after 1 s in an argon beam of 1.8 mm came at 6 to 18
          W/cm² on six plastic samples and at 122 to 287 W/cm² on six glass ones. Both ranges lie between the two absorption
          cases here: absorption near the front face reaches the glass transition at a lower irradiance, even absorption only
          at a higher one. For an absorbing filter use the front face. The comparison says nothing about the eyewear you have.
        </p>
      </div>
    </>
  );
}
