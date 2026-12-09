"use client";

import { useMemo } from "react";
import SimpleChart from "./simple-chart";
import { scopeChart } from "./chart-scope";

type Props = Parameters<typeof SimpleChart>[0];

/** SimpleChart with the page's colours in the scope palette (chart-scope.ts). ChartPanel loads it after hydration. */
export default function ScopedSimpleChart(props: Props) {
  const themed = useMemo(() => scopeChart(props.data, props.layout), [props.data, props.layout]);
  return <SimpleChart {...props} {...themed} />;
}
