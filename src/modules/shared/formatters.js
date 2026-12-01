import { farmDateLabel } from "@/lib/farmDate.js";
export const formatDateLabel = value => farmDateLabel(value);
export const formatShortDate = value => farmDateLabel(value, { year: undefined });

export const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const normalizeOptionalValue = (value) => {
  if (value == null) return null;
  return value === "__none__" || value === "" ? null : value;
};
