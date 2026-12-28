export function roundInr(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatInr(value: number): string {
  return roundInr(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Formats currency with explicit `+` for excess/positive and `-` for negative balances. */
export function formatSignedInr(value: number): string {
  const rounded = roundInr(value);
  if (rounded > 0) return `+₹${formatInr(rounded)}`;
  if (rounded < 0) return `-₹${formatInr(Math.abs(rounded))}`;
  return `₹${formatInr(0)}`;
}

export function parseNumericCell(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  const cleaned = String(raw ?? "")
    .replace(/\b(?:rs|inr)\.?\s*/gi, "")
    .replace(/[^0-9.-]/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? roundInr(parsed) : 0;
}

