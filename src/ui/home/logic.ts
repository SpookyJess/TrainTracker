// Pure helpers of Inicio: the "Hoy toca" card's buttons and the "Esta semana" header and rack.
import type { CalendarDay, PlanView, TrainedDay } from '../../services';
import { dayStateParts } from '../history/logic';
import { t, tCount } from '../strings';

/** The "Hoy toca" card's main button, if any, and its text actions, in order. */
export interface TodayPlanButtons {
  primary: 'start' | 'log' | null;
  secondary: ('done' | 'skip')[];
}

/**
 * A routine plan: "Empezar entreno" (when the routine still exists), "Ya lo hice" and "Hoy no".
 * A sport plan: "Apuntar" (logging the sport fulfils it) and "Hoy no".
 */
export function todayPlanButtons(plan: PlanView): TodayPlanButtons {
  if (plan.kind === 'sport') return { primary: 'log', secondary: ['skip'] };
  return { primary: plan.routineId !== null ? 'start' : null, secondary: ['done', 'skip'] };
}

/** The "Hoy toca" card shows a pending plan unless a workout is in progress or it was skipped. */
export function showsTodayPlan(
  plan: PlanView | null | undefined,
  workoutInProgress: boolean,
  dismissedId: number | null,
): plan is PlanView {
  return !!plan && plan.status === 'pending' && !workoutInProgress && plan.id !== dismissedId;
}

/** "2 de 3": trained days this week of the weekly goal. */
export function weekProgressText(days: number, goal: number): string {
  return t('home.weekProgress', { days, goal });
}

/** "Racha: 5 semanas" ("1 semana"); null with no current streak. */
export function streakText(current: number): string | null {
  return current >= 1 ? t('home.streak', { weeks: tCount('count.weeks', current) }) : null;
}

/** A week rack day as a calendar day, so it takes the same look (see dayLook). */
export function rackCalendarDay(d: TrainedDay | undefined): CalendarDay | undefined {
  if (!d) return undefined;
  return { gym: d.gym, gymFamily: d.family, activity: d.activity, plan: d.plan };
}

/** Screen reader label of a rack day: "Martes 9, hoy, entrenado: pierna, con actividad". */
export function rackDayLabel(name: string, d: CalendarDay | undefined, isToday: boolean): string {
  return [name, ...dayStateParts(d, isToday)].join(', ');
}
