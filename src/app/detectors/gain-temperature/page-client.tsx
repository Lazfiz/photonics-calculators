"use client";

import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { gainTemperatureSummary } from "../../../physics/detectors/gain-temperature";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
// Breakdown (Infinity) and invalid points become gaps.
const finite = (x: number) => (Number.isFinite(x) ? x : NaN);
const fmtGain = (x: number) => (x === Infinity ? "— (breakdown)" : Number.isFinite(x) ? x.toFixed(2) : "—");

export default function GainTemperaturePage() {
  const [detectorRaw, setDetector] = useURLState("detector", "apd");
  const [gainRefRaw, setGainRef] = useURLState("gainRef", 51.5);
  const [tempRefRaw, setTempRef] = useURLState("tempRef", 20);
  const [breakdownRaw, setBreakdown] = useURLState("breakdownVoltage", 407);
  const [marginRaw, setMargin] = useURLState("margin", 37);
  const [gainCurveRaw, setGainCurve] = useURLState("gainCurve", "slope");
  const [gainSlopeRaw, setGainSlope] = useURLState("gainSlope", 3.31);
  const [vbrCoeffRaw, setVbrCoeff] = useURLState("vbrCoeff", 0.78);
  const [pmtCoeffRaw, setPmtCoeff] = useURLState("pmtCoeff", -0.3);
  const [tempMinRaw, setTempMin] = useURLState("tempMin", 0);
  const [tempMaxRaw, setTempMax] = useURLState("tempMax", 40);

  const detector = detectorRaw === "pmt" ? "pmt" : "apd";
  const gainRef = clamp(gainRefRaw, 1.01, 1e8, 51.5);
  const tempRef = clamp(tempRefRaw, -100, 150, 20);
  const breakdown = clamp(breakdownRaw, 1, 5000, 407);
  const margin = clamp(marginRaw, 1e-3, breakdown * 0.999, 37);
  const vbrCoeff = clamp(vbrCoeffRaw, 0, 10, 0.78);
  const gainCurve = gainCurveRaw === "miller" ? "miller" : "slope";
  const gainSlope = clamp(gainSlopeRaw, 0.01, 1e4, 3.31); // %/V
  const bySlope = detector === "apd" && gainCurve === "slope";
  // A gain that diverges at V_br rises at least as 1/(V_br − V).
  const slopeTooSmall = bySlope && !((gainSlope / 100) * margin > 1);
  const pmtCoeff = clamp(pmtCoeffRaw, -2, 2, -0.3); // %/°C
  const tempMin = clamp(tempMinRaw, -100, 150, 0);
  const tempMax = Math.max(tempMin + 1, clamp(tempMaxRaw, -100, 150, 40));

  const { gainAt, coeffPercent, exponent: n, breakdownTemp, gainAtMin, gainAtMax, ratio } = gainTemperatureSummary(
    { detector, gainCurve, gainSlope, gainRef, tempRef, breakdown, margin, vbrCoeff, pmtCoeff }, tempMin, tempMax,
  );

  const temps = Array.from({ length: 300 }, (_, i) => tempMin + (i * (tempMax - tempMin)) / 299);
  const chartData = [
    { x: temps, y: temps.map((T) => finite(gainAt(T))), type: "scatter" as const, mode: "lines" as const, name: "Gain", line: { color: "#60a5fa", width: 2 } },
  ];
  // A log axis over less than a decade would carry one or two labels.
  const drawn = chartData[0].y.filter((g): g is number => g != null && g > 0);
  const gainAxis = Math.max(...drawn) > 10 * Math.min(...drawn) ? "log" as const : "linear" as const;
  const deltaT = Array.from({ length: 101 }, (_, i) => -10 + i * 0.2);
  const stabilityChart = [
    { x: deltaT, y: deltaT.map((dT) => finite(100 * (gainAt(tempRef + dT) / gainRef - 1))), type: "scatter" as const, mode: "lines" as const, name: "Gain change (%)", line: { color: "#f87171", width: 2 } },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <div className="rounded-lg border border-seam bg-module p-4">
          <label htmlFor="detector" className="block text-sm text-legend">Detector Type</label>
          <select id="detector" value={detector} onChange={(e) => setDetector(e.target.value)} className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            <option value="apd">APD at fixed bias</option>
            <option value="pmt">PMT at fixed high voltage</option>
          </select>
        </div>
        {detector === "apd" && (
          <div className="rounded-lg border border-seam bg-module p-4">
            <label htmlFor="gainCurve" className="block text-sm text-legend">APD Gain Against Bias</label>
            <select id="gainCurve" value={gainCurve} onChange={(e) => setGainCurve(e.target.value)} className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
              <option value="slope">From the slope of the measured gain curve</option>
              <option value="miller">Miller&apos;s law (slope not known, rougher)</option>
            </select>
          </div>
        )}
        <ValidatedNumberInput label="Gain at Reference Temperature" value={gainRefRaw} onChange={setGainRef} min={1.01} max={1e8} step="1" />
        <ValidatedNumberInput label="Reference Temperature (°C)" value={tempRefRaw} onChange={setTempRef} min={-100} max={150} step="1" />
        {detector === "apd" ? (
          <>
            <ValidatedNumberInput label="Breakdown Voltage at Reference (V)" value={breakdownRaw} onChange={setBreakdown} min={1} max={5000} step="1" />
            <ValidatedNumberInput label="Bias Below Breakdown V_br − V (V)" value={marginRaw} onChange={setMargin} min={0.001} max={breakdown} step="0.5" />
            {bySlope && <ValidatedNumberInput label="Slope of the Gain with Bias, (1/M)·dM/dV (%/V)" value={gainSlopeRaw} onChange={setGainSlope} min={0.01} max={10000} step="0.1" />}
            <ValidatedNumberInput label="V_br Temperature Coefficient (V/°C)" value={vbrCoeffRaw} onChange={setVbrCoeff} min={0} max={10} step="0.01" />
          </>
        ) : (
          <ValidatedNumberInput label="PMT Gain Temperature Coefficient (%/°C)" value={pmtCoeffRaw} onChange={setPmtCoeff} min={-2} max={2} step="0.1" />
        )}
        <ValidatedNumberInput label="Plot From (°C)" value={tempMinRaw} onChange={setTempMin} min={-100} max={150} step="5" />
        <ValidatedNumberInput label="Plot To (°C)" value={tempMaxRaw} onChange={setTempMax} min={-100} max={150} step="5" />
      </div>
      {slopeTooSmall && (
        <p role="alert" className="mb-8 rounded-lg border border-signal/50 bg-signal/10 p-3 text-sm text-legend">
          The slope of the gain times the distance to breakdown must exceed 1 (here {((gainSlope / 100) * margin).toFixed(2)}): a gain that diverges at V_br
          rises at least as 1/(V_br − V). Check the slope and V_br, or use Miller&apos;s law.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <ResultCard label={`Gain @ ${tempMin} °C`} value={fmtGain(gainAtMin)} />
        <ResultCard label={`Gain @ ${tempMax} °C`} value={fmtGain(gainAtMax)} />
        <ResultCard label={`Gain Ratio ${tempMin}/${tempMax} °C`} value={Number.isFinite(ratio) ? `×${ratio.toFixed(3)}` : "—"} />
        <ResultCard label={`Gain Coefficient @ ${tempRef} °C`} value={Number.isFinite(coeffPercent) ? `${coeffPercent.toFixed(2)} %/°C` : "—"} />
      </div>
      {detector === "apd" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
          {!bySlope && <ResultCard label="Fitted Miller Exponent n" value={Number.isFinite(n) ? n.toFixed(4) : "—"} />}
          <ResultCard label="Fixed Bias V" value={`${(breakdown - margin).toFixed(2)} V`} />
          <ResultCard label="Breakdown Reached Below" value={Number.isFinite(breakdownTemp) ? `${breakdownTemp.toFixed(1)} °C` : "—"} />
        </div>
      )}
      <div className="bg-module rounded-lg p-4 mb-6 text-sm text-legend font-mono space-y-1">
        <p>APD: V_br(T) = V_br,ref + γ·(T − T_ref)</p>
        {gainCurve === "slope" ? (
          <>
            <p>M(T) = K / [exp(s·(V_br(T) − V)) − 1], K and s from the gain and its slope S at the reference point</p>
            <p>u / (1 − e^(−u)) = S·(V_br,ref − V), s = u / (V_br,ref − V)</p>
            <p>(1/M)·dM/dT = −S·γ</p>
          </>
        ) : (
          <>
            <p>M(T) = 1 / [1 − (V/V_br(T))^n], n = ln(1 − 1/M_ref) / ln(V/V_br,ref)</p>
            <p>(1/M)·dM/dT = −n·(M − 1)·γ / V_br: the drift grows with the gain</p>
          </>
        )}
        <p>PMT: M(T) = M_ref·exp(β·ΔT), β entered</p>
      </div>
      <ChartPanel data={chartData} layout={{ xaxis: { title: "Temperature (°C)", gridcolor: "#374151" }, yaxis: { title: "Gain", type: gainAxis, gridcolor: "#374151" } }} title="Gain vs Temperature" />
      <ChartPanel data={stabilityChart} layout={{ xaxis: { title: "ΔT from Reference (°C)", gridcolor: "#374151" }, yaxis: { title: "Gain Change (%)", gridcolor: "#374151" } }} title="Gain Change vs ΔT" />
    </>
  );
}
