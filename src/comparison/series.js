import { modelEvaluator } from "../scientific/expression.js";
import { sameRecordPhases } from "../scientific/catalog.js";
import {
  assertUnit,
  compatibleUnits,
  convert,
  convertDifference,
} from "../scientific/units.js";
import { axisChoices, plotAxes, propertyKey } from "./config.js";

export function checkedUnit(name, canonical) {
  const value = name.trim() || canonical;
  assertUnit(value);
  if (!compatibleUnits(value, canonical))
    throw new Error(`${value} is incompatible with ${canonical}`);
  return value;
}

function sameConditions(a, b, index, x, leftSlices, rightSlices) {
  if (!sameRecordPhases(a, b)) return false;
  const left = [...(a.conditions ?? []), ...leftSlices].filter(
    ({ quantity }) => quantity !== x,
  );
  const right = [...(b.conditions ?? []), ...rightSlices].filter(
    ({ quantity }) => quantity !== x,
  );
  return (
    left.length === right.length &&
    left.every((item) => {
      const other = right.find(({ quantity }) => quantity === item.quantity);
      if (
        !other ||
        item.approximate ||
        other.approximate ||
        item.value === undefined ||
        other.value === undefined
      )
        return false;
      const canonical = index.quantities.get(item.quantity).unit;
      const x = convert(item.value, item.unit, canonical);
      const y = convert(other.value, other.unit, canonical);
      return (
        Math.abs(x - y) <=
        1e-10 * Math.max(Math.abs(x), Math.abs(y), Number.MIN_VALUE)
      );
    })
  );
}

function uncertaintyValues(record, row, to, kind) {
  const from = record.dependent.unit;
  const uncertainties = record.uncertainties ?? [];
  const errors = uncertainties.filter(
    (item) => item.kind === kind && !item.representation.endsWith("-limit"),
  );
  const value = (column) =>
    row[column] === null ? null : convertDifference(row[column], from, to);
  return {
    low:
      errors.length === 1 ? value(errors[0].lower ?? errors[0].column) : null,
    high:
      errors.length === 1 ? value(errors[0].upper ?? errors[0].column) : null,
    limits: uncertainties
      .filter(
        (item) =>
          item.representation.endsWith("-limit") && row[item.column] !== null,
      )
      .map((item) => ({
        status: item.representation,
        y: convert(row[item.column], from, to),
      })),
  };
}

function sampleLine(points, steps = 80) {
  const measured = points.filter(
    ({ y, status }) => y !== null && status === "source",
  );
  if (measured.length < 2) return points;
  if (points.some((point) => point.status !== "source"))
    throw new Error("Resampling data with reported limits is ambiguous");
  const min = points[0].x;
  const max = points.at(-1).x;
  let previous = 0;
  const sampled = Array.from({ length: steps }, (_, i) => {
    const x = min + ((max - min) * i) / (steps - 1);
    while (previous < points.length - 2 && points[previous + 1].x < x)
      previous += 1;
    const left = points[previous];
    const right = points[previous + 1];
    if (x === left.x) return left;
    if (x === right.x) return right;
    return {
      x,
      y:
        left.y === null || right.y === null
          ? null
          : left.y + ((x - left.x) / (right.x - left.x)) * (right.y - left.y),
      status: "resampled",
    };
  });
  return sampled;
}

function datasetSeries(
  record,
  rows,
  axis,
  xUnit,
  yUnit,
  config,
  options,
  warnings,
) {
  const sliders = record.variables.filter(({ id }) => id !== axis.id);
  const slices = sliders.map((item) => {
    const values = [...new Set(rows.map((row) => row[item.column]))].sort(
      (a, b) => a - b,
    );
    return { ...item, values, value: options.slices?.[item.id] ?? values[0] };
  });
  const errors = (record.uncertainties ?? []).filter(
    (item) =>
      item.kind === config.uncertainty &&
      !item.representation.endsWith("-limit"),
  );
  if (errors.length > 1)
    warnings.push(
      `${record.title} reports several uncertainty components of this kind. See its table for individual values.`,
    );
  const data = rows
    .filter((row) => slices.every((item) => row[item.column] === item.value))
    .flatMap((row) => {
      const x = convert(
        axis.condition?.value ?? row[axis.column],
        axis.unit,
        xUnit,
      );
      const measurement = row[record.dependent.column];
      const { low, high, limits } = uncertaintyValues(
        record,
        row,
        yUnit,
        config.uncertainty,
      );
      const y =
        measurement === null
          ? null
          : convert(measurement, record.dependent.unit, yUnit);
      return [
        { x, y, low, high, status: "source" },
        ...limits.map((limit) => ({ x, ...limit })),
      ];
    })
    .sort((a, b) => a.x - b.x);
  const source = data.filter(({ status }) => status === "source");
  let transform = axis.condition ? "points" : config.transform;
  if (axis.condition?.approximate)
    warnings.push(
      `${record.title} is plotted at its approximate reported ${axis.quantity}.`,
    );
  if (
    transform !== "points" &&
    source.some((point, i) => i > 0 && point.x === source[i - 1].x)
  ) {
    warnings.push(
      `${record.title} has repeated coordinates in this slice. It is shown as points.`,
    );
    transform = "points";
  }
  if (
    transform === "resample" &&
    data.some(({ status }) => status !== "source")
  ) {
    warnings.push(
      `${record.title} contains limits. It is shown as points without resampling.`,
    );
    transform = "points";
  }
  if (!data.length)
    warnings.push(`${record.title} has no values at this slice.`);
  return {
    points: transform === "resample" ? sampleLine(data) : data,
    slices,
    transform,
  };
}

