import assert from "node:assert/strict";
import test from "node:test";
import {
  axisChoices,
  propertyKey,
  readConfig,
} from "../src/comparison/config.js";
import { plotCsv, preparePlots } from "../src/comparison/series.js";

const temperature = {
  id: "T",
  column: "temperature",
  quantity: "temperature",
  unit: "K",
};
const pressure = {
  id: "P",
  column: "pressure",
  quantity: "pressure",
  unit: "bar",
};
const argon = {
  id: "argon",
  title: "Argon",
  property: "density",
  phase: "gas",
  variables: [temperature],
  storage: { format: "csv" },
  dependent: { unit: "kg/m^3", column: "value" },
  conditions: [{ quantity: "pressure", value: 1, unit: "bar" }],
};
const index = {
  quantities: new Map([
    ["temperature", { name: "Temperature", unit: "K" }],
    ["pressure", { name: "Pressure", unit: "Pa" }],
  ]),
  properties: new Map([
    ["density", { name: "Density", unit: "kg/m^3" }],
    ["sound-speed", { name: "Sound speed", unit: "m/s" }],
  ]),
};
const original = [
  { temperature: 180, value: 2 },
  { temperature: 200, value: 1 },
];
const configWith = (records, extras = {}) =>
  readConfig(
    {
      version: 1,
      selected: records.map(({ id }) => id),
      x: "temperature",
      ...extras,
    },
    records,
  );

test("only records with a common physical quantity can share an x axis", async () => {
  const other = { ...argon, id: "other", variables: [pressure] };
  assert.deepEqual(axisChoices([argon, other]), []);
  await assert.rejects(
    preparePlots(
      [argon, other],
      configWith([argon, other]),
      index,
      async () => original,
    ),
    /do not share/,
  );
});

test("different quantities and conventions never silently share a Y axis", async () => {
  const different = [
    {
      ...argon,
      id: "speed",
      property: "sound-speed",
      dependent: { ...argon.dependent, unit: "m/s" },
    },
    { ...argon, id: "other", conventions: { observation: "another method" } },
  ];
  const records = [argon, ...different];
  const plot = await preparePlots(
    records,
    configWith(records, { layout: "dual" }),
    index,
    async () => original,
  );
  assert.equal(plot.panels.length, 3);
  assert.match(plot.warnings.join(" "), /shown in its own panel/);
});

test("compatibility uses physical units and warns on approximate conditions", async () => {
  const krypton = {
    ...argon,
    id: "krypton",
    title: "Krypton",
    conditions: [{ quantity: "pressure", value: 100000, unit: "Pa" }],
  };
  let records = [argon, krypton];
  let plot = await preparePlots(
    records,
    configWith(records),
    index,
    async () => original,
  );
  assert.equal(plot.warnings.length, 0);
  records = [
    argon,
    {
      ...krypton,
      conditions: [{ ...krypton.conditions[0], approximate: true }],
    },
  ];
  plot = await preparePlots(
    records,
    configWith(records),
    index,
    async () => original,
  );
  assert.match(plot.warnings[0], /approximate/);
});

test("resampling retains gaps and exported values are separate from the original rows", async () => {
  const rows = [
    { temperature: 180, value: 2 },
    { temperature: 190, value: null },
    { temperature: 200, value: 1 },
  ];
  const config = configWith([argon], {
    xUnit: "degC",
    transform: "resample",
    yUnits: { [propertyKey(argon)]: "g/l" },
  });
  const plot = await preparePlots([argon], config, index, async () => rows);
  const [
    {
      series: [series],
    },
  ] = plot.panels;
  assert.equal(series.points.length, 80);
  assert.ok(series.points.slice(1, -1).every(({ y }) => y === null));
  assert.ok(Math.abs(series.points[0].x + 93.15) < 1e-10);
  assert.equal(rows[0].temperature, 180);
  assert.match(plotCsv(plot), /"resampled"/);
});

test("an explicit multidimensional slice is honored and limits remain visible with bars off", async () => {
  const dataset = {
    ...argon,
    variables: [temperature, pressure],
    uncertainties: [
      { kind: "systematic", representation: "upper-limit", column: "upper" },
    ],
  };
  const rows = [
    { temperature: 180, pressure: 1, value: 2, upper: null },
    { temperature: 180, pressure: 2, value: null, upper: 9 },
    { temperature: 200, pressure: 2, value: 10, upper: null },
  ];
  const config = configWith([dataset], {
    transform: "resample",
    uncertainty: "none",
    series: { argon: { slices: { P: 2 } } },
  });
  const plot = await preparePlots([dataset], config, index, async () => rows);
  const [series] = plot.panels[0].series;
  assert.equal(series.transform, "points");
  assert.deepEqual(
    series.points.map(({ x, y, status }) => [x, y, status]),
    [
      [180, null, "source"],
      [180, 9, "upper-limit"],
      [200, 10, "source"],
    ],
  );
});

test("saved configurations preserve inputs and reject selections from another catalog", () => {
  const record = { ...argon, variables: [temperature, pressure] };
  const original = configWith([record], {
    xUnit: "degC",
    series: { argon: { slices: { P: 2 } } },
  });
  assert.deepEqual(
    readConfig(JSON.parse(JSON.stringify(original)), [record]),
    original,
  );
  assert.throws(() => readConfig(original, []), /unavailable/);
});

test("scalar records can be plotted at a reported condition without changing their axes", async () => {
  const scalar = {
    ...argon,
    id: "scalar",
    variables: [],
    conditions: [
      { quantity: "temperature", value: 200, unit: "K", approximate: true },
      { quantity: "pressure", value: 1, unit: "bar" },
    ],
  };
  const records = [argon, scalar];
  const plot = await preparePlots(
    records,
    configWith(records, { transform: "resample" }),
    index,
    async (record) => (record === scalar ? [{ value: 2 }] : original),
  );
  assert.equal(scalar.variables.length, 0);
  assert.equal(plot.panels[0].series[1].transform, "points");
  assert.deepEqual(
    plot.panels[0].series[1].points.map(({ x, y }) => [x, y]),
    [[200, 2]],
  );
  assert.match(plot.warnings[0], /approximate reported temperature/);
});
