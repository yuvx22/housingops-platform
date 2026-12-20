// Normalization primitives (Sprint 22, Section 7). Deliberately narrow --
// only transformations that are SAFE and unambiguous belong here (trimming
// whitespace, case-folding a stable key for comparison, coercing Excel's
// numeric/string representations). Anything that requires judgment about
// whether two DIFFERENT-looking values mean the same real-world thing (is
// "Bedroom A" the same space as "Bed Space A"?) is explicitly NOT
// normalization -- it stays an AMBIGUITY finding (see detectLabelAmbiguity
// below) unless a Terminology/alias row in the workbook itself establishes
// the relationship.

export function normalizeKey(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

export function normalizeDisplayText(raw: unknown): string {
  return String(raw ?? "").trim();
}

export function isBlank(raw: unknown): boolean {
  return raw === undefined || raw === null || String(raw).trim() === "";
}

// Excel represents "3" as either a number or a text-formatted string
// depending on the cell's format -- both are valid, safe-to-normalize
// representations of the same integer. A non-numeric string is NOT
// silently coerced (returns undefined so the caller can raise a real
// validation error instead of guessing).
export function coerceInteger(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.trunc(raw);
  const text = String(raw).trim();
  if (!/^-?\d+$/.test(text)) return undefined;
  return Number.parseInt(text, 10);
}

// Excel booleans may arrive as an actual boolean, or as the text "TRUE"/
// "FALSE"/"true"/"false"/"yes"/"no" depending on how the cell was typed --
// all safe, unambiguous representations of the same two values.
export function coerceBoolean(raw: unknown): boolean | undefined {
  if (typeof raw === "boolean") return raw;
  const text = String(raw ?? "").trim().toLowerCase();
  if (["true", "yes", "1"].includes(text)) return true;
  if (["false", "no", "0"].includes(text)) return false;
  return undefined;
}

export function splitAliases(raw: unknown): string[] {
  if (isBlank(raw)) return [];
  return String(raw)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

// Levenshtein edit distance -- used only to flag two DIFFERENT labels as
// worth a human's attention (AMBIGUITY), never to auto-merge them. A small
// distance relative to length suggests a possible typo/duplicate-in-
// disguise ("Bedroom A" vs "Bedroon A"); a genuinely different label like
// "Bed Space A" is far enough in edit distance that it is NOT flagged here
// at all -- that kind of institution-specific rename is exactly what the
// Terminology/alias mechanism exists for, and must be declared explicitly,
// never inferred from string similarity.
export function levenshteinDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const table: number[][] = Array.from({ length: rows }, (_, i) => [i, ...Array(cols - 1).fill(0)]);
  for (let j = 0; j < cols; j += 1) table[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      table[i][j] = Math.min(table[i - 1][j] + 1, table[i][j - 1] + 1, table[i - 1][j - 1] + cost);
    }
  }
  return table[rows - 1][cols - 1];
}

// Two labels are "suspiciously close" (worth an AMBIGUITY finding) when
// they're near-identical but not exactly equal -- a likely typo, not a
// deliberate rename. Bounded relative to label length so short labels
// don't trigger on every 1-character difference.
export function isSuspiciouslySimilar(a: string, b: string): boolean {
  const normalizedA = a.trim().toLowerCase();
  const normalizedB = b.trim().toLowerCase();
  if (normalizedA === normalizedB) return false;

  // "Bedroom A" vs "Bedroom B" (same length, only the final character
  // differs) is the standard way to name sibling spaces -- A/B/C, 1/2/3 --
  // not a likely typo, so it's excluded even though its edit distance is 1.
  // A typo like "Bedroon A" vs "Bedroom A" differs somewhere OTHER than the
  // final character and still gets flagged below.
  if (
    normalizedA.length === normalizedB.length &&
    normalizedA.length > 0 &&
    normalizedA.slice(0, -1) === normalizedB.slice(0, -1)
  ) {
    return false;
  }

  const distance = levenshteinDistance(normalizedA, normalizedB);
  const maxLength = Math.max(normalizedA.length, normalizedB.length);
  if (maxLength === 0) return false;
  return distance > 0 && distance <= Math.max(1, Math.floor(maxLength * 0.2));
}
