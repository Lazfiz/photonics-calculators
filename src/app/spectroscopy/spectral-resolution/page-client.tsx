"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { airyTransmission, spectralResolutionByMode } from "../../../physics/spectroscopy/spectral-resolution";

const DEG = Math.PI / 180;
const fmt = (x: number, digits = 3) =>
  !Number.isFinite(x) ? "—" : x === 0 ? "0" : Math.abs(x) >= 0.01 && Math.abs(x) < 1e5 ? x.toPrecision(digits) : x.toExponential(2);
/** A wavelength interval given in m, shown in pm below 0.1 nm. */
const fmtDl = (m: number) => (!Number.isFinite(m) ? "—" : m < 1e-10 ? `${fmt(m * 1e12)} pm` : `${fmt(m * 1e9)} nm`);

const chartLayout = (xTitle: string, yTitle: string, yRange?: number[]) => ({
  paper_bgcolor: "transparent", plot_bgcolor: "transparent",
  font: { color: "#9ca3af" },
  xaxis: { title: xTitle, gridcolor: "#374151" },
  yaxis: { title: yTitle, gridcolor: "#374151", ...(yRange ? { range: yRange } : {}) },
  margin: { t: 30, r: 30, b: 50, l: 70 }, legend: { bgcolor: "transparent" },
});

