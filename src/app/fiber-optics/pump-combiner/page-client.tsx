"use client";

import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  combinerEtendueRatio, taperedPumpNA,
} from "../../../physics/fiber-optics/fiber-bundle";
import { combinerBundleDiameter, pumpCombinerSummary, type CombinerBundle } from "../../../physics/fiber-optics/pump-combiner";

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

export default function PumpCombinerCalculator() {
  const [portsRaw, setNumPumpPorts] = useURLState("numPumpPorts", 6);
  const [signalPortRaw, setSignalPort] = useURLState("signalPort", "yes");
  const [bundleRaw, setBundle] = useURLState("bundleShape", "fused");
  const [powerRaw, setPumpPowerPerPort] = useURLState("pumpPowerPerPort", 30); // W
  const [effRaw, setCombinerEfficiency] = useURLState("combinerEfficiency", 98); // %
  const [signalILRaw, setSignalInsertionLoss] = useURLState("signalInsertionLoss", 0.1); // dB
  const [pumpCoreRaw, setPumpCore] = useURLState("pumpCore", 200); // µm
  const [pumpCladRaw, setPumpClad] = useURLState("pumpClad", 220); // µm
  const [pumpNARaw, setPumpNA] = useURLState("pumpNA", 0.22);
  const [outDiaRaw, setOutDia] = useURLState("outputDiameter", 400); // µm, pump guide (inner cladding)
  const [outNARaw, setOutNA] = useURLState("outputNA", 0.46);

  const N = Math.round(clamp(portsRaw, 1, 100));
  const signalPort = signalPortRaw !== "no";
  const bundle: CombinerBundle = bundleRaw === "rings" ? "rings" : "fused";
  const P = clamp(powerRaw, 0, 10000);
  const eta = clamp(effRaw, 0, 100) / 100;
  const signalIL = clamp(signalILRaw, 0, 20);
  const pumpClad_um = clamp(pumpCladRaw, 1, 2000);
  const pumpCore_um = clamp(pumpCoreRaw, 1, pumpClad_um);
  const pumpNA = clamp(pumpNARaw, 0.01, 1);
  const outDia_um = clamp(outDiaRaw, 1, 5000);
  const outNA = clamp(outNARaw, 0.01, 1);

  const calc = pumpCombinerSummary({
    bundle, ports: N, signalPort, power: P, efficiency: eta, signalLossDb: signalIL,
    pumpCore: pumpCore_um * 1e-6, pumpClad: pumpClad_um * 1e-6, pumpNA, outDia: outDia_um * 1e-6, outNA,
  });

  const chartData = (() => {
    const ports = Array.from({ length: Math.max(36, N + 5) }, (_, i) => i + 1);
    const out = outDia_um * 1e-6;
    const taper = ports.map(n => Math.min(1, taperedPumpNA(pumpNA, combinerBundleDiameter(n + (signalPort ? 1 : 0), pumpClad_um * 1e-6, bundle), out)));
    // NA the output guide needs if only the pump étendue counts: NA_out·√U.
    const ideal = ports.map(n => outNA * Math.sqrt(combinerEtendueRatio(n, pumpCore_um * 1e-6, pumpNA, out, outNA)));
    return [
      { x: ports, y: taper, type: "scatter" as const, mode: "lines+markers" as const, name: "Pump NA after taper (capped at 1)", line: { color: "#f59e0b", width: 2, shape: "hv" as const } },
      { x: ports, y: ideal, type: "scatter" as const, mode: "lines" as const, name: "Étendue limit (cores only)", line: { color: "#60a5fa", width: 2 } },
      { x: ports, y: ports.map(() => outNA), type: "scatter" as const, mode: "lines" as const, name: "Output NA", line: { color: "#9ca3af", width: 1, dash: "dash" } },
    ];
  })();

  const ok = (b: boolean) => (b ? "text-phosphor" : "text-signal");

  return (
    <>
      <div className="grid md:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <ValidatedNumberInput label="Pump Ports N" value={portsRaw} onChange={setNumPumpPorts} min={1} max={100} />
            <label className="block rounded-lg border border-seam bg-module p-4">
              <span className="text-sm text-legend">Centre Signal Fibre</span>
              <select value={signalPort ? "yes" : "no"} onChange={e => setSignalPort(e.target.value)}
                className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
                <option value="yes">Yes, (N+1)×1</option>
                <option value="no">No, N×1</option>
              </select>
            </label>
            <label className="block rounded-lg border border-seam bg-module p-4 col-span-2">
              <span className="text-sm text-legend">Bundle</span>
              <select value={bundle} onChange={e => setBundle(e.target.value)}
                className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
                <option value="fused">Fused into a round rod</option>
                <option value="rings">Touching fibres, full hexagonal rings</option>
              </select>
            </label>
            <ValidatedNumberInput label="Pump Power per Port (W)" value={powerRaw} onChange={setPumpPowerPerPort} min={0} max={10000} step="any" />
            <ValidatedNumberInput label="Pump Transmission (%)" value={effRaw} onChange={setCombinerEfficiency} min={0} max={100} step="any" />
            <ValidatedNumberInput label="Pump Fibre Core Ø (µm)" value={pumpCoreRaw} onChange={setPumpCore} min={1} max={2000} step="any" />
            <ValidatedNumberInput label="Pump Fibre Cladding Ø (µm)" value={pumpCladRaw} onChange={setPumpClad} min={1} max={2000} step="any" />
            <ValidatedNumberInput label="Pump Fibre NA" value={pumpNARaw} onChange={setPumpNA} min={0.01} max={1} step="any" />
            <ValidatedNumberInput label="Signal Insertion Loss (dB)" value={signalILRaw} onChange={setSignalInsertionLoss} min={0} max={20} step="any" />
            <ValidatedNumberInput label="Output Pump-Guide Ø (µm)" value={outDiaRaw} onChange={setOutDia} min={1} max={5000} step="any" />
            <ValidatedNumberInput label="Output Pump-Guide NA" value={outNARaw} onChange={setOutNA} min={0.01} max={1} step="any" />
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-module rounded-lg p-6 border border-seam">
            <h2 className="text-lg font-semibold mb-4">Results</h2>
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-legend-2">Total pump input:</span><span className="font-mono">{calc.pIn.toFixed(1)} W</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Combined pump output:</span><span className="font-mono text-legend text-lg">{calc.pOut.toFixed(1)} W</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Lost in combiner:</span><span className="font-mono text-legend">{(calc.pIn - calc.pOut).toFixed(1)} W</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Étendue used N·(d·NA)²/(D·NA)²:</span><span className={`font-mono ${ok(calc.etendueOK)}`}>{(calc.U * 100).toFixed(1)} %</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Ideal port limit (étendue):</span><span className="font-mono">{calc.maxPorts}</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Bundle Ø before taper:</span><span className="font-mono">{(calc.bundle * 1e6).toFixed(0)} µm</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Taper ratio:</span><span className="font-mono">{calc.taperRatio.toFixed(3)}</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Pump NA after taper:</span><span className={`font-mono ${ok(calc.taperOK)}`}>{calc.naTaper > 1 ? "> 1 (unguided)" : `${calc.naTaper.toFixed(3)} ${calc.taperOK ? "≤" : ">"} ${outNA}`}</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Pump brightness in / out:</span><span className="font-mono">{(calc.bIn * 1e-6).toExponential(2)} / {(calc.bOut * 1e-6).toExponential(2)} W/(mm²·sr)</span></div>
              <div className="flex justify-between"><span className="text-legend-2">Signal transmission:</span><span className="font-mono">{(calc.signalT * 100).toFixed(2)} %</span></div>
            </div>
          </div>
          <div className="bg-module rounded-lg p-4 border border-seam">
            <h3 className="text-sm font-medium text-legend-2 mb-2">Formulas</h3>
            <p className="font-mono text-sm">P_out = N·P_port·η</p>
            <p className="font-mono text-sm mt-1">Étendue: N·(d_p·NA_p)² ≤ (D_out·NA_out)²</p>
            <p className="font-mono text-sm mt-1">Bundle Ø = {bundle === "fused" ? "d_clad·√N_fibres" : "(2n + 1)·d_clad"}; taper ratio TR = max(1, Ø/D_out)</p>
            <p className="font-mono text-sm mt-1">NA after taper = NA_p·TR ≤ NA_out</p>
            <p className="text-xs text-legend-2 mt-2">
              The taper test includes the cladding, and for touching fibres the gaps, so it is stricter than the étendue bound.
              The signal fibre is taken with the pump cladding Ø.
              A fused bundle keeps its glass area and loses the gaps. Touching fibres are measured across full hexagonal rings
              around a centre fibre, which is too wide for 2 to 4 fibres without one (N = 2: 3d instead of 2d).
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 bg-module rounded-lg p-6 border border-seam">
        <ChartPanel bare data={chartData} layout={{
          title: "Pump NA vs Number of Ports",
          xaxis: { title: "Pump Ports N", gridcolor: "#374151" },
          yaxis: { title: "NA", gridcolor: "#374151", rangemode: "tozero" },
          paper_bgcolor: "#111827", plot_bgcolor: "#1f2937",
          font: { color: "#f3f4f6" }, showlegend: true, legend: { x: 0.02, y: 0.98 }, height: 380,
        }} />
      </div>
    </>
  );
}
