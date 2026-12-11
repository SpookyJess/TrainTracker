import type { PlanView, TrainedDay } from '../../services';
import {
  rackCalendarDay,
  rackDayLabel,
  showsTodayPlan,
  streakText,
  todayPlanButtons,
  weekProgressText,
} from '../home/logic';

function plan(over: Partial<PlanView> = {}): PlanView {
  return {
    id: 1,
    day: '2026-12-11',
    status: 'pending',
    storedStatus: null,
    kind: 'routine',
    title: 'Pierna',
    family: 'legs',
    routineId: 4,
    sport: null,
    exerciseCount: 6,
    canCopyRoutine: false,
    ...over,
  };
}

describe('todayPlanButtons', () => {
  it('offers start, done and skip for a routine plan', () => {
    expect(todayPlanButtons(plan())).toEqual({ primary: 'start', secondary: ['done', 'skip'] });
  });

  it('has no start when the routine is gone', () => {
    expect(todayPlanButtons(plan({ routineId: null }))).toEqual({
      primary: null,
      secondary: ['done', 'skip'],
    });
  });

  it('offers log and skip (no separate done) for a sport plan', () => {
    const sport = plan({
      kind: 'sport',
      routineId: null,
      family: null,
      title: 'padel',
      sport: { sport: 'padel', customName: null },
    });
    expect(todayPlanButtons(sport)).toEqual({ primary: 'log', secondary: ['skip'] });
  });
});

describe('showsTodayPlan', () => {
  it('shows a pending plan with no workout in progress', () => {
    expect(showsTodayPlan(plan(), false, null)).toBe(true);
  });

  it('hides it without a plan, during a workout, once skipped here or when not pending', () => {
    expect(showsTodayPlan(null, false, null)).toBe(false);
    expect(showsTodayPlan(undefined, false, null)).toBe(false);
    expect(showsTodayPlan(plan(), true, null)).toBe(false);
    expect(showsTodayPlan(plan(), false, 1)).toBe(false);
    expect(showsTodayPlan(plan({ status: 'done' }), false, null)).toBe(false);
  });

  it('shows the plan again once it is pending and nothing is dismissed (undo skip)', () => {
    expect(showsTodayPlan(plan({ id: 1, status: 'skipped' }), false, null)).toBe(false);
    expect(showsTodayPlan(plan({ id: 1 }), false, null)).toBe(true);
  });

  it('shows a new plan after another one was dismissed', () => {
    expect(showsTodayPlan(plan({ id: 2 }), false, 1)).toBe(true);
  });
});

describe('week header', () => {
  it('reads days of goal', () => {
    expect(weekProgressText(2, 3)).toBe('2 de 3');
    expect(weekProgressText(0, 7)).toBe('0 de 7');
  });

  it('shows the streak only from one week, singular and plural', () => {
    expect(streakText(0)).toBeNull();
    expect(streakText(1)).toBe('Racha: 1 semana');
    expect(streakText(5)).toBe('Racha: 5 semanas');
  });
});

describe('week rack days', () => {
  const trained = (over: Partial<TrainedDay>): TrainedDay => ({
    day: '2026-12-09',
    gym: false,
    family: null,
    activity: false,
    plan: null,
    ...over,
  });

  it('maps a rack day to a calendar day', () => {
    expect(rackCalendarDay(undefined)).toBeUndefined();
    expect(rackCalendarDay(trained({ gym: true, family: 'push', activity: true }))).toEqual({
      gym: true,
      gymFamily: 'push',
      activity: true,
      plan: null,
    });
  });

  it('labels a day with what it had', () => {
    expect(rackDayLabel('Martes 8', undefined, false)).toBe('Martes 8');
    expect(
      rackDayLabel(
        'Miércoles 9',
        rackCalendarDay(trained({ gym: true, family: 'legs', activity: true })),
        true,
      ),
    ).toBe('Miércoles 9, hoy, entrenado: pierna, con actividad');
    expect(
      rackDayLabel(
        'Sábado 12',
        rackCalendarDay(trained({ plan: { status: 'pending', family: null, kind: 'sport' } })),
        false,
      ),
    ).toBe('Sábado 12, plan pendiente');
  });
});
