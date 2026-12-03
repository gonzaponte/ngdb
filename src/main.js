import "./styles/main.css";
import { catalog, index } from "./catalog-data.js";
import { el, link } from "./components/dom.js";
import { titleBlock } from "./components/records.js";
import { mountWorkbench } from "./comparison/workbench.js";
import {
  home,
  mediaIndex,
  mediumPage,
  propertyIndex,
  propertyPage,
} from "./pages/catalog.js";
import { datasetPage, modelPage, referencePage } from "./pages/record.js";
import { disposePlots } from "./visualization/plotly.js";

const content = document.querySelector("main");
const navigation = document.querySelectorAll("nav a");
let lastRoute;

function comparePage(params) {
  const workspace = el("div", { class: "comparison-page" });
  mountWorkbench(workspace, {
    candidates: [...catalog.datasets, ...catalog.models].filter(
      (record) => record.variables.length,
    ),
    params,
  });
  return [
    titleBlock(
      "Workspace",
      "Compare datasets and models",
      "Select records that share an independent variable. Review conditions and units before interpreting plotted differences.",
    ),
    workspace,
  ];
}

function route() {
  const hash = location.hash.slice(1);
  if (hash === "main") return;
  const [path, query] = (hash || "/").split("?");
  const [, page, id, extra] = path.split("/");
  const params = new URLSearchParams(query);
  let nodes;
  if (!extra) {
    if (!page) nodes = home();
    else if (page === "media")
      nodes = !id
        ? mediaIndex()
        : index.media.has(id) && mediumPage(index.media.get(id), params);
    else if (page === "properties")
      nodes = !id
        ? propertyIndex(params)
        : index.properties.has(id) &&
          propertyPage(index.properties.get(id), params);
    else if (page === "datasets" && index.datasets.has(id))
      nodes = datasetPage(index.datasets.get(id), params);
    else if (page === "models" && index.models.has(id))
      nodes = modelPage(index.models.get(id), params);
    else if (page === "references" && index.references.has(id))
      nodes = referencePage(index.references.get(id));
    else if (page === "compare" && !id) nodes = comparePage(params);
  }
  nodes ||= [
    titleBlock(
      "Catalog",
      "Page not found",
      "This record may have moved or been removed.",
    ),
    link("Return to the catalog", "#/"),
  ];
  disposePlots(content);
  content.replaceChildren(
    ...nodes.flat().filter((node) => node instanceof Node),
  );
  document.title = `${content.querySelector("h1")?.textContent ?? "Noble Gas Database"} | NGDB`;
  for (const anchor of navigation) {
    if (anchor.getAttribute("href") === `#/${page}`)
      anchor.setAttribute("aria-current", "page");
    else anchor.removeAttribute("aria-current");
  }
  if (lastRoute !== undefined && lastRoute !== path) {
    window.scrollTo(0, 0);
    content.focus({ preventScroll: true });
  }
  lastRoute = path;
}

window.addEventListener("hashchange", route);
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  content.focus();
});
route();
