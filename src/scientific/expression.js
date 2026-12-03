const operators = new Map([
  ["+", [2, (a, b) => a + b]],
  ["-", [2, (a, b) => a - b]],
  ["*", [2, (a, b) => a * b]],
  ["/", [2, (a, b) => a / b]],
  ["^", [2, (a, b) => a ** b]],
  ["neg", [1, (a) => -a]],
  ["exp", [1, Math.exp]],
  ["log", [1, Math.log]],
  ["log10", [1, Math.log10]],
  ["sqrt", [1, Math.sqrt]],
  ["abs", [1, Math.abs]],
]);

export function compileExpression(expression, symbols) {
  const allowed = new Set(symbols);
  let count = 0;
  function compile(node, depth) {
    if (++count > 2048 || depth > 64)
      throw new Error("Expression is too complex");
    if (Number.isFinite(node)) return () => node;
    if (typeof node === "string" && allowed.has(node)) {
      return (scope) => {
        if (!Object.hasOwn(scope, node) || !Number.isFinite(scope[node])) {
          throw new Error(`Missing or invalid symbol ${node}`);
        }
        return scope[node];
      };
    }
    const operator = operators.get(node?.op);
    if (
      !operator ||
      !Array.isArray(node.args) ||
      node.args.length !== operator[0]
    ) {
      throw new Error(
        `Unknown symbol or malformed operation: ${String(node?.op ?? node)}`,
      );
    }
    const args = node.args.map((arg) => compile(arg, depth + 1));
    return (scope) => {
      const inputs = args.map((fn) => fn(scope));
      if (!inputs.every(Number.isFinite)) return NaN;
      const result = operator[1](...inputs);
      return Number.isFinite(result) ? result : NaN;
    };
  }
  return compile(expression, 0);
}

export function modelEvaluator(model, overrides = {}) {
  const parameters = Object.fromEntries(
    model.parameters.map((item) => [item.id, item.value]),
  );
  for (const [id, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(parameters, id) || !Number.isFinite(value))
      throw new Error(`Invalid parameter override: ${id}`);
    parameters[id] = value;
  }
  const names = model.variables.map((item) => item.id);
  const evaluate = compileExpression(model.expression, [
    ...names,
    ...Object.keys(parameters),
  ]);
  return (input) => {
    const values = Object.fromEntries(names.map((name) => [name, input[name]]));
    const domain = names.map((name) => {
      const bound = model.validity?.[name];
      if (!bound) return "unknown";
      return values[name] < bound.min || values[name] > bound.max
        ? "extrapolated"
        : "valid";
    });
    const value = evaluate({ ...parameters, ...values });
    return {
      value: Number.isFinite(value) ? value : null,
      status: domain.includes("extrapolated")
        ? "extrapolated"
        : domain.includes("unknown")
          ? "unknown"
          : "valid",
    };
  };
}

export function modelExpression(model, format) {
  if (!["latex", "javascript", "python", "cpp"].includes(format))
    throw new Error("Unknown expression format");
  compileExpression(
    model.expression,
    [...model.variables, ...model.parameters].map(({ id }) => id),
  );
  const symbol = (name) =>
    format === "latex" ? `\\mathrm{${name}}` : `v_${name}`;
  function print(node) {
    if (typeof node === "string") return symbol(node);
    if (typeof node === "number") {
      const [mantissa, exponent] = String(node).split("e");
      return format === "latex" && exponent
        ? `${mantissa}\\times 10^{${Number(exponent)}}`
        : format === "cpp" && !/[.e]/.test(String(node))
          ? `${node}.0`
          : String(node);
    }
    const [a, b] = node.args.map(print);
    if (node.op === "neg") return `(-(${a}))`;
    if (format === "latex") {
      if (node.op === "/") return `\\frac{${a}}{${b}}`;
      if (node.op === "^") return `\\left(${a}\\right)^{${b}}`;
      if (node.op === "sqrt") return `\\sqrt{${a}}`;
      if (node.op === "abs") return `\\left|${a}\\right|`;
      if (b)
        return `\\left(${a} ${node.op === "*" ? "\\cdot" : node.op} ${b}\\right)`;
      const names = { log: "\\ln", log10: "\\log_{10}", exp: "\\exp" };
      return `${names[node.op]}\\left(${a}\\right)`;
    }
    if (node.op === "^")
      return format === "cpp" ? `std::pow(${a}, ${b})` : `((${a}) ** (${b}))`;
    if (b) return `((${a}) ${node.op} (${b}))`;
    if (format === "python" && node.op === "abs") return `abs(${a})`;
    return `${{ cpp: "std::", python: "math.", javascript: "Math." }[format]}${node.op}(${a})`;
  }
  const expression = print(model.expression);
  if (format === "latex") return expression;
  const args = model.variables.map(({ id }) => symbol(id));
  if (format === "python") {
    const params = model.parameters
      .map(({ id, value }) => `    ${symbol(id)} = ${value}\n`)
      .join("");
    return `import math\n\ndef evaluate(${args.join(", ")}):\n${params}    return ${expression}\n`;
  }
  if (format === "cpp") {
    const params = model.parameters
      .map(({ id, value }) => `  const double ${symbol(id)} = ${value};\n`)
      .join("");
    return `#include <cmath>\n\ndouble evaluate(${args.map((name) => `double ${name}`).join(", ")}) {\n${params}  return ${expression};\n}\n`;
  }
  const params = model.parameters
    .map(({ id, value }) => `  const ${symbol(id)} = ${value};\n`)
    .join("");
  return `export function evaluate(${args.join(", ")}) {\n${params}  return ${expression};\n}\n`;
}
