import katex from "katex";
import "katex/dist/katex.min.css";
import { catalog, datasetUrl, index, loadRows } from "../catalog-data.js";
import {
  button,
  download,
  el,
  field,
  link,
  numeric,
} from "../components/dom.js";
import {
  badge,
  details,
  recordDetails,
  recordList,
  referenceList,
  titleBlock,
} from "../components/records.js";
import { comparisonRoute, plotAxes } from "../comparison/config.js";
import { mountWorkbench } from "../comparison/workbench.js";
import { modelEvaluator, modelExpression } from "../scientific/expression.js";
import { unitLabel } from "../scientific/units.js";

function tabulate(container, columns, rows) {
  const pageSize = 50;
  let page = 0;
  const table = el(
    "table",
    {},
    el(
      "thead",
      {},
      el(
        "tr",
        {},
        columns.map(({ label }) => el("th", { scope: "col" }, label)),
      ),
    ),
  );
  const body = el("tbody");
  table.append(body);
  const pagination = el("div", { class: "pagination", "aria-live": "polite" });
  function render() {
    const start = page * pageSize;
    const end = Math.min(start + pageSize, rows.length);
    body.replaceChildren(
      ...rows.slice(start, end).map((row) =>
        el(
          "tr",
          {},
          columns.map(({ key }) => el("td", {}, numeric(row[key]))),
        ),
      ),
    );
    const prev = button("Previous", () => {
      page -= 1;
      render();
    });
    const next = button("Next", () => {
      page += 1;
      render();
    });
    prev.disabled = page === 0;
    next.disabled = end >= rows.length;
    pagination.replaceChildren(
      prev,
      el("span", {}, `Rows ${start + 1}–${end} of ${rows.length}`),
      next,
    );
  }
  render();
  container.replaceChildren(
    el("div", { class: "table-scroll" }, table),
    pagination,
  );
}

export function datasetPage(record, params) {
  const property = index.properties.get(record.property);
  const body = el(
    "div",
    { "aria-live": "polite" },
    el("p", { class: "muted" }, "Loading values…"),
  );
  const file = el("div", { class: "actions" });
  const units = unitLabel(record.dependent.unit);
  const columns = [
    ...record.variables.map((item) => ({
      key: item.column,
      label: `${index.quantities.get(item.quantity).name} (${unitLabel(item.unit)})`,
    })),
    { key: record.dependent.column, label: `${property.name} (${units})` },
    ...(record.uncertainties ?? []).flatMap((item) => {
      const prefix = `${item.kind} ${item.representation.replace("-", " ")}`;
      return item.column
        ? [{ key: item.column, label: `${prefix} (${units})` }]
        : [
            { key: item.lower, label: `${prefix} lower (${units})` },
            { key: item.upper, label: `${prefix} upper (${units})` },
          ];
    }),
    ...(record.ancillary ?? []).map(({ column, label, unit }) => ({
      key: column,
      label: `${label} (${unitLabel(unit)})`,
    })),
  ];
  loadRows(record)
    .then((rows) => tabulate(body, columns, rows))
    .catch((error) =>
      body.replaceChildren(el("p", { class: "notice" }, error.message)),
    );
  datasetUrl(record)
    .then((url) => {
      file.prepend(
        el(
          "a",
          {
            class: "button secondary",
            href: url,
            download: record.storage.path.split("/").at(-1),
          },
          `Download original ${record.storage.format === "csv" ? "CSV" : "NetCDF"}`,
        ),
      );
    })
    .catch((error) => file.append(el("p", { class: "notice" }, error.message)));
  const panel =
    plotAxes(record).length &&
    el("section", { class: "section" }, el("h2", {}, "Visualize"), el("div"));
  if (panel) {
    const candidates = [
      record,
      ...catalog.models.filter(
        (model) =>
          model.medium === record.medium &&
          model.property === record.property &&
          model.variables.length,
      ),
    ];
    mountWorkbench(panel.lastChild, { candidates, params, embedded: true });
    file.append(
      link(
        "Open in comparison",
        comparisonRoute([record.id]),
        "button secondary",
      ),
    );
  }
  return [
    link(property.name, `#/properties/${property.id}`, "back"),
    titleBlock("Dataset", record.title, record.description),
    el(
      "section",
      { class: "panel" },
      el("h2", {}, "Conditions and provenance"),
      badge(record.origin),
      recordDetails(record),
      el("p", {}, record.provenance.summary),
      details([
        ...[
          ["Extraction method", record.provenance.extractionMethod],
          ["Software", record.provenance.software],
          ["Version", record.provenance.version],
          ["Method", record.provenance.methodology],
        ].filter(([, value]) => value),
      ]),
      record.provenance.dataUrl &&
        link("Open source data", record.provenance.dataUrl),
      record.notes?.map((note) => el("p", {}, note)),
    ),
    el(
      "section",
      { class: "panel section" },
      el("h2", {}, "Original numerical values"),
      file,
      body,
      record.uncertainties
        ?.filter((item) => item.notes)
        .map((item) => el("p", { class: "muted" }, item.notes)),
    ),
    panel,
    el(
      "section",
      { class: "section" },
      el("h2", {}, "References"),
      referenceList(record.references),
    ),
  ];
}

