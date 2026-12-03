export const collectionPaths = {
  "registry/categories.json": "categories",
  "registry/species.json": "species",
  "registry/families.json": "families",
  "registry/quantities.json": "quantities",
  "registry/properties.json": "properties",
  "media/": "media",
  "datasets/": "datasets",
  "parametrizations/": "models",
  "references/": "references",
};

export function assembleCatalog(files) {
  const catalog = Object.fromEntries(
    Object.values(collectionPaths).map((name) => [name, []]),
  );
  const sources = {};
  for (const [file, entries] of Object.entries(files).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const path = Object.keys(collectionPaths).find((key) =>
      key.endsWith("/")
        ? file.startsWith(key) && !file.slice(key.length).includes("/")
        : file === key,
    );
    if (!path) continue;
    if (!Array.isArray(entries))
      throw new Error(`${file}: expected a JSON array`);
    const collection = collectionPaths[path];
    catalog[collection].push(...entries);
    (sources[collection] ??= []).push(...entries.map(() => file));
  }
  return { catalog, sources };
}

export function indexCatalog(catalog) {
  return Object.fromEntries(
    Object.entries(catalog).map(([name, records]) => [
      name,
      new Map(records.map((record) => [record.id, record])),
    ]),
  );
}
