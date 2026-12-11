import {
  compareMonths,
  gymShare,
  monthCount,
  monthGrid,
  monthTitle,
  sessionDay,
  sessionName,
  sessionSubtitle,
  shiftMonth,
  summaryColumns,
} from '../history/logic';

describe('history helpers', () => {
  it('lays out December 2026 from Monday, with blanks before the 1st and after the 31st', () => {
    const weeks = monthGrid({ year: 2026, month: 12 });
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([null, 1, 2, 3, 4, 5, 6]); // 1 December 2026 is a Tuesday
    expect(weeks[4]).toEqual([28, 29, 30, 31, null, null, null]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('starts a month on a Sunday in the last column and handles leap Februaries', () => {
    const nov = monthGrid({ year: 2026, month: 11 }); // 1 November 2026 is a Sunday
    expect(nov[0]).toEqual([null, null, null, null, null, null, 1]);
    expect(nov).toHaveLength(6);
    const feb = monthGrid({ year: 2027, month: 2 }); // Monday 1, 28 days: exactly 4 weeks
    expect(feb).toHaveLength(4);
    expect(feb[0][0]).toBe(1);
    expect(
      monthGrid({ year: 2028, month: 2 })
        .flat()
        .filter((d) => d !== null),
    ).toHaveLength(29);
  });

  it('moves between months across years', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(compareMonths({ year: 2026, month: 12 }, { year: 2027, month: 1 })).toBe(-1);
    expect(compareMonths({ year: 2026, month: 12 }, { year: 2026, month: 12 })).toBe(0);
  });

  it('formats the month title and the count', () => {
    expect(monthTitle({ year: 2026, month: 12 })).toBe('Diciembre 2026');
    expect(monthCount(5, 12)).toBe('5 entrenos en diciembre');
    expect(monthCount(1, 1)).toBe('1 entreno en enero');
    expect(monthCount(0, 2)).toBe('0 entrenos en febrero');
  });

  it('formats a session row in local time and leaves out unknown minutes', () => {
    const s = {
      id: 1,
      name: null,
      startedAt: new Date(2026, 11, 9, 23, 30).toISOString(),
      durationMin: 58,
      exerciseCount: 6,
      family: 'push' as const,
    };
    expect(sessionSubtitle(s)).toBe('Mié 9, 58 min, 6 ejercicios');
    expect(sessionSubtitle({ ...s, durationMin: null, exerciseCount: 1 })).toBe(
      'Mié 9, 1 ejercicio',
    );
    expect(sessionDay(s)).toBe(9);
    expect(sessionName(null)).toBe('Entreno libre');
    expect(sessionName('Pierna')).toBe('Pierna');
  });
});

describe('summary helpers', () => {
  const c = {
    week: { days: 2, goal: 3, minutes: 130 },
    month: { days: 9, minutes: 665, gymMinutes: 420, otherMinutes: 245 },
    year: { days: 41, minutes: 3120 },
    streak: { current: 5, best: 8 },
  };

  it('formats the three columns', () => {
    expect(summaryColumns(c).map((x) => [x.days, x.time])).toEqual([
      ['2 de 3', '2 h 10 min'],
      ['9', '11 h 5 min'],
      ['41', '52 h'],
    ]);
  });

  it('computes the gym share, null without time', () => {
    expect(gymShare(c.month)).toBeCloseTo(420 / 665);
    expect(gymShare({ days: 0, minutes: 0, gymMinutes: 0, otherMinutes: 0 })).toBeNull();
  });
});