const exportFormats = [
  ["Python", "python", "py"],
  ["C++", "cpp", "cpp"],
  ["JavaScript", "javascript", "js"],
  ["LaTeX", "latex", "tex"],
];

export function modelPage(model, params) {
  const formula = el("div", { class: "formula" });
  katex.render(modelExpression(model, "latex"), formula, {
    displayMode: true,
    trust: false,
  });
  const range = model.variables.map((item) => {
    const bound = model.validity?.[item.id];
    return [
      `${item.id} · ${index.quantities.get(item.quantity).name}`,
      `${bound ? `${numeric(bound.min)}–${numeric(bound.max)} ${unitLabel(item.unit)}` : "Domain unreported"}`,
    ];
  });
  const panel =
    model.variables.length &&
    el(
      "section",
      { class: "section" },
      el("h2", {}, "Explore this model"),
      el("div"),
    );
  if (panel) {
    const candidates = [
      model,
      ...catalog.datasets.filter(
        (record) =>
          record.medium === model.medium &&
          record.property === model.property &&
          plotAxes(record).length,
      ),
    ];
    mountWorkbench(panel.lastChild, { candidates, params, embedded: true });
  }
  const input = model.variables.map((item) => {
    const bounds = model.validity?.[item.id];
    return el("input", {
      type: "number",
      step: "any",
      required: true,
      value: bounds && bounds.min / 2 + bounds.max / 2,
    });
  });
  const result = el("output", { "aria-live": "polite", class: "evaluation" });
  const evaluate = modelEvaluator(model);
  const form = el(
    "form",
    {
      class: "toolbar",
      onsubmit: (event) => {
        event.preventDefault();
        try {
          const values = Object.fromEntries(
            model.variables.map(({ id }, i) => [id, input[i].valueAsNumber]),
          );
          const { value, status } = evaluate(values);
          result.textContent =
            value === null
              ? "The model is undefined at these inputs."
              : `${numeric(value)} ${unitLabel(model.outputUnit)}${
                  status === "valid"
                    ? ""
                    : status === "unknown"
                      ? " · Validity domain unreported"
                      : " · Outside published domain"
                }`;
        } catch (error) {
          result.textContent = error.message;
        }
      },
    },
    model.variables.map((item, i) =>
      field(`${item.id} (${unitLabel(item.unit)})`, input[i]),
    ),
    el("button", { type: "submit", class: "secondary" }, "Evaluate"),
  );
  return [
    link(
      index.properties.get(model.property).name,
      `#/properties/${model.property}`,
      "back",
    ),
    titleBlock("Parametrization", model.title, model.description),
    el(
      "section",
      { class: "panel" },
      el("h2", {}, "Published model"),
      badge(model.kind),
      recordDetails(model),
      formula,
      details([
        ["Output unit", unitLabel(model.outputUnit)],
        ...range,
        ...model.parameters.map((item) => [
          item.id,
          `${numeric(item.value)} ${unitLabel(item.unit)}${
            item.uncertainty
              ? ` (−${numeric(item.uncertainty.low)}, +${numeric(item.uncertainty.high)})`
              : ""
          }${item.description ? ` · ${item.description}` : ""}`,
        ]),
      ]),
      model.covariance &&
        el(
          "details",
          {},
          el("summary", {}, "Parameter covariance"),
          el("pre", {}, JSON.stringify(model.covariance)),
        ),
      model.notes?.map((note) => el("p", {}, note)),
      el(
        "div",
        { class: "actions" },
        exportFormats.map(([label, format, extension]) =>
          button(
            `Download ${label}`,
            () =>
              download(
                `${model.id}.${extension}`,
                modelExpression(model, format),
                "text/plain",
              ),
            "secondary",
          ),
        ),
      ),
    ),
    el(
      "section",
      { class: "panel section" },
      el("h2", {}, "Evaluate with published coefficients"),
      form,
      result,
    ),
    panel,
    model.sourceDatasets?.length &&
      el(
        "section",
        { class: "section" },
        el("h2", {}, "Source datasets"),
        recordList(model.sourceDatasets.map((id) => index.datasets.get(id))),
      ),
    el(
      "section",
      { class: "section" },
      el("h2", {}, "References"),
      referenceList(model.references),
    ),
  ];
}

export function referencePage(record) {
  return [
    titleBlock("Reference", record.title),
    el(
      "section",
      { class: "panel" },
      el("h2", {}, "Bibliography"),
      details([
        ["Type", record.kind],
        ["Authors", record.authors?.join(", ") ?? "Unreported"],
        ["Year", record.year ?? "Unreported"],
        ...(record.publication ? [["Publication", record.publication]] : []),
        ...(record.doi
          ? [["DOI", link(record.doi, `https://doi.org/${record.doi}`)]]
          : []),
      ]),
      el(
        "div",
        { class: "actions" },
        record.url && link("Source page", record.url),
        record.dataUrl && link("Original data", record.dataUrl),
      ),
    ),
    el(
      "section",
      { class: "section" },
      el("h2", {}, "Cited by"),
      recordList(
        [...catalog.datasets, ...catalog.models].filter((item) =>
          item.references.includes(record.id),
        ),
      ),
    ),
  ];
}
