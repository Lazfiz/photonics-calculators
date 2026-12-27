import WarningIcon from "./warning-icon";

const HEADING = "Educational only, not compliance-grade";

function Body({ onPlacard = false }: { onPlacard?: boolean }) {
  return (
    <>
      <p className={`text-base font-semibold ${onPlacard ? "" : "text-legend"}`}>
        These pages implement the published exposure limits for the cases each one states, but they are educational tools: no laser safety officer has signed them off.
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 text-sm leading-6 ${onPlacard ? "marker:text-ink" : "text-legend-2 marker:text-signal"}`}>
        <li>Do not use these results alone for PPE selection, NHZ / NOHD approval, controlled-area sign-off, enclosure/interlock approval, or formal classification.</li>
        <li>Always verify against ANSI Z136.1, IEC 60825-1, your local procedures, and the responsible laser safety officer / CLSO.</li>
        <li>Exposures over 10 s assume normal eye movement. For an eye held still at an instrument, the retinal limits are lower.</li>
      </ul>
    </>
  );
}

/** The laser-safety hub's version: the orange placard of direction B, in full at every width. */
export function LaserSafetyPlacard() {
  return (
    <div role="note" aria-label={HEADING} className="placard">
      <WarningIcon />
      <div className="min-w-0">
        <p className="mb-2 font-mono text-base font-bold uppercase tracking-wide">{HEADING}</p>
        <Body onPlacard />
      </div>
    </div>
  );
}

/**
 * The warning panel on every laser-safety page. On a phone it is one line that expands, so the first input is on the
 * first screen (design audit item 12); from md up it is shown in full.
 */
export default function LaserSafetyDisclaimer() {
  return (
    <div role="note" aria-label={HEADING} className="panel mb-4 border-l-4 border-l-signal sm:mb-6">
      <details className="group md:hidden">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 font-mono text-sm font-bold text-signal [&::-webkit-details-marker]:hidden">
          <WarningIcon />
          <span className="flex-1">{HEADING}</span>
          <span aria-hidden="true" className="text-legend-3 transition-transform group-open:rotate-90">›</span>
        </summary>
        <div className="px-3 pb-3">
          <Body />
        </div>
      </details>
      <div className="hidden p-5 md:block">
        <p className="mb-2 flex items-center gap-2 font-mono text-base font-bold text-signal"><WarningIcon />{HEADING}</p>
        <Body />
      </div>
    </div>
  );
}
