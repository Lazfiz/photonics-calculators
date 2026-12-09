import dynamic from "next/dynamic";
import type { PlotParams } from "react-plotly.js";

export const PlotlyChart = dynamic(
  async () => {
    const [{ default: createPlotlyComponent }, { default: Plotly }, { scopeChart }] = await Promise.all([
      import("react-plotly.js/factory"),
      import("./plotly-bundle"),
      import("./chart-scope"),
    ]);
    const Plot = createPlotlyComponent(Plotly);
    // The page's colours in the scope palette (chart-scope.ts).
    return function ScopedPlot(props: PlotParams) {
      const { data, layout } = scopeChart(props.data as unknown as Record<string, unknown>[], props.layout as Record<string, unknown>);
      return <Plot {...props} data={data as unknown as PlotParams["data"]} layout={layout as PlotParams["layout"]} />;
    };
  },
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[400px] flex items-center justify-center bg-screen border border-black rounded-[3px]">
        <span className="font-mono text-legend-3 text-sm animate-pulse">Loading visualizer…</span>
      </div>
    ),
  },
);
