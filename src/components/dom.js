export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on") && typeof value === "function")
      node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child !== null && child !== undefined && child !== false)
      node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export function link(text, to, cls) {
  return el("a", { href: to, class: cls }, text);
}

export function field(label, control) {
  return el("label", { class: "field" }, el("span", {}, label), control);
}

export function button(text, fn, cls) {
  return el("button", { type: "button", class: cls, onclick: fn }, text);
}

export function select(options, selected, attrs = {}) {
  const control = el(
    "select",
    attrs,
    options.map(([value, name]) =>
      el("option", { value, selected: value === selected }, name),
    ),
  );
  if (selected !== undefined) control.value = selected;
  return control;
}

export function download(name, data, mime) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const anchor = el("a", { href: url, download: name });
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function numeric(value) {
  return value == null
    ? "—"
    : new Intl.NumberFormat("en", {
        maximumSignificantDigits: 9,
        useGrouping: false,
      }).format(value);
}
