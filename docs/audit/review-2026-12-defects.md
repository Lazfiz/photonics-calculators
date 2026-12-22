# Review, December 2026: saved links, controls and independent checks

Base: `origin/main` at `c3071589`. Scope: all 415 calculators in a browser at 390 px and 1366 px, and through the API.

## Method

- **Page against API.** 824 links with inputs away from the defaults, two for most calculators. 6 368 results from the
  API were looked up in the text of the page opened with the same link. The ones not found were compared by hand: they
  are rounded or shown in another unit, or the page doesn't show them. No page contradicts its API.
- **Independent calculation.** 271 results of 48 calculators, computed again in Python from the textbook formula and the
  CODATA constants, without the project's code. All agree except where the definition differs, and the pages state theirs:
  1.22 for 1.2197 (Airy), 2.91 for 2.914 (isoplanatic angle), √(L/k) for √(Lλ), the exact sphere for its parabola.
- **Links and options.** Every input at its minimum and maximum, all inputs ten times outside their range, every option of
  every list, and lists set to text that isn't an option: 8 170 page states, searched for errors, `NaN` and number fields
  outside their own limits.
- **Accessibility.** axe-core 4.10.2, WCAG 2.2 A and AA plus best practice, on every page at both widths.

## Findings

| ID | Page | Finding | Evidence | Fix |
|---|---|---|---|---|
| D1 | 267 pages | A link with a number outside a field's range shows that number, while the page calculates with the limit | `/free-space-comms/ber?photons=99999999` shows 99999999 and the error rate for 100000 | Both number fields bring a value from a link or a preset inside their limits. A limit that moves because of another field leaves the value alone, as before |
| D2 | optical-glass-catalog, phase-correction, chromatic-dispersion, sum-frequency-gen, connector-insertion-loss | A link with an option called `constructor` stops the page, or prints "NaN dB" | `in` also finds the names every JavaScript object has | `Object.hasOwn`, there and on seven more pages with the same lookup |
| D3 | ber, degree-polarization, semiconductor-bandgap | A shared link loses a choice: DPSK opens as OOK with another error rate, the spectral analysis is closed, other materials are shown | The choice was not in the URL | It is saved in the link. The API lists the three new inputs (`modulation`, `view`, `materials`) as display only; its outputs are the same |
| D4 | fiber-taper, sum-frequency-microscopy | "taper ratio r₀/r_w = NaN"; "(L/b = NaN)" | α < 0 and a long pull, where the hot zone shrinks to nothing; NA ≥ n, where there is no focus | The text is left out; both pages already say why there is no result |
| D5 | absorption-depth | Typing 250 nm, the printed minimum, is refused | The limit was 250.00000000000003 | Limits without the rounding tail |
| D6 | 11 pages in imaging, polarization, fiber-optics and laser-safety | 12 dropdowns have no name for a screen reader (WCAG 4.1.2) | The label next to them was not connected to them | Connected, or named |
| D7 | 30 pages | Option buttons show which one is chosen only by colour (WCAG 1.4.1, 4.1.2) | No `aria-pressed` | Added |
| D8 | jones-calculus, jones-chain, mueller-matrix | The buttons that remove an element are read as "✕" | No name | "Remove element 2" |
| D9 | brillouin-scattering | A link inside a sentence is marked only by colour (1.58:1, needs 3:1) | axe | Underlined |

To stay within the page size limit, `fiber-nonlinear.ts` now imports one constant from `math.ts`, where it is defined,
instead of through the bending-loss module. Its value is the same.

## After the fixes

The same page states at 390 px: no number field shows a link's value outside its limits (267 pages before), no `NaN`, no
errors, no unnamed control. Six fields can still hold a value outside a limit that another field moved, as before.
100 worked-example links and 200 other links inside the ranges open unchanged.

## The four open points, closed afterwards

- **Headings.** The first headings below a page's title are now h2, the chart titles included, on every page.
- **Wide tables on a phone.** `ScrollRegion` holds every table that can scroll sideways. While it scrolls it can be reached
  with the keyboard and has a name; where the table fits, nothing is added, so a laptop gets no extra tab stop.
- **Same colour twice.** Ge has its own colour on semiconductor-bandgap. Any selection of up to seven materials is distinct;
  from eight on, the chart palette repeats a colour, as before.
- **Display choices in the link.** x-ray-optics `plotted`, polarizer-types `types`, apodization-comparison `windows` and
  `viewDb`, lambert-beer-law `sweep`. The API lists them as display only; its outputs are the same.
