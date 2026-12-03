import { readdir, readFile } from "node:fs/promises";
import { assembleCatalog } from "../src/scientific/catalog.js";
import { validateCatalog } from "./validation/catalog.mjs";

const dataUrl = new URL("../data/", import.meta.url);

async function main() {
  const files = {};
  for (const folder of [
    "registry",
    "media",
    "datasets",
    "parametrizations",
    "references",
  ]) {
    for (const name of (await readdir(new URL(`${folder}/`, dataUrl))).sort()) {
      if (!name.endsWith(".json")) continue;
      const path = `${folder}/${name}`;
      try {
        files[path] = JSON.parse(
          await readFile(new URL(path, dataUrl), "utf8"),
        );
      } catch (error) {
        throw new Error(`${path}: ${error.message}`, { cause: error });
      }
    }
  }
  const { catalog, sources } = assembleCatalog(files);
  const { errors, warnings } = await validateCatalog(
    catalog,
    sources,
    ({ format, path }) =>
      readFile(new URL(path, dataUrl), format === "csv" ? "utf8" : undefined),
  );
  for (const warning of warnings) console.warn(`Warning: ${warning}`);
  for (const error of errors) console.error(`Error: ${error}`);
  if (errors.length) process.exitCode = 1;
  else
    console.log(
      `Validated ${catalog.media.length} media, ${catalog.datasets.length} datasets, and ${catalog.models.length} models.`,
    );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
