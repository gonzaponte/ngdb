import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  changeFractionBasis,
  resolveComposition,
} from "../src/scientific/composition.js";
import {
  compileExpression,
  modelEvaluator,
  modelExpression,
} from "../src/scientific/expression.js";
import { parseNumeric } from "../src/scientific/numeric.js";
import {
  compatibleUnits,
  convert,
  convertDifference,
} from "../src/scientific/units.js";

const records = async (path) =>
  JSON.parse(
    await readFile(new URL(`../data/${path}`, import.meta.url), "utf8"),
  );
const near = (a, b, delta = 1e-10) =>
  assert.ok(Math.abs(a - b) < delta, `${a} vs ${b}`);

test("conversion respects dimensions and treats offset temperature uncertainty as a difference", () => {
  near(convert(1, "bar", "Pa"), 100000);
  near(convert(2, "Td", "V m^2"), 2e-21, 1e-31);
  near(convert(0, "degC", "K"), 273.15);
  near(convertDifference(1, "degC", "K"), 1);
  assert.throws(() => convert(1, "kg", "K"));
  assert.equal(compatibleUnits("fraction", "percentFraction"), true);
});

test("original percentages survive mole/mass conversion and a mass-to-mole round trip", () => {
  const reported = {
    basis: "mole-fraction",
    unit: "percentFraction",
    constituents: [
      { species: "ar", value: 90 },
      { species: "xe", variable: "f" },
    ],
  };
  const mole = resolveComposition(reported, { f: 10 });
  const masses = new Map([
    ["ar", 39.948],
    ["xe", 131.293],
  ]);
  const mass = changeFractionBasis(mole, "mass-fraction", masses);
  near(
    mass.constituents[1].value,
    (0.1 * 131.293) / (0.9 * 39.948 + 0.1 * 131.293),
  );
  near(
    changeFractionBasis(mass, "mole-fraction", masses).constituents[1].value,
    0.1,
  );
  assert.equal(reported.constituents[0].value, 90);
  assert.throws(() => resolveComposition(reported, { f: 15 }), /sum to one/);
  assert.throws(
    () =>
      changeFractionBasis(
        { ...mole, basis: "volume-fraction" },
        "mass-fraction",
        masses,
      ),
    /Only mole and mass/,
  );
});

test("a balance constituent resolves from the fraction left by a scanned dopant", () => {
  const mixture = {
    basis: "mass-fraction",
    unit: "ppm",
    constituents: [
      { species: "ar", balance: true },
      { species: "xe", variable: "f" },
    ],
  };
  const { constituents } = resolveComposition(mixture, { f: 300 });
  assert.equal(constituents[0].species, "ar");
  near(constituents[0].value, 0.9997);
  near(constituents[1].value, 0.0003);
  assert.throws(() => resolveComposition(mixture), /missing composition value/);
  assert.throws(() => resolveComposition(mixture, { f: 1.1e6 }), /sum to one/);
});

test("CSV preserves ancillary data, missing values and asymmetric uncertainties separately", () => {
  const record = {
    storage: { format: "csv" },
    dependent: { column: "y" },
    variables: [{ column: "T" }, { column: "P" }],
    ancillary: [
      { column: "P_err", uncertainty: true },
      { column: "temperature_c" },
    ],
    uncertainties: [
      { representation: "asymmetric", lower: "err_low", upper: "err_high" },
    ],
  };
  const source =
    'T,P,"y",err_low,err_high,P_err,temperature_c\n200,1,1.3,0.2,0.3,0.1,-73\n210,1,,,,,-63\n';
  assert.deepEqual(parseNumeric(record, source), [
    {
      T: 200,
      P: 1,
      y: 1.3,
      err_low: 0.2,
      err_high: 0.3,
      P_err: 0.1,
      temperature_c: -73,
    },
    {
      T: 210,
      P: 1,
      y: null,
      err_low: null,
      err_high: null,
      P_err: null,
      temperature_c: -63,
    },
  ]);
  assert.throws(
    () => parseNumeric(record, source.replace(",0.1,", ",-0.1,")),
    /negative uncertainty in P_err/,
  );
  assert.throws(
    () => parseNumeric(record, source.replace("0.3", "-0.3")),
    /negative uncertainty/,
  );
  assert.throws(
    () => parseNumeric(record, source.replace("210,1", "210,")),
    /missing coordinate/,
  );
  assert.throws(
    () => parseNumeric(record, source.replace("1.3", "Infinity")),
    /Invalid number/,
  );
});

