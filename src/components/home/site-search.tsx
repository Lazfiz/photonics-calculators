"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { onlyValues, search, type SearchItem } from "../../lib/site-search";

export default function SiteSearch({ total }: { total: number }) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<SearchItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/search-index.json")
      .then((r) => {
        if (!r.ok) throw new Error(`search-index.json: HTTP ${r.status}`);
        return r.json();
      })
      .then((data: SearchItem[]) => setItems(data))
      .catch(() => setFailed(true));
  }, [attempt]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
      if (event.key === "Escape") {
        inputRef.current?.blur();
        setQuery("");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { results, closest, exact, corrected } = items
    ? search(items, query)
    : { results: [], closest: false, exact: 0, corrected: [] };
  const noMatch = items !== null && query.trim() !== "" && results.length === 0;
  const categories = items ? items.filter((item) => item.kind === "category") : [];

  return (
    <div className="relative w-full">
      <div className="grid grid-cols-1 items-center gap-x-4 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)]">
        <label htmlFor="site-search" className="font-mono text-[11px] text-legend-2 sm:text-[13px]">
          <b className="block text-[15px] text-legend">Find</b>name or quantity, e.g. nohd, airy, sellmeier
        </label>
        <div className="relative">
          <input
            id="site-search"
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${total} calculators`}
            className="vfd min-h-11 w-full px-3 py-2.5 pr-14 font-mono text-[15px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-phosphor sm:text-[17px]"
          />
          <kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 items-center rounded-[3px] border border-seam bg-raised px-1.5 py-0.5 font-mono text-xs text-legend-2 sm:inline-flex">⌘K</kbd>
        </div>
      </div>

      {failed && (
        <p role="alert" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-signal">
          Search doesn&rsquo;t work: its list of calculators could not be loaded.
          <button type="button" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}
            className="key">
            Try again
          </button>
        </p>
      )}
      {results.length > 0 && (
        <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-[3px] border border-seam bg-module shadow-[0_12px_32px_rgba(0,0,0,0.7)]">
          <div className="max-h-96 overflow-y-auto py-2">
            {corrected.length > 0 && (
              <p className="px-4 pt-1 pb-2 text-xs text-legend-2">
                Showing matches for {corrected.map((c, i) => (
                  <span key={c.from}>{i > 0 ? ", " : ""}&ldquo;{c.to.join("” or “")}&rdquo; (not &ldquo;{c.from}&rdquo;)</span>
                ))}
              </p>
            )}
            {closest && exact === 0 && (
              <p className="px-4 pt-1 pb-2 text-xs text-legend-2">
                {corrected.length > 0 ? "Closest matches:" : "Not every word matched. Closest matches:"}
              </p>
            )}
            {results.map((item, idx) => (
              <div key={item.href + idx}>
                {closest && exact > 0 && idx === exact && (
                  <p className="groove px-4 pt-2 pb-1 text-xs text-legend-2">Closest matches (not every word):</p>
                )}
                <Link
                  href={item.href}
                  onClick={() => { setQuery(""); }}
                  className="flex items-start gap-3 px-4 py-2.5 transition-colors hover:bg-raised"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-legend">{item.title}</span>
                      <span className="font-mono text-xs text-legend-3">
                        {item.category.replace(/-/g, " ")}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-legend-2">{item.description}</p>
                  </div>
                </Link>
              </div>
            ))}
          </div>
          <div className="groove px-4 py-2 font-mono text-xs text-legend-3">
            {results.length} result{results.length !== 1 ? "s" : ""}
          </div>
        </div>
      )}
      {noMatch && (
        <div className="absolute z-50 mt-2 w-full rounded-[3px] border border-seam bg-module px-4 py-3 text-sm text-legend-2 shadow-[0_12px_32px_rgba(0,0,0,0.7)]">
          <p>
            {onlyValues(query)
              ? <>Search by topic or quantity, not by a value alone (try &ldquo;photon energy&rdquo; or &ldquo;fiber attenuation&rdquo;). Browse a category:</>
              : <>No calculator matches &ldquo;{query.trim()}&rdquo;. Browse a category:</>}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {categories.map((category) => (
              <Link key={category.href} href={category.href} onClick={() => setQuery("")} className="text-legend underline underline-offset-[3px] hover:text-phosphor">
                {category.title}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
