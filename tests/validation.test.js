import assert from "node:assert/strict";
import test from "node:test";
import {
  assembleCatalog,
  recordPhaseGroup,
  recordPhaseLabel,
  sameRecordPhases,
} from "../src/scientific/catalog.js";
import { validateCatalog } from "../scripts/validation/catalog.mjs";

const example = {
  "registry/categories.json": [{ id: "material", name: "Materials" }],
  "registry/species.json": [{ id: "ar", name: "Argon", symbol: "Ar" }],
  "registry/properties.json": [
    {
      id: "density",
      name: "Density",
      category: "material",
      unit: "kg/m^3",
      description: "Mass per unit volume",
    },
  ],
  "media/example.json": [
    {
      id: "argon",
      name: "Argon",
      phases: ["gas"],
      composition: {
        basis: "mole-fraction",
        unit: "fraction",
        constituents: [{ species: "ar", value: 1 }],
      },
    },
  ],
  "references/example.json": [
    {
      id: "test-reference",
      title: "Test fixture reference",
      kind: "website",
      url: "https://example.test/",
    },
  ],
  "datasets/example.json": [
    {
      id: "sample",
      title: "Test density",
      medium: "argon",
      phase: "gas",
      property: "density",
      origin: "experimental",
      provenance: { summary: "Test fixture only" },
      references: ["test-reference"],
      dependent: { column: "value", unit: "kg/m^3" },
      variables: [],
      storage: { format: "csv", path: "datasets/files/sample.csv" },
    },
  ],
};
async function validate(mutate = () => {}) {
  const files = structuredClone(example);
  mutate(files);
  const { catalog, sources } = assembleCatalog(files);
  return validateCatalog(catalog, sources, async () => "value\n2\n");
}

test("schema errors name the contribution file and field", async () => {
  const { errors } = await validate((files) => {
    delete files["datasets/example.json"][0].provenance;
  });
  assert.match(errors[0], /datasets\/example.json .*provenance/);
});

test("data validation rejects incompatible units, unknown refs, and duplicate IDs", async () => {
  const invalid = await validate((files) => {
    files["datasets/example.json"][0].dependent.unit = "K";
  });
  assert.match(invalid.errors[0], /incompatible/);
  const missing = await validate((files) => {
    files["datasets/example.json"][0].references = ["unknown"];
  });
  assert.match(missing.errors[0], /Unknown references ID unknown/);
  const duplicate = await validate((files) => {
    files["datasets/example.json"].push(files["datasets/example.json"][0]);
  });
  assert.match(duplicate.errors[0], /duplicate ID/);
});

test("a missing digitization method is a review warning", async () => {
  const { errors, warnings } = await validate((files) => {
    files["datasets/example.json"][0].origin = "digitized";
  });
  assert.deepEqual(errors, []);
  assert.match(warnings[0], /Digitization method is unreported/);
});

test("a balance constituent cannot also specify a fraction", async () => {
  const { errors } = await validate((files) => {
    files["media/example.json"][0].composition.constituents[0].balance = true;
  });
  assert.match(errors[0], /exactly one of value, variable, or balance/);
});

test("phase coverage distinguishes mixed records from phase-independent records", async () => {
  const mixed = { phase: null, phaseCoverage: ["gas", "liquid"] };
  assert.equal(recordPhaseGroup(mixed), "mixed");
  assert.equal(recordPhaseLabel(mixed), "Mixed (gas, liquid)");
  assert.equal(recordPhaseGroup({ phase: null }), null);
  assert.equal(sameRecordPhases(mixed, { phase: null }), false);
  assert.equal(
    sameRecordPhases(mixed, { phase: null, phaseCoverage: ["liquid", "gas"] }),
    true,
  );
  const { errors } = await validate((files) => {
    Object.assign(files["datasets/example.json"][0], mixed);
  });
  assert.match(errors[0], /Invalid phase liquid/);
  const valid = await validate((files) => {
    files["media/example.json"][0].phases.push("liquid");
    Object.assign(files["datasets/example.json"][0], mixed);
  });
  assert.deepEqual(valid.errors, []);
});
