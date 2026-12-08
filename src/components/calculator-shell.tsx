import type { ReactNode } from "react";
import Link from "next/link";
import ErrorBoundary from "./error-boundary";
import { KnownIssueNotice, ModelBadge, ModelReferences } from "./model-references";
import RelatedCalculatorLinks, { type RelatedCalculatorItem } from "./related-calculator-links";
import ReportProblem from "./report-problem";
import ShareButton from "./share-button";
import UrlStateReveal from "./url-state-reveal";
import { JsonLdScript } from "../lib/json-ld";
import { displayName, getCalculator, getCategory, type Calculator } from "../registry";
import { calculatorJsonLd } from "../registry/metadata";
import { relatedCalculators as relatedInRegistry } from "../registry/related";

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
 * breadcrumbs, heading, lede, share button, model tier, the "Model and references" section, the "Report a
 * problem" form and related links, all from the registry entry. A server component: the registry stays out
 * of client bundles.
 */
export default function CalculatorShell({ href, children, maxWidthClassName = "max-w-4xl" }: CalculatorShellProps) {
  const calculator = getCalculator(href);
  const category = getCategory(calculator.category);
  const title = displayName(calculator);
  const related = relatedCalculators(calculator);

  return (
    <>
      <JsonLdScript data={calculatorJsonLd(calculator)} />
      <main className="min-h-screen bg-gray-950 text-white p-6">
        <div className={`${maxWidthClassName} mx-auto`} role="region" aria-label={title}>
          <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-3">
            <ol className="flex flex-wrap items-center gap-1">
              {/* Every crumb is an ancestor, so each is a link; the page itself is the title. */}
              <li className="flex items-center gap-1">
                <Link href="/" className="-my-1 py-1 hover:text-gray-300">Home</Link>
              </li>
              <li className="flex items-center gap-1">
                <span aria-hidden="true">›</span>
                <Link href={`/${category.id}`} className="-my-1 py-1 hover:text-gray-300">{category.label}</Link>
              </li>
              <li className="flex items-center gap-1">
                <span aria-hidden="true">›</span>
                <span aria-current="page" className="text-gray-400">{title}</span>
              </li>
            </ol>
          </nav>
          <h1 className="text-3xl font-bold mb-2">{title}</h1>
          <div className="flex items-start justify-between gap-4 mb-2">
            <p className="text-gray-400 flex-1">{calculator.lede ?? calculator.description}</p>
            <ShareButton />
          </div>
          <p className="mb-4">
            <ModelBadge tier={calculator.tier} />
          </p>
          {calculator.knownIssue && <KnownIssueNotice text={calculator.knownIssue} />}
          <div data-url-state-target="">
            <ErrorBoundary>{children}</ErrorBoundary>
          </div>
          <UrlStateReveal />
          <ModelReferences calculator={calculator} />
          <ReportProblem />
          {related.length > 0 && <RelatedCalculatorLinks currentHref={href} items={related} />}
        </div>
      </main>
    </>
  );
}
