// In-memory name search for lists already loaded (e.g. Récords). Same normalisation as the
// database's name_search: case, accents and extra spaces are ignored.

/** Lowercase, without diacritics, single spaces, trimmed ("  Préss  BANCA " -> "press banca"). */
export function normalizeSearchText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Whether every word of `query` appears in `text` (in any order). A blank query matches. */
export function matchesSearch(text: string, query: string): boolean {
  const words = normalizeSearchText(query)
    .split(' ')
    .filter((w) => w.length > 0);
  if (words.length === 0) return true;
  const haystack = normalizeSearchText(text);
  return words.every((w) => haystack.includes(w));
}

/** The items whose text matches `query`, in their original order. */
export function filterBySearch<T>(items: T[], query: string, textOf: (item: T) => string): T[] {
  if (normalizeSearchText(query) === '') return items;
  return items.filter((item) => matchesSearch(textOf(item), query));
}
