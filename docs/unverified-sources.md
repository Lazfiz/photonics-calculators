# Unverified sources

Standards and other sources that we know a calculator cites but whose text has not yet been checked against what
the calculator uses. The list may not be complete. The physics may well be right; this list says which numbers rest on a reading we haven't confirmed.
Each entry leaves the list once the source has been checked, line by line, against the code and its tests.

| Source | Pages | What is unverified |
|---|---|---|
| EN 60825-1:2014/A11:2021 | [AEL limits](https://photonicscalculators.com/laser-safety/ael-limits), [Classification](https://photonicscalculators.com/laser-safety/classification) | The EU skin AEL at 1250–1400 nm follows K. Schulmeister's 2022 white paper on A11 (Seibersdorf Laboratories), not the amendment's text. |
| IEC 60825-1:2014, 4.3 and Tables 3 to 8 | [Classification](https://photonicscalculators.com/laser-safety/classification), [AEL limits](https://photonicscalculators.com/laser-safety/ael-limits) | Whether Classes 1, 1M and 3R are capped at the Class 3B limit (0.5 W for a CW laser) at every wavelength. K. Schulmeister's 2017 white paper states the cap for 1250–1400 nm; the pages apply it everywhere, the cautious choice. It matters for large sources (about 10 mrad and more) at about 1160–1250 nm, and for single emissions above 0.1 mm. |
| IEC 61753-1 | [Connector insertion loss](https://photonicscalculators.com/fiber-optics/connector-insertion-loss), [Connector return loss](https://photonicscalculators.com/fiber-optics/connector-return-loss) | The connection performance grades come from P. Kolesar's 2013 IEEE 802.3bm slides (slide 6), which summarise the standard (edition not identified; the slides call Grade A not yet defined), not from the standard itself. |
| Goorden et al., Opt. Express 22, 17999 (2014); Gutiérrez-Cuevas & Popoff, J. Phys. Photonics 6, 045022 (2024) | [DMD holography](https://photonicscalculators.com/spatial-light-modulators/dmd-holography) | Read as the arXiv preprints (1405.3893v2, 2311.16685v1); the published PDFs could not be opened, so the equation numbers and printed values are the preprints' and may differ in the journal versions. |
| Naber et al., Eur. Phys. J. Spec. Top. 225, 2785 (2016); Shane et al., Proc. SPIE, doi:10.1117/12.2528558 (2019) | [LCoS beam steering](https://photonicscalculators.com/spatial-light-modulators/lcos-beam-steering) | Read as the arXiv preprints (1512.06241v1, 1908.04859); the published versions were not opened. The SPIE volume number is not cited because Crossref doesn't give it. |

Found one of these checked, or another source that belongs here? Open a
[physics error issue](https://github.com/Lazfiz/photonics-calculators/issues/new?template=physics-error.yml).
