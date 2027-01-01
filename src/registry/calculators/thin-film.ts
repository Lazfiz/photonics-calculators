import type { CalculatorEntry, Reference } from "../types";

// Chapters of the 4th edition, titles checked on Crossref: 2 Basic Theory, 4 Antireflection Coatings,
// 5 Neutral Mirrors and Beam Splitters, 6 Multilayer High-Reflectance Coatings, 7 Edge Filters,
// 8 Band-Pass Filters, 9 Tilted Coatings, 12 Factors Affecting Layer and Coating Properties.
const macleod = (where: string): Reference => ({
  citation: `Macleod H. A. (2010). Thin-Film Optical Filters, 4th ed., ${where}. CRC Press.`,
  url: "https://doi.org/10.1201/9781420073034",
});
const bornWolf = (where: string): Reference => ({
  citation: `Born M., Wolf E. (1999). Principles of Optics, 7th ed., ${where}. Cambridge University Press.`,
});
const hecht = (where: string): Reference => ({ citation: `Hecht E. (2016). Optics, 5th ed., ${where}.` });
// DOIs matched on Crossref (volume, first page, year) and resolving.
const epstein: Reference = {
  citation: "Epstein L. I. (1952). The design of optical filters. J. Opt. Soc. Am. 42, 806.",
  url: "https://doi.org/10.1364/JOSA.42.000806",
};
const babicCorzine: Reference = {
  citation: "Babic D. I., Corzine S. W. (1992). Analytic expressions for the reflection delay, penetration depth, and absorptance of quarter-wave dielectric mirrors. IEEE J. Quantum Electron. 28, 514.",
  url: "https://doi.org/10.1109/3.123281",
};
const astmG173: Reference = {
  citation: "ASTM G173-03 (reapproved 2020). Standard Tables for Reference Solar Spectral Irradiances: Direct Normal and Hemispherical on 37° Tilted Surface. ASTM International.",
  url: "https://doi.org/10.1520/G0173-03R20",
};

// Thermal evaporation and IAD (DOIs matched on Crossref).
const ohring = (chapter: string, doi: string): Reference => ({
  citation: `Ohring M. (2002). Materials Science of Thin Films, 2nd ed., ${chapter}. Academic Press.`,
  url: `https://doi.org/${doi}`,
});
const alcock: Reference = {
  citation: "Alcock C. B., Itkin V. P., Horrigan M. K. (1984). Vapour pressure equations for the metallic elements: 298–2500 K. Can. Metall. Q. 23, 309.",
  url: "https://doi.org/10.1179/cmq.1984.23.3.309",
};
const thornton: Reference = {
  citation: "Thornton J. A. (1977). High rate thick film growth (Movchan–Demchishin zones). Annu. Rev. Mater. Sci. 7, 239.",
  url: "https://doi.org/10.1146/annurev.ms.07.080177.001323",
};
const martinIad: Reference = {
  citation: "Martin P. J., Macleod H. A., Netterfield R. P., Pacey C. G., Sainty W. G. (1983). Ion-beam-assisted deposition of thin films. Appl. Opt. 22, 178–184.",
  url: "https://doi.org/10.1364/AO.22.000178",
};

const rakic: Reference = {
  citation: "Rakić A. D., Djurišić A. B., Elazar J. M., Majewski M. L. (1998). Optical properties of metallic films for vertical-cavity optoelectronic devices. Appl. Opt. 37, 5271–5283.",
  url: "https://doi.org/10.1364/AO.37.005271",
};
const yangAg: Reference = {
  citation: "Yang H. U., D'Archangel J., Sundheimer M. L., Tucker E., Boreman G. D., Raschke M. B. (2015). Optical dielectric function of silver. Phys. Rev. B 91, 235137.",
  url: "https://doi.org/10.1103/PhysRevB.91.235137",
};
const fanBachner: Reference = {
  citation: "Fan J. C. C., Bachner F. J. (1976). Transparent heat mirrors for solar-energy applications. Appl. Opt. 15, 1012.",
  url: "https://doi.org/10.1364/AO.15.001012",
};
const cieV: Reference = {
  citation: "CIE (2019). CIE spectral luminous efficiency for photopic vision (dataset).",
  url: "https://doi.org/10.25039/CIE.DS.dktna2s3",
};
const cieD65: Reference = {
  citation: "CIE (2022). CIE standard illuminant D65 (dataset).",
  url: "https://doi.org/10.25039/CIE.DS.hjfjmt59",
};
const stoney1909: Reference = {
  citation: "Stoney G. G. (1909). The tension of metallic films deposited by electrolysis. Proc. R. Soc. Lond. A 82, 172–175.",
  url: "https://doi.org/10.1098/rspa.1909.0021",
};
const hutchinsonSuo: Reference = {
  citation: "Hutchinson J. W., Suo Z. (1991). Mixed mode cracking in layered materials. Adv. Appl. Mech. 29, 63–191.",
  url: "https://doi.org/10.1016/S0065-2156(08)70164-9",
};
const iapwsSurface: Reference = {
  citation: "IAPWS R1-76(2014). Revised Release on Surface Tension of Ordinary Water Substance.",
  url: "https://iapws.org/technical-guidance/release/Surf-H2O",
};
const vargaftik: Reference = {
  citation: "Vargaftik N. B., Volkov B. N., Voljak L. D. (1983). International tables of the surface tension of water. J. Phys. Chem. Ref. Data 12, 817–820.",
  url: "https://doi.org/10.1063/1.555688",
};
const nelderMead: Reference = {
  citation: "Nelder J. A., Mead R. (1965). A simplex method for function minimization. Comput. J. 7, 308–313.",
  url: "https://doi.org/10.1093/comjnl/7.4.308",
};

