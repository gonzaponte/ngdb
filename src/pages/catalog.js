import { catalog, index, loadRows } from "../catalog-data.js";
import { el, field, link, numeric, select } from "../components/dom.js";
import {
  badge,
  details,
  recordList,
  titleBlock,
} from "../components/records.js";
import { convert, unitLabel } from "../scientific/units.js";
import {
  changeFractionBasis,
  resolveComposition,
} from "../scientific/composition.js";
import { mountWorkbench } from "../comparison/workbench.js";
import { plotAxes } from "../comparison/config.js";
import { recordPhaseGroup } from "../scientific/catalog.js";
import { elementOverview } from "./element-overview.js";

const records = [...catalog.datasets, ...catalog.models];
const phases = ["gas", "liquid", "solid"];
const phaseGroups = [
  ["gas", "Gas"],
  ["liquid", "Liquid"],
  ["solid", "Solid"],
  ["mixed", "Mixed phases"],
  [null, "Phase unspecified"],
];

function searchable(label, content, choices) {
  const search = el("input", { type: "search", placeholder: label });
  const result = el("div");
  const filter = select([["", choices.label], ...choices.options], "");
  const update = () =>
    result.replaceChildren(
      content(search.value.trim().toLowerCase(), filter.value),
    );
  search.addEventListener("input", update);
  filter.addEventListener("change", update);
  update();
  return [
    el(
      "div",
      { class: "toolbar" },
      field(label, search),
      field(choices.name, filter),
    ),
    result,
  ];
}

function mediaCard(medium) {
  return el(
    "a",
    { class: "card media-card", href: `#/media/${medium.id}` },
    el(
      "span",
      { class: "element-symbol" },
      medium.symbol ?? medium.name.slice(0, 2),
    ),
    el("span", { class: "card-title" }, medium.name),
    el("span", { class: "muted" }, medium.family ? "Mixture" : "Pure element"),
  );
}

export function home() {
  const pure = catalog.media.filter((item) => !item.family);
  return [
    el(
      "section",
      { class: "hero" },
      el(
        "div",
        {},
        el("p", { class: "eyebrow" }, "Scientific reference"),
        el("h1", {}, "Noble Gas Database"),
        el(
          "p",
          { class: "intro" },
          "Explore physical properties of noble gases and detector media. Compare published datasets and models, and inspect the sources behind each result.",
        ),
        el(
          "div",
          { class: "actions" },
          link("Explore media", "#/media", "button primary"),
          link("Open comparison", "#/compare", "button secondary"),
        ),
      ),
      el(
        "dl",
        { class: "hero-counts" },
        [
          [catalog.media.length, "Media"],
          [catalog.datasets.length, "Datasets"],
          [catalog.models.length, "Models"],
        ].map(([n, name]) =>
          el("div", {}, el("dt", {}, name), el("dd", {}, n)),
        ),
      ),
    ),
    el(
      "section",
      { class: "section" },
      el(
        "div",
        { class: "section-heading" },
        el("h2", {}, "Pure elements"),
        link("All media", "#/media"),
      ),
      el("div", { class: "element-grid" }, pure.map(mediaCard)),
    ),
    el(
      "section",
      { class: "section" },
      el(
        "div",
        { class: "section-heading" },
        el("h2", {}, "Browse by property"),
        link("All properties", "#/properties"),
      ),
      el(
        "div",
        { class: "card-grid" },
        catalog.categories.map((category) =>
          el(
            "a",
            {
              class: "card property-card",
              href: `#/properties?category=${category.id}`,
            },
            el("span", { class: "card-title" }, category.name),
            el(
              "span",
              { class: "muted" },
              `${catalog.properties.filter((item) => item.category === category.id).length} definitions`,
            ),
          ),
        ),
      ),
    ),
  ];
}

export function mediaIndex() {
  return [
    titleBlock(
      "Catalog",
      "Media",
      "Browse pure noble gases and defined mixture compositions.",
    ),
    ...searchable(
      "Search media",
      (query, phase) => {
        const matches = catalog.media.filter(
          (item) =>
            (!phase || item.phases.includes(phase)) &&
            [item.name, item.symbol, item.family].some((value) =>
              value?.toLowerCase().includes(query),
            ),
        );
        return matches.length
          ? el("div", { class: "card-grid" }, matches.map(mediaCard))
          : el("p", { class: "empty" }, "No media match the search.");
      },
      {
        name: "Phase",
        label: "All phases",
        options: phases.map((phase) => [phase, phase]),
      },
    ),
  ];
}

