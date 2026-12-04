/**
 * Safely parses DD/MM/YYYY (e.g. '20/11/2026'), YYYY-MM-DD, or Excel serial dates into YYYY-MM-DD.
 */
export function normalizeToIsoDate(raw: unknown, fallbackToday = true): string {
  const today = new Date().toISOString().split("T")[0];
  if (raw === null || raw === undefined || raw === "") {
    return fallbackToday ? today : "";
  }

  if (typeof raw === "number" && Number.isFinite(raw) && raw > 25569) {
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    return new Date(utcMs).toISOString().split("T")[0];
  }

  const text = String(raw).trim();
  const dmyMatch = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (dmyMatch) {
    const [, dd, mm, yyyy] = dmyMatch;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  const ymdMatch = text.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  if (ymdMatch) {
    const [, yyyy, mm, dd] = ymdMatch;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  return fallbackToday ? today : "";
}

