"use client";

import SimpleLineChart from "../../../components/simple-line-chart";
import ResultCard from "../../../components/result-card";
import InputSlider from "../../../components/input-slider";
import { useURLState } from "../../../hooks/use-url-state";
import {
  QE_MATERIALS, QE_RANGE, QE_SURFACES, quantumEfficiencySummary, resolveQeInputs,
  type QeMaterial, type QeSurface,
} from "../../../physics/detectors/quantum-efficiency";

// Illustrative structures: collecting thickness W, substrate diffusion length L, dead layer d (µm).
const PRESETS = [
  { id: "pin", label: "Si PIN photodiode", material: "si", W: 20, L: 100, d: 0, fill: 1, gain: 1 },
  { id: "bsi-ccd", label: "Back-illuminated CCD", material: "si", W: 15, L: 0, d: 0, fill: 1, gain: 1 },
  { id: "deep-ccd", label: "Deep-depletion CCD", material: "si", W: 40, L: 0, d: 0, fill: 1, gain: 1 },
  { id: "fsi-cmos", label: "Front-illuminated CMOS", material: "si", W: 3, L: 0, d: 0.1, fill: 0.5, gain: 1.6 },
  { id: "ingaas-pin", label: "InGaAs p-i-n", material: "ingaas", W: 3, L: 0, d: 0, fill: 1, gain: 1 },
] as const;

const pct = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : "—");

