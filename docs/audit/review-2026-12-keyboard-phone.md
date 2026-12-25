# Keyboard, screen reader and phone width, December 2026

All 428 pages of the site map in Chromium, at 320 and 1280 px width:

- axe-core 4.11.2 with the WCAG 2.2 A and AA rules plus best practice. A page with four planted faults gave four reports.
- Tab from the top of each page (up to 90 stops, 1280 px): every stop is visible, has a focus mark and is not covered.
- The names and states in the accessibility tree: missing or repeated names, options that look chosen without saying so.
- Text that leaves its card, table columns that touch, number fields that cut their value, pages that scroll sideways.

axe-core found nothing before or after the changes. The other checks did.

| # | Where | What was wrong | Now |
|---|---|---|---|
| K1 | `/polarization/mueller-matrix` (the two other pages with such fields are changed too) | A typed "-0.5" became "00.5": the minus sign was lost without a message | The shared number field, with the limits of the tool |
| K2 | `/materials/thermal-expansion` | The table rows that set α worked with a mouse only | The material names are buttons |
| K3 | 12 pages in imaging, spectroscopy, polarization and laser safety | Option and preset buttons showed the choice only by colour | `aria-pressed` |
| K4 | All charts without a title of their own | Read as "Chart"; pages with several charts had several equal "Download chart" buttons | Named by title or axes, the buttons too |
| K5 | All line charts | The arrow keys that read the values can be taken by a screen reader, because the chart was an image to it | `role="application"` |
| K6 | 4 pages with repeated fields (stages, channels, endmembers, lens elements) | "Laser (nm)" three times, without the channel | Named groups |
| K7 | 9 pages | Table columns touched on a phone, one also on a desktop: "1.0000.0001.0000" was the worst, on `/polarization/jones-calculus` | A minimum gap in every table |
| K8 | 6 pages at 320 px: `/about`, `/thin-film/spectrophotometry`, `/materials/chromatic-dispersion`, and in polarization `mueller-matrix`, `jones-chain`, `jones-calculus` | The page scrolled sideways, or a value left its card | Wraps |
| K9 | `/wave-optics/optical-parametric-oscillator`, `/polarization/polarization-scrambling`, `/materials/nonlinear-index`, `/spectroscopy/lambert-beer-law` | Number fields too narrow for their own default value | Fewer columns |

`tests/screen-reader-names.test.ts` keeps K1 to K4 from coming back. No formula, default, reference value or tolerance changed.

Not covered:

- No real screen reader was used (NVDA, JAWS, VoiceOver). K5 follows the ARIA specification and needs a try with one.
- Only the default inputs of each page were looked at, in Chromium.

## Spoken results

Follow-up: a changed result, and the limit of a field that refused a value, are now spoken. One status line in the page frame
(`src/components/result-announcer.tsx`, `src/lib/announce-results.ts`) does it for every calculator:

- One second after the last change, so typing and dragging a slider stay quiet.
- The main result first, at most three in full, the others counted: "NOHD: 420 m. … 2 more changed."
- A refused value: "Maximum 1000", and on leaving the field "Maximum 1000. Set to 1000."
- A result without a value says "no result" and the reason under it. A page that only redraws its chart says "Chart updated."
- Nothing on loading, moving through the page, scrolling or hovering.

Tried in Chromium by editing the first field of every calculator and reading the status line. What NVDA, JAWS or VoiceOver make of
it has not been tried.
