"use client";

import { useCallback, useContext, useEffect, useEffectEvent, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

import { LinkChoices } from "@/lib/link-choices";
import { settledValue } from "@/lib/number-input";
import { parseParam, readParam, subscribe, writeParam, type ParamRange } from "@/lib/url-state-store";

/**
 * Number or string state mirrored to the URL query, so shared links reproduce the inputs.
 *
 * - Prerender and hydration use the default; the URL value is applied right after hydration.
 * - Writes go to the URL batched (100 ms) without a Next.js navigation. Setting the default removes
 *   the param. See `src/lib/url-state-store.ts`.
 * - A param that doesn't parse (or isn't finite, for numbers) falls back to the default. A number
 *   outside `range` (pass the field's own min/max) is clamped to it; tighter physics domains stay
 *   the caller's job. A menu's value that is not one of the choices in the page's schema falls back too;
 *   the calculator shell passes them in through `LinkChoices`, and `LinkProblems` tells the reader.
 *
 * Usage: const [wavelength, setWavelength] = useURLState("wavelength", 532, { min: 200, max: 2000 });
 */
export function useURLState(
  key: string,
  defaultValue: number,
  range?: ParamRange
): [number, (value: number | ((prev: number) => number)) => void];
export function useURLState(
  key: string,
  defaultValue: string
): [string, (value: string | ((prev: string) => string)) => void];
export function useURLState<T extends number | string>(
  key: string,
  defaultValue: T,
  range?: ParamRange
): [T, (value: T | ((prev: T) => T)) => void] {
  const pathname = usePathname();
  // Primitives, so a range literal written inline doesn't change the setter on every render.
  const min = range?.min;
  const max = range?.max;
  const allowed = useContext(LinkChoices)[key];

  const value = useSyncExternalStore(
    subscribe,
    () => parseParam(readParam(pathname, key), defaultValue, { min, max, allowed }),
    () => defaultValue
  );

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = parseParam(readParam(pathname, key), defaultValue, { min, max, allowed });
      const val = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      writeParam(pathname, key, String(val), String(defaultValue));
    },
    [pathname, key, defaultValue, min, max, allowed]
  );

  return [value, update];
}

/**
 * Brings a value that reaches a number field from outside (a saved link, a preset) inside the field's limits, so the
 * field never shows a number the page doesn't calculate with. It acts only when the value changes: a limit that moves
 * because of another field leaves the value alone.
 */
export function useSettleInRange(value: number, onChange: (value: number) => void, min?: number, max?: number): void {
  const settle = useEffectEvent(() => {
    const settled = settledValue(value, min, max);
    if (settled !== null) onChange(settled);
  });
  useEffect(() => settle(), [value]);
}
