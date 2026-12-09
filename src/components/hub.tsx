import Link from "next/link";
import type { ReactNode } from "react";

/** A hub page as a rack: rails, a nameplate with the breadcrumb, title and count, then the caller's modules. */
export function HubRack({ title, crumb, count, children }: { title: string; crumb: string; count: number; children: ReactNode }) {
  return (
    <div className="rack">
      <div className="rack-rail" aria-hidden="true" />
      <main className="rack-bay">
        <header className="mod grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 gap-y-2">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="font-mono text-xs text-legend-3">
              <Link href="/" className="underline decoration-legend-3 underline-offset-2 hover:text-legend">
                Home
              </Link>
              <span aria-hidden="true"> › </span>
              <span aria-current="page">{crumb}</span>
            </nav>
            <h1 className="eng mt-1 font-mono text-2xl font-bold leading-tight tracking-[-0.01em] text-legend sm:text-3xl">
              {title}
            </h1>
          </div>
          <p className="grid justify-items-end gap-0.5">
            <span className="font-mono text-lg font-bold tabular-nums leading-none text-legend sm:text-[26px]">{count}</span>
            <span className="leg text-[11px] sm:text-[12.5px]">calculators</span>
          </p>
        </header>
        {children}
      </main>
      <div className="rack-rail" aria-hidden="true" />
    </div>
  );
}

/** A bank of keys: one module with an engraved number and title, a line under it, and a key per calculator. */
export function HubBank({ id, number, title, subtitle, children }: { id: string; number?: number; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="mod" aria-labelledby={id}>
      <header className="grid gap-x-3.5 gap-y-0.5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-baseline">
        {number !== undefined && <span className="leg whitespace-nowrap text-xs text-legend-3">bank {number}</span>}
        <h2 id={id} className="eng text-[17px] font-bold leading-snug text-legend">
          {title}
        </h2>
        {subtitle && <p className="max-w-[78ch] text-[13px] leading-relaxed text-legend-2 sm:col-start-2">{subtitle}</p>}
      </header>
      <ul className="bank-keys">{children}</ul>
    </section>
  );
}

/** One calculator as a key: the cap carries its number, the legend its name and one line. */
export function HubKey({ href, number, name, desc, note }: { href: string; number: string; name: string; desc: string; note?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="hub-key">
        <span className="hub-key-cap" aria-hidden="true">
          {number}
        </span>
        <span className="hub-key-name">{name}</span>
        <span className="hub-key-desc">
          {note}
          {desc}
        </span>
      </Link>
    </li>
  );
}
