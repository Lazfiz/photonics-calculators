"use client";

import { useMemo } from "react";
import { numberInputMode } from "../../../lib/number-input";
import { useURLState } from "../../../hooks/use-url-state";
import ChartPanel from "../../../components/chart-panel";
import { CONVENTION_NOTE, fix, stokesProblem } from "../../../components/polarization-format";
import { MUELLER_ELEMENTS as ELEMENTS, applyMueller, chainMueller, type MuellerMatrix } from "../../../physics/polarization/mueller";
import { isPhysicalStokes, outputDegreeOfPolarization, type Stokes } from "../../../physics/polarization/stokes";

const NONE = "none";
const DEFAULT_ELEMENT = "h-polarizer";
const STOKES_LABELS = ["S₀ (I)", "S₁", "S₂", "S₃"];

export default function MuellerMatrixPage() {
  // Input state is mirrored to the URL: one param per Stokes component, and six element slots
  // (element1..6, "none" = empty); the chain is the non-empty slots in order.
  const [s0, setS0] = useURLState("s0", 1);
  const [s1, setS1] = useURLState("s1", 1);
  const [s2, setS2] = useURLState("s2", 0);
  const [s3, setS3] = useURLState("s3", 0);
  const inputStokes = useMemo<Stokes>(() => [s0, s1, s2, s3], [s0, s1, s2, s3]);
  const stokesSetters = [setS0, setS1, setS2, setS3];
  const setInputStokes = (S: Stokes) => stokesSetters.forEach((set, i) => set(S[i]));
  const [slot1, setSlot1] = useURLState("element1", DEFAULT_ELEMENT);
  const [slot2, setSlot2] = useURLState("element2", NONE);
  const [slot3, setSlot3] = useURLState("element3", NONE);
  const [slot4, setSlot4] = useURLState("element4", NONE);
  const [slot5, setSlot5] = useURLState("element5", NONE);
  const [slot6, setSlot6] = useURLState("element6", NONE);
  const slotSetters = [setSlot1, setSlot2, setSlot3, setSlot4, setSlot5, setSlot6];
  // An id that names no element is treated as empty.
  const slots = [slot1, slot2, slot3, slot4, slot5, slot6].map((v) => (Object.hasOwn(ELEMENTS, v) ? v : NONE));
  const slotOf = slots.map((v, i) => (v !== NONE ? i : -1)).filter((i) => i >= 0);
  const elements = slotOf.map((i) => slots[i]);

  const addElement = () => {
    const free = slots.findIndex((v) => v === NONE);
    if (free >= 0) slotSetters[free](DEFAULT_ELEMENT);
  };
  const removeElement = (i: number) => slotSetters[slotOf[i]](NONE);
  const updateElement = (i: number, val: string) => slotSetters[slotOf[i]](val);

  const problem = stokesProblem(inputStokes);

  // Element 1 acts first: M = M_n ⋯ M_1.
  const combinedMatrix = useMemo(
    () => chainMueller(elements.map((id) => ELEMENTS[id]?.matrix).filter((M): M is MuellerMatrix => M !== undefined)),
    [elements],
  );

  const outputStokes = useMemo<Stokes | null>(() => {
    if (!isPhysicalStokes(inputStokes)) return null;
    return applyMueller(combinedMatrix, inputStokes);
  }, [combinedMatrix, inputStokes]);

  // No light left (e.g. crossed polarizers): the output has no defined state.
  const dop = outputStokes ? outputDegreeOfPolarization(outputStokes, inputStokes[0]) : NaN;

  const chartData = useMemo(() => {
    if (!outputStokes) return null;
    return [
      {
        x: STOKES_LABELS, y: inputStokes,
        type: "bar" as const, name: "Input Stokes",
        marker: { color: "#60a5fa" },
      },
      {
        x: STOKES_LABELS, y: outputStokes,
        type: "bar" as const, name: "Output Stokes",
        marker: { color: "#f87171" },
      },
    ];
  }, [inputStokes, outputStokes]);

  return (
    <>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <p className="text-legend text-sm font-mono">S_out = M_n · M_(n-1) · … · M₁ · S_in</p>
        <p className="text-legend-3 text-xs mt-1">{CONVENTION_NOTE}</p>
      </div>

      <h2 className="text-lg font-semibold mb-3 text-legend">Input Stokes Vector</h2>
      <div className={`grid gap-4 grid-cols-4 ${problem ? "mb-3" : "mb-6"}`}>
        {STOKES_LABELS.map((label, i) => (
          <label key={i} className="block rounded-lg border border-seam bg-module p-4">
            <span className="text-sm text-legend">{label}</span>
            <input type="number" inputMode={numberInputMode()} value={inputStokes[i]} onChange={e => {
              const v = +e.target.value;
              if (!Number.isFinite(v)) return;
              const copy: Stokes = [...inputStokes]; copy[i] = v; setInputStokes(copy);
            }} step="0.01" className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend" />
          </label>
        ))}
      </div>
      {problem && <p className="mb-6 text-sm text-signal">{problem}</p>}

      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-lg font-semibold text-legend">Optical Elements (light travels →)</h2>
        <button onClick={addElement} disabled={slotOf.length >= slots.length} className="bg-screen disabled:opacity-50 hover:bg-screen text-phosphor text-sm px-3 py-1 rounded">+ Add Element</button>
      </div>

      <div className="space-y-2 mb-6">
        {elements.map((el, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="text-legend-3 text-sm w-6">{i + 1}.</span>
            <select aria-label={`Element ${i + 1}`} value={el} onChange={e => updateElement(i, e.target.value)}
              className="flex-1 bg-module border border-legend-3/35 rounded px-3 py-2 text-legend text-sm">
              {Object.entries(ELEMENTS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <button aria-label={`Remove element ${i + 1}`} onClick={() => removeElement(i)} className="text-legend hover:text-signal text-sm px-2">✕</button>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <div className="bg-module rounded-lg p-4">
          <h3 className="text-sm text-legend-2 mb-2">Output Stokes Vector</h3>
          <div className="grid grid-cols-4 gap-2">
            {STOKES_LABELS.map((label, i) => (
              <div key={i} className="text-center">
                <p className="text-xs text-legend-3">{label}</p>
                <p className="text-lg font-bold text-legend">{outputStokes ? fix(outputStokes[i], 3) : "—"}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-legend-3 mt-2">
            DOP: {Number.isFinite(dop) ? `${fix(dop * 100, 1)}%` : "—"}
          </p>
        </div>

        {elements.length > 0 && (
          <div className="bg-module rounded-lg p-4">
            <h3 className="text-sm text-legend-2 mb-2">Combined Mueller Matrix</h3>
            <div className="font-mono text-xs text-legend space-y-0.5">
              {combinedMatrix.map((row, i) => (
                <div key={i}>[{row.map(v => fix(v, 2).padStart(6)).join(", ")}]</div>
              ))}
            </div>
          </div>
        )}
      </div>

      {chartData && (
        <div className="bg-module rounded-lg p-4">
          <ChartPanel data={chartData} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            font: { color: "#9ca3af" },
            barmode: "group",
            xaxis: { gridcolor: "#374151" },
            yaxis: { title: "Stokes Parameter", gridcolor: "#374151" },
            margin: { t: 30, r: 30, b: 50, l: 70 },
          }} />
        </div>
      )}
    </>
  );
}
