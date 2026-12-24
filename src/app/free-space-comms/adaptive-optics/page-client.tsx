"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  actuatorPitch, dmFittingVariance, friedParameter, greenwoodFrequency, isoplanaticAngle, longExposureStrehl, servoLagVariance, strehlRatio,
  rytovVariance, uncorrectedPhaseVariance, aoResidualVariance,
} from "../../../physics/free-space-comms/turbulence";

const fmt = (x: number, digits = 3) =>
  !Number.isFinite(x) ? "—" : x === 0 ? "0" : Math.abs(x) >= 0.01 && Math.abs(x) < 1e5 ? x.toPrecision(digits) : x.toExponential(2);

export default function AdaptiveOpticsPage() {
  const [c2n, setC2n] = useURLState("c2n", 1e-14, { min: 1e-18, max: 1e-11 }); // m^(−2/3)
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 200, max: 20000 }); // nm
  const [range, setRange] = useURLState("range", 1, { min: 0.001, max: 1000 }); // km
  const [diameter, setDiameter] = useURLState("diameter", 10, { min: 0.1, max: 1000 }); // cm
  const [aoActuators, setAoActuators] = useURLState("aoActuators", 127, { min: 10, max: 100000 });
  const [aoBandwidth, setAoBandwidth] = useURLState("aoBandwidth", 500, { min: 1, max: 100000 }); // Hz, closed-loop −3 dB
  const [windSpeed, setWindSpeed] = useURLState("windSpeed", 10, { min: 0.1, max: 100 }); // m/s

  const calc = useMemo(() => {
    const lambda = wavelength * 1e-9;
    const L = range * 1e3;
    const D = diameter * 1e-2;
    const r0 = friedParameter(c2n, lambda, L);
    const fG = greenwoodFrequency(windSpeed, r0);
    const sigma2Open = uncorrectedPhaseVariance(D, r0);
    const pitch = actuatorPitch(D, aoActuators);
    const sigma2Fit = dmFittingVariance(pitch, r0);
    const sigma2Servo = servoLagVariance(fG, aoBandwidth);
    const sigma2AO = aoResidualVariance(sigma2Fit, sigma2Servo, sigma2Open);
    const rytov = rytovVariance(c2n, lambda, L);
    const strehlNoAO = longExposureStrehl(D, r0);
    const strehlAO = strehlRatio(sigma2AO, D, r0);
    return {
      r0, DoverR0: D / r0, pitch, fG, rytov, theta0: isoplanaticAngle(c2n, lambda, L),
      sigma2Open, sigma2Fit, sigma2Servo, sigma2AO, strehlNoAO, strehlAO, uncorrected: sigma2Fit + sigma2Servo >= sigma2Open, improvement: strehlAO / strehlNoAO,
    };
  }, [c2n, wavelength, range, diameter, aoActuators, aoBandwidth, windSpeed]);

  const plotData = useMemo(() => {
    const lambda = wavelength * 1e-9;
    const L = range * 1e3;
    // Log-spaced C_n² over the input range 1e-18 to 1e-11 m^(−2/3).
    const cn2s = Array.from({ length: 141 }, (_, i) => 10 ** (-18 + (7 * i) / 140));
    const r0s = cn2s.map((cn2) => friedParameter(cn2, lambda, L) * 100);
    return [
      { x: cn2s, y: r0s, type: "scatter", mode: "lines", name: "r₀", line: { color: "#06b6d4", width: 2 } },
      { x: [cn2s[0], cn2s[cn2s.length - 1]], y: [diameter, diameter], type: "scatter", mode: "lines", name: "Aperture D",
        line: { color: "#f43f5e", dash: "dash" } },
      { x: [c2n], y: [friedParameter(c2n, lambda, L) * 100], type: "scatter", mode: "markers", name: "Current",
        marker: { color: "#facc15", size: 10 } },
    ];
  }, [c2n, wavelength, range, diameter]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ValidatedNumberInput label="Cn² (m⁻²ᐟ³)" value={c2n} onChange={setC2n} min={1e-18} max={1e-11} step="any" />
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={200} max={20000} />
        <ValidatedNumberInput label="Range (km)" value={range} onChange={setRange} min={0.001} max={1000} step="0.1" />
        <ValidatedNumberInput label="Aperture Diameter (cm)" value={diameter} onChange={setDiameter} min={0.1} max={1000} />
        <ValidatedNumberInput label="DM Actuators in the Pupil" value={aoActuators} onChange={setAoActuators} min={10} max={100000} step="1" />
        <ValidatedNumberInput label="AO Bandwidth f₃dB (Hz)" value={aoBandwidth} onChange={setAoBandwidth} min={1} max={100000} />
        <ValidatedNumberInput label="Wind Speed (m/s)" value={windSpeed} onChange={setWindSpeed} min={0.1} max={100} step="0.5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <ResultCard label="Fried parameter r₀" value={`${fmt(calc.r0 * 100)} cm`} subtext={`D/r₀ = ${fmt(calc.DoverR0)}`} />
        <ResultCard label="Greenwood frequency f_G" value={`${fmt(calc.fG)} Hz`} subtext="0.427 v/r₀" />
        <ResultCard label="Isoplanatic angle θ₀" value={`${fmt(calc.theta0 * 1e6)} µrad`} />
        <ResultCard label="Strehl (no AO)" value={fmt(calc.strehlNoAO)} subtext={`σ² = 1.03 (D/r₀)^5/3 = ${fmt(calc.sigma2Open)} rad²`} />
        <ResultCard label="Strehl (with AO)" value={fmt(calc.strehlAO)}
          subtext={`pitch ${fmt(calc.pitch * 1e3)} mm; σ²_fit = ${fmt(calc.sigma2Fit)}, σ²_servo = ${fmt(calc.sigma2Servo)} rad²`} />
        <ResultCard label="AO improvement" value={`${fmt(calc.improvement)}×`} />
        <ResultCard label="Rytov variance σ_R²" value={fmt(calc.rytov)} />
      </div>

      {aoBandwidth < calc.fG && (
        <div role="alert" className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-4 text-sm text-legend">
          Loop bandwidth below the Greenwood frequency: (f_G/f₃dB)^(5/3) is a high-bandwidth asymptote, so the
          residual is capped at the open-loop variance (a first-order loop&apos;s |1 − H|² ≤ 1 never amplifies the
          phase).
        </div>
      )}
      {calc.uncorrected && (
        <div role="alert" className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-4 text-sm text-legend">
          The fitting and servo errors are as large as the uncorrected wavefront error: the loop corrects nothing, and the
          Strehl ratio is that without AO.
        </div>
      )}
      {calc.rytov > 0.5 && (
        <div role="alert" className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-4 text-sm text-legend">
          Strong scintillation (σ_R² = {fmt(calc.rytov)}): amplitude fluctuations are not modelled and the Strehl is
          optimistic.
        </div>
      )}

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <h2 className="text-lg font-semibold mb-3">Fried parameter vs Cn²</h2>
        <ChartPanel bare data={plotData} layout={{
          xaxis: { title: "Cn² (m⁻²ᐟ³)", color: "#9ca3af", gridcolor: "#374151", type: "log" },
          yaxis: { title: "Length (cm)", color: "#9ca3af", gridcolor: "#374151", type: "log" },
          paper_bgcolor: "transparent", plot_bgcolor: "transparent",
          margin: { t: 20, r: 20, b: 50, l: 60 }, font: { color: "#9ca3af" }, legend: { x: 0.7, y: 0.98 },
        }} />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 text-sm text-legend space-y-2">
        <h2 className="text-lg font-semibold">Model</h2>
        <p className="font-mono">r₀ = (0.423 k² Cn² L)^(−3/5),   θ₀ = (2.91 · 3/8 · k² Cn² L^(8/3))^(−3/5),   f_G = 0.427 v/r₀</p>
        <p className="font-mono">d = D√(π/4N),   σ²_fit = 0.28 (d/r₀)^(5/3),   σ²_servo = (f_G/f₃dB)^(5/3)</p>
        <p className="font-mono">With AO: S ≈ e^(−σ²) + (1 − e^(−σ²)) / (1 + (D/r₀)²)</p>
        <p className="font-mono">No AO: S = (16/π) ∫₀¹ x [arccos x − x√(1 − x²)] exp(−3.44 (xD/r₀)^(5/3)) dx</p>
        <p>
          Plane-wave r₀ and θ₀ for a horizontal path with constant Cn² (Andrews &amp; Phillips, <em>Laser Beam
          Propagation through Random Media</em>, 2nd ed., 2005). The uncorrected variance 1.03 (D/r₀)^(5/3) is Noll&apos;s (JOSA 66, 207, 1976). The N actuators of a
          continuous-facesheet mirror fill the pupil on a square grid of pitch d, and its fitting error is 0.28 (d/r₀)^(5/3)
          (Hudgin, JOSA 67, 393, 1977, eq. 27, read from the Fig. 1 graph; Hardy, <em>Adaptive Optics for Astronomical Telescopes</em>, 1998). κ = 0.28 is for
          pyramid-shaped influence functions; Gaussian ones give ≈ 0.23 (Tyson&apos;s table in Berdeu et al., A&amp;A 674,
          A112, 2023). The zonal law sits about 10 % below Noll&apos;s residual after the first N Zernike modes and needs
          many actuators (N ≥ 10 here); a hexagonal grid has a 7.5 % larger pitch. The servo-lag variance of a first-order loop depends only on f_G/f₃dB (Greenwood,
          JOSA 67, 390, 1977). The Strehl ratio with AO adds the seeing halo to the Maréchal core (Parenti &amp; Sasiela,
          JOSA A 11, 288, 1994). That formula is made for corrected light and reads high when little is corrected (σ² near the
          uncorrected variance). Without AO the Strehl ratio is the long-exposure average over the turbulence (Fried, JOSA 56, 1372,
          1966): 0.445 at D = r₀, and (r₀/D)² for D ≫ r₀.
        </p>
        <p className="text-legend-3">
          Not modelled: wavefront-sensor noise, anisoplanatism, scintillation (which degrades wavefront sensing once
          σ_R² ≳ 0.5) and a turbulence profile other than a uniform path with one wind speed.
        </p>
      </div>
    </>
  );
}
