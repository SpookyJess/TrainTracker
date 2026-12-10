// Pure helpers for the Perfil and Récords screens (text comes from strings.ts).
// Pure modules imported directly (not through the services index, which also loads the
// expo-sqlite adapter), so this file stays testable in plain Jest.
import { bmi, bmiCategory, type BmiCategory } from '../../domain/calc';
import type { WeightUnit } from '../../services';
import type { BackupFailure } from '../../services/backupFiles';
import { LB_STEP_KG, type LanguageSetting } from '../../services/settings';
import { formatDecimal, weightText } from '../format';
import { t, type StringKey } from '../strings';

/** 1 lb in kg, exactly. */
export const KG_PER_LB = LB_STEP_KG / 5;

/** Body data limits and the value the first − or + starts from. */
export const BODY_WEIGHT_KG = { min: 20, max: 300, start: 70 } as const;
export const HEIGHT_CM = { min: 100, max: 250, start: 170 } as const;

/** Step of the body weight −/+ in kg: 0,5 kg, or 1 lb when the unit is lb. */
export function bodyWeightStepKg(unit: WeightUnit): number {
  return unit === 'lb' ? KG_PER_LB : 0.5;
}

/** Tolerance, in grid steps, for a value that is on the grid but for float error. */
const EPS = 1e-4;

/**
 * The body weight after one − or + tap, in kg. It moves to the next point of the step grid
 * (0,5 kg or whole lb), so a value off the grid (e.g. imported 72,3 kg) snaps rather than
 * drifting, and repeated lb steps stay exact. Null (not set) starts at 70 kg. Clamped to the
 * limits.
 */
export function stepBodyWeight(current: number | null, dir: 1 | -1, unit: WeightUnit): number {
  if (current === null) return BODY_WEIGHT_KG.start;
  const step = bodyWeightStepKg(unit);
  const units = current / step;
  const next = dir > 0 ? Math.floor(units + EPS) + 1 : Math.ceil(units - EPS) - 1;
  const kg = Math.round(next * step * 1e6) / 1e6;
  return Math.min(BODY_WEIGHT_KG.max, Math.max(BODY_WEIGHT_KG.min, kg));
}

/** The height after one − or + tap (whole cm). Null starts at 170 cm. Clamped to the limits. */
export function stepHeight(current: number | null, dir: 1 | -1): number {
  if (current === null) return HEIGHT_CM.start;
  const next = dir > 0 ? Math.floor(current + EPS) + 1 : Math.ceil(current - EPS) - 1;
  return Math.min(HEIGHT_CM.max, Math.max(HEIGHT_CM.min, next));
}

/** "72,5 kg" or "–". */
export function bodyWeightText(kg: number | null): string {
  return kg === null ? t('profile.noValue') : weightText(kg, 1);
}

/** "178 cm" or "–". */
export function heightText(cm: number | null): string {
  return cm === null ? t('profile.noValue') : t('profile.cm', { n: formatDecimal(cm, 0) });
}

const BMI_LABEL: Record<BmiCategory, StringKey> = {
  underweight: 'profile.bmiUnderweight',
  normal: 'profile.bmiNormal',
  overweight: 'profile.bmiOverweight',
  obese: 'profile.bmiObese',
};

/** "IMC 22,9 · Normal", or "Añade peso y altura" while either is missing. */
export function bmiText(weightKg: number | null, heightCm: number | null): string {
  const value = weightKg !== null && heightCm !== null ? bmi(weightKg, heightCm) : null;
  if (value === null) return t('profile.bmiEmpty');
  // Categorise the shown (rounded) value, so "IMC 25,0" never reads "Normal".
  const shown = Math.round(value * 10) / 10;
  return t('profile.bmi', {
    // Always one decimal: "IMC 25,0".
    value: Number.isInteger(shown) ? `${formatDecimal(shown, 0)},0` : formatDecimal(shown, 1),
    category: t(BMI_LABEL[bmiCategory(shown)]),
  });
}

/** Choices of the weight −/+ step, per unit: 1 · 1,25 · 2,5 · 5 kg or 2,5 · 5 · 10 lb. */
const STEP_CHOICES: Record<WeightUnit, number[]> = {
  kg: [1, 1.25, 2.5, 5],
  lb: [2.5, 5, 10],
};

export interface StepOption {
  /** The step in kg, as stored. */
  kg: number;
  label: string;
}

/** "2,5 kg" or "5 lb" for a step stored in kg. */
export function weightStepLabel(stepKg: number, unit: WeightUnit): string {
  return unit === 'lb'
    ? t('unit.lb', { n: formatDecimal(stepKg / KG_PER_LB) })
    : t('unit.kg', { n: formatDecimal(stepKg) });
}

export function weightStepOptions(unit: WeightUnit): StepOption[] {
  return STEP_CHOICES[unit].map((n) => {
    const kg = unit === 'lb' ? n * KG_PER_LB : n;
    return { kg, label: weightStepLabel(kg, unit) };
  });
}

/** Whether two steps in kg are the same choice (lb steps are not round numbers of kg). */
export function sameStep(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-6;
}

export const LANGUAGES: LanguageSetting[] = ['system', 'es', 'en'];

const LANGUAGE_LABEL: Record<LanguageSetting, StringKey> = {
  system: 'profile.languageSystem',
  es: 'profile.languageEs',
  en: 'profile.languageEn',
};

/** "Sistema", "Español" or "English". */
export function languageLabel(language: LanguageSetting): string {
  return t(LANGUAGE_LABEL[language]);
}

/** A clear message for a failed backup action. */
export function backupErrorMessage(code: BackupFailure): string {
  return t(`backup.error.${code}` as StringKey);
}

/** The import confirmation text, with the extra line when a workout is in progress. */
export function importConfirmBody(workoutInProgress: boolean): string {
  const body = t('backup.importBody');
  return workoutInProgress ? `${body}\n\n${t('backup.importActiveWorkout')}` : body;
}

/** "9 dic 2026" (local date), for the date of a record. */
export function recordDateLabel(iso: string): string {
  const d = new Date(iso);
  return t('records.date', {
    day: d.getDate(),
    month: t(`date.monthAbbr.${d.getMonth()}` as StringKey),
    year: d.getFullYear(),
  });
}
