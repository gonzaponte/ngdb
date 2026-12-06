import { index } from "../catalog-data.js";
import { el, link, numeric } from "./dom.js";
import { unitLabel } from "../scientific/units.js";
import { recordPhaseLabel } from "../scientific/catalog.js";

export function recordRoute(record) {
  return `#/${record.storage ? "datasets" : "models"}/${record.id}`;
}

export function badge(text) {
  return el("span", { class: "badge" }, text);
}

export function details(items) {
  return el(
    "dl",
    { class: "details" },
    items.flatMap(([label, value]) => [
      el("dt", {}, label),
      el("dd", {}, value),
    ]),
  );
}

export function referenceList(ids) {
  return el(
    "ul",
    { class: "references" },
    ids.map((id) => {
      const ref = index.references.get(id);
      return el(
        "li",
        {},
        link(ref.title, `#/references/${id}`, "reference-title"),
        el(
          "p",
          { class: "muted" },
          [ref.authors?.join(", "), ref.year, ref.publication]
            .filter(Boolean)
            .join(" · "),
        ),
        el(
          "div",
          { class: "inline-links" },
          ref.doi && link("DOI", `https://doi.org/${ref.doi}`),
          ref.url && link("Source page", ref.url),
          ref.dataUrl && link("Original data", ref.dataUrl),
        ),
      );
    }),
  );
}

export function fixedConditions(record) {
  return record.conditions?.length
    ? record.conditions
        .map(
          ({ quantity, value, unit, approximate }) =>
            `${index.quantities.get(quantity).name}: ${approximate ? "≈" : ""}${numeric(value)} ${unitLabel(unit)}`,
        )
        .join(" · ")
    : "None recorded";
}

export function recordDetails(record) {
  return details([
    [
      "Medium",
      link(index.media.get(record.medium).name, `#/media/${record.medium}`),
    ],
    [
      "Property",
      link(
        index.properties.get(record.property).name,
        `#/properties/${record.property}`,
      ),
    ],
    ["Phase", recordPhaseLabel(record) ?? "No phase assigned"],
    ["Fixed conditions", fixedConditions(record)],
    ...Object.entries(record.qualifiers ?? {}),
    ...Object.entries(record.conventions ?? {}),
  ]);
}

export function recordList(records, { groupedByPhase = false } = {}) {
  if (!records.length)
    return el("p", { class: "empty" }, "No records for this selection.");
  return el(
    "div",
    { class: "records" },
    records.map((record) => {
      const context = [
        !groupedByPhase && index.media.get(record.medium).name,
        (!groupedByPhase || record.phaseCoverage) && recordPhaseLabel(record),
        record.conditions?.length && fixedConditions(record),
      ]
        .filter(Boolean)
        .join(" · ");
      return el(
        "article",
        { class: "record-row" },
        el(
          "div",
          {},
          el(
            groupedByPhase ? "h4" : "h3",
            { class: "record-title" },
            link(record.title, recordRoute(record)),
          ),
          context && el("p", { class: "muted" }, context),
        ),
        badge(record.origin ?? record.kind),
      );
    }),
  );
}

export function titleBlock(kicker, title, description) {
  return el(
    "section",
    { class: "title-block" },
    el("p", { class: "eyebrow" }, kicker),
    el("h1", {}, title),
    description && el("p", { class: "intro" }, description),
  );
}
