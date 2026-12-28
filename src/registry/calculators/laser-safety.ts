import type { CalculatorEntry } from "../types";

// Published ANSI Z136.1 calculations for an eye held still let the retinal thermal limit fall as t^-0.25 past 10 s, where
// ICNIRP's stays level (tests/published-examples.test.ts: Schwarz et al. 2016, Ramírez-Ramírez et al. 2026).
const STILL_EYE = " Beyond 10 s the retinal thermal limit assumes normal eye movement; for an eye held still at an instrument it is " +
  "lower (published ANSI Z136.1 calculations: for a small source about 1.8 times at 100 s and 5 times at 2 h).";

export const laserSafety: CalculatorEntry[] = [
  {
    slug: "ael-limits",
    title: "Accessible Emission Limits (AEL)",
    description: "IEC 60825-1:2014 accessible emission limits (AEL) of Classes 1, 2, 3R and 3B from 180 nm to 1 mm, for one emission or a CW laser over the class time base.",
    lede: "IEC 60825-1:2014 accessible emission limits of Classes 1, 2, 3R and 3B from 180 nm to 1 mm: for one emission of a given duration, and for a CW laser over the class time base.",
    tier: "textbook",
    modelNote: "AELs rebuilt from the limits they come from (ICNIRP 2013 from 400 nm, IEC's UV values over 1 mm), so within IEC's two-figure rounding; Classes 1 and 3R capped at the Class 3B AEL (IEC 60825-1:2014, Tables 3–7 at 1250–1400 nm, 5.3 f elsewhere), EU A11 skin AEL for Classes 1 and 3R (1×, the cautious reading) through the corneal stop per Schulmeister 2022 (A11 text not read). Not modelled: pulse trains, Class 1C, below 1 ns.",
    references: [
      {
        citation: "IEC 60825-1:2014. Safety of laser products – Part 1: Equipment classification and requirements. 4.3 e) (time bases), Tables 3–8 (AELs), Table 10 (measurement conditions).",
        url: "https://webstore.iec.ch/en/publication/3587",
      },
      {
        citation: "IEC 60825-1:1993+A1:1997+A2:2001. Tables 1–4 (AELs of Classes 1, 2, 3R and 3B) and Table 10: the UV and Class 3B values used here.",
      },
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2–5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Schulmeister, K. (2017). The new edition of the international laser product safety standard IEC 60825-1. White paper, Seibersdorf Laboratories. AELs from the MPEs; Class 3B cap at 1250–1400 nm.",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_iec-60825-1.pdf",
      },
      {
        citation: "Schulmeister, K. (2022). White Paper: The European Amendment A11:2021 to EN 60825-1. Seibersdorf Laboratories, v2c, §4: the skin AEL at 1250–1400 nm for Classes 1, 1M and 3R, through 1 mm to 0.35 s, 1.5 t^0.375 mm to 10 s, then 3.5 mm (the A11 text itself not read).",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_a11_to_en_60825-1.pdf",
      },
    ],
  },
  {
    slug: "ansi-iec-comparison",
    title: "Exposure Limit (MPE) vs Emission Limit (AEL)",
    description: "Eye MPE (ICNIRP 2013) against the Class 1 AEL (IEC 60825-1:2014) from 180 nm to 1 mm: where they agree, where they part, and how ANSI Z136.1 differs.",
    lede: "The eye exposure limit (MPE, ICNIRP 2013) against the Class 1 accessible emission limit (AEL, IEC 60825-1:2014) from 180 nm to 1 mm: where they agree, where they part, and how ANSI Z136.1 differs.",
    keywords: ["ANSI vs IEC", "MPE vs AEL", "ANSI IEC comparison"],
    tier: "textbook",
    modelNote: "MPE: least ICNIRP 2013 eye limit over its aperture. AEL: IEC 60825-1:2014 Class 1 rebuilt from it (IEC's own UV values, capped at the Class 3B AEL). ANSI Z136.1 values not computed (tables not public).",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2–5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "IEC 60825-1:2014. Safety of laser products – Part 1: Equipment classification and requirements. Tables 3–8 (AELs), Annex A (MPEs).",
        url: "https://webstore.iec.ch/en/publication/3587",
      },
      {
        citation: "Schulmeister, K. (2017). The new edition of the international laser product safety standard IEC 60825-1. White paper, Seibersdorf Laboratories. AELs from the MPEs; ANSI Z136.1-2014 differences.",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_iec-60825-1.pdf",
      },
    ],
  },
  {
    slug: "atmospheric-attenuation",
    title: "Atmospheric Attenuation",
    description: "Outdoor laser attenuation from Rayleigh scattering and visibility-based aerosol extinction (Beer-Lambert), molecular absorption left out: conservative for NOHD.",
    lede: "Beam attenuation along an outdoor path from Rayleigh scattering and visibility-based aerosol extinction (Beer-Lambert). Molecular absorption is left out, the conservative side for laser safety NOHD estimates.",
    tier: "textbook",
    modelNote: "Rayleigh plus an empirical aerosol law from the visibility, only a rough guide beyond 1.55 µm. Molecular absorption, rain and snow are not modelled, so transmission is overestimated (conservative for hazard distances).",
    references: [
      {
        citation: "Bucholtz A. (1995). Rayleigh-scattering calculations for the terrestrial atmosphere. Appl. Opt. 34, 2765. Rayleigh scattering of standard sea-level air, eqs. (2)–(4).",
        url: "https://doi.org/10.1364/ao.34.002765",
      },
      {
        citation: "Kim I. I., McArthur B., Korevaar E. (2001). Comparison of laser beam propagation at 785 nm and 1550 nm in fog and haze for optical wireless communications. Proc. SPIE 4214, 26–37. Visibility-based aerosol exponent q.",
        url: "https://doi.org/10.1117/12.417512",
      },
      {
        citation: "Peck E. R., Reeder K. (1972). Dispersion of Air. J. Opt. Soc. Am. 62, 958. Refractive index of standard air, fitted 0.23–1.69 µm.",
        url: "https://doi.org/10.1364/josa.62.000958",
      },
      {
        citation: "Hansen J. E., Travis L. D. (1974). Light scattering in planetary atmospheres. Space Sci. Rev. 16, 527–610. Cross-check of the Rayleigh coefficient (0.46 % difference).",
        url: "https://doi.org/10.1007/bf00168069",
      },
    ],
  },
  {
    slug: "aversion-response",
    title: "Aversion Response Time",
    description: "Retinal limit at the 0.25 s blink response and the power it allows into a 7 mm pupil, about 1 mW: the basis of Class 2. Visible beams only.",
    tier: "exact",
    modelNote: "ICNIRP retinal thermal limit 18 t^0.75 J/m² at t = 0.25 s, 400–700 nm only, and the power it allows through a 7 mm pupil: 0.98 mW, rounded to the 1 mW Class 2 limit. Not modelled: extended sources.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Table 5 (eye) and Table 8 (apertures).",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "IEC 60825-1:2014, Safety of laser products: the Class 2 AEL of 1 mW for 400–700 nm, with a 0.25 s time base.",
      },
    ],
  },
  {
    slug: "beam-diameter-conversion",
    title: "Beam Diameter Converter: 1/e², FWHM",
    heading: "Beam Diameter Conversion",
    description: "Convert a Gaussian laser beam diameter between 1/e², 1/e and FWHM and to the waist radius w₀, with the relative intensity at each level.",
    tier: "exact",
    modelNote: "TEM₀₀ round beam I = I₀ exp(−2r²/w²): d(1/e²) = 2w, d(1/e) = d(1/e²)/√2, FWHM = √(ln2/2) d(1/e²) = 0.5887 d(1/e²). Not modelled: elliptical or non-Gaussian beams, second-moment widths.",
    references: [
      {
        citation: "Saleh B. E. A., Teich M. C. (1991). Fundamentals of Photonics, ch. 3 (Beam Optics): Gaussian beam intensity and power. Wiley.",
        url: "https://doi.org/10.1002/0471213748",
      },
    ],
  },
  {
    slug: "beam-expander",
    title: "Beam Expander Safety",
    description: "Irradiance of a beam before and after an M× expander: it falls by M², while the divergence falls by M, so far from it the hazard distance grows.",
    tier: "exact",
    modelNote: "Irradiance 4P/(πd²) before and after an ideal M× expander, no losses; with the 1/e diameter d it is the Gaussian peak. Not modelled: aperture averaging and the far-field NOHD, which grows about M-fold.",
    references: [
      {
        citation: "Saleh B. E. A., Teich M. C. (1991). Fundamentals of Photonics, ch. 3 (Beam Optics): Gaussian beam intensity and power. Wiley.",
        url: "https://doi.org/10.1002/0471213748",
      },
    ],
  },
  {
    slug: "blue-light-hazard",
    title: "Blue Light Hazard",
    description: "B(λ)-weighted irradiance of a laser beam at 300–700 nm, the longest exposure within the ICNIRP blue-light limit, and the IEC 62471 risk group.",
    keywords: ["UV / Blue Light Hazard"],
    tier: "exact",
    modelNote: "Tabulated B(λ), small-source limits and IEC risk groups for a monochromatic beam; irradiance is the beam power over the 1/e² circle. Not modelled: extended sources, pulses and broadband spectra.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to incoherent visible and infrared radiation. Health Phys. 105(1), 74–96. Table 2 (B(λ)) and eqns 15–17 (small-source limits).",
        url: "https://doi.org/10.1097/hp.0b013e318289a611",
      },
      {
        citation: "IEC 62471:2006. Table 4.2 (B(λ) for 500–600 nm) and Table 6.1 (risk groups, small source).",
      },
    ],
  },
  {
    slug: "classification",
    title: "Laser Classification — IEC 60825-1:2014",
    description: "CW laser class under IEC 60825-1:2014 (1, 1M, 2, 2M, 3R, 3B or 4) from power, wavelength, beam diameter and divergence, with naked-eye and binocular conditions.",
    heading: "Laser Classification (IEC 60825-1:2014)",
    lede: "Class of a CW laser product from 180 nm to 1 mm: the accessible emission limits rebuilt from the eye limits, with the beam measured through the naked-eye and binocular stops.",
    keywords: ["laser class calculator", "IEC 60825-1 classification"],
    tier: "textbook",
    modelNote: "CW AELs rebuilt from ICNIRP 2013 (IEC's UV values) over each stop: 100 mm from the waist (Condition 3), telescope stop at 2 m (Condition 1, 302.5 nm – 4 µm); within IEC's rounding. Classes 1 and 3R capped at the Class 3B AEL (IEC 60825-1:2014, Tables 3–7 at 1250–1400 nm, 5.3 f elsewhere). Not modelled: pulses, scanning, Class 1C.",
    references: [
      {
        citation: "IEC 60825-1:2014. Safety of laser products – Part 1: Equipment classification and requirements. 4.3 (rules and time bases), 5.3 (classes), Tables 3–8 (AELs), Table 10 (measurement conditions), Annex B.3 (examples).",
        url: "https://webstore.iec.ch/en/publication/3587",
      },
      {
        citation: "IEC 60825-1:1993+A1:1997+A2:2001. Tables 1–4 (AELs of Classes 1, 2, 3R and 3B) and Table 10: the UV and Class 3B values used here.",
      },
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2–5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Schulmeister, K. (2017). The new edition of the international laser product safety standard IEC 60825-1. White paper, Seibersdorf Laboratories. Measurement conditions; Class 3B cap at 1250–1400 nm.",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_iec-60825-1.pdf",
      },
      {
        citation: "Schulmeister, K. (2022). White Paper: The European Amendment A11:2021 to EN 60825-1. Seibersdorf Laboratories, v2c, §4: the skin AEL at 1250–1400 nm for Classes 1, 1M and 3R, through 1 mm to 0.35 s, 1.5 t^0.375 mm to 10 s, then 3.5 mm (the A11 text itself not read).",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_a11_to_en_60825-1.pdf",
      },
    ],
  },
  {
    slug: "corneal-vs-retinal",
    title: "Corneal vs Retinal Limits",
    description: "Which part of the eye limits a laser exposure (180 nm–1 mm): largest safe power on ICNIRP 2013 retinal and corneal limits, image size, cornea-to-retina gain.",
    lede: "Which part of the eye limits a laser exposure from 180 nm to 1 mm: the largest safe power under the ICNIRP 2013 retinal and corneal limits, the retinal image size and the cornea-to-retina gain.",
    tier: "textbook",
    modelNote: "Limits: ICNIRP 2013, point source (exact). Retinal image: a 17 mm eye focusing a TEM₀₀ beam to 4λf/(πd), at least 25.5 µm (α_min); no absorption in the eye. Not covered: pulse trains, and the extra limit for instruments people look into for more than 100 s (ANSI Z136.1-2014, 8.3.3)." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2, 3, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Sliney, D. H. & Wolbarsht, M. L. (1980). Safety with Lasers and Other Optical Sources. Plenum, New York. The 17 mm reduced eye.",
        url: "https://doi.org/10.1007/978-1-4899-3596-0",
      },
    ],
  },
  {
    slug: "diffuse-reflection",
    title: "Diffuse Reflection Hazard",
    description: "Eye hazard of a laser spot on a matte (Lambertian) surface: corneal irradiance, extended-source limit, diffuse hazard distance and OD on the ICNIRP 2013 limits.",
    lede: "Eye hazard of viewing a laser spot on a matte (Lambertian) surface: corneal irradiance, extended-source limit, diffuse hazard distance and OD, on the ICNIRP 2013 limits.",
    tier: "textbook",
    modelNote: "Lambertian Gaussian spot: exact on-axis irradiance ρP/(πr²) · x(1 − x eˣE₁(x)), x = 8r²/d², tending to ρP/(πr²) far off; an extended source of α = d₆₃/r with ICNIRP 2013 C_E (open field of view, eqn 5), the retinal limits assessed no nearer than 10 cm (the eye's near point, ICNIRP p. 275); one exposure up to t. Errs high for blue light from spots over 11 mrad.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Table 2 and eqn 5 (C_E), Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "IEC 60825-1:2014, Safety of laser products – Part 1. Clause 3.10: angular subtense from the 63 % (1/e) diameter.",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eqs B50–B54 (NOHD), B65 and B77 (diffuse reflection), B98 (optical density).",
      },
    ],
  },
  {
    slug: "diode-laser-safety",
    title: "Diode Laser Safety Calculator",
    description: "NOHD and eyewear OD for a diode laser beam with different slow- and fast-axis divergence (1/e² or FWHM), on the ICNIRP 2013 eye limits.",
    tier: "textbook",
    modelNote: "Elliptical beam as the round beam of equal peak irradiance (√(d_x d_y)), each axis √(a² + (rφ)²); ICNIRP 2013 point-source eye limits averaged over each aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c), one exposure up to t. Not modelled: extended-source bars, pulses.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eqs B50–B54 (NOHD), B65 and B77 (diffuse reflection), B98 (optical density).",
      },
      {
        citation: "IEC TR 60825-14:2004, Safety of laser products – Part 14: A user's guide. Hazard distances and protective eyewear.",
      },
    ],
  },
  {
    slug: "enclosure-class",
    title: "Enclosure Classification",
    description: "Class of a product enclosing a stronger laser, from the beam through an opening and its window (IEC 60825-1:2014), and the OD the opening needs for Class 1.",
    lede: "Class of a product that encloses a stronger laser, from the beam escaping through an opening and the window over it (IEC 60825-1:2014), and the optical density the opening needs for Class 1.",
    tier: "textbook",
    modelNote: "Accessible emission: the centred Gaussian's share through the opening × 10^−OD, in a beam no wider than the opening, classed with the IEC 60825-1:2014 CW AELs (classification page). Not modelled: scattered leakage, several openings, pulses, guard damage.",
    references: [
      {
        citation: "IEC 60825-1:2014. Safety of laser products – Part 1: Equipment classification and requirements. Protective housing, accessible emission, Tables 3–8 (AELs).",
        url: "https://webstore.iec.ch/en/publication/3587",
      },
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2–5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "IEC 60825-4:2006+A1:2008+A2:2011. Safety of laser products – Part 4: Laser guards.",
      },
    ],
  },
  {
    slug: "exposure-duration",
    title: "Maximum Safe Exposure Duration",
    description: "Calculate the maximum safe exposure time for a CW laser beam based on MPE limits.",
    keywords: ["Maximum Exposure Duration"],
    tier: "exact",
    modelNote: "ICNIRP point-source eye limits (180 nm – 1 mm, 1 ns – 30 ks) for a CW round TEM₀₀ beam centred on the averaging aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c). Not modelled: extended sources, pulses." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 3, 5, 7 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "EU Directive 2006/25/EC, Annex II, Table 2.3. Cross-check of the UV exposure limits from 10 s.",
      },
    ],
  },
  {
    slug: "extended-source",
    title: "Extended Source Correction (C_E)",
    description: "ICNIRP 2013 extended-source factor C_E (C₆ in IEC 60825-1), α_max and T₂, and the retinal thermal limit of a source over 1.5 mrad against a point source.",
    lede: "ICNIRP 2013 extended-source correction C_E (C₆ in IEC 60825-1), α_max and T₂, and the retinal thermal limit of a source larger than 1.5 mrad against a point source.",
    keywords: ["Extended Source Correction (C₆)"],
    tier: "exact",
    modelNote: "ICNIRP 2013 C_E with γ = α_max, the time-dependent α_max and T₂, on the retinal thermal limit (400–1400 nm). Not modelled: the photochemical field of view and the radiance limits." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2, 3, 4 and 5.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "eye-safe-wavelength",
    title: "Eye-Safe Wavelength",
    description: "Largest pulse energy within the ICNIRP 2013 eye limits across the spectrum for your pulse width, rate and beam: why 1.4–2.6 µm lasers are called eye-safe.",
    lede: "Largest energy per pulse within the ICNIRP 2013 eye limits across the spectrum for your pulse width, repetition rate and beam: why 1.4–2.6 µm lasers are called eye-safe, and how a pulse train narrows the margin.",
    heading: "Eye-Safe Wavelength Region",
    tier: "exact",
    modelNote: "ICNIRP 2013 point-source eye limits with the repetitive-pulse rules (single pulse, pulse groups, C_P) and the sub-ns rows; round Gaussian beam averaged over each aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c).",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 3, 5 and 8; repetitive pulse exposures (p. 287).",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "fiber-laser-safety",
    title: "Fiber Laser Safety Calculator",
    description: "Output power, NOHD and eyewear OD of a bare fiber end (single-mode or multimode), on the ICNIRP 2013 eye limits.",
    tier: "textbook",
    modelNote: "Fiber end as a Gaussian waist: single-mode diffracts at λ/(πw₀), multimode falls to 5 % of its peak at the NA (IEC 60825-1); ICNIRP 2013 eye limits averaged over each aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c), one exposure up to t. Real multimode profiles aren't Gaussian. If the NA is quoted at 1/e² instead, the distance is about 1.22 times too long.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eqs B50–B54 (NOHD), B65 and B77 (diffuse reflection), B98 (optical density).",
      },
      {
        citation: "IEC TR 60825-14:2004, Safety of laser products – Part 14: A user's guide. Hazard distances and protective eyewear.",
      },
      {
        citation: "IEC 60825-1, edition 1.2 (2001), Safety of laser products – Part 1. Annex A.6: numerical aperture at 5 % of the peak, beam widths of multimode and single-mode fibres. Replaced by the 2014 edition; its limits are not used here.",
      },
    ],
  },
  {
    slug: "green-laser-pointer",
    title: "Green Laser Pointer Safety",
    description: "Laser pointer class (IEC 60825-1:2014), NOHD on the ICNIRP 2013 limits, and dazzle distances for flash-blindness, glare and distraction (ICAO levels).",
    lede: "Class, NOHD and dazzle distances of a laser pointer: its IEC 60825-1:2014 class, the nominal ocular hazard distance on the ICNIRP 2013 limits, and how far it causes flash-blindness, glare and distraction (ICAO levels).",
    tier: "textbook",
    modelNote: "Class: IEC 60825-1:2014 CW AELs. NOHD: ICNIRP 2013, 0.25 s if visible (else 10 s), beam √(d² + (rφ)²). Dazzle: peak irradiance vs the ICAO levels, not weighted by eye sensitivity. Not modelled: IR leakage, atmosphere.",
    references: [
      {
        citation: "IEC 60825-1:2014. Safety of laser products – Part 1: Equipment classification and requirements. Tables 3–8 (AELs), Table 10 (measurement conditions).",
        url: "https://webstore.iec.ch/en/publication/3587",
      },
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ICAO (2003). Doc 9815, Manual on Laser Emitters and Flight Safety; Annex 11. Laser-beam free (50 nW/cm²), critical (5 µW/cm²) and sensitive (100 µW/cm²) flight zones.",
      },
    ],
  },
  {
    slug: "industrial-laser-safety",
    title: "Industrial Laser Safety Calculator",
    description: "Direct-beam NOHD, diffuse-reflection hazard distance and eyewear OD for industrial cutting and welding lasers, on the ICNIRP 2013 eye limits.",
    tier: "textbook",
    modelNote: "Direct-beam NOHD (beam √(a² + (rφ)²)) and Lambertian diffuse reflection (extended source, ICNIRP C_E with an open field of view) on the ICNIRP 2013 eye limits, one exposure up to t. Not checked: filter damage, plume.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Table 2 and eqn 5 (C_E), Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eqs B50–B54 (NOHD), B65 and B77 (diffuse reflection), B98 (optical density).",
      },
      {
        citation: "IEC TR 60825-14:2004, Safety of laser products – Part 14: A user's guide. Hazard distances and protective eyewear.",
      },
    ],
  },
  {
    slug: "infrared-hazard",
    title: "Infrared and Corneal Eye Limits",
    description: "ICNIRP 2013 eye exposure limits from 180 nm to 1 mm: corneal, anterior-eye and retinal limits with their apertures, and the largest safe power for a time.",
    lede: "ICNIRP 2013 eye exposure limits at any wavelength from 180 nm to 1 mm: corneal, anterior-eye and retinal limits with their apertures, and the largest safe power for an exposure time.",
    keywords: ["Corneal Exposure Limits", "IR Corneal Exposure", "Infrared Thermal Limits", "Infrared Hazard Calculator"],
    tier: "exact",
    modelNote: "ICNIRP 2013 point-source eye limits (180 nm – 1 mm, 1 ns – 30 ks) for a round TEM₀₀ beam centred on each averaging aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c). Not modelled: pulse trains, extended sources." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 3, 5, 7 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "interlock-design",
    title: "Laser Interlock Timing",
    description: "Does a laser guard's interlock stop the beam before an eye exceeds the ICNIRP 2013 limits? Reach time, longest stopping time and shortest guard distance.",
    lede: "Interlock stopping time against the time to reach the beam (ISO 13855 approach speeds) and the time the beam takes to exceed the eye limits.",
    keywords: ["Interlock Time Calculation", "laser interlock response time", "safety distance ISO 13855"],
    tier: "textbook",
    modelNote: "Eye in the beam for T − S/K (ISO 13855 approach model, no intrusion allowance), held against the time the stationary beam takes to exceed the ICNIRP 2013 eye limits. Not modelled: reflections, skin, reliability.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ISO 13855:2010. Safety of machinery – Positioning of safeguards with respect to the approach speeds of parts of the human body. Minimum distance S = K·T + C.",
      },
    ],
  },
  {
    slug: "lidar-safety",
    title: "LiDAR Laser Safety Calculator",
    description: "Eye safety of a 905 or 1550 nm lidar beam, stationary or scanned, on the ICNIRP 2013 limits: repetitive-pulse rule, NOHD, exposure at a distance, eyewear OD.",
    lede: "Eye safety of a lidar beam (905 or 1550 nm), stationary or scanned across the eye, on the ICNIRP 2013 limits: the repetitive-pulse rule that binds, NOHD, exposure at a viewing distance and eyewear OD.",
    tier: "textbook",
    modelNote: "ICNIRP 2013 repetitive-pulse rules on the eye limits; round Gaussian beam widening as √(a² + (rφ)²), averaged over each aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c). Stationary beam (the worst case, a scanner failure), or scanned: the pulses within a pass (centred), each pass as one pulse of the average power times a worst-phase bound, and C_P over the pulses within T₂ whose 1/e² beam overlaps the pupil; never below the stationary beam's limit; eye on the scan line's centre with a still retinal image. Conservative by 1.0–1.6× against a sum over every window of the pulse energies (up to 2×; more for a narrow beam on the cornea). Not modelled: several beams or raster lines, turning points.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Repetitive pulse exposures (p. 287), Tables 4, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Schulmeister, K. (2025). Extended source AEL analysis of scanned laser emission for IEC 60825-1. White paper, Ed. 2, Seibersdorf Laboratories. Pulse per pass, pass duration and energy (4.2.5, 6.2.3).",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_scanned-laser-emission.pdf",
      },
    ],
  },
  {
    slug: "medical-laser-safety",
    title: "Medical Laser Safety Calculator",
    description: "Surgical laser with a focusing handpiece: NOHD beyond the focus and eyewear OD (ICNIRP 2013), spot power density, fluence and thermal relaxation time.",
    lede: "Surgical laser with a focusing handpiece: NOHD beyond the focus and eyewear OD on the ICNIRP 2013 eye limits, with the spot's power density, fluence and the target's thermal relaxation time.",
    tier: "textbook",
    modelNote: "Lens-on-laser beam spreading at b₀/f from the focus; ICNIRP 2013 point-source eye limits over each aperture, exposures up to t; focus under 1 mm and 0.35 s by its peak (Table 5 note c); TRT: a Gaussian centre temperature (1/e diameter d) halves, A&P d²/(16κ) for a vessel, sphere and layer by the same rule. Not modelled: bare fibres, pulses, skin.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eq. B78 (lens-on-laser hazard distance); ANSI Z136.3-2018, Safe Use of Lasers in Health Care.",
      },
      {
        citation: "Anderson, R. R. & Parrish, J. A. (1983). Selective photothermolysis: precise microsurgery by selective absorption of pulsed radiation. Science 220, 524–527.",
        url: "https://doi.org/10.1126/science.6836297",
      },
      {
        citation: "Patil U. A. (2023). Application of Lasers in Vascular Anomalies. Indian J. Plast. Surg. 56, 395. Table 1: relaxation times of vessels of 10 to 300 µm.",
        url: "https://doi.org/10.1055/s-0043-1775871",
      },
    ],
  },
  {
    slug: "mpe",
    title: "Maximum Permissible Exposure (MPE)",
    description: "Maximum permissible exposure (MPE) of the eye, 180 nm–1 mm, 1 ns–30 000 s, on the ICNIRP 2013 limits: radiant exposure, irradiance, power in each aperture.",
    lede: "Every eye exposure limit in force at a wavelength and exposure time, with the aperture it is averaged over. The lowest is the MPE.",
    keywords: ["maximum permissible exposure"],
    priority: 92,
    tier: "exact",
    modelNote: "ICNIRP 2013 point-source eye limits (180 nm – 1 mm, 1 ns – 30 ks) and their apertures, for one exposure of duration t; the power fills the aperture (a beam under 1 mm (1/e) on the cornea below 0.35 s is held to its peak, ICNIRP Table 5 note c). Not modelled: pulse trains, extended sources, skin." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 3, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "EU Directive 2006/25/EC, Annex II, Table 2.3. Cross-check of the UV exposure limits from 10 s.",
      },
    ],
  },
  {
    slug: "multiple-wavelength",
    title: "Multi-Wavelength Laser MPE Calculator",
    heading: "Multiple Wavelength MPE",
    description: "Eye MPE for a laser with several wavelengths on the ICNIRP 2013 limits: lines absorbed in the same tissue add; retina and cornea count separately.",
    lede: "Eye exposure to a beam with several wavelengths on the ICNIRP 2013 limits: lines absorbed in the same tissue add, while the retina and the cornea count independently.",
    tier: "exact",
    modelNote: "ICNIRP 2013 eye limits per line (point source, averaged over each aperture or, under 1 mm (1/e) on the cornea below 0.35 s, the peak (Table 5 note c), exposures up to t); shares add per tissue (retina; cornea and lens) as on p. 279. Not modelled: skin, pulses, lines of different beam size." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. p. 279 (multiple wavelengths), Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "nohd",
    title: "Nominal Ocular Hazard Distance (NOHD)",
    description: "Nominal ocular hazard distance (NOHD) of a direct laser beam from 180 nm to 1 mm on the ICNIRP 2013 eye limits, with Gaussian or linear beam spread.",
    lede: "Distance beyond which a direct beam is within every eye exposure limit for an exposure of up to t, from the beam's power, diameter and divergence.",
    keywords: ["nominal ocular hazard distance", "Beam Divergence Hazards", "Safe Viewing Distance"],
    priority: 90,
    tier: "exact",
    modelNote: "ICNIRP 2013 eye limits (180 nm – 1 mm, one exposure up to t) for a Gaussian beam averaged over each limit's aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c), spreading as a + rφ or √(a² + (rφ)²). Not modelled: atmosphere, optical aids, pulse trains.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eqs B50–B54 (NOHD), B65 and B77 (diffuse reflection), B98 (optical density).",
      },
      {
        citation: "IEC TR 60825-14:2004, Safety of laser products – Part 14: A user's guide. Hazard distances and protective eyewear.",
      },
      {
        citation: "IEC 60825-1, edition 1.2 (2001), Safety of laser products – Part 1. Annex A.5: range equation and worked examples. Replaced by the 2014 edition; its limits are not used here.",
      },
    ],
  },
  {
    slug: "od-requirements",
    title: "Optical Density from a Known Exposure Limit",
    description: "Optical density a filter needs to bring a Gaussian laser beam within an exposure limit you supply, averaged over its aperture, with an optional safety factor.",
    lede: "For when you already have the exposure limit: the beam's irradiance over its aperture, the target and the optical density that reaches it.",
    priority: 86,
    tier: "exact",
    modelNote: "OD = log₁₀(E/E_limit) for an irradiance limit you supply; E is a round Gaussian beam averaged over the aperture you enter (7 mm by default). No wavelength, time or pulse logic is applied.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Table 8 (apertures).",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eq. B98 (optical density).",
      },
    ],
  },
  {
    slug: "optical-density",
    title: "Laser Eyewear Optical Density",
    description: "Laser eyewear optical density (OD) for a CW beam from 180 nm to 1 mm on the ICNIRP 2013 limits, averaged over each aperture, with an optional safety factor.",
    lede: "Filter OD that keeps a CW beam within every eye exposure limit for exposures up to t, from its power, wavelength and diameter.",
    keywords: ["laser eyewear", "od calculator"],
    priority: 88,
    tier: "exact",
    modelNote: "ICNIRP 2013 eye limits (180 nm – 1 mm, exposures up to t) for a round Gaussian beam averaged over each limit's aperture (its peak if under 1 mm (1/e) on the cornea below 0.35 s, ICNIRP Table 5 note c); OD = log₁₀(P/P_max). Not modelled: pulses, EN 207 scale numbers, filter damage.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ANSI Z136.1-2007, American National Standard for Safe Use of Lasers. Appendix B: Eq. B98 (optical density).",
      },
      {
        citation: "EN 207:2017. Personal eye-protection equipment – Filters and eye-protectors against laser radiation (laser eye-protectors).",
      },
    ],
  },
  {
    slug: "peak-power",
    title: "Peak Power Calculator",
    description: "Pulse energy, duration and peak power of a pulsed laser from average power, repetition rate and duty cycle, for rectangular, Gaussian and sech² pulses.",
    tier: "exact",
    modelNote: "E = P/f, τ = D/f and P_peak = P/D for rectangular pulses; Gaussian and sech² pulses of the same FWHM peak at 0.939 and 0.881 E/τ. Not modelled: pulse pedestals or an MPE comparison.",
    references: [
      {
        citation: "Diels J.-C., Rudolph W. (2006). Ultrashort Laser Pulse Phenomena, 2nd ed., ch. 1 (Fundamentals): pulse shapes and their FWHM. Academic Press.",
        url: "https://doi.org/10.1016/b978-012215493-5/50002-1",
      },
    ],
  },
  {
    slug: "power-density",
    title: "Power Density Calculator",
    description: "Peak and average irradiance of a Gaussian beam from power and 1/e² diameter, with the beam area and the radial intensity profile.",
    tier: "exact",
    modelNote: "Closed forms for a round beam: Gaussian peak 2P/(πw²) = 8P/(πd²), mean over the 1/e² disc P/(πw²), top-hat P/A. Not modelled: aperture averaging for an MPE, clipping, non-Gaussian profiles.",
    references: [
      {
        citation: "Saleh B. E. A., Teich M. C. (1991). Fundamentals of Photonics, ch. 3 (Beam Optics): Gaussian beam intensity and power. Wiley.",
        url: "https://doi.org/10.1002/0471213748",
      },
    ],
  },
  {
    slug: "pulsed-mpe",
    title: "Pulsed Laser MPE",
    description: "Pulsed laser MPE: largest energy per pulse within the ICNIRP 2013 eye limits by the single-pulse, average-power and C_P = N^−0.25 rules, 100 fs to CW-like.",
    lede: "Eye exposure limit of a pulse train, 180 nm to 1 mm: the three repetitive-pulse rules, which one binds, and the eyewear OD needed.",
    keywords: ["Multiple Pulse Correction", "PRF Correction Factor", "repetitive pulse MPE", "C_P correction factor"],
    tier: "exact",
    modelNote: "ICNIRP 2013 repetitive-pulse rules 1–3 (C_P with T_i grouping) on the eye limits, sub-ns rows included; regular train, round Gaussian beam over each aperture. Not modelled: bursts, scanning, skin." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Repetitive pulse exposures (p. 287), Tables 4, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Schulmeister, K. (2017). The new edition of the international laser product safety standard IEC 60825-1. White paper, Seibersdorf Laboratories. Multiple pulses, C₅ and pulse groups.",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_iec-60825-1.pdf",
      },
    ],
  },
  {
    slug: "research-lab-safety",
    title: "Research Lab Laser Safety Calculator",
    description: "Lab CW laser: class (IEC 60825-1:2014), NOHD, eyewear OD and diffuse-reflection hazard on the ICNIRP 2013 limits, and if the beam is hazardous at the walls.",
    lede: "Class, NOHD, eyewear OD and diffuse-reflection hazard of a CW laser in a lab, and whether the direct beam is still hazardous at the walls (IEC 60825-1:2014 class, ICNIRP 2013 eye limits).",
    tier: "textbook",
    modelNote: "Class: IEC 60825-1:2014 CW AELs. NOHD (beam √(d² + (rφ)²)), eyewear OD and white-wall diffuse reflection on the ICNIRP 2013 eye limits for the exposure time. Not modelled: pulses, specular paths, skin, several beams.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2–5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "IEC 60825-1:2014. Safety of laser products – Part 1: Equipment classification and requirements. Tables 3–8 (AELs).",
        url: "https://webstore.iec.ch/en/publication/3587",
      },
      {
        citation: "IEC TR 60825-14:2004, Safety of laser products – Part 14: A user's guide. Hazard distances, protective eyewear, controls.",
      },
    ],
  },
  {
    slug: "retinal-hazard",
    title: "Retinal Hazard Calculator",
    description: "Retinal image size and irradiance of a directly viewed laser beam from its wavelength, power, diameter and the pupil, against the ICNIRP 2013 retinal limits.",
    lede: "Retinal image size and irradiance of a laser beam viewed directly, from its wavelength, power, diameter and the pupil, compared with the ICNIRP 2013 retinal limits.",
    tier: "textbook",
    modelNote: "A 17 mm eye focusing a TEM₀₀ beam to 4λf/(πd), at least 25.5 µm (α_min); retinal irradiance before absorption. Limits: ICNIRP 2013 retinal and anterior-segment, point source, 400–1400 nm." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2, 3, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Sliney, D. H. & Wolbarsht, M. L. (1980). Safety with Lasers and Other Optical Sources. Plenum, New York. The 17 mm reduced eye.",
        url: "https://doi.org/10.1007/978-1-4899-3596-0",
      },
    ],
  },
  {
    slug: "retinal-image-size",
    title: "Retinal Image Size",
    description: "Apparent source of a laser beam: retinal image diameter and angular subtense α, eye accommodated from 100 mm to infinity, for any waist and beam quality M².",
    lede: "Apparent source of a laser beam: retinal image diameter and angular subtense α with the eye accommodating from 100 mm to infinity, for any waist size and beam quality M².",
    tier: "textbook",
    modelNote: "Embedded-Gaussian beam (M²) from its waist; 17 mm air-equivalent eye accommodating 0–10 D; 7 mm pupil diffraction; α from the 63 % image diameter. Not modelled: aberrations of the eye, beams converging behind it.",
    references: [
      {
        citation: "IEC 60825-1:2014, Safety of laser products – Part 1. Definitions of the apparent source and the angular subtense (63 % energy diameter); accommodation from 100 mm to infinity.",
      },
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Table 2 (α_min, α_max, C_E).",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "ISO 11146-1:2021, Lasers and laser-related equipment – Test methods for laser beam widths, divergence angles and beam propagation ratios (M²).",
      },
    ],
  },
  {
    slug: "scanning-mpe",
    title: "Scanned Beam MPE",
    description: "Eye safety of a CW beam scanned across the eye (ICNIRP 2013): pupil passes as pulses, repetitive-pulse rule, gain vs a static beam, scan-failure safeguard time.",
    lede: "Largest power of a scanned laser beam within the eye limits, 180 nm to 1 mm, and how soon a stopped beam exceeds them.",
    keywords: ["Scan Failure Analysis", "scanning laser MPE", "scanned laser eye safety", "scan failure safeguard"],
    tier: "textbook",
    modelNote: "Each pass over the 7 mm (retina) or 1–3.5 mm (cornea) aperture is a pulse of half-power duration under ICNIRP rules 1–3; still retinal image, eye on the scan centre. Not modelled: turning points, raster, pulsed lasers.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Repetitive pulse exposures (p. 287), Tables 4, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
      {
        citation: "Schulmeister, K. (2025). Extended source AEL analysis of scanned laser emission for IEC 60825-1. White paper, Ed. 2, Seibersdorf Laboratories. Pulse per pass, pass duration and energy (4.2.5, 6.2.3).",
        url: "https://www.seibersdorf-laboratories.at/fileadmin/user_upload/docs/le/las/publ/whitepaper_scanned-laser-emission.pdf",
      },
    ],
  },
  {
    slug: "skin-mpe",
    title: "Skin MPE and Hazard Calculator",
    description: "ICNIRP 2013 skin exposure limit from 180 nm to 1 mm: the limit for your exposure time, the beam's irradiance over 3.5 mm and the largest safe power.",
    keywords: ["Skin Hazard Assessment", "Skin MPE Calculator"],
    tier: "exact",
    modelNote: "ICNIRP 2013 Table 7 skin limit, 1 ns – 30 ks, with the large-area rule above 1400 nm; round Gaussian beam averaged over 3.5 mm, or its peak if under 1 mm (1/e; Table 7 note b). Not modelled: pulse trains.",
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 3, 5, 7 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "thermal-lens-hazard",
    title: "Thermal Lens Hazard",
    heading: "Eyewear Filter Heating",
    description: "Temperature rise of a laser eyewear filter or lens at the beam centre, absorbed at the face or through the thickness, and the time until it softens.",
    tier: "textbook",
    modelNote: "Gaussian beam heating a laterally infinite plate with insulated faces, absorbed at the face or evenly in depth; constant properties and no cooling, so long exposures err high. Not modelled: thermal stress, dye bleaching.",
    references: [
      {
        citation: "Carslaw, H. S. & Jaeger, J. C. (1959). Conduction of Heat in Solids, 2nd ed. Oxford University Press. Instantaneous point source and the method of images.",
      },
      {
        citation: "Lax, M. (1977). Temperature rise induced by a laser beam. J. Appl. Phys. 48, 3919–3924.",
        url: "https://doi.org/10.1063/1.324265",
      },
      {
        citation: "EN 207:2017, Personal eye-protection equipment – Filters and eye-protectors against laser radiation (5 s CW test).",
      },
    ],
  },
  {
    slug: "thermal-vs-photochemical",
    title: "Thermal vs Photochemical Retinal Limits",
    description: "ICNIRP 2013 retinal thermal and blue-light (photochemical) limits at 400–600 nm against exposure time, point or extended source, and when blue light governs.",
    lede: "The two ICNIRP 2013 retinal limits at 400–600 nm against exposure time, for a point or an extended source, and the time from which the blue-light (photochemical) limit governs.",
    keywords: ["Thermal vs Photochemical MPE"],
    tier: "exact",
    modelNote: "ICNIRP 2013 retinal thermal (with C_E and T₂) and photochemical limits, 400–600 nm, as corneal exposure over 7 mm. The photochemical field of view of an extended source is not applied." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Tables 2, 3, 4 and 5.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "ultrafast-laser-safety",
    title: "Ultrafast Laser Safety Calculator",
    description: "Eye safety of femtosecond and picosecond lasers (ICNIRP 2013): sub-ns single-pulse limits, the average-power rule for MHz trains, eyewear OD and NOHD.",
    lede: "Eye safety of femtosecond and picosecond lasers on the ICNIRP 2013 limits: sub-ns single-pulse limits, the average-power rule that governs MHz trains, eyewear OD and NOHD.",
    tier: "textbook",
    modelNote: "ICNIRP 2013 repetitive-pulse rules with the sub-ns rows (1 mJ/m² from 100 fs to 10 ps; the cornea and the 700–1400 nm anterior segment below 10 % of their 1 ns limits, p. 287); round Gaussian beam over each aperture, NOHD with √(a² + (rφ)²). Not modelled: bursts, harmonics, eyewear saturation." + STILL_EYE,
    references: [
      {
        citation: "ICNIRP (2013). Guidelines on limits of exposure to laser radiation of wavelengths between 180 nm and 1,000 µm. Health Phys. 105(3), 271–295. Repetitive pulse exposures (p. 287), Tables 4, 5 and 8.",
        url: "https://doi.org/10.1097/HP.0b013e3182983fd4",
      },
    ],
  },
  {
    slug: "uv-exposure",
    title: "UV Exposure Limits",
    description: "Exposure limit of a monochromatic UV source at 180–400 nm: the ICNIRP S(λ)-weighted and UVA eye limits as irradiance, dose and largest power for a time.",
    lede: "Exposure limit of a monochromatic UV source at 180–400 nm: the ICNIRP S(λ)-weighted limit and the UVA eye limit as irradiance, dose and the largest source power for an exposure time.",
    tier: "exact",
    modelNote: "Monochromatic incoherent source (lamp, LED): S(λ)-weighted limit of 30 J/m² plus ICNIRP's unweighted UVA limit of 10⁴ J/m² (315–400 nm), within 8 h. ACGIH and IEC relax the UVA limit after 1000 s; ICNIRP, used here, does not. A laser has its own MPE (ICNIRP 2013 Table 5), up to 46× lower, shown beside it.",
    references: [
      {
        citation: "ICNIRP (2004). Guidelines on limits of exposure to ultraviolet radiation of wavelengths between 180 nm and 400 nm (incoherent optical radiation). Health Phys. 87(2), 171–186. Table 1 (S(λ) and the exposure limits).",
        url: "https://doi.org/10.1097/00004032-200408000-00006",
      },
      { citation: "IEC 62471:2006. Table 4.1 (the same S(λ) values)." },
    ],
  },
  {
    slug: "uv-hazard",
    title: "UV Hazard Calculator",
    description: "UV hazard assessment with the ICNIRP/ACGIH actinic weighting function S(λ) and the UVA eye limit. Covers 180–400 nm.",
    tier: "exact",
    modelNote: "Monochromatic incoherent source (lamp, LED): S(λ)-weighted limit of 30 J/m² plus ICNIRP's unweighted UVA limit of 10⁴ J/m² (315–400 nm), within 8 h. ACGIH and IEC relax the UVA limit after 1000 s; ICNIRP, used here, does not. A laser has its own MPE (ICNIRP 2013 Table 5), up to 46× lower, shown beside it.",
    references: [
      {
        citation: "ICNIRP (2004). Guidelines on limits of exposure to ultraviolet radiation of wavelengths between 180 nm and 400 nm (incoherent optical radiation). Health Phys. 87(2), 171–186. Table 1 (S(λ) and the exposure limits).",
        url: "https://doi.org/10.1097/00004032-200408000-00006",
      },
      { citation: "IEC 62471:2006. Table 4.1 (the same S(λ) values)." },
    ],
  }
];
