"use client";

import { useState } from "react";

/** A script file loaded on demand didn't arrive. */
export const isLoadError = (error: Error) => error.name === "ChunkLoadError";

/**
 * Reloads the page after a failed load. The bundler remembers a failed file, so importing it again fails at once: only a
 * reload fetches it (and finds the new file after a release). The inputs are in the URL and survive it. Without a
 * connection the page stays as it is.
 */
const reloadPage = (offline: () => void) => {
  fetch(location.href, { method: "HEAD", cache: "no-store" }).then(() => location.reload(), offline);
};

interface FailureMessageProps {
  /** What failed, as the message's subject: "This calculator", "The chart “Loss”", "The PNG download". */
  what: string;
  error: Error;
  /** Starts the failed part again. After a failed load the page is reloaded instead. */
  retry: () => void;
  className?: string;
}

/** What failed and why, with a button that tries again. */
export default function FailureMessage({ what, error, retry, className }: FailureMessageProps) {
  const [offline, setOffline] = useState(false);
  const load = isLoadError(error);
  return (
    <div className={className}>
      <p role="alert" className="text-sm text-signal">
        {what} {load ? "could not be loaded" : `stopped with an error: ${error.message}`}{offline ? ": no connection." : "."}
      </p>
      <button type="button" onClick={load ? () => reloadPage(() => setOffline(true)) : retry} className="key mt-3">
        Try again
      </button>
    </div>
  );
}
