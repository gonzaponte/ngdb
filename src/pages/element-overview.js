import { index, loadRows } from "../catalog-data.js";
import { el, link, numeric } from "../components/dom.js";
import { details, recordRoute } from "../components/records.js";
import { convert, convertDifference } from "../scientific/units.js";

const thermodynamicProperties = [
  ["triple-point-temperature", "K"],
  ["triple-point-pressure", "bar"],
  ["normal-boiling-temperature", "K"],
  ["critical-temperature", "K"],
  ["critical-pressure", "bar"],
];

function measuredValue(record, row, unit) {
  const { column, unit: sourceUnit } = record.dependent;
  if (row[column] == null) return "—";
  const value = numeric(convert(row[column], sourceUnit, unit));
  const errorColumn = record.uncertainties?.find(
    ({ representation }) => representation === "symmetric",
  )?.column;
  const error = row[errorColumn];
  return error == null
    ? value
    : `${value} ± ${numeric(convertDifference(error, sourceUnit, unit))}`;
}

function scalarFact(record, unit) {
  const value = el("span", { "aria-live": "polite" }, "Loading…");
  loadRows(record)
    .then(([row]) => {
      value.textContent = `${measuredValue(record, row, unit)} ${unit}`;
    })
    .catch(() => {
      value.textContent = "Unavailable";
    });
  return [
    link(index.properties.get(record.property).name, recordRoute(record)),
    value,
  ];
}

function isotopeTable(species, record) {
  const message = (text) => el("tr", {}, el("td", { colspan: 3 }, text));
  const body = el("tbody", { "aria-live": "polite" }, message("Loading…"));
  const massNumber = record.variables[0].column;
  loadRows(record)
    .then((rows) =>
      body.replaceChildren(
        ...rows.map((row) =>
          el(
            "tr",
            {},
            el("th", { scope: "row" }, `${species.symbol}-${row[massNumber]}`),
            el("td", {}, numeric(row.relative_atomic_mass)),
            el("td", {}, measuredValue(record, row, "percentFraction")),
          ),
        ),
      ),
    )
    .catch(() => body.replaceChildren(message("Isotope data unavailable.")));
  return [
    el("h4", {}, "Natural isotopic abundance"),
    el(
      "div",
      { class: "table-scroll" },
      el(
        "table",
        { "aria-label": "Representative natural isotopic composition" },
        el(
          "thead",
          {},
          el(
            "tr",
            {},
            ["Isotope", "Relative atomic mass", "Abundance (%)"].map((label) =>
              el("th", { scope: "col" }, label),
            ),
          ),
        ),
        body,
      ),
    ),
    el(
      "p",
      { class: "muted" },
      link("Isotope data and references", recordRoute(record)),
    ),
  ];
}

export function elementOverview(species, records) {
  const scalar = (property) =>
    records.find(
      (record) =>
        record.property === property &&
        record.storage &&
        !record.variables.length,
    );
  const mass = scalar("molar-mass");
  const isotopes = records.find(
    (record) => record.property === "isotopic-abundance" && record.storage,
  );
  const thermodynamics = thermodynamicProperties.map(([property, unit]) => [
    scalar(property),
    unit,
  ]);
  const note = species.thermodynamicNote;
  return {
    records: new Set(
      [mass, isotopes, ...thermodynamics.map(([record]) => record)].filter(
        Boolean,
      ),
    ),
    section: el(
      "section",
      { class: "panel element-overview" },
      el("h2", {}, "Element and thermodynamic properties"),
      el(
        "div",
        { class: "element-overview-grid" },
        el(
          "section",
          {},
          el("h3", {}, "Element"),
          details([
            ["Symbol", species.symbol],
            ...(species.atomicNumber
              ? [["Atomic number", species.atomicNumber]]
              : []),
            ...(mass ? [scalarFact(mass, "g/mol")] : []),
          ]),
          isotopes && isotopeTable(species, isotopes),
        ),
        el(
          "section",
          { class: "thermodynamic-facts" },
          el("h3", {}, "Thermodynamic properties"),
          details(
            thermodynamics
              .filter(([record]) => record)
              .map(([record, unit]) => scalarFact(record, unit)),
          ),
          note &&
            el(
              "p",
              { class: "muted" },
              note.text,
              " ",
              link("Phase diagram", `#/references/${note.reference}`),
            ),
        ),
      ),
    ),
  };
}
