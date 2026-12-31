"use client";

import type { PlotParams } from "react-plotly.js";
import { PlotlyChart } from "./plotly-chart";
import { chartBoxClass } from "./chart-placeholder";
import { useDownload } from "./chart-download";
import { SCOPE } from "./chart-colors";
import { chartName } from "./chart-name";

interface PlotlyPanelProps {
  data: Record<string, unknown>[];
  layout?: Record<string, unknown>;
  config?: Record<string, unknown>;
  title?: string;
  className?: string;
  bare?: boolean;
}

type GraphDiv = HTMLElement & { data: Record<string, unknown>[]; layout: Record<string, unknown> };

const stem = async (title?: string) => {
  const { fileStem } = await import("./chart-axes");
  return fileStem(title || `${location.pathname.split("/").filter(Boolean).pop() ?? ""}-chart`);
};

// Modebar icons in a 1000-unit box, SVG y down; inner subpaths run the other way round to cut holes.
const IMAGE_ICON = { width: 1000, height: 1000, path: "M100 200h800v600H100zM180 280v440h640V280zM240 660l160-200 120 140 80-80 160 140z" };
const TABLE_ICON = {
  width: 1000, height: 1000,
  path: "M100 150h800v700H100zM180 230v140h260V230zm340 0v140h300V230zM180 450v140h260V450zm340 0v140h300V450zM180 670v100h260V670zm340 0v100h300V670z",
};

/** "PNG" and "CSV" modebar buttons, the Plotly counterpart of the SVG charts' ChartActions. The code loads on click. */
function exportButtons(download: ReturnType<typeof useDownload>["download"], title?: string) {
  return [
    {
      name: "png", title: "Download chart as PNG image", icon: IMAGE_ICON,
      click: (gd: GraphDiv) => download("PNG", async () => {
        const [{ default: Plotly }, { downloadDataUrl, BACKGROUND }, fileName] = await Promise.all([
          import("./plotly-bundle"), import("./chart-export"), stem(title),
        ]);
        // The card's background behind a transparent chart, so the axis text stays readable in the file.
        const paper = gd.layout.paper_bgcolor;
        const layout = { ...gd.layout, paper_bgcolor: !paper || paper === "transparent" ? BACKGROUND : paper };
        const url = await Plotly.toImage({ data: gd.data, layout }, { format: "png", scale: 2, width: gd.clientWidth, height: gd.clientHeight });
        downloadDataUrl(url, `${fileName}.png`);
      }),
    },
    {
      name: "csv", title: "Download chart data as CSV", icon: TABLE_ICON,
      click: (gd: GraphDiv) => download("CSV", async () => {
        const [{ plotlyCsv }, { downloadCsv }, fileName] = await Promise.all([import("./chart-axes"), import("./chart-export"), stem(title)]);
        downloadCsv(plotlyCsv(gd.data), `${fileName}.csv`);
      }),
    },
  ];
}

/** The chart's name for a screen reader, from the title or the layout's titles (a string or `{ text }`). */
function plotlyName(title: string | undefined, layout: Record<string, unknown>): string {
  const text = (box: unknown) => {
    const t = (box as { title?: unknown } | undefined)?.title;
    return typeof t === "string" ? t : String((t as { text?: unknown } | undefined)?.text ?? "");
  };
  return chartName(title || text(layout), text(layout.xaxis), text(layout.yaxis));
}

/** A Plotly chart (heatmap, 3-D, polar) in the chart card, with the site's dark defaults and the export buttons. */
export default function PlotlyPanel({ data, layout = {}, config = {}, title, className = "", bare = false }: PlotlyPanelProps) {
  const { download, failure } = useDownload();
  return (
    <div className={chartBoxClass(className, bare)} role="group" aria-label={plotlyName(title, layout)}>
      {title ? <h2 className="mb-3 font-mono text-base font-bold text-legend">{title}</h2> : null}
      {failure}
      <PlotlyChart
        data={data as PlotParams["data"]}
        layout={{
          paper_bgcolor: "transparent",
          plot_bgcolor: SCOPE.screen,
          font: { color: SCOPE.text },
          margin: { t: 30, r: 20, b: 50, l: 60 },
          height: 400,
          modebar: { bgcolor: "rgba(0,0,0,0)", color: SCOPE.text, activecolor: SCOPE.title },
          ...layout,
        }}
        config={{ responsive: true, displaylogo: false, modeBarButtons: [exportButtons(download, title)], ...config }}
        className="w-full"
      />
    </div>
  );
}
