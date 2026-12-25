"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";

/**
 * A value such as "99.75 m" or "−3.2 dB" split into the number a seven-segment display can draw and its unit.
 * Null when it can't: exponents, "× 10⁻⁵", thousands commas, words, dashes for no value.
 */
export function segmentParts(value: string): { digits: string; unit: string } | null {
  const m = /^([−-]?\d+(?:\.\d+)?)(?:\s*(?![eE][-+−\d])([^\d\s.,×^⁰¹²³⁴⁵⁶⁷⁸⁹][^×^]*))?$/.exec(value.trim());
  if (!m || m[1].replace(/[−.-]/g, "").length > 8) return null;
  return { digits: m[1].replace("−", "-"), unit: m[2] ?? "" };
}

/** Pins the answer to the bottom of a phone screen while its card is scrolled out of view. */
function StickyReadout({ target, label, value, safety }: { target: RefObject<HTMLElement | null>; label: string; value: string; safety: boolean }) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [target]);
  if (!away) return null;
  return createPortal(
    <div
      aria-hidden="true"
      data-sticky-readout=""
      className="fixed inset-x-0 bottom-0 z-40 flex items-baseline justify-between gap-3 border-t border-seam bg-chassis/95 px-4 py-2.5 shadow-[0_-4px_12px_rgba(0,0,0,0.5)] backdrop-blur md:hidden"
    >
      <span className="truncate font-mono text-xs text-legend-2">{label}</span>
      <span className={`shrink-0 font-mono text-lg font-bold tabular-nums ${safety ? "text-signal" : "text-phosphor"}`}>{value}</span>
    </div>,
    document.body,
  );
}

/**
 * The page's one main answer (ResultCard `main`): seven-segment digits (plain mono when the value can't be drawn in
 * them), in phosphor, or in the warning colour for a laser-safety answer; on a phone, a strip pinned to the bottom of
 * the screen while the card is out of view. Loaded only by pages that have one.
 */
export default function MainReadout({ label, value, subtext, safety }: { label: string; value: string; subtext?: string; safety: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const parts = segmentParts(value);
  return (
    <div ref={ref} className="card order-first col-span-full p-4" role="group" aria-label={`${label}: ${value}`} data-result="" data-main-readout="">
      <p className="font-mono text-[13px] text-legend-2">{label}</p>
      {parts ? (
        <p className="mt-2 flex items-end gap-3">
          <span className={`seg px-3 py-2 text-[44px] leading-none sm:text-[56px] ${safety ? "seg-signal" : ""}`} aria-hidden="true">
            <span className="seg-ghost">{parts.digits.replace(/[0-9-]/g, "8")}</span>
            <span>{parts.digits}</span>
          </span>
          {parts.unit && <span aria-hidden="true" className="pb-1 font-mono text-xl font-bold text-legend">{parts.unit}</span>}
          <span className="sr-only">{value}</span>
        </p>
      ) : (
        <p className={`mt-1 font-mono text-3xl font-bold tabular-nums ${safety ? "text-signal" : "text-phosphor"}`}>{value}</p>
      )}
      {subtext ? <p className="mt-1 text-sm text-legend-3">{subtext}</p> : null}
      {/* Renders nothing until the observer, after hydration, finds the card out of view. */}
      <StickyReadout target={ref} label={label} value={value} safety={safety} />
    </div>
  );
}
