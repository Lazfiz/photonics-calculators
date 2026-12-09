"use client";

import { useMemo } from "react";
import { numberInputMode } from "../../../lib/number-input";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { CONVENTION_NOTE, fix, stokesProblem } from "../../../components/polarization-format";
import {
  applyMueller,
  chainMueller,
  muellerElementKind,
  muellerElementMatrix,
  type MuellerElementKind,
} from "../../../physics/polarization/mueller";
import { analyzerIntensity, degreeOfPolarization, isPhysicalStokes, polarizedIntensity, type Stokes } from "../../../physics/polarization/stokes";

const DEG = Math.PI / 180;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
type ElementKind = MuellerElementKind;
const elementKind = muellerElementKind;
const elementMatrix = muellerElementMatrix;

const PARAM_LABELS: Record<ElementKind, string> = {
  polarizer: "Transmission axis (°)",
  retarder: "Retardance (°)",
  rotator: "Rotation (°, counter-clockwise)",
  depolarizer: "Depolarization (%)",
};

export default function MuellerPolarimetryPage() {
  // One URL param per Stokes component; the default is H linear.
  const [s0, setS0] = useURLState("s0", 1);
  const [s1, setS1] = useURLState("s1", 1);
  const [s2, setS2] = useURLState("s2", 0);
  const [s3, setS3] = useURLState("s3", 0);
  const inputS = useMemo<Stokes>(() => [s0, s1, s2, s3], [s0, s1, s2, s3]);
  const stokesSetters = [setS0, setS1, setS2, setS3];
  const setInputS = (s: Stokes) => stokesSetters.forEach((set, i) => set(s[i]));
  const [element1In, setElement1] = useURLState("element1", "retarder");
  const element1 = elementKind(element1In, "retarder");
  const [param1, setParam1] = useURLState("param1", 90); // retardance, angle or depolarization
  const [axis1, setAxis1] = useURLState("axis1", 0); // fast axis of a retarder
  const [element2In, setElement2] = useURLState("element2", "polarizer");
  const element2 = elementKind(element2In, "polarizer");
  const [param2, setParam2] = useURLState("param2", 0);
  const [axis2, setAxis2] = useURLState("axis2", 0);
  const [analyzerAngle, setAnalyzerAngle] = useURLState("analyzerAngle", 45);

  const problem = stokesProblem(inputS);

  // M = M2 · M1: element 1 acts first.
  const outputS = useMemo<Stokes | null>(() => {
    if (!isPhysicalStokes(inputS)) return null;
    const M = chainMueller([elementMatrix(element1, param1, axis1), elementMatrix(element2, param2, axis2)]);
    return applyMueller(M, inputS);
  }, [inputS, element1, param1, axis1, element2, param2, axis2]);

  // No light left (e.g. crossed polarizers): the output has no defined state.
  const lit = outputS !== null && outputS[0] > 1e-12 * inputS[0];

  const finalIntensity = outputS ? analyzerIntensity(outputS, analyzerAngle * DEG) : NaN;
  const dopOut = outputS && lit ? degreeOfPolarization(outputS) : NaN;

  const scanData = useMemo(() => {
    if (!outputS) return null;
    const angles = Array.from({ length: 180 }, (_, i) => i);
    const intensities = angles.map(a => analyzerIntensity(outputS, a * DEG));
    return [
      { x: angles, y: intensities, type: "scatter" as const, mode: "lines" as const, name: "I(θ)", line: { color: "#60a5fa", width: 2 } },
    ];
  }, [outputS]);

  const elementCard = (
    title: string,
    kind: ElementKind,
    setKind: (k: ElementKind) => void,
    param: number,
    setParam: (v: number) => void,
    axis: number,
    setAxis: (v: number) => void,
  ) => (
    <div className="bg-module border border-seam rounded-lg p-4">
      <h3 className="text-sm text-legend-2 mb-3">{title}</h3>
      <select value={kind} onChange={e => setKind(e.target.value as ElementKind)} aria-label={`${title} type`} className="w-full bg-raised border border-legend-3/50 rounded px-3 py-2 text-legend mb-3">
        <option value="polarizer">Linear Polarizer</option>
        <option value="retarder">Retarder (QWP/HWP)</option>
        <option value="rotator">Rotator</option>
        <option value="depolarizer">Depolarizer</option>
      </select>
      {kind === "depolarizer"
        ? <ValidatedNumberInput label={PARAM_LABELS[kind]} value={clamp(param, 0, 100)} onChange={setParam} min={0} max={100} step="1" />
        : <ValidatedNumberInput label={PARAM_LABELS[kind]} value={param} onChange={setParam} step="1" />}
      {kind === "retarder" && (
        <div className="mt-3">
          <ValidatedNumberInput label="Fast axis (°)" value={axis} onChange={setAxis} step="1" />
        </div>
      )}
    </div>
  );

  return (
    <>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <p className="text-legend text-sm font-mono">S_out = M · S_in, M_total = M_n · ... · M_2 · M_1</p>
        <p className="text-legend-3 text-xs mt-1">Mueller calculus: 4×4 matrices operate on 4×1 Stokes vectors</p>
        <p className="text-legend-3 text-xs mt-1">{CONVENTION_NOTE}</p>
      </div>

      <h2 className="text-lg font-semibold mb-3 text-legend">Input Stokes Vector</h2>
      <div className="grid gap-4 sm:grid-cols-4 mb-6">
        {["S₀", "S₁", "S₂", "S₃"].map((label, i) => (
          <label key={label} className="block rounded-lg border border-seam bg-module p-4">
            <span className="text-sm text-legend">{label}</span>
            <input type="number" inputMode={numberInputMode()} value={inputS[i]} onChange={e => {
              const v = +e.target.value;
              if (Number.isFinite(v)) stokesSetters[i](v);
            }} step="0.1" className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend" />
          </label>
        ))}
      </div>

      <div className={`flex flex-wrap gap-2 ${problem ? "mb-3" : "mb-8"}`}>
        <button onClick={() => setInputS([1, 1, 0, 0])} className="text-xs bg-raised hover:bg-legend-3/20 border border-legend-3/50 rounded px-2 py-1 text-legend">H linear</button>
        <button onClick={() => setInputS([1, 0, 1, 0])} className="text-xs bg-raised hover:bg-legend-3/20 border border-legend-3/50 rounded px-2 py-1 text-legend">+45° linear</button>
        <button onClick={() => setInputS([1, 0, 0, 1])} className="text-xs bg-raised hover:bg-legend-3/20 border border-legend-3/50 rounded px-2 py-1 text-legend">RCP</button>
        <button onClick={() => setInputS([1, 0.3, 0.2, 0.1])} className="text-xs bg-raised hover:bg-legend-3/20 border border-legend-3/50 rounded px-2 py-1 text-legend">Partial</button>
      </div>

      {problem && <p className="mb-8 text-sm text-signal">{problem}</p>}

      <div className="grid gap-6 sm:grid-cols-2 mb-8">
        {elementCard("Element 1", element1, setElement1, param1, setParam1, axis1, setAxis1)}
        {elementCard("Element 2", element2, setElement2, param2, setParam2, axis2, setAxis2)}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Output S₀</p>
          <p className="text-2xl font-bold text-legend">{outputS ? fix(outputS[0], 3) : "—"}</p>
        </div>
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Output DOP</p>
          <p className="text-2xl font-bold text-legend">{Number.isFinite(dopOut) ? `${fix(dopOut * 100, 1)}%` : "—"}</p>
        </div>
        <ValidatedNumberInput label="Analyzer angle (°)" value={analyzerAngle} onChange={setAnalyzerAngle} />
        <div className="bg-module border border-seam rounded-lg p-4">
          <p className="text-sm text-legend-2">Final Intensity</p>
          <p className="text-2xl font-bold text-legend">{fix(finalIntensity, 3)}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="bg-module rounded-lg p-4">
          <h3 className="text-sm text-legend-2 mb-2">Analyzer Scan</h3>
          {scanData ? (
            <ChartPanel data={scanData} layout={{
              paper_bgcolor: "transparent", plot_bgcolor: "transparent",
              font: { color: "#9ca3af" },
              xaxis: { title: "Analyzer Angle (°)", gridcolor: "#374151" },
              yaxis: { title: "Intensity", gridcolor: "#374151" },
              margin: { t: 20, r: 20, b: 50, l: 50 },
            }} />
          ) : (
            <p className="text-legend-3">—</p>
          )}
        </div>
        <div className="bg-module rounded-lg p-4">
          <h3 className="text-sm text-legend-2 mb-2">Output Stokes</h3>
          <div className="grid grid-cols-2 gap-4">
            <div><p className="text-xs text-legend-3">S₁</p><p className="font-mono text-legend">{outputS ? fix(outputS[1], 3) : "—"}</p></div>
            <div><p className="text-xs text-legend-3">S₂</p><p className="font-mono text-legend">{outputS ? fix(outputS[2], 3) : "—"}</p></div>
            <div><p className="text-xs text-legend-3">S₃</p><p className="font-mono text-legend">{outputS ? fix(outputS[3], 3) : "—"}</p></div>
            <div><p className="text-xs text-legend-3">|S|</p><p className="font-mono text-legend">{outputS ? fix(polarizedIntensity(outputS), 3) : "—"}</p></div>
          </div>
        </div>
      </div>
    </>
  );
}
