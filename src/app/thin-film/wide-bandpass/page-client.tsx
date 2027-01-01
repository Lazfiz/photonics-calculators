"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { clampToRange } from "../../../lib/number-input";
import { incoherentLosslessFaces } from "../../../physics/thin-film/edge-filter";
import { stopBandEdges } from "../../../physics/thin-film/quarter-wave-stack";
import { stackResponse } from "../../../physics/thin-film/transfer-matrix";
import { wideBandpassDesign, wideBandpassPassBand } from "../../../physics/thin-film/wide-bandpass";

const NM = 1e-9;
const nmText = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "—");

export default function WideBandpassPage() {
  const [nH, setNH] = useURLState("nH", 2.35, { min: 1, max: 5 });
  const [nL, setNL] = useURLState("nL", 1.45, { min: 1, max: 5 });
  const [nSub, setNSub] = useURLState("nSub", 1.52, { min: 1, max: 5 });
  const [cutOn, setCutOn] = useURLState("cutOn", 500, { min: 100, max: 20000 });
  const [cutOff, setCutOff] = useURLState("cutOff", 700, { min: 100, max: 20000 });
  const [pairsRaw, setPairs] = useURLState("pairs", 8);
  const [facesRaw, setFaces] = useURLState("faces", "two");
  const faces = facesRaw === "one" ? "one" : "two";

  // The URL isn't range-checked: an integer number of periods per stack in 1–40.
  const periods = Math.round(clampToRange(pairsRaw, 1, 40));
  // Front face: long-pass edge at the cut-on. Back face: short-pass edge at the cut-off. Both stacks are
  // symmetric and lossless, so the back face reflects the same from the glass as from the air. Or both on the front face.
  const design = useMemo(
    () => wideBandpassDesign({ nH, nL, nSub, cutOn: cutOn * NM, cutOff: cutOff * NM, periods, faces }),
    [nH, nL, nSub, cutOn, cutOff, periods, faces],
  );
  const { valid, lpLambda0, spLambda0, front, back } = design;

  const results = useMemo(() => {
    if (!valid) return null;
    const { on, off, pass } = wideBandpassPassBand(design);
    return { on: on / NM, off: off / NM, pass };
  }, [valid, design]);

  const lpZone = stopBandEdges(lpLambda0, nH, nL);
  const spZone = stopBandEdges(spLambda0, nH, nL);

  const chartData = useMemo(() => {
    if (!valid || !results) return [];
    const lo = 0.6 * cutOn;
    const hi = 1.6 * cutOff;
    const wls = Array.from({ length: 1501 }, (_, i) => lo + ((hi - lo) * i) / 1500);
    const Rf = wls.map((wl) => stackResponse(front, wl * NM).R);
    if (!back) {
      return [{ x: wls, y: Rf.map((r) => 1 - r), type: "scatter", mode: "lines", name: "Filter T", line: { color: "#60a5fa", width: 2 } }];
    }
    const Rb = wls.map((wl) => stackResponse(back, wl * NM).R);
    return [
      { x: wls, y: wls.map((_, i) => incoherentLosslessFaces(Rf[i], Rb[i]).T), type: "scatter", mode: "lines", name: "Filter T", line: { color: "#60a5fa", width: 2 } },
      { x: wls, y: Rf.map((r) => 1 - r), type: "scatter", mode: "lines", name: "Front face", line: { color: "#34d399", width: 1, dash: "dot" } },
      { x: wls, y: Rb.map((r) => 1 - r), type: "scatter", mode: "lines", name: "Back face", line: { color: "#c77a4a", width: 1, dash: "dot" } },
    ];
  }, [valid, results, cutOn, cutOff, front, back]);

  const fwhm = results ? results.off - results.on : NaN;
  const peak = results?.pass.max ?? NaN;
  const mean = results?.pass.mean ?? NaN;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label={<>n<sub>H</sub> (high index)</>} value={nH} onChange={setNH} min={1} max={5} step="0.01" />
        <ValidatedNumberInput label={<>n<sub>L</sub> (low index)</>} value={nL} onChange={setNL} min={1} max={5} step="0.01" />
        <ValidatedNumberInput label={<>n<sub>substrate</sub></>} value={nSub} onChange={setNSub} min={1} max={5} step="0.01" />
        <ValidatedNumberInput label="Periods per stack (N)" value={periods} onChange={setPairs} min={1} max={40} step="1" />
        <ValidatedNumberInput label="Cut-on edge (nm), long-pass stack" value={cutOn} onChange={setCutOn} min={100} max={20000} step="10" />
        <ValidatedNumberInput label="Cut-off edge (nm), short-pass stack" value={cutOff} onChange={setCutOff} min={100} max={20000} step="10" />
        <div>
          <label htmlFor="wbp-faces" className="block text-sm font-medium text-legend-2 mb-1">Where the stacks are</label>
          <select
            id="wbp-faces"
            value={faces}
            onChange={(e) => setFaces(e.target.value)}
            className="w-full bg-module border border-seam rounded px-3 py-2 text-legend"
          >
            <option value="two">One on each face</option>
            <option value="one">Both on the front face</option>
          </select>
        </div>
      </div>

      {!valid && <p className="text-signal text-sm mb-6">Set n<sub>H</sub> above n<sub>L</sub> and the cut-on below the cut-off.</p>}
      {valid && results && !Number.isFinite(results.on) && (
        <p className="text-signal text-sm mb-6">No pass band above 50 %: the edges are too close or the stacks too weak.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2">Pass band (50 % points)</p>
          <p className="text-2xl font-bold text-legend">{nmText(results?.on ?? NaN)} – {nmText(results?.off ?? NaN)} nm</p>
          <p className="text-sm text-legend-3 mt-1">Width {nmText(fwhm)} nm</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2">Peak T in the pass band</p>
          <p className="text-2xl font-bold text-legend">{Number.isFinite(peak) ? `${(peak * 100).toFixed(2)} %` : "—"}</p>
          <p className="text-sm text-legend-3 mt-1">Mean {Number.isFinite(mean) ? `${(mean * 100).toFixed(1)} %` : "—"} between the 50 % points</p>
        </div>
      </div>

      <div className="bg-module rounded p-4 mb-6 space-y-1">
        <p className="text-legend">{faces === "one" ? "Long-pass stack, next to the air" : "Front face"}: (H/2 L H/2)<sup>{periods}</sup> at λ₀ = <span className="text-legend font-mono">{nmText(lpLambda0 / NM)} nm</span>, reflects <span className="text-legend font-mono">{nmText(lpZone.short / NM)}–{nmText(lpZone.long / NM)} nm</span></p>
        <p className="text-legend">{faces === "one" ? "Short-pass stack, below it" : "Back face"}: (L/2 H L/2)<sup>{periods}</sup> at λ₀ = <span className="text-legend font-mono">{nmText(spLambda0 / NM)} nm</span>, reflects <span className="text-legend font-mono">{nmText(spZone.short / NM)}–{nmText(spZone.long / NM)} nm</span></p>
        <p className="text-legend text-xs mt-2">
          Each stack is an edge filter with λ₀ = λ<sub>edge</sub>(1 ∓ Δg).{" "}
          {faces === "one"
            ? "The stacks interfere. A period L/2 H L/2 with a phase of 270° at the middle of the band matches them to the substrate. T is the light that enters the substrate; its other side is not counted."
            : "The faces of the thick substrate add in intensity: T = T₁T₂/(1 − R₁R₂)."}{" "}
          Outside the two reflection zones (and near λ₀/3) the filter transmits again; a real filter adds
          blocking stacks there.
        </p>
      </div>

      <ChartPanel data={chartData} layout={{
        paper_bgcolor: "#111827", plot_bgcolor: "#111827", font: { color: "#9ca3af" },
        xaxis: { title: "Wavelength (nm)", gridcolor: "#374151" },
        yaxis: { title: "Transmittance", gridcolor: "#374151", range: [0, 1.05] },
        margin: { t: 20, b: 40, l: 50, r: 20 }, autosize: true,
        legend: { x: 0.01, y: 0.99, bgcolor: "rgba(0,0,0,0.3)", font: { size: 11 } },
      }} />
    </>
  );
}
