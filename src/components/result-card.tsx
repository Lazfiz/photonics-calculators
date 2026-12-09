"use client";

interface ResultCardProps {
  label: string;
  value: string;
  /** Ignored: results are no longer coloured by position. Kept so the callers need no change. */
  tone?: "blue" | "green" | "yellow" | "orange" | "purple" | "cyan" | "red" | "gray";
  subtext?: string;
}

export default function ResultCard({ label, value, subtext }: ResultCardProps) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4" role="group" aria-label={`${label}: ${value}`}>
      <p className="text-sm text-gray-400">{label}</p>
      <p className="font-mono text-xl font-bold tabular-nums text-white">{value}</p>
      {subtext ? <p className="text-sm text-gray-500 mt-1">{subtext}</p> : null}
    </div>
  );
}
