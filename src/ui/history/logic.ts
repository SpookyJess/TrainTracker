// Pure helpers of the Historial tab (calendar grid, month navigation, session rows, day cells,
// the day sheet's plan actions).
import type {
  ActivityView,
  CalendarDay,
  Consistency,
  DayDetail,
  MovementFamily,
  PlanView,
  SessionSummary,
} from '../../services';
import { sportLabel } from '../activity/logic';
import { familyLabel, formatMinutes, metaText } from '../format';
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

/** How far ahead the calendar goes: up to 12 months after the current one. */
export const MAX_MONTHS_AHEAD = 12;

/** Whether the calendar can go on from `shown` (the current month is `current`). */
export function canGoForward(shown: YearMonth, current: YearMonth): boolean {
  return compareMonths(shown, shiftMonth(current, MAX_MONTHS_AHEAD)) < 0;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** The `YYYY-MM-DD` key of a day of a month. */
export function monthDayKey({ year, month }: YearMonth, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export type DayWhen = 'past' | 'today' | 'future';

/** Whether `day` is before, on or after `today` (both `YYYY-MM-DD`). */
export function dayWhen(day: string, today: string): DayWhen {
  return day < today ? 'past' : day === today ? 'today' : 'future';
}

/**
 * How a calendar day is drawn: a fill (a family's plate color, iron when the family is unknown,
 * or the white plate of activities), a small white dot (an activity on a gym day) and a ring
 * (a pending plan in its routine's family or ink for a sport; a missed plan in muted).
 */
export interface DayLook {
  fill: MovementFamily | 'iron' | 'white' | null;
  dot: boolean;
  ring: MovementFamily | 'ink' | 'muted' | null;
}

const PLAIN: DayLook = { fill: null, dot: false, ring: null };

/**
 * A trained day is filled (gym wins over an activity, which then shows as a dot); a plan marked
 * "Ya lo hice" without anything logged fills with the routine's family. Only an untrained day
 * shows its plan's ring; a skipped plan shows nothing.
 */
export function dayLook(d: CalendarDay | undefined): DayLook {
  if (!d) return PLAIN;
  if (d.gym) return { fill: d.gymFamily ?? 'iron', dot: d.activity, ring: null };
  if (d.activity) return { fill: 'white', dot: false, ring: null };
  switch (d.plan?.status) {
    case 'done':
      return { fill: d.plan.family ?? 'iron', dot: false, ring: null };
    case 'pending':
      return {
        fill: null,
        dot: false,
        ring: d.plan.kind === 'sport' ? 'ink' : (d.plan.family ?? 'ink'),
      };
    case 'missed':
      return { fill: null, dot: false, ring: 'muted' };
    default:
      return PLAIN;
  }
}

/**
 * What a screen reader says about a day after its date: "hoy", "entrenado: pierna", "con
 * actividad", "plan pendiente"... (the calendar and Inicio's week rack share it).
 */
export function dayStateParts(d: CalendarDay | undefined, isToday: boolean): string[] {
  const parts: string[] = [];
  if (isToday) parts.push(t('history.dayState.today'));
  const doneMark = d?.plan?.status === 'done' && !d.gym && !d.activity;
  if (d && (d.gym || d.activity || doneMark)) {
    const family = d.gym ? d.gymFamily : doneMark ? (d.plan?.family ?? null) : null;
    const trained = t('history.dayState.trained');
    parts.push(
      family ? t('common.withFamily', { text: trained, family: familyLabel(family) }) : trained,
    );
    if (d.activity) parts.push(t('history.dayState.activity'));
  }
  const status = d?.plan?.status;
  if (status === 'pending') parts.push(t('history.dayState.planned'));
  else if (status === 'missed') parts.push(t('history.dayState.missed'));
  else if (status === 'skipped') parts.push(t('history.dayState.skipped'));
  return parts;
}

/**
 * Screen reader label of a calendar day: "9 de diciembre, hoy, entrenado: pierna, con
 * actividad" or "12 de diciembre, plan pendiente".
 */
export function dayA11yLabel(
  ym: YearMonth,
  day: number,
  d: CalendarDay | undefined,
  isToday: boolean,
): string {
  return [t('history.day', { day, month: monthName(ym.month) }), ...dayStateParts(d, isToday)].join(
    ', ',
  );
}

/** What can be done from the day sheet with a day's plan (or lack of one). */
export type PlanAction =
  'plan' | 'log' | 'done' | 'skip' | 'undo' | 'change' | 'move' | 'remove' | 'copyRoutine';

/**
 * The day sheet's plan actions, main one first.
 * - No plan: "Planear" on today or a later day; nothing on a past day.
 * - A sport plan not done, today or past: "Apuntar" (logging the sport fulfils it).
 * - A routine plan not done, today or past: "Ya lo hice".
 * - A pending plan today or later: "Hoy no".
 * - A stored "Ya lo hice" / "Hoy no" that still decides the status: "Deshacer".
 * - Today or later: "Cambiar" and "Mover a otro día" (not once done), and "Quitar".
 * - A deleted routine kept as a copy: "Copiar rutina".
 */
export function planActions(plan: PlanView | null, day: string, today: string): PlanAction[] {
  const upcoming = day >= today;
  if (!plan) return upcoming ? ['plan'] : [];
  const out: PlanAction[] = [];
  const reached = day <= today;
  if (reached && plan.status !== 'done') out.push(plan.kind === 'sport' ? 'log' : 'done');
  if (upcoming && plan.status === 'pending') out.push('skip');
  if (plan.storedStatus !== null && plan.status === plan.storedStatus) out.push('undo');
  if (upcoming) {
    if (plan.status !== 'done') out.push('change', 'move');
    out.push('remove');
  }
  if (plan.canCopyRoutine) out.push('copyRoutine');
  return out;
}

/** "No entrenaste este día": a past day or today with nothing logged and no plan marked done. */
export function nothingTrained(detail: DayDetail, today: string): boolean {
  return (
    detail.day <= today &&
    detail.workouts.length === 0 &&
    detail.activities.length === 0 &&
    detail.plan?.status !== 'done'
  );
}

/** A plan's name: the sport, the routine, or "Rutina borrada" when the name was lost. */
export function planTitle(plan: PlanView): string {
  if (plan.kind === 'sport' && plan.sport) return sportLabel(plan.sport);
  return plan.title || t('plan.deletedRoutine');
}

/** "Pendiente, 6 ejercicios" / "No hecho, rutina borrada, 4 ejercicios". */
export function planSubtitle(plan: PlanView): string {
  const deleted = plan.kind === 'routine' && plan.routineId === null && plan.title !== '';
  return metaText([
    t(`plan.status.${plan.status}`),
    deleted ? t('plan.deletedRoutine') : null,
    plan.kind === 'routine' && plan.exerciseCount > 0
      ? tCount('count.exercises', plan.exerciseCount)
      : null,
  ]);
}

/** "45 min, con los de la oficina". */
export function activitySubtitle(a: ActivityView): string {
  return metaText([t('workout.minutes', { n: a.durationMin }), a.note]);
}

/** A free day can take a moved plan; past days are not offered and planned ones are taken. */
export type MoveCell = 'hidden' | 'taken' | 'free';

export function moveCell(key: string, today: string, d: CalendarDay | undefined): MoveCell {
  if (key < today) return 'hidden';
  return d?.plan ? 'taken' : 'free';
}

/** The message for a plan service error (a taken day, a past day, a routine that is gone). */
export function planErrorMessage(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  if (/already has a plan/.test(message)) return t('plan.error.taken');
  if (/^Routine \d+ not found/.test(message)) return t('plan.error.routineGone');
  if (e instanceof RangeError && /past/.test(message)) return t('plan.error.past');
  return message;
}

export interface SummaryColumn {
  key: 'week' | 'month' | 'year';
  title: string;
  days: string;
  time: string;
}

/** The Semana / Mes / Año columns of the summary table, already formatted. */
export function summaryColumns(c: Consistency): SummaryColumn[] {
  return [
    {
      key: 'week',
      title: t('summary.week'),
      days: t('summary.weekDays', { n: c.week.days, goal: c.week.goal }),
      time: formatMinutes(c.week.minutes),
    },
    {
      key: 'month',
      title: t('summary.month'),
      days: String(c.month.days),
      time: formatMinutes(c.month.minutes),
    },
    {
      key: 'year',
      title: t('summary.year'),
      days: String(c.year.days),
      time: formatMinutes(c.year.minutes),
    },
  ];
}

/** Share (0..1) of the month's time spent at the gym; null when the month has no time. */
export function gymShare(month: Consistency['month']): number | null {
  const total = month.gymMinutes + month.otherMinutes;
  return total > 0 ? month.gymMinutes / total : null;
}
