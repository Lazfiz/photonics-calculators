# Worked examples

Each calculator page can carry one worked example. It sits below the calculator and above "Model and references". It works one realistic case through the page's own model.

## Format

Each example has five parts, always in this order:

1. **Title and scenario.** A named, concrete situation in one to three sentences. Give the hardware, the material and the reason for the calculation ("A 60×, 0.9 NA objective images 40 nm gold beads in 488 nm light onto a camera with 6.5 µm pixels").
2. **Inputs.** Only the inputs the example sets. Each shows the page's own label and unit, as typed. Every other input keeps its page default.
3. **Steps.** Two to five sentences. Each names the formula in words and symbols and gives the value it produces. A step explains what the number means, not how to use the page.
4. **Result.** The outputs the scenario is about, with the page's labels and units.
5. **Sanity check.** One independent cross-check: a second route to the same number, a limiting case, or a comparison against a known figure. The check is computed too: it is a boolean as well as a sentence.

A link, "Open with these inputs", loads the page with the example's inputs in the query. A shared link does the same.

## The numbers cannot drift

An example is a TypeScript module in `src/examples/<category>/<slug>.ts`. It holds the inputs and functions that write the text. It never holds a number that the model produces.

At build time, `runExample` (`src/examples/run.ts`) does the following:

- Runs the inputs through the page's API schema (`src/schemas`), the same code behind the calculator and `/api/v1`.
- Formats every quoted value from that run to three significant figures, with the page's unit.
- Hands the text functions a context: `c.output(key)`, `c.input(key)`, and `c.value(x, unit)` for derived figures in the sanity check.

If a model changes, the example's numbers change with it.

`tests/worked-examples.test.ts` reruns every example and fails if any of these happens:

- the page or schema is missing, or an input key or output key is unknown;
- an input is out of range, or the link does not reproduce the same results through the API parser;
- a quoted result is null or not finite, or the run gives a warning that is not a fixed note (below);
- the sanity check is false;
- the rendered section does not show each result as the calculator formats it;
- the text uses filler words, the first person, or a hyphen for a minus sign.

## Fixed notes

Some calculators add a note to every result. It says how the model works ("n and k are held constant") or why an output is empty ("the Airy FWHM applies to the Fabry-Pérot mode only"). An example may carry such a note if `FIXED_NOTES` in `tests/worked-examples.test.ts` lists it for that page.

- A warning about the case never goes on the list: a limit exceeded, inputs outside the model, a rough result. Choose other inputs instead.
- If the note limits what the quoted results mean, the example says so in its own words. A note about an output the example doesn't use needs no mention.
- The test also fails if a listed note no longer appears.

## Voice

- Write like a lab notebook: plain, specific, past the obvious. No greeting, no "let's", no exclamation marks, no claims that something is easy.
- Use one unit system per example and the page's labels. Use a minus sign (−), not a hyphen.
- Give no author name, no personal anecdote and no product endorsement. Material constants come from the usual references. Round them as a data sheet would.
- Choose a scenario someone would actually calculate. Prefer a case where the answer informs a decision: which eyewear, whether the camera samples finely enough, how much link margin is left.

## Adding an example

1. Write `src/examples/<category>/<slug>.ts` with `defineExample({...})`. Pick inputs that give no warnings, or only fixed notes.
2. Add it to `src/examples/index.ts`.
3. Run `npx tsx --test tests/worked-examples.test.ts`.
4. Read the page in the browser. The example renders server-side and adds no client JS.

## Rollout

The first ten cover the most-used pages:

- NOHD;
- laser eyewear OD;
- Gaussian beam;
- fibre coupling efficiency;
- link budget;
- single-layer AR coating;
- etalon FSR;
- Airy disk;
- Lambert–Beer;
- blackbody.

Screenshots of all ten are in [`docs/worked-examples/`](worked-examples/). Those ten get reviewed before any more are written. After review, the rest follow category by category, a reviewable batch per PR.
