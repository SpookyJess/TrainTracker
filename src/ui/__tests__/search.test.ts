import { filterBySearch, matchesSearch, normalizeSearchText } from '../search';

describe('in-memory name search', () => {
  it('normalises like the database name_search', () => {
    expect(normalizeSearchText('  Préss   BANCA\tInclinado ')).toBe('press banca inclinado');
    expect(normalizeSearchText('Elevación de gemelos')).toBe('elevacion de gemelos');
    expect(normalizeSearchText('Ñandú')).toBe('nandu');
  });

  it('matches every word, ignoring accents, case and order', () => {
    expect(matchesSearch('Press banca inclinado', 'INCLI banca')).toBe(true);
    expect(matchesSearch('Elevación lateral', 'elevacion')).toBe(true);
    expect(matchesSearch('Elevacion lateral', 'elevación')).toBe(true);
    expect(matchesSearch('Press banca', 'press militar')).toBe(false);
  });

  it('treats a blank query as matching everything', () => {
    expect(matchesSearch('Sentadilla', '')).toBe(true);
    expect(matchesSearch('Sentadilla', '   ')).toBe(true);
  });

  it('does not treat search text as a pattern', () => {
    expect(matchesSearch('Remo 100%', '%')).toBe(true);
    expect(matchesSearch('Remo con barra', '.*')).toBe(false);
    expect(matchesSearch('Remo con barra', 'r_mo')).toBe(false);
  });

  it('filters a list in its original order', () => {
    const rows = [
      { name: 'Curl de bíceps', en: 'Biceps curl' },
      { name: 'Press banca', en: 'Bench press' },
      { name: 'Press militar', en: 'Overhead press' },
    ];
    const text = (r: (typeof rows)[number]) => `${r.name} ${r.en}`;
    expect(filterBySearch(rows, 'press', text).map((r) => r.name)).toEqual([
      'Press banca',
      'Press militar',
    ]);
    expect(filterBySearch(rows, 'biceps', text)).toEqual([rows[0]]);
    expect(filterBySearch(rows, 'bench', text)).toEqual([rows[1]]);
    expect(filterBySearch(rows, '', text)).toBe(rows);
    expect(filterBySearch(rows, 'zzz', text)).toEqual([]);
  });
});