function classicNetCDF() {
  const u32 = (n) => {
    const data = Buffer.alloc(4);
    data.writeUInt32BE(n);
    return data;
  };
  const text = (value) => {
    const data = Buffer.from(value);
    return Buffer.concat([
      u32(data.length),
      data,
      Buffer.alloc((4 - (data.length % 4)) % 4),
    ]);
  };
  const packed = (list) => Buffer.concat(list);
  const defs = [
    { name: "T", dims: [0], values: [180, 190], units: "K" },
    { name: "P", dims: [1], values: [1, 2, 3], units: "bar" },
    { name: "Y", dims: [0, 1], values: [1, 2, 3, 4, 5, 6], units: "kg/m^3" },
  ];
  const head = (offsets) =>
    packed([
      Buffer.from([67, 68, 70, 1]),
      u32(0),
      u32(10),
      u32(2),
      text("temperature"),
      u32(2),
      text("pressure"),
      u32(3),
      u32(0),
      u32(0),
      u32(11),
      u32(defs.length),
      ...defs.map((item, i) =>
        packed([
          text(item.name),
          u32(item.dims.length),
          ...item.dims.map(u32),
          u32(12),
          u32(1),
          text("units"),
          u32(2),
          text(item.units),
          u32(6),
          u32(item.values.length * 8),
          u32(offsets[i] ?? 0),
        ]),
      ),
    ]);
  let offset = head([]).length;
  const offsets = defs.map(({ values }) => {
    const start = offset;
    offset += 8 * values.length;
    return start;
  });
  return packed([
    head(offsets),
    ...defs.flatMap(({ values }) =>
      values.map((value) => {
        const number = Buffer.alloc(8);
        number.writeDoubleBE(value);
        return number;
      }),
    ),
  ]);
}

test("NetCDF classic reads ordered axes and detects metadata mismatch", () => {
  const dataset = {
    storage: { format: "netcdf" },
    variables: [
      { column: "T", unit: "K" },
      { column: "P", unit: "bar" },
    ],
    dependent: { column: "Y", unit: "kg/m^3" },
  };
  const rows = parseNumeric(dataset, classicNetCDF());
  assert.deepEqual(
    rows.map(({ T, P, Y }) => [T, P, Y]),
    [
      [180, 1, 1],
      [180, 2, 2],
      [180, 3, 3],
      [190, 1, 4],
      [190, 2, 5],
      [190, 3, 6],
    ],
  );
  const wrongUnit = {
    ...dataset,
    variables: [dataset.variables[0], { column: "P", unit: "Pa" }],
  };
  assert.throws(
    () => parseNumeric(wrongUnit, classicNetCDF()),
    /units bar; metadata declares Pa/,
  );
  assert.throws(
    () =>
      parseNumeric(
        { ...dataset, variables: dataset.variables.toReversed() },
        classicNetCDF(),
      ),
    /ordered grid/,
  );
});

test("restricted model rejects unknown operations and flags invalid intermediate values", () => {
  assert.throws(
    () => compileExpression({ op: "eval", args: ["T"] }, ["T"]),
    /malformed operation/,
  );
  assert.throws(
    () => compileExpression("constructor", ["T"]),
    /Unknown symbol/,
  );
  const wrappedDivision = compileExpression(
    { op: "/", args: [1, { op: "/", args: [1, 0] }] },
    [],
  );
  assert.ok(Number.isNaN(wrappedDivision({})));
});

test("published Antoine coefficients, sampled validity, and generated code use the same expression", async () => {
  const [model] = await records("parametrizations/antoine.json");
  const calculate = modelEvaluator(model);
  const expected = 10 ** (3.29555 - 215.24 / (100 - 22.233));
  near(calculate({ T: 100 }).value, expected);
  assert.equal(calculate({ T: 80 }).status, "extrapolated");
  assert.equal(
    modelEvaluator({ ...model, validity: undefined })({ T: 100 }).status,
    "unknown",
  );
  const code = modelExpression(model, "javascript");
  const { evaluate } = await import(
    `data:text/javascript,${encodeURIComponent(code)}`
  );
  near(evaluate(100), expected);
  assert.match(modelExpression(model, "latex"), /\\frac/);
  assert.match(modelExpression(model, "python"), /^import math/);
  assert.match(modelExpression(model, "cpp"), /std::pow/);
});

test("two-dimensional drift model preserves the published coefficients during edits", async () => {
  const [model] = await records("parametrizations/detectors.json");
  const input = { E: 1, T: 90.371 };
  near(modelEvaluator(model)(input).value, 0.141 * Math.log(13.4) + 1.627);
  assert.notEqual(
    modelEvaluator(model, { P4: 14 })(input).value,
    modelEvaluator(model)(input).value,
  );
  assert.equal(model.parameters.find(({ id }) => id === "P4").value, 12.4);
  assert.equal(modelEvaluator(model)({ E: 1, T: 85 }).status, "extrapolated");
});
