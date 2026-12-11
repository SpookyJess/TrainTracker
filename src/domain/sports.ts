export const SPORTS = [
  'football',
  'padel',
  'tennis',
  'basketball',
  'volleyball',
  'boxing',
  'martial_arts',
  'running',
  'cycling',
  'swimming',
  'hiking',
  'climbing',
  'yoga',
] as const;

export type SportKey = (typeof SPORTS)[number];

export type SportRef = { sport: SportKey | 'custom'; customName: string | null };

/** Trim and collapse inner whitespace, keeping case and accents (for display and storage). */
export function cleanSportName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Comparison key: clean, lowercase, accents stripped. */
export function normalizeSportName(name: string): string {
  return cleanSportName(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function sameSport(a: SportRef, b: SportRef): boolean {
  if (a.sport !== b.sport) return false;
  if (a.sport !== 'custom') return true;
  return normalizeSportName(a.customName ?? '') === normalizeSportName(b.customName ?? '');
}
