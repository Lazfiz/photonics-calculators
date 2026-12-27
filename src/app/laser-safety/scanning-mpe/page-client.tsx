"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import { fmtDistance, fmtNum, fmtPower, fmtTime, LIMIT_LABELS, segmentedLine } from "../../../components/eye-limit-labels";
import IecUvNote from "../../../components/iec-uv-note";
import LaserSafetyDisclaimer from "../../../components/laser-safety-disclaimer";
import PulseTrainTable from "../../../components/pulse-train-table";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { AVERSION_TIME, unintendedExposureTime, unintendedTimeWarning } from "../../../physics/laser-safety/aversion-response";
import { exposureDuration, T_MAX } from "../../../physics/laser-safety/eye-exposure-limits";
import { axisDiameterAt } from "../../../physics/laser-safety/hazard-distance";
import { angularScan, scannedBeamLimits, stationaryMaxPower } from "../../../physics/laser-safety/scanned-beam";

const RULE_NAMES = { 1: "single pass", 2: "groups of passes (average)", 3: "C_P × single pass" } as const;
const selectClass = "mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend";

/** Where that unintended-viewing time at this wavelength (nm) comes from: ICNIRP 2013 (p. 286) or this site's stand-in. */
const standardTimeNote = (nm: number) =>
  nm < 400
    ? "UV: this site's conservative stand-in for the longest anticipated exposure (the longest time of ICNIRP's table)"
    : nm <= 700
      ? "visible: the aversion response ends the exposure"
      : nm <= 1400
        ? "near infrared: no aversion response; ICNIRP's 10 s"
        : "infrared: no aversion response; this site's stand-in, as every limit is constant from 10 s";