export function propertyIndex(params) {
  const catalogRoot = el(
    "div",
    {},
    ...searchable(
      "Search properties",
      (query, category) => {
        const inclusions = category
          ? [
              category,
              ...catalog.categories
                .filter((cat) => ancestor(cat, category))
                .map((cat) => cat.id),
            ]
          : catalog.categories.map(({ id }) => id);
        const matches = catalog.properties.filter(
          (item) =>
            inclusions.includes(item.category) &&
            [item.name, item.symbol, item.description].some((value) =>
              value?.toLowerCase().includes(query),
            ),
        );
        return matches.length
          ? el(
              "div",
              { class: "card-grid" },
              matches.map((item) =>
                el(
                  "a",
                  {
                    class: "card property-card",
                    href: `#/properties/${item.id}`,
                  },
                  el(
                    "span",
                    { class: "eyebrow" },
                    index.categories.get(item.category).name,
                  ),
                  el("span", { class: "card-title" }, item.name),
                  el("span", { class: "muted" }, item.description),
                ),
              ),
            )
          : el("p", { class: "empty" }, "No properties match the search.");
      },
      {
        name: "Category",
        label: "All categories",
        options: catalog.categories.map((item) => [item.id, item.name]),
      },
    ),
  );
  const category = params.get("category");
  if (index.categories.has(category)) {
    const filter = catalogRoot.querySelector("select");
    filter.value = category;
    filter.dispatchEvent(new Event("change"));
  }
  return [
    titleBlock(
      "Catalog",
      "Properties",
      "Search definitions, canonical units, and available scientific records.",
    ),
    catalogRoot,
  ];
}

function ancestor(category, id) {
  for (
    let parent = category.parent;
    parent;
    parent = index.categories.get(parent)?.parent
  ) {
    if (parent === id) return true;
  }
  return false;
}

function composition(content) {
  const fixed = !content.constituents.some(({ variable }) => variable);
  const normalized =
    fixed && content.basis.endsWith("-fraction")
      ? resolveComposition(content)
      : null;
  const target = {
    "mole-fraction": "mass-fraction",
    "mass-fraction": "mole-fraction",
  }[content.basis];
  const sources = normalized?.constituents.map(({ species }) => {
    const records = catalog.datasets.filter(
      (record) =>
        record.medium === species &&
        record.property === "molar-mass" &&
        !record.variables.length,
    );
    return records.length === 1 ? records[0] : null;
  });
  const conversion =
    target && sources?.length > 1 && sources.every(Boolean)
      ? el("details")
      : null;
  if (conversion) {
    const output = el("p", { "aria-live": "polite", class: "muted" });
    let loading = false;
    let loaded = false;
    conversion.append(
      el("summary", {}, `Show equivalent ${target.replace("-", " ")}s`),
      output,
    );
    conversion.addEventListener("toggle", async () => {
      if (!conversion.open || loading || loaded) return;
      loading = true;
      output.textContent = "Loading molar masses…";
      try {
        const masses = await Promise.all(
          sources.map(async (record) => {
            const [row] = await loadRows(record);
            return [
              record.medium,
              convert(
                row[record.dependent.column],
                record.dependent.unit,
                "g/mol",
              ),
            ];
          }),
        );
        const { constituents } = changeFractionBasis(
          normalized,
          target,
          new Map(masses),
        );
        output.replaceChildren(
          ...constituents.map((item, i) =>
            el(
              "span",
              {},
              i > 0 ? " · " : "",
              link(
                index.species.get(item.species).symbol,
                `#/datasets/${sources[i].id}`,
              ),
              ` ${numeric(item.value)}`,
            ),
          ),
        );
        loaded = true;
      } catch (error) {
        output.textContent = error.message;
      } finally {
        loading = false;
      }
    });
  }
  return [
    el(
      "p",
      { class: "muted" },
      content.convention ?? content.basis.replaceAll("-", " "),
    ),
    el(
      "ul",
      { class: "composition" },
      content.constituents.map((item) => {
        const species = index.species.get(item.species);
        return el(
          "li",
          {},
          el("strong", {}, species.symbol),
          species.name,
          item.balance
            ? "Balance"
            : (item.variable ??
                (content.unit === "fraction"
                  ? numeric(item.value)
                  : `${numeric(item.value)} ${unitLabel(content.unit)}`)),
        );
      }),
    ),
    normalized &&
      content.unit !== "fraction" &&
      el(
        "p",
        { class: "muted" },
        "Normalized fractions: ",
        normalized.constituents
          .map(
            ({ species, value }) =>
              `${index.species.get(species).symbol} ${numeric(value)}`,
          )
          .join(" · "),
      ),
    conversion,
  ];
}

