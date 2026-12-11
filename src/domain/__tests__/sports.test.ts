import { SPORTS, normalizeSportName, cleanSportName, sameSport } from '../sports';

describe('sports', () => {
  it('lists the fixed sports in order, without custom', () => {
    expect(SPORTS).toEqual([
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
    ]);
  });

  it('normalizes names to one comparison key', () => {
    const key = normalizeSportName('surf');
    expect(normalizeSportName(' Surf ')).toBe(key);
    expect(normalizeSportName('SÚRF')).toBe(key);
    expect(normalizeSportName('Mountain   Bike')).toBe('mountain bike');
  });

  it('cleans a display name without changing case', () => {
    expect(cleanSportName('  Mountain   Bike ')).toBe('Mountain Bike');
  });

  it('compares fixed sports by key', () => {
    expect(
      sameSport({ sport: 'padel', customName: null }, { sport: 'padel', customName: null }),
    ).toBe(true);
    expect(
      sameSport({ sport: 'padel', customName: null }, { sport: 'tennis', customName: null }),
    ).toBe(false);
  });

  it('compares custom sports by normalized name', () => {
    expect(
      sameSport({ sport: 'custom', customName: ' Surf ' }, { sport: 'custom', customName: 'SÚRF' }),
    ).toBe(true);
    expect(
      sameSport({ sport: 'custom', customName: 'Surf' }, { sport: 'custom', customName: 'Skate' }),
    ).toBe(false);
    expect(
      sameSport({ sport: 'custom', customName: 'padel' }, { sport: 'padel', customName: null }),
    ).toBe(false);
  });
});
