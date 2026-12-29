"use client";

import { useId, useState } from "react";

import { useSettleInRange } from "@/hooks/use-url-state";
import { clampToRange, isInRange, numberInputMode, parseNumberInput } from "@/lib/number-input";

interface InputSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Upper end of the slider when only the number field should reach `max`. */
  sliderMax?: number;
  step?: number;
  unit?: string;
}

/**
 * Slider plus an exact-value field. The field lets the user type freely: in-range values reach
 * `onChange` as they're typed, out-of-range ones are clamped on blur or Enter, and invalid text
 * reverts. An out-of-range `value` from a link is clamped too. `onChange` only ever receives finite numbers within [min, max].
 */
export default function InputSlider({ label, value, onChange, min, max, sliderMax = max, step = 1, unit }: InputSliderProps) {
  // Text being edited in the number field; null while it shows `value`.
  const [text, setText] = useState<string | null>(null);
  const sliderId = useId();
  useSettleInRange(value, onChange, min, max);

  const typed = text === null ? null : parseNumberInput(text);
  const invalid = text !== null && (typed === null || !isInRange(typed, min, max));

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setText(raw);
    const num = parseNumberInput(raw);
    if (num !== null && isInRange(num, min, max)) onChange(num);
  };

  const commit = () => {
    if (text === null) return;
    setText(null);
    const num = parseNumberInput(text);
    if (num === null) return; // revert to the last valid value
    const clamped = clampToRange(num, min, max);
    if (isInRange(clamped, min, max) && clamped !== value) onChange(clamped);
  };

  return (
    <div className="card block p-4">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={sliderId} className="text-sm text-legend">{label}</label>
        <span className="whitespace-nowrap font-mono text-sm tabular-nums text-legend-2">
          {value}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <input
        id={sliderId}
        type="range"
        value={clampToRange(value, min, sliderMax)}
        min={min}
        max={sliderMax}
        step={step}
        aria-valuetext={value > sliderMax ? `${value}${unit ? ` ${unit}` : ""}` : undefined}
        onChange={(e) => {
          setText(null); // the slider wins over any half-typed text
          onChange(Number(e.target.value));
        }}
        className="fader mt-3"
      />
      <div className="mt-3 flex items-center gap-3">
        <input
          aria-label={`${label} exact value`}
          type="number"
          inputMode={numberInputMode(min)}
          value={text ?? value}
          min={min}
          max={max}
          step={step}
          onChange={handleNumberChange}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
          }}
          aria-invalid={invalid}
          className="field min-h-[44px] w-full py-2.5"
        />
        {/* With a sliderMax the range is long: it may break after the dash, so that the field stays readable. */}
        <span className={`${sliderMax < max ? "" : "whitespace-nowrap "}font-mono text-xs text-legend-3`}>
          {min}–{max}{unit ? `\u00a0${unit}` : ""}
        </span>
      </div>
    </div>
  );
}
