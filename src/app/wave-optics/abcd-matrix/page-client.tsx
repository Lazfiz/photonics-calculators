"use client";

import WarningIcon from "@/components/warning-icon";
import { useMemo } from "react";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  DEFAULT_ELEMENTS, ELEMENT_LIMIT_MM, ELEMENT_PREFIX, MAX_ELEMENTS, abcdSummary, parseElements, type AbcdKind, type UiElement,
} from "../../../physics/wave-optics/abcd";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const fmt = (x: number, digits: number) => (Number.isFinite(x) ? x.toFixed(digits) : "—");
type Kind = AbcdKind;
const KINDS: { kind: Kind; label: string; a?: string; b?: string; defaults: [number, number] }[] = [
  { kind: "space", label: "Free space", a: "Distance d (mm)", defaults: [50, 0] },
  { kind: "lens", label: "Thin lens", a: "Focal length f (mm)", defaults: [100, 0] },
  { kind: "flat-mirror", label: "Flat mirror", defaults: [0, 0] },
  { kind: "curved-mirror", label: "Curved mirror", a: "Radius R (mm, concave > 0)", defaults: [200, 0] },
  { kind: "interface", label: "Flat interface", a: "n₁", b: "n₂", defaults: [1, 1.5] },
];
const LEN = ELEMENT_LIMIT_MM;

function serialize(els: UiElement[]): string {
  if (els.length === 0) return "0"; // an unknown token, so an empty list survives the round trip
  return els
    .map((e) => ELEMENT_PREFIX[e.kind] + (e.kind === "flat-mirror" ? "" : e.kind === "interface" ? `${e.a}x${e.b}` : `${e.a}`))
    .join("_");
}

