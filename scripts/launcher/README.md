# Launcher evaluation

A launcher turns a typed question into a calculator page with its inputs filled. All maths stays in the deterministic calculators. Two launchers live in `src/launcher/`, and the hidden preview at `/launcher` serves them (see `src/launcher/service.ts`):

- **baseline** (`baseline.ts`): no model, no key. It is the bar any launcher has to beat.
- **jev** (`jev.ts`): the site search shortlists up to 20 pages, and TypeSafe's Jev picks one or `none`. Jev only chooses; it never writes text or numbers. The baseline's plain code reads the inputs.

- `questions.json` holds 114 questions an optics engineer might type. Each has:
  - the calculator that answers it, plus any others that also do;
  - the inputs it states, by the page's URL key and in the page's units.

  The set mixes unit conversions, typos and vague asks, and includes 10 questions that no calculator answers. `tests/launcher-eval.test.ts` checks every slug, key and range against the registry and the schemas.
- `heldout.json` holds 33 more questions, written after the Jev results on `questions.json`, with more OD and eye-safety phrasings. Score on them; never tune a launcher or its prompt on them.
- `src/launcher/baseline.ts` is the no-model launcher. The site search (`rankCalculators`, the same ranking as the search box and the MCP `find_calculator`) picks the page. Plain code then reads the numbers and units, converts them to the page's units and writes them into the URL query that `useURLState` reads.
- `score.ts` scores a launcher on the set and prints a report: top 1, top 3, inputs right, and no-calculator questions declined, followed by every question it gets wrong.

```
npx tsx scripts/launcher/score.ts                  # baseline report on questions.json
npx tsx scripts/launcher/score.ts --set=heldout    # on the held-out questions
npx tsx scripts/launcher/score.ts --launcher=jev   # Jev: calls the API, needs TYPESAFE_API_KEY in the environment
npx tsx scripts/launcher/score.ts --json           # one line per question
npx tsx scripts/launcher/score.ts --decline=0.5    # decline when the best page matches under half the words
```

To score another launcher, pass `scoreAll(loadQuestions(), run)` a `run(question)` function, or `scoreAllAsync` an async one. It must return what `launch` returns: up to 3 `<category>/<slug>` candidates, the first one's inputs, and the URL. `tests/launcher-preview.test.ts` scores Jev against a fake API through `fetchImpl`, so CI never calls TypeSafe.

Jev can only pick a page the site search shortlists. On `questions.json`, 99 of the 104 answerable questions have the right page in the top 20; on `heldout.json`, 20 of 29.

Don't tune a launcher against these questions. It is meant to be a fair, simple bar. If you need to tune something, add held-out questions first.
