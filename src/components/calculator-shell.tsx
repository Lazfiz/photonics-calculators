import type { ReactNode } from "react";
import Link from "next/link";
import ErrorBoundary from "./error-boundary";
import LinkProblems, { LinkChoicesProvider } from "./link-problems";
import { KnownIssueNotice, ModelBadge, ModelReferences } from "./model-references";
import RelatedCalculatorLinks, { type RelatedCalculatorItem } from "./related-calculator-links";
import ReportProblem from "./report-problem";
import ResultAnnouncer from "./result-announcer";
import ShareButton from "./share-button";
import UrlStateReveal from "./url-state-reveal";
import WorkedExample from "./worked-example";
import { findExample } from "../examples";
import { runExample } from "../examples/run";
import { JsonLdScript } from "../lib/json-ld";
import { displayName, getCalculator, getCategory, type Calculator } from "../registry";
import { calculatorJsonLd } from "../registry/metadata";
import { relatedCalculators as relatedInRegistry } from "../registry/related";
import { linkFields } from "../schemas/link-fields";

interface CalculatorShellProps {
  /** The page's registry key, `/<category>/<slug>`. */
  href: string;
  children: ReactNode;
  maxWidthClassName?: string;
}

/** The hand-picked links, topped up with similar pages in the category (four in all), named by their targets. */
function relatedCalculators(calculator: Calculator): RelatedCalculatorItem[] {
  return relatedInRegistry(calculator).map(({ calculator: target, note }) => ({
    href: target.href,
    label: displayName(target),
    desc: note ?? target.description,
  }));
}

/**
 * The frame of every calculator page, rendered by its page.tsx around the client component: JSON-LD,
 * breadcrumbs, heading, lede, share button, model tier, the worked example if the page has one, the "Model and references" section, the "Report a
 * problem" form and related links, all from the registry entry. A server component: the registry stays out
 * of client bundles.
 */
export default function CalculatorShell({ href, children, maxWidthClassName = "max-w-4xl" }: CalculatorShellProps) {
  const calculator = getCalculator(href);
  const category = getCategory(calculator.category);
  const title = displayName(calculator);
  const related = relatedCalculators(calculator);
  const example = findExample(href);
  const fields = linkFields(href);

  return (
    <>
      <JsonLdScript data={calculatorJsonLd(calculator)} />
      <main className="min-h-screen bg-rack px-3 py-3 text-legend sm:px-6 sm:py-6">
        <div className={`${maxWidthClassName} mx-auto`} role="region" aria-label={title}>
          {/* Nameplate: a plain panel. Rails and screws stay on the home page; a calculator gets one bezel. */}
          <header className="panel mb-3 px-4 py-3 sm:mb-4 sm:px-6 sm:py-5">
            <nav aria-label="Breadcrumb" className="mb-1.5 font-mono text-xs text-legend-3 sm:mb-2">
              <ol className="flex flex-wrap items-center gap-1">
                {/* Every crumb is an ancestor, so each is a link; the page itself is the title. */}
                <li className="flex items-center gap-1">
                  <Link href="/" className="-my-1 py-1 underline decoration-legend-3/50 underline-offset-[3px] hover:text-legend">Home</Link>
                </li>
                <li className="flex items-center gap-1">
                  <span aria-hidden="true">›</span>
                  <Link href={`/${category.id}`} className="-my-1 py-1 underline decoration-legend-3/50 underline-offset-[3px] hover:text-legend">{category.label}</Link>
                </li>
                <li className="flex items-center gap-1">
                  <span aria-hidden="true">›</span>
                  <span aria-current="page" className="text-legend-2">{title}</span>
                </li>
              </ol>
            </nav>
            <div className="flex items-start justify-between gap-3 max-[359px]:flex-wrap sm:gap-4">
              <h1 className="eng min-w-0 break-words font-mono text-xl font-bold leading-tight tracking-[-0.01em] text-legend sm:text-3xl">{title}</h1>
              <ShareButton />
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-legend-2 sm:text-base">{calculator.lede ?? calculator.description}</p>
            <p className="mt-2 sm:mt-3">
              <ModelBadge tier={calculator.tier} />
            </p>
          </header>
          <LinkProblems fields={fields} />
          {calculator.knownIssue && <KnownIssueNotice text={calculator.knownIssue} />}
          <div data-url-state-target="">
            <ErrorBoundary what="This calculator" className="border border-signal/50 bg-signal/10 p-6">
              <LinkChoicesProvider fields={fields}>{children}</LinkChoicesProvider>
            </ErrorBoundary>
          </div>
          <UrlStateReveal />
          <ResultAnnouncer />
          {example && <WorkedExample run={runExample(example)} />}
          <ModelReferences calculator={calculator} />
          <ReportProblem />
          {related.length > 0 && <RelatedCalculatorLinks currentHref={href} items={related} />}
        </div>
      </main>
    </>
  );
}
