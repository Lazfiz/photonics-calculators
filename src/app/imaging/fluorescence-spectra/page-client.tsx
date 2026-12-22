"use client";

import ChartPanel from "../../../components/chart-panel";
import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { FLUOROPHORES, brightness, fluorophoreByName, spectrumAt } from "../../../physics/imaging/fluorophores";
import { fluorescenceSpectraSummary } from "../../../physics/imaging/fluorescence-spectra";

const clamp = (x: number, lo: number, hi: number, fallback: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : fallback);
const fmt = (x: number, digits: number, unit = "") => (Number.isFinite(x) ? `${x.toFixed(digits)}${unit}` : "—");
/** A signal ratio in percent up to 10×, then as a multiple. */
const ratio = (x: number) =>
  x < 10 ? fmt(x * 100, 2, " %") : Number.isFinite(x) ? `${Number(x.toPrecision(3)).toLocaleString("en-US")}×` : "—";

const row = (label: string, value: string, color = "") => (
  <div className="flex justify-between border-b border-seam pb-2">
    <span className="text-legend-2">{label}</span>
    <span className={`font-mono ${color}`}>{value}</span>
  </div>
);

export default function FluorescenceSpectraPage() {
  const [dye1Name, setDye1] = useURLState("dye1", "EGFP");
  const [dye2Name, setDye2] = useURLState("dye2", "mCherry");
  const [laserRaw, setLaser] = useURLState("laser", 488); // nm
  const [centerRaw, setCenter] = useURLState("filterCenter", 525); // nm
  const [widthRaw, setWidth] = useURLState("filterBW", 50); // nm
  const [kappa2Raw, setKappa2] = useURLState("kappa2", 0.6667);
  const [nRaw, setN] = useURLState("n", 1.4);
  const [rRaw, setR] = useURLState("distance", 5); // nm
  const dye1 = fluorophoreByName(dye1Name);
  const dye2 = fluorophoreByName(dye2Name);
  const laser = clamp(laserRaw, 350, 800, 488) * 1e-9;
  const center = clamp(centerRaw, 350, 900, 525);
  const width = clamp(widthRaw, 1, 300, 50);
  const lo = (center - width / 2) * 1e-9;
  const hi = (center + width / 2) * 1e-9;
  const kappa2 = clamp(kappa2Raw, 0, 4, 2 / 3);
  const n = clamp(nRaw, 1, 2, 1.4);
  const r = clamp(rRaw, 0.5, 20, 5) * 1e-9;

  const summary = fluorescenceSpectraSummary({
    donor: dye1, acceptor: dye2, laser, filterLow: lo, filterHigh: hi, kappa2, n, distance: r,
  });
  const dyes = [dye1, dye2].map((f, i) => ({ f, ex: summary.dyes[i].excitation, inFilter: summary.dyes[i].inFilter }));
  const { bleed, bleedReverse, overlap: J, R0, efficiency: E } = summary;

  const wl = Array.from({ length: Math.max(800, Math.ceil(center + width / 2)) - 350 + 1 }, (_, i) => 350 + i);
  const shape = (b: typeof dye1.ex) => wl.map((l) => spectrumAt(b, l * 1e-9));
  const integrand = wl.map((l) => spectrumAt(dye1.em, l * 1e-9) * spectrumAt(dye2.ex, l * 1e-9) * l ** 4);
  const integrandMax = Math.max(...integrand);
  const line = (x: number[], y: number[], name: string, color: string, dash?: string) => ({
    x, y, type: "scatter" as const, mode: "lines" as const, name, line: { color, width: 2, ...(dash ? { dash } : {}) },
  });
  const chart = [
    line(wl, shape(dye1.ex), `${dye1.name} excitation`, "#60a5fa", "dash"),
    line(wl, shape(dye1.em), `${dye1.name} emission`, "#4ade80"),
    line(wl, shape(dye2.ex), `${dye2.name} excitation`, "#fb923c", "dash"),
    line(wl, shape(dye2.em), `${dye2.name} emission`, "#f87171"),
    line(wl, wl.map((l) => (l >= center - width / 2 && l <= center + width / 2 ? 1 : 0)), "Emission filter", "#fbbf24", "dot"),
    line([laser * 1e9, laser * 1e9], [0, 1.05], "Laser line", "#e4dfd4"),
    line(wl, integrand.map((v) => (integrandMax > 0 ? v / integrandMax : 0)), "Förster integrand F_D ε_A λ⁴ (norm.)", "#c77a4a", "dot"),
  ];

  const select = (value: string, onChange: (v: string) => void, label: string) => (
    <label className="block">
      <span className="block text-sm text-legend-2 mb-1">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-raised border border-legend-3/35 rounded px-3 py-2 text-legend">
        {FLUOROPHORES.map((f) => (
          <option key={f.name} value={f.name}>{`${f.name}: ${f.exPeak_nm}/${f.emPeak_nm} nm, Φ ${f.quantumYield}`}</option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2 mb-8">
        <div className="bg-module border border-seam rounded-lg p-4 space-y-4">
          {select(dye1.name, setDye1, "Fluorophore 1 (FRET donor)")}
          {select(dye2.name, setDye2, "Fluorophore 2 (FRET acceptor)")}
          <ValidatedNumberInput label="Laser line (nm)" value={laserRaw} onChange={setLaser} min={350} max={800} step="1" />
          <ValidatedNumberInput label="Emission filter centre (nm)" value={centerRaw} onChange={setCenter} min={350} max={900} step="1" />
          <ValidatedNumberInput label="Emission filter width (nm)" value={widthRaw} onChange={setWidth} min={1} max={300} step="1" />
          <ValidatedNumberInput label="Orientation factor κ²" value={kappa2Raw} onChange={setKappa2} min={0} max={4} step="0.01" />
          <ValidatedNumberInput label="Refractive index n" value={nRaw} onChange={setN} min={1} max={2} step="0.01" />
          <ValidatedNumberInput label="Donor–acceptor distance r (nm)" value={rRaw} onChange={setR} min={0.5} max={20} step="0.1" />
        </div>

        <div className="bg-module border border-seam rounded-lg p-4 space-y-3">
          <h2 className="text-lg font-semibold">Results</h2>
          {dyes.map(({ f, ex, inFilter }, i) => (
            <div key={i} className="space-y-2">
              <p className={`text-sm font-semibold ${i === 0 ? "text-phosphor" : "text-signal"}`}>{f.name}</p>
              {row("Ex/Em peak (FPbase)", `${f.exPeak_nm}/${f.emPeak_nm} nm`)}
              {row("ε, Φ, brightness εΦ", `${f.extinction.toLocaleString("en-US")} M⁻¹cm⁻¹, ${f.quantumYield}, ${brightness(f).toFixed(1)} mM⁻¹cm⁻¹`)}
              {row("Stokes shift", `${f.emPeak_nm - f.exPeak_nm} nm`)}
              {row("Excitation at the laser", fmt(ex * 100, 1, " % of peak"))}
              {row("Emission in the filter", fmt(inFilter * 100, 1, " %"))}
            </div>
          ))}
          {row(`${dye2.name} signal / ${dye1.name} signal in the filter`, ratio(bleed), "text-legend")}
          {row(`${dye1.name} signal / ${dye2.name} signal in the filter`, ratio(bleedReverse), "text-legend")}
          {row("Förster overlap J", Number.isFinite(J) ? `${J.toExponential(3)} M⁻¹cm⁻¹nm⁴` : "—", "text-legend")}
          {row("Förster radius R₀", fmt(R0 * 1e9, 2, " nm"), "text-legend")}
          {row("FRET efficiency at r", fmt(E * 100, 1, " %"), "text-legend")}
        </div>
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <h2 className="text-lg font-semibold mb-4">Spectra</h2>
        <ChartPanel bare
          data={chart}
          layout={{
            paper_bgcolor: "transparent", plot_bgcolor: "transparent", font: { color: "#ccc" }, margin: { l: 60, r: 20, t: 20, b: 60 },
            xaxis: { title: "Wavelength (nm)", gridcolor: "#333" }, yaxis: { title: "Normalised intensity", gridcolor: "#333", range: [0, 1.05] }, showlegend: true,
          }}
        />
      </div>

      <div className="bg-module border border-seam rounded-lg p-4 mb-6">
        <h3 className="text-lg font-semibold mb-2">Model</h3>
        <div className="text-sm text-legend space-y-1 font-mono">
          <p>signal ∝ ε f_ex(λ_laser) Φ ∫_filter F(λ)dλ / ∫F(λ)dλ</p>
          <p>J = ∫F_D ε_A λ⁴ dλ / ∫F_D dλ, R₀ = 0.02108 (κ² Φ_D n⁻⁴ J)^(1/6) nm, E = 1/(1 + (r/R₀)⁶)</p>
        </div>
        <p className="text-xs text-legend-3 mt-2">
          Peaks, extinction coefficients, quantum yields and spectra come from FPbase (spectra CC BY-SA 4.0), sampled every 1 nm
          and interpolated linearly, so the weak anti-Stokes tails are kept; the excitation spectrum stands in for the
          absorption. A spectrum falls to 0 within 1 nm past its record, and each record ends at 6 % of the peak or less, or below the
          lowest laser line (350 nm). miRFP670&apos;s excitation record starts at 520 nm and omits its Soret band near 390 nm, so its
          blue excitation reads 0.
          The filter is an ideal top hat and the two dyes are compared at equal concentration and equal laser photon flux.
          The orientation factor κ² = 2/3 assumes freely rotating dipoles, which fusion proteins often are not.
        </p>
      </div>
    </>
  );
}
