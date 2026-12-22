"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A box whose wide content (a table on a phone) scrolls sideways. While it scrolls it can be reached with the keyboard
 * and has a name; where everything fits it is a plain div, so it adds no tab stop.
 */
export default function ScrollRegion({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1));
    // The box changes with the window, its content with the inputs.
    for (const part of [el, ...el.children]) observer.observe(part);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} {...(scrolls ? { role: "region", tabIndex: 0, "aria-label": label } : {})}>
      {children}
    </div>
  );
}
