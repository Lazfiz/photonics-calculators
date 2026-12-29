"use client";

import { useEffect, useState } from "react";
import PlotlyPanel from "./plotly-panel";
import { PLOTLY_TRACE_TYPES } from "./plotly-traces";
import ErrorBoundary from "./error-boundary";
import ChartPlaceholder, { chartBoxClass } from "./chart-placeholder";

interface ChartPanelProps {
  data: Record<string, unknown>[];
  layout?: Record<string, unknown>;
  config?: Record<string, unknown>;
  title?: string;
  className?: string;
  /** The page draws its own card (border, padding) around the chart: leave out the chart's. */
  bare?: boolean;
}

export function needsPlotly(data: Record<string, unknown>[]): boolean {
  // Only route to Plotly for truly complex chart types that SVG can't handle
  return data.some(t => PLOTLY_TRACE_TYPES.includes(t.type as string));
}

type SimpleChartType = typeof import("./scoped-simple-chart").default;
let loadedSimpleChart: SimpleChartType | null = null;

// SimpleChart loads after hydration, out of the initial JS; until then a placeholder of the chart's size holds its
// place (no layout shift). The server and the hydration render both draw the placeholder; a page reached by client
// navigation, with the chunk already loaded, draws the chart at once. A failed load throws into the ErrorBoundary.
function LazySimpleChart(props: ChartPanelProps) {
  // The initializer form: useState(component) would call the component as a lazy initializer.
  const [SimpleChart, setSimpleChart] = useState<SimpleChartType | null>(() => loadedSimpleChart);
  useEffect(() => {
    if (SimpleChart) return;
    import("./scoped-simple-chart").then(
      (m) => { loadedSimpleChart = m.default; setSimpleChart(() => m.default); },
      (error: unknown) => setSimpleChart(() => { throw error; }),
    );
  }, [SimpleChart]);
  return SimpleChart ? <SimpleChart {...props} /> : <ChartPlaceholder layout={props.layout} title={props.title} className={props.className} bare={props.bare} />;
}

// Both renderers draw the page's colours in the scope palette (chart-scope.ts): SimpleChart through
// ScopedSimpleChart, Plotly in plotly-chart.tsx. The mapping loads with them, after hydration.
// A chart that fails says so in its own place, whichever renderer drew it; the results around it stay.
export default function ChartPanel(props: ChartPanelProps) {
  return (
    <ErrorBoundary what={props.title ? `The chart “${props.title}”` : "The chart"} className={chartBoxClass(props.className, props.bare)} resetKey={props.data}>
      {needsPlotly(props.data) ? <PlotlyPanel {...props} /> : <LazySimpleChart {...props} />}
    </ErrorBoundary>
  );
}
