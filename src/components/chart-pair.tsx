"use client";

import ChartPanel from "./chart-panel";
import { splitChartPair } from "./chart-pair-split";

/** Two charts side by side, below each other on a phone. ChartPanel draws a single x axis, so each chart gets its own panel. */
export default function ChartPair({ data, layout }: { data: Record<string, unknown>[]; layout: Record<string, unknown> }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {splitChartPair(data, layout).map((chart, i) => (
        <ChartPanel key={i} data={chart.data} layout={chart.layout} />
      ))}
    </div>
  );
}
