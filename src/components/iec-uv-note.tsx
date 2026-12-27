import type { ReactNode } from "react";
import { iecUvNotes, type IecUvScope } from "../physics/laser-safety/iec-uv-note";
import WarningIcon from "./warning-icon";

/** Where IEC 60825-1's ultraviolet exposure limit is stricter than ICNIRP's at λ (m) and t (s); nothing elsewhere. */
export default function IecUvNote({ lambda, t, scope, children }: {
  lambda: number | readonly number[];
  t: number;
  scope?: IecUvScope;
  children?: ReactNode;
}) {
  const notes = iecUvNotes(lambda, t, scope);
  if (notes.length === 0) return null;
  return (
    <div className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-4 text-sm text-legend space-y-2">
      {notes.map((note) => (
        <p key={note}><WarningIcon className="mr-1.5" />{note}</p>
      ))}
      {children}
    </div>
  );
}
