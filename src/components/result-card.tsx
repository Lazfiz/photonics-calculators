"use client";

import { lazy, Suspense } from "react";

// Only pages with a main answer load its code (segment digits, the phone's sticky strip).
const MainReadout = lazy(() => import("./main-readout"));

interface ResultCardProps {
  label: string;
  value: string;
  /** Ignored: results are no longer coloured by position. Kept so the callers need no change. */
  tone?: "blue" | "green" | "yellow" | "orange" | "purple" | "cyan" | "red" | "gray";
  subtext?: string;
  /**
   * The page's one main answer (main-readout.tsx): segment digits, and on a phone a strip pinned to the bottom of the
   * screen while the card is out of view. "safety" draws it in the warning colour, for a laser-safety page's answer.
   * Every other result is plain tabular mono.
   */
  main?: true | "safety";
}

function PlainCard({ label, value, subtext }: Pick<ResultCardProps, "label" | "value" | "subtext">) {
  return (
    <div className="card p-4" role="group" aria-label={`${label}: ${value}`}>
      <p className="font-mono text-[13px] text-legend-2">{label}</p>
      <p className="font-mono text-xl font-bold tabular-nums text-legend">{value}</p>
      {subtext ? <p className="mt-1 text-sm text-legend-3">{subtext}</p> : null}
    </div>
  );
}

export default function ResultCard({ label, value, subtext, main }: ResultCardProps) {
  if (!main) return <PlainCard label={label} value={value} subtext={subtext} />;
  // The server HTML has the segment readout; hydration keeps it until the chunk has loaded.
  return (
    <Suspense fallback={<PlainCard label={label} value={value} subtext={subtext} />}>
      <MainReadout label={label} value={value} subtext={subtext} safety={main === "safety"} />
    </Suspense>
  );
}