export const thinFilm: CalculatorEntry[] = [
  {
    slug: "adhesion-testing",
    title: "Adhesion Testing",
    description: "Thin-film adhesion tests: Benjamin–Weaver shear stress from scratch critical load, Kendall peel energy, ASTM D3359 tape classes, bend-test film stress.",
    lede: "Thin-film adhesion tests: Benjamin–Weaver shear stress from a scratch critical load, Kendall peel energy, ASTM D3359 tape classes, and bend-test film stress with crack and delamination driving forces.",
    tier: "textbook",
    modelNote: "Benjamin–Weaver shear stress for a plastic substrate (ranks coatings; not a work of adhesion); Kendall elastic peel; ASTM D3359 B classes; bend-test G for a thin film, matched moduli (Hutchinson–Suo).",
    references: [
      {
        citation: "Benjamin P., Weaver C. (1960). Measurement of adhesion of thin films. Proc. R. Soc. Lond. A 254, 163–176.",
        url: "https://doi.org/10.1098/rspa.1960.0012",
      },
      {
        citation: "Bull S. J., Berasetegui E. G. (2006). An overview of the potential of quantitative coating adhesion measurement by scratch testing. Tribol. Int. 39, 99–114. Eq. 1: τ = kHa/√(R² − a²), k = 0.2–1.",
        url: "https://doi.org/10.1016/j.triboint.2005.04.013",
      },
      {
        citation: "Kendall K. (1975). Thin-film peeling — the elastic term. J. Phys. D 8, 1449–1452.",
        url: "https://doi.org/10.1088/0022-3727/8/13/005",
      },
      hutchinsonSuo,
      { citation: "ASTM D3359-23. Standard Test Methods for Rating Adhesion by Tape Test. ASTM International.", url: "https://doi.org/10.1520/D3359-23" },
      ohring("ch. 12 (adhesion tests)", "10.1016/b978-012524975-1/50015-x"),
    ],
  },
  {
    slug: "amplitude-splitting",
    title: "Amplitude Splitting",
    description: "Multiple-beam interference from amplitude splitting at a thin film. Shows how partial reflections from each interface combine to form interference fringes.",
    tier: "exact",
    modelNote: "A lossless film between semi-infinite media at normal incidence, coherent multiple beams, constant indices. R and T come from the exact characteristic matrix; the Airy finesse needs F ≥ 1.",
    references: [macleod("ch. 2 (characteristic matrix)"), bornWolf("§7.6.1 (Airy formulae, finesse)"), hecht("§9.4")],
  },
  {
    slug: "angle-shift",
    title: "Angle-Dependent Blue Shift",
    description: "How the effective design wavelength shifts with angle of incidence (blue shift).",
    tier: "textbook",
    modelNote: "Quarter-wave point of one lossless, non-dispersive film lit from air: λ₀ cos θ_film, the same for s and p. For a multilayer, an effective index (slightly different for s and p) gives a first-order estimate.",
    references: [macleod("ch. 2 (phase thickness 2πNd cos θ/λ) and ch. 9 (tilted coatings)")],
  },
  {
    slug: "angle-tuning",
    title: "Angle Tuning of Coatings",
    description: "Angle of incidence shifts a thin-film coating's spectrum to shorter wavelengths: s and p spectra of a quarter-wave stack vs angle.",
    lede: "Changing the angle of incidence shifts the spectral response of thin-film coatings toward shorter wavelengths (blue shift). TE (s) and TM (p) respond differently: the p stop band narrows as the angle grows. The centre follows λ(θ) ≈ λ₀(cos θ_H + cos θ_L)/2, where θ_H and θ_L are the angles inside the layers.",
    tier: "textbook",
    modelNote: "Exact s and p transfer-matrix spectra of a lossless (HL)^N quarter-wave stack with constant indices. The centre-wavelength curve is the first-order rule λ₀(cos θ_H + cos θ_L)/2, not a fit to the spectra.",
    references: [macleod("ch. 2 (phase thickness, tilted admittances) and ch. 9 (tilted coatings)")],
  },
  {
    slug: "anti-fog",
    title: "Anti-Fog Coating Design",
    description: "Hydrophilic anti-fog coating: transmittance dry and under a water film, droplet area lost to total internal reflection, wetting tension from contact angle.",
    lede: "Fog scatters because condensed water forms droplets. A hydrophilic coating lowers the contact angle so the water spreads into a film, which costs only a weak, flat reflection.",
    tier: "textbook",
    modelNote: "Coating and a thick water film added incoherently (transfer matrix, normal incidence, lossless layers, constant indices). Droplets: spherical caps in geometric optics, TIR share of the footprint for θ ≤ 90°.",
    references: [
      macleod("ch. 2 (thick incoherent layers)"),
      hecht("ch. 4 (total internal reflection)"),
      iapwsSurface,
      vargaftik,
      {
        citation: "Bîrleanu E. et al. (2023). Adhesion Properties and Stability of Non-Polar Polymers Treated by Air Atmospheric-Pressure Plasma. Polymers 15, 2443. Contact angles and work of adhesion of water, Tables 3 and 4.",
        url: "https://doi.org/10.3390/polym15112443",
      },
    ],
  },
  {
    slug: "bandpass-filter",
    title: "Bandpass Filter",
    description: "Fabry-Perot bandpass — multi-cavity design with quarter-wave mirrors and half-wave spacers.",
    tier: "exact",
    modelNote: "Transfer matrix of (HL)^p S (LH)^p cavities with half-wave spacers and quarter-wave couplers, normal incidence, constant lossless indices, back surface ignored. No matching layers, so peak T is below 100 %. A ripple dip below half the peak ends the band there: with six cavities the width can read a fifth too narrow (7.9 nm where Macleod's Fig. 8.22 is 10.0 nm wide).",
    references: [macleod("ch. 2 and ch. 8 (multiple-cavity band-pass filters)")],
  },
  {
    slug: "beamsplitter",
    title: "Beamsplitter Design",
    description: "Dielectric beamsplitter design for a target reflectance: the single-layer index it needs, quarter-wave stack reflectances, thinned-layer and H M H designs.",
    lede: "Dielectric beamsplitters split light into reflected and transmitted beams. A single quarter-wave layer of ZnS reflects only 32 % from air on glass; 50 % would need n ≈ 2.98. Quarter-wave stacks H, HLH, HLHLH step up to 32, 66 and 85 %. For 50 %, thin one layer of HLH (exact at λ₀ only) or use H M H with n_M ≈ 1.86 (flat at λ₀).",
    tier: "exact",
    modelNote: "Transfer matrix at normal incidence, constant lossless indices, back surface ignored. A plate splitter at 45° splits s and p differently; not modelled.",
    references: [macleod("ch. 2 and ch. 5 (beam splitters)")],
  },
  {
    slug: "bragg-reflector",
    title: "Bragg Reflector",
    description: "Distributed Bragg reflector (DBR): reflectance spectrum, stop band and period, and the 1D photonic crystal band structure with gap/midgap ratio and Bloch decay.",
    lede: "Dielectric distributed Bragg reflector: reflectance spectrum, stop band and period, and the band structure of the 1D photonic crystal with its gap/midgap ratio and Bloch decay per period.",
    keywords: ["Photonic Bandgap"],
    tier: "exact",
    modelNote: "Transfer matrix of an (HL)^N quarter-wave stack at normal incidence with constant, lossless indices; back surface ignored. Peak R, the stop-band edges, the gap/midgap ratio and the Bloch decay ln(n_H/n_L) are closed forms for the infinite stack; the band diagram is its exact Bloch dispersion.",
    references: [
      macleod("ch. 2 and ch. 6 (quarter-wave stack, high-reflectance zone)"),
      bornWolf("§1.6.5 (periodically stratified media)"),
      { citation: "Yeh P., Yariv A., Hong C.-S. (1977). Electromagnetic propagation in periodic stratified media. I. General theory. J. Opt. Soc. Am. 67, 423–438.", url: "https://doi.org/10.1364/JOSA.67.000423" },
      { citation: "Joannopoulos J. D., Johnson S. G., Winn J. N., Meade R. D. (2008). Photonic Crystals: Molding the Flow of Light, 2nd ed., ch. 4. Princeton University Press." },
    ],
  },
  {
    slug: "coating-stress",
    title: "Coating Stress & Curvature",
    description: "Substrate curvature and radius from thin-film stress with the Stoney equation.",
    lede: "Stoney equation: relates thin-film stress to substrate curvature. Valid for thin films (film thickness ≪ substrate thickness).",
    tier: "textbook",
    modelNote: "Stoney's equation with the substrate's biaxial modulus, for a coating much thinner than the substrate, small deflections, uniform stress and an isotropic substrate. The forces of identical layers add.",
    references: [
      {
        citation: "Stoney G. G. (1909). The tension of metallic films deposited by electrolysis. Proc. R. Soc. Lond. A 82, 172–175.",
        url: "https://doi.org/10.1098/rspa.1909.0021",
      },
      {
        citation: "Janssen G. C. A. M. et al. (2009). Celebrating the 100th anniversary of the Stoney equation for film stress: Developments from polycrystalline steel strips to single crystal silicon wafers. Thin Solid Films 517, 1858–1867.",
        url: "https://doi.org/10.1016/j.tsf.2008.07.014",
      },
    ],
  },
  {
    slug: "cold-mirror",
    title: "Cold Mirror Design",
    description: "Cold mirror design: long-pass quarter-wave stacks in series reflect the visible and transmit the infrared. Mean R, IR transmittance and the edge.",
    lede: "Cold mirrors reflect visible light and transmit the infrared, keeping heat out of projector and illumination optics. One quarter-wave stack reflects too narrow a band, so long-pass edge-filter stacks in series cover the visible.",
    tier: "exact",
    modelNote: "Transfer matrix of long-pass edge-filter stacks in series covering the reflected band; lossless constant indices, normal incidence, semi-infinite substrate. A starting design: no matching layers or optimization.",
    references: [macleod("ch. 6 and ch. 7 (edge filters, extending the reflection zone)"), epstein],
  },
  {
    slug: "dichroic",
    title: "Dichroic Beam Splitter Calculator",
    heading: "Dichroic Beam Splitter",
    description: "Dichroic beam splitter at 45° or any angle: the s- and p-polarized reflection edges split as the layers' effective thickness shifts with cos θ.",
    lede: "Dichroic beam splitter at oblique incidence. Shows s- and p-polarisation splitting characteristic of dichroic filters used at 45°. Effective optical thickness shifts with cos(θ).",
    tier: "exact",
    modelNote: "Transfer matrix for s and p with constant, lossless indices; layers are quarter waves at normal incidence; back surface ignored. Unpolarized R is the mean of R_s and R_p. The centre shift shown is first order.",
    references: [macleod("ch. 2 (tilted admittances) and ch. 9 (tilted coatings)")],
  },
  {
    slug: "dielectric-high-reflector",
    title: "Dielectric High Reflector",
    description: "Quarter-wave dielectric stack HR mirror — stopband width, peak reflectance, and dispersion.",
    tier: "exact",
    modelNote: "Transfer matrix of (HL)^N H or (LH)^N quarter-wave stacks, normal incidence, constant lossless indices, back surface ignored. Group delay and GDD are central differences of arg r.",
    references: [macleod("ch. 2 and ch. 6 (multilayer high-reflectance coatings)"), bornWolf("§1.6.5 (periodically stratified media)"), babicCorzine],
  },
  {
    slug: "dielectric-stack",
    title: "Dielectric Stack Theory",
    description: "Quarter-wave dielectric stack reflectance. Alternating high/low index layers create high-reflectance mirrors — the basis of dielectric mirrors and VCSELs.",
    tier: "exact",
    modelNote: "Transfer matrix of an (HL)^N quarter-wave stack at normal incidence with constant, lossless indices; back surface ignored. Peak R at λ₀ and the stop-band edges (of an infinite stack) are closed forms.",
    references: [
      macleod("ch. 2 and ch. 6 (quarter-wave stack, high-reflectance zone)"),
      bornWolf("§1.6.5 (periodically stratified media)"),
    ],
  },
  {
    slug: "double-layer-ar",
    title: "Two-Layer AR Coating",
    description: "Transfer-matrix method for two-layer quarter-quarter (V-coat) AR designs. Both layers at quarter-wave optical thickness.",
    lede: "Transfer-matrix method for two-layer quarter-quarter (V-coat) AR designs. Both layers at quarter-wave optical thickness. Zero reflectance at λ₀ when n₂ = n₁·√(n_sub/n_inc), for example n₁ = (n_inc³·n_sub)^(1/4) and n₂ = (n_inc·n_sub³)^(1/4).",
    tier: "exact",
    modelNote: "Two lossless quarter-wave layers with constant indices at normal incidence on a semi-infinite substrate. R(λ₀) and the zero-reflection n₂ are closed forms. Not modelled: dispersion, absorption, the back surface.",
    references: [macleod("ch. 2 and ch. 4 (quarter-quarter double-layer coatings)")],
  },
  {
    slug: "dual-band-ar",
    title: "Dual-Band AR Coating",
    description: "Three-layer anti-reflection coating fitted for two wavelengths: thicknesses, residual reflectance and the band below 1 % around each.",
    tier: "exact",
    modelNote: "Exact transfer matrix of three lossless layers with constant indices at normal incidence. Thicknesses fitted (grid + Nelder–Mead, each ≤ a half wave at the longer λ) to minimise R(λ₁) + R(λ₂).",
    references: [macleod("ch. 4 (multilayer antireflection coatings)"), nelderMead],
  },
  {
    slug: "edge-filter",
    title: "Edge Filter Design",
    description: "Long-pass and short-pass quarter-wave edge filters, (H/2 L H/2)^N and (L/2 H L/2)^N: design wavelength for an edge, 50 % point and R/T spectrum.",
    keywords: ["Long Pass Filter", "Short Pass Filter"],
    tier: "exact",
    modelNote: "Transfer matrix of (H/2 L H/2)^N or (L/2 H L/2)^N, lossless constant indices, normal incidence, semi-infinite substrate. λ₀ puts the infinite stack's zone edge at the edge wavelength.",
    references: [macleod("ch. 6 (zone width) and ch. 7 (edge filters, symmetric periods)"), epstein],
  },
  {
    slug: "ellipsometry-measurement",
    title: "Ellipsometry Measurement",
    description: "Invert ellipsometry data (Psi, Delta) to a substrate's pseudo-dielectric function and pseudo-index, or to the thickness of a transparent film of known index.",
    lede: "Invert ellipsometry data (Ψ, Δ) to the pseudo-dielectric function and pseudo-refractive index (two-phase ambient/substrate model), or to the thickness of a transparent film of known index on a known substrate.",
    tier: "exact",
    modelNote: "Two-phase inversion, exact for a bare isotropic substrate (else ⟨n⟩, ⟨k⟩ are pseudo-values). Film: exact three-phase inversion for one lossless film of known index, modulo the period D_φ; |X| ≠ 1 flags a misfit.",
    references: [
      { citation: "Azzam R. M. A., Bashara N. M. (1977). Ellipsometry and Polarized Light, ch. 4 (ambient-substrate and ambient-film-substrate systems). North-Holland." },
      {
        citation: "Aspnes D. E. (1985). The accurate determination of optical properties by ellipsometry. In Palik E. D. (ed.), Handbook of Optical Constants of Solids, 89–112. Academic Press.",
        url: "https://doi.org/10.1016/b978-0-08-054721-3.50010-1",
      },
    ],
  },
  {
    slug: "emissivity-control",
    title: "Emissivity Control",
    description: "Thermal emittance of a coated opaque surface from Kirchhoff's law: low-e metal films and overcoats, Planck-weighted over a band at any temperature.",
    lede: "Kirchhoff's law: a surface emits as well as it absorbs. On an opaque substrate the absorptance is 1 − R, so a coating that reflects the thermal infrared, such as a thin metal film, lowers the emittance.",
    tier: "textbook",
    modelNote: "Normal emittance 1 − R of a coated opaque substrate (transfer matrix), Planck-weighted over the band. Ag: Yang et al. 2015 data; Al, Cr: Rakić LD; lossless overcoat. Real films emit more: 0.025 to 0.031 in the infrared for 24 nm of sputtered silver, 0.016 here. Hemispherical ε differs.",
    references: [
      yangAg,
      rakic,
      macleod("ch. 2 (absorbing layers)"),
      {
        citation: "Campos C., Herguedas N., Carretero E. (2023). Optimizing sputter deposition conditions of silver thin films used in low-emissivity coatings in an in-line deposition system. Coatings 13, 1556. Table 2, emittance of 24 nm of silver.",
        url: "https://doi.org/10.3390/coatings13091556",
      },
    ],
  },
  {
    slug: "enhanced-aluminum",
    title: "Enhanced Aluminum Mirror",
    description: "Aluminium mirror with quarter-wave enhancing pairs: reflectance at the design wavelength and over 400–700 nm, against bare Al.",
    tier: "exact",
    modelNote: "Transfer matrix at normal incidence: quarter-wave (H L)ᴺ pairs on Al over an optional Cr layer. Al and Cr from the Rakić et al. 1998 Lorentz–Drude model; dielectrics lossless with constant n.",
    references: [macleod("ch. 5 (metal mirrors and reflection-enhancing layers)"), rakic],
  },
  {
    slug: "environmental-stability",
    title: "Environmental Stability",
    description: "Coating stability: quarter-wave stack shift from water in porous layers and temperature, IEST-STD-CC1246 particle obscuration, Arrhenius–Peck ageing factor.",
    lede: "Water filling the pores of a film of packing density p raises its index (n = p·n_s + (1 − p)·n_v, n_v = 1 + 0.333 f), temperature moves it by dn/dT and the thickness by α, corrected for the substrate's hold on the film; a level-L surface carries N(≥x) = 10^(0.926(log²L − log²x)) particles per 0.1 m²; an ageing test at T_test stands for AF = (RH_test/RH_use)ⁿ·exp[(Eₐ/k_B)(1/T_use − 1/T_test)] times as long in use.",
    keywords: ["Packing Density", "Vacuum-to-Air Shift", "CC1246 Cleanliness Level", "Percent Area Coverage", "Arrhenius Acceleration Factor", "Aging of Optical Materials", "Contamination Effects", "Humidity Effects on Optics"],
    tier: "textbook",
    modelNote: "Coherent (HL)^N stack by transfer matrix, quarter waves when dry at 25 °C. Water enters through Macleod's linear or Bragg–Pippard mixing law, temperature through dn/dT and the thickness strain of a film held in-plane by its substrate (isotropic elasticity, Poisson ratio; no hysteresis or dispersion, and no stress-optic change of n, which for SiO₂ on N-BK7 at ΔT = 50 K is about −0.03 nm, as large as the Poisson term, unless dn/dT was measured on a film on its substrate); the H-layer thermal defaults are placeholders. Particles: the CC1246 0.926-slope distribution from 1 µm as face-on spheres (exact for that distribution). Ageing: one activation energy.",
    references: [
      {
        citation: "Macleod H. A. (1988). Moisture adsorption in optical coatings. NASA conference paper, NTRS 19890003956 (eqs. 3–5).",
        url: "https://ntrs.nasa.gov/citations/19890003956",
      },
      {
        citation: "Macleod H. A., Richmond D. (1976). Moisture penetration patterns in thin films. Thin Solid Films 37, 163–169.",
        url: "https://doi.org/10.1016/0040-6090(76)90179-6",
      },
      macleod("ch. 12 (factors affecting layer and coating properties)"),
      { citation: "Leviton D. B., Frey B. J. (2006). Temperature-dependent absolute refractive index measurements of synthetic fused silica. Proc. SPIE 6273, 62732K, Table 6: absolute dn/dT of Corning 7980, 8.86 × 10⁻⁶/K at 0.6 µm, 295 K.", url: "https://doi.org/10.1117/12.672853" },
      { citation: "Crystran, fused silica (SiO₂) data sheet: expansion 0.55 × 10⁻⁶/K.", url: "https://www.crystran.com/optical-materials/fused-silica-glass-sio2" },
      { citation: "IEST-STD-CC1246E (2013). Product Cleanliness Levels – Applications, Requirements, and Determination. Institute of Environmental Sciences and Technology." },
      {
        citation: "Ma P. T., Fong M. C., Lee A. L. (1990). Surface particle obscuration and BRDF predictions. Proc. SPIE 1165, 381.",
        url: "https://doi.org/10.1117/12.962866",
      },
      {
        citation: "Peck D. S. (1986). Comprehensive model for humidity testing correlation. 24th International Reliability Physics Symposium, 44–50. Fit for epoxy-packaged circuits: n 2.66, E_a 0.79 eV (nearly equivalent: 2.50 with 0.81 eV, 3.00 with 0.77 eV).",
        url: "https://doi.org/10.1109/IRPS.1986.362110",
      },
    ],
  },
  {
    slug: "fabry-perot-filter",
    title: "Fabry-Pérot Filter",
    description: "Fabry-Pérot etalon/filter transmission based on the Airy function. Explore how mirror reflectance and cavity spacing control spectral selectivity.",
    tier: "textbook",
    modelNote: "Ideal Airy etalon: two identical lossless mirrors of constant R, normal incidence, no mirror phase, absorption or dispersion. Dielectric-mirror cavities add a wavelength-dependent R and penetration depth.",
    references: [bornWolf("§7.6.1 (Airy formulae, half-intensity width)"), hecht("§9.6 (Fabry-Perot interferometer)")],
  },
  {
    slug: "gradient-index",
    title: "Gradient Index Coating",
    description: "Graded-index coating from the substrate index to a low surface index: broadband AR from a smooth profile (linear, cosine or exponential).",
    tier: "textbook",
    modelNote: "The profile is a staircase of at least 50 lossless sublayers (10 or more per λ/n), each by exact matrix. Constant indices, normal incidence, an abrupt step at the surface. Not modelled: dispersion, porosity, scatter.",
    references: [
      {
        citation: "Southwell W. H. (1983). Gradient-index antireflection coatings. Opt. Lett. 8, 584–586.",
        url: "https://doi.org/10.1364/ol.8.000584",
      },
      macleod("ch. 2 (characteristic matrix)"),
    ],
  },
  {
    slug: "hard-coating",
    title: "Hard Coating Design",
    description: "Hard coating on a lens or window: reflectance, absentee (half-wave) thickness, Stoney substrate bow from film stress, critical delamination thickness.",
    lede: "Single hard coating on a lens or window: reflectance and the absentee (half-wave) thickness, substrate bow from film stress (Stoney), and the thickness below which the film cannot delaminate.",
    tier: "textbook",
    modelNote: "Optics: exact one-layer transfer matrix, lossless. Stress: Stoney (film ≪ substrate, small bow) and the energy bound (1 − ν)σ²t/E < Γ against delamination. Hardness and scratch resistance not modelled.",
    references: [macleod("ch. 4 (single-layer coatings)"), stoney1909, hutchinsonSuo],
  },
  {
    slug: "heat-mirror",
    title: "Heat Mirror Design",
    description: "Transparent heat mirror (low-e glass): a thin silver film between high-index layers. Light and solar transmittance and the thermal emittance of the coated face.",
    lede: "A heat mirror passes visible light and reflects thermal infrared. A silver film about 10–15 nm thick between two high-index layers (TiO₂/Ag/TiO₂) does both: it transmits most of the light and keeps the emittance low.",
    tier: "textbook",
    modelNote: "Transfer matrix at normal incidence; Ag from Yang et al. 2015, dielectric with constant n. Lossless glass, back face added incoherently. ε is the Planck-weighted normal 1 − R, not hemispherical.",
    references: [fanBachner, yangAg, cieV, cieD65, astmG173, macleod("ch. 2 (absorbing layers, incoherent substrate)")],
  },
  {
    slug: "interference-conditions",
    title: "Thin Film Interference Conditions",
    description: "Constructive and destructive interference patterns from a single thin film, accounting for phase shifts at boundaries.",
    tier: "exact",
    modelNote: "A lossless single film between semi-infinite media at normal incidence, constant indices. The extrema of the exact R(λ) lie at 2nd = mλ or (m + ½)λ, depending on the index order.",
    references: [hecht("§9.4 (thin-film fringes, phase change on reflection)"), bornWolf("§7.6.1"), macleod("ch. 2")],
  },
  {
    slug: "ion-assisted-deposition",
    title: "Ion-Assisted Deposition (IAD)",
    description: "Ion-assisted deposition: ion and molecule arrival rates, ions per deposited molecule, and ion energy and momentum per molecule from current density and rate.",
    lede: "Ion-assisted deposition: ion and molecule arrival rates, ions per deposited molecule, and ion energy and momentum per molecule from the ion current density, ion energy and deposition rate.",
    tier: "exact",
    modelNote: "Arrival-rate bookkeeping: singly charged ions, current density measured at the substrate, sticking 1, mass rate = rate × monitor density. Packing density, index and stress depend on the process and are not predicted.",
    references: [martinIad, ohring("ch. 5 (ion-beam-assisted deposition)", "10.1016/b978-012524975-1/50008-2")],
  },
  {
    slug: "ir-blocking",
    title: "IR Blocking Filter",
    description: "IR-blocking filter (hot mirror): short-pass quarter-wave stacks in series reflect the near IR and transmit the visible.",
    tier: "exact",
    modelNote: "Transfer matrix of short-pass edge-filter stacks in series covering the blocked band; lossless constant indices, normal incidence, semi-infinite substrate. A starting design: no matching layers or optimization.",
    references: [macleod("ch. 6 and ch. 7 (edge filters, extending the reflection zone)"), epstein],
  },
  {
    slug: "metal-dielectric",
    title: "Metal-Dielectric Coatings",
    description: "Metal-dielectric coating design. Explore how a dielectric overcoat modifies the reflectance, transmittance, and absorptance of a thin metal layer.",
    tier: "exact",
    modelNote: "Transfer matrix for the entered constant n, k of the metal and constant indices elsewhere, normal incidence, back surface ignored. Real metals are dispersive: the spectrum holds near the wavelength of the n, k.",
    references: [macleod("ch. 2 (absorbing layers)")],
  },
  {
    slug: "narrow-bandpass",
    title: "Narrow Bandpass Filter",
    description: "Multiple-cavity Fabry-Perot filter with long quarter-wave mirrors: a narrow, flat-topped pass band, its FWHM, peak transmittance and ripple.",
    tier: "exact",
    modelNote: "Transfer matrix of (HL)^p S (LH)^p cavities with half-wave spacers and quarter-wave couplers, normal incidence, constant lossless indices, back surface ignored. FWHM by bisection, not from the plot grid. A ripple dip below half the peak ends the band there: with six cavities the width can read a fifth too narrow (7.9 nm where Macleod's Fig. 8.22 is 10.0 nm wide).",
    references: [macleod("ch. 2 and ch. 8 (multiple-cavity band-pass filters)")],
  },
  {
    slug: "notch-filter",
    title: "Notch Filter",
    description: "Rejection notch filter — high reflectance at target wavelength, transmits elsewhere.",
    lede: "A notch filter reflects a narrow band and transmits elsewhere. A quarter-wave stack of two close indices does this: the index contrast sets the notch width, the number of pairs its depth (optical density).",
    tier: "exact",
    modelNote: "Transfer matrix of a lossless quarter-wave stack (HL)^N at normal incidence, back surface ignored. No apodization or AR layers, so the side lobes and the outer-face ripple remain.",
    references: [macleod("ch. 2 and ch. 6 (quarter-wave stacks)")],
  },
  {
    slug: "partial-reflector",
    title: "Partial Reflector Design",
    description: "Reflectance of a single dielectric layer for partial reflectors (output couplers, etalon mirrors), from the bare substrate up to the quarter-wave maximum.",
    lede: "Partial reflectors (output couplers, etalon mirrors) provide controlled reflectance between bare substrate and full HR. A single dielectric layer at QWL gives R determined by n_film. Adjusting the thickness ratio tunes R via thin-film interference.",
    tier: "exact",
    modelNote: "Exact reflectance of one lossless film with constant indices at normal incidence (transfer matrix, equal to the two-surface Airy sum); back surface ignored. No multilayer or target-R design.",
    references: [macleod("ch. 2 and ch. 5 (neutral mirrors and beam splitters)"), hecht("§9.4")],
  },
  {
    slug: "phase-shift-coating",
    title: "Phase Shift Coatings",
    description: "Phase shift accumulated in thin film coatings. Explore how film thickness and refractive index affect the optical phase of reflected and transmitted light.",
    tier: "exact",
    modelNote: "One lossless film between semi-infinite media at normal incidence, coherent; the substrate may absorb (n + iκ). r and t come from the exact characteristic matrix; phases use e^(−iωt), as Born & Wolf do (Macleod's signs are opposite).",
    references: [bornWolf("§1.6.4 (a homogeneous dielectric film)"), macleod("ch. 2 (characteristic matrix)")],
  },
  {
    slug: "plasma-deposition",
    title: "Plasma Deposition",
    description: "Argon discharge for plasma-assisted deposition: electron temperature, plasma density from power balance, ion flux and energy at the substrate, Debye length.",
    lede: "Argon discharge for plasma-assisted deposition: electron temperature from particle balance, plasma density from power balance, ion flux and ion energy at the substrate, Debye length.",
    tier: "textbook",
    modelNote: "Argon global model in a cylinder: Maxwellian electrons, ground-state ionisation, floating walls, collisionless sheath, h-factors from low pressure to ambipolar diffusion. No deposition chemistry; P is absorbed power.",
    references: [
      {
        citation: "Lieberman M. A., Lichtenberg A. J. (2005). Principles of Plasma Discharges and Materials Processing, 2nd ed., Table 3.3 (fits for 1 < T_e ≤ 7 V), eqs. 5.1.5 and 5.1.14 (ambipolar diffusion), 5.3.16–5.3.17 (h-factors) and §10.2 (global model, Example 1). Wiley.",
        url: "https://doi.org/10.1002/0471724254",
      },
      {
        citation: "Lee C., Lieberman M. A. (1995). Global model of Ar, O2, Cl2, and Ar/O2 high-density plasma discharges. J. Vac. Sci. Technol. A 13, 368 (source of the joined h-factors, as cited by Lieberman & Lichtenberg).",
        url: "https://doi.org/10.1116/1.579366",
      },
    ],
  },
  {
    slug: "protected-silver",
    title: "Protected Silver Mirror",
    description: "Protected silver coating — high reflectance from the visible to the IR with dielectric overcoat and adhesion layer.",
    tier: "exact",
    modelNote: "Transfer matrix at normal incidence: overcoat, Ag and adhesion layer on the substrate. Ag from Yang et al. 2015 (template-stripped, the best case); dielectrics lossless with constant n.",
    references: [yangAg, macleod("ch. 5 (protected metal mirrors)")],
  },
  {
    slug: "quarter-wave",
    title: "Quarter-Wave Optical Thickness (QWOT)",
    heading: "Quarter-Wave Thickness",
    description: "Quarter-wave optical thickness (QWOT): nd = λ/4, and the single-layer reflectance at the design wavelength. Zero reflectance when n_film = √(n_inc·n_sub).",
    lede: "Quarter-wave optical thickness (QWOT): nd = λ/4. Optimal AR when n_film = √(n_inc·n_sub).",
    tier: "exact",
    modelNote: "One lossless quarter-wave layer with constant indices at normal incidence on a semi-infinite substrate. R(λ₀) is a closed form and the spectrum a transfer matrix. Not modelled: dispersion, absorption, back surface.",
    references: [macleod("ch. 2 and ch. 4 (single-layer antireflection coatings)")],
  },
  {
    slug: "single-ar",
    title: "Single Layer AR Coating",
    description: "Quarter-wave antireflection coating design with Snell's law and explicit s/p polarization handling at oblique incidence.",
    lede: "Quarter-wave antireflection coating design with Snell’s law and explicit s/p polarization handling at oblique incidence.",
    tier: "exact",
    modelNote: "One lossless layer with constant indices, a quarter wave at the chosen angle; s and p by tilted admittances. Not modelled: dispersion, absorption, the substrate's back surface, thickness errors.",
    references: [macleod("ch. 2 (tilted admittances) and ch. 4 (single-layer antireflection coatings)"), bornWolf("§1.6")],
    keywords: ["anti reflection", "quarter wave", "fresnel"],
    priority: 98,
    related: [
      {
        href: "/thin-film/double-layer-ar",
        note: "Extend the AR concept to a higher-performance stack.",
      },
      {
        href: "/polarization/fresnel-polarization",
        note: "Interface reflection/transmission fundamentals.",
      }
    ],
  },
  {
    slug: "solar-protection",
    title: "Solar Protection Coating",
    description: "All-dielectric solar-control coating on glass: UV and near-IR reflectors, with transmittances weighted by the ASTM G173 AM1.5 solar spectrum.",
    tier: "exact",
    modelNote: "Edge-filter stacks in series on the two faces of lossless glass, normal incidence, faces added incoherently; weighted by the ASTM G173 global spectrum. Real glass absorbs in the IR.",
    references: [macleod("ch. 2 (incoherent reflection) and ch. 7 (edge filters)"), astmG173],
  },
  {
    slug: "spectrophotometry",
    title: "Spectrophotometry",
    description: "Model spectrophotometric R, T, A spectra for a single absorbing thin film using transfer matrix method with complex refractive index.",
    tier: "exact",
    modelNote: "A coherent single film with a constant complex index on a semi-infinite substrate, s and p by transfer matrix. T is the light entering the substrate; a real slab's back surface is not included.",
    references: [macleod("ch. 2 (absorbing films)"), bornWolf("§1.6")],
  },
  {
    slug: "sputtering-deposition",
    title: "Sputtering Deposition",
    description: "DC magnetron sputtering in argon: ion current, sputtered atom rate from yields, deposition rate, atom energy, thermalisation distance and structure zone.",
    lede: "DC magnetron sputtering of a metal target in argon: ion current, sputtered atom rate from measured yields, on-axis deposition rate, sputtered-atom energy, gas thermalisation distance and structure zone.",
    tier: "textbook",
    modelNote: "Measured 500 eV Ar⁺ yields, ion current P/(V(1+γ)), cosine disk on axis, sticking 1, bulk density. The rate ignores gas scattering; Westwood's thermalisation distance and the Thompson spectrum give the share that diffuses. Not reactive.",
    references: [
      {
        citation: "Laegreid N., Wehner G. K. (1961). Sputtering yields of metals for Ar+ and Ne+ ions with energies from 50 to 600 eV. J. Appl. Phys. 32, 365.",
        url: "https://doi.org/10.1063/1.1736012",
      },
      {
        citation: "Ohring M. (1992). The Materials Science of Thin Films, ch. 3, Table 3-4 (sputter yields at 500 eV). Academic Press.",
        url: "https://doi.org/10.1016/b978-0-08-051118-4.50009-8",
      },
      {
        citation: "Phelps A. V., Petrović Z. Lj. (1999). Cold-cathode discharges and breakdown in argon: surface and gas phase production of secondary electrons. Plasma Sources Sci. Technol. 8, R21.",
        url: "https://doi.org/10.1088/0963-0252/8/3/201",
      },
      {
        citation: "Thompson M. W. (1968). The energy spectrum of ejected atoms during the high energy sputtering of gold. Philos. Mag. 18, 377.",
        url: "https://doi.org/10.1080/14786436808227358",
      },
      { citation: "Kittel C. (2005). Introduction to Solid State Physics, 8th ed., ch. 3, Table 1 (cohesive energies). Wiley." },
      {
        citation: "Westwood W. D. (1978). Calculation of deposition rates in diode sputtering systems. J. Vac. Sci. Technol. 15, 1, eqs. (2), (7), (8), (13).",
        url: "https://doi.org/10.1116/1.569429",
      },
      thornton,
    ],
  },
  {
    slug: "stress-measurement",
    title: "Thin Film Stress Measurement",
    description: "Calculate film stress from substrate curvature using the Stoney equation. Includes thermal stress decomposition and stored elastic energy.",
    tier: "textbook",
    modelNote: "Stoney's equation with the substrate's biaxial modulus, for a thin film, small deflections, uniform equibiaxial stress and an isotropic substrate. The thermal-mismatch stress assumes a much thicker substrate.",
    references: [
      {
        citation: "Stoney G. G. (1909). The tension of metallic films deposited by electrolysis. Proc. R. Soc. Lond. A 82, 172–175.",
        url: "https://doi.org/10.1098/rspa.1909.0021",
      },
      {
        citation: "Janssen G. C. A. M. et al. (2009). Celebrating the 100th anniversary of the Stoney equation for film stress: Developments from polycrystalline steel strips to single crystal silicon wafers. Thin Solid Films 517, 1858–1867.",
        url: "https://doi.org/10.1016/j.tsf.2008.07.014",
      },
      {
        citation: "Freund L. B., Suresh S. (2004). Thin Film Materials: Stress, Defect Formation and Surface Evolution, ch. 2. Cambridge University Press.",
        url: "https://doi.org/10.1017/CBO9780511754715",
      },
    ],
  },
  {
    slug: "thermal-evaporation",
    title: "Thermal Evaporation",
    description: "Thermal evaporation of metals: vapour pressure (Alcock), Hertz–Knudsen flux, rate and thickness profile of a cosine source, mean free path, structure zone.",
    lede: "Thermal evaporation of metals: vapour pressure from the Alcock et al. fits, Hertz–Knudsen flux, growth rate and thickness profile from a small cosine source, mean free path and structure zone.",
    tier: "textbook",
    modelNote: "Alcock fits (±5 %). Free-evaporation flux (α ≤ 1) from a small cosine source onto a flat, parallel substrate; sticking 1, bulk density. No vapour cloud, gas scattering or source depletion. Metal zones.",
    references: [
      alcock,
      ohring("ch. 3 (Hertz–Knudsen flux, surface-source distribution, thickness uniformity)", "10.1016/b978-012524975-1/50006-9"),
      ohring("ch. 2 (mean free path of air)", "10.1016/b978-012524975-1/50005-7"),
      thornton,
    ],
  },
  {
    slug: "uv-blocking",
    title: "UV Blocking Filter",
    description: "UV-blocking filter: long-pass quarter-wave stacks in series reflect the UV and transmit the visible.",
    tier: "exact",
    modelNote: "Transfer matrix of long-pass edge-filter stacks in series covering the blocked band; lossless constant indices (real oxides absorb in the UV), normal incidence, semi-infinite substrate. No optimization.",
    references: [macleod("ch. 6 and ch. 7 (edge filters, extending the reflection zone)"), epstein],
  },
  {
    slug: "wavelength-separation",
    title: "Wavelength Separation",
    description: "Wavelength separation coatings combine quarter-wave stacks at different design wavelengths to reflect some bands and transmit others.",
    lede: "Wavelength separation coatings combine multiple quarter-wave stacks at different design wavelengths to reflect specific bands while transmitting others. Two stacks centered at λ₁ and λ₂ demonstrate dichroic behavior; their stop bands stay apart only above a minimum ratio λ₂/λ₁. The combined stack shows how reflectance bands add when cascaded.",
    tier: "exact",
    modelNote: "Transfer matrix of two (HL)^N quarter-wave stacks at λ₁ and λ₂, alone and cascaded, normal incidence, constant lossless indices. No matching layers between the stacks; a demonstration, not a dichroic design.",
    references: [macleod("ch. 2 and ch. 6 (high-reflectance zone width)")],
  },
  {
    slug: "wedge-film",
    title: "Wedge Thin Film",
    description: "Wedged thin films have a linearly varying thickness across the surface, creating fringes of equal thickness with spacing λ/(2n·tan α).",
    lede: "Wedged thin films have a linearly varying thickness across the surface, creating spatially varying interference. Used in optical testing (Newton's rings, Fizeau interferometry), linear-variable filters, and precision thickness measurement. The fringe spacing Δx = λ / (2n·tan α) determines the spatial period of constructive interference.",
    tier: "textbook",
    modelNote: "Thin-wedge approximation at normal incidence: each point is a plane-parallel film of the local thickness, with exact matrix R. Small angles only; beam tilt, fringe localization and coherence length are ignored.",
    references: [hecht("§9.4 (fringes of equal thickness)"), bornWolf("§7.5"), macleod("ch. 2")],
  },
  {
    slug: "wide-bandpass",
    title: "Wide Bandpass Filter",
    description: "Wide band-pass filter from a long-pass edge filter on one face and a short-pass on the other: 50 % points, width and peak transmittance.",
    tier: "exact",
    modelNote: "Long-pass and short-pass edge filters on the two faces, transfer matrix, lossless constant indices, normal incidence; faces added incoherently. No blockers outside the two reflection zones. With both stacks on one face the band is wider: 482 to 565 nm in Macleod (2010, Fig. 8.2), against 496 to 555 nm here.",
    references: [macleod("ch. 2 (incoherent reflection), ch. 7 (edge filters) and ch. 8 (band-pass filters)"), epstein],
  },
];
