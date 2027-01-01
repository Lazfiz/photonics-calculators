# Calculators compared with published values

Every calculator, and whether one of its results has been compared with a value someone else printed. Update this list in each pull request that adds a comparison and run `npx tsx scripts/comparison-stats.ts`; `tests/published-comparisons.test.ts` checks that it is complete and that the totals are right.

**319 of 381** calculators that can be compared have been compared: 78 with a measurement and 241 with a published calculation or table. 62 are not compared yet. The other 34 are definitions or conversions and are left out.

## What the words mean

- **measurement**: a result, or the function that gives it, is compared with a measured value.
- **published calculation**: the same with a worked example, a table of values, a data sheet or a standard.
- **not compared yet**: tested by hand calculation, limits or a second method only. Inputs copied from a source do not count, and neither does a formula worked out again by us. Where a source was read and not counted, the row says why, with both numbers if there are two.
- **checked by simulation**, in the row of a page that is not compared yet: `tests/checked-by-simulation.test.ts` follows single photons, electrons, molecules or tiles and gets the result of the page without its formula. This shows that the formula follows from its assumptions, not that a real device behaves like that, so the page stays "not compared yet" and is not counted.
- **definition**: the page applies a definition or converts units, so a comparison would test arithmetic only.

A comparison counts only if the two values agree within about 10 % or within the error the source states, or if the cause of a larger difference is known and explains it in numbers. Where the two differ, the row gives both numbers. "Same … as" means the comparison was made on another page that uses the same function or data. One comparison covers one case, not the whole range of a page. For laser safety it is a check of the calculation, never a clearance for use.

| Category | Measurement | Published calculation | Not compared yet | Definition | Pages |
|---|---|---|---|---|---|
| laser-safety | 0 | 37 | 1 | 2 | 40 |
| fiber-optics | 11 | 24 | 10 | 2 | 47 |
| thin-film | 11 | 27 | 5 | 2 | 45 |
| imaging | 13 | 27 | 16 | 5 | 61 |
| spectroscopy | 6 | 24 | 5 | 6 | 41 |
| detectors | 9 | 31 | 12 | 2 | 54 |
| materials | 17 | 10 | 0 | 0 | 27 |
| wave-optics | 6 | 23 | 4 | 4 | 37 |
| polarization | 5 | 12 | 5 | 11 | 33 |
| free-space-comms | 0 | 22 | 4 | 0 | 26 |
| spatial-light-modulators | 0 | 4 | 0 | 0 | 4 |
| all | 78 | 241 | 62 | 34 | 415 |