export default function QuantumEfficiencyPage() {
  const [materialRaw, setMaterial] = useURLState("material", "si");
  const [WRaw, setW] = useURLState("thickness", 20);
  const [LRaw, setL] = useURLState("diffusionLength", 100);
  const [dRaw, setD] = useURLState("deadLayer", 0);
  const [surfaceRaw, setSurface] = useURLState("surface", "ar");
  const [RRaw, setR] = useURLState("reflectance", 0.05);
  const [fillRaw, setFillFactor] = useURLState("fillFactor", 1);
  const [gainRaw, setMicrolensGain] = useURLState("microlensGain", 1);
  const [probeRaw, setProbeWavelength] = useURLState("probeWavelength", 850);
  const inputs = resolveQeInputs({
    material: materialRaw, thickness: WRaw, diffusionLength: LRaw, deadLayer: dRaw, surface: surfaceRaw,
    reflectance: RRaw, fillFactor: fillRaw, microlensGain: gainRaw, probeWavelength: probeRaw,
  });
  const { material, surface, W, L, d, fillFactor, microlensGain, probe, opticalFill } = inputs;
  const range = QE_RANGE[material];
  const surfaceOptions: readonly QeSurface[] = material === "si" ? QE_SURFACES : ["ar"];
  const summary = quantumEfficiencySummary(inputs);
  const { wl, qe, internal, peakIndex, probeQe, probeReflectance, probeResponsivity } = summary;
  const peakWavelength = summary.peakHigh > summary.peakLow ? `${summary.peakLow.toFixed(0)}–${summary.peakHigh.toFixed(0)} nm (flat)` : `${summary.peakLow.toFixed(0)} nm`;

  const chartSeries = [
    { name: "Effective QE", color: "#60a5fa", points: wl.map((x, i) => ({ x, y: qe[i] * 100 })) },
    { name: "Internal QE (no reflection or fill loss)", color: "#9ca3af", points: wl.map((x, i) => ({ x, y: internal[i] * 100 })) },
    { name: "Probe", color: "#22c55e", showPoints: true, points: [{ x: probe, y: probeQe * 100 }] },
  ];

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setMaterial(p.material);
    setW(p.W);
    setL(p.L);
    setD(p.d);
    setFillFactor(p.fill);
    setMicrolensGain(p.gain);
    if (p.material !== material) setProbeWavelength(QE_RANGE[p.material].probe);
  };
  // Switching material loads its default structure: the silicon W, L and d mean nothing on an InP substrate.
  const selectMaterial = (m: QeMaterial) => {
    if (m !== material) applyPreset(PRESETS.find((p) => p.id === (m === "ingaas" ? "ingaas-pin" : "pin"))!);
  };
  const active = PRESETS.find((p) => p.material === material && p.W === W && p.L === L && p.d === d && p.fill === fillFactor && p.gain === microlensGain);
  const chip = (on: boolean) => `rounded-full border px-3 py-1 transition ${on ? "border-phosphor-dim bg-phosphor/10 text-phosphor" : "border-legend-3/35 bg-module text-legend hover:border-legend-3"}`;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-legend">
        <span>Absorber:</span>
        {QE_MATERIALS.map((m) => (
          <button key={m} onClick={() => selectMaterial(m)} aria-pressed={material === m} className={chip(material === m)}>
            {m === "si" ? "Silicon" : "In₀.₅₃Ga₀.₄₇As (InP cap)"}
          </button>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.id} onClick={() => applyPreset(p)} aria-pressed={active?.id === p.id} className={`${chip(active?.id === p.id)} text-sm`}>{p.label}</button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-4">
        <InputSlider label="Collecting thickness W" value={WRaw} onChange={setW} min={0.5} max={500} step={0.5} unit="µm" />
        {material === "ingaas" ? (
          <div className="text-sm text-legend-2">Substrate diffusion length L: 0 (the InP substrate is transparent)</div>
        ) : (
          <InputSlider label="Substrate diffusion length L (0 = slab)" value={LRaw} onChange={setL} min={0} max={1000} step={5} unit="µm" />
        )}
        <InputSlider label="Dead layer d" value={dRaw} onChange={setD} min={0} max={2} step={0.01} unit="µm" />
        <InputSlider label="Fill factor" value={fillRaw} onChange={setFillFactor} min={0.1} max={1} step={0.01} />
        <InputSlider label="Microlens gain" value={gainRaw} onChange={setMicrolensGain} min={1} max={3} step={0.05} />
        <InputSlider label="Probe wavelength" value={probeRaw} onChange={setProbeWavelength} min={range.lo} max={range.hi} step={1} unit="nm" />
      </div>

      <div className="mb-8 flex flex-wrap items-center gap-3 text-sm text-legend">
        <span>Front surface:</span>
        {surfaceOptions.map((s) => (
          <button key={s} onClick={() => setSurface(s)} aria-pressed={surface === s} className={chip(surface === s)}>
            {s === "ar" ? "AR coated (fixed R)" : "Bare silicon (Fresnel)"}
          </button>
        ))}
        {surface === "ar" && (
          <div className="min-w-56 flex-1">
            <InputSlider label="Reflectance R" value={RRaw} onChange={setR} min={0} max={0.5} step={0.01} />
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <ResultCard label="QE at probe λ" value={pct(probeQe)} subtext={`ℛ = ${Number.isFinite(probeQe) ? probeResponsivity.toFixed(3) : "—"} A/W; R = ${pct(probeReflectance)}`} />
        <ResultCard label="Peak QE" value={pct(qe[peakIndex])} subtext={`Optical fill ${pct(opticalFill)}`} />
        <ResultCard label="Peak wavelength" value={peakWavelength} />
      </div>

      <div className="bg-module rounded p-4 mb-6 text-sm text-legend space-y-1">
        <p>QE = (1 − R)·e^(−α·d)·[1 − e^(−α·W)/(1 + α·L)] × min(1, fill factor × microlens gain)</p>
        {material === "si" ? (
          <p>
            α(λ) is crystalline silicon at 300 K (Green 2008). Blue light is lost in the dead layer (α ≈ 10⁵ cm⁻¹
            at 400 nm), near-infrared light passes through a thin collecting layer (α(900 nm) = 303 cm⁻¹, a 33 µm
            absorption length). The presets are illustrative structures, not a specific product; real sensors add
            AR-coating ripple, gate and colour-filter absorption, and etaloning in thin back-illuminated layers.
          </p>
        ) : (
          <p>
            α = 2.4×10⁴ cm⁻¹·√(E − E_g/eV) for In₀.₅₃Ga₀.₄₇As at 300 K (E_g = 0.7373 eV, cutoff 1682 nm), fitted to
            Adachi&apos;s model within ±12 % from 0.95 to 1.62 µm. The InP cap is taken as opaque above its 1.353 eV
            gap, so QE is 0 short of 916 nm. A 3 µm absorber reaches α·W = 1.8 at 1550 nm; collection is ideal, with no
            loss in the contact layers.
          </p>
        )}
      </div>

      <SimpleLineChart title={material === "si" ? "Silicon detector quantum efficiency" : "InGaAs detector quantum efficiency"} xLabel="Wavelength (nm)" yLabel="QE (%)" series={chartSeries} />
    </>
  );
}