export default function ABCDMatrixPage() {
  const [elementsRaw, setElementsRaw] = useURLState("elements", DEFAULT_ELEMENTS);
  const [heightRaw, setInputHeight] = useURLState("inputHeight", 1); // mm
  const [angleRaw, setInputAngle] = useURLState("inputAngle", 0); // mrad

  const elements = useMemo(() => parseElements(elementsRaw), [elementsRaw]);
  const setElements = (els: UiElement[]) => setElementsRaw(serialize(els));
  const inputHeight = clamp(heightRaw, -1e6, 1e6, 1);
  const inputAngle = clamp(angleRaw, -500, 500, 0);

  const addElement = () => {
    if (elements.length < MAX_ELEMENTS) setElements([...elements, { kind: "space", a: 50, b: 0 }]);
  };
  const removeElement = (i: number) => setElements(elements.filter((_, idx) => idx !== i));
  const updateElement = (i: number, patch: Partial<UiElement>) => setElements(elements.map((e, idx) => (idx === i ? { ...e, ...patch } : e)));
  const changeKind = (i: number, kind: Kind) => {
    const [a, b] = KINDS.find((k) => k.kind === kind)!.defaults;
    updateElement(i, { kind, a, b });
  };

  // SI matrix: B in m, C in 1/m. Shown with B in mm and C in 1/mm.
  const { M, det, detExpected, ray, valid, isImaging, rearFocalLength, nOut, effectiveFocalLength } = abcdSummary(elements, inputHeight * 1e-3, inputAngle * 1e-3);
  const efl_mm = rearFocalLength * 1e3; // rear focal length f′ = −1/C in mm
  const eflPower_mm = effectiveFocalLength * 1e3; // f′/n_out, real-angle convention C = −P/n_out, EFL = 1/P

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label="Input ray height y (mm)" value={heightRaw} onChange={setInputHeight} min={-1e6} max={1e6} />
        <ValidatedNumberInput label="Input ray angle θ (mrad)" value={angleRaw} onChange={setInputAngle} min={-500} max={500} />
      </div>

      <div className="space-y-3 mb-8">
        {elements.map((el, i) => {
          const spec = KINDS.find((k) => k.kind === el.kind)!;
          const lo = el.kind === "interface" ? 1 : el.kind === "space" ? 0 : -LEN;
          const hi = el.kind === "interface" ? 5 : LEN;
          return (
            <div key={i} role="group" aria-label={`Element ${i + 1}`} className="flex flex-wrap gap-2 items-end bg-module border border-seam rounded-lg p-4">
              <label className="flex-1 min-w-[10rem]">
                <span className="text-xs text-legend-3">Element {i + 1}</span>
                <select value={el.kind} onChange={(e) => changeKind(i, e.target.value as Kind)} className="w-full bg-raised border border-legend-3/35 rounded px-2 py-1 text-legend text-sm mt-1">
                  {KINDS.map((o) => <option key={o.kind} value={o.kind}>{o.label}</option>)}
                </select>
              </label>
              {spec.a && (
                <div className="flex-1 min-w-[10rem]">
                  <ValidatedNumberInput label={spec.a} value={el.a} onChange={(v) => updateElement(i, { a: v })} min={lo} max={hi} />
                </div>
              )}
              {spec.b && (
                <div className="flex-1 min-w-[10rem]">
                  <ValidatedNumberInput label={spec.b} value={el.b} onChange={(v) => updateElement(i, { b: v })} min={lo} max={hi} />
                </div>
              )}
              <button onClick={() => removeElement(i)} aria-label={`Remove element ${i + 1}`} className="text-legend hover:text-signal px-2 py-1 text-sm">✕</button>
            </div>
          );
        })}
        {elements.length < MAX_ELEMENTS && (
          <button onClick={addElement} className="text-legend hover:text-phosphor text-sm">+ Add element</button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2 mb-2">System ABCD matrix (B in mm, C in 1/mm)</p>
          <div className="font-mono text-lg">
            <div className="grid grid-cols-2 gap-2">
              <span className="text-legend">{fmt(M.A, 4)}</span>
              <span className="text-legend">{fmt(M.B * 1e3, 4)}</span>
              <span className="text-legend">{fmt(M.C * 1e-3, 6)}</span>
              <span className="text-legend">{fmt(M.D, 4)}</span>
            </div>
          </div>
          <p className="text-xs text-legend-3 mt-2">
            det M = {fmt(det, 6)} {valid && (Math.abs(det - detExpected) < 1e-6 ? "✓" : <WarningIcon />)} (expected n<sub>in</sub>/n<sub>out</sub> = {fmt(detExpected, 6)})
          </p>
          {!valid && <p className="text-sm text-signal mt-2">An element has f = 0 or R = 0, which has no ray matrix.</p>}
        </div>
        <div className="bg-module border border-seam rounded-lg p-6">
          <p className="text-sm text-legend-2 mb-2">Output ray</p>
          <p className="text-lg">Height: <span className="text-legend font-bold">{fmt(ray.y * 1e3, 4)} mm</span></p>
          <p className="text-lg">Angle: <span className="text-legend font-bold">{fmt(ray.theta * 1e3, 4)} mrad</span></p>
          <p className="text-sm text-legend-2 mt-2">Rear focal length f′ = −1/C: {Number.isFinite(efl_mm) ? `${fmt(efl_mm, 3)} mm${nOut !== 1 ? `; EFL = f′/n_out = ${fmt(eflPower_mm, 3)} mm` : ""}` : "— (afocal, C = 0)"}</p>
          {isImaging && <p className="text-sm text-legend mt-2">Imaging condition (B = 0): magnification A = {fmt(M.A, 4)}</p>}
        </div>
      </div>

      <p className="text-sm text-legend-2">
        Real ray angles: a flat interface multiplies the angle by n₁/n₂, so det M = n<sub>in</sub>/n<sub>out</sub>. Mirrors are
        unfolded along the reflected axis; a concave mirror (R &gt; 0) acts as a lens of focal length R/2.
      </p>
    </>
  );
}
