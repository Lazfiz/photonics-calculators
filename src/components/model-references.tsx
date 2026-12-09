import Link from "next/link";
import type { Calculator } from "../registry";
import { tierInfo } from "../registry/tiers";
import type { ModelTier } from "../registry/types";
import WarningIcon from "./warning-icon";

/** The badge's LED (rack.css `.tier-led`): lit for exact, half-lit for textbook, dark for illustrative and unreviewed. */
const BADGE_LED: Record<ModelTier | "unreviewed", string> = {
  exact: "tier-led-on",
  textbook: "tier-led-half",
  illustrative: "",
  unreviewed: "",
};

/** "doi:10.…" for a DOI link, else the host name. */
export function referenceLinkText(url: string): string {
  const doi = url.match(/^https:\/\/doi\.org\/(10\..+)$/);
  return doi ? `doi:${decodeURIComponent(doi[1])}` : new URL(url).hostname.replace(/^www\./, "");
}

/** The tier indicator under the lede: an LED and its legend. It jumps to the page's "Model and references" section. */
export function ModelBadge({ tier }: { tier?: ModelTier }) {
  return (
    <a
      href="#model"
      className={`tier-led inline-flex items-center gap-2 py-1 font-mono text-xs text-legend-2 underline decoration-legend-3/50 underline-offset-[3px] hover:text-legend ${BADGE_LED[tier ?? "unreviewed"]}`}
    >
      Model: {tierInfo(tier).label}
    </a>
  );
}

/** The warning above the calculator on a page with an unfixed error (registry `knownIssue`). */
export function KnownIssueNotice({ text }: { text: string }) {
  return (
    <div role="note" className="panel mb-3 border-l-4 border-l-signal p-4 text-sm sm:mb-4">
      <p className="flex items-center gap-2 font-mono text-base font-bold text-signal"><WarningIcon />Known error, under repair</p>
      <p className="mt-2 text-legend">{text}</p>
      <p className="mt-2 font-semibold text-legend">Don&apos;t use this page&apos;s numbers until it is fixed.</p>
    </div>
  );
}

/** The section after the calculator: the tier and what it means, the model's assumptions, the sources. */
export function ModelReferences({ calculator }: { calculator: Calculator }) {
  const info = tierInfo(calculator.tier);
  const references = calculator.references ?? [];
  return (
    <section
      id="model"
      aria-labelledby="model-heading"
      className="panel mt-4 scroll-mt-6 p-4 text-sm sm:mt-6 sm:px-6"
    >
      <h2 id="model-heading" className="font-mono text-base font-bold text-legend">
        Model and references
      </h2>
      <p className="mt-3 text-legend-2">
        <span className="font-semibold text-legend">{info.label}.</span> {info.definition}{" "}
        <Link href="/about#model-tiers" className="text-legend underline decoration-legend-3/60 underline-offset-[3px] hover:decoration-legend">
          About the tiers
        </Link>
      </p>
      {calculator.modelNote && <p className="mt-2 text-legend-2">{calculator.modelNote}</p>}
      {references.length > 0 && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-legend-2 marker:font-mono marker:text-legend-3">
          {references.map((reference) => (
            <li key={reference.citation}>
              {reference.citation}
              {reference.url && (
                <>
                  {" "}
                  <a href={reference.url} rel="noopener noreferrer" className="break-all font-mono text-legend underline decoration-legend-3/60 underline-offset-[3px] hover:decoration-legend">
                    {referenceLinkText(reference.url)}
                  </a>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
