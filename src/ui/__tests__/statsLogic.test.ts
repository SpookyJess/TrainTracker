import type { ExerciseStatsView, RecordBest, StatsSet } from '../../services';
import { formatDecimal, weightText } from '../format';
import {
  changePill,
  chartA11y,
  chartPath,
  chartPoints,
  distanceText,
  durationText,
  metricChange,
  metricsFor,
  metricValueText,
  recordText,
  recordToastText,
  sessionDateLabel,
  sessionSetsText,
  splitUnit,
  statCards,
  windowChange,
} from '../stats/logic';

const best = (b: Partial<RecordBest>): RecordBest => ({
  weightKg: null,
  reps: null,
  durationS: null,
  distanceM: null,
  ...b,
});

const set = (s: Partial<StatsSet>): StatsSet => ({
  kind: 'normal',
  weightKg: null,
  reps: null,
  durationS: null,
  distanceM: null,
  ...s,
});

function view(partial: Partial<ExerciseStatsView>): ExerciseStatsView {
  return {
    exerciseId: 1,
    type: 'weight_reps',
    series: { primary: [], oneRm: [], maxWeight: [], volume: [] },
    change8w: null,
    cards: { maxWeightKg: null, bestSet: null, lastVolumeKg: null },
    lastSessions: [],
    ...partial,
  };
}

describe('number and weight formatting', () => {
  it('uses a comma, at most the given decimals and dots between thousands', () => {
    expect(formatDecimal(62.5)).toBe('62,5');
    expect(formatDecimal(101.333, 1)).toBe('101,3');
    expect(formatDecimal(2010)).toBe('2.010');
    expect(formatDecimal(1234567.891)).toBe('1.234.567,89');
    expect(formatDecimal(-6.14, 1)).toBe('-6,1');
    expect(formatDecimal(-0.01, 1)).toBe('0');
    expect(weightText(85, 'kg')).toBe('85 kg');
  });

  it('formats durations and distances', () => {
    expect(durationText(45)).toBe('45 s');
    expect(durationText(90)).toBe('1:30 min');
    expect(distanceText(800)).toBe('800 m');
    expect(distanceText(5250)).toBe('5,25 km');
    expect(distanceText(5000)).toBe('5 km');
  });
});

describe('record text', () => {
  it('describes the record set of each type', () => {
    expect(recordToastText('weight_reps', best({ weightKg: 85, reps: 6 }), 'kg')).toBe(
      'Nuevo récord: 85 kg × 6',
    );
    expect(recordText('weight_reps', best({ weightKg: 62.5, reps: 8 }), 'kg')).toBe('62,5 kg × 8');
    expect(recordText('bodyweight', best({ reps: 12 }), 'kg')).toBe('12 reps');
    expect(recordText('bodyweight', best({ reps: 12, weightKg: 10 }), 'kg')).toBe('+10 kg × 12');
    expect(recordText('time', best({ durationS: 75 }), 'kg')).toBe('1:15 min');
    expect(recordText('cardio', best({ distanceM: 5000, durationS: 1500 }), 'kg')).toBe('5 km');
  });
});

describe('chart scaling', () => {
  it('returns no points for no values or no width', () => {
    expect(chartPoints([], 300, 150, 10, 10)).toEqual([]);
    expect(chartPoints([1, 2], 0, 150, 10, 10)).toEqual([]);
    expect(chartPath([])).toBe('');
  });

  it('centres a single point', () => {
    expect(chartPoints([42], 300, 150, 10, 10)).toEqual([{ x: 150, y: 75 }]);
  });

  it('draws a flat series at mid height without dividing by zero', () => {
    const pts = chartPoints([5, 5, 5], 300, 150, 10, 10);
    expect(pts).toEqual([
      { x: 10, y: 75 },
      { x: 150, y: 75 },
      { x: 290, y: 75 },
    ]);
    pts.forEach((p) => expect(Number.isFinite(p.y)).toBe(true));
  });

  it('puts the minimum at the bottom padding and the maximum at the top one', () => {
    const pts = chartPoints([100, 110, 105], 220, 120, 10, 20);
    expect(pts).toEqual([
      { x: 10, y: 100 },
      { x: 110, y: 20 },
      { x: 210, y: 60 },
    ]);
    expect(chartPath(pts)).toBe('M10.0 100.0 L110.0 20.0 L210.0 60.0');
  });

  it('summarises the chart for screen readers', () => {
    const pts = [
      { date: '2026-11-01T10:00:00.000Z', value: 95.24 },
      { date: '2026-12-01T10:00:00.000Z', value: 101.3 },
    ];
    expect(chartA11y('weight_reps', 'oneRm', pts, 'kg')).toBe(
      'Gráfica de 2 sesiones: de 95,2 kg a 101,3 kg',
    );
    expect(chartA11y('bodyweight', 'primary', [{ date: pts[0].date, value: 12 }], 'kg')).toBe(
      'Gráfica de 1 sesión: 12 reps',
    );
  });
});

