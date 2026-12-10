// Pure helpers of the Historial tab (calendar grid, month navigation, session rows).
import type { SessionSummary } from '../../services';
import { metaText } from '../format';
import { t, tCount, type StringKey } from '../strings';

/** A calendar month; `month` is 1-12. */
export interface YearMonth {
  year: number;
  month: number;
}

/** The month of a local date. */
export function monthOf(d: Date): YearMonth {
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

/** The month `delta` months after (or before, if negative) `ym`. */
export function shiftMonth(ym: YearMonth, delta: number): YearMonth {
  const d = new Date(ym.year, ym.month - 1 + delta, 1);
  return monthOf(d);
}

/** -1, 0 or 1 as `a` is before, the same as or after `b`. */
export function compareMonths(a: YearMonth, b: YearMonth): number {
  const diff = a.year * 12 + a.month - (b.year * 12 + b.month);
  return Math.sign(diff);
}

/**
 * The month as weeks of 7 cells, Monday first: day numbers, with null for the blanks before
 * the 1st and after the last day.
 */
export function monthGrid({ year, month }: YearMonth): (number | null)[][] {
  const lead = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const days = new Date(year, month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Month name in lower case ("diciembre"). */
export function monthName(month: number): string {
  return t(`date.month.${month - 1}` as StringKey);
}

/** "Diciembre 2026". */
export function monthTitle({ year, month }: YearMonth): string {
  const name = monthName(month);
  return t('history.monthTitle', {
    month: name.charAt(0).toUpperCase() + name.slice(1),
    year,
  });
}

/** "5 entrenos en diciembre". */
export function monthCount(n: number, month: number): string {
  return t('history.monthCount', {
    count: tCount('count.workouts', n),
    month: monthName(month),
  });
}

/** "Mié 9, 58 min, 6 ejercicios"; the minutes are left out when unknown. */
export function sessionSubtitle(s: SessionSummary): string {
  const d = new Date(s.startedAt);
  const parts = [
    t('history.sessionDay', {
      weekday: t(`date.weekdayAbbr.${d.getDay()}` as StringKey),
      day: d.getDate(),
    }),
  ];
  if (s.durationMin !== null) parts.push(t('workout.minutes', { n: s.durationMin }));
  parts.push(tCount('count.exercises', s.exerciseCount));
  return metaText(parts);
}

/** Routine name, or "Entreno libre" when there is none (free or deleted routine). */
export function sessionName(name: string | null): string {
  return name ?? t('workout.free');
}

/** Local day of the month a session started on. */
export function sessionDay(s: SessionSummary): number {
  return new Date(s.startedAt).getDate();
}