## laser-safety

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/laser-safety/ael-limits` | published calculation | IEC 60825-1 values in Vollmerhausen 2013, 28 and 5.7 µJ at 975 nm; IEC 60825-1:2014, examples B.3.2, B.3.3 and B.3.5 | published-examples |
| `/laser-safety/ansi-iec-comparison` | published calculation | Trinity College Dublin guide, Annex 3 (same eye limits) | published-examples |
| `/laser-safety/atmospheric-attenuation` | published calculation | Kim et al. 2001 (same visibility law as the fog page) | api-schemas |
| `/laser-safety/aversion-response` | published calculation | ICNIRP 2013, Table 5, 1 mW for 0.25 s | laser-safety-eye-exposure-limits |
| `/laser-safety/beam-diameter-conversion` | definition | converts between beam width definitions | |
| `/laser-safety/beam-expander` | definition | width times magnification, divergence over magnification | |
| `/laser-safety/blue-light-hazard` | published calculation | ICNIRP 2013 (incoherent), Table 2; IEC 62471 risk groups | laser-safety-hazard-weighting |
| `/laser-safety/classification` | published calculation | Ostrin and Schill 2024, 0.385 mW at 654 nm; Vollmerhausen 2013, 1.38 mW at 975 nm; IEC 60825-1:2014, examples B.3.1, B.3.2 and B.3.4 | published-examples |
| `/laser-safety/corneal-vs-retinal` | published calculation | Ophthalmic Physiol. Opt. 44, 241 (2024), 25.5 µm image and 88.2 W/cm² on the retina at 654 nm | published-examples |
| `/laser-safety/diffuse-reflection` | published calculation | Nebraska guide, pp. 7–8, 250 mW at 693 nm | published-examples |
| `/laser-safety/diode-laser-safety` | published calculation | University of Alberta, Laser Safety Manual (2017), 0.5 W at 532 nm, optical density 2.7; 2.71 here | published-examples |
| `/laser-safety/enclosure-class` | published calculation | Ophthalmic Physiol. Opt. 44, 241 (2024), class 1 up to 0.385 mW at 654 nm | published-examples |
| `/laser-safety/exposure-duration` | published calculation | Schwarz et al. 2016, 0.4 and about 6 s | published-examples |
| `/laser-safety/extended-source` | published calculation | Schwarz et al. 2016, Table 3; 1.9 times higher here at 300 s, for a moving eye | published-examples |
| `/laser-safety/eye-safe-wavelength` | published calculation | Sensors 23, 8262 (2023), UV lidar at 240, 85 and 20 m; half the energy allowed here, because this page uses the peak of the beam and the paper its mean | published-examples |
| `/laser-safety/fiber-laser-safety` | published calculation | Cancers 16, 3238 (2024), 17.3 cm; 17.2 cm here; IEC 60825-2:2004 with A1:2007, Table D.1, 136 and 197 mW at 100 mm from a fibre end; 102 mm here | published-examples |
| `/laser-safety/green-laser-pointer` | published calculation | SAND2004-1111 (2004), 8 W argon laser, 511 m, 2.55, 11.4 and 114 km; 506 m here for the first | published-examples |
| `/laser-safety/industrial-laser-safety` | published calculation | University of Alberta, Laser Safety Manual (2017), 0.1 J ruby pulse, 8.0 km direct and 150 cm at 45° from a matt surface; ANSI Z136.1-2007, examples 54 and 55, 53.5 and 25 cm from a diffuse reflection | published-examples |
| `/laser-safety/infrared-hazard` | published calculation | ICNIRP 2013, Table 5 (same eye limits as the MPE page) | laser-safety-eye-exposure-limits |
| `/laser-safety/interlock-design` | published calculation | EU guide to Directive 2006/25/EC, section D.2, 0.38 µs at 500 mW; 0.18 µs here with the lower ICNIRP 2013 limit | published-examples |
| `/laser-safety/lidar-safety` | published calculation | Di Girolamo et al. 2023, 240, 85 and 20 m; 265, 109 and 39 m here, from a different rule for how the beam grows | published-examples |
| `/laser-safety/medical-laser-safety` | published calculation | Indian J. Plast. Surg. 56, 395 (2023), vessels of 10 to 300 µm, 0.048 to 42.6 ms; 43.3 ms here at 300 µm; ANSI Z136.1-2007, examples 54 and 55, hazard distances of 11.3 and 5.65 m behind a lens | published-examples |
| `/laser-safety/mpe` | published calculation | Nebraska laser safety guide, pp. 5–6; Trinity College Dublin guide, Annex 3; ICNIRP 2013, Table 5 | published-examples |
| `/laser-safety/multiple-wavelength` | published calculation | Strzelecki et al. 2017, limits at 532, 808 and 1064 nm | published-examples |
| `/laser-safety/nohd` | published calculation | Nebraska guide, pp. 7–8, 111.58 m; LaserPointerSafety.com examples; ANSI Z136.1-2007, example 40, 13.9 m, 14.1 m here | published-examples |
| `/laser-safety/od-requirements` | published calculation | OSHA Technical Manual, intrabeam optical density | api-schemas |
| `/laser-safety/optical-density` | published calculation | Nebraska guide, p. 10, density 2.4 | published-examples |
| `/laser-safety/peak-power` | published calculation | Electron. Lett. 28, 1480 (1992), 1.9 W | published-examples |
| `/laser-safety/power-density` | published calculation | Trinity College Dublin guide, p. 47, 8·10⁵ W/m² | published-examples |
| `/laser-safety/pulsed-mpe` | published calculation | Nebraska guide, p. 6, one 0.8 ns pulse at 500 nm; ICNIRP 2013, Table 5 energies through 7 mm | published-examples |
| `/laser-safety/research-lab-safety` | published calculation | University of Nebraska guide, 250 mW at 693 nm, 111.58 m and an optical density of 2.4 | published-examples |
| `/laser-safety/retinal-hazard` | published calculation | Ostrin and Schill 2024, irradiance behind 2 and 7 mm pupils | published-examples |
| `/laser-safety/retinal-image-size` | published calculation | Schulmeister 2005, Proc. SPIE 5688, 401, most hazardous position, image size and M² limits for a Gaussian beam | published-examples |
| `/laser-safety/scanning-mpe` | published calculation | SAND2004-6417 (2005), 8 mW scanner at 780 nm, 104.4 µs a pass and 9.9 mW for a single pass; hazard distance 214 cm there and 111 cm here, without the older reduction for repeated passes | published-examples |
| `/laser-safety/skin-mpe` | published calculation | ICNIRP 2013, Table 7 | api-schemas |
| `/laser-safety/thermal-lens-hazard` | not compared yet | HEW Publication (FDA) 79-8086, 1979, pp. 15–16, measured the first damage of plastic filters at 6 to 18 W/cm² and of glass at 122 to 287 W/cm²; both ranges lie between the two absorption cases here. It is not counted, because the plastics and the thickness are not given, so only a wide range could be checked | |
| `/laser-safety/thermal-vs-photochemical` | published calculation | ICNIRP 2013, Table 4, crossover time | laser-safety-eye-exposure-limits |
| `/laser-safety/ultrafast-laser-safety` | published calculation | Ramírez-Ramírez et al. 2026; the average limit is 5 times higher here at 7200 s, for a moving eye | published-examples |
| `/laser-safety/uv-exposure` | published calculation | ICNIRP 2004, Table 1 | laser-safety-hazard-weighting |
| `/laser-safety/uv-hazard` | published calculation | ICNIRP 2004, Table 1 | laser-safety-hazard-weighting |

## fiber-optics

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/fiber-optics/attenuation` | measurement | Humbach et al. 1996, OH bands | fiber-silica-attenuation |
| `/fiber-optics/bend-insensitive` | not compared yet | Schermer & Cole 2007, IEEE J. Quantum Electron. 43, 899, measured SMF-28: this page uses the formula of the bending-loss page and gives up to 4 times the loss. It is not counted for the same reason | |
| `/fiber-optics/birefringence-fiber` | published calculation | Wu et al. 2020, beat length of 4.74 mm | published-examples |
| `/fiber-optics/chromatic-dispersion` | measurement | Peral et al. 1998, −20 ps²/km at 1.54 µm | published-examples |
| `/fiber-optics/connector-insertion-loss` | published calculation | Marcuse 1977, Bell Syst. Tech. J. 56, 703, offsets of 1.5 and 4.56 µm and tilts of 0.91 and 2.7°; the gap is not compared | published-examples |
| `/fiber-optics/connector-return-loss` | published calculation | ACS Photonics 11 (10) (2024), flat fibre end, 3.5 %, −14.5 dB; Sensors 26, 3044 (2026), 3.3 to 3.5 %; 3.3 %, −14.8 dB here | published-examples |
| `/fiber-optics/coupling-efficiency` | published calculation | Micromachines 16, 1088 (2025), modes of 2.34 and 10 µm, 7.06 dB | published-examples |
| `/fiber-optics/d-shaped-fiber` | not compared yet | Muhammad & Stewart 1992, Electron. Lett. 28, 1205, was read: the sensitivity is shown only as curves | |
| `/fiber-optics/dispersion-comp` | published calculation | Nat. Commun. 13, 785 (2022), Table 1, 10.64 km of compensating fibre | published-examples |
| `/fiber-optics/dispersion-map` | published calculation | Sensors 16, 1440 (2016), 16 ps/nm; Nat. Commun. 13, 785 (2022), Table 1 | published-examples |
| `/fiber-optics/dispersion-shifted` | published calculation | Entropy 23, 1554 (2021), G.655.D fibre over 1460 to 1625 nm; within 0.46 ps/(nm·km) here | published-examples |
| `/fiber-optics/fiber-amplifier` | published calculation | J. Lightwave Technol. 9, 271 (1991), Fig. 5, 14.2 dB at 4 mW; 14.1 dB here. 24 dB with spontaneous emission; 26.3 dB here | published-examples |
| `/fiber-optics/fiber-bandwidth` | published calculation | Saleh and Teich, Fundamentals of Photonics (1991), pp. 301 and 879, 17 ps/(nm km) at 1550 nm and 0.2 ns over 100 km; 17.5 and 0.20 here. Modal width and PMD are not compared | published-examples |
| `/fiber-optics/fiber-bragg-grating` | not compared yet | Chen et al. 2022, Micromachines 13, 1808, measured 92 pm for a 40 mm grating with a 37.7 dB dip; 75 pm here. It is not counted, because the index modulation is not printed and had to be worked out from the dip | |
| `/fiber-optics/fiber-bragg-grating-sensor` | measurement | Chah et al. 2016, 1.20 pm/µε; 1.264 here | fiber-bragg-grating |
| `/fiber-optics/fiber-bundle` | published calculation | Appl. Opt. 59, 536 (2020), 4500 fibres of 7.5 µm, stated as 0.53 mm; 0.54 mm here with a round edge, 0.59 mm in full rings | published-examples |
| `/fiber-optics/fiber-characterization` | measurement | Liang et al. 2005, etched fibre, 71.2 nm per unit index; 62.5 here, 12 % lower, for weak guidance. The full vector equation gives 71.9 | published-examples |
| `/fiber-optics/fiber-coupler` | measurement | IEEE J. Quantum Electron. 18, 746 (1982), 96 and 47 % coupled at 9.5 and 12 µm; 98 and 42 % here | published-examples |
| `/fiber-optics/fiber-delay-line` | published calculation | Dawson et al. 1992, 18.2 kHz | published-examples |
| `/fiber-optics/fiber-gyroscope` | not compared yet | Jaroszewicz et al. 2019, Sensors 19, 2699, measured 1.5 and 5.2 times the noise given here with the source noise included. Miranda et al. 2023, Sensors 23, 4442, calculate 8.09 µ°/√h from the source; 8.28 here, but only after a correction for their sine modulation that the page does not make. Neither is counted | |
| `/fiber-optics/fiber-laser` | measurement | Koechner, Solid-State Laser Engineering, 6th ed. (2006), Fig. 3.32, output of a Nd:YAG laser against its coupler; within 9 % from R = 0.67 to 0.9; 15 % too high at 0.5 and 62 % at 0.25, where the model no longer holds (see the note on the page) | published-examples |
| `/fiber-optics/fiber-loop-mirror` | measurement | Lee et al. 2013, comb of 4.5 nm; 4.46 nm here | published-examples |
| `/fiber-optics/fiber-optic-sensor` | not compared yet | Sensors 17, 251 and 374 (2017) measured 11.9 (± 5 %) and about 10 pm/K; 9.56 here. It is not counted: the first is 25 % higher, and the second grating sits in a metal jacket, which this page does not have | |
| `/fiber-optics/fiber-taper` | published calculation | Birks and Li 1992 | fiber-taper |
| `/fiber-optics/link-budget` | published calculation | Fiber Optic Association, loss budget example | api-schemas |
| `/fiber-optics/low-water-peak` | published calculation | Humbach et al. 1996, Tables 2 and 3 | fiber-silica-attenuation |
| `/fiber-optics/macro-bending-loss` | not compared yet | Schermer & Cole 2007, IEEE J. Quantum Electron. 43, 899, measured SMF-28 and a 25 µm core: this page gives up to 2 times the loss at 1320 nm, up to 4 times at 1550 nm and 9 to 180 times for the 25 µm core. It is not counted, because the formula itself is too simple for these fibres (see the note on the page) | |
| `/fiber-optics/micro-bend` | not compared yet | Jin & Payne 2016, J. Lightwave Technol. 34, 1247, and Marcuse 1984, Appl. Opt. 23, 1082, were read: their fibres are bent at random, this page has one regular period. Probst et al. 1989, J. Lightwave Technol. 7, 55, was read: its regular bends give sharp peaks from single cladding modes, which this page does not model | |
| `/fiber-optics/mode-coupling` | not compared yet | An et al. 2025, arXiv:2509.03965, was read: the measured coupling against length is shown only as curves. Kaplan et al. 2019, OSA Continuum 2, 2844, was read: the measured power is shown only in graphs, and the coupling strength is fitted to the same data | |
| `/fiber-optics/mode-field-diameter` | published calculation | IEEE J. Quantum Electron. 43, 899 (2007), Table I, 9.29 and 10.66 µm at 1310 and 1550 nm | published-examples |
| `/fiber-optics/multi-core` | published calculation | Sci. Rep. 11 (2021), seven coupled cores, fringes 13.9, 13.6 and 12.3 nm apart; 12.4, 12.0 and 11.0 here. The paper approximates the mode parameter; with its value this page gives 13.7, 13.4 and 12.2 | published-examples |
| `/fiber-optics/nonlinear-effects` | published calculation | Agrawal, about 1 mW in 20 km | fiber-nonlinear |
| `/fiber-optics/nonzero-dispersion` | published calculation | Entropy 23, 1554 (2021), G.655.D fibre, 3.40 and 5.30 ps/(nm·km) at 1530 and 1565 nm; 3.50 and 5.25 here | published-examples |
| `/fiber-optics/otdr-analysis` | published calculation | Corning SMF-28 Ultra, −82 dB | fiber-otdr |
| `/fiber-optics/photonic-crystal` | published calculation | Saitoh et al. 2005; Rahmani et al. 2019; NKT LMA-5 | fiber-photonic-crystal |
| `/fiber-optics/polarization-controller` | measurement | Lefevre 1980, Electron. Lett. 16, 778, one and two turns of 0.85 cm radius as λ/4 and λ/2 plates at 633 nm | published-examples |
| `/fiber-optics/polarization-maintaining` | published calculation | Wu et al. 2020, beat length of 4.74 mm | published-examples |
| `/fiber-optics/polarization-mode-dispersion` | measurement | Opt. Lett. 14, 523 (1989), 0.037, 0.083 ± 0.018 and 0.091 ps at 1.05, 3.39 and 5.5 km; 0.037, 0.066 and 0.085 ps here | published-examples |
| `/fiber-optics/pump-combiner` | not compared yet | Kosterin et al. 2004, Appl. Opt. 43, 3893, print a taper ratio of 2.0 for 3 fused fibres; 3.6 here. It is not counted, because their bundle fuses to a round rod and this page measures whole hexagonal rings. About one filling source in all gets through, there and here | |
| `/fiber-optics/rare-earth-doped` | published calculation | J. Lightwave Technol. 9, 271 (1991), Fig. 5, 14.2 dB at 4 mW; 14.1 dB here | published-examples |
| `/fiber-optics/sbs-threshold` | not compared yet | White et al. 2012, Opt. Express 20, 15872, measured 20 mW in 6 km of fibre; 10.7 mW here. It is not counted, because the gain of that fibre is not known well enough and its loss is not printed | |
| `/fiber-optics/side-polished` | measurement | IEEE J. Quantum Electron. 18, 746 (1982), 96 and 47 % coupled at 9.5 and 12 µm; 98 and 42 % here | published-examples |
| `/fiber-optics/specialty-fiber` | published calculation | Data sheets of Thorlabs PM1550-XP and IRZS23, nLIGHT Er16-8/125 and Yb1200-4/125, Nufern SM-TSF-9/125: cut-off and mode-field diameter within the printed tolerances; IRflex IRF-S-9 in Laser Focus World 49 (12), 2013, cut-off 3.5 µm | published-examples |
| `/fiber-optics/splice-loss` | published calculation | Micromachines 16, 1088 (2025), mode fields of 2.34 and 10 µm, 7.06 dB | published-examples |
| `/fiber-optics/srs-threshold` | measurement | AuYeung and Yariv 1978, 70 W in 175 m | published-examples |
| `/fiber-optics/v-number` | definition | definition of V | |
| `/fiber-optics/wdm-coupler` | definition | ratios of the powers entered, in decibels | |