export default function ScanningMPEPage() {
  const [wavelength, setWavelength] = useURLState("wavelength", 532, { min: 180, max: 1000000 }); // nm
  const [powerRaw, setPower] = useURLState("power", 5, { min: 0, max: 1e9 }); // mW
  const [beamDiamRaw, setBeamDiam] = useURLState("beamDiam", 2, { min: 0.01, max: 1e4 }); // mm, 1/e² at the scanner (2 mm: off the 1 mm note-c edge at 1 m)
  const [divergenceRaw, setDivergence] = useURLState("divergence", 1, { min: 0, max: 1000 }); // mrad, 1/e² full angle
  const [distanceRaw, setDistance] = useURLState("workingDistance", 100, { min: 0.1, max: 1e7 }); // cm from the scan's pivot
  const [scanAngleRaw, setScanAngle] = useURLState("scanAngle", 30, { min: 0.01, max: 360 }); // °, full angle
  const [scanRateRaw, setScanRate] = useURLState("scanRate", 100, { min: 0.001, max: 1e9 }); // Hz
  const [direction, setDirection] = useURLState("scanDirection", "both");
  const [exposureBasis, setExposureBasis] = useURLState("exposureBasis", "standard"); // "custom": the time entered
  const [exposureRaw, setExposure] = useURLState("exposureTime", 0.25, { min: 1e-9, max: 30000 }); // s
  const [alphaRaw, setAlpha] = useURLState("alpha", 1.5, { min: 0, max: 1000 }); // mrad

  // URL values aren't range-checked: clamp them here. SI inside; physics in src/physics/laser-safety/scanned-beam.ts.
  const lambda = wavelength * 1e-9;
  const P = Math.max(powerRaw, 0) * 1e-3;
  const d0 = Math.max(beamDiamRaw, 0.01) * 1e-3;
  const phi = Math.max(divergenceRaw, 0) * 1e-3;
  const r = Math.max(distanceRaw, 0.1) * 1e-2;
  const theta = (Math.min(Math.max(scanAngleRaw, 0.01), 360) * Math.PI) / 180;
  const f = Math.max(scanRateRaw, 1e-3);
  const both = direction !== "one";
  const custom = exposureBasis === "custom";
  const customT = Math.min(Math.max(exposureRaw, 1e-9), T_MAX);
  const standardT = unintendedExposureTime(lambda);
  const T = custom ? customT : Number.isFinite(standardT) ? standardT : AVERSION_TIME;
  const alpha = Math.max(alphaRaw, 0) * 1e-3;
  const d = axisDiameterAt(d0, phi, r, "gaussian");

  const scan = useMemo(() => angularScan(theta, f, r, both, T), [theta, f, r, both, T]);
  const result = useMemo(() => scannedBeamLimits(lambda, d, scan, alpha), [lambda, d, scan, alpha]);
  const stationary = useMemo(() => stationaryMaxPower(lambda, d, T, alpha), [lambda, d, T, alpha]);
  const stopped = useMemo(() => exposureDuration(lambda, P, d, alpha), [lambda, P, d, alpha]);
  const covered = Number.isFinite(stationary);
  const ok = result.status === "ok" && Number.isFinite(result.pMax);
  const ratio = P / result.pMax;
  const binding = result.limits.find((l) => l.kind === result.limiting) ?? result.limits[0];

  const chartData = useMemo(() => {
    const lo = Math.min(0.01, r / 2);
    const hi = Math.max(100, 2 * r);
    const rs = Array.from({ length: 61 }, (_, i) => lo * Math.pow(hi / lo, i / 60));
    const dAt = (x: number) => axisDiameterAt(d0, phi, x, "gaussian");
    const scanned = rs.map((x) => scannedBeamLimits(lambda, dAt(x), angularScan(theta, f, x, both, T), alpha).pMax);
    const still = rs.map((x) => stationaryMaxPower(lambda, dAt(x), T, alpha));
    const cm = rs.map((x) => x * 100);
    const traces: Record<string, unknown>[] = [
      ...segmentedLine(cm, scanned, "Scanned", { color: "#60a5fa", width: 3 }),
      ...segmentedLine(cm, still, "Held still", { color: "#fbbf24", dash: "dot" }),
    ];
    if (P > 0) traces.push({ x: [cm[0], cm[cm.length - 1]], y: [P, P], type: "scatter", mode: "lines", name: "Your power", line: { color: "#f87171", dash: "dash" } });
    const here = result.pMax;
    if (Number.isFinite(here) && here > 0) {
      traces.push({ x: [r * 100], y: [here], type: "scatter", mode: "markers", name: "Your distance", marker: { color: "#f87171", size: 9 } });
    }
    return traces;
  }, [lambda, d0, phi, theta, f, both, T, alpha, P, r, result]);

  return (
    <>
      <LaserSafetyDisclaimer />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={180} max={1000000} step="any" />
        <ValidatedNumberInput label="Beam power (mW)" value={powerRaw} onChange={setPower} min={0} max={1e9} step="any" />
        <ValidatedNumberInput label="Beam diameter at the scanner, 1/e² (mm)" value={beamDiamRaw} onChange={setBeamDiam} min={0.01} max={1e4} step="any" />
        <ValidatedNumberInput label="Divergence, 1/e² full angle (mrad)" value={divergenceRaw} onChange={setDivergence} min={0} max={1000} step="any" />
        <ValidatedNumberInput label="Eye distance from the scanner (cm)" value={distanceRaw} onChange={setDistance} min={0.1} max={1e7} step="any" />
        <ValidatedNumberInput label="Scan angle, full (°)" value={scanAngleRaw} onChange={setScanAngle} min={0.01} max={360} step="any" />
        <ValidatedNumberInput label="Scan rate (sweeps or periods per s)" value={scanRateRaw} onChange={setScanRate} min={0.001} max={1e9} step="any" />
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Scan pattern (triangle: both; sawtooth, polygon: one)</span>
          <select value={both ? "both" : "one"} onChange={(e) => setDirection(e.target.value)} className={selectClass}>
            <option value="both">Both directions</option>
            <option value="one">One direction</option>
          </select>
        </label>
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Exposure time</span>
          <select value={custom ? "custom" : "standard"} onChange={(e) => setExposureBasis(e.target.value)} className={selectClass}>
            <option value="standard">Unintended viewing (ICNIRP 2013)</option>
            <option value="custom">Enter a time</option>
          </select>
          {!custom && Number.isFinite(standardT) ? (
            <span className="mt-2 block text-xs text-legend-2">
              {fmtNum(standardT)} s: {standardTimeNote(wavelength)}
            </span>
          ) : null}
        </label>
        {custom ? (
          <ValidatedNumberInput label="Exposure time (s)" value={exposureRaw} onChange={setExposure} min={1e-9} max={30000} step="any" />
        ) : null}
        <ValidatedNumberInput label="Apparent source α (mrad)" value={alphaRaw} onChange={setAlpha} min={0} max={1000} step="any" />
      </div>

      {custom && customT < standardT ? (
        <p className="text-signal mb-4">{unintendedTimeWarning(lambda, customT)}</p>
      ) : null}

      <IecUvNote lambda={lambda} t={T} />

      {result.status === "noClearance" ? (
        <p className="text-signal mb-4">
          At {fmtDistance(r)} the sweep is {fmtDistance(scan.sweep)} long, less than a limit&apos;s averaging aperture plus the{" "}
          {fmtNum(d * 1e3)} mm beam: the beam never leaves the eye. Treat it as a stationary beam (below).
        </p>
      ) : !ok ? (
        <p className="text-signal mb-4">
          {covered
            ? "The passes overlap or the exposure is shorter than one pass: treat the beam as stationary (below)."
            : "The eye limits cover 180 nm to 1 mm."}
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-4">
            <ResultCard main="safety"
              label="Max beam power, scanned"
              value={fmtPower(result.pMax)}

              subtext={`${result.limiting ? LIMIT_LABELS[result.limiting] : ""}, rule ${result.rule}: ${result.rule ? RULE_NAMES[result.rule] : ""}`}
            />
            <ResultCard
              label="Your power / max"
              value={`${fmtNum(ratio)}×`}
              status={ratio > 1 ? "red" : "green"}
              subtext={ratio > 1 ? `Exceeds: eyewear OD ${fmtNum(Math.log10(ratio))} needed` : "Within every eye limit"}
            />
            <ResultCard
              label="Pass over the eye"
              value={fmtTime(binding.passDuration)}

              subtext={`${fmtNum(scan.speed)} m/s across ${binding.actual ? "the beam's peak" : `${fmtNum(binding.aperture * 1e3)} mm`}, ${binding.passes.toLocaleString("en-US")} passes in ${fmtNum(T)} s; beam ${fmtNum(d * 1e3)} mm`}
            />
            <ResultCard
              label="Scanning allows"
              value={`${fmtNum(result.pMax / stationary)}×`}

              subtext={`the power of the beam held still on the eye for ${fmtNum(T)} s (${fmtPower(stationary)})`}
            />
          </div>
          <PulseTrainTable result={result} value={P} unit="pass" />
        </>
      )}

      {covered ? (
        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          <ResultCard
            label="If the scan stops: limit reached after"
            value={fmtTime(stopped.tMax)}
            status={stopped.tMax >= T ? "green" : "red"}
            subtext={
              stopped.tMax >= T
                ? `A stopped beam stays within the limits for ${fmtNum(T)} s.`
                : `${stopped.limiting ? LIMIT_LABELS[stopped.limiting] : "Exceeded"}: a scan-failure safeguard has to stop the emission within this time.`
            }
          />
          <ResultCard
            label="Max beam power, held still"
            value={fmtPower(stationary)}
            status={P > stationary ? "red" : "green"}
            subtext={`For ${fmtNum(T)} s; yours is ${fmtNum(P / stationary)}× that.`}
          />
        </div>
      ) : null}

      <div className="text-sm text-legend-2 mb-8 space-y-2">
        <p>
          A beam that sweeps across the eye delivers one pulse each time it crosses the pupil, and ICNIRP 2013
          (Health Phys. 105:271, p. 287) applies its repetitive-pulse rules to it: (1) each pass within the limit for one
          pulse of its duration, (2) every group of passes within the limit for the time it spans, up to the whole
          exposure (the average power), (3) for the retinal thermal limit, each pass within C_P times the single-pass
          limit. The pass lasts from half power to half power through the aperture (W/v, about 7 mm/v for a beam narrower
          than the pupil); its energy is all the light that gets through. The cornea&apos;s 1 mm aperture sees a shorter
          pass than the retina&apos;s 7 mm one. A beam under 1 mm (1/e diameter) is held to its peak instead: on the
          cornea below 0.35 s (ICNIRP Table 5 note c) and, in the infrared, on the anterior segment (Table 7 note b with
          note d). Each pass then lasts d·√(ln 2/2)/v at a point on the line the beam axis sweeps, and delivers
          P·√(8/π)/(d·v) there.
        </p>
        <p>
          The beam is taken to sweep through the centre of the pupil, with the eye on the centre of the scan line and
          focused on the scanner, so the retinal image stays put and every pass lands on the same spot (IEC 60825-1:2014&apos;s
          default evaluation of scanned emission; Schulmeister 2025). Speed ω·r at distance r from the pivot: ω = Θ·f for
          one direction, 2Θ·f for both. Not modelled: the turning points of a scan (slower, with passes in pairs), where the
          exposure can exceed the one at the centre; sinusoidal and raster scans; pulsed lasers (each pass a group of
          pulses); and a moving retinal image, which is less restrictive.
        </p>
        <p>
          Exposure time: &quot;Unintended viewing&quot; follows ICNIRP 2013 (p. 286). At 400–700 nm, where purposeful staring
          isn&apos;t intended, the aversion response ends the exposure within 0.25 s; an invisible beam triggers none, and
          ICNIRP gives 10 s at 700–1400 nm. Beyond that it asks for the longest anticipated exposure without giving a
          number, and this site assumes one: 10 s above 1400 nm (every limit there is 1 kW/m² from 10 s on, so a longer
          time gives the same limit) and, as a conservative assumption, 30 000 s below 400 nm (the longest time in
          ICNIRP&apos;s table; the UV limits are doses). Enter a time for intended viewing or a known exposure.
        </p>
        <p>
          If the scanner stops, the beam is stationary: &quot;If the scan stops&quot; above gives the time a stopped beam takes
          to exceed the limits, which bounds the reaction time of the scan-failure safeguard that IEC 60825-1 requires when
          the classification relies on the scan.
        </p>
      </div>

      <div className="bg-module rounded-lg p-4">
        <ChartPanel
          data={chartData}
          layout={{
            xaxis: { title: "Distance from the scanner (cm)", type: "log", gridcolor: "#374151" },
            yaxis: { title: "Max beam power (W)", type: "log", gridcolor: "#374151" },
            margin: { t: 30, r: 30, b: 50, l: 70 },
          }}
        />
        <p className="text-xs text-legend-3 mt-2">
          Largest beam power against the distance of the eye from the scanner, scanned (blue) and held still (dotted), for this beam,
          scan and exposure. Closer in, the beam is slower and each pass longer, so the scanned limit falls; where the
          sweep no longer clears the pupil the scanned line stops.
        </p>
      </div>
    </>
  );
}