describe('metrics and the 8-week change', () => {
  const now = '2026-12-10T12:00:00.000Z';

  it('offers three metrics for weight × reps only', () => {
    expect(metricsFor('weight_reps')).toEqual(['oneRm', 'maxWeight', 'volume']);
    expect(metricsFor('time')).toEqual(['primary']);
  });

  it('formats values by metric and type', () => {
    expect(metricValueText('weight_reps', 'oneRm', 101.333, 'kg')).toBe('101,3 kg');
    expect(metricValueText('weight_reps', 'volume', 2010, 'kg')).toBe('2.010 kg');
    expect(metricValueText('bodyweight', 'primary', 12, 'kg')).toBe('12 reps');
    expect(metricValueText('time', 'primary', 45, 'kg')).toBe('45 s');
    expect(metricValueText('cardio', 'primary', 1200, 'kg')).toBe('1,2 km');
  });

  it('measures the change within the last 56 days', () => {
    const pts = [
      { date: '2026-09-01T10:00:00.000Z', value: 50 }, // outside the window
      { date: '2026-10-20T10:00:00.000Z', value: 60 },
      { date: '2026-12-09T10:00:00.000Z', value: 70 },
    ];
    expect(windowChange(pts, now)).toBe(10);
    expect(windowChange(pts.slice(0, 2), now)).toBeNull();
    const v = view({ change8w: 6.1, series: { ...view({}).series, maxWeight: pts } });
    expect(metricChange(v, 'oneRm', now)).toBe(6.1);
    expect(metricChange(v, 'maxWeight', now)).toBe(10);
  });

  it('builds the change pill', () => {
    expect(changePill('weight_reps', 'oneRm', null, 'kg')).toBeNull();
    expect(changePill('weight_reps', 'oneRm', 6.1, 'kg')).toEqual({
      direction: 'up',
      text: '6,1 kg más que hace 8 semanas',
      accessibilityLabel: 'Sube 6,1 kg en 8 semanas',
    });
    expect(changePill('bodyweight', 'primary', -2, 'kg')?.text).toBe(
      '2 reps menos que hace 8 semanas',
    );
    expect(changePill('weight_reps', 'oneRm', 0.01, 'kg')?.direction).toBe('none');
  });
});

describe('cards and last sessions', () => {
  it('shows weight × reps cards as in the mockup', () => {
    const v = view({
      cards: { maxWeightKg: 85, bestSet: best({ weightKg: 80, reps: 8 }), lastVolumeKg: 2010 },
    });
    expect(statCards(v, 'kg')).toEqual([
      { label: 'Peso máx.', value: '85 kg' },
      { label: 'Mejor serie', value: '80 × 8' },
      { label: 'Volumen', value: '2.010 kg' },
    ]);
  });

  it('shows ballast only for bodyweight exercises that used it', () => {
    const pts = [{ date: '2026-12-01T10:00:00.000Z', value: 12 }];
    const series = { primary: pts, oneRm: [], maxWeight: [], volume: [] };
    const plain = view({
      type: 'bodyweight',
      series,
      cards: { maxWeightKg: null, bestSet: best({ reps: 12 }), lastVolumeKg: null },
    });
    expect(statCards(plain, 'kg').map((c) => c.label)).toEqual(['Mejor serie', 'Sesiones']);
    const ballast = view({ ...plain, cards: { ...plain.cards, maxWeightKg: 10 } });
    expect(statCards(ballast, 'kg')[1]).toEqual({ label: 'Lastre máx.', value: '10 kg' });
  });

  it('writes a session row, repeating the weight only when it changes', () => {
    expect(
      sessionSetsText(
        'weight_reps',
        [
          set({ weightKg: 62.5, reps: 8 }),
          set({ weightKg: 62.5, reps: 8 }),
          set({ weightKg: 62.5, reps: 7 }),
        ],
        'kg',
      ),
    ).toBe('62,5 kg × 8, 8 y 7');
    expect(
      sessionSetsText(
        'weight_reps',
        [set({ weightKg: 60, reps: 8 }), set({ kind: 'drop', weightKg: 50, reps: 6 })],
        'kg',
      ),
    ).toBe('60 kg × 8 y 50 kg × 6');
    expect(sessionSetsText('bodyweight', [set({ reps: 12 }), set({ reps: 10 })], 'kg')).toBe(
      '12 y 10',
    );
    expect(sessionSetsText('bodyweight', [set({ reps: 8, weightKg: 10 })], 'kg')).toBe(
      '+10 kg × 8',
    );
    expect(sessionSetsText('time', [set({ durationS: 45 }), set({ durationS: 60 })], 'kg')).toBe(
      '45 s y 1:00 min',
    );
  });

  it('splits a value from its unit for the big figure', () => {
    expect(splitUnit('101,3 kg')).toEqual(['101,3', 'kg']);
    expect(splitUnit('12 reps')).toEqual(['12', 'reps']);
    expect(splitUnit('1:30 min')).toEqual(['1:30', 'min']);
    expect(splitUnit('2.010 lb')).toEqual(['2.010', 'lb']);
    expect(splitUnit('–')).toEqual(['–', '']);
    expect(splitUnit('45 s')).toEqual(['45', 's']);
  });

  it('labels a session date in local time', () => {
    expect(sessionDateLabel(new Date(2026, 11, 9, 23, 30).toISOString())).toBe('Mié 9 dic');
  });
});