## thin-film

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/thin-film/adhesion-testing` | measurement | Benjamin & Weaver 1960, Proc. R. Soc. Lond. A 254, 163, Table 5, three tips on aluminium; the peel test is not compared | published-examples |
| `/thin-film/amplitude-splitting` | definition | sum of two waves | |
| `/thin-film/angle-shift` | measurement | Pidgeon & Smith 1964, J. Opt. Soc. Am. 54, 1459, Fig. 3, two infrared filters near 15 µm tilted by up to 36°: shift of 2.59 and 1.58 % at 36°; 2.77 and 1.53 % here. Appl. Opt. 56, 3155 (2017), 404.6 nm filter at 11.5° and 27.3°, 403 and 396 nm | published-examples |
| `/thin-film/angle-tuning` | not compared yet | Fink et al. 1998, Science 282, 1679, was read: its stack is not made of quarter-wave layers, which this page assumes. Southwell 1999, Appl. Opt. 38, 5464, was read: it uses the formula of this page, and its spectra are calculated and shown only as curves | |
| `/thin-film/anti-fog` | published calculation | Polymers 15, 2443 (2023), Tables 3 and 4, work of adhesion of water, 13 of 15 values; two do not follow from the angles printed there | published-examples |
| `/thin-film/bandpass-filter` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), eqs. (8.23) and (8.24), half-width of 0.902 and 1.102 nm; 0.905 and 1.106 nm here | published-examples |
| `/thin-film/beamsplitter` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), p. 202, one quarter wave, 32.3 % within 1.5 %; 32.3 % here | published-examples |
| `/thin-film/bragg-reflector` | published calculation | Wyant, multilayer notes, §8.3 | api-schemas |
| `/thin-film/coating-stress` | measurement | Ennos 1966, the same calibration read as the bow of the strip | published-examples |
| `/thin-film/cold-mirror` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 7.8, 50 % at 557 nm; 556.6 nm here | published-examples |
| `/thin-film/dichroic` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 7.30, the same stack at 40°, centre at 927 nm; 925 nm here | published-examples |
| `/thin-film/dielectric-high-reflector` | measurement | Hood et al. 2001; Agresti et al. 2006, 16.20 and 235.46 ppm | published-examples |
| `/thin-film/dielectric-stack` | published calculation | Wyant, multilayer notes, §8.3 (same stack calculation) | api-schemas |
| `/thin-film/double-layer-ar` | published calculation | Defrance et al. 2018, Table 1, 216 and 122 µm | published-examples |
| `/thin-film/dual-band-ar` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 4.56, quarter waves at 707 nm for 530 and 1060 nm; within 0.5 nm here | published-examples |
| `/thin-film/edge-filter` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Figs. 6.7 and 7.8, zone half-width 0.174; 50 % at 557 nm; 0.174 and 556.6 nm here | published-examples |
| `/thin-film/ellipsometry-measurement` | published calculation | Archer 1968, fig. 13, quoted by a second source | quoted-textbook-values |
| `/thin-film/emissivity-control` | measurement | Coatings 13, 1556 (2023), Table 2, 24 nm of silver: 0.015 to 0.016 from the sheet resistance, 0.025 to 0.031 from the infrared reflectance, 0.016 here | published-examples |
| `/thin-film/enhanced-aluminum` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), p. 195, 96.4 and 99 % with one and two pairs; 96.8 and 98.8 % here | published-examples |
| `/thin-film/environmental-stability` | measurement | Macleod, Thin-Film Optical Filters, 4th ed. (2010), pp. 397 and 578, 0.01 to 0.03 nm per °C and up to 10 nm of moisture drift; 0.02 and 9.7 nm here | published-examples |
| `/thin-film/fabry-perot-filter` | published calculation | Peterson and Yariv 1966, finesse of 30 | published-examples |
| `/thin-film/gradient-index` | measurement | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 4.65, coated germanium plate, 0.66 transmitted at 10 µm; 0.665 here | published-examples |
| `/thin-film/hard-coating` | not compared yet | Guo & Kong 2020, Coatings 10, 720, was read: it works out the film stress from the measured bending with the formula used here, so 0.149 and 0.900 waves here against 0.151 and 0.911 measured tests only the arithmetic | |
| `/thin-film/heat-mirror` | measurement | Appl. Phys. Lett. 25, 693 (1974), 84, 45 and 18 % transmitted at 500, 700 and 1000 nm; 84, 47 and 20 % here. Reflected at 500 nm: 6 %, 12 % here | published-examples |
| `/thin-film/interference-conditions` | definition | path difference in wavelengths | |
| `/thin-film/ion-assisted-deposition` | published calculation | Targove & Macleod 1988, Appl. Opt. 27, 3779, Table I, momentum of neon, argon and krypton ions; the number of ions per molecule is not compared | published-examples |
| `/thin-film/ir-blocking` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 7.8, 50 % at 623 nm; 622.4 nm here | published-examples |
| `/thin-film/metal-dielectric` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Table 5.1, 83.64, 91.86, 65.90 and 92.44 %; the same here | published-examples |
| `/thin-film/narrow-bandpass` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 8.22, six cavities, 10.0 nm wide; 7.9 nm here, up to the ripple dips (see the note on the page) | published-examples |
| `/thin-film/notch-filter` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 7.29, 51 layers, 889 to 1149 nm; 885 to 1149 nm here | published-examples |
| `/thin-film/partial-reflector` | published calculation | coating on silicon, 30 % uncoated and 2 % coated | published-examples |
| `/thin-film/phase-shift-coating` | measurement | Schulz & Scheibner 1950, J. Opt. Soc. Am. 40, 761, Fig. 7, phase of light reflected by films on silver at 589 nm, read from the figure: magnesium fluoride within 8° (7 points), cryolite within 3° (5 points), zinc sulphide within 30° (8 points; those films were not uniform). Films thicker than the page takes are tested in the code behind it | published-examples |
| `/thin-film/plasma-deposition` | published calculation | Lieberman and Lichtenberg, Table 3.3 and the argon example | thin-film-plasma-global-model |
| `/thin-film/protected-silver` | measurement | Song et al. 1985, Appl. Opt. 24, 1164, Fig. 8, bare silver of 100 nm; the overcoat is not compared | published-examples |
| `/thin-film/quarter-wave` | published calculation | coating on silicon, 54 µm at 0.85 THz | published-examples |
| `/thin-film/single-ar` | published calculation | Willey 2016 | api-schemas |
| `/thin-film/solar-protection` | not compared yet | US patent 5,449,413 (1995) was read: this page builds its own quarter-wave stacks and cannot take the layers of the patent. The code behind it, given those layers, puts the lowest transmittance at 10.5 % at 1099 nm for the infrared mirror, against 10 % at 1095 nm measured (Fig. 5) | |
| `/thin-film/spectrophotometry` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 5.11, 46 and 18.5 % for s and p at 45°, mean 32.3 %; 32.4 % here | published-examples |
| `/thin-film/sputtering-deposition` | published calculation | Westwood 1978, Fig. 5, 13.9 cm | thin-film-sputtering |
| `/thin-film/stress-measurement` | measurement | Ennos 1966, Appl. Opt. 5, 51, silica strip calibrated with weights, 0.57 N/m per fringe | published-examples |
| `/thin-film/thermal-evaporation` | published calculation | vapour pressures, Alcock et al. data | thin-film-thermal-evaporation |
| `/thin-film/uv-blocking` | published calculation | Turner & Baumeister 1966, Fig. 6, three touching stacks 1 : 1.38 : 1.9; the reflectance is not compared | published-examples |
| `/thin-film/wavelength-separation` | published calculation | Turner & Baumeister 1966, Appl. Opt. 5, 69, thickness ratio 0.72 of two touching stacks | published-examples |
| `/thin-film/wedge-film` | not compared yet | He & Nagel 2020, Opt. Express 28, 24198, was read: it uses fringes against the angle of incidence, this page has the spacing of fringes along the wedge | |
| `/thin-film/wide-bandpass` | not compared yet | Macleod, Thin-Film Optical Filters, 4th ed. (2010), Fig. 8.2, has 50 % at 482 and 565 nm; 496 and 555 nm here, a band 24 nm narrower. It is not counted, because the book puts both stacks on one face and this page puts them on two | |

## imaging

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/imaging/3d-reconstruction` | published calculation | Cole et al. 2011, Nat. Protoc. 6, 1929, Table 1, four objectives at 488 nm; the bead measured there is 1.4 times wider and 1.8 times longer than the ideal value | published-examples |
| `/imaging/adaptive-optics` | published calculation | Noll 1976, Table IV | imaging-ao-speckle |
| `/imaging/afocal` | definition | ratio of two focal lengths | |
| `/imaging/airy-disk` | published calculation | Born and Wolf, §8.5.2 | api-schemas |
| `/imaging/cleared-tissue` | measurement | Hell et al. 1993, J. Microsc. 169, 391, water layers of 138 and 60 µm under an oil objective; the measured depth lies between the two limits of the page, 5 % from the paraxial one | published-examples |
| `/imaging/coherent-raman` | published calculation | 535 and 853 nm are 105 and 7070 cm⁻¹ from 532 nm | published-examples |
| `/imaging/computational-imaging` | measurement | Sci. Rep. 7, 1187 (2017), half pitch at 435 nm: 173 and 154 nm measured, 164 and 136 nm in theory; 164 and 136 nm here | published-examples |
| `/imaging/computer-generated-holography` | published calculation | Sci. Rep. 12, 6649 (2022), 6.4 µm pixels at 532 nm, ± 2.38° | published-examples |
| `/imaging/confocal-pin-hole` | measurement | Sci. Rep. 8, 13770 (2018), beads at 980 nm, 0.6 ± 0.1 µm deep; 0.56 µm here | published-examples |
| `/imaging/confocal-resolution` | published calculation | Wilhelm, Carl Zeiss | api-schemas |
| `/imaging/contrast-methods` | not compared yet | Mehta & Sheppard 2008, Opt. Express 16, 19462, was read: the contrast is shown only as pictures and curves | |
| `/imaging/deconvolution` | not compared yet | Checked by simulation: the best linear restoration of 200 000 noisy gratings agrees within 0.3 % | |
| `/imaging/denoising-algorithms` | published calculation | Teichroew 1956, Ann. Math. Stat. 27, 410, Table II, variance of the median of nine; the other filters are not compared | published-examples |
| `/imaging/digital-holography` | measurement | Sensors 26, 2821 (2026), 11.05 µm lines resolved at 116 mm; 10.3 µm here | published-examples |
| `/imaging/dof` | published calculation | Liang and Yang 2022, 0.65 µm at NA 0.95 | published-examples |
| `/imaging/dynamic-range` | published calculation | IEEE NSS Conf. Rec. 2010, 3438, 31.3 ke⁻ over 71.5 e⁻, 52.8 dB; Sci. Rep. 12, 13869 (2022), 95 dB | published-examples |
| `/imaging/expansion-microscopy` | not compared yet | EMBO Rep. 19, e45836 (2018) measured 25.2 nm at 9.5 times; 31.9 nm here. It is not counted, because this page adds the full length of the label and the paper has antibodies that point in random directions | |
| `/imaging/fcs` | measurement | Polymers 10, 1055 (2018), Table 6, diffusion times of 0.66 to 0.75 ms, 45.0 to 40.1 µm²/s | published-examples |
| `/imaging/fluorescence-spectra` | published calculation | FPbase, peaks and overlap | imaging-fluorophores-unmixing |
| `/imaging/fov-calculator` | definition | sensor size over magnification or focal length | |
| `/imaging/frap` | measurement | Kang et al. 2012, Table 4; D within 11 % with the confocal model. With the radius set on the microscope it is 4 to 24 times too low | published-examples |
| `/imaging/hyperspectral-microscopy` | published calculation | Cubert catalogue 2024, 3 MB, below 8 and below 55 MB per cube; spectral sampling 4 and 8 nm | published-examples |
| `/imaging/illumination` | published calculation | Neurophotonics 5, 025001 (2018), objective pupils of 25.2 and 45 mm | published-examples |
| `/imaging/image-distance` | published calculation | OpenStax College Physics 2e, §25.6 | api-schemas |
| `/imaging/light-field` | published calculation | Levoy et al. 2006, Table 1 | imaging-light-field |
| `/imaging/light-sheet` | not compared yet | Panier et al. 2013, Front. Neural Circuits 7, 65, measured a sheet of 2.3 µm that grows to 7 µm at 80 µm; 6.1 µm here. It is not counted, because the aperture was chosen to give the 2.3 µm, and the other value is 15 % apart | |
| `/imaging/low-coherence` | not compared yet | | |
| `/imaging/magnification` | definition | ratio of image and object distances | |
| `/imaging/mtf` | published calculation | Born and Wolf, Principles of Optics, 6th ed. (1980), p. 486, Fig. 9.13, defocused contrast curves; within 0.025 here | published-examples |
| `/imaging/multiphoton-depth` | measurement | Opt. Express 18, 13720 (2010), beads at 800 nm, 1.9 µm deep; 1.87 µm here. Only the depth agrees: 0.55 × 0.58 µm wide there, 0.375 µm here | published-examples |
| `/imaging/na-fnumber` | definition | conversion between numerical aperture and f-number | |
| `/imaging/optical-coherence` | not compared yet | | |
| `/imaging/optical-power` | published calculation | Gullstrand eye, 58.64 D | imaging-gaussian-optics |
| `/imaging/optical-sectioning-thickness` | measurement | PLoS ONE 16, e0244034 (2021), 0.85 ± 0.04 µm on a thin film; 0.82 µm here. Sensors 25, 7183 (2025), 1.93 µm at NA 0.85; 1.84 µm here | published-examples |
| `/imaging/palm-storm` | not compared yet | J. Cell Biol. 222 (2023), doi 10.1083/jcb.202110160, measured 38 ± 1.7 nm at 34 photons and 20 ± 0.7 nm at about 100; 41.6 and 23.7 nm here. It is not counted: both are outside the stated error, and the page cannot take the noise factor of that camera | |
| `/imaging/photoacoustic` | published calculation | Appl. Opt. 36, 136 (1997), Tables 1 and 2 | published-examples |
| `/imaging/pixel-fov` | published calculation | telescope fields of 1.24° and 1.5″ | published-examples |
| `/imaging/plenoptic-camera` | published calculation | Ng et al. 2005, Stanford CTSR 2005-02, sampling, spacing tolerance and refocus range; the measured refocus gain is about half | published-examples |
| `/imaging/psf-calculator` | published calculation | Zhang et al. 2012, 0.43 µm at NA 0.63 | published-examples |
| `/imaging/pupil-matching` | definition | ratio of two pupil diameters | |
| `/imaging/registration` | not compared yet | Maurer et al. 1997, IEEE Trans. Med. Imaging 16, 447, and Fitzpatrick et al. 1998, 17, 694, were read: their simulations are in three dimensions, this page is in two. Cohen & Ober 2013, IEEE Trans. Signal Process. 61, 6291, was read: its error for an affine fit is the formula used here, and its simulations are shown only as curves | |
| `/imaging/resolution` | published calculation | Zhang et al. 2012; Zheng et al. 2013 | published-examples |
| `/imaging/second-harmonic-generation` | published calculation | Biomed. Opt. Express 4, 909 (2013), 340 nm wide and 860 nm deep at 1040 nm, NA 1.2 | published-examples |
| `/imaging/sensor-cmos` | measurement | Sensors 19, 1505 (2019), 103,448 e⁻ and 24.7 e⁻, 72.4 dB | published-examples |
| `/imaging/shack-hartmann` | not compared yet | Light Sci. Appl. 15 (2026), doi 10.1038/s41377-026-02273-x, prints a range of 0.0142 rad; 0.0100 rad here, which keeps the whole spot in its cell. It is not counted, because the two ranges are defined differently and the wavelength is not printed | |
| `/imaging/signal-to-noise` | measurement | Kulas et al. 2012, read noise falls as 1/√N to about 16 reads | published-examples |
| `/imaging/simultaneous-multicolor` | not compared yet | | |
| `/imaging/speckle-imaging` | published calculation | Neurophotonics 12, 015006 (2025), 785 nm at f/8, 20.2 and 21.9 µm | published-examples |
| `/imaging/spectral-unmixing` | published calculation | MATLAB lsqnonneg example | imaging-fluorophores-unmixing |
| `/imaging/spinning-disk` | published calculation | Tanaami et al. 2002, 1 frame per ms | imaging-confocal |
| `/imaging/stimulated-raman-microscopy` | measurement | Sci. Adv. 12, eaec0523 (2026), 80 nm beads at NA 1.2, 323 ± 34 nm wide; 288 nm here | published-examples |
| `/imaging/stitching` | not compared yet | Checked by simulation: tiles placed 20 000 times from noisy offsets agree within 0.5 %. Chalfoun et al. 2017, Sci. Rep. 7, 4988, was read: the size of the stitched image is printed only in round numbers, and 51 584 × 69 054 pixels here against 50 000 × 70 000 tests only the arithmetic | |
| `/imaging/strehl-ratio` | published calculation | Palomar adaptive optics, exp(−σ²) | published-examples |
| `/imaging/structured-illumination` | measurement | J. Vis. Exp. 111, e53988 (2016), beads 89 nm wide at 488 nm; 85 to 87 nm here | published-examples |
| `/imaging/sum-frequency-microscopy` | not compared yet | | |
| `/imaging/super-resolution` | measurement | Opt. Express 16, 4154 (2008), 49 and 25 nm at 31 and 142 times saturation; 48 and 23 nm here | published-examples |
| `/imaging/telecentricity` | not compared yet | Rakhmanov et al. 2020, J. Phys. Conf. Ser. 1675, 012085, and Watanabe & Nayar 1997, IEEE Trans. Pattern Anal. Mach. Intell. 19, 1360, were read: neither prints the position of the entrance pupil | |
| `/imaging/third-harmonic-microscopy` | not compared yet | Biomed. Opt. Express 15, 4513 (2024) measured a gold bead at 1300 nm, 0.5 × 1.7 µm; 0.41 × 1.47 µm here. It is not counted: the image is 23 % wider and 16 % deeper | |
| `/imaging/three-photon-microscopy` | not compared yet | Nat. Commun. 10 (2019), doi 10.1038/s41467-018-08179-6, and Opt. Lett. 43, 1914 (2018), measured beads at 1300 nm: the axial width is 1.36 and 1.39 times the one here, the lateral one 1.13 times. It is not counted, because this page has an ideal focus and the share of the aberrations is not known | |
| `/imaging/tirf` | not compared yet | Fish 2022, Curr. Protoc. 2, e517, measured 164 nm on beads; 82.3 nm here. It is not counted: the calculated 82.8 and 107.7 nm in the paper are the same here, but come from the same formula | |
| `/imaging/two-photon-microscopy` | published calculation | Zipfel et al. 2003, 0.113 µm³ | imaging-multiphoton-focus |

