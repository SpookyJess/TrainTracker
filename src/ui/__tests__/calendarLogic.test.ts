import type { CalendarDay, DayDetail, PlanView } from '../../services';
import {
  activitySubtitle,
  canGoForward,
  dayA11yLabel,
  dayLook,
  dayWhen,
  monthDayKey,
  moveCell,
  nothingTrained,
  planActions,
  planErrorMessage,
  planSubtitle,
  planTitle,
} from '../history/logic';

const TODAY = '2026-12-11';
const DEC = { year: 2026, month: 12 };

const cal = (over: Partial<CalendarDay> = {}): CalendarDay => ({
  gym: false,
  gymFamily: null,
  activity: false,
  plan: null,
  ...over,
});

const routinePlan = (over: Partial<PlanView> = {}): PlanView => ({
  id: 1,
  day: TODAY,
  status: 'pending',
  storedStatus: null,
  kind: 'routine',
  title: 'Pierna',
  family: 'legs',
  routineId: 3,
  sport: null,
  exerciseCount: 6,
  canCopyRoutine: false,
  ...over,
});

const sportPlan = (over: Partial<PlanView> = {}): PlanView =>
  routinePlan({
    kind: 'sport',
    title: 'padel',
    family: null,
    routineId: null,
    sport: { sport: 'padel', customName: null },
    exerciseCount: 0,
    ...over,
  });

describe('calendar navigation and day keys', () => {
  it('goes forward up to 12 months after the current one', () => {
    expect(canGoForward(DEC, DEC)).toBe(true);
    expect(canGoForward({ year: 2027, month: 11 }, DEC)).toBe(true);
    expect(canGoForward({ year: 2027, month: 12 }, DEC)).toBe(false);
  });

  it('builds day keys and tells past, today and future apart', () => {
    expect(monthDayKey({ year: 2027, month: 2 }, 3)).toBe('2027-02-03');
    expect(dayWhen('2026-12-10', TODAY)).toBe('past');
    expect(dayWhen(TODAY, TODAY)).toBe('today');
    expect(dayWhen('2027-01-01', TODAY)).toBe('future');
  });
});

describe('dayLook (the spec table)', () => {
  it('draws nothing for an empty day or a skipped plan', () => {
    expect(dayLook(undefined)).toEqual({ fill: null, dot: false, ring: null });
    expect(dayLook(cal({ plan: { status: 'skipped', family: 'push', kind: 'routine' } }))).toEqual({
      fill: null,
      dot: false,
      ring: null,
    });
  });

  it('fills a gym day with its family, iron when unknown, and dots an activity on it', () => {
    expect(dayLook(cal({ gym: true, gymFamily: 'pull' }))).toEqual({
      fill: 'pull',
      dot: false,
      ring: null,
    });
    expect(dayLook(cal({ gym: true, gymFamily: null, activity: true }))).toEqual({
      fill: 'iron',
      dot: true,
      ring: null,
    });
  });

  it('uses the white plate for an activity-only day', () => {
    expect(dayLook(cal({ activity: true }))).toEqual({ fill: 'white', dot: false, ring: null });
  });

  it('rings a pending plan in its family, ink for a sport, muted once missed', () => {
    expect(
      dayLook(cal({ plan: { status: 'pending', family: 'legs', kind: 'routine' } })).ring,
    ).toBe('legs');
    expect(dayLook(cal({ plan: { status: 'pending', family: null, kind: 'routine' } })).ring).toBe(
      'ink',
    );
    expect(dayLook(cal({ plan: { status: 'pending', family: null, kind: 'sport' } })).ring).toBe(
      'ink',
    );
    expect(dayLook(cal({ plan: { status: 'missed', family: 'legs', kind: 'routine' } }))).toEqual({
      fill: null,
      dot: false,
      ring: 'muted',
    });
  });

  it('fills a plan marked done, and lets a trained day hide the plan ring', () => {
    expect(dayLook(cal({ plan: { status: 'done', family: 'core', kind: 'routine' } })).fill).toBe(
      'core',
    );
    expect(
      dayLook(
        cal({ activity: true, plan: { status: 'pending', family: 'push', kind: 'routine' } }),
      ),
    ).toEqual({ fill: 'white', dot: false, ring: null });
  });
});

describe('dayA11yLabel', () => {
  it('describes each state', () => {
    expect(dayA11yLabel(DEC, 9, undefined, false)).toBe('9 de diciembre');
    expect(dayA11yLabel(DEC, 11, cal({ gym: true, gymFamily: 'legs', activity: true }), true)).toBe(
      '11 de diciembre, hoy, entrenado: pierna, con actividad',
    );
    expect(dayA11yLabel(DEC, 8, cal({ activity: true }), false)).toBe(
      '8 de diciembre, entrenado, con actividad',
    );
    expect(
      dayA11yLabel(
        DEC,
        20,
        cal({ plan: { status: 'pending', family: 'push', kind: 'routine' } }),
        false,
      ),
    ).toBe('20 de diciembre, plan pendiente');
    expect(
      dayA11yLabel(DEC, 2, cal({ plan: { status: 'missed', family: null, kind: 'sport' } }), false),
    ).toBe('2 de diciembre, plan no hecho');
    expect(
      dayA11yLabel(
        DEC,
        3,
        cal({ plan: { status: 'done', family: 'pull', kind: 'routine' } }),
        false,
      ),
    ).toBe('3 de diciembre, entrenado: tirón');
  });
});

