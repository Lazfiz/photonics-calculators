import WarningIcon from "@/components/warning-icon";
import type { Metadata } from "next";
import Link from "next/link";
import ReportProblem from "../../components/report-problem";
import comparisons from "../../lib/comparison-stats.json";
import { totalCalculatorCount } from "../../lib/home-categories";
import { REPO_URL, SITE_URL } from "../../lib/site";
import testStats from "../../lib/test-stats.json";
import { calculators } from "../../registry";
import { TIERS, UNREVIEWED, type TierInfo } from "../../registry/tiers";
import type { ModelTier } from "../../registry/types";
import { schemas } from "../../schemas";

export const metadata: Metadata = {
  alternates: { canonical: `${SITE_URL}/about` },
  title: "About",
  description: "A free, open-source collection of interactive optics and photonics calculators.",
};

const tierRows: (TierInfo & { count: number })[] = [
  ...(Object.keys(TIERS) as ModelTier[]).map((tier) => ({
    ...TIERS[tier],
    count: calculators.filter((c) => c.tier === tier).length,
  })),
  { ...UNREVIEWED, count: calculators.filter((c) => !c.tier).length },
].filter((row) => row.count > 0);

const tieredCount = calculators.filter((c) => c.tier).length;
const compared = comparisons.measured + comparisons.calculated;
const comparable = compared + comparisons.notCompared;
const allReferences = calculators.flatMap((c) => c.references ?? []);
const distinctReferences = [...new Map(allReferences.map((r) => [r.citation, r])).values()];
const linkedReferences = distinctReferences.filter((r) => r.url).length;

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-rack px-3 py-3 text-legend sm:px-6 sm:py-6">
      <div className="mx-auto max-w-3xl space-y-3 sm:space-y-4">
        <header className="panel px-5 py-4 sm:px-6 sm:py-5">
          <nav aria-label="Breadcrumb" className="font-mono text-xs text-legend-3">
            <Link href="/" className="underline decoration-legend-3 underline-offset-2 hover:text-legend">
              Home
            </Link>
            <span aria-hidden="true"> › </span>
            <span aria-current="page">About</span>
          </nav>
          <h1 className="eng mt-1 font-mono text-2xl font-bold leading-tight text-legend sm:text-3xl">
            About Photonics Calculators
          </h1>
        </header>

        <section className="panel space-y-4 p-5 leading-relaxed text-legend-2 sm:p-6">
          <p>
            Photonics Calculators is a free, open-source collection of {totalCalculatorCount}{" "}
            interactive tools covering the breadth of optics and photonics — from
            laser safety and fiber optics to thin-film coatings, wave optics, and
            free-space communications.
          </p>
          <p>
            Each calculator recomputes as you type. Its charts are drawn as SVG,
            or with Plotly.js where a plot needs zoom and hover. The goal is to make common
            photonics calculations accessible without needing MATLAB, Python, or
            proprietary software.
          </p>
          <p>
            Built by a photonics engineer who got tired of reaching for a
            spreadsheet every time they needed a quick NOHD or ABCD matrix
            calculation.
          </p>
          <p>
            The source code is on{" "}
            <a href={REPO_URL} className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2">GitHub</a> under the MIT License.
            Corrections, references and new calculators are welcome: see the{" "}
            <a href={`${REPO_URL}/blob/main/CONTRIBUTING.md`} className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2">
              contributing guide
            </a>.
          </p>
        </section>

        <section id="model-tiers" className="panel scroll-mt-6 p-5 sm:p-6">
          <h2 className="font-mono text-lg font-bold text-legend">Model Tiers</h2>
          <p className="mt-4 text-sm text-legend-2">
            Each calculator page shows how far its model can be trusted, and the references its formulas
            come from.
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            {tierRows.map((row) => (
              <div key={row.label}>
                <dt className="font-medium text-legend">
                  {row.label} <span className="font-normal text-legend-3">({row.count} pages)</span>
                </dt>
                <dd className="text-legend-2">{row.definition}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="verification" className="panel scroll-mt-6 p-5 sm:p-6">
          <h2 className="font-mono text-lg font-bold text-legend">How the Calculators Are Checked</h2>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-legend-2">
            <li>
              {tieredCount} of {totalCalculatorCount} pages have a model tier from a physics audit (the counts
              are above). Each page states what its model assumes or leaves out.
            </li>
            <li>
              {testStats.physicsTests} automated tests in {testStats.physicsFiles} files check the physics
              functions, mostly against values from the cited references or an independent hand calculation,
              plus limits and domain edges.
              All {testStats.tests} tests must pass before any change is merged.
            </li>
            <li>
              {compared} of the {comparable} calculators that can be compared with a published result agree with one:{" "}
              {comparisons.measured} with a measurement and {comparisons.calculated} with a published calculation or
              table. They agree within about 10 % or the error stated in the source, or the cause of a larger
              difference is known. The remaining {comparisons.notCompared} have no such comparison; where a source
              disagrees, the list gives both values. The other {comparisons.definitions} only apply a definition or
              convert units. One comparison covers one case, not the whole range of a page.{" "}
              <a
                href={`${REPO_URL}/blob/main/docs/published-comparisons.md`}
                rel="noopener noreferrer"
                className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2"
              >
                List of comparisons
              </a>
              .
            </li>
            <li>
              In December 2026 the formulas of all 415 calculators were written a second time in Python, from the
              model each page states and without the site&apos;s code, and the results compared at many inputs; some
              pages were covered only in part. No result contradicted its cited source. This was done by AI
              (Claude) too. It finds slips in the code, not a model that doesn&apos;t fit your case.{" "}
              <a
                href={`${REPO_URL}/blob/main/docs/audit/review-2026-12-physics.md`}
                rel="noopener noreferrer"
                className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2"
              >
                Method and coverage
              </a>
              .
            </li>
            <li>
              A blind audit (November 2026) drew 30 tiered pages at random, 3 per category, with a fixed seed
              (20261106) so anyone can redraw the same pages. Reviewers recomputed every displayed result from
              the live page, at the default inputs and at a second input set, before reading the code.
              No page had a wrong result, so the share of pages with a wrong result is
              below 9.5 % at 95 % confidence (Clopper–Pearson); the audit can&apos;t show that it is zero. 7
              pages had a minor issue (a label, wording, a rounding gap); all 7 are fixed. Limits: the
              reviewers were AI models (Claude), the same family that wrote the code, not independent human
              experts, and 8 pages were checked against the source text, the other 22 against the standard
              textbook result.{" "}
              <a
                href={`${REPO_URL}/blob/main/docs/audit/9b-blind-audit.md`}
                rel="noopener noreferrer"
                className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2"
              >
                Full results and method
              </a>
              .
            </li>
            <li>
              No laser safety officer has reviewed the laser safety pages, and no independent human expert has
              audited the site. Some cited sources have not been read, or only in a preprint or a second
              source; the ones we know of are listed.{" "}
              <a
                href={`${REPO_URL}/blob/main/docs/unverified-sources.md`}
                rel="noopener noreferrer"
                className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2"
              >
                Unverified sources
              </a>
              .
            </li>
            <li>
              The pages cite {distinctReferences.length} distinct references ({allReferences.length} citations in
              all); {linkedReferences} of them link to a DOI or an open copy.
            </li>
            <li>
              AI assistants and scripts can check the results too. {schemas.length} of the {totalCalculatorCount}{" "}
              calculators run with any inputs through a JSON API (
              <a href="/openapi.json" className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2">/openapi.json</a>) and an MCP
              server at <code className="break-words">{SITE_URL}/mcp</code>; their reference cases, with
              this deployment&apos;s result next to each expected value, are in{" "}
              <a href="/checks.json" className="text-legend hover:text-phosphor underline decoration-legend-3 underline-offset-2">/checks.json</a>. An agent can
              rerun a case, compare it with the source or its own calculation, and report a disagreement through
              the MCP tool <code>report_problem</code> or the form below.
            </li>
          </ul>
          <p className="mt-4 text-sm text-legend-2">
            Checks miss things. If a value, formula or reference looks wrong, every calculator has a
            &ldquo;Report a problem&rdquo; form at the bottom of its page, and the one below takes general reports.
          </p>
          <ReportProblem open />
        </section>

        <section className="panel p-5 sm:p-6">
          <h2 className="font-mono text-lg font-bold text-legend">Physics References</h2>
          <p className="mt-4 text-sm text-legend-2">
            The general textbooks and standards behind many pages. Each page lists the sources its own
            formulas and values come from:
          </p>
          <ul className="mt-4 space-y-3 text-sm">
            <li>
              <span className="text-legend font-medium">
                Saleh, B. E. A. & Teich, M. C.
              </span>{" "}
              — <em>Fundamentals of Photonics</em>, 3rd Ed. (2019)
            </li>
            <li>
              <span className="text-legend font-medium">Hecht, E.</span> —{" "}
              <em>Optics</em>, 5th Ed. (2016)
            </li>
            <li>
              <span className="text-legend font-medium">
                Born, M. & Wolf, E.
              </span>{" "}
              — <em>Principles of Optics</em>, 7th Ed. (1999)
            </li>
            <li>
              <span className="text-legend font-medium">Siegman, A. E.</span> —{" "}
              <em>Lasers</em> (1986)
            </li>
            <li>
              <span className="text-legend font-medium">Agrawal, G. P.</span> —{" "}
              <em>Fiber-Optic Communication Systems</em>, 5th Ed. (2021)
            </li>
            <li>
              <span className="text-legend font-medium">Macleod, H. A.</span> —{" "}
              <em>Thin-Film Optical Filters</em>, 4th Ed. (2010)
            </li>
            <li>
              <span className="text-legend font-medium">Koechner, W.</span> —{" "}
              <em>Solid-State Laser Engineering</em>, 6th Ed. (2006)
            </li>
            <li>
              <span className="text-legend font-medium">Janesick, J. R.</span> —{" "}
              <em>Photon Transfer</em> (2007)
            </li>
            <li>
              <span className="text-legend font-medium">ICNIRP</span> — Guidelines on limits of exposure to laser
              radiation of wavelengths between 180 nm and 1,000 µm, Health Phys. 105(3), 271–295 (2013)
            </li>
            <li>
              <span className="text-legend font-medium">IEC 60825-1</span> —{" "}
              Safety of laser products
            </li>
            <li>
              <span className="text-legend font-medium">ANSI Z136.1</span> —{" "}
              American National Standard for Safe Use of Lasers
            </li>
          </ul>
        </section>

        <section className="panel border-l-4 border-l-signal p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-mono text-lg font-bold text-signal"><WarningIcon />Disclaimer</h2>
          <p className="mt-3 text-sm leading-relaxed text-legend-2">
            These calculators are provided for <strong>educational and reference
            purposes only</strong>. While every effort has been made to implement
            formulas accurately, they should not be used as the sole basis for
            safety-critical decisions — especially laser safety classifications,
            optical component specifications, or any calculation where errors
            could result in personal injury or equipment damage.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-legend-2">
            Always verify results against official standards (IEC 60825-1, ANSI
            Z136.1), manufacturer datasheets, and consult a qualified laser
            safety officer or optical engineer for critical applications.
          </p>
        </section>

        <section className="flex justify-center py-2">
          <Link href="/" className="key">
            Browse All {totalCalculatorCount} Calculators
          </Link>
        </section>
      </div>
    </main>
  );
}
