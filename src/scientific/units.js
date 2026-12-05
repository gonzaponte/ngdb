import { createUnit, unit } from "mathjs";

createUnit("Td", "1e-21 V m^2");
createUnit("fraction", {});
createUnit("percentFraction", "0.01 fraction");
createUnit("ppm", "1e-6 fraction");
createUnit("photoelectron", {});
createUnit("reducedPhotonYield", "1e-21 m^2");

export function assertUnit(name) {
  if (!name || unit(name).value !== null) {
    throw new Error(
      `Invalid unit ${name}; use fraction for dimensionless quantities`,
    );
  }
}

export function compatibleUnits(from, to) {
  return unit(from).equalBase(unit(to));
}

export function convert(value, from, to) {
  if (!Number.isFinite(value)) throw new Error("Expected a finite quantity");
  if (from === to) return value;
  return unit(value, from).toNumber(to);
}

export function convertDifference(value, from, to) {
  return convert(value, from, to) - convert(0, from, to);
}

export function unitLabel(name) {
  return (
    {
      fraction: "1",
      percentFraction: "%",
      photoelectron: "p.e.",
      reducedPhotonYield: "10⁻¹⁷ cm²",
      degC: "°C",
      degF: "°F",
    }[name] ?? name
  );
}
