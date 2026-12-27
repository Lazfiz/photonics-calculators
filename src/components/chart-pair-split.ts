type Trace = Record<string, unknown>;
type Layout = Record<string, unknown>;

/** A copy of an object without the given keys. */
function omit(source: unknown, keys: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(Object.entries((source ?? {}) as Record<string, unknown>).filter(([key]) => !keys.includes(key)));
}

/** Splits a side-by-side layout (xaxis/yaxis and xaxis2/yaxis2) into two charts of their own, each on its own axes. */
export function splitChartPair(data: Trace[], layout: Layout): { data: Trace[]; layout: Layout }[] {
  const shared = omit(layout, ["xaxis", "yaxis", "xaxis2", "yaxis2", "grid"]);
  // domain and anchor place an axis in a frame that holds two plots.
  const axis = (key: string) => omit(layout[key], ["domain", "anchor"]);
  const chart = (second: boolean) => ({
    data: data.filter((t) => (t.xaxis === "x2") === second).map((t) => omit(t, ["xaxis", "yaxis"])),
    layout: { ...shared, xaxis: axis(second ? "xaxis2" : "xaxis"), yaxis: axis(second ? "yaxis2" : "yaxis") },
  });
  return [chart(false), chart(true)];
}
