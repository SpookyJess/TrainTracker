// Display helpers shared by the screens (pure; text comes from strings.ts).
import type { MovementFamily } from '../domain/families';
import { kgToLb } from '../domain/units';
import type { RoutineEditorItem, WeightUnit } from '../services';
import { getLanguage, type Language } from './i18n';
import { muscleGroupLabel, t, type StringKey } from './strings';

/** "Miércoles, 9 de diciembre" / "Wednesday, December 9". */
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
 * A number with at most `decimals` decimals and no trailing zeros, in the language's style:
 * Spanish "62,5" and "2.010" (as in the mockups), English "62.5" and "2,010". -6.14 with 1
 * decimal is "-6,1" / "-6.1".
 */
export function formatDecimal(n: number, decimals = 2, language: Language = getLanguage()): string {
  const f = 10 ** decimals;
  const rounded = Math.round(Math.abs(n) * f) / f;
  const [int, frac] = String(rounded).split('.');
  const [thousands, decimal] = language === 'en' ? [',', '.'] : ['.', ','];
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
  const sign = n < 0 && rounded !== 0 ? '-' : '';
  return `${sign}${grouped}${frac ? `${decimal}${frac}` : ''}`;
}

/** Like `formatDecimal` but always with exactly `decimals` decimals: 25 -> "25,0" / "25.0". */
export function formatFixed(
  n: number,
  decimals: number,
  language: Language = getLanguage(),
): string {
  const text = formatDecimal(n, decimals, language);
  const decimal = language === 'en' ? '.' : ',';
  const [int, frac = ''] = text.split(decimal);
  return decimals > 0 ? `${int}${decimal}${frac.padEnd(decimals, '0')}` : int;
}

/** "kg" or "lb" (column headers). */
export function unitLabel(unit: WeightUnit): string {
  return t(unit === 'lb' ? 'profile.unitLb' : 'profile.unitKg');
}

/**
 * A weight stored in kg as a bare number in `unit` ("62,5"; "135" in lb). Kg keep up to
 * `decimals` decimals; lb show one at most ("137,8", never "135,0"). Every weight on screen
 * (set rows, "Anterior", suggestion, records, statistics, toast, Perfil) goes through here or
 * `weightText`.
 */
export function weightNumber(kg: number, unit: WeightUnit, decimals = 2): string {
  return unit === 'lb'
    ? formatDecimal(kgToLb(kg), Math.min(decimals, 1))
    : formatDecimal(kg, decimals);
}

/** A weight with its unit: "62,5 kg", "135 lb". */
export function weightText(kg: number, unit: WeightUnit, decimals = 2): string {
  return t(unit === 'lb' ? 'unit.lb' : 'unit.kg', { n: weightNumber(kg, unit, decimals) });
}

/** "25, 5 y 1,25" / "25, 5 and 1,25": items joined as in a sentence. */
export function listText(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${t('common.and')} ${items[items.length - 1]}`;
}

/**
 * `text` for use mid-sentence: the first letter lowercased ("Pecho" -> "pecho"), unless the
 * word looks like an acronym or a name with capitals inside ("EZ", "1RM").
 */
export function inlineText(text: string): string {
  const [first, second] = text;
  if (!first || (second && second !== second.toLowerCase())) return text;
  return first.toLowerCase() + text.slice(1);
}

/** Meta details joined as a phrase: "7 ejercicios, hace 5 días"; later parts go mid-sentence. */
export function metaText(parts: readonly (string | null | undefined)[]): string {
  return parts
    .filter((p): p is string => !!p)
    .map((p, i) => (i === 0 ? p : inlineText(p)))
    .join(', ');
}

/** "empuje", "tirón", "pierna", "core". */
export function familyLabel(family: MovementFamily): string {
  return t(`family.${family}`);
}

/** "2 h 10 min", "52 h", "45 min" (minutes rounded; 0 shows "0 min"). */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return t('duration.m', { m });
  return m === 0 ? t('duration.h', { h }) : t('duration.hm', { h, m });
}