export default function SpectralResolutionPage() {
  const [mode, setMode] = useURLState("mode", "grating");
  const [grooveDensity, setGrooveDensity] = useURLState("grooveDensity", 1200, { min: 10, max: 10000 }); // lines/mm
  const [focalLength, setFocalLength] = useURLState("focalLength", 500, { min: 10, max: 10000 }); // mm
  const [slitWidth, setSlitWidth] = useURLState("slitWidth", 25, { min: 1, max: 10000 }); // µm
  const [order, setOrder] = useURLState("order", 1, { min: 1, max: 10 });
  const [gratingWL, setGratingWL] = useURLState("gratingWL", 500, { min: 100, max: 100000 }); // nm, central wavelength in every mode
  const [centralAngle, setCentralAngle] = useURLState("centralAngle", 10, { min: -80, max: 80 }); // incidence angle, degrees
  const [gratingWidth, setGratingWidth] = useURLState("gratingWidth", 50, { min: 0.1, max: 1000 }); // illuminated ruled width, mm
  const [dispersion, setDispersion] = useURLState("dispersion", 1e-4, { min: 1e-7, max: 1 }); // prism angular dispersion, rad/nm
  const [beamWidth, setBeamWidth] = useURLState("beamWidth", 25, { min: 0.1, max: 1000 }); // beam width leaving the prism, mm
  const [finesse, setFinesse] = useURLState("finesse", 50, { min: 2, max: 1e6 });
  const [fsrNm, setFsrNm] = useURLState("fsrNm", 0.05, { min: 1e-6, max: 1000 });

  const [pixelWidth, setPixelWidth] = useURLState("pixelWidth", 0, { min: 0, max: 1000 }); // µm, 0 = no array detector
  const [pixelsPerLine, setPixelsPerLine] = useURLState("pixelsPerLine", 3, { min: 1, max: 10 });

  const lambda = gratingWL * 1e-9;
  const w = slitWidth * 1e-6;
  const f = focalLength * 1e-3;

  const calc = useMemo(() => spectralResolutionByMode({
    mode, lambda, slitWidth: w, focalLength: f, grooveSpacing: 1e-3 / grooveDensity, order, incidence: centralAngle * DEG,
    gratingWidth: gratingWidth * 1e-3, angularDispersion: dispersion * 1e9, beamWidth: beamWidth * 1e-3, fsr: fsrNm * 1e-9, finesse,
    pixelWidth: pixelWidth * 1e-6, pixelsPerLine,
  }), [mode, lambda, w, f, grooveDensity, centralAngle, order, gratingWidth, dispersion, beamWidth, finesse, fsrNm, pixelWidth, pixelsPerLine]);

  const chartData = useMemo(() => {
    if (calc.kind === "fp") {
      const fsr = fsrNm * 1e-9;
      const lim = 1.2 * fsr;
      const base = Array.from({ length: 1201 }, (_, i) => -lim + (i * 2.4 * fsr) / 1200);
      // Dense samples around each peak (±5 FWHM-ish) so peaks of high finesse are not one-sample spikes.
      const dense: number[] = [];
      for (const c of [-fsr, 0, fsr]) {
        const half = (5 * fsr) / finesse;
        for (let i = 0; i <= 200; i++) {
          const v = c - half + (2 * half * i) / 200;
          if (v >= -lim && v <= lim) dense.push(v);
        }
      }
      const x = [...base, ...dense].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v !== a[i - 1]);
      return [
        { x: x.map((v) => (lambda + v) * 1e9), y: x.map((v) => airyTransmission(v, fsr, finesse)), type: "scatter", mode: "lines",
          name: "Airy transmission", line: { color: "#34d399", width: 2 } },
      ];
    }
    if (calc.kind !== "dispersive") return [];
    // δλ vs slit width: the slit term grows linearly, the diffraction and pixel limits are floors.
    const matched = (Math.max(calc.diff, calc.pixel) / calc.slit) * slitWidth; // µm where the slit term reaches the higher floor
    const xMax = Math.max(4 * slitWidth, 2 * matched);
    const x = Array.from({ length: 101 }, (_, i) => (i * xMax) / 100);
    const slitNm = x.map((xi) => (calc.slit * (xi / slitWidth)) * 1e9);
    const yMax = Math.max(...slitNm, calc.diff * 1e9, calc.pixel * 1e9);
    return [
      { x, y: slitNm, type: "scatter", mode: "lines", name: "Slit-limited", line: { color: "#60a5fa", width: 2 } },
      { x: [0, xMax], y: [calc.diff * 1e9, calc.diff * 1e9], type: "scatter", mode: "lines", name: "Diffraction limit",
        line: { color: "#f87171", width: 2, dash: "dash" } },
      ...(calc.pixel > 0 ? [{ x: [0, xMax], y: [calc.pixel * 1e9, calc.pixel * 1e9], type: "scatter", mode: "lines", name: "Pixel limit",
        line: { color: "#34d399", width: 2, dash: "dashdot" } }] : []),
      { x: [slitWidth, slitWidth], y: [0, yMax], type: "scatter", mode: "lines", name: `Slit ${slitWidth} µm`,
        line: { color: "#fbbf24", width: 1.5, dash: "dot" } },
    ];
  }, [calc, slitWidth, lambda, fsrNm, finesse]);

  // Exact Airy FWHM = (2·FSR/π)·asin(π/(2ℱ)); no half maximum exists for ℱ < π/2.
  const airyFwhm = (2 * fsrNm * 1e-9 / Math.PI) * Math.asin(Math.PI / (2 * finesse));

  const limitedBy = calc.kind === "dispersive" ? (calc.res === calc.slit ? "slit-limited" : calc.res === calc.diff ? "diffraction-limited" : "pixel-limited") : "";

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Instrument Type</span>
          <select value={mode} onChange={(e) => setMode(e.target.value)}
            className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            <option value="grating">Diffraction Grating</option>
            <option value="prism">Prism</option>
            <option value="fabry-perot">Fabry-Pérot</option>
          </select>
        </label>
        <ValidatedNumberInput label="Central Wavelength (nm)" value={gratingWL} onChange={setGratingWL} min={100} max={100000} />
        {mode === "grating" && <>
          <ValidatedNumberInput label="Groove Density (lines/mm)" value={grooveDensity} onChange={setGrooveDensity} min={10} max={10000} />
          <ValidatedNumberInput label="Diffraction Order" value={order} onChange={setOrder} min={1} max={10} step="1" />
          <ValidatedNumberInput label="Incidence Angle α (°)" value={centralAngle} onChange={setCentralAngle} min={-80} max={80} />
          <ValidatedNumberInput label="Illuminated Grating Width (mm)" value={gratingWidth} onChange={setGratingWidth} min={0.1} max={1000} />
        </>}
        {mode !== "fabry-perot" && <>
          <ValidatedNumberInput label="Slit Width (µm)" value={slitWidth} onChange={setSlitWidth} min={1} max={10000} />
          <ValidatedNumberInput label="Focal Length (mm)" value={focalLength} onChange={setFocalLength} min={10} max={10000} />
          <ValidatedNumberInput label="Detector Pixel Width (µm, 0 = no pixels)" value={pixelWidth} onChange={setPixelWidth} min={0} max={1000} />
          <ValidatedNumberInput label="Pixels Across the Narrowest Line" value={pixelsPerLine} onChange={setPixelsPerLine} min={1} max={10} />
        </>}
        {mode === "prism" && <>
          <ValidatedNumberInput label="Angular Dispersion dθ/dλ (rad/nm)" value={dispersion} onChange={setDispersion} min={1e-7} max={1} step="0.00001" />
          <ValidatedNumberInput label="Beam Width Leaving the Prism (mm)" value={beamWidth} onChange={setBeamWidth} min={0.1} max={1000} />
        </>}
        {mode === "fabry-perot" && <>
          <ValidatedNumberInput label="Finesse ℱ" value={finesse} onChange={setFinesse} min={2} max={1e6} step="1" />
          <ValidatedNumberInput label="FSR (nm)" value={fsrNm} onChange={setFsrNm} min={1e-6} max={1000} step="0.01" />
        </>}
      </div>

      {calc.kind === "unreachable" ? (
        <div className="mb-8 rounded-lg border border-signal/50 bg-signal/10 p-4 text-sm text-legend">
          Order {order} does not propagate: mλ/d − sin α = {fmt(order * gratingWL * 1e-6 * grooveDensity - Math.sin(centralAngle * DEG))} lies
          outside [−1, 1].{" "}
          {calc.maxOrder >= 1 ? `The highest order at this incidence angle is ${calc.maxOrder}.` : "No diffracted order propagates at this wavelength; use fewer lines/mm."}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3 mb-8">
          <ResultCard label="Spectral Resolution δλ" value={fmtDl(calc.res)}
            subtext={calc.kind === "fp"
              ? `FSR/ℱ (ℱ ≫ 1); Airy FWHM ${Number.isFinite(airyFwhm) ? `= ${fmtDl(airyFwhm)}` : "undefined (ℱ < π/2)"}`
              : limitedBy || undefined} />
          <ResultCard label="Resolving Power λ/δλ" value={fmt(lambda / calc.res, 4)} />
          <ResultCard label="Resolution (wavenumber)" value={`${fmt((calc.res / lambda ** 2) * 1e-2)} cm⁻¹`} />
          {calc.kind === "dispersive" && <>
            <ResultCard label="Slit-Limited Bandpass" value={fmtDl(calc.slit)} subtext={mode === "grating" ? "w·cos α/cos β × reciprocal linear dispersion (anamorphic r)" : "w × reciprocal linear dispersion"} />
            <ResultCard label="Diffraction Limit" value={fmtDl(calc.diff)}
              subtext={mode === "grating" ? `λ/(mN), N = ${Math.round(gratingWidth * grooveDensity).toLocaleString()} grooves` : "λ/(D · dθ/dλ)"} />
            {calc.pixel > 0 && <ResultCard label="Pixel Limit" value={fmtDl(calc.pixel)} subtext="pixels per line × pixel width × reciprocal linear dispersion" />}
            <ResultCard label="Reciprocal Linear Dispersion" value={`${fmt(calc.recipLinear * 1e6)} nm/mm`}
              subtext={mode === "grating" ? `β = ${fmt(calc.beta / DEG)}°` : undefined} />
          </>}
        </div>
      )}

      {chartData.length > 0 && (
        <div className="bg-module rounded-lg p-4 mb-6">
          <h2 className="text-lg font-semibold mb-3">{calc.kind === "fp" ? "Fabry-Pérot Transmission" : "Bandpass vs Slit Width"}</h2>
          <ChartPanel data={chartData} layout={calc.kind === "fp"
            ? chartLayout("Wavelength (nm)", "Transmission", [0, 1.05])
            : chartLayout("Slit width (µm)", "δλ (nm)")} />
        </div>
      )}

      <div className="bg-module border border-seam rounded-lg p-4 text-sm text-legend space-y-2">
        <h2 className="text-lg font-semibold">Model</h2>
        <p className="font-mono">Grating: mλ = d(sin α + sin β),   δλ_slit = w·d·cos α / (m·f),   δλ_diff = λ / (mN)</p>
        <p className="font-mono">Prism: δλ_slit = w / (f · dθ/dλ),   δλ_diff = λ / (D · dθ/dλ) = λ / (b·|dn/dλ|)</p>
        <p className="font-mono">Fabry-Pérot: δλ = FSR / ℱ,   T = 1 / [1 + (2ℱ/π)² sin²(π Δλ / FSR)]</p>
        <p>
          Collimator and camera have the same focal length f. A grating images the slit r = cos α/cos β times its
          width (anamorphic magnification; r = 1 for a prism at minimum deviation), and the slit image times the
          reciprocal linear dispersion d·cos β/(m·f) is the slit-limited bandpass. Diffraction by the illuminated aperture sets a floor (Rayleigh
          criterion: resolving power mN for a grating, b·|dn/dλ| for a prism of base b). On an array detector
          a line has to cover several pixels: about two is the minimum (Robertson 2017), and many instruments are designed
          for three. The resolution shown is the largest of these limits, an approximation: the real line shape is the slit image convolved with the diffraction
          pattern and the pixels, broadened further by aberrations, which are not modelled. Widening the slit
          past the point where its line crosses the higher floor costs resolution for throughput.
        </p>
        <p className="text-legend-3">
          References: C. Palmer, E. Loewen, <em>Diffraction Grating Handbook</em>, 6th ed. (Newport, 2005), ch. 2;
          E. Hecht, <em>Optics</em>, 5th ed., §9.6.1 (Fabry-Pérot);
          J. G. Robertson, <em>Publ. Astron. Soc. Aust.</em> 34, e035 (2017) (pixels per line width).
        </p>
      </div>
    </>
  );
}
