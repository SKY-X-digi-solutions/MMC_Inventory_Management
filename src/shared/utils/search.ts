const normalizeAlphaNum = (val: string): string =>
  val.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Matches if every whitespace-separated query token appears in any provided field
 * (either raw substring match or punctuation-stripped alphanumeric match).
 */
export function matchesFlexibleQuery(
  query: string,
  ...fields: (string | number | undefined | null)[]
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const rawBlob = fields
    .filter((f) => f !== undefined && f !== null && f !== "")
    .map((f) => String(f).toLowerCase())
    .join(" ");

  if (!rawBlob) return false;
  const compactBlob = normalizeAlphaNum(rawBlob);
  const tokens = q.split(/\s+/).filter(Boolean);

  return tokens.every((tok) => {
    if (rawBlob.includes(tok)) return true;
    const compactTok = normalizeAlphaNum(tok);
    return compactTok.length > 0 && compactBlob.includes(compactTok);
  });
}
