"use client";

import { useEffect, useState } from "react";
import { linkProblems, usedValue, type LinkField } from "@/lib/link-fields";
import { readParam, subscribe } from "@/lib/url-state-store";
import WarningIcon from "./warning-icon";

/** The values of the link the page can't use, and what it uses instead. A line goes when the reader changes its field. */
export default function LinkProblemList({ fields, pathname, search }: { fields: readonly LinkField[]; pathname: string; search: string }) {
  const [problems, setProblems] = useState(() => linkProblems(fields, search, (key) => readParam(pathname, key)));

  useEffect(() => {
    if (problems.length === 0) return;
    return subscribe(() => {
      const left = problems.filter(({ key, used }) => usedValue(fields.find((field) => field.key === key)!, readParam(pathname, key)) === used);
      if (left.length < problems.length) setProblems(left);
    });
  }, [fields, pathname, problems]);

  if (problems.length === 0) return null;
  return (
    <div className="panel mb-3 border-l-4 border-l-signal p-4 text-sm sm:mb-4">
      <p className="flex items-center gap-2 font-mono text-base font-bold text-signal">
        <WarningIcon />
        This link has {problems.length === 1 ? "a value" : `${problems.length} values`} the page cannot use
      </p>
      <ul className="mt-2 space-y-1 text-legend">
        {problems.map(({ key, text }) => <li key={key} className="break-words">{text}</li>)}
      </ul>
    </div>
  );
}
