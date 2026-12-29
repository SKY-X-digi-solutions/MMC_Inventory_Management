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

export function downloadSafeCsv(fileName: string, headers: string[], rows: unknown[][]): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const csv = buildSafeCsvContent(headers, rows);
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.toLowerCase().endsWith(".csv") ? fileName : `${fileName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