function modelSeries(record, axis, xUnit, yUnit, options, warnings) {
  const validity = record.validity?.[axis.id];
  const range = options.range ?? (validity && [validity.min, validity.max]);
  const slices = record.variables
    .filter(({ id }) => id !== axis.id)
    .map((item) => {
      const bounds = record.validity?.[item.id];
      const value =
        options.slices?.[item.id] ??
        (bounds && bounds.min / 2 + bounds.max / 2);
      return { ...item, value };
    });
  const modified = Object.entries(options.overrides ?? {}).some(
    ([id, value]) =>
      record.parameters.find((item) => item.id === id)?.value !== value,
  );
  const detail = { range, slices, modified, points: [] };
  if (!range || slices.some(({ value }) => !Number.isFinite(value))) {
    warnings.push(
      `Provide a sampling range and fixed coordinates for ${record.title}.`,
    );
    return detail;
  }
  const coordinates = Object.fromEntries(
    slices.map(({ id, value }) => [id, value]),
  );
  const evaluate = modelEvaluator(record, options.overrides);
  const steps = range[0] === range[1] ? 1 : 121;
  const grid = Array.from({ length: steps }, (_, i) =>
    steps === 1
      ? range[0]
      : range[0] + ((range[1] - range[0]) * i) / (steps - 1),
  );
  if (validity)
    grid.push(
      ...[validity.min, validity.max].filter(
        (v) => v > range[0] && v < range[1],
      ),
    );
  detail.points = [...new Set(grid)]
    .sort((a, b) => a - b)
    .map((x) => {
      const { value, status } = evaluate({ ...coordinates, [axis.id]: x });
      return {
        x: convert(x, axis.unit, xUnit),
        y: value === null ? null : convert(value, record.outputUnit, yUnit),
        status,
      };
    });
  if (detail.points.some(({ y }) => y === null))
    warnings.push(
      `${record.title} produced undefined or nonfinite values. These are plotted as gaps.`,
    );
  if (detail.points.some(({ status }) => status === "extrapolated"))
    warnings.push(
      `${record.title} includes extrapolated values outside its published domain.`,
    );
  if (detail.points.some(({ status }) => status === "unknown"))
    warnings.push(`${record.title} has an incomplete validity domain.`);
  return detail;
}

export async function preparePlots(records, config, index, loadRows) {
  const warnings = [];
  if (!records.length) return { warnings, panels: [] };
  const shared = axisChoices(records);
  if (!shared.includes(config.x))
    throw new Error(
      "Selected records do not share the requested independent variable",
    );
  const quantity = index.quantities.get(config.x);
  const xUnit = checkedUnit(config.xUnit, quantity.unit);
  const panels = new Map();
  for (const record of records) {
    const key = propertyKey(record);
    const property = index.properties.get(record.property);
    const axis = plotAxes(record).find((item) => item.quantity === config.x);
    if (!panels.has(key)) {
      panels.set(key, {
        key,
        property,
        yUnit: checkedUnit(config.yUnits[key] ?? "", property.unit),
        qualifiers: record.qualifiers,
        conventions: record.conventions,
        series: [],
      });
    }
    const panel = panels.get(key);
    const options = Object.hasOwn(config.series, record.id)
      ? config.series[record.id]
      : {};
    const detail = record.storage
      ? datasetSeries(
          record,
          await loadRows(record),
          axis,
          xUnit,
          panel.yUnit,
          config,
          options,
          warnings,
        )
      : modelSeries(record, axis, xUnit, panel.yUnit, options, warnings);
    const representative = panel.series[0];
    if (
      representative &&
      !sameConditions(
        representative.record,
        record,
        index,
        config.x,
        representative.slices,
        detail.slices,
      )
    ) {
      warnings.push(
        `${record.title} and ${representative.record.title} differ in phase, fixed conditions, or slice coordinates, or report conditions approximately. Compare with care.`,
      );
    }
    panel.series.push({ record, axis, ...detail });
  }
  const output = [...panels.values()];
  if (
    output.some((panel) =>
      panel.series.some(({ points }) =>
        points.some(
          ({ x, y }) =>
            (config.xScale === "log" && x <= 0) ||
            (config.yScale === "log" && y !== null && y <= 0),
        ),
      ),
    )
  )
    warnings.push(
      "Logarithmic axes omit nonpositive coordinates. The exported values retain them.",
    );
  if (
    config.layout === "dual" &&
    (output.length !== 2 || !compatibleUnits(output[0].yUnit, output[1].yUnit))
  ) {
    warnings.push(
      "A dual-axis plot requires two property groups with compatible dimensions. Each group is shown in its own panel.",
    );
  }
  return { warnings, panels: output, quantity, xUnit };
}

export function plotCsv(plot) {
  const quote = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const header = [
    "record",
    "property",
    "x",
    "x_unit",
    "y",
    "y_unit",
    "uncertainty_low",
    "uncertainty_high",
    "status",
    "parameters_modified",
  ];
  const rows = plot.panels.flatMap((panel) =>
    panel.series.flatMap((series) =>
      series.points.map((point) => [
        series.record.id,
        series.record.property,
        point.x,
        plot.xUnit,
        point.y,
        panel.yUnit,
        point.low,
        point.high,
        point.status,
        series.modified ?? false,
      ]),
    ),
  );
  return (
    [header, ...rows].map((row) => row.map(quote).join(",")).join("\n") + "\n"
  );
}
