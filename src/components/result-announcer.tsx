"use client";

import { useEffect, useRef } from "react";

/**
 * Speaks changed results and field limits to a screen reader (src/lib/announce-results.ts). An empty, invisible status
 * line until someone enters the calculator; the code loads then, so it is not in the page's initial JS.
 */
export default function ResultAnnouncer() {
  const region = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-url-state-target]");
    if (!root) return;
    let stop: (() => void) | undefined;
    let gone = false;
    const start = () => {
      root.removeEventListener("focusin", start);
      import("@/lib/announce-results").then(({ announceResults }) => {
        if (!gone && region.current) stop = announceResults(root, region.current);
      }, () => {}); // Offline: the page works as before, only unspoken.
    };
    root.addEventListener("focusin", start);
    return () => {
      gone = true;
      root.removeEventListener("focusin", start);
      stop?.();
    };
  }, []);
  return <div ref={region} role="status" className="sr-only" data-result-announcer="" />;
}
