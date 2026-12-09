import { dayKey, lastDoneLabel, longDate, muscleGroupsList, targetLabel, weekOf } from '../format';
import { equipmentLabel, muscleLabel, t, tCount } from '../strings';

describe('ui format helpers', () => {
  const now = new Date(2026, 11, 9, 18, 30); // Wednesday 9 December 2026, local time

  it('formats the long date in Spanish', () => {
    expect(longDate(now)).toBe('Miércoles, 9 de diciembre');
  });

  it('builds the Monday-to-Sunday week of a date', () => {
    expect(weekOf(now).map((d) => d.key)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ]);
    expect(weekOf(new Date(2026, 11, 13, 23))[0].key).toBe('2026-12-07');
    expect(dayKey(now)).toBe('2026-12-09');
  });

  it('labels when a routine was last done by local calendar day', () => {
    expect(lastDoneLabel(null, now)).toBe('Sin hacer todavía');
    expect(lastDoneLabel(new Date(2026, 11, 9, 7).toISOString(), now)).toBe('Hoy');
    expect(lastDoneLabel(new Date(2026, 11, 8, 23, 59).toISOString(), now)).toBe('Ayer');
    expect(lastDoneLabel(new Date(2026, 11, 2, 10).toISOString(), now)).toBe('Hace 7 días');
  });

  it('labels editor targets', () => {
    const reps = { type: 'weight_reps' as const, targetDurationS: null };
    expect(targetLabel({ ...reps, repMin: 8, repMax: 12 })).toBe('8–12 reps');
    expect(targetLabel({ ...reps, repMin: null, repMax: null })).toBe('Solo series');
    expect(targetLabel({ type: 'time', repMin: null, repMax: null, targetDurationS: 45 })).toBe(
      '45 s',
    );
    expect(targetLabel({ type: 'cardio', repMin: null, repMax: null, targetDurationS: null })).toBe(
      null,
    );
  });

  it('translates library keys and interpolates strings', () => {
    expect(muscleGroupsList(['chest', 'triceps'])).toBe('Pecho, tríceps');
    expect(muscleLabel('hamstrings')).toBe('Femoral');
    expect(muscleLabel('unknown_key')).toBe('unknown_key');
    expect(equipmentLabel('barbell')).toBe('Barra');
    expect(equipmentLabel(null)).toBeNull();
    expect(tCount('count.exercises', 1)).toBe('1 ejercicio');
    expect(tCount('count.exercises', 6)).toBe('6 ejercicios');
    expect(t('picker.addMany', { n: 2 })).toBe('Añadir 2 ejercicios');
  });
});
