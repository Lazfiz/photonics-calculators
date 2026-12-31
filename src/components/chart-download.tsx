"use client";

import { useState, type ReactNode } from "react";
import FailureMessage from "./failure-message";

/** Runs a chart's PNG and CSV downloads; `failure` is the message to show in the chart's card when one fails. */
export function useDownload(): { download: (kind: "PNG" | "CSV", save: () => Promise<void>) => Promise<void>; failure: ReactNode } {
  const [failed, setFailed] = useState<{ what: string; error: Error; retry: () => void } | null>(null);
  const download = async (kind: "PNG" | "CSV", save: () => Promise<void>) => {
    setFailed(null);
    try {
      await save();
    } catch (error) {
      setFailed({ what: `The ${kind} download`, error: error instanceof Error ? error : new Error(String(error)), retry: () => download(kind, save) });
    }
  };
  return { download, failure: failed && <FailureMessage {...failed} className="mb-3" /> };
}