## spectroscopy

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/spectroscopy/absorption-cross-section` | definition | absorption coefficient over number density | |
| `/spectroscopy/absorption-depth` | published calculation | Green 2008, silicon; published water values | spectroscopy-depths |
| `/spectroscopy/apodization-comparison` | published calculation | Harris 1978, Table I; Nuttall 1981 | spectroscopy-apodization-comparison |
| `/spectroscopy/blackbody` | published calculation | Incropera and DeWitt, blackbody functions | api-schemas |
| `/spectroscopy/cavity-ring-down` | measurement | Rempe et al. 1992, 8.2 µs; Hood et al. 2001; Anderson et al. | published-examples |
| `/spectroscopy/conc-mirror` | published calculation | HORIBA iHR320 and iHR550, 2.31 and 1.34 nm/mm at 500 nm; 2.48 and 1.45 here, for a grating in Littrow | published-examples |
| `/spectroscopy/dispersive-element` | measurement | Micromachines 9, 478 (2018), 250 lines/mm, a turn of ±4° for 800 to 1800 nm, 3.9 nm through a 50 µm slit; ±3.99° and 3.9 nm here | published-examples |
| `/spectroscopy/dual-comb-spectroscopy` | published calculation | Suh et al. 2016 | published-examples |
| `/spectroscopy/electron-spectroscopy` | published calculation | NIST SRD 71 example | spectroscopy-molecular |
| `/spectroscopy/etalon-fsr` | measurement | PIKE Application Note 0501, 6 fringes in a 0.0539 mm cell; Hood et al. 2001 | published-examples |
| `/spectroscopy/fluorescence-lifetime` | published calculation | Durrell et al. 2012, yield of 0.27 | published-examples |
| `/spectroscopy/fluorescence-quantum-yield` | definition | ratio of rates or of signals, by definition | |
| `/spectroscopy/fourier-transform` | published calculation | Harris 1978, Table I, scalloping loss | spectroscopy-ftir |
| `/spectroscopy/ftir-resolution` | published calculation | Herres and Gronholz, pp. 9–10; Griffiths and de Haseth | published-examples |
| `/spectroscopy/grating-efficiency` | published calculation | Proc. SPIE 5492 (2004), Bragg angles | published-examples |
| `/spectroscopy/infrared-spectroscopy` | published calculation | Bruker guide, p. 14, HCl and CO | published-examples |
| `/spectroscopy/jacquinot` | published calculation | Jacquinot 1954, J. Opt. Soc. Am. 44, 761, gain 3.4/β of an étalon over a grating at 30°; 3.45 here with the corrections printed there | published-examples |
| `/spectroscopy/lambert-beer-law` | definition | definition of absorbance | |
| `/spectroscopy/libs-analysis` | published calculation | RSC Adv. 10, 39553 (2020), McWhirter limit 8.85 × 10¹⁵ cm⁻³ at 10 000 K; 8.92 here | published-examples |
| `/spectroscopy/michelson-interferometer` | not compared yet | Sensors 16, 1611 (2016) measured 0.55 nm at 531.9 nm with 860 µm of path difference; 0.33 nm here. It is not counted: the paper has the same ideal value from the same formula, and its instrument is 1.7 times worse | |
| `/spectroscopy/microwave-spectroscopy` | published calculation | NIST and JPL, carbon monoxide lines | spectroscopy-molecular |
| `/spectroscopy/near-infrared` | published calculation | Segelstein 1981, water absorption | api-schemas |
| `/spectroscopy/optical-density` | definition | definition of optical density | |
| `/spectroscopy/optical-path-length` | definition | index times length | |
| `/spectroscopy/penetration-depth` | published calculation | J. Res. NIST 95, 549 (1990), silicon at 633 nm, 3105 per cm | published-examples |
| `/spectroscopy/phase-correction` | published calculation | Chase 1982, Appl. Spectrosc. 36, 240, synthetic spectrum: less than 0.18 % after several passes of Forman, 0.08 % here; for Mertz the size of the error agrees, 0.9 %, but not its shape | spectroscopy-ftir-phase-correction-demo |
| `/spectroscopy/pump-probe` | published calculation | Noh et al. 2025, Nat. Commun. 16, 2952, 0.19 and 3.8 photons absorbed per quantum dot; 0.19 and 3.79 here. The kinetics are not compared | published-examples |
| `/spectroscopy/raman-shift` | published calculation | 1576 cm⁻¹ is 887 nm with 1031.2 nm | published-examples |
| `/spectroscopy/spectral-calibration` | measurement | Liu & Hennelly 2022, Appl. Spectrosc. 76, 1283, residuals of twelve krypton lines: 0.57 nm for a straight line, 0.42 to 0.61 nm here for the two groove densities printed | published-examples |
| `/spectroscopy/spectral-deconvolution` | not compared yet | Caspar & Meyer 1983, J. Am. Chem. Soc. 105, 5583, was read: the band parameters were fitted to the same spectrum with a different intensity factor. With them the maximum is 16 078 cm⁻¹ here and 16 050 ± 50 measured, the width 3001 here and 2860 ± 100 measured. Gierschner et al. 2002, J. Chem. Phys. 116, 8596, was read: its spectrum has eight vibrations, this page has one | |
| `/spectroscopy/spectral-line-broadening` | published calculation | Libbrecht and Libbrecht 2006, 0.31 GHz | published-examples |
| `/spectroscopy/spectral-range` | measurement | Sci. Rep. 11, 1093 (2021), mercury lines 134 pixels apart; 139 here | published-examples |
| `/spectroscopy/spectral-resolution` | not compared yet | Sci. Rep. 9 (2019), doi 10.1038/s41598-019-46792-7, measured mercury lines 0.034 to 0.035 nm wide, 3.1 times the slit image given here. It is not counted, because the lines are spread over the pixels of the camera, which this page leaves out | |
| `/spectroscopy/stokes-shift` | definition | difference of two wavenumbers | |
| `/spectroscopy/stray-light` | published calculation | HardwareX 9, e00161 (2021), 0.1 % of stray light, absorbance 1 reads 0.9957 and 2 reads 1.959 | published-examples |
| `/spectroscopy/sum-frequency-gen` | published calculation | PNAS 121, e2402550121 (2024), 445 and 617 nm from 532 and 800 nm with 3700 cm⁻¹ | published-examples |
| `/spectroscopy/surface-enhanced-raman` | not compared yet | Mueller & Reich 2019, Front. Chem. 7, 470, calculate 2×10⁴ at a silver sphere with a measured resonance width; 2.7×10⁵ here. It is not counted, because this page uses bulk silver, which makes the resonance too sharp for so small a sphere | |
| `/spectroscopy/terahertz-spectroscopy` | measurement | Liebe et al. 1991, Table I, water at 100 and 264 GHz | spectroscopy-molecular |
| `/spectroscopy/time-resolved` | not compared yet | Checked by simulation: two million molecules followed one by one agree within 0.3 %. Gustafson & Lytle 1980, Appl. Spectrosc. 34 (2), and Isenberg & Dyson 1969, Biophys. J. 9, 1337, were read: both work out lifetimes from decay curves, here the lifetimes are inputs | |
| `/spectroscopy/two-dimensional` | published calculation | ACS Omega 11 (39) (2026), mixing angles of 31° and 11°; 31.7° and 11.5° here | published-examples |
| `/spectroscopy/wavenumber-converter` | published calculation | NIST CODATA 2022 | api-schemas |

## detectors

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/detectors/afterpulsing` | not compared yet | Checked by simulation: a counter followed avalanche by avalanche agrees within 1.6 %. In two cases where the page warns that its rate is no longer exact, the rate is 14 % higher and 6 % lower than the page says. Yan et al. 2012, Rev. Sci. Instrum. 83, 073105, and Cova et al. 1991, IEEE Electron Device Lett. 12, 685, were read: the first does not print the starting level, the second does not say which trap density belongs to which lifetime | |
| `/detectors/amplifier-noise` | measurement | Janesick, Photon Transfer (2007), example 5.2, noise of a camera from 18 to 15 800 DN; within 6 % here | published-examples |
| `/detectors/antiblooming` | not compared yet | | |
| `/detectors/avalanche-gain` | published calculation | Saleh and Teich, Fundamentals of Photonics (1991), example 17.5-2, excess noise factor of 11.8 at a gain of 100; 11.8 here. The gain against voltage is not compared | published-examples |
| `/detectors/back-illumination` | published calculation | Sony press release of 11 June 2008, +6 dB from twice the sensitivity; its further 2 dB of lower noise are not in the model | published-examples |
| `/detectors/bandwidth` | published calculation | Janesick, Photon Transfer (2007), example 11.2, reset noise of 0.16 mV on 0.16 pF; 0.161 mV here. The load resistor noise is not compared | published-examples |
| `/detectors/boxcar-integrator` | published calculation | Novak et al. 2020, Astrophys. J. 904, 131, appendix A, best width for a Gaussian in white noise: 1.2 times the FWHM with 84 % of the pulse, 1.19 and 83.9 % here | published-examples |
| `/detectors/capacitance` | published calculation | Sensors 25, 2841 (2025), 70 fF with 50 and 40 Ω, about 25 GHz | published-examples |
| `/detectors/ccd-vs-cmos` | measurement | Robbins & Hadwen 2003, IEEE Trans. Electron Devices 50, 1227, Fig. 7, excess noise of electron multiplication, F² of about 2.0 at gains of 10 and more; the four cameras are not compared | published-examples |
| `/detectors/channel-photomultiplier` | not compared yet | PerkinElmer data sheet DS-291 (2001) gives 20 pA of dark current at 10 counts per second and a gain of 10⁷; 16.0 pA here. It is not counted: the two are 20 % apart, and the typical values of the sheet are rounded | |
| `/detectors/cooling-benefit` | not compared yet | Greffe et al. 2021, arXiv:2112.01691, measured a silicon sensor whose dark current falls 84 times from 240 to 200 K; 414 times here. It is not counted, because the current of that sensor depends less on temperature than the single mechanism of this page | |
| `/detectors/cosmic-rays` | measurement | Nat. Commun. 16, 6428 (2025), silicon chip, one muon per 592 s; 1.03 here at the measured flux, 1.29 at the default | published-examples |
| `/detectors/dark-current` | not compared yet | Sensors 23, 9109 (2023) measured a CMOS sensor whose dark current doubles every 12.4 K; this page gives 8.3 K for generation current in silicon. It is not counted, because the doubling temperature is an input of the page and its guide value is a third lower | |
| `/detectors/dark-noise-temperature` | measurement | Smith et al. 2004, HgCdTe from 79 to 99 K | published-examples |
| `/detectors/detectivity` | published calculation | Biosensors 16, 658 (2026), 4.7×10⁹ Jones; 4.78 here | published-examples |
| `/detectors/electron-multiplying` | published calculation | Sci. Rep. 7, 1542 (2017), sCMOS ahead of an EMCCD above 7 photons per pixel | published-examples |
| `/detectors/em-gain` | published calculation | Biol. Bull. 231, 5 (2016), 30 e⁻ behind a gain of 100, 0.3 e⁻ | published-examples |
| `/detectors/excess-noise` | published calculation | Sensors 22, 924 (2022), Table 3, k from 0.04 to 0.5 | published-examples |
| `/detectors/flicker-noise` | not compared yet | Hooge et al. 1981, Rep. Prog. Phys. 44, 479, was read: it prints no measured corner frequency | |
| `/detectors/gain-bandwidth` | definition | product of gain and bandwidth | |
| `/detectors/gain-temperature` | not compared yet | Alimenti et al. 2024, Sensors 24, 8016, measured a silicon avalanche photodiode at a fixed bias: −1.9 %/°C at 25 °C and a gain of 143 at −20 °C; −1.5 %/°C and 189 here. It is not counted, because the gain law of this page is only a rough fit for silicon | |
| `/detectors/geiger-mode-avalanche` | measurement | Otte et al. 2017 (same dark-count law) | detectors-spad |
| `/detectors/ingaas-parameters` | published calculation | Hamamatsu SD-12, cut-off at 1.7 µm | published-examples |
| `/detectors/intensified-ccd` | not compared yet | Checked by simulation: exposures built up electron by electron agree within 1.1 %. Moran et al. 1997, Proc. SPIE 3173, 430, and Dussault & Hoess 2004, Proc. SPIE 5563, 195, were read: the measured noise factor of the first rises from about 4 to 67 as the gain falls, here it is an input that stays the same at every gain; the second calculates with the formula used here | |
| `/detectors/linear-mode-avalanche` | published calculation | Gray Cancer Institute note, p. 3 | published-examples |
| `/detectors/lockin-amplifier` | published calculation | SR830 manual | published-examples |
| `/detectors/microchannel-plate` | not compared yet | Wu et al., DOE/NV/25946--400, calculate a gain of 77 at 600 V and 1.2×10⁴ at 1000 V; 42 and 715 here with the usual constants. It is not counted, because the two agree only after both constants are fitted to those values | |
| `/detectors/modulation-transfer` | published calculation | Ultramicroscopy 109, 1126 (2009), 63.7 % at the Nyquist frequency, 49 % with charge spreading | published-examples |
| `/detectors/nep` | published calculation | Gray Cancer Institute note, p. 3 | published-examples |
| `/detectors/photodiode-speed` | not compared yet | Bowers & Burrus 1987, J. Lightwave Technol. 5, 1339, measured 12 GHz for 2.7 µm of GaInAs; 7.9 GHz here. It is not counted, because this page lets all carriers cross the full width at the speed of the slower kind | |
| `/detectors/photodiode-tia-noise` | published calculation | Gray Cancer Institute note, p. 3 | published-examples |
| `/detectors/photon-counting` | published calculation | Biomol. Detect. Quantif. 17 (2019), 22159 counts with 19.4309 s of dead time, factor 1.0165 | published-examples |
| `/detectors/photon-transfer` | published calculation | IEEE Nucl. Sci. Symp. (2010), 31,300 e⁻ and 71.5 e⁻, 52.8 dB | published-examples |
| `/detectors/pixel-crosstalk` | published calculation | Seib 1974, IEEE Trans. Electron Devices 21, 210, Table I, share collected; at 1.06 µm only with the absorption printed there | published-examples |
| `/detectors/pmt` | measurement | Tagg et al. 2005, noise factor 1.18; 1.18 here with the gain of its own first stage entered, 1.48 with equal stages | published-examples |
| `/detectors/quantum-efficiency` | published calculation | Green 2008; Green and Keevers 1995, silicon absorption | detectors-silicon-qe |
| `/detectors/readout-noise` | published calculation | Janesick, Photon Transfer (2007), example 11.4 and Fig. 11.4, noise floor at 10 to 50 °C; within 4 % here | published-examples |
| `/detectors/reset-noise` | published calculation | Sensors 17, 2704 (2017), 1.34 fF, 14 electrons; 14.7 here at 300 K | published-examples |
| `/detectors/responsivity` | published calculation | Hamamatsu SD-12 | published-examples |
| `/detectors/saturation` | published calculation | Sensors 18, 203 (2018), 40,000 e⁻ and 1.1 e⁻, 91 dB | published-examples |
| `/detectors/shot-noise` | published calculation | Willke et al. 1998, 50 mA | published-examples |
| `/detectors/si-vs-ingaas` | not compared yet | Hamamatsu data sheets KPIN1050E02 (S1223) and KIRD1121E11 (G12180-010A) give typical responsivities: silicon differs by 12 to 18 % at four wavelengths, InGaAs by 7 to 10 % at two. It is not counted, because this page has one fixed structure for each material and not these products | |
| `/detectors/silicon-photodiode` | not compared yet | Hamamatsu data sheet KPIN1052E12 (S3590), 10 × 10 mm and 0.3 mm deep, gives 40 pF at the terminals; 35.1 pF here. It is not counted, because this page has the junction alone, and the share of the edge and the package is not printed | |
| `/detectors/single-photon-counting-module` | published calculation | Excelitas SPCM-AQRH, correction of 1.02 at 1 Mc/s | detectors-spad |
| `/detectors/sndr` | definition | sum of noise and distortion powers, and bits from decibels | |
| `/detectors/spad` | measurement | Otte et al. 2017, dark counts double every 5.3 °C; 5.24 °C here | detectors-spad |
| `/detectors/spad-dead-time` | published calculation | Excelitas SPCM-AQRH (same dead-time law) | detectors-spad |
| `/detectors/spectral-response` | published calculation | Green 2008 (same silicon data) | detectors-silicon-qe |
| `/detectors/streak-camera` | measurement | UCRL-TR-208078 (2004), a 44 ps pulse read as 45, 54 and 93 ps; 45.4, 49.6 and 84.3 here | published-examples |
| `/detectors/temporal-noise` | published calculation | Janesick, Photon Transfer (2007), example 11.3, dark shot noise of 3.77 e⁻; 3.78 e⁻ here. The 1/f part is not compared | published-examples |
| `/detectors/thermal-noise` | published calculation | SR830 manual | published-examples |
| `/detectors/uniformity` | measurement | Sensors 18, 305 (2018), noise of 325 at 30 000 charges, 39 dB, and 32 dB measured; 327, 39.2 dB and 32.2 dB here | published-examples |
| `/detectors/vacuum-photodiode` | published calculation | Lerche et al. 2004, Proc. SPIE 5210, 1, space-charge limit of 0.59 and 0.43 A/cm² in a streak tube; 0.595 and 0.426 A/cm² here. Bandwidth and noise are not compared | published-examples |
| `/detectors/well-capacity` | published calculation | Chandler et al. 1990, Eq. 5 | published-examples |

