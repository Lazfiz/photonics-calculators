"use client";

import { useId } from "react";

/** How a beam diameter or divergence is quoted: at 1/e² of the peak irradiance (data sheets) or at 1/e (the standards). */
export type BeamDefinition = "1/e2" | "1/e";

/** Parses the `beamDefinition` URL value; anything else is the data-sheet convention, 1/e². */
export function parseBeamDefinition(value: string): BeamDefinition {
  return value === "1/e" ? "1/e" : "1/e2";
}

/** Picks how the entered beam diameter (and divergence) are quoted. */
export default function LaserSafetyBeamDefinition({
  value,
  onChange,
  withDivergence = true,
}: {
  value: BeamDefinition;
  onChange: (value: BeamDefinition) => void;
  withDivergence?: boolean;
}) {
  const id = useId();
  return (
    <div className="rounded-lg border border-seam bg-module p-4">
      <label htmlFor={id} className="block text-sm text-legend">
        {withDivergence ? "Diameter and divergence quoted at" : "Diameter quoted at"}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(parseBeamDefinition(e.target.value))}
        className="mt-3 w-full rounded border border-legend-3/35 bg-chassis px-3 py-2 text-legend"
      >
        <option value="1/e2">1/e² of peak (data sheets)</option>
        <option value="1/e">1/e of peak (ANSI Z136.1, IEC 60825-1)</option>
      </select>
      <p className="mt-2 text-xs leading-5 text-legend-2">
        The standards use 1/e values; 1/e² values are divided by √2. If unsure, pick 1/e²: it errs on the safe side.
      </p>
    </div>
  );
}
