"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { GRADED_MAX_SUBLAYERS, gradedIndexAt, gradedStack, gradedSublayersResolved, type GradedProfile } from "../../../physics/thin-film/graded-index";
import { stackResponse } from "../../../physics/thin-film/transfer-matrix";

export default function GradientIndexPage() {
  const [nSub, setNSub] = useURLState("nSub", 1.52, { min: 0.1, max: 10 });
  const [nInc, setNInc] = useURLState("nInc", 1.0, { min: 0.1, max: 10 });
  const [nSurface, setNSurface] = useURLState("nSurface", 1.1, { min: 0.1, max: 10 });
  const [thickness, setThickness] = useURLState("thickness", 500, { min: 1, max: 1e6 });
  const [profileRaw, setProfile] = useURLState("profile", "cosine");
  const profile: GradedProfile = profileRaw === "linear" || profileRaw === "exponential" ? profileRaw : "cosine";
  const [designWl, setDesignWl] = useURLState("designWl", 550, { min: 1, max: 20000 });

  const tmm = useMemo(() => {
    // Staircase of homogeneous sublayers, sized for the shortest plotted wavelength (0.5 λ).
    const stack = gradedStack(profile, nInc, nSub, nSurface, thickness * 1e-9, designWl * 1e-9);
    const layers = stack.layers;

    // Plot window 0.5–1.5 λ (401 points). Keep only finite points (invalid inputs give none).
    const wls: number[] = [];
    const R: number[] = [];
    const T: number[] = [];
    if (layers.length > 0) {
      for (let i = 0; i <= 400; i++) {
        const wl = designWl * (0.5 + i / 400);
        const response = stackResponse(stack, wl * 1e-9);
        if (Number.isFinite(response.R) && Number.isFinite(response.T)) {
          wls.push(wl);
          R.push(response.R);
          T.push(response.T);
        }
      }
    }
    // Exactly at the design wavelength (not a grid point)
    const design = layers.length > 0 ? stackResponse(stack, designWl * 1e-9) : { R: NaN, T: NaN };

    // Index profile for plotting: f = height / thickness
    const heights: number[] = [];
    const nProfile: number[] = [];
    for (let i = 0; i <= 100; i++) {
      const f = i / 100;
      const n = gradedIndexAt(profile, nSub, nSurface, f);
      if (!Number.isFinite(n)) continue;
      heights.push(thickness * f);
      nProfile.push(n);
    }

    const resolved = gradedSublayersResolved(thickness * 1e-9, 0.5 * designWl * 1e-9, Math.max(nSub, nSurface));
    return { wls, R, T, designR: design.R, designT: design.T, heights, nProfile, resolved };
  }, [nSub, nInc, nSurface, thickness, profile, designWl]);

  const pct = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(2)}%` : "—");

  return (
    <>

      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label={<>n<sub>substrate</sub></>} value={nSub} onChange={setNSub} min={0.1} max={10} step="0.01" />
        <ValidatedNumberInput label={<>n<sub>incident</sub></>} value={nInc} onChange={setNInc} min={0.1} max={10} step="0.01" />
        <ValidatedNumberInput label={<>n<sub>surface</sub></>} value={nSurface} onChange={setNSurface} min={0.1} max={10} step="0.01" />
        <ValidatedNumberInput label="Thickness (nm)" value={thickness} onChange={setThickness} min={1} max={1e6} />
        <ValidatedNumberInput label="Design λ (nm)" value={designWl} onChange={setDesignWl} min={1} max={20000} />
        <label className="block rounded-lg border border-seam bg-module p-4"><span className="text-sm text-legend">Profile</span>
          <select value={profile} onChange={e => setProfile(e.target.value)} className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            <option value="linear">Linear</option>
            <option value="cosine">Cosine</option>
            <option value="exponential">Exponential</option>
          </select></label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2">R at Design λ</p>
          <p className="text-3xl font-bold text-legend">{pct(tmm.designR)}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2">T at Design λ</p>
          <p className="text-3xl font-bold text-legend">{pct(tmm.designT)}</p>
        </div>
      </div>

      {!tmm.resolved && (
        <p className="text-signal text-sm mb-4">
          The layer is too thick for {GRADED_MAX_SUBLAYERS} sublayers: below 2 per λ_min/n_max (λ_min = λ/2) the equal
          staircase steps act as a grating and add a false Bragg reflection to the short-wavelength end of the spectrum.
        </p>
      )}

      <div className="bg-module border border-seam rounded-lg p-4 mb-4">
        <h2 className="text-sm font-semibold text-legend mb-2">Formulas</h2>
        <div className="space-y-1 text-sm text-legend font-mono">
          <p>linear: n_s + (n_t − n_s)f</p>
          <p>cosine: n_s + (n_t − n_s)(1 − cos πf)/2</p>
          <p>exponential: n_s(n_t/n_s)^f</p>
          <p>f = height/thickness (n_s = n_substrate, n_t = n_surface)</p>
          <p>Staircase of ≥ 50 sublayers (10 per λ_min/n_max, at most {GRADED_MAX_SUBLAYERS}), each at its mid-height index.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-4">
        <div className="bg-module rounded-lg p-4">
          <p className="text-sm text-legend-2 mb-2">Index Profile</p>
          <ChartPanel data={[{ x: tmm.nProfile, y: tmm.heights, type: "scatter", mode: "lines", line: { color: "#c77a4a" } }]} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            font: { color: "#9ca3af", size: 11 }, xaxis: { title: "Refractive Index", gridcolor: "#374151" },
            yaxis: { title: "Height above substrate (nm)", gridcolor: "#374151" },
            margin: { t: 20, r: 20, b: 40, l: 55 }, height: 280,
          }} />
        </div>
        <div className="bg-module rounded-lg p-4">
          <p className="text-sm text-legend-2 mb-2">Reflectance / Transmittance</p>
          <ChartPanel data={[
            { x: tmm.wls, y: tmm.R, type: "scatter", mode: "lines", name: "R", line: { color: "#f87171" } },
            { x: tmm.wls, y: tmm.T, type: "scatter", mode: "lines", name: "T", line: { color: "#60a5fa" } },
          ]} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            font: { color: "#9ca3af", size: 11 }, xaxis: { title: "λ (nm)", gridcolor: "#374151" },
            yaxis: { title: "R / T", gridcolor: "#374151", range: [0, 1.05] },
            margin: { t: 20, r: 20, b: 40, l: 45 }, height: 280,
          }} />
        </div>
      </div>
    </>
  );
}
