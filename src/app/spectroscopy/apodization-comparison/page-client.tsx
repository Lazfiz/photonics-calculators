"use client";

import { useMemo } from "react";
import ChartPanel from "../../../components/chart-panel";

import ValidatedNumberInput from "../../../components/validated-number-input";
import { useURLState } from "../../../hooks/use-url-state";
import { listFrom, toggledList } from "../../../lib/list-param";
import { WINDOWS, lineShapeDb, windowSamples, type WindowName } from "../../../physics/spectroscopy/apodization-comparison";

const colors: Record<WindowName, string> = {
  boxcar: "#60a5fa",
  hanning: "#34d399",
  hamming: "#fbbf24",
  blackman: "#f87171",
  "blackman-harris": "#c77a4a",
  nuttall: "#fb923c",
  gaussian: "#38bdf8",
  triangular: "#c77a4a",
  kaiser: "#f472b6",
};

const NAMES = Object.keys(WINDOWS) as WindowName[];
const DEFAULT_WINDOWS = "boxcar,hanning,blackman,blackman-harris,gaussian";

export default function ApodizationComparisonPage() {
  const [windowsRaw, setWindows] = useURLState("windows", DEFAULT_WINDOWS);
  // At least one window stays on the chart.
  const shown = listFrom(windowsRaw, NAMES).length > 0 ? windowsRaw : DEFAULT_WINDOWS;
  const selected = useMemo(() => listFrom(shown, NAMES), [shown]);
  const [nPoints, setNPoints] = useURLState("nPoints", 512, { min: 16, max: 2048 });
  const [viewDb, setViewDb] = useURLState("viewDb", -120, { min: -200, max: -10 });

  const toggle = (w: WindowName) => {
    const next = toggledList(shown, NAMES, w);
    if (next) setWindows(next);
  };

  const chartData = useMemo(() => {
    const N = Math.round(nPoints);
    const x = Array.from({ length: N }, (_, i) => i - (N - 1) / 2);
    const traces: Record<string, unknown>[] = [];
    for (const name of selected) {
      const win = windowSamples(name, N);
      // 8× zero padding resolves the sidelobes (unpadded bins fall on the zeros of most windows).
      const ils = lineShapeDb(win, 8);
      const { label } = WINDOWS[name];
      traces.push(
        { x, y: win, type: "scatter", mode: "lines", name: `${label} (window)`, line: { color: colors[name], width: 1.5 } },
        { x: ils.bins, y: ils.db, type: "scatter", mode: "lines", name: `${label} (ILS)`, line: { color: colors[name], dash: "dash" }, xaxis: "x2", yaxis: "y2" },
      );
    }
    return traces;
  }, [selected, nPoints]);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 mb-8">
        <ValidatedNumberInput label="N Points" value={nPoints} onChange={setNPoints} min={16} max={2048} step="1" />
        <ValidatedNumberInput label="View Range (dB)" value={viewDb} onChange={setViewDb} min={-200} max={-10} />
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {NAMES.map(w => (
          <button key={w} onClick={() => toggle(w)} aria-pressed={selected.includes(w)}
            className={`px-3 py-1.5 rounded text-sm font-mono border ${selected.includes(w) ? "border-phosphor-dim bg-phosphor/10 text-legend" : "border-legend-3/35 bg-module text-legend-2"}`}>
            {WINDOWS[w].label} ({WINDOWS[w].sidelobeDb} dB, ENBW {WINDOWS[w].enbw.toFixed(2)})
          </button>
        ))}
      </div>

      <div className="bg-module rounded-lg p-4 mb-6 text-sm text-legend space-y-1">
        <p><span className="text-legend font-mono">ILS(f) = |FT&#123;w(t)&#125;|</span> — the instrument line shape determines peak shape.</p>
        <p>Lower sidelobe level → less ringing, but wider main lobe → lower resolution.</p>
        <p className="text-legend-3">On the buttons: the highest sidelobe (dB) and the equivalent noise bandwidth N·Σw²/(Σw)² in bins (boxcar = 1), measured from these windows at N = 512. Window definitions: Harris, Proc. IEEE 66, 51 (1978); Nuttall, IEEE Trans. ASSP 29, 84 (1981).</p>
      </div>

      <ChartPanel data={chartData} layout={{
        paper_bgcolor: "#111827", plot_bgcolor: "#111827", font: { color: "#9ca3af" },
        grid: { rows: 1, columns: 2, pattern: "independent" },
        xaxis: { title: "Sample Point", gridcolor: "#374151", domain: [0, 0.47] },
        yaxis: { title: "Amplitude", gridcolor: "#374151", range: [-0.1, 1.1] },
        xaxis2: { title: "Frequency Bin", gridcolor: "#374151", domain: [0.53, 1] },
        yaxis2: { title: "Magnitude (dB)", gridcolor: "#374151", range: [viewDb, 5] },
        height: 500, margin: { t: 30, b: 40 }, legend: { font: { size: 11 } },
      }} />
    </>
  );
}
