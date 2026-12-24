"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { DB_PER_E_FOLD, MIN_V, lp01Mode, vNumber } from "../../../physics/fiber-optics/macro-bending-loss";
import {
  FIRST_ORDER_LIMIT, criticalPeriod, gaussianMicrobendLoss, microbendSummary, sinusoidalMicrobendLoss,
} from "../../../physics/fiber-optics/microbend";

const MIN_PLOTTED_DB = 1e-6;

const fmtDb = (x: number) =>
  !Number.isFinite(x) ? "—" : x === 0 ? "0" : x >= 0.01 && x < 1e4 ? x.toPrecision(3) : x.toExponential(2);
const fmt = (x: number, digits: number, unit = "") => (Number.isFinite(x) ? `${x.toFixed(digits)}${unit}` : "—");

export default function MicroBendPage() {
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 600, max: 2000 }); // nm
  const [period, setPeriod] = useURLState("period", 0.5, { min: 0.01, max: 100 }); // mm
  const [amplitudeNm, setAmplitudeNm] = useURLState("amplitudeNm", 20, { min: 0, max: 10000 }); // nm
  const [length, setLength] = useURLState("length", 1, { min: 0, max: 100000 }); // m
  const [coreRadius, setCoreRadius] = useURLState("coreRadius", 4.1, { min: 0.5, max: 20 }); // µm
  const [na, setNa] = useURLState("na", 0.1246, { min: 0.01, max: 0.5 });
  const [coreIndex, setCoreIndex] = useURLState("coreIndex", 1.4494, { min: 1, max: 4 });

  const fiber = useMemo(() => ({ a: coreRadius * 1e-6, n1: coreIndex, NA: na }), [coreRadius, coreIndex, na]);

  const summary = microbendSummary(fiber, wavelength * 1e-9, amplitudeNm * 1e-9, period * 1e-3, length);
  const calc = { ...summary, Lc_mm: summary.Lc * 1e3, minBendRadius_mm: summary.minBendRadius * 1e3, mfd_um: summary.mfd * 1e6 };

  const chartData = useMemo(() => {
    const lambda = wavelength * 1e-9;
    const mode = lp01Mode(vNumber(fiber, lambda));
    const LcAxis_mm = criticalPeriod(fiber, lambda, mode) * 1e3;
    // Period axis follows the cutoff period Λc and the input period so both stay on the chart.
    const pLo = Number.isFinite(LcAxis_mm) ? Math.min(0.05, 0.05 * LcAxis_mm) : 0.05;
    const pHi = 1.05 * Math.max(Number.isFinite(LcAxis_mm) ? LcAxis_mm : 0, period, 0.1);
    const periods_mm = Array.from({ length: 241 }, (_, i) => pLo + ((pHi - pLo) * i) / 240);
    const curve = (loss: typeof sinusoidalMicrobendLoss) => {
      const ys = periods_mm.map((p) => DB_PER_E_FOLD * loss(fiber, lambda, amplitudeNm * 1e-9, p * 1e-3, mode));
      const keep = ys.map((y) => Number.isFinite(y) && y >= MIN_PLOTTED_DB);
      return { x: periods_mm.filter((_, i) => keep[i]), y: ys.filter((_, i) => keep[i]) };
    };
    const exact = curve(sinusoidalMicrobendLoss);
    const y = exact.y;
    const Lc_mm = criticalPeriod(fiber, lambda, mode) * 1e3;
    const traces: Record<string, unknown>[] = [
      { ...exact, type: "scatter" as const, mode: "lines" as const, name: "Step fibre", line: { color: "#c77a4a", width: 2 } },
      { ...curve(gaussianMicrobendLoss), type: "scatter" as const, mode: "lines" as const, name: "Gaussian mode (Petermann)", line: { color: "#34d399", width: 1.5, dash: "dash" as const } },
    ];
    if (y.length > 0 && Number.isFinite(Lc_mm)) {
      traces.push({ x: [Lc_mm, Lc_mm], y: [Math.min(...y), Math.max(...y)], type: "scatter" as const, mode: "lines" as const, name: "Λc", line: { color: "#fbbf24", width: 1 } });
    }
    const opDb = DB_PER_E_FOLD * sinusoidalMicrobendLoss(fiber, lambda, amplitudeNm * 1e-9, period * 1e-3, mode);
    if (Number.isFinite(opDb) && opDb >= MIN_PLOTTED_DB) {
      traces.push({ x: [period], y: [opDb], type: "scatter" as const, mode: "markers" as const, name: "Operating point", marker: { color: "#ffffff", size: 9, line: { color: "#111827", width: 1 } } });
    }
    return traces;
  }, [fiber, wavelength, amplitudeNm, period]);

  const valid = Number.isFinite(calc.dBPerMetre);
  const beyondCritical = valid && period >= calc.Lc_mm;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-4 mb-8">
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={600} max={2000} step="1" />
        <ValidatedNumberInput label="Deformation Period Λ (mm)" value={period} onChange={setPeriod} min={0.01} max={100} step="0.01" />
        <ValidatedNumberInput label="Axis Amplitude A (nm)" value={amplitudeNm} onChange={setAmplitudeNm} min={0} max={10000} step="1" />
        <ValidatedNumberInput label="Affected Length (m)" value={length} onChange={setLength} min={0} max={100000} step="0.1" />
        <ValidatedNumberInput label="Core Radius (µm)" value={coreRadius} onChange={setCoreRadius} min={0.5} max={20} step="0.1" />
        <ValidatedNumberInput label="Numerical Aperture" value={na} onChange={setNa} min={0.01} max={0.5} step="0.001" />
        <ValidatedNumberInput label="Core Index n₁" value={coreIndex} onChange={setCoreIndex} min={1} max={4} step="0.0001" />
      </div>

      {!valid && (
        <p className="mb-6 text-sm text-signal" role="status">
          No result: the model needs V ≥ {MIN_V} (here V = {fmt(calc.V, 3)}), 0 &lt; NA &lt; n₁ and a positive period.
        </p>
      )}
      {valid && calc.V > 2.405 && (
        <p className="mb-6 text-sm text-signal" role="status">
          V = {calc.V.toFixed(2)}{" "}&gt; 2.405: the fibre is not single-mode here; LP01 couples to guided LP11 as well, which this model ignores.
        </p>
      )}
      {valid && calc.firstOrder > FIRST_ORDER_LIMIT && (
        <p className="mb-6 text-sm text-signal" role="status">
          The deformation is too strong for first-order theory (peak tilt loss or loss per period above {FIRST_ORDER_LIMIT}):
          the result overestimates the loss. Reduce the amplitude or treat each bend as a macrobend.
        </p>
      )}
      {beyondCritical && (
        <p className="mb-6 text-sm text-legend-2" role="status">
          Λ ≥ Λc: no radiation mode is phase-matched, so the first-order loss of an infinitely long sinusoid is zero. Slow bends like this act as macrobends instead.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-4 mb-8">
        <ResultCard label="Microbend loss" value={`${fmtDb(calc.dBPerMetre)} dB/m`} subtext={`${fmtDb(calc.total)} dB over ${length} m; Petermann ${fmtDb(calc.gaussian)} dB/m`} />
        <ResultCard label="Critical period Λc" value={fmt(calc.Lc_mm, 3, " mm")} subtext="2π/(β − k n₂): loss only for Λ < Λc" />
        <ResultCard label="Tightest bend radius" value={Number.isFinite(calc.minBendRadius_mm) ? `${calc.minBendRadius_mm.toPrecision(3)} mm` : "∞"} subtext="1/(A (2π/Λ)²) at the crests" />
        <ResultCard label="Mode-field diameter" value={fmt(calc.mfd_um, 2, " µm")} subtext={`V = ${fmt(calc.V, 3)} (Marcuse fit)`} />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-8">
        <h2 className="text-lg font-semibold mb-3">Loss vs Deformation Period (A = {amplitudeNm} nm)</h2>
        <ChartPanel bare data={chartData} layout={{
          paper_bgcolor: "transparent", plot_bgcolor: "transparent",
          font: { color: "#9ca3af" },
          xaxis: { title: "Deformation period Λ (mm)", gridcolor: "#374151" },
          yaxis: { title: "Loss (dB/m)", gridcolor: "#374151", type: "log" },
          margin: { t: 20, r: 30, b: 50, l: 70 }, height: 340,
        }} />
        <p className="mt-2 text-xs text-legend-3">Yellow line: critical period Λc, where the loss falls to zero. The dashed curve is Petermann&apos;s formula, with a Gaussian mode and a radiation field that ignores the core.</p>
      </div>

      <div className="bg-module border border-seam rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Model</h2>
        <div className="text-sm text-legend space-y-2">
          <p className="font-mono">f(z) = A sin(2πz/Λ),  b = β − 2π/Λ,  δ = β − k n₂,  Λc = 2π/δ</p>
          <p className="font-mono">α = (k² NA² A a)² J₁(Q)² / (2βN |J₁(Q) G H₁′(G) − Q J₁′(Q) H₁(G)|²)</p>
          <p className="font-mono">Q = a√((k n₁)² − b²),  G = a√((k n₂)² − b²),  N = πa² (V²/U²) K₁²(W)/K₀²(W)</p>
          <p className="font-mono">Petermann: α = (π/8) (k n₂)⁴ w⁶ C² s e^(−k n₂ w² s),  s = 2π/Λ − δ,  C = A(2π/Λ)²</p>
          <p>
            First-order perturbation theory (Marcuse 1991): the displaced core boundary is a weak periodic source along the exact step-index
            LP01 field. It drives a wave with the propagation constant b, which is J₁ in the core and an outgoing H₁ in the
            cladding, and α is the power this wave carries away. The same loss follows in the frame of the bent fibre, where the
            curvature tilts the index profile: within 0.3 % at the default period, 5 % at 0.2 mm.
          </p>
          <p>
            Petermann&apos;s formula (1976) replaces the mode by a Gaussian and the radiation by plane waves, as if the fibre had no
            core. For the default fibre it is 4 times too low at Λ = 0.5 mm and 33 times too high at 0.2 mm.
          </p>
          <p>
            Textbook approximation for one weak, infinitely long sinusoidal deformation. Near Λ = 0.1 mm (default fibre) the wave has a node
            at the core boundary and the loss almost vanishes; a real, irregular deformation fills that gap. Real cables have random
            deformation spectra, and the discrete cladding modes give resonances near Λc that this continuum model smooths out. No
            elasto-optic correction.
          </p>
        </div>
      </div>
    </>
  );
}
