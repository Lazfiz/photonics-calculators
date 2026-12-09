# Launcher evaluation (step 1: no model)

This is the bar any launcher has to beat: a model, a rival or a small local LLM. A launcher turns a typed question into a calculator page with its inputs filled. All maths stays in the deterministic calculators. Nothing here is served by the site, and nothing needs an API key.

- `questions.json` holds 114 questions an optics engineer might type. Each has:
  - the calculator that answers it, plus any others that also do;
  - the inputs it states, by the page's URL key and in the page's units.

  The set mixes unit conversions, typos and vague asks, and includes 10 questions that no calculator answers. `tests/launcher-eval.test.ts` checks every slug, key and range against the registry and the schemas.
- `baseline.ts` is the no-model launcher. The site search (`rankCalculators`, the same ranking as the search box and the MCP `find_calculator`) picks the page. Plain code then reads the numbers and units, converts them to the page's units and writes them into the URL query that `useURLState` reads.
- `score.ts` scores a launcher on the set and prints a report: top 1, top 3, inputs right, and no-calculator questions declined, followed by every question it gets wrong.

```
npx tsx scripts/launcher/score.ts              # report
npx tsx scripts/launcher/score.ts --json       # one line per question
npx tsx scripts/launcher/score.ts --decline=0.5  # decline when the best page matches under half the words
```

To score another launcher, pass `scoreAll(loadQuestions(), run)` a `run(question)` function. It must return what `launch` returns: up to 3 `<category>/<slug>` candidates, the first one's inputs, and the URL.

Don't tune the baseline against these questions. It is meant to be a fair, simple bar. If you need to tune something, add held-out questions first.
