"use client";

import { useMemo } from "react";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import type { Complex } from "../../../physics/complex";
import {
  IDENTITY,
  JONES_CALCULUS_ELEMENTS,
  JONES_CALCULUS_INPUTS,
  intensity,
  jonesCalculusMatrix,
  propagate,
  stokesFromJones,
  type JonesCalculusElementType,
  type JonesCalculusInputKey,
  type JonesMatrix,
} from "../../../physics/polarization/jones";
import { CONVENTION_NOTE, degOrDash, fix, stateLabel } from "../../../components/polarization-format";
import ScrollRegion from "../../../components/scroll-region";
import { ellipseAngles } from "../../../physics/polarization/stokes";

type ElementType = JonesCalculusElementType;
const ELEMENT_OPTIONS = JONES_CALCULUS_ELEMENTS;

function cfmt(c: Complex): string {
  const r = fix(c.re, 3);
  const i = fix(c.im, 3);
  if (Number(i) === 0) return r;
  if (Number(r) === 0) return `${i}i`;
  return `${r}${c.im >= 0 ? "+" : ""}${i}i`;
}

interface JonesEl {
  type: ElementType;
  angle?: number;
}

const getJonesMatrix = (el: JonesEl): JonesMatrix => jonesCalculusMatrix(el.type, el.angle);

type InputPreset = JonesCalculusInputKey;
const INPUT_PRESETS = JONES_CALCULUS_INPUTS;

