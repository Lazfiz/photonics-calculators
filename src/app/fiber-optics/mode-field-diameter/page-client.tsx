"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { bendLossGap, bendLossPerTurnDb, bendLossVsRadius } from "../../../physics/fiber-optics/bent-fiber-mode";
import {
  LP11_CUTOFF_V, MFD_FIT_V_RANGE, MIN_V, elastoOpticBendRadius, modeFieldRadius, vNumber,
} from "../../../physics/fiber-optics/macro-bending-loss";
import { REFERENCE_BEND_RADIUS, modeFieldSummary } from "../../../physics/fiber-optics/mode-field-diameter";
import { lp01Field, petermannIIRadius } from "../../../physics/fiber-optics/step-index-modes";

// SMF-28-like step-index equivalent: a = 4.1 µm, NA 0.1246, pure-silica cladding (n₂ = 1.4440 at 1550 nm).
const SMF_PRESET = { coreRadius: 4.1, na: 0.1246, coreIndex: 1.4494 };
const MIN_PLOTTED_DB = 1e-6;

const fmt = (x: number, digits: number, unit = "") => (Number.isFinite(x) ? `${x.toFixed(digits)}${unit}` : "—");
const fmtDb = (x: number) =>
  !Number.isFinite(x) ? "—" : x === 0 ? "< 1e-300" : x >= 0.01 && x < 1e4 ? x.toPrecision(3) : x.toExponential(2);

/** Keep the finite (x, y) pairs (and y ≥ floor for log axes). */
function finitePairs(xs: number[], ys: number[], floor = -Infinity) {
  const keep = ys.map((y) => Number.isFinite(y) && y >= floor);
  return { x: xs.filter((_, i) => keep[i]), y: ys.filter((_, i) => keep[i]) };
}

