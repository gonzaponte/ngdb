import { parse } from "csv-parse/browser/esm/sync";
import { NetCDFReader } from "netcdfjs";
import { assertUnit, convert } from "./units.js";

const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

export function parseNumeric(record, input) {
  const axes = record.variables.map((item) => item.column);
  const dependent = record.dependent.column;
  const uncertainty = (record.uncertainties ?? []).flatMap((item) =>
    [item.column, item.lower, item.upper].filter(Boolean),
  );
  const limits = (record.uncertainties ?? []).filter(({ representation }) =>
    representation.endsWith("-limit"),
  );
  const ancillary = (record.ancillary ?? []).map(({ column }) => column);
  const fields = [dependent, ...uncertainty, ...ancillary];
  const columns = [...new Set([...axes, ...fields])];
  const nonnegative = [
    ...uncertainty.filter(
      (column) => !limits.some((item) => item.column === column),
    ),
    ...(record.ancillary ?? [])
      .filter((item) => item.uncertainty)
      .map(({ column }) => column),
  ];
  const rows =
    record.storage.format === "csv"
      ? readCsv(input, columns)
      : readNetCDF(input, record, axes, fields, uncertainty);
  if (!rows.length) throw new Error("No numeric rows");
  if (!axes.length && rows.length !== 1)
    throw new Error("A scalar dataset needs exactly one row");
  for (const [i, row] of rows.entries()) {
    if (axes.some((axis) => row[axis] === null))
      throw new Error(`Row ${i + 1} has a missing coordinate`);
    for (const field of nonnegative) {
      if (row[field] !== null && row[field] < 0)
        throw new Error(`Row ${i + 1} has negative uncertainty in ${field}`);
    }
  }
  if (
    !rows.some(
      (row) =>
        row[dependent] !== null ||
        limits.some(({ column }) => row[column] !== null),
    )
  ) {
    throw new Error("No values or limits");
  }
  return rows;
}

function readCsv(input, columns) {
  const [header, ...records] = parse(input, {
    bom: true,
    skip_empty_lines: true,
    trim: true,
  });
  if (!header || new Set(header).size !== header.length)
    throw new Error("Missing or duplicate CSV headers");
  const positions = columns.map((column) => {
    const index = header.indexOf(column);
    if (index < 0) throw new Error(`Missing CSV column ${column}`);
    return index;
  });
  return records.map((row, i) =>
    Object.fromEntries(
      columns.map((column, j) => {
        const value = row[positions[j]];
        if (value === "") return [column, null];
        if (!numeric.test(value) || !Number.isFinite(Number(value))) {
          throw new Error(`Invalid number in row ${i + 2}, column ${column}`);
        }
        return [column, Number(value)];
      }),
    ),
  );
}

function readNetCDF(input, record, axes, names, uncertainty) {
  const reader = new NetCDFReader(input);
  const expectedUnits = new Map([
    ...record.variables.map(({ column, unit }) => [column, unit]),
    ...[record.dependent.column, ...uncertainty].map((column) => [
      column,
      record.dependent.unit,
    ]),
    ...(record.ancillary ?? []).map(({ column, unit }) => [column, unit]),
  ]);
  const get = (name) => {
    const variable = reader.variables.find((item) => item.name === name);
    if (!variable) throw new Error(`Missing NetCDF variable ${name}`);
    if (variable.type === "char")
      throw new Error(`Expected numeric NetCDF variable ${name}`);
    const attributes = Object.fromEntries(
      variable.attributes.map((item) => [item.name, item.value]),
    );
    const expected = expectedUnits.get(name);
    if (expected && attributes.units !== undefined) {
      const actual = attributes.units === "1" ? "fraction" : attributes.units;
      try {
        assertUnit(actual);
        if (
          [0, 1].some(
            (value) =>
              Math.abs(convert(value, actual, expected) - value) > 1e-10,
          )
        ) {
          throw new Error("Different scale or offset");
        }
      } catch (error) {
        throw new Error(
          `NetCDF variable ${name} has units ${actual}; metadata declares ${expected}`,
          { cause: error },
        );
      }
    }
    if (
      attributes.scale_factor !== undefined ||
      attributes.add_offset !== undefined
    ) {
      throw new Error(
        `Unpack scaled NetCDF variable ${name} before contribution`,
      );
    }
    const fill =
      attributes._FillValue ??
      {
        byte: -127,
        short: -32767,
        int: -2147483647,
        float: 9.969209968386869e36,
        double: 9.969209968386869e36,
      }[variable.type];
    const missing = [fill, ...[attributes.missing_value].flat()];
    const values = reader
      .getDataVariable(variable)
      .flat()
      .map((value) =>
        !Number.isFinite(value) || missing.includes(value) ? null : value,
      );
    return { dims: variable.dimensions, values };
  };
  const coords = axes.map(get);
  const fields = names.map(get);
  const [{ dims, values }] = fields;
  const sameDims = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (
    fields.some(
      (field) =>
        !sameDims(field.dims, dims) || field.values.length !== values.length,
    )
  ) {
    throw new Error(
      "NetCDF dependent, uncertainty and ancillary arrays must share dimensions",
    );
  }
  const sizes = coords.map((axis) => axis.values.length);
  const grid =
    coords.every(
      (axis, i) => axis.dims.length === 1 && axis.dims[0] === dims[i],
    ) &&
    axes.length === dims.length &&
    sizes.reduce((n, size) => n * size, 1) === values.length;
  const irregular =
    dims.length === 1 &&
    coords.every(
      (axis) =>
        sameDims(axis.dims, dims) && axis.values.length === values.length,
    );
  if (!grid && !irregular)
    throw new Error(
      "NetCDF axes must form an ordered grid or share a single observation dimension",
    );
  return values.map((_, row) => {
    let stride = values.length;
    return Object.fromEntries([
      ...coords.map((axis, i) => {
        if (!grid) return [axes[i], axis.values[row]];
        stride /= sizes[i];
        return [axes[i], axis.values[Math.floor(row / stride) % sizes[i]]];
      }),
      ...fields.map((field, i) => [names[i], field.values[row]]),
    ]);
  });
}
