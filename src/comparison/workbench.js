import { index, loadRows } from "../catalog-data.js";
import {
  button,
  download,
  el,
  field,
  link,
  numeric,
  select,
} from "../components/dom.js";
import { badge, fixedConditions, recordRoute } from "../components/records.js";
import { unitLabel } from "../scientific/units.js";
import { recordPhaseLabel } from "../scientific/catalog.js";
import { disposePlots, renderPlots } from "../visualization/plotly.js";
import {
  axisChoices,
  comparisonRoute,
  defaultConfig,
  propertyKey,
  readConfig,
} from "./config.js";
import { plotCsv, preparePlots } from "./series.js";

export function mountWorkbench(root, { candidates, params, embedded = false }) {
  const known = new Map(candidates.map((record) => [record.id, record]));
  const controls = el("div");
  const messages = el("div", { "aria-live": "polite", class: "plot-messages" });
  const output = el("div");
  const advanced = el("div");
  const actions = el("div", { class: "actions" });
  const picker = el("div", { class: "picker" });
  let config = defaultConfig(candidates);
  let currentPlot;
  let revision = 0;
  let message = "";
  let search = "";
  const requested = params?.get("plot");
  if (requested) {
    try {
      config = parse(requested);
    } catch (error) {
      message = error.message;
    }
  }

  function parse(text) {
    if (text.length > 64_000)
      throw new Error("The plot configuration is too large");
    return readConfig(JSON.parse(text), candidates);
  }
  function update(patch, rebuild = true) {
    config = { ...config, ...patch };
    message = "";
    refresh(rebuild);
  }
  function option(label, key, values, names) {
    return field(
      label,
      select(
        values.map((value, i) => [value, names[i]]),
        config[key],
        {
          onchange: (event) => update({ [key]: event.target.value }),
        },
      ),
    );
  }
  function renderPicker() {
    const hits = candidates.filter(
      (item) =>
        config.selected.includes(item.id) ||
        [
          item.title,
          index.media.get(item.medium).name,
          index.properties.get(item.property).name,
        ].some((text) => text.toLowerCase().includes(search)),
    );
    picker.replaceChildren(
      ...hits.map((item) =>
        el(
          "div",
          { class: "picker-row" },
          el(
            "label",
            {},
            el("input", {
              type: "checkbox",
              checked: config.selected.includes(item.id),
              onchange: (event) => {
                const selected = event.target.checked
                  ? [...config.selected, item.id]
                  : config.selected.filter((id) => id !== item.id);
                update({ selected });
              },
            }),
            el(
              "span",
              {},
              item.title,
              el(
                "small",
                {},
                item.conditions?.length
                  ? fixedConditions(item)
                  : (recordPhaseLabel(item) ?? ""),
              ),
            ),
          ),
          link("Details", recordRoute(item)),
        ),
      ),
    );
    if (!hits.length)
      picker.append(
        el("p", { class: "muted" }, "No records match the search."),
      );
  }

  function renderActions() {
    const file = el("input", {
      type: "file",
      accept: "application/json,.json",
      hidden: true,
      onchange: async (event) => {
        try {
          const selected = event.target.files[0];
          if (!selected) return;
          if (selected.size > 64_000)
            throw new Error("The plot configuration is too large");
          update(parse(await selected.text()));
        } catch (error) {
          message = `Could not import configuration. ${error.message}`;
          refresh(false);
        } finally {
          event.target.value = "";
        }
      },
    });
    const save = button(
      "Save configuration",
      () =>
        download(
          "ngdb-plot.json",
          JSON.stringify(config, null, 2) + "\n",
          "application/json",
        ),
      "secondary",
    );
    const load = button(
      "Import configuration",
      () => file.click(),
      "secondary",
    );
    const exportButton = button(
      "Export plotted CSV",
      () =>
        currentPlot &&
        download("ngdb-plot.csv", plotCsv(currentPlot), "text/csv"),
      "secondary",
    );
    exportButton.disabled = !currentPlot?.panels.some(({ series }) =>
      series.some(({ points }) => points.length),
    );
    const share = el(
      "details",
      { class: "share" },
      el("summary", {}, "Share link"),
    );
    share.addEventListener("toggle", () => {
      if (!share.open) return;
      const url = new URL(location.href);
      const route = embedded ? "/compare" : url.hash.slice(1).split("?")[0];
      url.hash = `#${route}?${new URLSearchParams({ plot: JSON.stringify(config) })}`;
      const input = el("input", {
        type: "url",
        readonly: true,
        value: url.href,
      });
      const copy = button("Copy link", async () => {
        input.select();
        try {
          await navigator.clipboard.writeText(input.value);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Link selected";
        }
      });
      share.replaceChildren(
        share.firstChild,
        field("Link to this plot", input),
        copy,
      );
    });
    actions.replaceChildren(exportButton, save, load, file, share);
    if (embedded)
      actions.append(
        link("Open in comparison", comparisonRoute(config), "button secondary"),
      );
  }

  function unitField(label, value, canonical, change) {
    return field(
      label,
      el("input", {
        value,
        placeholder: canonical,
        onchange: (event) => change(event.target.value),
        "aria-label": label,
      }),
    );
  }

  function renderOptions(records, axes) {
    const quantity = index.quantities.get(config.x);
    const unitFields = [];
    if (quantity)
      unitFields.push(
        unitField("X unit", config.xUnit, quantity.unit, (xUnit) =>
          update({ xUnit }),
        ),
      );
    const panels = new Map(
      records.map((record) => [propertyKey(record), record]),
    );
    for (const [key, record] of panels) {
      const property = index.properties.get(record.property);
      const variants = Object.values(record.qualifiers ?? {}).join(", ");
      unitFields.push(
        unitField(
          `${property.name}${variants ? ` · ${variants}` : ""} unit`,
          config.yUnits[key],
          property.unit,
          (unit) => update({ yUnits: { ...config.yUnits, [key]: unit } }),
        ),
      );
    }
    controls.replaceChildren(
      el(
        "div",
        { class: "toolbar" },
        field(
          "X quantity",
          select(
            axes.length
              ? axes.map((id) => [id, index.quantities.get(id).name])
              : [["", "No shared variable"]],
            config.x,
            {
              disabled: !axes.length,
              onchange: (event) => update({ x: event.target.value, xUnit: "" }),
            },
          ),
        ),
        option(
          "X scale",
          "xScale",
          ["linear", "log"],
          ["Linear", "Logarithmic"],
        ),
        option(
          "Y scale",
          "yScale",
          ["linear", "log"],
          ["Linear", "Logarithmic"],
        ),
        option(
          "Panel layout",
          "layout",
          ["panels", "dual"],
          ["Separate panels", "Dual axis"],
        ),
        option(
          "Dataset display",
          "transform",
          ["points", "linear", "resample"],
          ["Source points", "Linear interpolation", "Resample (80 points)"],
        ),
        option(
          "Uncertainty bars",
          "uncertainty",
          ["none", "unspecified", "statistical", "systematic"],
          ["None", "Unspecified", "Statistical", "Systematic"],
        ),
        unitFields,
      ),
    );
  }

  function editSeries(id, patch) {
    update(
      {
        series: { ...config.series, [id]: { ...config.series[id], ...patch } },
      },
      false,
    );
  }
  function renderAdvanced(plot, expanded) {
    const series = plot.panels
      .flatMap((panel) => panel.series)
      .filter((item) => item.slices.length || item.record.parameters);
    advanced.replaceChildren(
      ...series.map((item) => {
        const { record, axis } = item;
        const state = config.series[record.id] ?? {};
        const block = el("details", {
          class: "series-settings",
          open: expanded.has(record.id),
          "data-series": record.id,
        });
        block.append(
          el(
            "summary",
            {},
            record.title,
            " settings",
            item.modified && badge("Modified"),
          ),
        );
        const fields = el("div", { class: "toolbar settings" });
        for (const slice of item.slices) {
          const label = `${index.quantities.get(slice.quantity).name} (${unitLabel(slice.unit)})`;
          const take = (value) =>
            editSeries(record.id, {
              slices: { ...state.slices, [slice.id]: value },
            });
          fields.append(
            field(
              label,
              slice.values
                ? select(
                    slice.values.map((value) => [
                      String(value),
                      numeric(value),
                    ]),
                    String(slice.value),
                    { onchange: (event) => take(Number(event.target.value)) },
                  )
                : el("input", {
                    type: "number",
                    step: "any",
                    value: slice.value,
                    onchange: (event) => {
                      if (Number.isFinite(event.target.valueAsNumber))
                        take(event.target.valueAsNumber);
                    },
                  }),
            ),
          );
        }
        if (!record.storage) {
          const min = el("input", {
            type: "number",
            step: "any",
            value: item.range?.[0],
            required: true,
          });
          const max = el("input", {
            type: "number",
            step: "any",
            value: item.range?.[1],
            required: true,
          });
          const apply = button(
            "Apply range",
            () => {
              max.setCustomValidity(
                min.valueAsNumber > max.valueAsNumber
                  ? "The upper bound must be at least the lower bound."
                  : "",
              );
              if (min.reportValidity() && max.reportValidity())
                editSeries(record.id, {
                  range: [min.valueAsNumber, max.valueAsNumber],
                });
            },
            "secondary",
          );
          const bounds = record.validity?.[axis.id];
          const description = bounds
            ? `Published domain: ${numeric(bounds.min)} to ${numeric(bounds.max)} ${unitLabel(axis.unit)}`
            : "No published domain for this axis.";
          block.append(el("p", { class: "muted" }, description));
          fields.append(
            field(`Range start (${unitLabel(axis.unit)})`, min),
            field(`Range end (${unitLabel(axis.unit)})`, max),
            apply,
          );
          for (const parameter of record.parameters) {
            const input = el("input", {
              type: "number",
              step: "any",
              value: state.overrides?.[parameter.id] ?? parameter.value,
              onchange: (event) => {
                if (Number.isFinite(event.target.valueAsNumber))
                  editSeries(record.id, {
                    overrides: {
                      ...state.overrides,
                      [parameter.id]: event.target.valueAsNumber,
                    },
                  });
              },
            });
            fields.append(
              field(`${parameter.id} (${unitLabel(parameter.unit)})`, input),
            );
          }
          fields.append(
            button(
              "Reset model settings",
              () => editSeries(record.id, { range: undefined, overrides: {} }),
              "secondary",
            ),
          );
        }
        block.append(fields);
        return block;
      }),
    );
  }

  async function refresh(rebuild = true) {
    const sequence = ++revision;
    const records = config.selected.map((id) => known.get(id)).filter(Boolean);
    const axes = axisChoices(records);
    if (!axes.includes(config.x))
      config = { ...config, x: axes[0] ?? "", xUnit: "" };
    if (rebuild) {
      renderPicker();
      renderOptions(records, axes);
    }
    const expanded = new Set(
      [...advanced.querySelectorAll("details[open]")].map(
        (node) => node.dataset.series,
      ),
    );
    disposePlots(output);
    output.replaceChildren();
    currentPlot = null;
    renderActions();
    const status = (...texts) =>
      messages.replaceChildren(
        ...texts.filter(Boolean).map((text) => el("p", {}, text)),
      );
    if (!records.length || !axes.length) {
      status(
        message,
        records.length
          ? "These records have no common independent variable. Change the selection to compare them."
          : "Select one or more records to start plotting.",
      );
      advanced.replaceChildren();
      return;
    }
    status(message, "Preparing plot…");
    try {
      const plot = await preparePlots(records, config, index, loadRows);
      if (sequence !== revision || !root.isConnected) return;
      currentPlot = plot;
      renderActions();
      renderAdvanced(plot, expanded);
      status(message, ...plot.warnings);
      const target = el("div", { class: "plots" });
      output.append(target);
      await renderPlots(target, plot, config);
    } catch (error) {
      if (sequence !== revision) return;
      status(message, error.message);
    }
  }

  root.append(
    el(
      "div",
      { class: "workbench" },
      el(
        "aside",
        { class: "panel series-picker" },
        el("h3", {}, "Plot records"),
        field(
          "Filter records",
          el("input", {
            type: "search",
            placeholder: "Medium or property",
            oninput: (event) => {
              search = event.target.value.trim().toLowerCase();
              renderPicker();
            },
          }),
        ),
        picker,
      ),
      el(
        "section",
        { class: "panel plot-workspace" },
        controls,
        messages,
        output,
        advanced,
        actions,
      ),
    ),
  );
  refresh();
}
