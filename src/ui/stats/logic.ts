// Pure helpers for the exercise statistics screen and the record toast: metric choice, value
// text, the 8-week change, the "Últimas sesiones" rows and the chart's geometry. No React here,
// so it is unit tested.
import type {
  ExerciseStatsView,
  ExerciseType,
  RecordBest,
  SessionPoint,
  StatsSet,
  WeightUnit,
} from '../../services';
import { formatDecimal, listText, weightNumber, weightText } from '../format';
import { t, type StringKey } from '../strings';
import { formatClock } from '../workout/logic';

/** 'primary' is the single metric of the non-weight types (max reps, best time, distance). */
export type StatsMetric = 'oneRm' | 'maxWeight' | 'volume' | 'primary';

const EIGHT_WEEKS_MS = 8 * 7 * 24 * 60 * 60 * 1000;

/** The segmented control's options: three for weight × reps, just the primary metric otherwise. */
export function metricsFor(type: ExerciseType): StatsMetric[] {
  return type === 'weight_reps' ? ['oneRm', 'maxWeight', 'volume'] : ['primary'];
}

/** Segment label ("1RM", "Peso máx.", "Volumen"). */
export function metricShortLabel(metric: StatsMetric): string {
  if (metric === 'maxWeight') return t('stats.maxWeight');
  if (metric === 'volume') return t('stats.volume');
  return t('stats.oneRm');
}

/** Label above the big value: "1RM estimado", "Máximo de repeticiones", "Mejor tiempo"... */
export function metricLabel(type: ExerciseType, metric: StatsMetric): string {
  if (metric === 'oneRm') return t('stats.oneRmLabel');
  if (metric === 'maxWeight') return t('stats.maxWeightLabel');
  if (metric === 'volume') return t('stats.volumeLabel');
  const key: Record<ExerciseType, StringKey> = {
    weight_reps: 'stats.oneRmLabel',
    bodyweight: 'stats.maxRepsLabel',
    time: 'stats.bestTimeLabel',
    cardio: 'stats.longestDistanceLabel',
  };
  return key[type];
}

/** The points of one metric, oldest first. */
export function metricPoints(view: ExerciseStatsView, metric: StatsMetric): SessionPoint[] {
  if (metric === 'oneRm') return view.series.oneRm;
  if (metric === 'maxWeight') return view.series.maxWeight;
  if (metric === 'volume') return view.series.volume;
  return view.series.primary;
}

/** "45 s" under a minute, "1:30 min" from there on. */
export function durationText(seconds: number): string {
  const s = Math.round(seconds);
  return s < 60 ? t('unit.seconds', { n: s }) : t('unit.minSec', { clock: formatClock(s) });
}

/** "800 m" under a kilometre, "5,25 km" from there on. */
export function distanceText(meters: number): string {
  return meters < 1000
    ? t('unit.meters', { n: formatDecimal(meters, 0) })
    : t('unit.km', { n: formatDecimal(meters / 1000, 2) });
}

/** A value of `metric` with its unit: "101,3 kg" (or lb), "12 reps", "1:30 min", "5 km". */
export function metricValueText(
  type: ExerciseType,
  metric: StatsMetric,
  value: number,
  unit: WeightUnit,
): string {
  if (metric !== 'primary' || type === 'weight_reps') return weightText(value, unit, 1);
  if (type === 'bodyweight') return t('unit.reps', { n: formatDecimal(value, 0) });
  if (type === 'time') return durationText(value);
  return distanceText(value);
}

/**
 * Last value minus the first one among the points of the last 8 weeks (dates ≥ now − 56
 * days); null with fewer than 2. The same rule as the service's `change8w`.
 */
export function windowChange(points: SessionPoint[], nowIso: string): number | null {
  const from = Date.parse(nowIso) - EIGHT_WEEKS_MS;
  const window = points.filter((p) => Date.parse(p.date) >= from);
  if (window.length < 2) return null;
  return window[window.length - 1].value - window[0].value;
}

/** The 8-week change of `metric`: the service's `change8w` for the primary metric (1RM). */
export function metricChange(
  view: ExerciseStatsView,
  metric: StatsMetric,
  nowIso: string,
): number | null {
  if (metric === 'oneRm' || metric === 'primary') return view.change8w;
  return windowChange(metricPoints(view, metric), nowIso);
}

export interface ChangePill {
  direction: 'up' | 'down' | 'none';
  /** "+6,1 kg en 8 semanas", without the arrow (drawn apart). */
  text: string;
  accessibilityLabel: string;
}

/** The change pill, or null when there is no change to show (fewer than 2 recent points). */
export function changePill(
  type: ExerciseType,
  metric: StatsMetric,
  change: number | null,
  unit: WeightUnit,
): ChangePill | null {
  if (change === null) return null;
  const value = metricValueText(type, metric, Math.abs(change), unit);
  // A change that rounds to zero on screen reads as "no change", not "+0 kg".
  if (change === 0 || value === metricValueText(type, metric, 0, unit)) {
    const text = t('stats.noChange');
    return { direction: 'none', text, accessibilityLabel: text };
  }
  const up = change > 0;
  return {
    direction: up ? 'up' : 'down',
    text: t(up ? 'stats.changeUp' : 'stats.changeDown', { value }),
    accessibilityLabel: t(up ? 'stats.changeUpA11y' : 'stats.changeDownA11y', { value }),
  };
}