## materials

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/materials/acousto-optic` | published calculation | Yariv 1973, eq. 94, 20 W/cm² | published-examples |
| `/materials/birefringent-crystals` | published calculation | Hecht, Table 8.1, quartz, calcite and rutile | polarization-uniaxial |
| `/materials/brillouin-scattering` | measurement | Li et al. 2017, 10.872 GHz; 11.15 GHz here | published-examples |
| `/materials/chromatic-dispersion` | published calculation | SCHOTT catalogue, N-BK7 | api-schemas |
| `/materials/color-centers` | published calculation | Doherty et al. 2013 | api-schemas |
| `/materials/crystal-properties` | measurement | quartz rotation, Lowry and Coode-Adams, 21.72 °/mm | materials-crystals |
| `/materials/damage-threshold` | measurement | Li et al. 2023, silicon, 24.84 J/cm² at 500 ns from 5.63 J/cm² at 26 ns; 24.69 here | published-examples |
| `/materials/diamond-optics` | measurement | Shi et al. 2021, 71 % through a window at 8–12 µm; 71.5 % here | published-examples |
| `/materials/electro-optic` | published calculation | Yariv 1973, eq. 73, GaAs half-wave voltage | published-examples |
| `/materials/heat-capacity` | measurement | Desai 1986, silicon from 200 to 1000 K; NIST-JANAF tables | materials-thermal-damage |
| `/materials/infrared-glass` | measurement | Rodney et al. 1958, As₂S₃; Rodney 1955, CsI | materials-windows |
| `/materials/magneto-optic` | measurement | Tran et al. 2024, fused silica, 310 ± 3 °/(T·m) | materials-field-effects |
| `/materials/nonlinear-crystals` | measurement | Miller et al. 1997, Opt. Lett. 22, 1834, 53 mm of periodically poled lithium niobate, 8.5 %/W; 8.3 here with the phase matching tuned, 6.6 at Δk = 0 | published-examples |
| `/materials/nonlinear-index` | published calculation | Dubietis et al. 2017, Table 1; Agrawal | api-schemas |
| `/materials/optical-glass-catalog` | published calculation | SCHOTT catalogue (same index data as the dispersion page) | api-schemas |
| `/materials/photoelastic` | measurement | Primak & Post 1959, J. Appl. Phys. 30, 779, Table III, silica at four wavelengths; 3 % low at 436 nm | published-examples |
| `/materials/photorefractive` | measurement | Klein & Valley 1985, J. Appl. Phys. 57, 4901, Fig. 3, barium titanate with the printed trap densities and coefficients | published-examples |
| `/materials/polymer-optics` | measurement | Sultanova et al., indices within ±0.001 | materials-polymer-optics |
| `/materials/radiation-damage` | measurement | Griscom et al. 1994, IEEE Trans. Nucl. Sci. 41, 523, Fig. 3a, fibre loss from 1 to 1000 Gy | published-examples |
| `/materials/raman-scattering` | measurement | Opt. Express 14, 11702 (2006), fused silica at 1064 nm, 0.9 ± 0.2 ×10⁻¹³ m/W; 0.94 here | published-examples |
| `/materials/rare-earth-absorption` | measurement | Le Gouët et al. 2020, holmium fibre, 425 ± 5 dB/m | materials-dopant-absorption |
| `/materials/semiconductor-bandgap` | measurement | Seshadri et al. 2006, InGaAs cut-off at 140 K | published-examples |
| `/materials/thermal-conductivity-optics` | measurement | Peterson and Yariv 1966, 11 ± 2 fringes for 33 °C | published-examples |
| `/materials/thermal-expansion` | published calculation | Swenson 1983, silicon at 298 and 450 K, 2.555 and 3.453 ×10⁻⁶/K; 2.553 and 3.427 here | published-examples |
| `/materials/transparency-range` | published calculation | Bruker guide, p. 8, index and reflection loss at 5 µm | published-examples |
| `/materials/two-photon-absorption` | measurement | Beyer et al. 2005; Bristow et al., silicon, 2.1 ± 0.4 cm/GW | published-examples |
| `/materials/x-ray-optics` | published calculation | CXRO index calculator | api-schemas |

## wave-optics

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/wave-optics/abcd-matrix` | definition | matrix product | |
| `/wave-optics/attosecond-pulse` | published calculation | Sci. Adv. 8, eadd7482 (2022), cutoff of about 129 eV | published-examples |
| `/wave-optics/bessel-beam` | published calculation | Neurophotonics 10, 035002 (2023), core radius 1.28 µm; 1.25 here | published-examples |
| `/wave-optics/cavity-dumped` | definition | pulse energy is stored energy times the dumped share | |
| `/wave-optics/cavity-mode-spacing` | published calculation | 7.32 m is 20.49 MHz | published-examples |
| `/wave-optics/chirped-pulse` | measurement | Appl. Opt. 58, 428 (2019), 111 fs stretched to 2.41 ps; 122 fs and 2.57 ps here, as in its own calculation | published-examples |
| `/wave-optics/difference-frequency` | measurement | Pu et al. 2007, KTP poling period of 46.1 µm; 45.0 µm here | published-examples |
| `/wave-optics/diffraction-integral` | published calculation | Hecht, Optics, 4th ed. (2002), p. 501, Table 10.2, intensity behind the middle of a slit; within 0.0003 here. The circular aperture is not compared | published-examples |
| `/wave-optics/diode-laser-resonator` | published calculation | Sci. Rep. 12, 5010 (2022), 1.99 mm cavity, facets of 0.346, mirror loss 5.33 cm⁻¹ | published-examples |
| `/wave-optics/dye-laser-resonator` | published calculation | Kogelnik et al. 1972, IEEE J. Quantum Electron. 8, 373, stable over 1.3 mm, waist 8.5 µm from the centre of curvature; 1.35 mm and 9.1 µm here. Tuccio & Strome 1972, Appl. Opt. 11, 64, waist changes by 2 × 10³ of itself per mm; 2.1 × 10³ here. Threshold and output are not compared | published-examples |
| `/wave-optics/filamentation` | measurement | Giuliano et al. 1972, 0.51 to 1.23 MW in sapphire | published-examples |
| `/wave-optics/four-wave-mixing` | not compared yet | Laser Photonics Rev. 9, 50 (2015) gives 20 dB of on-off gain from 500 m of fibre; 22.1 dB here. It is not counted: that is a gain of 100 against 162 | |
| `/wave-optics/free-electron-laser` | published calculation | Huang and Kim 2007, Table I; Xie 1995, Table 1 | wave-optics-pulsed |
| `/wave-optics/gas-laser-resonator` | published calculation | Akutsu et al. 2023, waist of 2.3887 mm | published-examples |
| `/wave-optics/gaussian-beam` | published calculation | RP Photonics, beam parameter product | api-schemas |
| `/wave-optics/gires-tournois` | published calculation | Kuhl & Heppner 1986, IEEE J. Quantum Electron. 22, 182, delay 3 to 36 fs; 2.9 to 38 fs here | published-examples |
| `/wave-optics/hermite-gaussian` | definition | definition of the mode shapes | |
| `/wave-optics/injection-locking` | published calculation | Sci. Adv. 11, eady8963 (2025), about 26 GHz; 26.5 here | published-examples |
| `/wave-optics/kerr-lens` | published calculation | Sensors 23, 9163 (2023), critical power 1.761 MW in water and 0.917 MW in ethanol at 800 nm | published-examples |
| `/wave-optics/m2-factor` | published calculation | Arbabi et al. 2015, 0.36° half angle | published-examples |
| `/wave-optics/mode-locked-laser` | published calculation | Electron. Lett. 28, 1480 (1992), 0.6 pJ in 0.33 ps | published-examples |
| `/wave-optics/mode-matching` | published calculation | Liu et al. 2023, Micromachines 14, 450, 77 mm lens 900 mm from the waist and 82.3 mm from the fibre; 77.6, 899.3 and 83.1 mm here | published-examples |
| `/wave-optics/optical-frequency-comb` | definition | line n is the offset plus n times the repetition rate | |
| `/wave-optics/optical-parametric-amplifier` | measurement | JAERI-Conf 2000-006 (2000), 18 mm of BBO at 320 MW/cm², gain 6600 ± 10 %; 6005 here | published-examples |
| `/wave-optics/optical-parametric-oscillator` | measurement | J. Opt. Soc. Am. B 12, 2102 (1995), threshold of 26 W measured and 23 W calculated; 24.3 W here | published-examples |
| `/wave-optics/optical-waveguide` | published calculation | Biosensors 14, 409 (2024), about 800 TE modes in a 200 µm slab | published-examples |
| `/wave-optics/q-switched-laser` | published calculation | Koechner, Solid-State Laser Engineering, 6th ed. (2006), p. 492, 100 mJ, coupler of 0.65, 11 ns and 9 MW; 100.9 mJ, 0.649, 10.8 ns and 9.3 MW here | published-examples |
| `/wave-optics/ring-cavity` | published calculation | Willke et al. 1998, 42 cm is 713 MHz | published-examples |
| `/wave-optics/self-phase-modulation` | not compared yet | Sci. Rep. 6, 39234 (2016) measured a GeSbS waveguide, 1.5π at about 83 W; 1.85π here. It is not counted, because the phase is read from the number of peaks and the length is printed only as “around 10 mm” | |
| `/wave-optics/slab-laser` | published calculation | Koechner, Solid-State Laser Engineering, 6th ed. (2006), p. 458, 25 K in a glass slab; 25 K here | published-examples |
| `/wave-optics/slow-light` | measurement | Poon et al. 2006, 110 to 140 ps in 12 rings | published-examples |
| `/wave-optics/solid-state-laser-resonator` | not compared yet | Koechner, Solid-State Laser Engineering, 6th ed. (2006), pp. 139 to 147, measured a diode-pumped Nd:YAG rod: threshold 5.8 mJ and 2.1 mJ out at 8.9 mJ; 4.0 and 2.7 mJ here. It is not counted, because the closer values at high pump energy (25.6 mJ from 53 mJ; 26.5 mJ here) rest on a beam overlap that the book fitted to the same measurement | |
| `/wave-optics/soliton` | published calculation | Tsang and Psaltis 2003, 67 W | published-examples |
| `/wave-optics/spatial-filter` | published calculation | OptoSigma, technical note on holders, pinholes of 24.2 and 26.7 µm at 632.8 nm and a loss of 0.03 %; the same here. About 15 % is lost at a pinhole the size of the spot; 13.5 % here | published-examples |
| `/wave-optics/sum-frequency` | published calculation | 792 nm with 1584 nm gives 528 nm | published-examples |
| `/wave-optics/supercontinuum` | published calculation | Dudley et al. 2006, 835 nm fibre case | wave-optics-solitons |
| `/wave-optics/thin-disk-laser` | not compared yet | Beil et al. 2010, Opt. Express 18, 20712, Contag et al. 1999, Quantum Electron. 29, 697, and Peters et al. 2007, Opt. Express 15, 7075, were read: the first and third show the cross-sections they need only as curves, the second does not print the loss inside the resonator. Jo et al. 2026, arXiv:2606.21798, was read: two Yb:YAG disks gave 197.6 and 195 W for 273 W of pump, 214.7 and 214.5 W here, 9 to 10 % more, and 23 to 32 % more near 63 W. It is not counted, because the cross-sections are printed for an ideally narrow pump line while the pump diode was about 1 nm wide, and the resonator loss is assumed | |

