# Redesign B kit: Lattice and Continuum

This kit holds what an app needs to wear redesign B ("bench instrument"), the look of photonicscalculators.com since
#360–#362. It exists because this session could not push to `Lazfiz/lattice-sim`: the request to add that repository
was refused. Continuum was restyled directly in `Lazfiz/continuum-sim#26`, which is the worked example to follow.

The change is visual only. Physics, numbers, the solver, the WASM kernel, the worker, URLs and query-state keys stay
as they are. So do the MCP bundle that the calculators vendor (`vendor/lattice-mcp`), goldens, hashes and SPEC §3.

## Files

| File | What it is |
|---|---|
| `tokens.css` | B's colour tokens: the first `@theme` block of `src/app/globals.css` at `900ff83`, verbatim, plus the chart colours as `--scope-*` and `--series-*` |
| `rack.css` | B's parts at `900ff83`, verbatim: `.rack`, `.rack-rail`, `.rack-bay`, `.mod` (with screws), `.leg`, `.eng`, `.led`, `.key`, `.jack`, `.panel`, `.card`, `.field`, `.bezel`, `.groove` and more |
| `chart-colors.ts` | `src/components/chart-colors.ts` at `900ff83`, verbatim: `SCOPE`, `SEQUENTIAL` and `SERIES` |
| `fonts/` | Chivo and Chivo Mono (variable, latin), with their SIL OFL 1.1 licence |
| `mockups/` | Before and after images of Continuum (real builds) and Lattice (a mockup, `lattice.html`) |

Copy the files into the app and keep their origin notes. Don't link to the calculators at run time. Each file says
which commit it came from, so a later sync is a diff against that commit.

## Applying it (about an hour for a Next.js and Tailwind 4 app)

1. **Import.** In `globals.css`, right after `@import "tailwindcss";`, add `@import "./b-instrument/tokens.css";`
   and `@import "./b-instrument/rack.css";`. Tailwind then knows `bg-module`, `text-legend-2`, `border-seam` and the
   other token classes.
2. **Remap, don't rename.** Keep the app's own token names and point each at a B colour, so no component changes
   class. Continuum's mapping is a good template:

   ```css
   :root {
     --bg: var(--color-rack);        --panel: var(--color-module);   --panel-3: var(--color-raised);
     --input: var(--color-screen);   --border: #36332e;              --border-strong: #4a463f;
     --text: var(--color-legend);    --text-2: var(--color-legend-2); --muted: var(--color-legend-3);
     --accent: var(--color-phosphor); --on-accent: var(--color-ink);
     --red: var(--color-signal);     /* the one warning colour */
     --amber: #d4a72c;               /* a warning in text: B's series yellow, lifted */
     --plot-bg: var(--scope-screen); --grid: var(--scope-grid); --axis: var(--scope-axis);
     color-scheme: dark;
   }
   ```

   B is dark only, so remove any light-theme block. Any purple series becomes copper (`--series-copper`). Contrast on
   the module face is text 11.7:1, text-2 7.3:1, muted 5.1:1, signal 5.4:1 and the warning yellow 6.9:1.
3. **Type.** Load `fonts/` with `next/font/local`, as `--font-sans` (Chivo) and `--font-mono` (Chivo Mono). Use mono
   for legends, numbers, units, tabs and keys. Number inputs and selects use mono with tabular figures.
4. **Frame.** Wrap the page as `rack` > `rack-rail` + `rack-bay` + `rack-rail`. The header, panels and footer are
   `mod` (or `panel` for a plain face without screws). Panel titles are `leg eng` in lowercase.
5. **Header.** Start with a breadcrumb back to the calculators: `Photonics Calculators / Simulators`, linking to
   `https://photonicscalculators.com/` and `https://photonicscalculators.com/#simulators`. Then the app's name in
   mono bold. Tabs become `key` buttons (keep `role="tab"`, their ids and `aria-selected`). The selected tab is pressed
   in with phosphor text. The run key carries an LED: `<span class="led led-on">`.
6. **Footer.** A `mod` with `jack` links to Photonics Calculators and the sibling simulator.
7. **Controls.** Buttons are `key`, number fields are `field` (a recessed display window), and status dots are
   `led`. Radii are 3 px on controls and 2 to 6 px on frames. Remove glass, blur, vignettes and gradients behind
   content.
8. **Charts.** Plots sit on the scope screen `#070d09` with grid `#1d3826`, axes `#3f6b4c`, tick text `#b8b2a6` and
   titles `#e4dfd4`. A lone trace is phosphor `#7dff9b`. Several series take `SERIES` in order: green, blue, yellow,
   red, teal, copper. Keep red and copper apart, and teal and blue apart. Orange `#ff6b1a` is for a limit or hazard
   only. Heatmaps of a magnitude use the one sequential scale, `SEQUENTIAL` (screen → `#1f6b35` → `#3fbf62` →
   phosphor), instead of inferno, magma or viridis. For a WebGL or WebGPU colour table, sample it linearly into 256
   RGBA entries, as Continuum's `SCOPE_LUT` does in `apps/web/src/lib/theme.ts`. Diverging maps keep their two poles.
   Text on charts uses the text tokens, never the series colour.
9. **No purple, no decorative gradients.** Gradients are allowed only for hardware: the key faces and the rack rails.

## Checks before the PR

- `git diff --stat origin/main` touches only styling: CSS, class names, fonts, colour constants and layout markup.
  The solver, kernel, worker, MCP, golden and SPEC paths are unchanged.
- Run the repo's own full gate once, on the final commit, and record it in the PR body.
- In Continuum, the e2e canvas fingerprints (`node e2e/run.mjs --only shots`) still passed against the old baselines,
  with mean differences of 0.026–0.060 and a limit of 0.06. The colour map changed, but the numbers did not.
- Take before and after screenshots, desktop (1440) and phone (390), of the main pages and a chart. Check that the
  page doesn't scroll sideways and that the console has no errors.

## Mockups

| | Before | After |
|---|---|---|
| Continuum, bench (desktop) | `mockups/continuum-before-bench-desktop.jpg` | `mockups/continuum-after-bench-desktop.jpg` |
| Continuum, spectrogram (desktop) | `mockups/continuum-before-spectrogram-desktop.jpg` | `mockups/continuum-after-spectrogram-desktop.jpg` |
| Continuum, bench (phone) | `mockups/continuum-before-bench-phone.jpg` | `mockups/continuum-after-bench-phone.jpg` |
| Lattice, band structure (desktop) | `mockups/lattice-before-desktop.jpg` | `mockups/lattice-after-desktop.jpg` |
| Lattice, band structure (phone) | `mockups/lattice-before-phone.jpg` | `mockups/lattice-after-phone.jpg` |

The Continuum images are screenshots of real builds, from `main` and from the branch of #26.

The Lattice images are a **mockup**: `mockups/lattice.html`, opened with `?v=before` or `?v=after`. This session
could neither read lattice-sim nor reach lattice.photonicscalculators.com. So the layout, tab labels and controls are
guesses from the calculators' one-line description of Lattice. The curves are an empty-lattice sketch with a gap
opened by hand, not Lattice output. The "before" uses Continuum's old palette as a stand-in for a generic dark app.
The worker applying the kit should take real before and after screenshots from Lattice itself.
