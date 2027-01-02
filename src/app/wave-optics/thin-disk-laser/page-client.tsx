"use client";

import SimpleLineChart from "../../../components/simple-line-chart";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { pumpWavelengthWarning } from "../../../physics/wave-optics/pump-wavelength";
import {
  aseWarning, diskTemperatureRise, multipassAbsorption, noThresholdReason, thinDiskLaser,
} from "../../../physics/wave-optics/quasi-three-level";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const fmt = (x: number, digits = 4) => (Number.isFinite(x) ? x.toPrecision(digits).replace("e+", "e") : "—");
const round6 = (x: number) => Number(x.toPrecision(6));

export default function ThinDiskLaserPage() {
  const [thicknessRaw, setThickness] = useURLState("diskThickness", 200); // µm
  const [diameterRaw, setDiameter] = useURLState("diskDiameter", 10); // mm
  const [spotRaw, setSpot] = useURLState("pumpSpotDiameter", 3); // mm
  const [dopingRaw, setDoping] = useURLState("Yb_concentration", 10); // at.%
  const [pumpPassesRaw, setPumpPasses] = useURLState("numPasses", 16);
  const [pumpReflectivityRaw, setPumpReflectivity] = useURLState("pumpReflectivity", 0.999); // per pass, Jo 2026 Table B1
  const [leftoverRaw, setLeftover] = useURLState("leftoverPump", 0); // %, measured; 0: from the cross-sections
  const [laserPassesRaw, setLaserPasses] = useURLState("laserPasses", 2);
  const [pumpRaw, setPump] = useURLState("pump", 200); // W incident
  const [rOcRaw, setROc] = useURLState("R_oc", 0.97);
  const [lossRaw, setLoss] = useURLState("loss", 1); // % per round trip
  const [overlapRaw, setOverlap] = useURLState("overlap", 80); // % of the pump light the laser beam collects
  const [wavelengthRaw, setWavelength] = useURLState("wavelength", 1030); // nm
  const [pumpWavelengthRaw, setPumpWavelength] = useURLState("pumpWavelength", 940); // nm
  const [sigmaERaw, setSigmaE] = useURLState("sigmaE", 2.4); // 1e-20 cm² at λ; σ defaults: Chanteloup 2014 Table 1, 300 K
  const [sigmaARaw, setSigmaA] = useURLState("sigmaA", 0.16); // at λ
  const [sigmaAPRaw, setSigmaAP] = useURLState("sigmaAP", 0.76); // at λ_p
  const [sigmaEPRaw, setSigmaEP] = useURLState("sigmaEP", 0.22); // at λ_p
  const [tauRaw, setTau] = useURLState("tau", 0.951); // ms, Sumida & Fan 1994
  const [heatRaw, setHeat] = useURLState("heatFraction", 0.087); // 1 − 940/1030 (lasing, Chénais 2006 Eq. V.1)
  const [kappaRaw, setKappa] = useURLState("kappa", 6.3); // W/(m K), 10 at.% Yb:YAG: between 7 at 8 at.% (Chénais 2006 §II) and 5.7 at 12 at.% (Körner 2012 Table 4); Patel 2001 Fig. 8 ≈ 7.6–7.7

  const d = clamp(thicknessRaw, 10, 5000, 200) * 1e-6;
  const diskD = clamp(diameterRaw, 0.1, 1000, 10) * 1e-3;
  const spotD = clamp(spotRaw, 0.01, 1000, 3) * 1e-3;
  const doping = clamp(dopingRaw, 0.01, 100, 10) * 0.01;
  const M = Math.round(clamp(pumpPassesRaw, 1, 100, 16));
  const pumpReflectivity = clamp(pumpReflectivityRaw, 0.5, 1, 0.999);
  const leftover = clamp(leftoverRaw, 0, 99, 0) / 100;
  const m = Math.round(clamp(laserPassesRaw, 1, 100, 2));
  const pump = clamp(pumpRaw, 0, 1e6, 200);
  const R_oc = clamp(rOcRaw, 0.01, 0.9999, 0.97);
  const otherLoss = clamp(lossRaw, 0, 50, 1) / 100; // fraction of power per round trip
  const overlap = clamp(overlapRaw, 1, 100, 80) / 100;
  const lambda = clamp(wavelengthRaw, 300, 5000, 1030) * 1e-9;
  const lambdaP = clamp(pumpWavelengthRaw, 200, 5000, 940) * 1e-9;
  const sigmaE = clamp(sigmaERaw, 1e-4, 1e4, 2.4) * 1e-24; // m²
  const sigmaA = clamp(sigmaARaw, 0, 1e4, 0.16) * 1e-24;
  const sigmaAP = clamp(sigmaAPRaw, 1e-4, 1e4, 0.76) * 1e-24;
  const sigmaEP = clamp(sigmaEPRaw, 0, 1e4, 0.22) * 1e-24;
  const tau = clamp(tauRaw, 1e-4, 1e4, 0.951) * 1e-3;
  const heat = clamp(heatRaw, 0, 1, 0.087);
  const kappa = clamp(kappaRaw, 0.1, 2000, 6.3);

  const op = thinDiskLaser({
    thickness: d, spotDiameter: spotD, doping, pumpPasses: M, laserPasses: m, pump, R_oc, otherLoss, overlap, lambda, lambdaP,
    pumpReflectivity, leftover,
    sigmaE, sigmaA, sigmaAP, sigmaEP, tau, heatFraction: heat, kappa,
  });
  const { N, area, delta, beta, betaTr, betaBleach, alphaUnpumped, alphaTh, etaAbs, left, ase, pTh, slope, pOut, absorbedIntensity, dT } = op;
  const pumpWarning = pumpWavelengthWarning(lambda, lambdaP);
  const noThreshold = noThresholdReason(op, { leftover, pumpReflectivity });
  const spontaneousWarning = aseWarning(ase);
  const reachable = Number.isFinite(pTh);

  const passCurve = (alpha: number) =>
    Number.isFinite(alpha) ? Array.from({ length: 40 }, (_, i) => ({ x: i + 1, y: round6(multipassAbsorption(alpha, d, i + 1, pumpReflectivity) * 100) })) : [];
  const passSeries = [
    { name: "At the threshold inversion", color: "#60a5fa", points: passCurve(alphaTh) },
    { name: "Unpumped disk", color: "#9ca3af", dashed: true, points: passCurve(alphaUnpumped) },
    { name: "This module", color: "#facc15", showPoints: true, points: Number.isFinite(etaAbs) ? [{ x: M, y: round6(etaAbs * 100) }] : [] },
  ];

  const pMax = Math.max(2 * pump, reachable ? 1.5 * pTh : 0, 1);
  const pumpGrid = Array.from({ length: 121 }, (_, i) => (pMax * i) / 120);
  const powerSeries = [
    { name: "Output power", color: "#c77a4a", points: reachable ? pumpGrid.map((p) => ({ x: round6(p), y: round6(Math.max(0, slope * (p - pTh))) })) : [] },
    { name: "This pump", color: "#facc15", showPoints: true, points: Number.isFinite(pOut) ? [{ x: round6(pump), y: round6(pOut) }] : [] },
  ];
  const tempSeries = [
    {
      name: "Front-to-back temperature rise",
      color: "#f87171",
      points: reachable && Number.isFinite(etaAbs)
        ? pumpGrid.map((_, i) => pTh + ((pMax - pTh) * i) / 120).map((p) => ({ x: round6(p), y: round6(diskTemperatureRise((etaAbs * p) / area, heat, d, kappa)) }))
        : [],
    },
  ];

  return (
    <>
      <h2 className="text-lg font-semibold mb-3">Disk, pump module and resonator</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
        <ValidatedNumberInput label="Disk thickness d (µm)" value={thicknessRaw} onChange={setThickness} min={10} max={5000} step="any" />
        <ValidatedNumberInput label="Disk diameter (mm)" value={diameterRaw} onChange={setDiameter} min={0.1} max={1000} step="any" />
        <ValidatedNumberInput label="Pump spot diameter (mm, top hat)" value={spotRaw} onChange={setSpot} min={0.01} max={1000} step="any" />
        <ValidatedNumberInput label="Yb doping (at.%)" value={dopingRaw} onChange={setDoping} min={0.01} max={100} step="any" />
        <ValidatedNumberInput label="Pump passes through the disk M" value={pumpPassesRaw} onChange={setPumpPasses} min={1} max={100} step="1" />
        <ValidatedNumberInput label="Pump mirror reflectance per pass" value={pumpReflectivityRaw} onChange={setPumpReflectivity} min={0.5} max={1} step="any" />
        <ValidatedNumberInput label="Measured leftover pump while lasing (%; 0: calculate it)" value={leftoverRaw} onChange={setLeftover} min={0} max={99} step="any" />
        <ValidatedNumberInput label="Laser passes per round trip m (2: disk as end mirror)" value={laserPassesRaw} onChange={setLaserPasses} min={1} max={100} step="1" />
        <ValidatedNumberInput label="Incident pump power (W)" value={pumpRaw} onChange={setPump} min={0} max={1e6} step="any" />
        <ValidatedNumberInput label="Output coupler reflectance" value={rOcRaw} onChange={setROc} min={0.01} max={0.9999} step="any" />
        <ValidatedNumberInput label="Other loss per round trip (%)" value={lossRaw} onChange={setLoss} min={0} max={50} step="any" />
        <ValidatedNumberInput label="Share of the pump light the laser beam collects (%)" value={overlapRaw} onChange={setOverlap} min={1} max={100} step="any" />
      </div>
      <h2 className="text-lg font-semibold mb-3">Gain medium (defaults: Yb:YAG at 300 K, sources below; check them for your crystal)</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Laser wavelength λ (nm)" value={wavelengthRaw} onChange={setWavelength} min={300} max={5000} step="any" />
        <ValidatedNumberInput label="Pump wavelength λ_p (nm)" value={pumpWavelengthRaw} onChange={setPumpWavelength} min={200} max={5000} step="any" />
        <ValidatedNumberInput label="Emission σ_e at λ (10⁻²⁰ cm²)" value={sigmaERaw} onChange={setSigmaE} min={1e-4} max={1e4} step="any" />
        <ValidatedNumberInput label="Absorption σ_a at λ (10⁻²⁰ cm²)" value={sigmaARaw} onChange={setSigmaA} min={0} max={1e4} step="any" />
        <ValidatedNumberInput label="Absorption σ_ap at λ_p (10⁻²⁰ cm²)" value={sigmaAPRaw} onChange={setSigmaAP} min={1e-4} max={1e4} step="any" />
        <ValidatedNumberInput label="Emission σ_ep at λ_p (10⁻²⁰ cm²)" value={sigmaEPRaw} onChange={setSigmaEP} min={0} max={1e4} step="any" />
        <ValidatedNumberInput label="Upper-level lifetime τ (ms)" value={tauRaw} onChange={setTau} min={1e-4} max={1e4} step="any" />
        <ValidatedNumberInput label="Heat fraction of the absorbed pump" value={heatRaw} onChange={setHeat} min={0} max={1} step="any" />
        <ValidatedNumberInput label="Thermal conductivity κ (W/(m K))" value={kappaRaw} onChange={setKappa} min={0.1} max={2000} step="any" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
        <ResultCard label="Threshold inversion β_th" value={`${fmt(beta * 100)} %`} subtext={`transparency ${fmt(betaTr * 100)} %; pump bleaches at ${fmt(betaBleach * 100)} %`} />
        <ResultCard label="Pump absorbed" value={`${fmt(etaAbs * 100)} %`} subtext={`${M} passes at β_th, ${fmt(left * 100)} % left over; unpumped ${fmt(multipassAbsorption(alphaUnpumped, d, M, pumpReflectivity) * 100)} %`} />
        <ResultCard label="Threshold pump power" value={`${fmt(pTh)} W`} subtext={`${fmt(pTh / area / 1e7)} kW/cm² over the spot`} />
        <ResultCard label="Amplified spontaneous emission" value={`× ${fmt(ase)}`} subtext="factor on the threshold pump power" />
        <ResultCard main label="Output power" value={`${fmt(pOut)} W`} subtext={`slope ${fmt(slope * 100)} %; δ = ${fmt(delta * 100)} %`} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        <ResultCard label="Ion density" value={`${fmt(N / 1e26)} × 10²⁰ cm⁻³`} subtext="doping × 1.38 × 10²² Y sites/cm³" />
        <ResultCard label="Absorbed pump intensity" value={`${fmt(absorbedIntensity / 1e7)} kW/cm²`} />
        <ResultCard label="Temperature rise through the disk" value={`${fmt(dT)} K`} subtext="η_h I_abs d/(2κ), heat sink and solder not included" />
      </div>

      {[noThreshold, spontaneousWarning].filter(Boolean).map((text) => (
        <p key={text} className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-3 text-sm text-legend">{text}</p>
      ))}
      {spotD > diskD && (
        <p className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-3 text-sm text-legend">The pump spot is larger than the disk.</p>
      )}
      {pumpWarning && (
        <p className="mb-6 rounded-lg border border-signal/50 bg-signal/10 p-3 text-sm text-legend">
          {pumpWarning}
        </p>
      )}

      <div className="rounded-xl border border-seam bg-module/80 p-4 mb-6 text-sm text-legend leading-6 space-y-1">
        <p>Threshold: m d N(βσ_e − (1 − β)σ_a) = δ = −ln R_oc − ln(1 − loss). Pump absorption α_p = N(σ_ap − β(σ_ap + σ_ep)), clamped at β_th
          above threshold, leaves t = e^(−α_p d) of the pump per pass. With pump mirrors of reflectance R, η_abs = (1 − t)(1 − (tR)^M)/(1 − tR), and
          (tR)^M is left over. If you enter a measured leftover, t follows from it and not from the cross-sections at λ_p.</p>
        <p>Amplified spontaneous emission along the disk raises the threshold by F = 1 + gL e^x(I₀(x) − I₁(x)), with x = gL/2,
          g = N(β_th σ_e − (1 − β_th)σ_a) and L the pump radius, for a disk without an undoped cap (Jo et al. 2026, Eq. 9).</p>
        <p>P_th = F h c N d β_th A/(λ_p τ η_abs); P_out = η_o η_abs(λ_p/λ)(−ln R_oc/δ)(P − P_th) for a top-hat pump.
          ΔT = η_h I_abs d/(2κ) for uniform heating with the back face cooled.</p>
        <p>η_o is the share of the pump light the laser beam collects. At 100 % the beam uses the whole pumped area, which gives the most power
          the disk could reach. Real disks stay below that. Two experiments with 24 pump passes and a 1.2 mm spot give about 80 %, the default here: 82 % from the
          slopes of Beil et al. 2010 (Fig. 4b) with this model, and 80 % from the total efficiency of 71 % in Deppe et al. 2015. To find it and
          the loss for your laser, measure the slope with several output couplers and choose the two values that fit all of them.</p>
        <p>Defaults: cross sections at 300 K from Chanteloup et al. 2014, Table 1 (σ_a measured; σ_e from Fan 2007 and Brown 2005);
          τ = 0.951 ms (Sumida &amp; Fan 1994, radiation trapping suppressed); heat fraction 1 − λ_p/λ = 0.087, Fan&apos;s thermal load
          with every excited ion extracted by the laser (Chénais et al. 2006, Eq. V.1; without lasing it is 1 − η_r λ_p/λ_f with λ_f 1007 nm, higher only when quenching makes the
          radiative efficiency η_r &lt; 0.98); κ ≈ 6.3 W/(m K) for the 10 at.% default, between 7 W/(m K) measured on 8 at.% Yb:YAG
          (11 W/(m K) undoped; Chénais et al. 2006, §II) and 5.7 W/(m K) at 12 at.% (Körner et al. 2012, Table 4). Published values near
          10 at.% span 5.7–7.7 W/(m K): Patel et al. (2001, Fig. 8) measured 7.8 at 5 at.% and 7.5 at 15 at.%, which interpolates to
          ≈ 7.6–7.7 at 10 at.%, and note up to 30 % scatter in published data. The temperature rise scales as 1/κ. Pump mirrors:
          99.9 % per pass, the value assumed by Jo et al. 2026, Table B1.</p>
      </div>

      <div className="space-y-6">
        {powerSeries[0].points.length > 0 && <SimpleLineChart title="Output power versus incident pump power" xLabel="Pump power (W)" yLabel="Output power (W)" series={powerSeries} />}
        {passSeries[0].points.length > 0 && <SimpleLineChart title="Pump absorption versus number of passes" xLabel="Pump passes" yLabel="Absorbed (%)" series={passSeries} />}
        {tempSeries[0].points.length > 0 && <SimpleLineChart title="Temperature rise through the disk, above threshold" xLabel="Pump power (W)" yLabel="Temperature rise (K)" series={tempSeries} />}
      </div>
    </>
  );
}
