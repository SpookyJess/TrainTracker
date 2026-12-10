// Display helpers shared by the screens (pure; text comes from strings.ts).
import type { RoutineEditorItem } from '../services';
import { muscleGroupLabel, t, type StringKey } from './strings';

/** "Miércoles, 9 de diciembre". */
export function longDate(d: Date): string {
  return t('date.long', {
    weekday: t(`date.weekday.${d.getDay()}` as StringKey),
    day: d.getDate(),
    month: t(`date.month.${d.getMonth()}` as StringKey),
  });
}

/** Local midnight of `d`. */
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Whole local calendar days from `iso` to `now` (0 = same day). */
export function daysSince(iso: string, now: Date): number {
  const ms = startOfDay(now).getTime() - startOfDay(new Date(iso)).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

/** "Hoy", "Ayer", "Hace 4 días" or "Sin hacer todavía". */
export function lastDoneLabel(iso: string | null, now: Date): string {
  if (iso === null) return t('date.never');
  const days = daysSince(iso, now);
  if (days === 0) return t('date.today');
  if (days === 1) return t('date.yesterday');
  return t('date.daysAgo', { n: days });
}

/** Same as lastDoneLabel, for use mid-sentence ("hace 4 días"). */
export function lastDoneInline(iso: string | null, now: Date): string {
  const label = lastDoneLabel(iso, now);
  return label.charAt(0).toLowerCase() + label.slice(1);
}

/** "Pecho, tríceps". */
export function muscleGroupsList(keys: string[]): string {
  return keys
    .map((k, i) => {
      const label = muscleGroupLabel(k);
      return i === 0 ? label : label.toLowerCase();
    })
    .join(', ');
}

export interface Day {
  /** Local YYYY-MM-DD. */
  key: string;
  date: Date;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Local YYYY-MM-DD of `d`. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Monday to Sunday of the week containing `now`. */
export function weekOf(now: Date): Day[] {
  const today = startOfDay(now);
  const fromMonday = (today.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - fromMonday + i);
    return { key: dayKey(date), date };
  });
}

/** The target shown on the editor's range button: "8–12 reps", "Solo series" or "30 s". */
export function targetLabel(
  item: Pick<RoutineEditorItem, 'type' | 'repMin' | 'repMax' | 'targetDurationS'>,
): string | null {
  if (item.type === 'cardio') return null;
  if (item.type === 'time') {
    return item.targetDurationS === null
      ? t('editor.setsOnly')
      : t('editor.seconds', { n: item.targetDurationS });
  }
  if (item.repMin === null || item.repMax === null) return t('editor.setsOnly');
  return t('editor.reps', { min: item.repMin, max: item.repMax });
}

/**
 * Spanish number: at most `decimals` decimals, comma, and '.' between thousands (as in the
 * mockups): 62.5 -> "62,5", 2010 -> "2.010", -6.14 -> "-6,1" with 1 decimal.
 */
export function formatDecimal(n: number, decimals = 2): string {
  const f = 10 ** decimals;
  const rounded = Math.round(Math.abs(n) * f) / f;
  const [int, frac] = String(rounded).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = n < 0 && rounded !== 0 ? '-' : '';
  return `${sign}${grouped}${frac ? `,${frac}` : ''}`;
}

/**
 * A weight as a bare number in the display unit ("62,5"). Every weight on the statistics
 * screen and in the record toast goes through here (and `weightText`), so the unit setting
 * only has to be applied in one place.
 */
export function weightNumber(kg: number, decimals = 2): string {
  return formatDecimal(kg, decimals);
}

/** A weight with its unit: "62,5 kg". */
export function weightText(kg: number, decimals = 2): string {
  return t('unit.kg', { n: weightNumber(kg, decimals) });
}
