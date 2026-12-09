// Physics for the design mockups only (not used by the site). The NOHD here is the site's own model, exact for a
// visible CW beam (400–700 nm) and 1.8e-5 s ≤ t < 10 s, where the retinal thermal limit governs (ICNIRP 2013 Table 5,
// small source: H = 18 t^0.75 J/m², averaged over a 7 mm aperture). Defaults give 99.75 m and 9.98 cm, as the site.
(function () {
  const D = 7e-3; // limiting aperture, m

  /** Retinal thermal MPE as irradiance, W/m², 400–700 nm, t in s. */
  function mpeIrradiance(t) {
    return (18 * Math.pow(t, 0.75)) / t;
  }

  /** 1/e² beam diameter at range r (m), Gaussian growth with the waist at the aperture. */
  function beamDiameter(a, phi, r) {
    return Math.sqrt(a * a + (r * phi) * (r * phi));
  }

  /** Exposure / limit at range r: power through the 7 mm aperture over the limit's power. */
  function hazardRatio(p, r) {
    const d = beamDiameter(p.a, p.phi, r);
    const inAperture = p.P * p.SF * (1 - Math.exp((-2 * D * D) / (d * d)));
    return inAperture / ((mpeIrradiance(p.t) * Math.PI * D * D) / 4);
  }

  /**
   * NOHD, m, for p = { P (W), a (m, 1/e² diameter), phi (rad, full 1/e² divergence), t (s), SF }.
   * Returns { nohd, diameterAtNohd (m), mpe (W/m²), H (J/m²), rayleigh: a/phi (m), maxSafePower (W, at the aperture) }.
   */
  function nohd(p) {
    const E = mpeIrradiance(p.t);
    const x = (E * Math.PI * D * D) / (4 * p.P * p.SF);
    let r = 0, d = NaN;
    if (x < 1) {
      const d2 = (-2 * D * D) / Math.log(1 - x);
      d = Math.sqrt(d2);
      r = d2 > p.a * p.a ? (p.phi > 0 ? Math.sqrt(d2 - p.a * p.a) / p.phi : Infinity) : 0;
    }
    return {
      nohd: r, diameterAtNohd: r > 0 ? d : NaN, mpe: E, H: E * p.t, rayleigh: p.a / p.phi,
      maxSafePower: (E * Math.PI * D * D) / 4 / (1 - Math.exp((-2 * D * D) / (p.a * p.a))) / p.SF,
    };
  }

  /** Approximate sRGB of a spectral line, nm (380–780; dim at the ends), as "rgb(r, g, b)". After Dan Bruton (1996). */
  function wavelengthToRGB(nm) {
    let r = 0, g = 0, b = 0;
    if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else if (nm <= 780) { r = 1; }
    const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 700 ? 0.3 + (0.7 * (780 - nm)) / 80 : 1;
    const c = (v) => Math.round(255 * Math.pow(Math.max(0, v * f), 0.8));
    return `rgb(${c(r)}, ${c(g)}, ${c(b)})`;
  }

  window.Optics = { D, mpeIrradiance, beamDiameter, hazardRatio, nohd, wavelengthToRGB };
})();
