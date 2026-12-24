"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";
import ResultCard from "../../../components/result-card";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import {
  TAPE_CLASSES,
  TAPE_CLASS_RANGE,
  benjaminWeaver,
  benjaminWeaverMaxLoad,
  bendTest,
  kendallPeelEnergy,
  kendallStretchShare,
  tapeClass,
} from "../../../physics/thin-film/adhesion";

const METHODS = { scratch: "Scratch test", peel: "Peel test", tape: "Tape test (ASTM D3359 B)", bend: "Bend test" } as const;
type Method = keyof typeof METHODS;
const isMethod = (s: string): s is Method => Object.hasOwn(METHODS, s);
const fmt = (x: number, digits: number, unit = "") => (Number.isFinite(x) ? `${x.toFixed(digits)}${unit}` : "—");

const layoutBase = {
  paper_bgcolor: "#111827", plot_bgcolor: "#111827", font: { color: "#9ca3af" },
  margin: { t: 20, b: 40, l: 60, r: 20 }, autosize: true,
};

export default function AdhesionTestingPage() {
  const [methodParam, setMethod] = useURLState("method", "scratch");
  // Scratch test
  const [criticalLoad, setCriticalLoad] = useURLState("criticalLoad", 10, { min: 0, max: 1000 }); // N
  const [tipRadius, setTipRadius] = useURLState("tipRadius", 200, { min: 1, max: 5000 }); // µm
  const [hardness, setHardness] = useURLState("hardness", 6, { min: 0.01, max: 100 }); // GPa
  // Peel test
  const [peelForce, setPeelForce] = useURLState("peelForce", 100, { min: 0, max: 1e5 }); // N/m
  const [peelAngle, setPeelAngle] = useURLState("peelAngle", 90, { min: 0, max: 180 }); // degrees
  const [armModulus, setArmModulus] = useURLState("armModulus", 3, { min: 0.001, max: 1500 }); // GPa
  const [armThickness, setArmThickness] = useURLState("armThickness", 50, { min: 0.01, max: 1e4 }); // µm
  // Tape test
  const [removed, setRemoved] = useURLState("removed", 0, { min: 0, max: 100 }); // % of the lattice
  // Bend test
  const [substrateThickness, setSubstrateThickness] = useURLState("substrateThickness", 0.2, { min: 0.001, max: 100 }); // mm
  const [bendRadius, setBendRadius] = useURLState("bendRadius", 20, { min: 0.01, max: 1e4 }); // mm
  const [filmModulus, setFilmModulus] = useURLState("filmModulus", 70, { min: 0.1, max: 1500 }); // GPa
  const [filmPoisson, setFilmPoisson] = useURLState("filmPoisson", 0.2, { min: 0, max: 0.49 });
  const [filmThickness, setFilmThickness] = useURLState("filmThickness", 100, { min: 1, max: 1e6 }); // nm
  const [residualStress, setResidualStress] = useURLState("residualStress", 0); // MPa, tensile > 0

  const method: Method = isMethod(methodParam) ? methodParam : "scratch";

  const errors = (
    method === "scratch"
      ? [
          !(criticalLoad >= 0) && "the critical load can't be negative",
          !(tipRadius > 0) && "the tip radius must be positive",
          !(hardness > 0) && "the substrate hardness must be positive",
        ]
      : method === "peel"
        ? [
            !(peelForce >= 0) && "the peel force can't be negative",
            !(peelAngle >= 0 && peelAngle <= 180) && "the peel angle must be 0–180°",
            !(armModulus > 0) && "the modulus of the peel arm must be positive",
            !(armThickness > 0) && "the thickness of the peel arm must be positive",
          ]
        : method === "tape"
          ? [!(removed >= 0 && removed <= 100) && "the area removed must be 0–100 %"]
          : [
              !(substrateThickness > 0) && "the substrate thickness must be positive",
              !(bendRadius > 0) && "the bend radius must be positive",
              substrateThickness > 0 && bendRadius > 0 && !(substrateThickness < 2 * bendRadius) && "the bend radius must exceed half the substrate thickness",
              !(filmModulus > 0) && "the film modulus must be positive",
              !(filmPoisson >= 0 && filmPoisson < 0.5) && "Poisson's ratio must be 0 to < 0.5",
              !(filmThickness > 0) && "the film thickness must be positive",
              !Number.isFinite(residualStress) && "the residual stress must be a number",
            ]
  ).filter((e): e is string => typeof e === "string");
  const valid = errors.length === 0;

  const R_tip = tipRadius * 1e-6;
  const H = hardness * 1e9;
  const scratch = useMemo(() => benjaminWeaver(criticalLoad, R_tip, H), [criticalLoad, R_tip, H]);
  const maxLoad = benjaminWeaverMaxLoad(R_tip, H);
  const peelG = kendallPeelEnergy(peelForce, (peelAngle * Math.PI) / 180, armModulus * 1e9, armThickness * 1e-6);
  const peelShare = kendallStretchShare(peelForce, (peelAngle * Math.PI) / 180, armModulus * 1e9, armThickness * 1e-6);
  const cls = tapeClass(removed);
  const bend = useMemo(
    () => bendTest(substrateThickness * 1e-3, bendRadius * 1e-3, filmModulus * 1e9, filmPoisson, filmThickness * 1e-9, residualStress * 1e6),
    [substrateThickness, bendRadius, filmModulus, filmPoisson, filmThickness, residualStress],
  );

  const chart = useMemo(() => {
    if (!valid) return null;
    const n = 120;
    if (method === "scratch") {
      const top = Math.min(Math.max(3 * criticalLoad, 1), 0.9 * maxLoad);
      const L: number[] = [];
      const tau: number[] = [];
      for (let i = 0; i <= n; i++) {
        const l = (top * i) / n;
        L.push(l);
        tau.push(benjaminWeaver(l, R_tip, H).shearStress / 1e6);
      }
      return {
        data: [{ x: L, y: tau, type: "scatter" as const, mode: "lines" as const, name: "τ", line: { color: "#60a5fa" } }],
        layout: { ...layoutBase, xaxis: { title: "Critical load (N)", gridcolor: "#374151" }, yaxis: { title: "Shear stress τ (MPa)", gridcolor: "#374151" } },
      };
    }
    if (method === "peel") {
      const th: number[] = [];
      const G: number[] = [];
      for (let i = 0; i <= n; i++) {
        const deg = (180 * i) / n;
        th.push(deg);
        G.push(kendallPeelEnergy(peelForce, (deg * Math.PI) / 180, armModulus * 1e9, armThickness * 1e-6));
      }
      return {
        data: [{ x: th, y: G, type: "scatter" as const, mode: "lines" as const, name: "G", line: { color: "#60a5fa" } }],
        layout: { ...layoutBase, xaxis: { title: "Peel angle (°)", gridcolor: "#374151" }, yaxis: { title: "G at this peel force (J/m²)", gridcolor: "#374151" } },
      };
    }
    if (method === "bend") {
      // keep the input radius inside the plotted range, but stay above the h_s/2 limit
      const rMin = Math.max(Math.min(Math.max(0.6 * substrateThickness, 0.2 * bendRadius), 0.9 * bendRadius), 0.5 * substrateThickness * 1.001);
      const radii: number[] = [];
      const ch: number[] = [];
      const de: number[] = [];
      for (let i = 0; i <= n; i++) {
        const r = rMin * Math.pow((5 * bendRadius) / rMin, i / n); // mm, log spaced
        const b = bendTest(substrateThickness * 1e-3, r * 1e-3, filmModulus * 1e9, filmPoisson, filmThickness * 1e-9, residualStress * 1e6);
        if (!Number.isFinite(b.channelG)) continue;
        radii.push(r);
        ch.push(b.channelG);
        de.push(b.delaminationG);
      }
      return {
        data: [
          { x: radii, y: ch, type: "scatter" as const, mode: "lines" as const, name: "Channel crack", line: { color: "#f87171" } },
          { x: radii, y: de, type: "scatter" as const, mode: "lines" as const, name: "Delamination", line: { color: "#60a5fa" } },
        ],
        layout: { ...layoutBase, xaxis: { title: "Bend radius (mm)", gridcolor: "#374151", type: "log" }, yaxis: { title: "G (J/m²)", gridcolor: "#374151", type: "log" } },
      };
    }
    return null;
  }, [valid, method, criticalLoad, maxLoad, R_tip, H, peelForce, armModulus, armThickness, substrateThickness, bendRadius, filmModulus, filmPoisson, filmThickness, residualStress]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <label className="block rounded-lg border border-seam bg-module p-4">
          <span className="text-sm text-legend">Test method</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="mt-3 w-full bg-chassis border border-legend-3/35 rounded px-3 py-2 text-legend">
            {(Object.keys(METHODS) as Method[]).map((k) => <option key={k} value={k}>{METHODS[k]}</option>)}
          </select>
        </label>

        {method === "scratch" && (
          <>
            <ValidatedNumberInput label={<>Critical load L<sub>c</sub> (N)</>} value={criticalLoad} onChange={setCriticalLoad} min={0} max={1000} step="0.5" />
            <ValidatedNumberInput label="Stylus tip radius (µm)" value={tipRadius} onChange={setTipRadius} min={1} max={5000} step="10" />
            <ValidatedNumberInput label="Substrate hardness H (GPa)" value={hardness} onChange={setHardness} min={0.01} max={100} step="0.5" />
          </>
        )}
        {method === "peel" && (
          <>
            <ValidatedNumberInput label="Peel force per unit width F/b (N/m)" value={peelForce} onChange={setPeelForce} min={0} max={1e5} step="10" />
            <ValidatedNumberInput label="Peel angle θ (°)" value={peelAngle} onChange={setPeelAngle} min={0} max={180} step="5" />
            <ValidatedNumberInput label="Young's modulus of the peel arm (GPa)" value={armModulus} onChange={setArmModulus} min={0.001} max={1500} step="0.5" />
            <ValidatedNumberInput label="Thickness of the peel arm (µm)" value={armThickness} onChange={setArmThickness} min={0.01} max={1e4} step="5" />
          </>
        )}
        {method === "tape" && (
          <ValidatedNumberInput label="Lattice area removed by the tape (%)" value={removed} onChange={setRemoved} min={0} max={100} step="1" />
        )}
        {method === "bend" && (
          <>
            <ValidatedNumberInput label="Substrate thickness (mm)" value={substrateThickness} onChange={setSubstrateThickness} min={0.001} max={100} step="0.05" />
            <ValidatedNumberInput label="Bend radius at the substrate mid-plane (mm)" value={bendRadius} onChange={setBendRadius} min={0.01} max={1e4} step="1" />
            <ValidatedNumberInput label="Film Young's modulus (GPa)" value={filmModulus} onChange={setFilmModulus} min={0.1} max={1500} step="5" />
            <ValidatedNumberInput label="Film Poisson's ratio" value={filmPoisson} onChange={setFilmPoisson} min={0} max={0.49} step="0.01" />
            <ValidatedNumberInput label="Film thickness (nm)" value={filmThickness} onChange={setFilmThickness} min={1} max={1e6} step="10" />
            <ValidatedNumberInput label="Residual film stress (MPa; tensile > 0)" value={residualStress} onChange={setResidualStress} min={-1e4} max={1e4} step="50" />
          </>
        )}
      </div>

      {errors.length > 0 && (
        <p className="mb-6 text-sm text-signal" role="status">No result: {errors.join("; ")}.</p>
      )}

      {valid && method === "scratch" && (
        <>
          {!Number.isFinite(scratch.shearStress) && (
            <p className="mb-6 text-sm text-signal" role="status">
              No result: the contact radius would reach the tip radius (L<sub>c</sub> ≥ πR²H = {fmt(maxLoad, 1, " N")}); the stylus is buried.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 mb-6">
            <ResultCard label="Interfacial shear stress τ" value={fmt(scratch.shearStress / 1e6, 0, " MPa")} subtext="H a / √(R² − a²)" />
            <ResultCard label="Contact radius a" value={fmt(scratch.contactRadius * 1e6, 1, " µm")} subtext="√(L_c / (π H))" />
          </div>
        </>
      )}

      {valid && method === "peel" && (
        <div className="grid gap-4 sm:grid-cols-2 mb-6">
          <ResultCard label="Interfacial fracture energy G" value={fmt(peelG, 2, " J/m²")} subtext="Kendall: F/b (1 − cos θ) + (F/b)² / (2Eh)" />
          <ResultCard label="Peel-arm stretching share" value={fmt(100 * peelShare, 2, " %")} subtext="(F/b)² / (2Eh) as a share of G" />
        </div>
      )}

      {valid && method === "tape" && (
        <div className="grid gap-4 sm:grid-cols-2 mb-6">
          <ResultCard label="ASTM D3359 class" value={cls ?? "—"} subtext={cls ? `area removed ${TAPE_CLASS_RANGE[cls]}` : undefined} />
        </div>
      )}

      {valid && method === "bend" && bend.stress < 0 && (
        <p className="mb-6 text-sm text-signal" role="status">
          No crack or delamination G: the film is in net compression ({fmt(bend.stress / 1e6, 0, " MPa")}), so it fails by buckling, which isn&apos;t modelled.
        </p>
      )}
      {valid && method === "bend" && (
        <div className="grid gap-4 sm:grid-cols-2 mb-6">
          <ResultCard label="Film strain (convex side)" value={fmt(bend.strain * 100, 3, " %")} subtext="h_s / (2R), tensile" />
          <ResultCard label="Film stress along the bend" value={fmt(bend.stress / 1e6, 0, " MPa")} subtext="σ_res + E_f ε / (1 − ν_f²)" />
          <ResultCard label="G, channel crack" value={fmt(bend.channelG, 3, " J/m²")} subtext="1.976 σ² h / Ē_f; cracks when ≥ film toughness" />
          <ResultCard label="G, interface delamination" value={fmt(bend.delaminationG, 3, " J/m²")} subtext="σ² h / (2 Ē_f); debonds when ≥ interface toughness" />
        </div>
      )}

      {method === "tape" && (
        <table className="mb-6 text-sm text-legend">
          <tbody>
            {TAPE_CLASSES.map((k) => (
              <tr key={k} className={k === cls ? "text-signal" : undefined}>
                <td className="pr-6 font-mono">{k}</td>
                <td>{TAPE_CLASS_RANGE[k]} of the cross-cut area removed</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="bg-module rounded p-4 mb-6 text-sm text-legend-2">
        <p className="font-semibold text-legend mb-2">Model</p>
        {method === "scratch" && (
          <p>
            Benjamin–Weaver: a spherical stylus sinks into a fully plastic substrate until the mean contact pressure equals the
            hardness H, and τ is the shear stress at the leading edge of the contact, with the prefactor k = 1 (later analyses give 0.2–1, Bull &amp; Berasetegui 2006, so τ is an upper estimate). It ranks coatings tested with one stylus;
            the critical load also depends on friction, film thickness, the stylus wear and the failure mode, so τ is not a work
            of adhesion. Use the substrate hardness from indentation at a similar depth (optical glasses ≈ 5–7 GPa).
          </p>
        )}
        {method === "peel" && (
          <p>
            Kendall&apos;s energy balance for steady peeling of a linear-elastic strip; G is the energy per unit area to separate
            the interface. Plastic bending of the arm near the peel front adds to the measured force and is not removed here, so
            G is an upper bound for a ductile arm. At small angles the stretching term dominates.
          </p>
        )}
        {method === "tape" && (
          <p>
            ASTM D3359 Method B: a cross-cut lattice is taped and pulled; the class follows from the area removed. The test is a
            pass/fail ranking and gives no adhesion energy.
          </p>
        )}
        {method === "bend" && (
          <p>
            A film on the convex side of a wide substrate bent to radius R carries ε = h<sub>s</sub>/(2R) with no strain across
            the bend (plane strain). G = Z σ²h/Ē<sub>f</sub>{" "}from Hutchinson &amp; Suo for a film much thinner than the substrate:
            Z = 1.976 for a channel crack with matched film and substrate moduli, ½ for steady-state delamination. A substrate
            more compliant than the film (a polymer) raises the channel-crack Z, and a stiffer one lowers it; the delamination G
            doesn&apos;t depend on the substrate. Residual stress from deposition and thermal mismatch, often hundreds of MPa in
            optical coatings, adds to the bending stress. A film in net compression (or on the concave side) buckles instead,
            which isn&apos;t modelled.
          </p>
        )}
      </div>

      {chart && <ChartPanel data={chart.data} layout={chart.layout} />}
    </>
  );
}