/** A record set with units, for the toast: "85 kg × 6", "12 reps", "+10 kg × 12", "1:30 min". */
export function recordText(type: ExerciseType, best: RecordBest, unit: WeightUnit): string {
  switch (type) {
    case 'weight_reps':
      return `${weightText(best.weightKg ?? 0, unit)} × ${best.reps ?? 0}`;
    case 'bodyweight':
      return best.weightKg !== null && best.weightKg > 0
        ? t('record.ballast', { weight: weightText(best.weightKg, unit), reps: best.reps ?? 0 })
        : t('unit.reps', { n: best.reps ?? 0 });
    case 'time':
      return durationText(best.durationS ?? 0);
    case 'cardio':
      return distanceText(best.distanceM ?? 0);
  }
}

/** "Nuevo récord: 85 kg × 6". */
export function recordToastText(type: ExerciseType, best: RecordBest, unit: WeightUnit): string {
  return t('record.toast', { what: recordText(type, best, unit) });
}

/** The "Mejor serie" card: compact for weight × reps ("80 × 8", as in the mockup). */
export function bestSetCardText(
  type: ExerciseType,
  best: RecordBest | null,
  unit: WeightUnit,
): string {
  if (best === null) return '–';
  if (type === 'weight_reps') {
    return `${weightNumber(best.weightKg ?? 0, unit)} × ${best.reps ?? 0}`;
  }
  return recordText(type, best, unit);
}

export interface StatCard {
  label: string;
  value: string;
}

/** The fichas under the chart. */
export function statCards(view: ExerciseStatsView, unit: WeightUnit): StatCard[] {
  const { type, cards } = view;
  const best = {
    label: t('stats.cardBestSet'),
    value: bestSetCardText(type, cards.bestSet, unit),
  };
  if (type === 'weight_reps') {
    return [
      {
        label: t('stats.cardMaxWeight'),
        value: cards.maxWeightKg === null ? '–' : weightText(cards.maxWeightKg, unit),
      },
      best,
      {
        label: t('stats.cardVolume'),
        value: cards.lastVolumeKg === null ? '–' : weightText(cards.lastVolumeKg, unit),
      },
    ];
  }
  const sessions = { label: t('stats.cardSessions'), value: String(view.series.primary.length) };
  if (type === 'bodyweight' && cards.maxWeightKg !== null) {
    return [
      best,
      { label: t('stats.cardMaxBallast'), value: weightText(cards.maxWeightKg, unit) },
      sessions,
    ];
  }
  return [best, sessions];
}

/**
 * One "Últimas sesiones" row, written as in the notebook: "62,5 kg × 8, 8 y 7". The weight is
 * written again only when it changes ("60 kg × 8 y 50 kg × 6"); bodyweight without ballast is
 * reps only, time and cardio list their durations or distances.
 */
export function sessionSetsText(type: ExerciseType, sets: StatsSet[], unit: WeightUnit): string {
  if (type === 'time') return listText(sets.map((s) => durationText(s.durationS ?? 0)));
  if (type === 'cardio') {
    return listText(
      sets.map((s) =>
        s.distanceM !== null ? distanceText(s.distanceM) : durationText(s.durationS ?? 0),
      ),
    );
  }
  let lastWeight: number | null | undefined;
  return listText(
    sets.map((s) => {
      const reps = s.reps === null ? '–' : String(s.reps);
      const weight = s.weightKg !== null && s.weightKg > 0 ? s.weightKg : null;
      const same = weight === lastWeight;
      lastWeight = weight;
      if (same || weight === null) return reps;
      const w = weightText(weight, unit);
      return `${type === 'bodyweight' ? '+' : ''}${w} × ${reps}`;
    }),
  );
}

/**
 * A value with its unit split for the big figure: "101,3 kg" -> ["101,3", "kg"], "1:30 min" ->
 * ["1:30", "min"]. A value with no trailing unit word keeps an empty unit.
 */
export function splitUnit(text: string): [string, string] {
  const match = /^(.*\d.*?)\s+([^\d\s]+)$/.exec(text);
  return match ? [match[1], match[2]] : [text, ''];
}

/** "Mié 9 dic" / "Wed, Dec 9", in local time. */
export function sessionDateLabel(iso: string): string {
  const d = new Date(iso);
  return t('stats.sessionDate', {
    weekday: t(`date.weekdayAbbr.${d.getDay()}` as StringKey),
    day: d.getDate(),
    month: t(`date.monthAbbr.${d.getMonth()}` as StringKey),
  });
}

export interface ChartPoint {
  x: number;
  y: number;
}

/**
 * Chart coordinates for `values` (oldest first) in a `width` × `height` box with `padX` /
 * `padY` inside it. Points are evenly spaced; the lowest value sits on the bottom padding and
 * the highest on the top one. One point, or a flat series, is drawn at mid height (no division
 * by zero); a single point is centred.
 */
export function chartPoints(
  values: number[],
  width: number,
  height: number,
  padX: number,
  padY: number,
): ChartPoint[] {
  const n = values.length;
  if (n === 0 || width <= 0 || height <= 0) return [];
  const innerW = Math.max(0, width - padX * 2);
  const innerH = Math.max(0, height - padY * 2);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  return values.map((v, i) => ({
    x: n === 1 ? width / 2 : padX + (innerW * i) / (n - 1),
    y: range === 0 ? height / 2 : padY + innerH * (1 - (v - min) / range),
  }));
}

/** SVG path through the points: "M x y L x y ...". Empty for no points. */
export function chartPath(points: ChartPoint[]): string {
  return points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

/** The chart's screen-reader summary: first and last values, and how many sessions. */
export function chartA11y(
  type: ExerciseType,
  metric: StatsMetric,
  points: SessionPoint[],
  unit: WeightUnit,
): string {
  if (points.length === 0) return t('stats.chartEmpty');
  const last = metricValueText(type, metric, points[points.length - 1].value, unit);
  if (points.length === 1) return t('stats.chartOneA11y', { last });
  return t('stats.chartA11y', {
    count: points.length,
    first: metricValueText(type, metric, points[0].value, unit),
    last,
  });
}
