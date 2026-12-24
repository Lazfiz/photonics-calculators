// On its own: plotly-panel.tsx is in the initial JS of every ChartPanel page, and chart-axes.ts loads after hydration.
/** What a screen reader calls a chart: its title, else its axes. Plotly's markup (`n<sub>2</sub>`) is dropped. */
export function chartName(title: string | undefined, xLabel: string, yLabel: string): string {
  const axes = xLabel && yLabel ? `${yLabel} versus ${xLabel}` : yLabel || xLabel;
  return (title || axes).replace(/<[^>]*>/g, "").trim() || "Chart";
}
