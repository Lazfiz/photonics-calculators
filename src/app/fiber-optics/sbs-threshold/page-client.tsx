"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import { useURLState } from "../../../hooks/use-url-state";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { SBS_POLARIZATION_FACTOR, SILICA_BRILLOUIN_GAIN, effectiveLength } from "../../../physics/fiber-optics/fiber-nonlinear";
import { sbsSpan, sbsSummary, sbsThresholdOf } from "../../../physics/fiber-optics/sbs-threshold";

const POL_CASES = [
  { key: "copolarized", label: "co-polarized / PM fibre (K = 1)", color: "#22c55e" },
  { key: "randomBirefringence", label: "standard SMF (K = 1.5)", color: "#3b82f6" },
  { key: "scrambled", label: "scrambled pump (K = 2)", color: "#f59e0b" },
] as const;

const toDbm = (P: number) => 10 * Math.log10(P * 1e3);

export default function SBSThresholdPage() {
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 400, max: 2200 }); // nm
  const [fiberLength, setFiberLength] = useURLState("fiberLength", 10, { min: 0.001, max: 1e4 }); // km
  const [effectiveArea, setEffectiveArea] = useURLState("effectiveArea", 80, { min: 1, max: 1000 }); // μm²
  const [loss, setLoss] = useURLState("loss", 0.2, { min: 0, max: 10 }); // dB/km
  const [brillouinGain, setBrillouinGain] = useURLState("brillouinGain", SILICA_BRILLOUIN_GAIN, { min: 1e-12, max: 1e-9 }); // m/W
  const [brillouinBandwidth, setBrillouinBandwidth] = useURLState("brillouinBandwidth", 35, { min: 0.1, max: 1000 }); // MHz
  const [laserLinewidth, setLaserLinewidth] = useURLState("laserLinewidth", 1, { min: 0, max: 1e4 }); // MHz

  const results = useMemo(() => {
    const span = sbsSpan({
      lambda: wavelength * 1e-9, L: fiberLength * 1e3, Aeff: effectiveArea * 1e-12, lossDbPerKm: loss, gB: brillouinGain,
      dnuB: brillouinBandwidth * 1e6, dnuS: laserLinewidth * 1e6,
    });
    const { L, alpha, dnuB, dnuS } = span;
    const { Leff, nuB, linewidthFactor, thresholds } = sbsSummary(span);
    const threshold = (K: number, leff = Leff, dnu = dnuS) => sbsThresholdOf(span, K, leff, dnu);

    const lwMax = Math.max(5 * dnuB, 2 * dnuS) / 1e6; // MHz
    const linewidths = Array.from({ length: 81 }, (_, i) => (i * lwMax) / 80); // 0 … max(5Δν_B, 2Δν_s), MHz
    const lengths = Array.from({ length: 80 }, (_, i) => ((i + 1) / 80) * 2 * (L / 1e3)); // 0 … 2L, km
    const curves = (xs: number[], f: (K: number, x: number) => number) =>
      POL_CASES.map(({ key, label, color }) => ({
        type: "scatter" as const, mode: "lines" as const, name: label, line: { color, width: 2 },
        x: xs, y: xs.map((x) => f(SBS_POLARIZATION_FACTOR[key], x) * 1e3),
      }));

    return {
      Leff, nuB, linewidthFactor, thresholds,
      vsLinewidth: [
        ...curves(linewidths, (K, lw) => threshold(K, Leff, lw * 1e6)),
        // The input linewidth on each curve.
        {
          type: "scatter" as const, mode: "markers" as const, name: "Your Δνs", showlegend: false,
          x: thresholds.map(() => dnuS / 1e6), y: thresholds.map((t) => t * 1e3), marker: { color: "#ffffff", size: 8 },
        },
      ],
      vsLength: curves(lengths, (K, l) => threshold(K, effectiveLength(alpha, l * 1e3))),
    };
  }, [wavelength, fiberLength, effectiveArea, loss, brillouinGain, brillouinBandwidth, laserLinewidth]);

  const chartLayout = (xTitle: string) => ({
    xaxis: { title: xTitle, color: "#9ca3af", gridcolor: "#374151" },
    yaxis: { title: "SBS Threshold (mW)", color: "#9ca3af", gridcolor: "#374151", rangemode: "tozero" as const },
    margin: { l: 50, r: 20, t: 20, b: 50 }, paper_bgcolor: "#111827", plot_bgcolor: "#111827", font: { color: "#d1d5db" },
    legend: { x: 0.02, y: 0.98, bgcolor: "rgba(0,0,0,0)" },
  });

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-4">Fiber Parameters</h2>
          <div className="mb-3">
            <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={400} max={2200} step="any" />
          </div>
          {[
            { label: "Fiber Length (km)", val: fiberLength, set: setFiberLength, min: 0.001, max: 1e4 },
            { label: "Effective Area (μm²)", val: effectiveArea, set: setEffectiveArea, min: 1, max: 1000 },
            { label: "Loss (dB/km)", val: loss, set: setLoss, min: 0, max: 10 },
          ].map(({ label, val, set, min, max }) => (
            <div key={label} className="mb-3">
              <ValidatedNumberInput label={label} value={val} onChange={set} min={min} max={max} step="any" />
            </div>
          ))}
        </div>

        <div className="bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-4">Brillouin Parameters</h2>
          {[
            { label: "Brillouin Gain gB (m/W)", val: brillouinGain, set: setBrillouinGain, min: 1e-12, max: 1e-9 },
            { label: "Brillouin Gain Bandwidth ΔνB (MHz)", val: brillouinBandwidth, set: setBrillouinBandwidth, min: 0.1, max: 1000 },
            { label: "Source Linewidth Δνs (MHz)", val: laserLinewidth, set: setLaserLinewidth, min: 0, max: 1e4 },
          ].map(({ label, val, set, min, max }) => (
            <div key={label} className="mb-3">
              <ValidatedNumberInput label={label} value={val} onChange={set} min={min} max={max} step="any" />
            </div>
          ))}
          <p className="text-xs text-legend-3">
            Enter the measured gain of your fibre if you have it: it sets the threshold directly. The default is for bulk
            silica. In one 6 km fibre 20 mW was measured, where the default gives 10.7 mW and 2.7·10⁻¹¹ m/W gives 20 mW (White et al. 2012).
            The Brillouin gain bandwidth Δν_B is your value at this wavelength (it scales ≈ 1/λ²); the wavelength itself only sets the Brillouin shift.
          </p>
        </div>

        <div className="bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-4">Results</h2>
          <div className="space-y-3">
            <ResultRow label="Effective Length" value={`${(results.Leff / 1000).toFixed(3)} km`} />
            <ResultRow label="Brillouin Shift νB" value={`${(results.nuB / 1e9).toFixed(2)} GHz`} />
            <ResultRow label="Linewidth Factor 1 + Δνs/ΔνB" value={results.linewidthFactor.toFixed(4)} />
            {POL_CASES.map(({ key, label }, i) => (
              <ResultRow
                key={key}
                label={`Threshold, ${label}`}
                value={`${(results.thresholds[i] * 1e3).toPrecision(4)} mW (${toDbm(results.thresholds[i]).toFixed(2)} dBm)`}
              />
            ))}
          </div>
          <p className="text-xs text-legend-3 mt-3">
            P_th = 21·K·A_eff·(1 + Δνs/ΔνB) / (gB·L_eff). The linewidth factor assumes a Lorentzian source; phase
            modulation or dithering of the source that spreads the spectrum over GHz raises the threshold much further, whereas
            on–off keying keeps about half the power in the carrier and so only roughly doubles it.
          </p>
          <p className="text-xs text-legend-3 mt-2">
            ν_B = 2n·v_A/λ uses bulk silica (v_A = 5960 m/s, n = 1.45): 11.15 GHz at 1550 nm. GeO₂ in the core slows the
            acoustic wave: a standard matched-cladding fibre (3 wt % GeO₂) measures 12.81 GHz at 1.32 µm, ≈ 10.9 GHz scaled to
            1.55 µm, and the shift falls by 94 MHz per wt % GeO₂ (Nikles et al. 1997). The shift does not enter the threshold.
          </p>
        </div>

        <div className="bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-4">Threshold vs Source Linewidth</h2>
          <ChartPanel bare data={results.vsLinewidth} layout={chartLayout("Source Linewidth (MHz)")} />
        </div>

        <div className="bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-4">Threshold vs Fiber Length</h2>
          <ChartPanel bare data={results.vsLength} layout={chartLayout("Fiber Length (km)")} />
        </div>
      </div>
    </>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center gap-3 py-1 border-b border-seam">
      <span className="text-legend-2 text-sm">{label}</span>
      <span className="font-mono text-sm text-right">{value}</span>
    </div>
  );
}
