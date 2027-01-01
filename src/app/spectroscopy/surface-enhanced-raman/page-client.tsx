"use client";

import SimpleLineChart from "../../../components/simple-line-chart";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { stokesWavelength } from "../../../physics/spectroscopy/raman";
import {
  poleAndEquator, sersEnhancement, silverSphereField, silverSpherePermittivity, silverSphereResonance,
} from "../../../physics/spectroscopy/sers";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const sci = (x: number) => (Number.isFinite(x) ? x.toPrecision(3) : "—");
const fix = (x: number, digits: number) => (Number.isFinite(x) ? x.toFixed(digits) : "—");
const perCm = 100; // 1 cm⁻¹ in 1/m
const WL_MIN = 300, WL_MAX = 1500;

export default function SurfaceEnhancedRamanPage() {
  const [laserRaw, setLaser] = useURLState("laserWavelength", 405);
  const [shiftRaw, setShift] = useURLState("ramanShift", 1000);
  const [radiusRaw, setRadius] = useURLState("radius", 10);
  const [distanceRaw, setDistance] = useURLState("distance", 0);
  const [nRaw, setN] = useURLState("mediumIndex", 1.33);

  const laserNm = clamp(laserRaw, WL_MIN, WL_MAX, 405);
  const shiftCm = clamp(shiftRaw, 0, 4000, 1000);
  const radiusNm = clamp(radiusRaw, 2, 100, 10);
  const distanceNm = clamp(distanceRaw, 0, 50, 0);
  const nm = clamp(nRaw, 1, 2, 1.33);
  const epsM = nm * nm;
  const a = radiusNm * 1e-9, d = distanceNm * 1e-9;

  const lambdaL = laserNm * 1e-9;
  const lambdaR = stokesWavelength(lambdaL, shiftCm * perCm);
  const epsL = silverSpherePermittivity(lambdaL, a);
  const epsR = silverSpherePermittivity(lambdaR, a);
  const laserField = silverSphereField(lambdaL, epsM, a, d);
  const field = poleAndEquator(laserField);
  const ef = sersEnhancement(laserField, silverSphereField(lambdaR, epsM, a, d));
  const resonanceNm = silverSphereResonance(epsM, a) * 1e9;
  const maxDeg = (ef.maxAngle * 180) / Math.PI;
  const maxWhere = !Number.isFinite(ef.max) ? "|E_L/E₀|² · |E_R/E₀|²"
    : maxDeg < 0.5 ? "At the pole (along the field)"
    : Math.abs(maxDeg - 90) < 0.5 ? `At the equator; ${sci(ef.pole)} at the pole`
    : `At ${fix(maxDeg, 1)}° from the field axis; ${sci(ef.pole)} at the pole`;

  const efAt = (lambda: number, dist: number) =>
    sersEnhancement(silverSphereField(lambda, epsM, a, dist), silverSphereField(stokesWavelength(lambda, shiftCm * perCm), epsM, a, dist));
  const round = (y: number) => Number(y.toPrecision(4));
  const wlMax = Math.max(900, laserNm + 50); // nm; extends past 900 so the laser marker stays on the curve
  const wls = Array.from({ length: 301 }, (_, i) => Number((300 + ((wlMax - 300) * i) / 300).toPrecision(6)));
  const spectrum = wls.map((w) => ({ w, e: efAt(w * 1e-9, d) }));
  const spectrumSeries = [
    { name: "EF, maximum over the surface", color: "#60a5fa", points: spectrum.map(({ w, e }) => ({ x: w, y: round(e.max) })) },
    { name: "EF averaged over the surface", color: "#34d399", points: spectrum.map(({ w, e }) => ({ x: w, y: round(e.average) })) },
    { name: "Current", color: "#fbbf24", showPoints: true, points: [{ x: laserNm, y: round(ef.max) }, { x: laserNm, y: round(ef.average) }] },
  ];
  const distMax = Math.max(20, 1.5 * distanceNm); // nm
  const dists = Array.from({ length: 101 }, (_, i) => Number(((distMax * i) / 100).toPrecision(6)));
  const decay = dists.map((x) => ({ x, e: efAt(lambdaL, x * 1e-9) }));
  const decaySeries = [
    { name: "EF, maximum over the surface", color: "#60a5fa", points: decay.map(({ x, e }) => ({ x, y: round(e.max) })) },
    { name: "EF averaged over the surface", color: "#34d399", points: decay.map(({ x, e }) => ({ x, y: round(e.average) })) },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Laser wavelength λ_L (nm)" value={laserRaw} onChange={setLaser} min={WL_MIN} max={WL_MAX} />
        <ValidatedNumberInput label="Raman shift (cm⁻¹)" value={shiftRaw} onChange={setShift} min={0} max={4000} />
        <ValidatedNumberInput label="Silver sphere radius a (nm)" value={radiusRaw} onChange={setRadius} min={2} max={100} />
        <ValidatedNumberInput label="Molecule distance from the surface d (nm)" value={distanceRaw} onChange={setDistance} min={0} max={50} step="0.1" />
        <ValidatedNumberInput label="Surrounding medium index n_m" value={nRaw} onChange={setN} min={1} max={2} step="0.01" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-4">
        <ResultCard label="SERS EF, maximum on the sphere" value={sci(ef.max)} subtext={maxWhere} />
        <ResultCard label="SERS EF, surface average" value={sci(ef.average)} subtext="Molecules spread evenly over the sphere" />
        <ResultCard label="Local intensity |E/E₀|² at λ_L" value={`${sci(field.pole)} (pole)`} subtext={`${sci(field.equator)} at the equator`} />
        <ResultCard label="Raman (Stokes) wavelength λ_R" value={`${fix(lambdaR * 1e9, 2)} nm`} />
        <ResultCard label="Silver ε at λ_L / λ_R" value={`${fix(epsL.re, 2)} + ${fix(epsL.im, 2)}i`} subtext={`${fix(epsR.re, 2)} + ${fix(epsR.im, 2)}i at λ_R (Yang et al. 2015)`} />
        <ResultCard label="Dipole resonance" value={`${fix(resonanceNm, 1)} nm`} subtext={`Extinction peak in n_m = ${fix(nm, 2)}`} />
      </div>
      <p className="mb-8 text-sm text-legend-2">
        Spheres of about 10 to 15 nm radius give the highest values. In smaller ones the electrons lose energy at the
        surface, and larger ones radiate more of it away, which also moves the resonance to the red.
        Gaps between particles (hot spots) give far larger but very local enhancements, which this model does not cover.
      </p>

      <SimpleLineChart title="Enhancement factor vs laser wavelength (Raman shift fixed)" xLabel="Laser wavelength (nm)" yLabel="SERS EF" yScale="log" series={spectrumSeries} />
      <div className="mt-6">
        <SimpleLineChart title={`Enhancement factor vs distance from the surface at ${fix(laserNm, 0)} nm`} xLabel="Distance d (nm)" yLabel="SERS EF" yScale="log" series={decaySeries} />
      </div>

      <div className="bg-module rounded-lg p-4 mt-6 text-sm text-legend space-y-1">
        <p className="font-mono text-legend">E_s = Σ Eₙ (i aₙ N⁽³⁾ₑ₁ₙ − bₙ M⁽³⁾ₒ₁ₙ), Eₙ = iⁿ(2n + 1)/(n(n + 1))</p>
        <p className="font-mono text-legend">ε = ε_bulk + ω_p²/(ω² + iωγ) − ω_p²/(ω² + iω(γ + v_F/a))</p>
        <p className="font-mono text-legend">EF ≈ |E(λ_L)/E₀|² · |E(λ_R)/E₀|² (the |E|⁴ approximation)</p>
        <p>
          The field is the sum of the laser beam and the wave the sphere scatters (Mie theory). Near the resonance the
          field grows most at the poles, along the laser polarization, and the Raman signal of a molecule there grows by
          the intensity enhancement twice, once at the laser and once at the Raman wavelength. Chemical (charge-transfer)
          enhancement adds to this and is not modelled. Silver data: Yang et al. (2015), template-stripped films, with the
          extra damping v_F/a at the surface of the sphere. Real colloids are lossier: with the resonance width measured
          on a silver sphere 31 nm across, the maximum is about three times lower than here.
        </p>
      </div>
    </>
  );
}
