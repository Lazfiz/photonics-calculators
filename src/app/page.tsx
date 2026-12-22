import type { CSSProperties } from "react";
import Link from "next/link";
import AboutFooter from "./about-footer";
import PhotonicChipHero from "../components/home/photonic-chip-hero";
import SiteSearch from "../components/home/site-search";
import { heroBranches, homeCategories, totalCalculatorCount } from "../lib/home-categories";
import { CONTINUUM_URL, LATTICE_URL } from "../lib/site";

/**
 * Rack layout of the category modules at lg+: columns (of 12). The widths vary like real gear; each row of modules
 * fills the 12 columns, and the grid row takes the height of its tallest module. `md` is the span (of 6) between md and lg.
 */
const RACK: Record<string, { span: number; md: number; wide?: boolean; narrow?: boolean }> = {
  "laser-safety": { span: 4, md: 6, wide: true },
  "fiber-optics": { span: 3, md: 3 },
  "thin-film": { span: 3, md: 3 },
  "spatial-light-modulators": { span: 2, md: 6, narrow: true },
  imaging: { span: 3, md: 3 },
  spectroscopy: { span: 3, md: 3 },
  detectors: { span: 4, md: 3, wide: true },
  materials: { span: 2, md: 3, narrow: true },
  "wave-optics": { span: 5, md: 6, wide: true },
  polarization: { span: 3, md: 3 },
  "free-space-comms": { span: 4, md: 3, wide: true },
};
const RACK_ORDER = [
  "laser-safety",
  "fiber-optics",
  "thin-film",
  "spatial-light-modulators",
  "imaging",
  "spectroscopy",
  "detectors",
  "materials",
  "wave-optics",
  "polarization",
  "free-space-comms",
];

export default function Home() {
  const byId = new Map(homeCategories.map((c) => [c.id, c]));
  const ordered = [
    ...RACK_ORDER.flatMap((id) => byId.get(id) ?? []),
    ...homeCategories.filter((c) => !RACK[c.id]),
  ];

  return (
    <div className="rack">
      <div className="rack-rail" aria-hidden="true" />
      <main className="rack-bay">
        {/* Nameplate */}
        <header className="mod flex flex-wrap items-center gap-x-7 gap-y-3 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-2 max-sm:px-4 max-sm:py-3 sm:min-h-[88px]">
          <div>
            <h1 className="eng font-mono text-[17px] font-bold leading-tight tracking-[-0.01em] text-legend sm:text-[22px]">
              Photonics Calculators
            </h1>
            <p className="mt-1 hidden max-w-xl text-[13px] leading-snug text-legend-2 sm:block">
              {totalCalculatorCount} free calculators for optics and photonics in {homeCategories.length} categories,
              from laser safety to free-space links. Each one cites its model and sources.
            </p>
          </div>
          <dl className="flex items-end gap-3 sm:ml-auto sm:gap-6">
            <div className="grid justify-items-end gap-0.5">
              <dt className="leg order-2 text-[11px] sm:text-[12.5px]">calculators</dt>
              <dd className="order-1 m-0 font-mono text-lg font-bold tabular-nums leading-none text-legend sm:text-[26px]">
                {totalCalculatorCount}
              </dd>
            </div>
            <div className="grid justify-items-end gap-0.5">
              <dt className="leg order-2 text-[11px] sm:text-[12.5px]">categories</dt>
              <dd className="order-1 m-0 font-mono text-lg font-bold tabular-nums leading-none text-legend sm:text-[26px]">
                {homeCategories.length}
              </dd>
            </div>
          </dl>
        </header>

        <PhotonicChipHero branches={heroBranches} />

        <section aria-label="Find a calculator" className="mod">
          <SiteSearch total={totalCalculatorCount} />
        </section>

        {/* The rack: one module per category */}
        <section
          id="all-categories"
          aria-label="Calculator categories"
          className="grid scroll-mt-2 grid-cols-1 gap-1 sm:gap-1.5 md:grid-cols-6 lg:grid-cols-12"
        >
          {ordered.map((category, i) => {
            const layout = RACK[category.id] ?? { span: 3, md: 3 };
            return (
              <section
                key={category.id}
                aria-labelledby={`c-${category.id}`}
                style={
                  {
                    "--span": layout.span,
                    "--md": layout.md,
                  } as CSSProperties
                }
                className={`mod flex flex-col pt-[18px] md:col-span-[var(--md)] md:min-h-[220px] lg:col-span-[var(--span)] ${
                  category.id === "laser-safety" ? "bg-[#2a2824]" : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <h2 id={`c-${category.id}`} className="eng min-w-0 font-mono text-[17px] font-bold leading-tight">
                    <span className="mr-1.5 text-xs font-normal tabular-nums text-legend-3">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <Link href={category.href} className="hover:underline hover:underline-offset-[3px]">
                      {category.title}
                    </Link>
                  </h2>
                  <p className="ml-auto shrink-0 text-right font-mono text-legend">
                    <span className="block text-xl font-bold tabular-nums leading-none">{category.count}</span>
                    <span className="leg text-[11px]">calculators</span>
                  </p>
                </div>
                <p className="mt-1 text-[13px] leading-snug text-legend-2">{category.description}</p>
                <ul
                  aria-label={`Featured in ${category.title}`}
                  className={`mt-2 grid gap-x-4 ${layout.wide ? "lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]" : "divide-y divide-seam/35"}`}
                >
                  {category.featured.slice(0, layout.narrow ? 2 : 3).map((calculator, j) => (
                    <li key={calculator.href} className={j === 2 ? "max-sm:hidden" : ""}>
                      <Link href={calculator.href} className="jack">
                        {calculator.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center justify-end pt-2">
                  <Link href={category.href} className="key" aria-label={`All ${category.count} ${category.title} calculators`}>
                    <span className={`led ${category.id === "laser-safety" ? "led-on" : ""}`} aria-hidden="true" />
                    all {category.count}
                  </Link>
                </div>
              </section>
            );
          })}
        </section>

        {/* Simulators: two larger instruments on their own pages */}
        <section aria-labelledby="simulators" className="grid gap-1 sm:gap-1.5 md:grid-cols-2">
          <h2 id="simulators" className="sr-only">
            Simulators
          </h2>
          <a href={LATTICE_URL} className="mod group block no-underline">
            <p className="leg">simulator · photonic crystals</p>
            <h3 className="eng mt-1 font-mono text-lg font-bold group-hover:underline group-hover:underline-offset-[3px]">Lattice</h3>
            <p className="mt-2 text-sm leading-relaxed text-legend-2">
              Band structures, gap maps, isofrequency contours and slab transmission of 2D photonic crystals, and spatial
              filtering of beams by low-contrast crystals, computed in the browser.
            </p>
            <p className="mt-2 text-xs text-legend-3">For agents: its MCP server is at /lattice/mcp on this site.</p>
          </a>
          <a href={CONTINUUM_URL} className="mod group block no-underline">
            <p className="leg">simulator · supercontinuum</p>
            <h3 className="eng mt-1 font-mono text-lg font-bold group-hover:underline group-hover:underline-offset-[3px]">Continuum</h3>
            <p className="mt-2 text-sm leading-relaxed text-legend-2">
              Supercontinuum in the browser: solve the generalised nonlinear Schrödinger equation for soliton fission,
              dispersive waves and the Raman shift.
            </p>
            <p className="mt-2 text-xs text-legend-3">For agents: its MCP server is at /continuum/mcp on this site.</p>
          </a>
        </section>

        <AboutFooter />
      </main>
      <div className="rack-rail" aria-hidden="true" />
    </div>
  );
}
