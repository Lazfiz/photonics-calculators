"use client";

import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { LinkChoices } from "@/lib/link-choices";
import type { LinkField } from "@/lib/link-fields";
import ErrorBoundary from "./error-boundary";

/** Gives the page's `useURLState` calls the values each menu accepts from a link. */
export function LinkChoicesProvider({ fields, children }: { fields: readonly LinkField[]; children: ReactNode }) {
  const choices = useMemo(() => Object.fromEntries(fields.map((field) => [field.key, field.allowed])), [fields]);
  return <LinkChoices.Provider value={choices}>{children}</LinkChoices.Provider>;
}

const LinkProblemList = lazy(() => import("./link-problem-list"));

/** Says above the calculator which values of the link the page could not use. The check loads only for a link with values. */
export default function LinkProblems({ fields }: { fields: readonly LinkField[] }) {
  const pathname = usePathname();
  const [link, setLink] = useState<{ pathname: string; search: string } | null>(null);

  useEffect(() => {
    if (window.location.pathname !== pathname || window.location.search === "") return;
    // The link as it was opened: the fields bring their values inside their limits right after hydration, and the
    // address follows 100 ms later. The next frame, in which UrlStateReveal shows the calculator, has the settled values.
    const { search } = window.location;
    const frame = requestAnimationFrame(() => setLink({ pathname, search }));
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <div role="status" data-link-problems="">
      {link?.pathname === pathname && (
        <ErrorBoundary what="The check of the values in this link" className="mb-4">
          <Suspense fallback={null}>
            <LinkProblemList key={link.search} fields={fields} pathname={pathname} search={link.search} />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  );
}
