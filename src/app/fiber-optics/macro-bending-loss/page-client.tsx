"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { bendLossGap, bendLossPerTurnDb, bendLossVsRadius } from "../../../physics/fiber-optics/bent-fiber-mode";
import {
  LP11_CUTOFF_V, MFD_FIT_V_RANGE, elastoOpticBendRadius,
} from "../../../physics/fiber-optics/macro-bending-loss";
import { macroBendSummary } from "../../../physics/fiber-optics/macro-bending-loss-summary";

const CHART_WAVELENGTHS_NM = [1310, 1550, 1625];
// Log-axis floor for the charts: smaller losses are below any measurement and would only stretch the axis.
const MIN_PLOTTED_DB = 1e-6;

const fmtDb = (x: number) =>
  !Number.isFinite(x) ? "—" : x === 0 ? "< 1e-300" : x >= 0.01 && x < 1e4 ? x.toPrecision(3) : x.toExponential(2);

/** Keep the (x, y) pairs a log axis can show. */
function plottable(xs: number[], ys: number[]) {
  const keep = ys.map((y) => Number.isFinite(y) && y >= MIN_PLOTTED_DB);
  return { x: xs.filter((_, i) => keep[i]), y: ys.filter((_, i) => keep[i]) };
}

export default function MacrobendingLossPage() {
  const [bendRadius, setBendRadius] = useURLState("bendRadius", 15, { min: 1, max: 1000 }); // mm
  const [wavelength, setWavelength] = useURLState("wavelength", 1550, { min: 200, max: 5000 }); // nm
  const [coreRadius, setCoreRadius] = useURLState("coreRadius", 4.1, { min: 0.5, max: 100 }); // µm
  const [coreNA, setCoreNA] = useURLState("coreNA", 0.1246, { min: 0.01, max: 0.5 });
  // SMF-28-like step-index equivalent: n₂ = 1.4440 (fused silica at 1550 nm, Malitson 1965), n₁ = √(n₂² + NA²).
  // 1.4682 is SMF-28's group index, not a core index.
  const [coreIndex, setCoreIndex] = useURLState("coreIndex", 1.4494, { min: 1, max: 4 });
  const [numBends, setNumBends] = useURLState("numBends", 1, { min: 1, max: 10000 }); // turns
  // On by default, as on bend-insensitive: a bent silica fibre is strained, and acts as if R were about 1.25 times larger.
  const [elastoOptic, setElastoOptic] = useURLState("elastoOptic", 1, { min: 0, max: 1 });
  const eo = elastoOptic === 1;
  const eoFactor = elastoOpticBendRadius(1, coreIndex);

  const fiber = useMemo(() => ({ a: coreRadius * 1e-6, n1: coreIndex, NA: coreNA }), [coreRadius, coreIndex, coreNA]);

  const summary = macroBendSummary(fiber, wavelength * 1e-9, bendRadius * 1e-3, numBends, eo);
  const calc = { ...summary, mfd_um: summary.mfd * 1e6, cutoff_nm: summary.cutoff * 1e9 };

  const radiusData = useMemo(() => {
    // 5–30 mm, widened to keep the input radius on the chart.
    const lo = Math.min(5, 0.8 * bendRadius);
    const hi = Math.max(30, 1.25 * bendRadius);
    return CHART_WAVELENGTHS_NM.map((wl) => {
      const curve = bendLossVsRadius(fiber, wl * 1e-9, { from: lo * 1e-3, to: hi * 1e-3, points: 61 }, MIN_PLOTTED_DB, eo);
      return { x: curve.R.map((r) => r * 1e3), y: curve.dB, type: "scatter" as const, mode: "lines" as const, name: `${wl} nm`, line: { width: 2 } };
    });
  }, [fiber, bendRadius, eo]);

  const wavelengthData = useMemo(() => {
    // 1100–1700 nm, widened to keep the input wavelength on the chart.
    const lo = Math.min(1100, wavelength - 50);
    const hi = Math.max(1700, wavelength + 50);
    const wavelengths_nm = Array.from({ length: 41 }, (_, i) => lo + (i * (hi - lo)) / 40);
    const loss = wavelengths_nm.map((wl) => bendLossPerTurnDb(fiber, wl * 1e-9, bendRadius * 1e-3, undefined, eo));
    return [{ ...plottable(wavelengths_nm, loss), type: "scatter" as const, mode: "lines" as const, name: "Bend loss", line: { color: "#f97316", width: 2 } }];
  }, [fiber, bendRadius, wavelength, eo]);

  const valid = Number.isFinite(calc.perTurn);
  const mfdInFit = Number.isFinite(calc.mfd_um) && calc.V >= MFD_FIT_V_RANGE[0] && calc.V <= MFD_FIT_V_RANGE[1];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <ValidatedNumberInput label="Bend Radius (mm)" value={bendRadius} onChange={setBendRadius} min={1} max={1000} step="0.5" />
        <ValidatedNumberInput label="Wavelength (nm)" value={wavelength} onChange={setWavelength} min={200} max={5000} step="1" />
        <ValidatedNumberInput label="Core Radius (µm)" value={coreRadius} onChange={setCoreRadius} min={0.5} max={100} step="0.1" />
        <ValidatedNumberInput label="Core NA" value={coreNA} onChange={setCoreNA} min={0.01} max={0.5} step="0.001" />
        <ValidatedNumberInput label="Core Index n₁" value={coreIndex} onChange={setCoreIndex} min={1} max={4} step="0.0001" />
        <ValidatedNumberInput label="Number of Turns" value={numBends} onChange={setNumBends} min={1} max={10000} step="1" />
        <label className="flex items-start gap-3 rounded-lg border border-seam bg-module p-4">
          <input type="checkbox" className="mt-1" checked={eo} onChange={(e) => setElastoOptic(e.target.checked ? 1 : 0)} />
          <span className="text-sm text-legend">
            Elasto-optic correction (R_eff = R/(1 − p_e) = {eoFactor > 0 ? eoFactor.toFixed(3) : "—"} R)
          </span>
        </label>
      </div>

      {!valid && (
        <p className="mb-6 text-sm text-signal" role="status">
          {eo && !(eoFactor > 0)
            ? "No result: the elasto-optic correction is undefined at this core index. Switch it off."
            : `No result. ${bendLossGap(fiber, wavelength * 1e-9)}`}
        </p>
      )}
      {valid && calc.V > LP11_CUTOFF_V && (
        <p className="mb-6 text-sm text-signal" role="status">
          V = {calc.V.toFixed(2)}{" "}&gt; 2.405: the fibre is not single-mode at this wavelength. The loss shown is for LP01 only.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <ResultCard label="Loss per turn" value={`${fmtDb(calc.perTurn)} dB`} subtext={`${fmtDb(calc.dBPerMetre)} dB/m of bent fibre`} />
        <ResultCard
          label={`Total loss (${numBends} turn${numBends === 1 ? "" : "s"})`}
          value={`${fmtDb(calc.total)} dB`}
          status={calc.total > 0.5 ? "red" : calc.total > 0.1 ? "yellow" : "green"}
        />
        <ResultCard label="V-number" value={Number.isFinite(calc.V) ? calc.V.toFixed(3) : "—"} subtext={`LP11 cutoff λc = ${Number.isFinite(calc.cutoff_nm) ? calc.cutoff_nm.toFixed(0) : "—"} nm`} />
        <ResultCard
          label="Mode-field diameter"
          value={Number.isFinite(calc.mfd_um) ? `${calc.mfd_um.toFixed(2)} µm` : "—"}

          subtext={mfdInFit ? "Marcuse 1977 Gaussian fit" : "Marcuse 1977 fit, extrapolated outside V = 1.2–2.4"}
        />
        <ResultCard label="Cladding index n₂" value={Number.isFinite(calc.n2) ? calc.n2.toFixed(4) : "—"} subtext="n₂ = √(n₁² − NA²)" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">Loss per Turn vs Bend Radius</h2>
          <ChartPanel data={radiusData} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            xaxis: { title: "Bend Radius (mm)", gridcolor: "#374151", color: "#9ca3af" },
            yaxis: { title: "Loss per turn (dB)", gridcolor: "#374151", color: "#9ca3af", type: "log" },
            font: { color: "#e5e7eb" }, margin: { t: 20, r: 20, b: 40, l: 60 }, height: 320,
            legend: { bgcolor: "transparent", font: { color: "#9ca3af", size: 11 } },
          }} />
        </div>
        <div className="bg-module rounded-lg p-4">
          <h2 className="text-lg font-semibold mb-3">Loss per Turn vs Wavelength (R = {bendRadius} mm)</h2>
          <ChartPanel data={wavelengthData} layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent",
            xaxis: { title: "Wavelength (nm)", gridcolor: "#374151", color: "#9ca3af" },
            yaxis: { title: "Loss per turn (dB)", gridcolor: "#374151", color: "#9ca3af", type: "log" },
            font: { color: "#e5e7eb" }, margin: { t: 20, r: 20, b: 40, l: 60 }, height: 320,
          }} />
        </div>
      </div>

      <div className="bg-module border border-seam rounded-lg p-4">
        <h2 className="text-lg font-semibold mb-2">Model</h2>
        <div className="text-sm text-legend space-y-2">
          <p className="font-mono">n′(x, y) = n(x, y) (1 + x/R_eff),  ∇²E + k² n′² E = β² E</p>
          <p>A bent fibre guides like a straight one whose index rises towards the outside of the bend (Schermer &amp; Cole, IEEE J. Quantum Electron. 43, 899, 2007, eqs. 3 and 4). The page solves the LP01 mode of that tilted step-index fibre numerically: the bend pushes the mode outwards. The loss is the rate at which this mode leaks into the cladding beyond the point where the tilted index exceeds the mode&apos;s own. Loss per turn = 4.343 α · 2πR dB.</p>
          <p>Against the beam-propagation results in the same paper (cores of 6 to 25 µm) it is within 6 %. Measured loss scatters much more: for SMF-28 at 1550 nm the page gives 0.9 to 3 times the values measured there, because light reflected at the cladding and coating makes the loss ripple with radius and wavelength. Those reflections are left out, and so is the transition loss where each bend starts and ends.</p>
          <p>The elasto-optic correction is on by default: bending strains the glass, so silica acts as if R were larger, R/(1 − p_e) ≈ 1.25 R with the Bertholds–Dändliker photo-elastic constants. It lowers the loss by about 17× at the defaults. ITU-T G.657 (08/2024) specifies bend loss at R = 5, 7.5, 10 and 15 mm.</p>
        </div>
      </div>
    </>
  );
}
