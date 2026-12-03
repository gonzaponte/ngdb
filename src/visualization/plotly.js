import { el, numeric } from "../components/dom.js";
import { compatibleUnits, unitLabel } from "../scientific/units.js";

const colors = [
  "#086787",
  "#c05a1e",
  "#6852a4",
  "#237449",
  "#a43169",
  "#4262a3",
];
let modulePromise;
const charts = new WeakMap();

export function disposePlots(root) {
  for (const host of root.querySelectorAll(".plot")) {
    charts.get(host)?.purge(host);
    charts.delete(host);
  }
}

function escapePlot(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function nameFor(panel) {
  const descriptor = [
    ...Object.values(panel.qualifiers ?? {}),
    ...Object.values(panel.conventions ?? {}),
  ].join(", ");
  return descriptor
    ? `${panel.property.name} (${descriptor})`
    : panel.property.name;
}

function tracesFor(panel, config, label, yaxis, startColor) {
  return panel.series.flatMap((series, i) => {
    const color = colors[(i + startColor) % colors.length];
    const record = series.record;
    const name = `${record.title}${series.modified ? " (modified parameters)" : ""}`;
    const common = {
      type: "scatter",
      yaxis,
      name: escapePlot(name),
      legendgroup: record.id,
      marker: { color, size: 7 },
      line: { color, width: 2 },
      hovertemplate: `%{x:.6g} ${escapePlot(label)}<br>%{y:.6g} ${escapePlot(unitLabel(panel.yUnit))}<extra>%{fullData.name}</extra>`,
    };
    const x = (point) =>
      config.xScale === "log" && point.x <= 0 ? null : point.x;
    const y = (point) =>
      config.yScale === "log" && point.y <= 0 ? null : point.y;
    const trace = (points, options = {}) => ({
      ...common,
      x: points.map(x),
      y: points.map(y),
      connectgaps: false,
      ...options,
    });
    if (record.storage) {
      const points = series.points.filter(
        ({ status }) => !status.endsWith("-limit"),
      );
      const mode =
        series.transform === "points"
          ? "markers"
          : series.transform === "resample"
            ? "lines"
            : "lines+markers";
      const error_y = points.some(
        ({ low, high }) => low != null && high != null,
      )
        ? {
            type: "data",
            symmetric: false,
            array: points.map(({ high }) => high),
            arrayminus: points.map(({ low }) => low),
          }
        : undefined;
      const limits = ["upper-limit", "lower-limit"].flatMap((status) => {
        const constrained = series.points.filter(
          (point) => point.status === status,
        );
        return constrained.length
          ? [
              trace(constrained, {
                mode: "markers",
                name: escapePlot(`${name} · ${status.replace("-", " ")}`),
                marker: {
                  ...common.marker,
                  symbol:
                    status === "upper-limit" ? "triangle-down" : "triangle-up",
                  size: 10,
                },
              }),
            ]
          : [];
      });
      return [trace(points, { mode, error_y }), ...limits];
    }
    const statuses = ["valid", "unknown", "extrapolated"];
    return statuses.flatMap((status) => {
      if (
        !series.points.some(
          (point) => point.status === status && point.y !== null,
        )
      )
        return [];
      const data = series.points.map((point, j, points) => {
        const boundary =
          status === "extrapolated" &&
          point.status === "valid" &&
          [points[j - 1], points[j + 1]].some(
            (neighbor) => neighbor?.status === "extrapolated",
          );
        return point.status === status || boundary
          ? point
          : { ...point, y: null };
      });
      return [
        trace(data, {
          name: escapePlot(
            status === "valid"
              ? name
              : `${name} · ${status === "unknown" ? "domain unreported" : status}`,
          ),
          mode:
            data.filter((point) => point.y !== null).length > 1
              ? "lines"
              : "markers",
          line: {
            ...common.line,
            dash:
              status === "valid"
                ? "solid"
                : status === "unknown"
                  ? "dot"
                  : "dash",
          },
        }),
      ];
    });
  });
}

export async function renderPlots(root, plot, config) {
  if (!plot.panels.length) return;
  modulePromise ??= import("plotly.js-basic-dist-min").catch((error) => {
    modulePromise = undefined;
    throw error;
  });
  const { default: Plotly } = await modulePromise;
  if (!root.isConnected) return;
  const dual =
    config.layout === "dual" &&
    plot.panels.length === 2 &&
    compatibleUnits(plot.panels[0].yUnit, plot.panels[1].yUnit);
  const groups = dual ? [plot.panels] : plot.panels.map((panel) => [panel]);
  const x = `${plot.quantity.name} (${unitLabel(plot.xUnit)})`;
  const axis = (title, type) => ({
    title: { text: escapePlot(title), standoff: 12 },
    type,
    automargin: true,
    gridcolor: "#e6edf5",
    zerolinecolor: "#bdcbde",
  });
  let color = 0;
  for (const panels of groups) {
    if (!root.isConnected) return;
    const [first, second] = panels;
    const title = (panel) => `${nameFor(panel)} (${unitLabel(panel.yUnit)})`;
    const host = el("div", {
      class: "plot",
      role: "group",
      "aria-label": `${panels.map(nameFor).join(" and ")} by ${plot.quantity.name}`,
    });
    const data = panels.flatMap((panel, i) => {
      const traces = tracesFor(
        panel,
        config,
        unitLabel(plot.xUnit),
        i === 0 ? "y" : "y2",
        color,
      );
      color += panel.series.length;
      return traces;
    });
    const info = el(
      "ul",
      { class: "plot-summary" },
      panels.flatMap((panel) =>
        panel.series.map((series) =>
          el(
            "li",
            {},
            `${series.record.title}: ${series.points.filter(({ y }) => y !== null).length} plotted values`,
            series.range
              ? ` over ${series.range.map(numeric).join(" to ")} ${unitLabel(series.axis.unit)}`
              : "",
          ),
        ),
      ),
    );
    root.append(
      el(
        "section",
        { class: "plot-panel" },
        el("h3", {}, panels.map(nameFor).join(" / ")),
        host,
        el("details", {}, el("summary", {}, "Plot summary"), info),
      ),
    );
    charts.set(host, Plotly);
    await Plotly.newPlot(
      host,
      data,
      {
        xaxis: axis(x, config.xScale),
        yaxis: axis(title(first), config.yScale),
        ...(second
          ? {
              yaxis2: {
                ...axis(title(second), config.yScale),
                overlaying: "y",
                side: "right",
                showgrid: false,
              },
            }
          : {}),
        hovermode: "closest",
        margin: { t: 12, r: second ? 72 : 30, b: 55, l: 75 },
        font: { family: "system-ui, sans-serif", color: "#243653", size: 13 },
        legend: { orientation: "h", y: -0.3 },
        paper_bgcolor: "#fff",
        plot_bgcolor: "#fff",
      },
      {
        responsive: true,
        displaylogo: false,
        scrollZoom: false,
        toImageButtonOptions: { filename: "ngdb-plot", format: "png" },
      },
    );
  }
}
