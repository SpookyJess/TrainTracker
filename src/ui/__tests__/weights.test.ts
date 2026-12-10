import { kgToLb, lbToKg, roundKg, stepWeight } from '../../domain/units';
import { LB_STEP_KG } from '../../services/settings';
import { formatDecimal, formatFixed, unitLabel, weightNumber, weightText } from '../format';
import { setLanguage } from '../i18n';
import { bodyWeightText } from '../profile/logic';
import { recordToastText, statCards } from '../stats/logic';
import type { ExerciseStatsView, WorkoutView } from '../../services';
import { previousLabel, suggestionText, withSetAdjusted } from '../workout/logic';

afterEach(() => setLanguage('es'));

describe('numbers by language', () => {
  it('uses comma decimals and dot thousands in es, the reverse in en', () => {
    expect(formatDecimal(1234.5)).toBe('1.234,5');
    setLanguage('en');
    expect(formatDecimal(1234.5)).toBe('1,234.5');
    expect(formatDecimal(-6.14, 1)).toBe('-6.1');
    expect(formatFixed(25, 1)).toBe('25.0');
    setLanguage('es');
    expect(formatFixed(25, 1)).toBe('25,0');
    expect(formatFixed(22.94, 1)).toBe('22,9');
  });
});

describe('weight formatter', () => {
  it('shows kg with up to two decimals', () => {
    expect(weightText(62.5, 'kg')).toBe('62,5 kg');
    expect(weightNumber(61.235, 'kg')).toBe('61,24');
    expect(weightText(100, 'kg')).toBe('100 kg');
    setLanguage('en');
    expect(weightText(62.5, 'kg')).toBe('62.5 kg');
    expect(weightText(2010, 'kg')).toBe('2,010 kg');
  });

  it('shows lb with one decimal at most and no trailing zero', () => {
    expect(weightText(100, 'lb')).toBe('220,5 lb');
    expect(weightText(lbToKg(135), 'lb')).toBe('135 lb');
    expect(weightNumber(60, 'lb')).toBe('132,3');
    // Two decimals asked for: lb still shows one at most.
    expect(weightNumber(lbToKg(137.75), 'lb', 2)).toBe('137,8');
    setLanguage('en');
    expect(weightText(100, 'lb')).toBe('220.5 lb');
    expect(weightText(lbToKg(135), 'lb')).toBe('135 lb');
    expect(weightText(lbToKg(2010), 'lb')).toBe('2,010 lb');
    expect(unitLabel('lb')).toBe('lb');
  });

  it('converts volume to lb too', () => {
    const v = {
      type: 'weight_reps',
      series: { primary: [], oneRm: [], maxWeight: [], volume: [] },
      cards: { maxWeightKg: 100, bestSet: null, lastVolumeKg: 1000 },
    } as unknown as ExerciseStatsView;
    expect(statCards(v, 'lb').map((c) => c.value)).toEqual(['220,5 lb', '–', '2.204,6 lb']);
  });

  it('applies the unit to the set rows, suggestion, toast and body weight', () => {
    const prev = { kind: 'normal' as const, weightKg: lbToKg(135), reps: 8 };
    expect(previousLabel({ ...prev, durationS: null, distanceM: null }, 'weight_reps', 'lb')).toBe(
      '135 × 8',
    );
    const s = {
      reason: 'increase_weight' as const,
      weightKg: lbToKg(140),
      reps: 8,
      durationS: null,
    };
    setLanguage('en');
    expect(suggestionText(s, 'weight_reps', 'lb').text).toBe('Suggestion: go up to 140 lb × 8');
    expect(
      recordToastText(
        'weight_reps',
        { weightKg: lbToKg(225), reps: 5, durationS: null, distanceM: null },
        'lb',
      ),
    ).toBe('New record: 225 lb × 5');
    expect(bodyWeightText(lbToKg(176), 'lb')).toBe('176 lb');
    expect(bodyWeightText(72.5, 'kg')).toBe('72.5 kg');
  });
});

describe('lb without drift', () => {
  it('round-trips 135 lb through stored kg', () => {
    const stored = roundKg(lbToKg(135));
    expect(kgToLb(stored)).toBeCloseTo(135, 6);
    expect(weightText(stored, 'lb')).toBe('135 lb');
  });

  it('steps exactly 5 lb: 20 steps from 45 lb end at 145 lb', () => {
    expect(LB_STEP_KG).toBeCloseTo(lbToKg(5), 12);
    let kg = roundKg(lbToKg(45));
    for (let i = 0; i < 20; i += 1) kg = stepWeight(kg, LB_STEP_KG, 1);
    expect(kgToLb(kg)).toBeCloseTo(145, 6);
    expect(weightText(kg, 'lb')).toBe('145 lb');
    for (let i = 0; i < 20; i += 1) kg = stepWeight(kg, LB_STEP_KG, -1);
    expect(weightText(kg, 'lb')).toBe('45 lb');
  });

  it('steps the optimistic workout view the same way', () => {
    const set = {
      id: 1,
      kind: 'normal',
      weightKg: roundKg(lbToKg(45)),
      reps: 8,
      durationS: null,
      completed: false,
    };
    let view = {
      exercises: [{ workoutExerciseId: 1, sets: [set] }],
      completedSets: 0,
      active: null,
    } as unknown as WorkoutView;
    for (let i = 0; i < 20; i += 1) {
      view = withSetAdjusted(view, 1, { weightDeltaKg: LB_STEP_KG });
    }
    expect(weightText(view.exercises[0].sets[0].weightKg ?? 0, 'lb')).toBe('145 lb');
  });
});
