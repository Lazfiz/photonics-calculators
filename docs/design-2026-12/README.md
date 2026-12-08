# Design review, December 2026

A review and three mockups. The live site's code is unchanged.

The owner's brief: the site "looks AI-generated" ("this purple stuff is a bit AI generic"). It should stand out and look
really cool, not plain, and look hand-made by someone who loves optics before it is shared on r/Optics.

- `screenshots/before/` — main (f199dae) as it renders today, at 1440 × 900 and 390 × 844, 2×. The live host was not
  reachable from the review container, so main was served locally with `next dev`; the dev-only Next.js badge is hidden.
- `a-drawing-office/`, `b-instrument/`, `c-spectral/` — three directions, each a static `index.html` (home), `hub.html`
  (Laser Safety) and `calculator.html` (NOHD). Open them straight from disk; they need only Google Fonts.
- `shared/` — the real content (`data.js`, exported from the registry), the NOHD model the mockups compute with
  (`physics.js`: exact for visible CW beams and t < 10 s, giving the site's 99.75 m at its defaults) and the DSEG7 font
  (OFL, `fonts/DSEG-LICENSE.txt`).
- `screenshots/<direction>/` — each direction at 1440 × 900 and 390 × 844.

## 1. Audit: the generic-AI tells

Line numbers are on main f199dae.

| # | Tell | Where |
|---|---|---|
| 1 | **Purple/violet and indigo gradients and neon glow.** Violet radial wash behind the home page; a cyan→sky→indigo gradient on the headline; violet stops and four Gaussian-blur glow filters in the hero chip. | `src/app/page.tsx:15` (`rgba(192,132,252,…)` is violet-400), `:25`; `src/components/home/photonic-chip-art.tsx:79` (`#a78bfa`), `:111`, `:259–263`, `:319–345`, `:496` |
| 2 | **Arbitrary category colours.** Every category has an `accentFrom`/`accentTo` pair picked from Tailwind's 400 palette (violet→pink for thin film and spectroscopy, indigo for wave optics). The colours mean nothing physically. | `src/registry/categories.ts:17–18, 35–36, 53–54, 71–72, 89–90, 107–108, 125–126, 143–144, 161–162, 179–180, 197–198`, used at `src/app/page.tsx:89–93` |
| 3 | **Eyebrow labels everywhere.** A glowing-dot pill above the H1, and an uppercase letter-spaced label above every section and every card (16 such labels in 7 files). | `src/app/page.tsx:18–21, 63, 82, 126, 137, 158`; `categories.ts` `eyebrow` fields (`:14, 32, 50, …`); `laser-safety-disclaimer.tsx:4`; `model-references.tsx:35, 52`; `related-calculator-links.tsx:23`; `photonic-chip-hero.tsx:210, 257, 284, 396` |
| 4 | **Hover blurbs.** Each category card carries a second description, the `hoverDescription`, under the first. It says the same thing in template verbs ("Explore how…", "Understand how…", "Estimate…"). | `src/registry/categories.ts:16, 34, 52, …, 196`; shown at `src/app/page.tsx:100` |
| 5 | **Grids of identical cards.** The 11 category cards are the same box with eyebrow, title, count pill, two descriptions, three chips and "Open X →". The same treatment appears in the stat tiles ("415 Interactive calculators", "11 Photonics domains"), the simulator cards, every hub (`category-index.tsx`) and the laser-safety hub's groups. | `src/app/page.tsx:73–121, 49–56, 132–171`; `src/components/category-index.tsx:34–44`; `src/app/laser-safety/page.tsx` |
| 6 | **Glassmorphism.** Translucent white panels on navy (`rounded-2xl border-white/10 bg-white/[0.03]`), pills with `bg-white/[0.06]`, drop shadows on text. | `src/app/page.tsx:38, 49, 53, 78, 106, 135, 156`; `:23, 30` (drop-shadow); `photonic-chip-hero.tsx` |
| 7 | **Generic marketing copy.** "Precision photonics & optical calculators", "All photonics categories", "Beyond single formulas", "Every domain is one click away". | `src/app/page.tsx:24–27, 65, 68–70, 128` |
| 8 | **Stock type.** No typeface is chosen anywhere, so every page falls back to Tailwind's system-ui stack (SF / Segoe / Roboto; Inter where installed, as in these screenshots). Every heading is the same bold sans. | `src/app/layout.tsx:64` (no font class), `src/app/globals.css` (no `font-family`) |
| 9 | **Emoji as icons.** ⚠️ in warnings. | `src/app/laser-safety/nohd/page-client.tsx:139`, `optical-density/page-client.tsx:71`, `uv-hazard/page-client.tsx:73`, `uv-exposure/page-client.tsx:83, 90`, `src/app/about/page.tsx:193` |
| 10 | **Colour-coded numbers that mean nothing.** Result tiles are red, yellow, blue and cyan in turn (998 `text-*-400` accent classes in the pages). On the NOHD page the distance is red, the limit yellow, the diameter blue and a/φ cyan. | `src/components/result-card.tsx:23–26`; e.g. `src/app/laser-safety/nohd/page-client.tsx` result cards |
| 11 | **The default "tech" palette.** Near-black navy (#030712, gray-950), Tailwind blue-500 slider thumbs and cyan accents, as in many dashboard templates. | `src/app/layout.tsx:13, 64`; `src/app/globals.css:17–46` |
| 12 | **Phone layout hides the calculator.** At 390 × 844 the first screen of every laser-safety calculator is breadcrumb, title, lede, model badge and the disclaimer box; the first input is below the fold (`screenshots/before/nohd-phone.jpg`). On the home page, the hero art and its control panel push the category list two screens down. | `src/components/calculator-shell.tsx:47–71`, `src/components/laser-safety-disclaimer.tsx` |

**What is good and should survive.** The content is the opposite of slop: precise ledes, model tiers, references on every
page, tested physics. The hero's idea is genuinely optical: an interactive Mach–Zehnder whose phase really splits the
power. The problem is its neon-glow styling, not the concept. The NOHD chart is a real exposure-over-limit plot. The
redesign should make the page look like that content, not like a template.

## 2. Inspiration

Ideas to borrow, nothing to copy. (URLs confirmed live through search results; the review container could not load
outside hosts.)

| Site | What makes it distinctive | What we could borrow |
|---|---|---|
| [Bartosz Ciechanowski](https://ciechanow.ski/) | Long essays, among them "Cameras and Lenses" and "Lights and Shadows", carried by dozens of hand-made interactive 3D demos, each driven by sliders right beside the paragraph, on a quiet page. | A live beam or ray drawing on each calculator that redraws as the inputs change. |
| [Distill](https://distill.pub/) (archive) | Journal-style layout: a wide margin for notes, figures that break out of the column, hover citations, a paper-like metadata block. | Margin notes for assumptions and standard clauses ("ICNIRP 2013 Table 5") beside the number they justify. |
| [Red Blob Games](https://www.redblobgames.com/) | Diagrams, words, colours and code linked; one toggle rewrites the figures, the code and the prose together. | Give each variable one colour in the input, the equation and the diagram; one convention toggle (1/e² vs FWHM) updates everything. |
| [Teenage Engineering](https://teenage.engineering/) | Lowercase monospace, near-monochrome, square corners, product drawings: it reads like a device manual. | Calculators as instrument front panels: numbered parameters, mono lowercase legends, one signal colour for the readout. |
| [Oxide Computer](https://oxide.computer/) | A custom monospace that draws ASCII-style grid illustrations live; uppercase mono labels against a grotesk. | A typographic optical breadboard (25 mm hole grid, mounts, beam paths) as a signature graphic. |
| [Making Software](https://www.makingsoftware.com/) | A reference manual of numbered figures drawn as precise technical plates with exploded views and leader lines. | Numbered "Fig." plates with leader-line callouts, such as a fibre cross-section with the acceptance cone. |
| [Byrne's Euclid (c82.net)](https://www.c82.net/euclid/) | Caslon with old-style figures, ornamental initials, and a strict red/yellow/blue/black palette where coloured shapes stand in for symbols. | A strict semantic palette repeated inside the equations, so formula and figure share one language. |
| [HyperPhysics](http://hyperphysics.phy-astr.gsu.edu/hphys.html) | A decades-old reference navigated by hand-drawn concept maps; click a variable on a formula page to solve for it. | A concept-map index linking calculators by the physics (power → irradiance → MPE → NOHD) instead of identical cards. |
| [refractiveindex.info](https://refractiveindex.info/) | A data browser organised as shelf → book → page, with n and k plots and the source cited for every dataset. Its character is dense usefulness. | A material picker as a browsable library with the source and range beside every value. |
| [Gwern.net](https://gwern.net/) | Monochrome book typography: sidenotes, drop caps, small caps, hover previews of links and annotations. | Hover previews for definitions ("Rayleigh range", "M²") and caveats as sidenotes, not modals. |
