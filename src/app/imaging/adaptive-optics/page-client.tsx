"use client";

import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { nollResidual, strehlRatio } from "../../../physics/free-space-comms/turbulence";
import { adaptiveOpticsSummary, DM_LABELS, DM_TYPES, MAX_MODES, type DmType } from "../../../physics/imaging/adaptive-optics";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);

const row = (label: string, value: string, color = "") => (
  <div className="flex justify-between gap-4 border-b border-seam pb-2">
    <span className="text-legend-2">{label}</span>
    <span className={`font-mono text-right ${color}`}>{value}</span>
  </div>
);

const fmt = (x: number, digits: number, unit = "") => (Number.isFinite(x) ? `${x.toFixed(digits)}${unit}` : "—");

const buttonClass = (active: boolean) =>
  `px-3 py-2 rounded text-sm font-medium ${active ? "bg-screen text-phosphor" : "bg-raised text-legend hover:bg-legend-3/20"}`;

export default function AdaptiveOpticsPage() {
  const [wavelengthRaw, setWavelength] = useURLState("wavelength", 550);
  const [dr0Raw, setDr0] = useURLState("dr0", 10);
  const [modesRaw, setModes] = useURLState("numZernike", 15);
  const [actuatorsRaw, setActuators] = useURLState("dmActuators", 32);
  const [dmTypeRaw, setDmType] = useURLState("dmType", "continuous");
  const [strokeRaw, setStroke] = useURLState("dmStroke", 5);
  const wavelengthNm = clamp(wavelengthRaw, 200, 20000, 550);
  const dr0 = clamp(dr0Raw, 0.1, 200, 10);
  const modes = Math.round(clamp(modesRaw, 1, MAX_MODES, 15));
  const actuators = clamp(actuatorsRaw, 1, 200, 32);
  const dmType: DmType = DM_TYPES.find((t) => t === dmTypeRaw) ?? "continuous";
  const strokeUm = clamp(strokeRaw, 0, 100, 5);

  // σ² in rad², with r₀ = 1 so that D = D/r₀; rms optical path σλ/2π in nm. A ±3σ span of the tip-tilt-removed
  // wavefront is 6σ of optical path; reflection halves it on the mirror surface.
  const s = adaptiveOpticsSummary({ wavelength: wavelengthNm * 1e-9, dr0, modes, actuators, dmType, stroke: strokeUm * 1e-6 });
  const { openVariance: open, modalVariance: modal, zonalVariance: zonal, strehlOpen, strehlModal, strehlZonal } = s;
  const strokeNeededUm = s.strokeNeeded * 1e6;

  const curve = (() => {
    const js: number[] = [];
    for (let k = 0; k <= 90; k++) {
      const j = Math.round(10 ** (k / 30));
      if (j !== js[js.length - 1]) js.push(j);
    }
    return { x: js, y: js.map((j) => strehlRatio(nollResidual(j) * dr0 ** (5 / 3), dr0, 1)) };
  })();
  const chart = [
    { ...curve, type: "scatter" as const, mode: "lines" as const, name: "Modal: first J Zernike modes corrected", line: { color: "#60a5fa" } },
    { x: [1, MAX_MODES], y: [strehlZonal, strehlZonal], type: "scatter" as const, mode: "lines" as const, name: `DM fitting limit, ${actuators} across`, line: { color: "#f87171", dash: "dash" } },
    { x: [modes], y: [strehlModal], type: "scatter" as const, mode: "markers" as const, name: "Current J", marker: { color: "#facc15", size: 10 } },
  ];

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4 space-y-4">
          <ValidatedNumberInput label="Wavelength (nm)" value={wavelengthRaw} onChange={setWavelength} min={200} max={20000} step="any" />
          <ValidatedNumberInput label="D/r₀ at this wavelength" value={dr0Raw} onChange={setDr0} min={0.1} max={200} step="any" />
          <p className="text-xs text-legend-3">
            r₀ grows as λ^(6/5): r₀ = 10 cm at 500 nm is 11.2 cm at 550 nm and 59 cm at 2.2 µm.
          </p>
          <ValidatedNumberInput label="Zernike modes corrected J (piston = 1)" value={modesRaw} onChange={setModes} min={1} max={MAX_MODES} step="1" />
          <ValidatedNumberInput label="Actuators (or segments) across the pupil" value={actuatorsRaw} onChange={setActuators} min={1} max={200} step="any" />
          <div role="group" aria-label="Deformable mirror type" className="flex flex-wrap gap-2">
            {DM_TYPES.map((t) => (
              <button key={t} onClick={() => setDmType(t)} aria-pressed={dmType === t} className={buttonClass(dmType === t)}>{DM_LABELS[t]}</button>
            ))}
          </div>
          <ValidatedNumberInput label="DM stroke, surface peak-to-valley (µm)" value={strokeRaw} onChange={setStroke} min={0} max={100} step="any" />
        </div>

        <div className="bg-module border border-seam rounded-lg p-4 space-y-3">
          <h2 className="text-lg font-semibold">Results</h2>
          {row("Uncorrected σ² = 1.0299 (D/r₀)^(5/3)", `${fmt(open, 3, " rad²")} (${fmt(s.openRms * 1e9, 0, " nm rms")})`)}
          {row("Strehl, uncorrected", fmt(strehlOpen, 4), "text-legend")}
          {row(`Modal residual Δ${modes} (D/r₀)^(5/3)`, `${fmt(modal, 4, " rad²")} (${fmt(s.modalRms * 1e9, 1, " nm rms")})`)}
          {row(`Strehl, ${modes} modes corrected`, fmt(strehlModal, 4), "text-legend")}
          {row(`DM pitch d/r₀ = (D/r₀)/${actuators}`, fmt(dr0 / actuators, 4))}
          {row(s.zonalCapped ? "Fitting error (capped at one segment)" : "Fitting error κ (d/r₀)^(5/3)", `${fmt(zonal, 4, " rad²")} (${fmt(s.zonalRms * 1e9, 1, " nm rms")})`)}
          {row("Strehl, DM fitting limit", fmt(strehlZonal, 4), "text-legend")}
          {s.zonalCapped && (
            <p className="text-sm text-signal">
              Fewer than ≈ 1.13 piston-only (≈ 1.19 piston + tip-tilt) segments across: κ (d/r₀)^(5/3) exceeds what one
              segment leaves, Noll&apos;s Δ₁ (D/r₀)^(5/3) (Δ₃ with tip-tilt), so the fitting error is capped there.
            </p>
          )}
          {row("Stroke for ±3σ, tip-tilt removed", fmt(strokeNeededUm, 2, " µm"), !s.strokeShort ? "text-phosphor" : "text-signal")}
          {s.strokeShort && <p className="text-sm text-signal">The stroke is short of ±3σ: large excursions will saturate the mirror.</p>}
          <p className="text-xs text-legend-3">
            The modal and DM rows are two separate estimates of perfect correction, not terms to add: a mirror
            with N actuators across corrects roughly the first (π/4)N² modes (three per piston + tip-tilt segment). With correction,
            Strehl = e^(−σ²) + (1 − e^(−σ²))/(1 + (D/r₀)²), the coherent core plus the seeing halo; it reads high when only the first
            few modes are corrected. Uncorrected (J = 1), it is the long-exposure average over the turbulence (Fried 1966). The stroke row covers the tip-tilt-removed residual (σ² = 0.134
            (D/r₀)^(5/3)); the tip-tilt itself (0.896 (D/r₀)^(5/3)) is taken by a separate mirror. Servo lag, noise and anisoplanatism are left out; the
            free-space AO calculator adds the servo lag.
          </p>
        </div>
      </div>

      <div className="bg-module border border-seam rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-4">Strehl ratio vs Zernike modes corrected</h2>
        <ChartPanel bare data={chart} layout={{
          paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#ccc" },
          xaxis: { title: "Zernike modes corrected J", gridcolor: "#333", type: "log" },
          yaxis: { title: "Strehl ratio", gridcolor: "#333", range: [0, 1.05] },
          margin: { l: 60, r: 20, t: 20, b: 50 }, showlegend: true,
        }} />
      </div>
    </>
  );
}
