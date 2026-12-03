import { assembleCatalog, indexCatalog } from "./scientific/catalog.js";
import { parseNumeric } from "./scientific/numeric.js";

const metadata = import.meta.glob(
  "../data/{registry,media,datasets,parametrizations,references}/*.json",
  { eager: true, import: "default" },
);
const files = import.meta.glob("../data/datasets/files/*.{csv,nc}", {
  import: "default",
  query: "?url",
});
const { catalog } = assembleCatalog(
  Object.fromEntries(
    Object.entries(metadata).map(([file, entries]) => [
      file.replace("../data/", ""),
      entries,
    ]),
  ),
);
const index = indexCatalog(catalog);
const values = new Map();

export { catalog, index };

export async function datasetUrl(record) {
  const load = files[`../data/${record.storage.path}`];
  if (!load)
    throw new Error(`The numeric file for ${record.title} could not be found`);
  return load();
}

export function loadRows(record) {
  if (!values.has(record.id)) {
    const load = async () => {
      const response = await fetch(await datasetUrl(record));
      if (!response.ok)
        throw new Error(
          `Could not load ${record.title} (HTTP ${response.status})`,
        );
      const input =
        record.storage.format === "csv"
          ? await response.text()
          : await response.arrayBuffer();
      return parseNumeric(record, input);
    };
    values.set(
      record.id,
      load().catch((error) => {
        values.delete(record.id);
        throw error;
      }),
    );
  }
  return values.get(record.id);
}
