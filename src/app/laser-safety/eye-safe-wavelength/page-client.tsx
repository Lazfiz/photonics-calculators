"use client";

import Link from "next/link";
import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import { finiteXY, fmtEnergy, fmtNum, LIMIT_LABELS } from "../../../components/eye-limit-labels";
import LaserSafetyDisclaimer from "../../../components/laser-safety-disclaimer";
import ValidatedNumberInput from "../../../components/validated-number-input";
import ScrollRegion from "../../../components/scroll-region";
import { useURLState } from "../../../hooks/use-url-state";
import { eyeSafeTrain, maxPulseEnergy, type PulseRule } from "../../../physics/laser-safety/pulse-train";

const LASERS: readonly [number, string][] = [
  [355, "Nd:YAG ×3"], [532, "Nd:YAG ×2"], [905, "Diode (lidar)"], [1064, "Nd:YAG"], [1550, "Er fiber"],
  [2050, "Ho / Tm"], [10600, "CO₂"],
];

const RULE_NAMES: Record<PulseRule, string> = { 1: "single pulse", 2: "average", 3: "C_P" };

export default function EyeSafeWavelengthPage() {
  const [pulseEnergy, setPulseEnergy] = useURLState("pulseEnergy", 100, { min: 0, max: 1e12 }); // mJ
  const [pulseWidth, setPulseWidth] = useURLState("pulseWidth", 10, { min: 1e-4, max: 3e13 }); // ns
  const [beamDiam, setBeamDiam] = useURLState("beamDiam", 5, { min: 0.01, max: 1e4 }); // mm, 1/e²
  const [prfRaw, setPrf] = useURLState("prf", 10, { min: 0, max: 1e15 }); // Hz, 0 = one pulse
  const [exposureRaw, setExposure] = useURLState("exposureTime", 10, { min: 1e-13, max: 30000 }); // s

  // ICNIRP 2013 eye limits and repetitive-pulse rules: src/physics/laser-safety/pulse-train.ts. SI inside.
  const Q = Math.max(pulseEnergy, 0) * 1e-3;
  const { tau, train, overlap } = useMemo(() => eyeSafeTrain(pulseWidth, prfRaw, exposureRaw), [pulseWidth, prfRaw, exposureRaw]);
  const d = Math.max(beamDiam, 0.01) * 1e-3;
  const single = useMemo(() => ({ duration: tau, prf: 0, exposure: tau }), [tau]);

  const rows = useMemo(() => LASERS.map(([nm, name]) => ({ nm, name, m: maxPulseEnergy(nm * 1e-9, d, train) })), [d, train]);

  const chartData = useMemo(() => {
    const wls = Array.from({ length: 301 }, (_, i) => 180 * Math.pow(20000 / 180, i / 300));
    const traces: Record<string, unknown>[] = [
      { ...finiteXY(wls, wls.map((nm) => maxPulseEnergy(nm * 1e-9, d, train)?.qMax ?? NaN)), type: "scatter", mode: "lines", name: "Pulse train", line: { color: "#60a5fa" } },
    ];
    if (train.prf > 0) {
      traces.push({ ...finiteXY(wls, wls.map((nm) => maxPulseEnergy(nm * 1e-9, d, single)?.qMax ?? NaN)), type: "scatter", mode: "lines", name: "One pulse", line: { color: "#fbbf24", dash: "dot" } });
    }
    if (Q > 0) traces.push({ x: [180, 20000], y: [Q, Q], type: "scatter", mode: "lines", name: "Your pulse", line: { color: "#f87171", dash: "dash" } });
    return traces;
  }, [d, train, single, Q]);

  return (
    <>
      <LaserSafetyDisclaimer />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 mb-8">
        <ValidatedNumberInput label="Pulse Energy (mJ)" value={pulseEnergy} onChange={setPulseEnergy} min={0} max={1e12} step="any" />
        <ValidatedNumberInput label="Pulse Width (ns)" value={pulseWidth} onChange={setPulseWidth} min={1e-4} max={3e13} step="any" />
        <ValidatedNumberInput label="Beam Diameter, 1/e² (mm)" value={beamDiam} onChange={setBeamDiam} min={0.01} max={1e4} step="any" />
        <ValidatedNumberInput label="Repetition rate (Hz, 0 = one pulse)" value={prfRaw} onChange={setPrf} min={0} max={1e15} step="any" />
        <ValidatedNumberInput label="Exposure time (s)" value={exposureRaw} onChange={setExposure} min={1e-13} max={30000} step="any" />
      </div>
      {overlap ? <p className="text-signal mb-4">The pulses overlap (repetition rate × pulse width above 1), so only one pulse is evaluated.</p> : null}

      <ScrollRegion label="Eye limits by laser" className="overflow-x-auto mb-4">
        <table className="w-full text-sm text-left text-legend">
          <thead className="text-legend-2 border-b border-seam">
            <tr>
              <th className="py-2 pr-4 font-normal">Laser</th>
              <th className="py-2 pr-4 font-normal">λ (nm)</th>
              <th className="py-2 pr-4 font-normal">Limited by</th>
              <th className="py-2 pr-4 font-normal">Max energy per pulse</th>
              <th className="py-2 font-normal">Your pulse / max</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ nm, name, m }) => (
              <tr key={nm} className="border-b border-seam">
                <td className="py-2 pr-4">{name}</td>
                <td className="py-2 pr-4">{nm}</td>
                <td className="py-2 pr-4">{m ? `${LIMIT_LABELS[m.kind]} (${RULE_NAMES[m.rule]})` : "—"}</td>
                <td className="py-2 pr-4">{m ? fmtEnergy(m.qMax) : "—"}</td>
                <td className={`py-2 ${m && Q / m.qMax > 1 ? "text-signal" : "text-phosphor"}`}>
                  {m ? `${fmtNum(Q / m.qMax)}× ${Q / m.qMax > 1 ? "(exceeds)" : "(within)"}` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>

      <p className="text-sm text-legend-2 mb-8">
        Why 1.4–2.6 µm is called &quot;eye-safe&quot;: up to 1400 nm the eye focuses the beam on the retina, so the
        single-pulse limit is a few mJ/m² over the 7 mm pupil (2 mJ/m² × C_A below 5 µs; 20 mJ/m² × C_C from 1050 nm
        below 13 µs). From 1400 nm water in the cornea absorbs the beam, nothing reaches the retina, and the limit is
        the corneal one: 10³ J/m² below 1 ms (10⁴ J/m² at 1.5–1.8 µm), averaged over 1 mm. That is 10⁴–10⁶ times more
        energy for the same beam. &quot;Eye-safe&quot; is relative: a pulse above the corneal limit still burns the
        cornea. A train lowers the limit per pulse: ICNIRP&apos;s repetitive-pulse rules hold every group of pulses to the
        limit for the time it spans (the average power) and, on the retina, reduce the single-pulse limit by C_P; the
        &quot;Limited by&quot; column names the rule that binds. Above 1400 nm only the single-pulse and average rules apply,
        so at higher repetition rates the corneal average limit takes over. Limits from ICNIRP 2013 (Health Phys.
        105:271, Tables 3, 5 and 8, repetitive pulses p. 287, with the sub-ns rows) and a round Gaussian beam centred on
        the aperture. A beam under 1 mm (1/e diameter, d/√2 for the 1/e² d) is held to its peak on the cornea below 0.35 s (ICNIRP 2013 Table 5 note c). The{" "}
        <Link href="/laser-safety/pulsed-mpe" className="underline hover:text-legend">pulsed MPE page</Link> shows the rules in detail.
      </p>

      <div className="bg-module rounded-lg p-4">
        <ChartPanel data={chartData} layout={{
          paper_bgcolor: "transparent", plot_bgcolor: "transparent",
          font: { color: "#9ca3af" },
          xaxis: { title: "Wavelength (nm)", type: "log", gridcolor: "#374151" },
          yaxis: { title: "Energy per pulse (J)", type: "log", gridcolor: "#374151" },
          margin: { t: 30, r: 30, b: 50, l: 70 },
        }} />
        <p className="text-xs text-legend-3 mt-2">
          Largest energy per pulse of this width, repetition rate and beam within the eye limits, 180 nm to 20 µm, for the train and (dotted) one pulse.
        </p>
      </div>
    </>
  );
}
