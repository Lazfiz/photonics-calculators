"use client";

import { Suspense, lazy, useState } from "react";
import ErrorBoundary from "./error-boundary";

const ReportForm = lazy(() => import("./report-form"));

interface ReportProblemProps {
  /** Starts expanded (the About page); calculator pages show only the summary line. */
  open?: boolean;
}

/** "Report a problem". The form loads when it is first opened. */
export default function ReportProblem({ open = false }: ReportProblemProps) {
  const [opened, setOpened] = useState(open);
  const showForm = (details: HTMLDetailsElement | null) => {
    if (details?.open) setOpened(true);
  };

  return (
    // A click on the summary before hydration toggles `open` natively; that isn't a mismatch worth a warning, and the
    // ref sees it.
    <details
      id="report"
      open={open}
      ref={showForm}
      onToggle={(e) => showForm(e.currentTarget)}
      suppressHydrationWarning
      className="panel mt-4 scroll-mt-6 p-4 text-sm sm:mt-6 sm:px-6"
    >
      <summary className="cursor-pointer font-mono text-legend-2 hover:text-legend">Report a problem</summary>
      {opened && (
        <ErrorBoundary what="The report form" className="mt-3">
          <Suspense fallback={<p className="mt-3 text-legend-2">Loading…</p>}>
            <ReportForm />
          </Suspense>
        </ErrorBoundary>
      )}
    </details>
  );
}