## polarization

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/polarization/birefringence` | published calculation | Hecht, Table 8.1 (same crystal data) | polarization-uniaxial |
| `/polarization/birefringence-imaging` | published calculation | Montarou & Gaylord 2004, Appl. Opt. 43, 6580, compensator of λ/10: minima at 107.03° and 162.97° for a sample of λ/18, and a largest sample of 0.91715 times the compensator | published-examples |
| `/polarization/birefringent-polarizer` | published calculation | Rev. Sci. Instrum. 93, 013501 (2022), α-BBO prism, about 20° between the beams; 20.1° here at 230 nm | published-examples |
| `/polarization/brewster-polarizer` | published calculation | OpenStax College Physics 2e, §27.8 | api-schemas |
| `/polarization/circular-dichroism` | definition | unit conversion between absorbance difference and ellipticity | |
| `/polarization/conoscopic` | measurement | Acta Cryst. B 74, 362 (2018), nollmotzite, 2V = 37 ± 1° measured and 34.6° from the indices; 34.6° here | published-examples |
| `/polarization/degree-polarization` | definition | ratio of Stokes parameters | |
| `/polarization/depolarization` | not compared yet | Wang et al. 1999, IEEE Photonics Technol. Lett. 11, 1449, and Mochizuki 1984, Appl. Opt. 23, 3284, were read: their depolarizers are made of fibre, this page has crystal plates | |
| `/polarization/dichroic-polarizer` | not compared yet | Gunning & Foschaar 1983, Appl. Opt. 22, 3229, was read: the absorption along the two axes is shown only as curves | |
| `/polarization/double-refraction` | published calculation | Sci. Rep. 4, 4825 (2014), calcite, 3 mm in 28.165 mm at 800 nm; 2.99 mm here | published-examples |
| `/polarization/fresnel-polarization` | measurement | Hanot et al. 2007, ZnSe rhomb, 88.8 ± 1.5° | published-examples |
| `/polarization/glans-prism` | published calculation | Heliyon 8, e11754 (2022), calcite at 795 nm, ordinary ray leaving at 86.92° for a tilt of 1.2° | published-examples |
| `/polarization/jones-calculus` | definition | matrix product | |
| `/polarization/jones-chain` | definition | matrix product | |
| `/polarization/liquid-crystal-polarizer` | published calculation | Sci. Rep. 8, 16869 (2018), 4.15 µm of 5CB at 458 nm, second Gooch-Tarry minimum, 2Δn·d/λ = 3.82 | published-examples |
| `/polarization/microscope-polarizer` | not compared yet | Inoué & Hyde 1957, J. Biophys. Biochem. Cytol. 3, 831, was read: it measures coated oil-immersion objectives, this page has uncoated flat surfaces in air. Shribak, Inoué & Oldenbourg 2002, Opt. Eng. 41, 943, was read: the lenses in its table are coated, and the uncoated plate is shown only as a curve | |
| `/polarization/mueller-matrix` | definition | matrix product | |
| `/polarization/mueller-polarimetry` | definition | matrix solved from the powers entered | |
| `/polarization/optical-activity` | published calculation | NIST SRM 17e, sugar solution | polarization-optical-activity |
| `/polarization/orthoconoscopic` | not compared yet | Sørensen 2013, Eur. J. Mineral. 25, 5, was read: its results are colour charts, without a table | |
| `/polarization/poincare-sphere` | definition | angles of a Stokes vector | |
| `/polarization/polarimetry` | definition | Stokes parameters from measured powers, by definition | |
| `/polarization/polarization-scrambling` | measurement | Heismann 1996, J. Lightwave Technol. 14, 1801, Fig. 6a, one stage with a sine drive | published-examples |
| `/polarization/polarizer-extinction` | definition | ratio of two transmissions | |
| `/polarization/polarizer-types` | published calculation | Thorlabs specification tables of the eight types, read again 2026-12-29; polarization efficiency of the film above 99 % | published-examples |
| `/polarization/polarizing-beamsplitter` | published calculation | Macleod, Thin-Film Optical Filters, 4th ed. (2010), pp. 427 and 429, glass of 1.55 and 1.66 at 45°, 1.6 % of p reflected by seven layers; 1.553, 1.655 and 1.5 % here | published-examples |
| `/polarization/polymer-polarizer` | measurement | US patent 4,591,512 (1986), table in columns 5 and 6, one sheet of three films, 38.2, 41.8 and 41.8 %; 38.3, 41.9 and 41.8 % here, from the readings of the same films in pairs | published-examples |
| `/polarization/retarder` | definition | retardance is path difference over wavelength | |
| `/polarization/retarder-types` | published calculation | ACS Nano 20 (40), 27221 (2026), quartz quarter-wave plate of 17.5 µm at 633 nm | published-examples |
| `/polarization/stokes` | definition | definition of the Stokes parameters | |
| `/polarization/waveplate-order` | published calculation | Hecht, Table 8.1 (same crystal data) | polarization-uniaxial |
| `/polarization/waveplate-thickness` | measurement | Bryan et al. 2010, sapphire plate, 3.05 mm | published-examples |
| `/polarization/wire-grid` | not compared yet | Nanoscale Adv. 5, 633 (2023) measured gold strips at 3.5 µm, extinction ratio 90; 111 here. It is not counted, because this page has no substrate, and the paper finds that the substrate changes the ratio several times | |

## free-space-comms

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/free-space-comms/acquisition-tracking` | published calculation | Li et al. 2011, Opt. Express 19, 2381, 98.9 % for a field of three standard deviations; scan time and tracking are not compared | published-examples |
| `/free-space-comms/adaptive-optics` | published calculation | Rodenburg et al. 2014, r₀ of 24.4 mm | published-examples |
| `/free-space-comms/aperture-averaging` | published calculation | arXiv:2607.12837, app. D.4 | fso-turbulence |
| `/free-space-comms/atmospheric-loss` | published calculation | Kim et al. 2001 (same visibility law) | api-schemas |
| `/free-space-comms/background-noise` | published calculation | Giggenbach 2022, Table 1 | api-schemas |
| `/free-space-comms/beam-wander` | published calculation | Andrews & Phillips 2005, ch. 6 example 4, 1.81 cm; the effect of diffraction against Churnside & Lataitis 1990, Fig. 3 | published-examples |
| `/free-space-comms/ber` | published calculation | Sci. Rep. 7, 2652 (2017), 21 photons in a one for 10⁻⁹; 20.03 here, before rounding up | published-examples |
| `/free-space-comms/bpsk-qpsk` | published calculation | Proakis and Salehi 2008; Ip et al. 2008, Table 1 | api-schemas |
| `/free-space-comms/channel-capacity` | published calculation | Smith et al. 2012, J. Lightwave Technol. 30, 110, five codes of rate 239/255: net coding gain and distance from capacity add up to 9.97 dB, 9.97 here | published-examples |
| `/free-space-comms/diversity-reception` | not compared yet | Lee & Chan 2004, IEEE J. Sel. Areas Commun. 22, 1896, was read: the outage probabilities are shown only as curves, and the turbulence behind the printed gain of more than 1 dB is not given. Navidpour et al. 2007, IEEE Trans. Wireless Commun. 6, 2813, was read: it gives average error rates as curves, this page the margin for an outage | |
| `/free-space-comms/eye-safety-fso` | published calculation | ANSI Z136.1-2007, example 40, 5 mW visible beam, 13.9 m; 14.1 m here. Only this visible case is compared, not 1550 nm | published-examples |
| `/free-space-comms/fade-probability` | published calculation | Rodenburg et al. 2014, log-amplitude variance 0.197 | published-examples |
| `/free-space-comms/fog-attenuation` | published calculation | Kim et al. 2001 | api-schemas |
| `/free-space-comms/geometric-loss` | published calculation | Report ITU-R F.2106-1 (2010), §5.1.2, 20.70 dB for 4 mrad over 271 m | published-examples |
| `/free-space-comms/lasercom-link` | published calculation | Sci. Rep. 14 (2024), uplink to a geostationary satellite, −43.94 dBm (−42.6 dBm measured); −44.03 here | published-examples |
| `/free-space-comms/link-budget` | published calculation | Giggenbach et al. 2023, Int. J. Satell. Commun. Netw. 41, 460, Table V, satellite downlink over 595 and 1065 km; 1.5 dB more here, without the shadow of the secondary mirror | published-examples |
| `/free-space-comms/optical-antenna` | published calculation | Klein and Degnan 1974 | fso-link-budget |
| `/free-space-comms/point-ahead` | published calculation | Carrasco-Casado and Mata-Calvo 2020 | api-schemas |
| `/free-space-comms/pointing-loss` | published calculation | Sci. Rep. 14 (2024), 8.4757 µrad of beam wander, 2.0726 dB; 2.067 here | published-examples |
| `/free-space-comms/quantum-key-distribution` | published calculation | Ma et al. 2005 | api-schemas |
| `/free-space-comms/rain-attenuation` | published calculation | ITU-R P.1814-1, Tables 4 and 5 | fso-precipitation |
| `/free-space-comms/receiver-fov` | not compared yet | Giggenbach 2022 is the source of the formula; its Table 2 gives 50 nW and this page 3.1 nW: it takes the solid angle as 4π sin² of the full angle, this page as π sin² of the half angle, which is 16 times less. Leeb 1989, Appl. Opt. 28, 3443, was read: its sunlight per mode tests only the brightness of the Sun, which is compared on the background noise page. Cai et al. 2024, Optica 11, 647, was read: the brightness of the sky is not given in the paper | |
| `/free-space-comms/scintillation` | published calculation | Rodenburg et al. 2014, log-amplitude variance 0.197 | published-examples |
| `/free-space-comms/security` | not compared yet | Endo et al. 2016, Opt. Express 24, 8940, was read: the offset of the beam from the two receivers is not printed, and the beam spreads more than the diffraction limit used here. Lopez-Martinez et al. 2015, IEEE Photonics J. 7 (2), was read: the results are shown only as curves | |
| `/free-space-comms/snow-attenuation` | not compared yet | Rahm et al. 2021, Opt. Eng. 60, 094102, measured visibility in dry snow: 1.35 km at 1.8 mm/h, the same here, but 1.8 km at 0.5 mm/h and 7.5 km here. It is not counted, because in light snow this page is 4 to 17 times too optimistic (see the note on the page) | |
| `/free-space-comms/wavelength-selection` | published calculation | Kim et al. 2001, Proc. SPIE 4214, 26, Table 4, loss at 1550 nm for eight visibilities; the ranking is not compared | published-examples |

## spatial-light-modulators

| Page | Status | Source or reason | Test file |
|---|---|---|---|
| `/spatial-light-modulators/dmd-diffraction` | published calculation | Brown et al. 2021, Table 1 | spatial-light-modulators-dmd-diffraction |
| `/spatial-light-modulators/dmd-holography` | published calculation | Goorden et al. 2014, Fig. 2; Gutiérrez-Cuevas and Popoff 2024 | spatial-light-modulators-dmd-holography |
| `/spatial-light-modulators/dmd-timing` | published calculation | Texas Instruments DLPS037H, Table 6-4 | api-schemas |
| `/spatial-light-modulators/lcos-beam-steering` | published calculation | Wang et al. 1998, 3.6° and 7.2° | published-examples |
