import { sameRecordPhases } from "../scientific/catalog.js";

const defaultOptions = {
  version: 1,
  selected: [],
  x: "",
  xUnit: "",
  yUnits: {},
  xScale: "linear",
  yScale: "linear",
  layout: "panels",
  transform: "points",
  uncertainty: "unspecified",
  series: {},
};

function plainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function boundedText(value) {
  return typeof value === "string" && value.length < 4096;
}

function readMap(input, accept) {
  if (!plainObject(input)) return {};
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) => boundedText(key) && accept(value),
    ),
  );
}

export function readConfig(data, candidates) {
  if (
    !plainObject(data) ||
    data.version !== 1 ||
    !Array.isArray(data.selected)
  ) {
    throw new Error("Expected an NGDB version 1 plot configuration");
  }
  const known = new Map(candidates.map((record) => [record.id, record]));
  const unknown = [...new Set(data.selected)].filter((id) => !known.has(id));
  if (unknown.length)
    throw new Error(
      "This configuration includes records unavailable in this view",
    );
  const config = { ...defaultOptions };
  config.selected = [...new Set(data.selected)];
  for (const key of ["x", "xUnit"]) {
    if (boundedText(data[key])) config[key] = data[key];
  }
  for (const [key, choices] of [
    ["xScale", ["linear", "log"]],
    ["yScale", ["linear", "log"]],
    ["layout", ["panels", "dual"]],
    ["transform", ["points", "linear", "resample"]],
    ["uncertainty", ["none", "unspecified", "statistical", "systematic"]],
  ]) {
    if (choices.includes(data[key])) config[key] = data[key];
  }
  config.yUnits = readMap(data.yUnits, boundedText);
  config.series = Object.fromEntries(
    config.selected.map((id) => {
      const input =
        plainObject(data.series) && Object.hasOwn(data.series, id)
          ? data.series[id]
          : {};
      const record = known.get(id);
      const vars = new Set(record.variables.map(({ id }) => id));
      const parameters = new Set((record.parameters ?? []).map(({ id }) => id));
      const { range } = input ?? {};
      const values = {
        slices: Object.fromEntries(
          Object.entries(readMap(input?.slices, Number.isFinite)).filter(
            ([id]) => vars.has(id),
          ),
        ),
        overrides: Object.fromEntries(
          Object.entries(readMap(input?.overrides, Number.isFinite)).filter(
            ([id]) => parameters.has(id),
          ),
        ),
      };
      if (
        Array.isArray(range) &&
        range.length === 2 &&
        range.every(Number.isFinite) &&
        range[0] <= range[1]
      )
        values.range = range;
      return [id, values];
    }),
  );
  return config;
}

export function axisChoices(records) {
  if (!records.length) return [];
  return plotAxes(records[0])
    .map(({ quantity }) => quantity)
    .filter((quantity) =>
      records.every((record) =>
        plotAxes(record).some((axis) => axis.quantity === quantity),
      ),
    );
}

export function plotAxes(record) {
  if (record.variables.length || !record.storage) return record.variables;
  return (record.conditions ?? []).map((condition) => ({
    quantity: condition.quantity,
    unit: condition.unit,
    condition,
  }));
}

export function propertyKey(record) {
  const values = (obj) =>
    Object.entries(obj ?? {}).sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify([
    record.property,
    values(record.qualifiers),
    values(record.conventions),
  ]);
}

export function defaultConfig(records) {
  const preferred =
    records.find((item) => item.id === "argon-density-1bar") ?? records[0];
  const x = preferred && plotAxes(preferred)[0]?.quantity;
  const selected = preferred
    ? records
        .filter(
          (item) =>
            propertyKey(item) === propertyKey(preferred) &&
            sameRecordPhases(item, preferred) &&
            plotAxes(item).some(({ quantity }) => quantity === x),
        )
        .slice(0, 3)
    : [];
  return readConfig(
    { version: 1, selected: selected.map(({ id }) => id), x },
    records,
  );
}

export function comparisonRoute(configOrSelection = []) {
  const params = new URLSearchParams({
    plot: JSON.stringify(
      Array.isArray(configOrSelection)
        ? { version: 1, selected: configOrSelection }
        : configOrSelection,
    ),
  });
  return `#/compare?${params}`;
}
