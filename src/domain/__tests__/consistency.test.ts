import { planStatus, streaks, weekStartKey } from '../consistency';

const set = (...days: string[]) => new Set(days);

describe('weekStartKey', () => {
  it('returns the Monday of the week', () => {
    expect(weekStartKey('2026-12-11')).toBe('2026-12-07'); // Friday
    expect(weekStartKey('2026-12-07')).toBe('2026-12-07'); // Monday
    expect(weekStartKey('2026-12-13')).toBe('2026-12-07'); // Sunday
  });
  it('crosses month and year boundaries', () => {
    expect(weekStartKey('2027-01-03')).toBe('2026-12-28');
    expect(weekStartKey('2026-03-01')).toBe('2026-02-23');
  });
});

describe('streaks', () => {
  const today = '2026-12-11'; // Friday, week of 2026-12-07

  it('is 0/0 for no trained days', () => {
    expect(streaks(new Set(), 3, today)).toEqual({ current: 0, best: 0 });
  });

  it('counts consecutive met weeks with goal 1', () => {
    // weeks of 11-23, 11-30, and current 12-07 (met)
    const days = set('2026-11-24', '2026-12-02', '2026-12-08');
    expect(streaks(days, 1, today)).toEqual({ current: 3, best: 3 });
  });

  it('works with goal 7', () => {
    const week = (m: string) =>
      [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const d = new Date(Date.UTC(2026, 10, 23 + i + (m === 'b' ? 7 : 0)));
        return d.toISOString().slice(0, 10);
      });
    const days = new Set([...week('a'), ...week('b')]);
    expect(streaks(days, 7, today)).toEqual({ current: 2, best: 2 });
    days.delete('2026-12-01');
    expect(streaks(days, 7, today)).toEqual({ current: 0, best: 1 });
  });

  it('a gap breaks the run and best keeps the longest', () => {
    // met: 11-02, 11-09, 11-16 ; gap 11-23 ; met 11-30
    const days = set('2026-11-02', '2026-11-10', '2026-11-17', '2026-12-01');
    expect(streaks(days, 1, '2026-12-04')).toEqual({ current: 1, best: 3 });
  });

  it('a partial current week does not break the streak', () => {
    const days = set('2026-11-24', '2026-12-01'); // two past met weeks, goal 2 -> need 2 days
    const goal2 = set('2026-11-23', '2026-11-24', '2026-11-30', '2026-12-01', '2026-12-07');
    expect(streaks(goal2, 2, today)).toEqual({ current: 2, best: 2 });
    expect(streaks(days, 1, today)).toEqual({ current: 2, best: 2 });
  });

  it('a met current week adds one', () => {
    const goal2 = set(
      '2026-11-23',
      '2026-11-24',
      '2026-11-30',
      '2026-12-01',
      '2026-12-07',
      '2026-12-09',
    );
    expect(streaks(goal2, 2, today)).toEqual({ current: 3, best: 3 });
  });

  it('a missed last week gives current 0 even if this week is partial', () => {
    const days = set('2026-11-24', '2026-12-08');
    expect(streaks(days, 2, today)).toEqual({ current: 0, best: 0 });
  });

  it('handles the year boundary week (Mon 29 Dec - Sun 4 Jan)', () => {
    const days = set('2026-12-22', '2026-12-30', '2027-01-03', '2027-01-06');
    // weeks: 12-21 met, 12-28 met (30 Dec + 3 Jan are same week with goal 1), 01-04 met
    expect(streaks(days, 1, '2027-01-07')).toEqual({ current: 3, best: 3 });
    const two = set('2026-12-30', '2027-01-03');
    expect(streaks(two, 2, '2027-01-07')).toEqual({ current: 1, best: 1 });
  });

  it('ignores trained days after today', () => {
    const days = set('2026-12-01', '2026-12-20', '2026-12-27');
    expect(streaks(days, 1, today)).toEqual({ current: 1, best: 1 });
  });

  it('best is never below current', () => {
    const days = set('2026-12-01', '2026-12-08');
    const r = streaks(days, 1, today);
    expect(r.best).toBeGreaterThanOrEqual(r.current);
  });
});

describe('planStatus', () => {
  const today = '2026-12-11';
  const base = { today, stored: null, fulfilled: false } as const;

  it('pending today and future when nothing happened', () => {
    expect(planStatus({ ...base, day: today })).toBe('pending');
    expect(planStatus({ ...base, day: '2026-12-15' })).toBe('pending');
  });
  it('missed in the past when nothing happened', () => {
    expect(planStatus({ ...base, day: '2026-12-10' })).toBe('missed');
  });
  it('done when fulfilled, any day', () => {
    expect(planStatus({ ...base, day: today, fulfilled: true })).toBe('done');
    expect(planStatus({ ...base, day: '2026-12-01', fulfilled: true })).toBe('done');
  });
  it('done when stored done, including past days', () => {
    expect(planStatus({ ...base, day: '2026-12-01', stored: 'done' })).toBe('done');
    expect(planStatus({ ...base, day: today, stored: 'done' })).toBe('done');
  });
  it('skipped when stored skipped', () => {
    expect(planStatus({ ...base, day: today, stored: 'skipped' })).toBe('skipped');
    expect(planStatus({ ...base, day: '2026-12-01', stored: 'skipped' })).toBe('skipped');
  });
  it('skipped then fulfilled is done', () => {
    expect(planStatus({ day: today, today, stored: 'skipped', fulfilled: true })).toBe('done');
  });
});
