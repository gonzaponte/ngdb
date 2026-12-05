import { convert } from "./units.js";

const convertible = new Set(["mass-fraction", "mole-fraction"]);
export const fractionTolerance = 1e-6;

export function resolveComposition(composition, values = {}) {
  const fraction = composition.basis.endsWith("-fraction");
  const proportions = composition.constituents.map(
    ({ species, value, variable, balance }) => {
      const magnitude = balance ? 0 : variable ? values[variable] : value;
      if (!Number.isFinite(magnitude) || magnitude < 0) {
        throw new Error(`Invalid or missing composition value for ${species}`);
      }
      return {
        species,
        value: fraction
          ? convert(magnitude, composition.unit, "fraction")
          : magnitude,
      };
    },
  );
  const sum = proportions.reduce((total, item) => total + item.value, 0);
  if (fraction) {
    const balanceIndex = composition.constituents.findIndex(
      (item) => item.balance,
    );
    if (
      (balanceIndex < 0 && Math.abs(sum - 1) > fractionTolerance) ||
      sum - 1 > fractionTolerance
    ) {
      throw new Error("Composition fractions must sum to one");
    }
    if (balanceIndex >= 0)
      proportions[balanceIndex].value = Math.max(0, 1 - sum);
  }
  return {
    basis: composition.basis,
    unit: fraction ? "fraction" : composition.unit,
    constituents: proportions,
  };
}

export function changeFractionBasis(normalized, target, molarMasses) {
  if (normalized.basis === target) return normalized;
  if (
    !convertible.has(normalized.basis) ||
    !convertible.has(target) ||
    normalized.unit !== "fraction"
  ) {
    throw new Error(
      "Only mole and mass fractions can be interconverted from molar masses",
    );
  }
  const weights = normalized.constituents.map(({ species, value }) => {
    const mass = molarMasses.get(species);
    if (!Number.isFinite(mass) || mass <= 0)
      throw new Error(`A positive molar mass is required for ${species}`);
    return {
      species,
      value: target === "mass-fraction" ? value * mass : value / mass,
    };
  });
  const sum = weights.reduce((total, item) => total + item.value, 0);
  if (!Number.isFinite(sum) || sum <= 0)
    throw new Error("Converted fractions must have a positive sum");
  return {
    basis: target,
    unit: "fraction",
    constituents: weights.map(({ species, value }) => ({
      species,
      value: value / sum,
    })),
  };
}