describe('planActions', () => {
  it('offers Planear only from today on when there is no plan', () => {
    expect(planActions(null, TODAY, TODAY)).toEqual(['plan']);
    expect(planActions(null, '2026-12-20', TODAY)).toEqual(['plan']);
    expect(planActions(null, '2026-12-01', TODAY)).toEqual([]);
  });

  it('a pending routine plan today: Ya lo hice, Hoy no, Cambiar, Mover, Quitar', () => {
    expect(planActions(routinePlan(), TODAY, TODAY)).toEqual([
      'done',
      'skip',
      'change',
      'move',
      'remove',
    ]);
  });

  it('a future plan cannot be done or logged yet', () => {
    const day = '2026-12-20';
    expect(planActions(routinePlan({ day }), day, TODAY)).toEqual([
      'skip',
      'change',
      'move',
      'remove',
    ]);
    expect(planActions(sportPlan({ day }), day, TODAY)).toEqual([
      'skip',
      'change',
      'move',
      'remove',
    ]);
  });

  it('a sport plan is logged instead of marked done, also when missed', () => {
    expect(planActions(sportPlan(), TODAY, TODAY)[0]).toBe('log');
    const day = '2026-12-05';
    expect(planActions(sportPlan({ day, status: 'missed' }), day, TODAY)).toEqual(['log']);
  });

  it('a missed routine plan can still be marked done', () => {
    const day = '2026-12-05';
    expect(planActions(routinePlan({ day, status: 'missed' }), day, TODAY)).toEqual(['done']);
  });

  it('offers Deshacer while the stored status decides', () => {
    const done = routinePlan({ status: 'done', storedStatus: 'done' });
    expect(planActions(done, TODAY, TODAY)).toEqual(['undo', 'remove']);
    const skipped = routinePlan({ status: 'skipped', storedStatus: 'skipped' });
    expect(planActions(skipped, TODAY, TODAY)).toEqual([
      'done',
      'undo',
      'change',
      'move',
      'remove',
    ]);
    const past = '2026-12-05';
    expect(
      planActions(
        routinePlan({ day: past, status: 'skipped', storedStatus: 'skipped' }),
        past,
        TODAY,
      ),
    ).toEqual(['done', 'undo']);
    // Skipped, then trained: fulfilled wins and there is nothing to undo.
    const fulfilled = routinePlan({ status: 'done', storedStatus: 'skipped' });
    expect(planActions(fulfilled, TODAY, TODAY)).toEqual(['remove']);
    // Done by training (nothing stored): no undo either.
    expect(planActions(routinePlan({ status: 'done' }), TODAY, TODAY)).toEqual(['remove']);
  });

  it('offers Copiar rutina for a past plan of a deleted routine with its copy', () => {
    const day = '2026-12-05';
    const plan = routinePlan({ day, status: 'done', routineId: null, canCopyRoutine: true });
    expect(planActions(plan, day, TODAY)).toEqual(['copyRoutine']);
  });
});

describe('day sheet texts', () => {
  const detail = (over: Partial<DayDetail> = {}): DayDetail => ({
    day: '2026-12-05',
    workouts: [],
    activities: [],
    plan: null,
    ...over,
  });

  it('says "No entrenaste" only for a reached day with nothing done', () => {
    expect(nothingTrained(detail(), TODAY)).toBe(true);
    expect(nothingTrained(detail({ plan: routinePlan({ status: 'missed' }) }), TODAY)).toBe(true);
    expect(nothingTrained(detail({ plan: routinePlan({ status: 'done' }) }), TODAY)).toBe(false);
    expect(nothingTrained(detail({ day: '2026-12-20' }), TODAY)).toBe(false);
    expect(
      nothingTrained(
        detail({
          activities: [
            {
              id: 1,
              day: '2026-12-05',
              sport: 'padel',
              customName: null,
              durationMin: 60,
              note: null,
            },
          ],
        }),
        TODAY,
      ),
    ).toBe(false);
  });

  it('names and describes plans and activities', () => {
    expect(planTitle(sportPlan())).toBe('Pádel');
    expect(planTitle(routinePlan())).toBe('Pierna');
    expect(planTitle(routinePlan({ title: '', routineId: null }))).toBe('Rutina borrada');
    expect(planSubtitle(routinePlan())).toBe('Pendiente, 6 ejercicios');
    expect(planSubtitle(routinePlan({ status: 'missed', routineId: null, exerciseCount: 1 }))).toBe(
      'No hecho, rutina borrada, 1 ejercicio',
    );
    expect(planSubtitle(sportPlan({ status: 'done' }))).toBe('Cumplido');
    expect(
      activitySubtitle({
        id: 1,
        day: TODAY,
        sport: 'padel',
        customName: null,
        durationMin: 90,
        note: 'Con Ana',
      }),
    ).toBe('90 min, con Ana');
  });
});

describe('moveCell and planErrorMessage', () => {
  it('hides past days and marks planned days as taken', () => {
    expect(moveCell('2026-12-10', TODAY, undefined)).toBe('hidden');
    expect(moveCell(TODAY, TODAY, undefined)).toBe('free');
    expect(moveCell('2026-12-12', TODAY, cal({ gym: true }))).toBe('free');
    expect(
      moveCell(
        '2026-12-12',
        TODAY,
        cal({ plan: { status: 'pending', family: null, kind: 'sport' } }),
      ),
    ).toBe('taken');
  });

  it('maps service errors to clear messages', () => {
    expect(planErrorMessage(new Error('2026-12-12 already has a plan'))).toBe(
      'Ese día ya tiene un plan.',
    );
    expect(planErrorMessage(new RangeError('Cannot move a plan to a past day'))).toBe(
      'Ese día ya ha pasado.',
    );
    expect(planErrorMessage(new Error('Routine 4 not found'))).toBe('Esa rutina ya no existe.');
    expect(planErrorMessage(new Error('disk full'))).toBe('disk full');
  });
});
