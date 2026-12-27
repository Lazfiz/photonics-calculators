"use client";

import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { dynodeGain, uniformDynodes } from "../../../physics/detectors/electron-multiplier";
import { pmtSnrAtDelta, pmtSummary } from "../../../physics/detectors/pmt";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const fmt = (x: number, digits = 2) => (Number.isFinite(x) ? x.toExponential(digits) : "—");
const DELTAS = [2.5, 3.0, 3.5, 4.0, 4.5];
const COLORS = ["#f87171", "#fbbf24", "#34d399", "#60a5fa", "#c77a4a"];

// Illustrative defaults: ten equal dynodes at δ = 3.5 (Hamamatsu calls δ ≈ 6 typical at higher interstage voltage),
// QE 25 % as in the handbook's worked example, and 1 nA anode dark current.
export default function PMTPage() {
  const [numDynodesRaw, setNumDynodes] = useURLState("numDynodes", 10);
  const [deltaRaw, setSecondaryEmission] = useURLState("secondaryEmission", 3.5);
  const [firstStageRaw, setFirstStage] = useURLState("firstStage", "same");
  const [firstEmissionRaw, setFirstEmission] = useURLState("firstEmission", 6);
  const [qeRaw, setQe] = useURLState("qe", 0.25);
  const [darkCurrentRaw, setDarkCurrent] = useURLState("darkCurrent", 1); // nA at the anode
  const [photonRateRaw, setPhotonRate] = useURLState("photonRate", 1e6); // photons/s
  const [bandwidthRaw, setBandwidth] = useURLState("bandwidth", 100); // MHz

  const numDynodes = Math.round(clamp(numDynodesRaw, 4, 14, 10));
  const delta = clamp(deltaRaw, 1.5, 6, 3.5);
  const ownFirst = firstStageRaw === "own";
  const firstDelta = ownFirst ? clamp(firstEmissionRaw, 1.5, 50, 6) : undefined;
  const qe = clamp(qeRaw, 0.01, 0.5, 0.25);
  const darkCurrent_nA = clamp(darkCurrentRaw, 0, 1e4, 1);
  const photonRate = clamp(photonRateRaw, 0, 1e12, 1e6);
  const bandwidth_MHz = clamp(bandwidthRaw, 1, 1e4, 100);

  const { gain, excessNoise: enf, excessNoiseLimit, signalElectrons, signalCurrent, darkElectrons, snr } = pmtSummary({
    numDynodes, delta, firstDelta, quantumEff: qe, darkCurrent: darkCurrent_nA * 1e-9, photonRate, bandwidth: bandwidth_MHz * 1e6,
  });

  const stages = Array.from({ length: 16 }, (_, j) => j + 1);
  const gainChart = DELTAS.map((d, i) => ({
    x: stages,
    y: stages.map((n) => dynodeGain(uniformDynodes(d, n))),
    type: "scatter" as const, mode: "lines" as const,
    name: `δ=${d}`,
    line: { color: COLORS[i] },
  }));

  // SNR vs δ with the cathode dark emission held at its present value: only F changes with δ.
  const deltaAxis = Array.from({ length: 100 }, (_, i) => 2 + i * 0.03);
  const snrAxis = deltaAxis.map((d) => pmtSnrAtDelta(d, numDynodes, signalElectrons, darkElectrons, bandwidth_MHz * 1e6, firstDelta));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label="Number of Dynodes" value={numDynodesRaw} onChange={setNumDynodes} min={4} max={14} step="1" />
        <ValidatedNumberInput label="Secondary Emission Ratio (δ)" value={deltaRaw} onChange={setSecondaryEmission} min={1.5} max={6} step="0.1" />
        <label className="block text-sm text-legend">
          <span className="mb-1 block">First Dynode</span>
          <select value={ownFirst ? "own" : "same"} onChange={(e) => setFirstStage(e.target.value)} className="w-full rounded bg-raised border border-legend-3/35 px-3 py-2 text-legend">
            <option value="same">Same δ as the others</option>
            <option value="own">Its own δ₁ (more voltage on it)</option>
          </select>
        </label>
        {ownFirst && (
          <ValidatedNumberInput label="First Dynode Emission Ratio (δ₁)" value={firstEmissionRaw} onChange={setFirstEmission} min={1.5} max={50} step="0.1" />
        )}
        <ValidatedNumberInput label="Quantum Efficiency" value={qeRaw} onChange={setQe} min={0.01} max={0.5} step="0.01" />
        <ValidatedNumberInput label="Anode Dark Current (nA)" value={darkCurrentRaw} onChange={setDarkCurrent} min={0} max={1e4} step="0.1" />
        <ValidatedNumberInput label="Photon Rate (photons/s)" value={photonRateRaw} onChange={setPhotonRate} min={0} max={1e12} step="1e5" />
        <ValidatedNumberInput label="Bandwidth (MHz)" value={bandwidthRaw} onChange={setBandwidth} min={1} max={1e4} step="10" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
        <ResultCard label={ownFirst ? "Gain (δ₁·δⁿ⁻¹)" : "Gain (δⁿ)"} value={fmt(gain)} />
        <ResultCard label="Signal Current" value={`${fmt(signalCurrent)} A`} />
        <ResultCard label="Photoelectrons/s" value={fmt(signalElectrons)} />
        <ResultCard label="Excess Noise Factor F" value={Number.isFinite(enf) ? enf.toFixed(4) : "—"} subtext={`${ownFirst ? "1 + δ/(δ₁(δ−1))" : "δ/(δ−1)"} = ${excessNoiseLimit.toFixed(4)} for infinitely many stages`} />
        <ResultCard label="Dark Electrons/s at Cathode" value={fmt(darkElectrons)} subtext="Anode dark current / (e·G)" />
        <ResultCard label="SNR" value={Number.isFinite(snr) ? snr.toPrecision(3) : "—"} subtext={Number.isFinite(snr) ? `${bandwidth_MHz} MHz bandwidth` : "No signal or dark electrons"} />
      </div>

      <div className="bg-module rounded-lg p-4 mb-6 text-sm text-legend space-y-1">
        <p>Gain G = δ<sup>n</sup></p>
        <p>I<sub>signal</sub> = R<sub>ph</sub> · QE · e · G</p>
        <p>F = 1 + 1/δ + 1/δ<sup>2</sup> + … + 1/δ<sup>n</sup> → δ/(δ−1) (Poisson secondary emission at every dynode)</p>
        <p>With its own first dynode: G = δ<sub>1</sub>·δ<sup>n−1</sup>, F = 1 + 1/δ<sub>1</sub> + 1/(δ<sub>1</sub>δ) + … → 1 + δ/(δ<sub>1</sub>(δ−1))</p>
        <p>SNR = R<sub>pe</sub> / √(2·B·(R<sub>pe</sub> + R<sub>dark</sub>)·F), with R<sub>dark</sub> = I<sub>dark</sub>/(e·G)</p>
      </div>
      <p className="mb-6 text-sm text-legend-2">
        Many tubes put more voltage on the first stages, which lowers the noise factor. A 12-stage tube with three times the voltage
        on its first stage gave F ≈ 1.18 at a gain of 0.8 million (Tagg et al. 2005, from the spread of its single-electron pulses).
        Equal stages of that gain give 1.48 here. The gain curve of that tube shows an emission ratio in proportion to the stage
        voltage; with δ₁ three times δ (8.5 and 2.83) the result is 1.18.
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartPanel data={gainChart} layout={{
          paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#9ca3af" },
          title: { text: "Gain vs Dynode Stages (equal stages)", font: { size: 12 } },
          xaxis: { title: "Dynode Stages", gridcolor: "#374151" },
          yaxis: { title: "Gain", gridcolor: "#374151", type: "log" },
          margin: { t: 40, r: 20, b: 50, l: 60 }, legend: { bgcolor: "transparent", font: { size: 10 } },
        }} />

        <ChartPanel data={[{ x: deltaAxis, y: snrAxis, type: "scatter" as const, mode: "lines" as const,
          name: "SNR", line: { color: "#34d399" } }]} layout={{
          paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#9ca3af" },
          title: { text: "SNR vs Secondary Emission Ratio", font: { size: 12 } },
          xaxis: { title: "δ (secondary emission)", gridcolor: "#374151" },
          yaxis: { title: "SNR", gridcolor: "#374151" },
          margin: { t: 40, r: 20, b: 50, l: 60 }, legend: { bgcolor: "transparent", font: { size: 10 } },
        }} />
      </div>
    </>
  );
}
