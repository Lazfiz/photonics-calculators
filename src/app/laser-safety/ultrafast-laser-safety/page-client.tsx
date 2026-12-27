"use client";

import { useMemo } from "react";
import { fmtDistance, fmtEnergy, fmtNum, fmtPower, LIMIT_LABELS } from "../../../components/eye-limit-labels";
import IecUvNote from "../../../components/iec-uv-note";
import LaserSafetyDisclaimer from "../../../components/laser-safety-disclaimer";
import PulseTrainChart from "../../../components/pulse-train-chart";
import PulseTrainTable from "../../../components/pulse-train-table";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { T_MAX } from "../../../physics/laser-safety/eye-exposure-limits";
import { rangeToDiameter, roundBeam } from "../../../physics/laser-safety/hazard-distance";
import { pulseTrainLimits, pulseTrainSafeDiameter } from "../../../physics/laser-safety/pulse-train";

const RULE_NAMES = { 1: "single pulse", 2: "average power", 3: "C_P × single pulse" } as const;

export default function UltrafastLaserSafetyPage() {
  const [pulseEnergyRaw, setPulseEnergy] = useURLState("pulseEnergy", 0.0125, { min: 0, max: 1e12 }); // µJ
  const [repRateRaw, setRepRate] = useURLState("repRate", 80, { min: 0, max: 1e9 }); // MHz
  const [pulseWidthRaw, setPulseWidth] = useURLState("pulseWidth", 100, { min: 1, max: 1e15 }); // fs
  const [wavelength, setWavelength] = useURLState("wavelength", 800, { min: 180, max: 1000000 }); // nm
  const [beamDiaRaw, setBeamDia] = useURLState("beamDia", 2, { min: 0.001, max: 1e4 }); // mm, 1/e²
  const [divergenceRaw, setDivergence] = useURLState("divergence", 1, { min: 0, max: 1000 }); // mrad, 1/e² full angle
  const [exposureRaw, setExposure] = useURLState("exposureTime", 10, { min: 1e-15, max: 30000 }); // s

  // URL values aren't range-checked: clamp them here. SI inside; physics in src/physics/laser-safety/pulse-train.ts.
  const lambda = wavelength * 1e-9;
  const Q = Math.max(pulseEnergyRaw, 0) * 1e-6;
  const tau = Math.max(pulseWidthRaw, 1) * 1e-15;
  const prf = Math.max(repRateRaw, 0) * 1e6;
  const T = Math.min(Math.max(exposureRaw, tau), T_MAX);
  const d = Math.max(beamDiaRaw, 1e-3) * 1e-3;
  const phi = Math.max(divergenceRaw, 0) * 1e-3;
  const overlap = prf * tau > 1;

  const train = useMemo(() => ({ duration: tau, prf, exposure: T }), [tau, prf, T]);
  const result = useMemo(() => pulseTrainLimits(lambda, d, train), [lambda, d, train]);
  const covered = result.limits.length > 0 && Number.isFinite(result.qMax);
  const ratio = Q / result.qMax;
  const od = ratio > 1 ? Math.log10(ratio) : 0;
  // The single-pulse rule on its own, as an ultrafast safety check often stops there.
  const singleOnly = Math.min(...result.limits.map((l) => l.singlePulse));
  const odSingle = Q > singleOnly ? Math.log10(Q / singleOnly) : 0;
  const nohd = useMemo(() => {
    const dSafe = pulseTrainSafeDiameter(lambda, Q, train);
    return rangeToDiameter(roundBeam(d, phi), dSafe);
  }, [lambda, Q, train, d, phi]);

  return (
    <>
      <LaserSafetyDisclaimer />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ValidatedNumberInput label="Pulse energy (µJ)" value={pulseEnergyRaw} onChange={setPulseEnergy} min={0} max={1e12} step="any" />
        <ValidatedNumberInput label="Repetition rate (MHz, 0 = one pulse)" value={repRateRaw} onChange={setRepRate} min={0} max={1e9} step="any" />
        <ValidatedNumberInput label="Pulse duration (fs)" value={pulseWidthRaw} onChange={setPulseWidth} min={1} max={1e15} step="any" />
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={180} max={1000000} step="any" />
        <ValidatedNumberInput label="Beam diameter, 1/e² (mm)" value={beamDiaRaw} onChange={setBeamDia} min={0.001} max={1e4} step="any" />
        <ValidatedNumberInput label="Full-angle divergence, 1/e² (mrad)" value={divergenceRaw} onChange={setDivergence} min={0} max={1000} step="any" />
        <ValidatedNumberInput label="Exposure time (s)" value={exposureRaw} onChange={setExposure} min={1e-15} max={30000} step="any" />
      </div>

      {overlap ? (
        <p className="text-signal mb-4">The pulses overlap: the repetition rate times the pulse duration is above 1.</p>
      ) : !covered ? (
        <p className="text-signal mb-4">The eye limits cover 180 nm to 1 mm.</p>
      ) : (
        <>
          <IecUvNote lambda={lambda} t={result.pulses > 1 ? T : tau} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">
            <ResultCard label="Average power" value={fmtPower(Q * prf)} subtext={`Peak power E/τ: ${fmtPower(Q / tau)}`} />
            <ResultCard
              label="Max energy per pulse"
              value={fmtEnergy(result.qMax)}

              subtext={`${result.limiting ? LIMIT_LABELS[result.limiting] : ""}, ${result.rule ? RULE_NAMES[result.rule] : ""}`}
            />
            <ResultCard
              label="Eyewear OD needed"
              value={ratio > 1 ? fmtNum(od) : "0 (within)"}
              status={ratio > 1 ? "red" : "green"}
              subtext={`At the output, ${fmtNum(T)} s. The single-pulse rule alone ${odSingle > 0 ? `gives OD ${fmtNum(odSingle)}` : "would call it safe"}`}
            />
            <ResultCard
              label="NOHD"
              value={nohd === Infinity ? "∞ (the beam doesn't spread)" : nohd === 0 ? "0 — within at the output" : fmtDistance(nohd)}
              status={nohd === 0 ? "green" : "red"}
              subtext="Direct beam, diameter √(a² + (rφ)²)"
            />
          </div>
          <PulseTrainTable result={result} value={Q} />
        </>
      )}

      <div className="text-sm text-legend-2 mb-8 space-y-2">
        <p>
          A mode-locked oscillator puts tens of millions of pulses into the eye each second, so the average power, not the
          single pulse, sets the limit: ICNIRP 2013&apos;s rule 2 holds every group of pulses to the limit for the time it
          spans, up to the whole exposure. Pulses closer together than T_i (5 µs below 1050 nm, 13 µs from 1050 nm) also count as
          one pulse for the C_P rule. The single-pulse limits below 1 ns are ICNIRP 2013 Table 5&apos;s: 1 mJ/m² over the
          7 mm pupil from 100 fs to 10 ps (× C_C from 1050 nm; no C_A), 2 C_A mJ/m² from 10 ps (20 C_C mJ/m² at 1050–1400 nm); shorter than 100 fs, and
          on the cornea and anterior segment below 1 ns, the irradiance is held at the shortest tabulated value. For the
          cornea (below 400 nm and above 1400 nm) ICNIRP 2013 (p. 287) also advises, as a conservative interim guideline,
          keeping sub-ns exposures below 10 % of the 1 ns limit, and as a conservative interim approach the same for the
          skin; the page applies it to the cornea and to the anterior segment at 700–1400 nm (twice the skin limit, Table 5
          note d), where it binds before the retinal limit near 1350–1400 nm. A beam under 1 mm (1/e diameter, d/√2 for the 1/e² d) is held to its peak on the cornea below 0.35 s (ICNIRP 2013 Table 5 note c).
        </p>
        <p>
          Below 10 ps the retina is damaged by non-linear effects (laser-induced breakdown) rather than heat, which is why
          ICNIRP drops C_A there; it states that its limits also preclude non-linear injury. Eyewear for ultrafast lasers
          must keep its OD at the peak power: absorbing filters can saturate or bleach, so EN 207 tests mode-locked lasers separately (&quot;M&quot;). Use 0.25 s for an accidental
          glance at a visible beam and 10 s for the near infrared. Not modelled: pulse bursts, supercontinuum and harmonic
          lines (see the multiple-wavelength page), atmospheric attenuation, focusing optics.
        </p>
      </div>

      {covered && !overlap ? (
        <div className="bg-module rounded-lg p-4">
          <PulseTrainChart lambda={lambda} d={d} duration={tau} exposure={T} energy={Q} prf={prf} />
          <p className="text-xs text-legend-3 mt-2">
            Largest energy per pulse against the repetition rate at the output, for this pulse duration and exposure. Which
            rule binds depends on the train: for exposures longer than 0.25 s the C_P rule usually binds first as the rate
            rises, then the group (rule 2) rule at high rates.
          </p>
        </div>
      ) : null}
    </>
  );
}
