/**
 * Neutralizes spreadsheet formula injection before quoting CSV cells.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? "").replace(/"/g, '""');
  const firstChar = raw.charAt(0);
  const safe = ["=", "+", "-", "@", "\t", "\r"].includes(firstChar)
    ? `'${raw}`
    : raw;
  return `"${safe}"`;
}

export function buildSafeCsvContent(headers: string[], rows: unknown[][]): string {
  const headLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(","));
  return [headLine, ...bodyLines].join("\n");
}

