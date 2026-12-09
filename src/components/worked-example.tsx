import type { ExampleRun } from "../examples/run";

// On a phone each label and value share a row, the value to the right (on a line of its own when long); from sm up they fall into two columns.
const ROW = "flex flex-wrap items-baseline justify-between gap-x-3 sm:contents";
const LINK = "text-legend underline decoration-legend-3/60 underline-offset-[3px] hover:decoration-legend";

/**
 * A page's worked example (docs/worked-examples.md): a scenario, its inputs, the steps in words, the results and a
 * sanity check. Every number is computed at build time from the page's schema, so it matches what the calculator
 * shows for the same inputs. A server component: no client JS.
 */
export default function WorkedExample({ run }: { run: ExampleRun }) {
  return (
    <section
      id="worked-example"
      aria-labelledby="worked-example-heading"
      className="panel mt-4 scroll-mt-6 p-4 text-sm sm:mt-6 sm:px-6"
    >
      <h2 id="worked-example-heading" className="font-mono text-base font-bold text-legend">
        Worked example
      </h2>
      <h3 className="mt-3 font-semibold text-legend">{run.example.title}</h3>
      <p className="mt-1 max-w-3xl leading-relaxed text-legend-2">{run.example.scenario}</p>

      <h4 className="mt-4 font-mono text-xs uppercase tracking-wide text-legend-3">Inputs</h4>
      <dl className="mt-1 space-y-1 sm:grid sm:grid-cols-[auto_1fr] sm:gap-x-4 sm:gap-y-0.5 sm:space-y-0">
        {run.inputs.map((input) => (
          <div key={input.key} className={ROW}>
            <dt className="text-legend-2">{input.label}</dt>
            <dd className="font-mono text-legend">{input.value}</dd>
          </div>
        ))}
      </dl>

      <h4 className="mt-4 font-mono text-xs uppercase tracking-wide text-legend-3">Steps</h4>
      <ol className="mt-1 max-w-3xl list-decimal space-y-1 pl-5 leading-relaxed text-legend-2 marker:font-mono marker:text-legend-3">
        {run.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <h4 className="mt-4 font-mono text-xs uppercase tracking-wide text-legend-3">Result</h4>
      <dl className="mt-1 space-y-1 sm:grid sm:grid-cols-[auto_1fr] sm:gap-x-4 sm:gap-y-0.5 sm:space-y-0">
        {run.results.map((result) => (
          <div key={result.key} className={ROW}>
            <dt className="text-legend-2">{result.label}</dt>
            <dd className="font-mono font-semibold text-phosphor">{result.value}</dd>
          </div>
        ))}
      </dl>

      <h4 className="mt-4 font-mono text-xs uppercase tracking-wide text-legend-3">Sanity check</h4>
      <p className="mt-1 max-w-3xl leading-relaxed text-legend-2">{run.check.text}</p>

      <p className="mt-4">
        {/* A full load, so the page reads the inputs from the query as it does for a shared link. */}
        <a href={run.url} className={`font-mono ${LINK}`}>
          Open with these inputs
        </a>
      </p>
    </section>
  );
}
