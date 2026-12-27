"use client";

import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  axelrodRecovery, frapSummary, soumpasisRecovery, spreadBleachRecovery,
} from "../../../physics/imaging/fluorescence-dynamics";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);

const row = (label: string, value: string, color = "") => (
  <div className="flex justify-between border-b border-seam pb-2">
    <span className="text-legend-2">{label}</span>
    <span className={`font-mono ${color}`}>{value}</span>
  </div>
);

export default function FRAPPage() {
  const [modelRaw, setModel] = useURLState("model", "disk");
  const [wRaw, setW] = useURLState("w0", 1.0); // µm, disk radius or 1/e² beam radius
  const [reRaw, setRe] = useURLState("spreadRadius", 2); // µm, confocal: 1/e² radius in the first image
  const [tHalfRaw, setTHalf] = useURLState("tauHalf", 2.0); // s
  const [mobileRaw, setMobile] = useURLState("mobileFrac", 0.7);
  const [f0Raw, setF0] = useURLState("postBleach", 0.3); // disk: F(0)/F_i
  const [kRaw, setK] = useURLState("bleachK", 1); // Gaussian: bleach depth K
  const model = modelRaw === "gaussian" || modelRaw === "spread" ? modelRaw : "disk";
  const w = clamp(wRaw, 0.1, 50, 1);
  const re = clamp(reRaw, 0.1, 50, 2);
  const tHalf = clamp(tHalfRaw, 0.001, 10000, 2);
  const mobile = clamp(mobileRaw, 0, 1, 0.7);
  const K = clamp(kRaw, 0.01, 20, 1);
  const { F0, gamma, tauD, D, plateau: Finf } = frapSummary({
    model, w: w * 1e-6, spreadRadius: re * 1e-6, tHalf, mobile, postBleach: clamp(f0Raw, 0, 0.99, 0.3), bleachK: K,
  });
  const recovery = (t: number) =>
    model === "gaussian" ? axelrodRecovery(t / tauD, K) : model === "spread" ? spreadBleachRecovery(t / tauD, w / re) : soumpasisRecovery(t / tauD);

  const tMax = 10 * tHalf;
  const ts = Array.from({ length: 201 }, (_, i) => (i * tMax) / 200);
  const flat = (y: number) => ts.map(() => y);
  const chart = [
    { x: ts, y: ts.map((t) => F0 + mobile * (1 - F0) * recovery(t)), type: "scatter" as const, mode: "lines" as const, name: "F(t)/F_i", line: { color: "#60a5fa" } },
    { x: ts, y: flat(Finf), type: "scatter" as const, mode: "lines" as const, name: "Plateau F(∞)", line: { color: "#4ade80", dash: "dash" } },
    { x: ts, y: flat(1), type: "scatter" as const, mode: "lines" as const, name: "Pre-bleach F_i", line: { color: "#f87171", dash: "dot" } },
    { x: [tHalf, tHalf], y: [0, 1], type: "scatter" as const, mode: "lines" as const, name: "τ½", line: { color: "#facc15", dash: "dash" } },
  ];

  const fmt = (x: number, digits: number, unit = "") => (Number.isFinite(x) ? `${x.toFixed(digits)}${unit}` : "—");

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4 space-y-4">
          <div>
            <label htmlFor="bleach-profile" className="block text-sm text-legend-2 mb-1">Bleach profile</label>
            <select id="bleach-profile" value={model} onChange={(e) => setModel(e.target.value)} className="w-full bg-raised border border-legend-3/35 rounded px-3 py-2 text-legend">
              <option value="disk">Uniform disk (Soumpasis 1983)</option>
              <option value="gaussian">Gaussian beam (Axelrod 1976)</option>
              <option value="spread">Confocal microscope (Kang 2012)</option>
            </select>
          </div>
          <ValidatedNumberInput label={model === "disk" ? "Bleach disk radius w (µm)" : model === "spread" ? "Radius set on the microscope r_n (µm)" : "Beam 1/e² radius w (µm)"} value={wRaw} onChange={setW} min={0.1} max={50} step="0.1" />
          {model === "spread" && (
            <ValidatedNumberInput label="Radius in the first image r_e, 1/e² (µm)" value={reRaw} onChange={setRe} min={0.1} max={50} step="0.1" />
          )}
          {model === "spread" && re < w && (
            <p className="text-signal text-sm">The radius after the bleach, r_e, cannot be smaller than the radius set, r_n.</p>
          )}
          <ValidatedNumberInput label="Half-recovery time τ½ (s)" value={tHalfRaw} onChange={setTHalf} min={0.001} max={10000} step="0.1" />
          <ValidatedNumberInput label="Mobile fraction" value={mobileRaw} onChange={setMobile} min={0} max={1} step="0.05" />
          {model !== "gaussian" ? (
            <ValidatedNumberInput label="Post-bleach intensity F(0)/F_i" value={f0Raw} onChange={setF0} min={0} max={0.99} step="0.05" />
          ) : (
            <ValidatedNumberInput label="Bleach depth K" value={kRaw} onChange={setK} min={0.01} max={20} step="0.1" />
          )}
        </div>

        <div className="bg-module border border-seam rounded-lg p-4 space-y-3">
          <h2 className="text-lg font-semibold">Results</h2>
          {row("Diffusion coefficient D", Number.isFinite(D) ? `${(D * 1e12).toPrecision(4)} µm²/s` : "—", "text-legend")}
          {row("γ = τ½/τ_D", fmt(gamma, 4), "text-legend")}
          {row(model === "spread" ? "Diffusion time τ_D = r_e²/(4D)" : "Diffusion time τ_D = w²/(4D)", fmt(tauD, 3, " s"))}
          {row("Post-bleach F(0)/F_i", fmt(F0, 3), "text-legend")}
          {row("Plateau F(∞)/F_i", fmt(Finf, 3), "text-legend")}
          {row("Immobile fraction", fmt((1 - mobile) * 100, 1, " %"), "text-legend")}
        </div>
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <h2 className="text-lg font-semibold mb-4">Recovery curve</h2>
        <ChartPanel bare
          data={chart}
          layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#ccc" }, margin: { l: 60, r: 20, t: 20, b: 60 },
            xaxis: { title: "Time after the bleach (s)", gridcolor: "#333" }, yaxis: { title: "F(t)/F_i", gridcolor: "#333", range: [0, 1.05] }, showlegend: true,
          }}
        />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <h3 className="text-lg font-semibold mb-2">Model</h3>
        <div className="text-sm text-legend space-y-1 font-mono">
          <p>F(t) = F(0) + M (F_i − F(0)) f(t), τ_D = w²/(4D), D = γ w²/(4τ½)</p>
          <p>Disk: f(t) = e^(−2τ_D/t) [I₀(2τ_D/t) + I₁(2τ_D/t)], γ = 0.8946</p>
          <p>Gaussian: F(t)/F_i = Σ (−K)ⁿ/n! / (1 + n(1 + 2t/τ_D)), F(0)/F_i = (1 − e^(−K))/K</p>
          <p>Confocal: f(t) = 2t/(τ_D (1 + r_n²/r_e²) + 2t), τ_D = r_e²/(4D), D = (r_e² + r_n²)/(8τ½)</p>
        </div>
        <p className="text-xs text-legend-3 mt-2">
          Free 2D diffusion after an instantaneous bleach, with an immobile fraction 1 − M that stays bleached. The
          fluorescence is collected over the bleached disk (Soumpasis) or through the same Gaussian beam (Axelrod). Soumpasis
          (1983) solved the uniformly bleached disk exactly (his D = 0.224 w²/τ½); Axelrod et al. (1976) the Gaussian beam,
          where γ grows with the bleach depth K. The confocal model starts from the
          spread profile of the first image (Kang et al. 2012). Flow, binding reactions and loss of
          fluorescence during the recovery imaging are not included; the bleached area must be small next to the cell.
        </p>
        <p className="text-sm text-legend-2 mt-3">
          On a confocal microscope, molecules spread while the spot is being bleached. In cells, the disk model with the
          radius set on the microscope then gave D 4 to 24 times too low, most for the fastest molecule. With the radius r_e
          measured in the first image after the bleach, the confocal model came within 11 % of a full fit (Kang et al. 2012).
        </p>
      </div>
    </>
  );
}
