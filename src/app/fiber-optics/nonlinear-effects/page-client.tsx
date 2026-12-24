"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  effectiveLength, nonlinearPhase, sbsLinewidthFactor, xpmPhaseMax,
} from "../../../physics/fiber-optics/fiber-nonlinear";
import { NONLINEAR_POLARIZATIONS, nonlinearSummary, toDb, type NonlinearPolarization } from "../../../physics/fiber-optics/nonlinear-effects";

// Polarization factors K (threshold × K) for SBS and SRS; sources in fiber-nonlinear.ts.
const POLARIZATIONS: Record<NonlinearPolarization, { label: string; sbs: number; srs: number }> = {
  copolarized: { label: "Co-polarized (PM fibre, worst case)", ...NONLINEAR_POLARIZATIONS.copolarized },
  standard: { label: "Standard fibre (random birefringence)", ...NONLINEAR_POLARIZATIONS.standard },
  scrambled: { label: "Standard fibre, scrambled pump", ...NONLINEAR_POLARIZATIONS.scrambled },
};

export default function NonlinearEffectsPage() {
  const [power, setPower] = useURLState("power", 10, { min: -30, max: 40 }); // dBm launch power per channel
  const [length, setLength] = useURLState("length", 80, { min: 0, max: 5000 }); // km
  const [effectiveArea, setEffectiveArea] = useURLState("effectiveArea", 80, { min: 1, max: 1000 }); // µm²
  const [alpha, setAlpha] = useURLState("alpha", 0.2, { min: 0, max: 10 }); // dB/km attenuation
  const [n2, setN2] = useURLState("n2", 2.6, { min: 0, max: 100 }); // ×1e-20 m²/W
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 500, max: 2500 }); // nm
  const [dispersion, setDispersion] = useURLState("dispersion", 17, { min: -200, max: 200 }); // ps/(nm·km)
  const [slope, setSlope] = useURLState("slope", 0.058, { min: -1, max: 1 }); // ps/(nm²·km)
  const [numChannels, setNumChannels] = useURLState("numChannels", 8, { min: 1, max: 200 });
  const [channelSpacing, setChannelSpacing] = useURLState("channelSpacing", 100, { min: 0, max: 1000 }); // GHz
  const [polarizationRaw, setPolarization] = useURLState("polarization", "copolarized");
  const [sourceLinewidth, setSourceLinewidth] = useURLState("sourceLinewidth", 0, { min: 0, max: 1e4 }); // MHz, Lorentzian
  const [brillouinBandwidth, setBrillouinBandwidth] = useURLState("brillouinBandwidth", 35, { min: 1, max: 1000 }); // MHz FWHM, as on the SBS page
  const polarization: NonlinearPolarization = Object.hasOwn(POLARIZATIONS, polarizationRaw) ? (polarizationRaw as NonlinearPolarization) : "copolarized";
  const pol = POLARIZATIONS[polarization];

  const calc = useMemo(() => {
    const {
      P, L, a, N, gamma, Leff, phiSPM, phiXPM, broadening, eta, fwmRatio: fwmRatioIn, df, sbsDbm, srsDbm, fwmRatioAt: fwmRatio,
    } = nonlinearSummary({
      powerDbm: power, length: length * 1e3, effectiveArea: effectiveArea * 1e-12, alphaDbPerKm: alpha, n2: n2 * 1e-20,
      wavelength: wavelength * 1e-9, dispersion: dispersion * 1e-6, slope: slope * 1e3, numChannels, spacing: channelSpacing * 1e9,
      polarization, sourceLinewidth: sourceLinewidth * 1e6, brillouinLinewidth: brillouinBandwidth * 1e6,
    });

    const pLo = Math.min(-5, power - 5), pHi = Math.max(20, power + 5);
    const powers = Array.from({ length: 101 }, (_, i) => pLo + (i * (pHi - pLo)) / 100); // dBm
    const phaseVsPower = [
      { name: "φ_SPM", color: "#f87171", f: (p: number) => nonlinearPhase(gamma, p, Leff) },
      { name: `φ_XPM max (${N - 1} other ch.)`, color: "#60a5fa", f: (p: number) => xpmPhaseMax(gamma, p, Leff, N - 1) },
    ].flatMap(({ name, color, f }) => [{
      x: powers, y: powers.map((p) => f(10 ** (p / 10) * 1e-3)),
      type: "scatter" as const, mode: "lines" as const, name, line: { color, width: 2 },
    }, {
      x: [power], y: [f(P)], type: "scatter" as const, mode: "markers" as const,
      name: `${name} at input`, showlegend: false, marker: { color, size: 10, line: { color: "#fbbf24", width: 2 } },
    }]);

    const distances = Array.from({ length: 80 }, (_, i) => ((i + 1) / 80) * 2 * (L / 1e3)); // km
    const phaseVsDistance = [{
      x: distances, y: distances.map((d) => nonlinearPhase(gamma, P, effectiveLength(a, d * 1e3))),
      type: "scatter" as const, mode: "lines" as const, name: "φ_SPM (rad)", line: { color: "#c77a4a", width: 2 },
    }];

    const spHi = Math.max(200, 1.2 * (df / 1e9)); // GHz
    const spacings = Array.from({ length: 96 }, (_, i) => 5 + (i * (spHi - 5)) / 95); // GHz
    const fwmVsSpacing = [{
      x: spacings, y: spacings.map((s) => toDb(fwmRatio(s * 1e9))),
      type: "scatter" as const, mode: "lines" as const, name: "degenerate product / channel", line: { color: "#fbbf24", width: 2 },
    }, {
      x: [df / 1e9], y: [toDb(fwmRatio(df))], type: "scatter" as const, mode: "markers" as const,
      name: "Input spacing", marker: { color: "#f87171", size: 10 },
    }];

    return {
      P, N, gamma, Leff, phiSPM, phiXPM, broadening, eta, fwmRatio: fwmRatioIn,
      sbsDbm, srsDbm,
      phaseVsPower, phaseVsDistance, fwmVsSpacing,
    };
  }, [power, length, effectiveArea, alpha, n2, wavelength, dispersion, slope, numChannels, channelSpacing, polarization, sourceLinewidth, brillouinBandwidth]);

  const sbsAbove = power > calc.sbsDbm;
  const srsAbove = power > calc.srsDbm;
  const fwmDb = calc.N >= 2 ? toDb(calc.fwmRatio) : null;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Launch Power per Channel (dBm)" value={power} onChange={setPower} min={-30} max={40} step="0.5" />
        <ValidatedNumberInput label="Fiber Length (km)" value={length} onChange={setLength} min={0} max={5000} step="1" />
        <ValidatedNumberInput label="Effective Area A_eff (µm²)" value={effectiveArea} onChange={setEffectiveArea} min={1} max={1000} step="1" />
        <ValidatedNumberInput label="Attenuation (dB/km)" value={alpha} onChange={setAlpha} min={0} max={10} step="0.01" />
        <ValidatedNumberInput label="n₂ (×10⁻²⁰ m²/W)" value={n2} onChange={setN2} min={0} max={100} step="0.1" />
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={500} max={2500} step="1" />
        <ValidatedNumberInput label="Dispersion D (ps/(nm·km))" value={dispersion} onChange={setDispersion} min={-200} max={200} step="0.5" />
        <ValidatedNumberInput label="Dispersion Slope S (ps/(nm²·km))" value={slope} onChange={setSlope} min={-1} max={1} step="0.001" />
        <ValidatedNumberInput label="WDM Channels" value={numChannels} onChange={setNumChannels} min={1} max={200} step="1" />
        <ValidatedNumberInput label="Channel Spacing (GHz)" value={channelSpacing} onChange={setChannelSpacing} min={0} max={1000} step="10" />
        <label className="block">
          <span className="text-sm text-legend">SBS/SRS Polarization</span>
          <select value={polarization} onChange={e => setPolarization(e.target.value)}
            className="mt-1 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            {Object.entries(POLARIZATIONS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}: K = {v.sbs} / {v.srs}</option>
            ))}
          </select>
        </label>
        <ValidatedNumberInput label="Source Linewidth Δν_s (MHz)" value={sourceLinewidth} onChange={setSourceLinewidth} min={0} max={1e4} step="any" />
        <ValidatedNumberInput label="Brillouin Bandwidth Δν_B (MHz)" value={brillouinBandwidth} onChange={setBrillouinBandwidth} min={1} max={1000} step="any" />
      </div>

      <div className="grid gap-4 sm:grid-cols-4 mb-8">
        <Card label="Nonlinear Coefficient γ" value={`${(calc.gamma * 1e3).toFixed(3)} /(W·km)`} sub="2πn₂/(λ·A_eff)" color="text-legend" />
        <Card label="Effective Length L_eff" value={`${(calc.Leff / 1e3).toFixed(2)} km`} color="text-legend" />
        <Card label="SPM Phase φ_SPM" value={`${calc.phiSPM.toFixed(3)} rad`} sub={`${(calc.phiSPM / Math.PI).toFixed(3)}π`} color="text-legend" />
        <Card label="SPM RMS Broadening" value={`× ${calc.broadening.toFixed(3)}`} sub="unchirped Gaussian, no dispersion" color="text-legend" />
      </div>

      <div className="grid gap-4 sm:grid-cols-4 mb-8">
        <Card label={`XPM Phase, max (${calc.N - 1} other ch.)`} value={`${calc.phiXPM.toFixed(3)} rad`} sub="co-polarized, no walk-off" color="text-legend" />
        <Card label="FWM Efficiency η" value={calc.N >= 2 ? calc.eta.toExponential(3) : "—"} sub={calc.N >= 2 ? `nearest product, ${channelSpacing} GHz` : "needs ≥ 2 channels"} color="text-legend" />
        <Card
          label="FWM Product / Channel"
          value={fwmDb === null ? "—" : `${fwmDb.toFixed(1)} dB`}
          sub={calc.N >= 3 ? "degenerate; non-degenerate +6.0 dB" : calc.N === 2 ? "falls on a channel only with ≥ 3 channels" : "needs ≥ 2 channels"}
          color="text-legend"
        />
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">SBS / SRS Threshold</p>
          <p className="text-xl font-bold">
            <span className={sbsAbove ? "text-signal" : "text-phosphor"}>{calc.sbsDbm.toFixed(1)}</span>
            {" / "}
            <span className={srsAbove ? "text-signal" : "text-phosphor"}>{calc.srsDbm.toFixed(1)}</span> dBm
          </p>
          <p className="text-xs text-legend-3">
            K = {pol.sbs} / {pol.srs}, {sourceLinewidth > 0 ? `linewidth factor ×${sbsLinewidthFactor(sourceLinewidth, Math.max(brillouinBandwidth, 1)).toFixed(2)}` : "narrow CW line"}; modulated channels have a much higher threshold{sbsAbove ? " · launch exceeds the SBS threshold" : ""}{srsAbove ? " · above SRS" : ""}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">Nonlinear Phase vs Launch Power</h2>
          <ChartPanel data={calc.phaseVsPower} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            xaxis: { title: "Launch Power per Channel (dBm)", gridcolor: "#374151", color: "#9ca3af" },
            yaxis: { title: "Phase (rad)", gridcolor: "#374151", color: "#9ca3af" },
            font: { color: "#e5e7eb" }, margin: { t: 20, r: 20, b: 40, l: 50 }, height: 320,
            legend: { bgcolor: "transparent", font: { color: "#9ca3af", size: 10 } },
          }} />
        </div>
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">φ_SPM vs Distance</h2>
          <ChartPanel data={calc.phaseVsDistance} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            xaxis: { title: "Distance (km)", gridcolor: "#374151", color: "#9ca3af" },
            yaxis: { title: "φ_SPM (rad)", gridcolor: "#374151", color: "#9ca3af" },
            font: { color: "#e5e7eb" }, margin: { t: 20, r: 20, b: 40, l: 50 }, height: 320,
          }} />
        </div>
        <div className="bg-module rounded-lg p-4 sm:col-span-2">
          <h2 className="text-lg font-semibold mb-3">FWM Product vs Channel Spacing</h2>
          <ChartPanel data={calc.fwmVsSpacing} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            xaxis: { title: "Channel Spacing (GHz)", gridcolor: "#374151", color: "#9ca3af" },
            yaxis: { title: "Product / Channel Power (dB)", gridcolor: "#374151", color: "#9ca3af" },
            font: { color: "#e5e7eb" }, margin: { t: 20, r: 20, b: 40, l: 50 }, height: 320,
          }} />
        </div>
      </div>

      <div className="bg-module border border-seam rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Key Formulas</h2>
        <div className="text-sm text-legend space-y-2 font-mono">
          <p>γ = 2π·n₂ / (λ·A_eff),  L_eff = (1 − e^(−αL)) / α</p>
          <p>φ_SPM = γ·P·L_eff,  φ_XPM ≤ 2γ·P·L_eff·(N − 1)</p>
          <p>Δω_rms/Δω₀ = √(1 + 4φ²/(3√3))  [unchirped Gaussian]</p>
          <p>Δβ = −Δω²(β₂ ± β₃Δω),  η = α²/(α² + Δβ²)·[1 + 4e^(−αL) sin²(ΔβL/2)/(1 − e^(−αL))²]</p>
          <p>P_FWM / P_ch = η·(d/3)²·(γ·P·L_eff)²,  d = 3 degenerate, 6 non-degenerate</p>
          <p>P_SBS = 21·K·A_eff·(1 + Δν_s/Δν_B) / (g_B·L_eff), g_B = 5×10⁻¹¹ m/W;  P_SRS = 16·K·A_eff / (g_R·L_eff), g_R ∝ 1/λ</p>
        </div>
      </div>
    </>
  );
}

function Card({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="bg-module border border-seam rounded-lg p-4">
      <p className="text-sm text-legend-2">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-legend-3">{sub}</p>}
    </div>
  );
}