function filterRecords(items, label, options, getKey, render = recordList) {
  const filter = select([["", "All"], ...options], "", { "aria-label": label });
  const listing = el("div", {}, render(items));
  filter.addEventListener("change", () => {
    listing.replaceChildren(
      render(
        filter.value
          ? items.filter((item) => getKey(item) === filter.value)
          : items,
      ),
    );
  });
  return [field(label, filter), listing];
}

function recordsByPhase(items) {
  if (!items.length) return recordList(items);
  return el(
    "div",
    { class: "phase-groups" },
    phaseGroups.map(([phase, label]) => {
      const matches = items.filter(
        (record) => recordPhaseGroup(record) === phase,
      );
      return matches.length
        ? el(
            "section",
            {},
            el("h3", {}, label),
            recordList(matches, { groupedByPhase: true }),
          )
        : null;
    }),
  );
}

function embedded(items, params) {
  const candidates = items.filter((item) => plotAxes(item).length);
  if (!candidates.length) return null;
  const panel = el(
    "section",
    { class: "section" },
    el("h2", {}, "Visualize"),
    el("div"),
  );
  mountWorkbench(panel.lastChild, { candidates, params, embedded: true });
  return panel;
}

export function mediumPage(item, params) {
  const mediumRecords = records.filter((record) => record.medium === item.id);
  const family = item.family && index.families.get(item.family);
  const species = !family && index.species.get(item.id);
  const overview = species && elementOverview(species, mediumRecords);
  const items = overview
    ? mediumRecords.filter((record) => !overview.records.has(record))
    : mediumRecords;
  const properties = [...new Set(items.map((item) => item.property))].map(
    (id) => index.properties.get(id),
  );
  return [
    link("All media", "#/media", "back"),
    titleBlock(
      family ? `Mixture family · ${family.name}` : "Pure element",
      item.name,
      item.description,
    ),
    overview
      ? overview.section
      : el(
          "section",
          { class: "panel" },
          el("h2", {}, "Composition"),
          el("div", { class: "badges" }, item.phases.map(badge)),
          ...composition(item.composition),
          Object.entries(item.phaseCompositions ?? {}).map(([phase, content]) =>
            el(
              "section",
              {},
              el("h3", {}, `${phase} composition`),
              ...composition(content),
            ),
          ),
        ),
    el(
      "section",
      { class: "section" },
      el("h2", {}, "Datasets and models by phase"),
      ...filterRecords(
        items,
        "Property",
        properties.map(({ id, name }) => [id, name]),
        (item) => item.property,
        recordsByPhase,
      ),
    ),
    embedded(items, params),
  ];
}

export function propertyPage(item, params) {
  const items = records.filter((record) => record.property === item.id);
  const media = [...new Set(items.map((item) => item.medium))].map((id) =>
    index.media.get(id),
  );
  const variants = catalog.properties.filter(
    ({ parent }) => parent === item.id,
  );
  return [
    link("All properties", "#/properties", "back"),
    titleBlock(
      index.categories.get(item.category).name,
      item.name,
      item.description,
    ),
    el(
      "section",
      { class: "panel" },
      el("h2", {}, "Definition"),
      details([
        ["Canonical unit", unitLabel(item.unit)],
        ...(item.symbol ? [["Symbol", item.symbol]] : []),
        ...(item.parent
          ? [
              [
                "Parent property",
                link(
                  index.properties.get(item.parent).name,
                  `#/properties/${item.parent}`,
                ),
              ],
            ]
          : []),
        ...(variants.length
          ? [
              [
                "Variants",
                el(
                  "span",
                  { class: "inline-links" },
                  variants.map(({ id, name }) =>
                    link(name, `#/properties/${id}`),
                  ),
                ),
              ],
            ]
          : []),
        ...Object.entries(item.qualifiers ?? {}).map(([key, values]) => [
          key,
          values.join(", "),
        ]),
        ...(item.conventionFields?.length
          ? [["Measurement conventions", item.conventionFields.join(", ")]]
          : []),
      ]),
    ),
    el(
      "section",
      { class: "section" },
      el("h2", {}, "Datasets and models"),
      ...filterRecords(
        items,
        "Medium",
        media.map(({ id, name }) => [id, name]),
        (item) => item.medium,
      ),
    ),
    embedded(items, params),
  ];
}