export default function ModeFieldDiameterPage() {
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 200, max: 5000 }); // nm
  const [coreRadius, setCoreRadius] = useURLState("coreRadius", 4.1, { min: 0.5, max: 100 }); // µm
  const [na, setNa] = useURLState("na", 0.1246, { min: 0.01, max: 0.5 });
  const [coreIndex, setCoreIndex] = useURLState("coreIndex", 1.4494, { min: 1, max: 4 });
  const [elastoOptic, setElastoOptic] = useURLState("elastoOptic", 1, { min: 0, max: 1 });
  const eo = elastoOptic === 1;
  const eoFactor = elastoOpticBendRadius(1, coreIndex);

  const applyPreset = () => {
    setCoreRadius(SMF_PRESET.coreRadius);
    setNa(SMF_PRESET.na);
    setCoreIndex(SMF_PRESET.coreIndex);
  };

  const fiber = useMemo(() => ({ a: coreRadius * 1e-6, n1: coreIndex, NA: na }), [coreRadius, coreIndex, na]);

  const summary = modeFieldSummary(fiber, wavelength * 1e-9);
  const calc = {
    ...summary,
    wFit_um: summary.wFit * 1e6,
    mfdFit_um: 2 * summary.wFit * 1e6,
    mfdPII_um: 2 * summary.wPII * 1e6,
    aeff_um2: summary.aeff * 1e12,
    cutoff_nm: summary.cutoff * 1e9,
  };

  const valid = Number.isFinite(calc.mode.U);

  const profileData = useMemo(() => {
    if (!valid) return [];
    const half = Math.max(3 * coreRadius, 1.5 * calc.wFit_um);
    const r_um = Array.from({ length: 241 }, (_, i) => -half + (i * 2 * half) / 240);
    const exact = r_um.map((r) => lp01Field(calc.mode, r / coreRadius) ** 2);
    const gauss = r_um.map((r) => Math.exp((-2 * r * r) / calc.wFit_um ** 2));
    return [
      { type: "scatter" as const, mode: "lines" as const, x: r_um, y: exact, name: "Exact LP01", line: { color: "#3b82f6", width: 2 } },
      { type: "scatter" as const, mode: "lines" as const, x: r_um, y: gauss, name: "Gaussian fit", line: { color: "#22c55e", width: 2, dash: "dash" as const } },
      { type: "scatter" as const, mode: "lines" as const, x: [-coreRadius, -coreRadius, coreRadius, coreRadius], y: [0, 1, 1, 0], name: "Core", line: { color: "#f59e0b", width: 1, dash: "dot" as const } },
    ];
  }, [valid, calc.mode, calc.wFit_um, coreRadius]);

  const mfdData = useMemo(() => {
    const lo = Math.min(1100, 0.7 * wavelength);
    const hi = Math.max(2000, 1.3 * wavelength);
    const wl_nm = Array.from({ length: 91 }, (_, i) => lo + (i * (hi - lo)) / 90);
    const fit = wl_nm.map((wl) => 2e6 * modeFieldRadius(fiber, wl * 1e-9));
    const pii = wl_nm.map((wl) => 2e6 * petermannIIRadius(fiber, wl * 1e-9));
    // Marcuse's fit is only valid inside MFD_FIT_V_RANGE: solid there, grey dotted outside.
    const inFit = wl_nm.map((wl) => {
      const V = vNumber(fiber, wl * 1e-9);
      return V >= MFD_FIT_V_RANGE[0] && V <= MFD_FIT_V_RANGE[1];
    });
    const fitIn = fit.map((y, i) => (inFit[i] && Number.isFinite(y) ? y : null));
    const fitOut = fit.map((y, i) => (!inFit[i] && Number.isFinite(y) ? y : null));
    return [
      { ...finitePairs(wl_nm, pii), type: "scatter" as const, mode: "lines" as const, name: "Petermann II", line: { color: "#3b82f6", width: 2 } },
      { x: wl_nm, y: fitIn, type: "scatter" as const, mode: "lines" as const, name: "Gaussian fit", line: { color: "#22c55e", width: 2, dash: "dash" as const } },
      { x: wl_nm, y: fitOut, type: "scatter" as const, mode: "lines" as const, name: "Gaussian fit (outside fit range)", line: { color: "#6b7280", width: 1, dash: "dot" as const } },
      ...(Number.isFinite(calc.mfdPII_um)
        ? [{ x: [wavelength], y: [calc.mfdPII_um], type: "scatter" as const, mode: "markers" as const, name: "Input λ", marker: { color: "#f59e0b", size: 10 } }]
        : []),
    ];
  }, [fiber, wavelength, calc.mfdPII_um]);

  const loss10mm = useMemo(() => bendLossPerTurnDb(fiber, wavelength * 1e-9, REFERENCE_BEND_RADIUS, undefined, eo), [fiber, wavelength, eo]);

  const bendData = useMemo(() => {
    const { R, dB } = bendLossVsRadius(fiber, wavelength * 1e-9, { from: 5e-3, to: 30e-3, points: 61 }, MIN_PLOTTED_DB, eo);
    return [{ x: R.map((r) => r * 1e3), y: dB, type: "scatter" as const, mode: "lines" as const, name: "Bend loss", line: { color: "#ef4444", width: 2 } }];
  }, [fiber, wavelength, eo]);

  const layout = (x: string, y: string, logY = false) => ({
    paper_bgcolor: "transparent", plot_bgcolor: "transparent",
    xaxis: { title: x, color: "#9ca3af", gridcolor: "#374151" },
    yaxis: { title: y, color: "#9ca3af", gridcolor: "#374151", ...(logY ? { type: "log" as const } : {}) },
    font: { color: "#e5e7eb" }, margin: { l: 60, r: 20, t: 20, b: 50 }, height: 320,
    legend: { bgcolor: "transparent", font: { color: "#9ca3af", size: 11 } },
  });

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-4 mb-4">
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={200} max={5000} step="1" />
        <ValidatedNumberInput label="Core Radius (µm)" value={coreRadius} onChange={setCoreRadius} min={0.5} max={100} step="0.1" />
        <ValidatedNumberInput label="Numerical Aperture" value={na} onChange={setNa} min={0.01} max={0.5} step="0.001" />
        <ValidatedNumberInput label="Core Index n₁" value={coreIndex} onChange={setCoreIndex} min={1} max={4} step="0.0001" />
      </div>
      <label className="mb-4 flex items-start gap-3 rounded-lg border border-seam bg-module p-4">
        <input type="checkbox" className="mt-1" checked={eo} onChange={(e) => setElastoOptic(e.target.checked ? 1 : 0)} />
        <span className="text-sm text-legend">
          Elasto-optic correction (R_eff = R/(1 − p_e) = {eoFactor > 0 ? eoFactor.toFixed(3) : "—"} R)
        </span>
      </label>
      <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-legend-2">
        <button onClick={applyPreset} className="px-3 py-1 text-xs rounded border bg-raised border-legend-3/35 hover:border-phosphor-dim">
          SMF-28-like step fibre
        </button>
        <span>a = 4.1 µm, NA = 0.1246, n₁ = 1.4494 (λc ≈ 1335 nm). Real SMF-28 is a step-index fibre with a rounded step; its datasheet MFD is 10.4 µm at 1550 nm.</span>
      </div>

      {!valid && (
        <p className="mb-6 text-sm text-signal" role="status">
          No result: the model needs V ≥ {MIN_V} (here V = {fmt(calc.V, 3)}) and 0 &lt; NA &lt; n₁.
        </p>
      )}
      {valid && calc.V > LP11_CUTOFF_V && (
        <p className="mb-6 text-sm text-signal" role="status">
          V = {calc.V.toFixed(2)}{" "}&gt; 2.405: LP11 is also guided, so the fibre is not single-mode here. Values are for LP01.
        </p>
      )}
      {valid && (calc.V < MFD_FIT_V_RANGE[0] || calc.V > MFD_FIT_V_RANGE[1]) && (
        <p className="mb-6 text-sm text-signal" role="status">
          V = {calc.V.toFixed(2)}{" "}is outside 1.2–2.4, where Marcuse&apos;s Gaussian fit is within about 1 %.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-4 mb-8">
        <ResultCard label="MFD (Petermann II)" value={fmt(calc.mfdPII_um, 2, " µm")} subtext="Exact LP01; ITU-T G.650.1 definition" />
        <ResultCard label="MFD (Gaussian fit)" value={fmt(calc.mfdFit_um, 2, " µm")} subtext="Marcuse 1977: w/a = 0.65 + 1.619/V^1.5 + 2.879/V^6" />
        <ResultCard label="Effective area" value={fmt(calc.aeff_um2, 1, " µm²")} subtext="π w² of the Gaussian fit" />
        <ResultCard label="V-number" value={fmt(calc.V, 3)} subtext={`LP11 cutoff λc = ${fmt(calc.cutoff_nm, 0, " nm")}`} />
        <ResultCard label="Relative index Δ" value={fmt(calc.delta * 100, 3, " %")} subtext={`n₂ = √(n₁² − NA²) = ${fmt(calc.n2, 4)}`} />
        <ResultCard label="Normalized b" value={fmt(calc.b, 4)} subtext={`n_eff = ${fmt(calc.nEff, 5)}`} />
        <ResultCard label="Power in core Γ" value={fmt(calc.gamma * 100, 1, " %")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">Mode Intensity Profile</h2>
          <ChartPanel bare data={profileData} layout={{ ...layout("Radial position (µm)", "Normalized intensity"), yaxis: { title: "Normalized intensity", color: "#9ca3af", gridcolor: "#374151", range: [0, 1.05] } }} />
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">MFD vs Wavelength</h2>
          <ChartPanel bare data={mfdData} layout={layout("Wavelength (nm)", "MFD (µm)")} />
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">Bend Loss per Turn vs Radius ({wavelength} nm)</h2>
          <ChartPanel bare data={bendData} layout={layout("Bend radius (mm)", "Loss per turn (dB)", true)} />
          <p className="mt-2 text-xs text-legend-3">
            Loss of the LP01 mode of the bent fibre, as on the macrobending-loss page. {eo
              ? `The elasto-optic correction R_eff = R/(1 − p_e) ≈ ${eoFactor > 0 ? eoFactor.toFixed(2) : "—"} R is on.`
              : "The elasto-optic correction is off (bare radius)."}{" "}
            {Number.isFinite(loss10mm) || !valid
              ? `At 10 mm: ${fmtDb(loss10mm)} dB/turn.`
              : `At 10 mm there is no result. ${eo && !(eoFactor > 0) ? "The correction is undefined at this core index." : bendLossGap(fiber, wavelength * 1e-9)}`}
          </p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-2">Model</h2>
          <div className="text-sm text-legend space-y-2">
            <p className="font-mono">V = 2π a NA / λ,  U J₁(U)/J₀(U) = W K₁(W)/K₀(W),  U² + W² = V²</p>
            <p className="font-mono">w_PII = √2 a K₁(W) / (U K₀(W)),  MFD = 2w</p>
            <p className="font-mono">Γ = (W²/V²)(1 + J₀²(U)/J₁²(U)),  b = W²/V²</p>
            <p>
              Weakly guiding step-index fibre (Gloge 1971). Petermann II is the far-field MFD that ITU-T G.650.1 specifies;
              for the step profile it follows in closed form from the exact LP01 field. Marcuse&apos;s fit is the best Gaussian to the near field, about 2 % larger near V = 2.
              Graded or trench profiles (real G.652 and G.657 fibres) need a numerical mode solver.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
