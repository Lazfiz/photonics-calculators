"use client";

import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { PHOTOCATHODE_DARK_EMISSION, planarTransitTime, vacuumTransitBandwidth } from "../../../physics/detectors/photoemission";
import { combinedBandwidth } from "../../../physics/detectors/photodiode-rc";
import { shotNoiseCurrent } from "../../../physics/detectors/noise";
import { FA_PER_CM2, vacuumPhotodiodeSummary } from "../../../physics/detectors/vacuum-photodiode";
import { T0_CELSIUS } from "../../../physics/constants";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const fmt = (x: number, digits = 2) => (Number.isFinite(x) ? x.toExponential(digits) : "—");
const fix = (x: number, digits = 2) => (Number.isFinite(x) ? x.toFixed(digits) : "—");

// Defaults: a UV vacuum photodiode with a 100 mm² K₂CsSb cathode 2 mm from a planar anode, read across a 50 Ω load.
export default function VacuumPhotodiodePage() {
  const [qeRaw, setQuantumEff] = useURLState("quantumEff", 0.25);
  const [wavelengthRaw, setWavelength] = useURLState("wavelength", 300); // nm
  const [powerRaw, setIncidentPower] = useURLState("incidentPower", 1e-6); // W
  const [phiRaw, setWorkFunction] = useURLState("workFunction", 2.0); // eV
  const [voltageRaw, setAnodeVoltage] = useURLState("anodeVoltage", 100); // V
  const [gapRaw, setGap] = useURLState("gap", 2); // mm
  const [areaRaw, setCathodeArea] = useURLState("cathodeArea", 100); // mm²
  const [loadRaw, setLoadResistance] = useURLState("loadResistance", 50); // Ω
  const [tempRaw, setTemperature] = useURLState("temperature", 25); // °C
  const [darkRaw, setDarkEmission] = useURLState("darkEmission", 0.02); // fA/cm² at 25 °C
  const [strayRaw, setStrayCapacitance] = useURLState("strayCapacitance", 0); // pF

  const qe = clamp(qeRaw, 0, 1, 0.25);
  const wavelength_nm = clamp(wavelengthRaw, 100, 2000, 300);
  const power = clamp(powerRaw, 0, 1, 1e-6);
  const phi = clamp(phiRaw, 0.5, 6, 2.0);
  const voltage = clamp(voltageRaw, 1, 1e4, 100);
  const gap_mm = clamp(gapRaw, 0.1, 50, 2);
  const area_mm2 = clamp(areaRaw, 0.1, 1e4, 100);
  const load = clamp(loadRaw, 1, 1e9, 50);
  const T = clamp(tempRaw, -200, 300, 25) + T0_CELSIUS;
  const dark_fA = clamp(darkRaw, 1e-6, 1e6, 0.02);
  const stray_pF = clamp(strayRaw, 0, 1000, 0);

  const gap = gap_mm * 1e-3;
  const stray = stray_pF * 1e-12;
  const r = vacuumPhotodiodeSummary({
    qe, wavelength: wavelength_nm * 1e-9, power, phi, voltage, gap, area: area_mm2 * 1e-6, load, temperature: T,
    darkEmission25: dark_fA * FA_PER_CM2, strayCapacitance: stray,
  });
  const { responsivity: resp, photocurrent: iPhoto, darkCurrent: iDark, barrier: psi, transitTime: transit, transitBandwidth: fTransit } = r;
  const { gapCapacitance: capGap, capacitance, rcBandwidth: fRC, bandwidth, shotNoise: iShot, johnsonNoise: iJohnson } = r;
  const { snrDb, childLimit: iChild, overChild, loadDrop, loadCollapse } = r;
  const cutoff_nm = r.cutoff * 1e9;

  const powers = Array.from({ length: 121 }, (_, i) => 10 ** (-12 + i / 10)); // 1 pW to 1 W
  const noiseChart = [
    { x: powers, y: powers.map((p) => p * resp), type: "scatter" as const, mode: "lines" as const, name: "Photocurrent", line: { color: "#60a5fa" } },
    { x: powers, y: powers.map((p) => shotNoiseCurrent(p * resp + iDark, bandwidth)), type: "scatter" as const, mode: "lines" as const, name: "Shot noise", line: { color: "#34d399" } },
    { x: [powers[0], powers[powers.length - 1]], y: [iJohnson, iJohnson], type: "scatter" as const, mode: "lines" as const, name: "Johnson noise of the load", line: { color: "#f87171", dash: "dash" } },
    { x: [powers[0], powers[powers.length - 1]], y: [iChild, iChild], type: "scatter" as const, mode: "lines" as const, name: "Child's law limit", line: { color: "#fbbf24", dash: "dot" } },
  ];
  const volts = Array.from({ length: 121 }, (_, i) => 10 ** (1 + i / 40)); // 10 V to 10 kV
  const bwChart = [
    { x: volts, y: volts.map((v) => vacuumTransitBandwidth(planarTransitTime(gap, v)) / 1e9), type: "scatter" as const, mode: "lines" as const, name: "Transit limit", line: { color: "#60a5fa" } },
    { x: [volts[0], volts[volts.length - 1]], y: [fRC / 1e9, fRC / 1e9], type: "scatter" as const, mode: "lines" as const, name: "RC limit", line: { color: "#f87171", dash: "dash" } },
    { x: volts, y: volts.map((v) => combinedBandwidth(fRC, vacuumTransitBandwidth(planarTransitTime(gap, v))) / 1e9), type: "scatter" as const, mode: "lines" as const, name: "Combined", line: { color: "#34d399" } },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Quantum Efficiency" value={qeRaw} onChange={setQuantumEff} min={0} max={1} step="0.01" />
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelengthRaw} onChange={setWavelength} min={100} max={2000} step="10" />
        <ValidatedNumberInput label="Incident Power (W)" value={powerRaw} onChange={setIncidentPower} min={0} max={1} />
        <ValidatedNumberInput label="Photoemission Threshold (eV)" value={phiRaw} onChange={setWorkFunction} min={0.5} max={6} step="0.1" />
        <ValidatedNumberInput label="Anode Voltage (V)" value={voltageRaw} onChange={setAnodeVoltage} min={1} max={1e4} step="10" />
        <ValidatedNumberInput label="Cathode–Anode Gap (mm)" value={gapRaw} onChange={setGap} min={0.1} max={50} step="0.1" />
        <ValidatedNumberInput label="Cathode Area (mm²)" value={areaRaw} onChange={setCathodeArea} min={0.1} max={1e4} />
        <ValidatedNumberInput label="Load Resistance (Ω)" value={loadRaw} onChange={setLoadResistance} min={1} max={1e9} />
        <ValidatedNumberInput label="Cathode Temperature (°C)" value={tempRaw} onChange={setTemperature} min={-200} max={300} />
        <ValidatedNumberInput label="Dark Emission at 25 °C (fA/cm²)" value={darkRaw} onChange={setDarkEmission} min={1e-6} max={1e6} />
        <ValidatedNumberInput label="Stray Capacitance (pF, anode + wiring)" value={strayRaw} onChange={setStrayCapacitance} min={0} max={1000} step="0.5" />
      </div>
      <div role="group" aria-label="Photocathode dark emission" className="flex flex-wrap items-center gap-2 mb-8 text-sm">
        <span className="text-legend">Dark emission at 25 °C (Burle Table I):</span>
        {PHOTOCATHODE_DARK_EMISSION.map((p) => {
          const v = +(p.jDark25 / FA_PER_CM2).toPrecision(6); // no 92.00000000000001
          return (
            <button key={p.name} onClick={() => setDarkEmission(v)} aria-pressed={Math.abs(dark_fA - v) < 1e-9 * v}
              className={`px-3 py-1 rounded ${Math.abs(dark_fA - v) < 1e-9 * v ? "bg-screen text-phosphor" : "bg-raised text-legend border border-legend-3/50"}`}>
              {p.name}: {Number(v.toPrecision(3))} fA/cm²
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ResultCard label="Responsivity" value={`${fix(resp * 1e3, 3)} mA/W`} subtext={`Threshold ${fix(cutoff_nm, 0)} nm (hc/φ)`} />
        <ResultCard label="Photocurrent" value={`${fmt(iPhoto)} A`} status={overChild ? "orange" : "green"} subtext={`${fmt(iPhoto * load)} V across the load`} />
        <ResultCard label="Thermionic Dark Current" value={`${fmt(iDark)} A`} subtext={`${Number(dark_fA.toPrecision(3))} fA/cm² at 25 °C, scaled to T over an effective ψ = ${fix(psi, 3)} eV`} />
        <ResultCard label="Space-Charge Limit" value={`${fmt(iChild)} A`} status={overChild ? "orange" : undefined} subtext={overChild ? "Photo + dark current exceed Child's law" : "Child's law; nonlinearity starts well below it"} />
        <ResultCard label="Transit Time" value={`${fix(transit * 1e12, 1)} ps`} subtext={`Transit limit ${fix(fTransit / 1e9, 3)} GHz (0.553/τ)`} />
        <ResultCard label="Capacitance" value={`${fix(capacitance * 1e12, 3)} pF`} subtext={`gap ε₀A/d ${fix(capGap * 1e12, 3)} pF + stray ${fix(stray_pF, 2)} pF; RC limit ${fix(fRC / 1e9, 3)} GHz`} />
        <ResultCard label="Bandwidth" value={`${fix(bandwidth / 1e9, 3)} GHz`} subtext="1/√(1/f_RC² + 1/f_tr²), used as the noise bandwidth" />
        <ResultCard label="SNR" value={`${fix(snrDb, 1)} dB`} status={snrDb < 0 ? "red" : "green"}
          subtext={`20·log₁₀(I/σ) in B; shot ${fmt(iShot)} A, Johnson (load at 25 °C) ${fmt(iJohnson)} A rms`} />
      </div>

      {loadCollapse && (
        <p className="mb-6 text-sm text-signal">
          DC load line: I<sub>ph</sub>·R<sub>L</sub> = {fix(loadDrop, 1)} V against a {fix(voltage, 0)} V bias. The load drops that voltage out of the
          bias, so the anode voltage collapses and the current is limited to about V/R<sub>L</sub> = {fmt(voltage / load)} A. The results
          above assume the full bias on the gap.
        </p>
      )}

      <h2 className="text-xl font-semibold mb-2">Key Formulas</h2>
      <div className="bg-module rounded-lg p-4 mb-6 space-y-1 text-sm font-mono text-legend-2">
        <p>R = η·q·λ/(h·c) for λ ≤ hc/φ; I<sub>ph</sub> = P·R</p>
        <p>J<sub>th</sub> = A₀·T²·exp(−ψ/k<sub>B</sub>T), A₀ = 4π·m<sub>e</sub>·k<sub>B</sub>²·q/h³, ψ = k<sub>B</sub>T₂₅·ln(A₀T₂₅²/J₂₅) from the 25 °C dark emission</p>
        <p>τ = d·√(2m<sub>e</sub>/(qV)); f<sub>tr</sub> = 0.553/τ; f<sub>RC</sub> = 1/(2π·R<sub>L</sub>·(ε₀A/d + C<sub>s</sub>))</p>
        <p>σ<sub>I</sub>² = 2q(I<sub>ph</sub> + I<sub>th</sub>)B + 4k<sub>B</sub>T<sub>L</sub>·B/R<sub>L</sub></p>
        <p>I<sub>max</sub> = (4ε₀/9)·√(2q/m<sub>e</sub>)·V<sup>3/2</sup>·A/d² (Child)</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartPanel data={noiseChart} layout={{
          xaxis: { title: "Incident Power (W)", type: "log", gridcolor: "#374151" },
          yaxis: { title: "Current (A)", type: "log", gridcolor: "#374151" },
        }} title="Signal and Noise vs Power" />
        <ChartPanel data={bwChart} layout={{
          xaxis: { title: "Anode Voltage (V)", type: "log", gridcolor: "#374151" },
          yaxis: { title: "Bandwidth (GHz)", type: "log", gridcolor: "#374151" },
        }} title="Bandwidth vs Voltage" />
      </div>
    </>
  );
}
