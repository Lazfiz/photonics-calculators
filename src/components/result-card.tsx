"use client";

import { lazy, Suspense } from "react";
import WarningIcon from "./warning-icon";

// Only pages with a main answer load its code (segment digits, the phone's sticky strip).
const MainReadout = lazy(() => import("./main-readout"));

type Tone = "blue" | "green" | "yellow" | "orange" | "cyan" | "red" | "gray";

/**
 * What a status colour means: green and cyan pass a check, yellow, orange and red flag one (a limit exceeded, a regime
 * left, a higher laser class). Blue and gray are neutral.
 */
const STATUS: Record<Tone, "ok" | "warn" | undefined> = {
  green: "ok", cyan: "ok", yellow: "warn", orange: "warn", red: "warn", blue: undefined, gray: undefined,
};

interface ResultCardProps {
  label: string;
  value: string;
  /**
   * A colour that depends on the result (a check passed or failed). A flagged value is drawn in the warning colour
   * with a warning mark, a passed one in phosphor; the subtext or label says why.
   */
  status?: Tone;
  subtext?: string;
  /**
   * The page's one main answer (main-readout.tsx): segment digits, and on a phone a strip pinned to the bottom of the
   * screen while the card is out of view. "safety" draws it in the warning colour, for a laser-safety page's answer.
   * Every other result is plain tabular mono.
   */
  main?: true | "safety";
}

function PlainCard({ label, value, subtext, status }: Pick<ResultCardProps, "label" | "value" | "subtext" | "status">) {
  const state = status && STATUS[status];
  const ink = state === "warn" ? "text-signal" : state === "ok" ? "text-phosphor" : "text-legend";
  return (
    <div className="card p-4" data-result="" role="group" aria-label={`${label}: ${value}`}>
      <p className="font-mono text-[13px] text-legend-2">{label}</p>
      <p className={`break-words font-mono text-xl font-bold tabular-nums ${ink}`}>
        {state === "warn" && <WarningIcon className="mr-1.5" />}
        {value}
      </p>
      {subtext ? <p className="mt-1 text-sm text-legend-3">{subtext}</p> : null}
    </div>
  );
}

export default function ResultCard({ label, value, subtext, main, status }: ResultCardProps) {
  if (!main) return <PlainCard label={label} value={value} subtext={subtext} status={status} />;
  // The server HTML has the segment readout; hydration keeps it until the chunk has loaded.
  return (
    <Suspense fallback={<PlainCard label={label} value={value} subtext={subtext} status={status} />}>
      <MainReadout label={label} value={value} subtext={subtext} safety={main === "safety" || (status !== undefined && STATUS[status] === "warn")} />
    </Suspense>
  );
}