export default function JonesCalculusPage() {
  const [input, setInput] = useURLState("input", "linear-h");
  const [e1, setE1] = useURLState("element1", "none");
  const [e2, setE2] = useURLState("element2", "none");
  const [e3, setE3] = useURLState("element3", "none");
  const [e4, setE4] = useURLState("element4", "none");
  const [e5, setE5] = useURLState("element5", "none");
  const [e6, setE6] = useURLState("element6", "none");
  const [a1, setA1] = useURLState("angle1", 45, { min: -180, max: 180 });
  const [a2, setA2] = useURLState("angle2", 45, { min: -180, max: 180 });
  const [a3, setA3] = useURLState("angle3", 45, { min: -180, max: 180 });
  const [a4, setA4] = useURLState("angle4", 45, { min: -180, max: 180 });
  const [a5, setA5] = useURLState("angle5", 45, { min: -180, max: 180 });
  const [a6, setA6] = useURLState("angle6", 45, { min: -180, max: 180 });
  const setters = [setE1, setE2, setE3, setE4, setE5, setE6];
  const angleSetters = [setA1, setA2, setA3, setA4, setA5, setA6];
  const angles = [a1, a2, a3, a4, a5, a6];
  // An unknown id in the URL counts as an empty slot.
  const slotTypes = [e1, e2, e3, e4, e5, e6].map((v) => ELEMENT_OPTIONS.find((o) => o.type === v)?.type ?? null);
  const slotKey = slotTypes.map((t, i) => `${t}:${angles[i]}`).join(",");
  const elements: (JonesEl & { slot: number })[] = slotTypes.flatMap((type, slot) => (type === null ? [] : [{ type, angle: angles[slot], slot }]));
  const firstFree = slotTypes.indexOf(null);
  const inputKey: InputPreset = Object.hasOwn(INPUT_PRESETS, input) ? (input as InputPreset) : "linear-h";
  const setInputKey = (k: InputPreset) => setInput(k);

  const addElement = (type: ElementType, hasAngle: boolean, defaultAngle: number) => {
    if (firstFree < 0) return;
    setters[firstFree](type);
    if (hasAngle) angleSetters[firstFree](defaultAngle);
  };

  const removeElement = (slot: number) => setters[slot]("none");

  const updateAngle = (slot: number, angle: number) => angleSetters[slot](angle);

  const inputState = INPUT_PRESETS[inputKey].jones;

  const chain = useMemo(() => {
    const matrices = elements.map(getJonesMatrix);
    const fields = propagate(matrices, INPUT_PRESETS[inputKey].jones);
    return fields.map((E, i) => {
      const opt = i === 0 ? undefined : ELEMENT_OPTIONS.find((o) => o.type === elements[i - 1].type);
      return {
        label: i === 0 ? "Input" : opt?.label || elements[i - 1].type,
        E,
        intensity: intensity(E),
        matrix: i === 0 ? IDENTITY : matrices[i - 1],
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, inputKey]);

  const inputIntensity = intensity(inputState);
  const final = chain[chain.length - 1];
  const outputIntensity = final.intensity;
  const transmission = inputIntensity > 0 ? outputIntensity / inputIntensity : 0;

  // Final stage: the state of the light after the last element (the input when the chain is empty).
  const dark = outputIntensity < 1e-12;
  const finalStokes = stokesFromJones(final.E);
  const finalAngles = dark ? { psi: NaN, chi: NaN } : ellipseAngles(finalStokes);
  const finalLabel = dark ? "No light transmitted" : stateLabel(finalStokes);

  return (
    <>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input */}
        <div className="bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-3">Input State</h2>
          <div className="flex flex-wrap gap-2 mb-3">
            {(Object.keys(INPUT_PRESETS) as InputPreset[]).map((k) => (
              <button key={k} onClick={() => setInputKey(k)}
                aria-pressed={inputKey === k} className={`px-3 py-1 text-xs border rounded transition ${inputKey === k ? "border-phosphor-dim bg-screen/40 text-phosphor" : "border-legend-3/35 bg-raised hover:border-phosphor-dim"}`}>
                {INPUT_PRESETS[k].label}
              </button>
            ))}
          </div>
          <div className="font-mono text-sm text-legend">
            <p>E_x = {cfmt(inputState[0])}</p>
            <p>E_y = {cfmt(inputState[1])}</p>
          </div>
        </div>

        {/* Element chain */}
        <div className="lg:col-span-2 bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-3">Element Chain ({elements.length}/6)</h2>
          <div className="flex flex-wrap gap-2 mb-4">
            {ELEMENT_OPTIONS.map((opt) => (
              <button key={opt.type} onClick={() => addElement(opt.type, opt.hasAngle, opt.defaultAngle)}
                className="px-3 py-1 text-xs bg-raised border border-legend-3/35 rounded hover:border-phosphor-dim transition">
                + {opt.label}
              </button>
            ))}
          </div>
          {elements.length === 0 ? (
            <p className="text-legend-3 text-sm">Add elements to build the optical chain. Light propagates left → right.</p>
          ) : (
            <div className="space-y-2">
              {elements.map((el, idx) => {
                const slot = el.slot;
                const opt = ELEMENT_OPTIONS.find((o) => o.type === el.type);
                return (
                  <div key={idx} className="flex flex-wrap items-center gap-3 bg-raised rounded px-3 py-2">
                    <span className="text-legend-3 text-sm">{idx + 1}.</span>
                    <span className="text-sm flex-1">{opt?.label}</span>
                    {opt?.hasAngle && (
                      <div className="w-44">
                        <ValidatedNumberInput label={`Angle of element ${idx + 1} (°)`} value={el.angle ?? 0} onChange={(v) => updateAngle(slot, v)} min={-180} max={180} step="1" />
                      </div>
                    )}
                    <button aria-label={`Remove element ${idx + 1}`} onClick={() => removeElement(slot)} className="text-legend hover:text-signal text-sm">✕</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Results */}
        <div className="lg:col-span-3 bg-module border border-seam rounded-lg p-5">
          <h2 className="text-lg font-semibold mb-4">Propagation Results</h2>
          <div className="mb-4 flex flex-wrap gap-4">
            <div className="bg-raised rounded px-4 py-2">
              <span className="text-legend-2 text-sm">Input Intensity</span>
              <p className="font-mono">{inputIntensity.toFixed(4)}</p>
            </div>
            <div className="bg-raised rounded px-4 py-2">
              <span className="text-legend-2 text-sm">Output Intensity</span>
              <p className="font-mono">{outputIntensity.toFixed(4)}</p>
            </div>
            <div className="bg-raised rounded px-4 py-2">
              <span className="text-legend-2 text-sm">Transmission</span>
              <p className="font-mono">{(transmission * 100).toFixed(2)}%</p>
            </div>
          </div>

          <p className="mb-1 text-sm text-legend">
            Output state: <span className="text-legend font-semibold">{finalLabel}</span>
            {!dark && <span className="font-mono">, ψ = {degOrDash(finalAngles.psi)}, χ = {degOrDash(finalAngles.chi)}</span>}
          </p>
          <p className="mb-4 text-xs text-legend-3">{CONVENTION_NOTE}</p>

          <ScrollRegion label="State after each element" className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-legend-3/35">
                  <th className="text-left py-2 pr-4 whitespace-nowrap text-legend-2">Stage</th>
                  <th className="text-left py-2 pr-4 whitespace-nowrap text-legend-2">E_x</th>
                  <th className="text-left py-2 pr-4 whitespace-nowrap text-legend-2">E_y</th>
                  <th className="text-left py-2 pr-4 whitespace-nowrap text-legend-2">Intensity</th>
                  <th className="text-left py-2 pr-4 whitespace-nowrap text-legend-2">Jones Matrix</th>
                </tr>
              </thead>
              <tbody>
                {chain.map((s, i) => (
                  <tr key={i} className="border-b border-seam">
                    <td className="py-2 pr-4 whitespace-nowrap font-semibold text-legend">{s.label}</td>
                    <td className="py-2 pr-4 whitespace-nowrap font-mono">{cfmt(s.E[0])}</td>
                    <td className="py-2 pr-4 whitespace-nowrap font-mono">{cfmt(s.E[1])}</td>
                    <td className="py-2 pr-4 whitespace-nowrap font-mono">{s.intensity.toFixed(4)}</td>
                    <td className="py-2 pr-4 whitespace-nowrap font-mono text-xs text-legend-3">
                      [{cfmt(s.matrix[0][0])}, {cfmt(s.matrix[0][1])}]<br/>
                      [{cfmt(s.matrix[1][0])}, {cfmt(s.matrix[1][1])}]
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </div>
      </div>
    </>
  );
}
