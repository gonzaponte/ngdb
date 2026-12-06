import Ajv from "ajv";
import { readFile } from "node:fs/promises";
import {
  indexCatalog,
  sameRecordPhases,
} from "../../src/scientific/catalog.js";
import {
  assertUnit,
  compatibleUnits,
  convert,
} from "../../src/scientific/units.js";
import { parseNumeric } from "../../src/scientific/numeric.js";
import {
  fractionTolerance,
  resolveComposition,
} from "../../src/scientific/composition.js";
import { modelEvaluator } from "../../src/scientific/expression.js";

const schema = JSON.parse(
  await readFile(
    new URL("../../data/schema/catalog.schema.json", import.meta.url),
    "utf8",
  ),
);
const schemaValid = new Ajv({ allErrors: true }).compile(schema);

export async function validateCatalog(catalog, sources, readNumbers) {
  const errors = [];
  const warnings = [];
  const location = (collection, index) =>
    `${sources[collection]?.[index] ?? "data"} [${collection}/${catalog[collection]?.[index]?.id ?? index}]`;
  if (!schemaValid(catalog)) {
    for (const error of schemaValid.errors) {
      const [, collection, index, ...fields] = error.instancePath.split("/");
      errors.push(
        `${location(collection, index)} ${fields.join("/") || "record"}: ${error.message}${error.params.missingProperty ? ` (${error.params.missingProperty})` : ""}`,
      );
    }
    return { errors, warnings };
  }
  const index = indexCatalog(catalog);
  for (const [collection, records] of Object.entries(catalog)) {
    const seen = new Set();
    records.forEach((record, i) => {
      if (seen.has(record.id))
        errors.push(`${location(collection, i)}: duplicate ID`);
      seen.add(record.id);
    });
  }
  for (const [i, record] of catalog.models.entries()) {
    if (index.datasets.has(record.id))
      errors.push(
        `${location("models", i)}: ID is already in use by a dataset`,
      );
  }
  function checkUnits(name, canonical) {
    assertUnit(name);
    if (canonical && !compatibleUnits(name, canonical))
      throw new Error(`Unit ${name} is incompatible with ${canonical}`);
  }
  function requireRecord(collection, id) {
    const record = index[collection].get(id);
    if (!record) throw new Error(`Unknown ${collection} ID ${id}`);
    return record;
  }
  function checkHierarchy(collection, record) {
    const seen = new Set([record.id]);
    while (record.parent) {
      if (seen.has(record.parent))
        throw new Error("Parent hierarchy contains a cycle");
      seen.add(record.parent);
      record = requireRecord(collection, record.parent);
    }
  }
  function checkComposition(composition, family) {
    checkUnits(
      composition.unit,
      composition.basis === "partial-pressure"
        ? "Pa"
        : composition.basis === "other"
          ? undefined
          : "fraction",
    );
    if (composition.basis === "other" && !composition.convention)
      throw new Error("A custom composition needs its convention");
    const species = new Set();
    const fractionBasis = composition.basis.endsWith("-fraction");
    let sum = 0;
    let variable = false;
    let balance = false;
    for (const constituent of composition.constituents) {
      requireRecord("species", constituent.species);
      if (species.has(constituent.species))
        throw new Error(`Repeated constituent ${constituent.species}`);
      species.add(constituent.species);
      const assignments = [
        constituent.value,
        constituent.variable,
        constituent.balance,
      ];
      if (assignments.filter((entry) => entry !== undefined).length !== 1) {
        throw new Error(
          "Every constituent needs exactly one of value, variable, or balance",
        );
      }
      if (constituent.balance && (!fractionBasis || balance)) {
        throw new Error(
          "Only one balance is allowed in a fraction composition",
        );
      }
      if (constituent.value < 0)
        throw new Error("Composition values must be nonnegative");
      variable ||= constituent.variable !== undefined;
      balance ||= constituent.balance === true;
      sum += constituent.value ?? 0;
    }
    if (
      family &&
      (species.size !== family.species.length ||
        family.species.some((id) => !species.has(id)))
    ) {
      throw new Error("Composition does not match the mixture family");
    }
    if (fractionBasis) {
      const fraction = convert(sum, composition.unit, "fraction");
      if (
        fraction > 1 + fractionTolerance ||
        (!variable && !balance && Math.abs(fraction - 1) > fractionTolerance)
      ) {
        throw new Error("Composition fractions must sum to one");
      }
    }
  }
  async function checkRecord(collection, record, warn) {
    if (record.unit) checkUnits(record.unit);
    if (collection === "species" && record.thermodynamicNote)
      requireRecord("references", record.thermodynamicNote.reference);
    if (record.parent) checkHierarchy(collection, record);
    if (collection === "properties")
      requireRecord("categories", record.category);
    if (collection === "families")
      record.species.forEach((id) => requireRecord("species", id));
    if (collection === "media") {
      const family = record.family && requireRecord("families", record.family);
      checkComposition(record.composition, family);
      for (const [phase, composition] of Object.entries(
        record.phaseCompositions ?? {},
      )) {
        if (!record.phases.includes(phase))
          throw new Error(`Composition for unregistered phase ${phase}`);
        checkComposition(composition, family);
      }
    }
    if (
      collection === "references" &&
      !record.url &&
      !record.doi &&
      !record.publication
    ) {
      throw new Error("Provide a link, DOI, or publication details");
    }
    if (collection !== "datasets" && collection !== "models") return;
    const medium = requireRecord("media", record.medium);
    if (record.phase && !medium.phases.includes(record.phase))
      throw new Error(`Invalid phase ${record.phase} for ${medium.id}`);
    if (record.phaseCoverage) {
      if (record.phase !== null)
        throw new Error("Mixed phase coverage requires a null single phase");
      for (const phase of record.phaseCoverage) {
        if (!medium.phases.includes(phase))
          throw new Error(`Invalid phase ${phase} for ${medium.id}`);
      }
    }
    const property = requireRecord("properties", record.property);
    const canonical = property.unit;
    for (const [key, choices] of Object.entries(property.qualifiers ?? {})) {
      if (!choices.includes(record.qualifiers?.[key]))
        throw new Error(`Missing or invalid qualifier ${key}`);
    }
    for (const key of Object.keys(record.qualifiers ?? {})) {
      if (!Object.hasOwn(property.qualifiers ?? {}, key))
        throw new Error(`Unknown qualifier ${key}`);
    }
    for (const key of property.conventionFields ?? []) {
      if (!Object.hasOwn(record.conventions ?? {}, key))
        throw new Error(`Missing measurement convention ${key}`);
    }
    record.references.forEach((id) => requireRecord("references", id));
    const ids = new Set();
    const quantities = new Set();
    for (const variable of record.variables) {
      if (ids.has(variable.id) || quantities.has(variable.quantity))
        throw new Error(
          `Repeated independent variable ${variable.id} or quantity ${variable.quantity}`,
        );
      ids.add(variable.id);
      quantities.add(variable.quantity);
      checkUnits(
        variable.unit,
        requireRecord("quantities", variable.quantity).unit,
      );
    }
    for (const condition of record.conditions ?? []) {
      if (quantities.has(condition.quantity))
        throw new Error(
          `Fixed condition ${condition.quantity} repeats a variable or condition`,
        );
      quantities.add(condition.quantity);
      checkUnits(
        condition.unit,
        requireRecord("quantities", condition.quantity).unit,
      );
      if (
        condition.quantity === "temperature" &&
        convert(condition.value, condition.unit, "K") < 0
      ) {
        warn("Fixed temperature is below absolute zero");
      }
    }
    const composition =
      medium.phaseCompositions?.[record.phase] ?? medium.composition;
    for (const constituent of composition.constituents) {
      if (constituent.variable && !ids.has(constituent.variable))
        throw new Error(`Unknown composition variable ${constituent.variable}`);
      if (constituent.variable)
        checkUnits(
          record.variables.find((item) => item.id === constituent.variable)
            .unit,
          composition.unit,
        );
    }
    if (collection === "datasets") {
      checkUnits(record.dependent.unit, canonical);
      const columns = [
        ...record.variables.map((item) => item.column),
        record.dependent.column,
      ];
      if (columns.some((name) => !name))
        throw new Error("Every dataset variable needs a numeric column");
      for (const field of record.ancillary ?? []) {
        checkUnits(field.unit);
        columns.push(field.column);
      }
      for (const uncertainty of record.uncertainties ?? []) {
        const { column, lower, upper, representation } = uncertainty;
        if (
          representation === "asymmetric"
            ? !lower || !upper || column
            : !column || lower || upper
        ) {
          throw new Error(`Invalid columns for ${representation} uncertainty`);
        }
        columns.push(...[column, lower, upper].filter(Boolean));
      }
      if (new Set(columns).size !== columns.length)
        throw new Error("Column mappings overlap");
      if (
        !record.storage.path.endsWith(
          record.storage.format === "csv" ? ".csv" : ".nc",
        )
      )
        throw new Error("Numeric file extension and format disagree");
      if (record.origin === "digitized" && !record.provenance.extractionMethod)
        warn("Digitization method is unreported");
      if (record.origin === "simulated" && !record.provenance.software)
        warn("Simulation software is unreported");
      const rows = parseNumeric(record, await readNumbers(record.storage));
      const variableConstituents = composition.constituents.filter(
        (item) => item.variable,
      );
      if (variableConstituents.length) {
        const compositionAxes = variableConstituents.map(({ variable }) =>
          record.variables.find((item) => item.id === variable),
        );
        for (const [i, row] of rows.entries()) {
          const values = Object.fromEntries(
            compositionAxes.map((axis) => [
              axis.id,
              convert(row[axis.column], axis.unit, composition.unit),
            ]),
          );
          try {
            resolveComposition(composition, values);
          } catch (error) {
            throw new Error(`Numeric row ${i + 1}: ${error.message}`, {
              cause: error,
            });
          }
        }
      }
      const temperature = record.variables.find(
        (item) => item.quantity === "temperature",
      );
      if (
        temperature &&
        rows.some(
          (row) => convert(row[temperature.column], temperature.unit, "K") < 0,
        )
      )
        warn("Tabulated temperature is below absolute zero");
      return;
    }
    checkUnits(record.outputUnit, canonical);
    for (const id of record.sourceDatasets ?? []) {
      const source = requireRecord("datasets", id);
      if (
        source.medium !== record.medium ||
        source.property !== record.property ||
        !sameRecordPhases(source, record)
      ) {
        throw new Error(
          `Source dataset ${id} describes another medium, property, or phase`,
        );
      }
    }
    for (const [id, range] of Object.entries(record.validity ?? {})) {
      if (!ids.has(id) || range.min > range.max)
        throw new Error(`Invalid validity interval for ${id}`);
    }
    for (const param of record.parameters) {
      if (ids.has(param.id))
        throw new Error(`Repeated model symbol ${param.id}`);
      ids.add(param.id);
      checkUnits(param.unit);
    }
    if (record.covariance) {
      const matrix = record.covariance;
      const n = record.parameters.length;
      if (matrix.length !== n || matrix.some((row) => row.length !== n))
        throw new Error("Covariance shape does not match parameters");
      if (
        matrix.some(
          (row, i) =>
            row[i] < 0 || row.some((value, j) => value !== matrix[j][i]),
        )
      ) {
        throw new Error(
          "Covariance must be symmetric with nonnegative variances",
        );
      }
    }
    const evaluate = modelEvaluator(record);
    if (record.variables.every(({ id }) => record.validity?.[id])) {
      const midpoint = Object.fromEntries(
        record.variables.map(({ id }) => {
          const { min, max } = record.validity[id];
          return [id, min / 2 + max / 2];
        }),
      );
      if (evaluate(midpoint).value === null)
        warn("Model is nonfinite at the midpoint of its validity domain");
    } else warn("Model validity domain is incomplete");
  }
  for (const [collection, records] of Object.entries(catalog)) {
    for (const [i, record] of records.entries()) {
      const loc = location(collection, i);
      try {
        await checkRecord(collection, record, (warning) =>
          warnings.push(`${loc}: ${warning}`),
        );
      } catch (error) {
        errors.push(`${loc}: ${error.message}`);
      }
    }
  }
  return { errors, warnings };
}
