// Pure helpers for the Perfil and Récords screens (text comes from strings.ts).
// Pure modules imported directly (not through the services index, which also loads the
// expo-sqlite adapter), so this file stays testable in plain Jest.
import { bmi, bmiCategory, type BmiCategory } from '../../domain/calc';
import { KG_PER_LB, kgToLb } from '../../domain/units';
import type { WeightUnit } from '../../services';
import type { BackupFailure } from '../../services/backupFiles';
import type { LanguageSetting } from '../../services/settings';
import { formatDecimal, formatFixed, weightText } from '../format';
import { typedWeightToKg, type NumberInputRules } from '../numberInput';
import { t, type StringKey } from '../strings';

export { KG_PER_LB };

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

/** The body weight typed in the display unit: one decimal, as shown, within the limits. */
export function bodyWeightInputRules(unit: WeightUnit): NumberInputRules {
  const toUnit = (kg: number) => (unit === 'lb' ? kgToLb(kg) : kg);
  return {
    min: Math.floor(toUnit(BODY_WEIGHT_KG.min) * 10) / 10,
    max: Math.ceil(toUnit(BODY_WEIGHT_KG.max) * 10) / 10,
    decimals: 1,
  };
}

/** The height typed: whole cm within the limits. */
export const HEIGHT_INPUT_RULES: NumberInputRules = {
  min: HEIGHT_CM.min,
  max: HEIGHT_CM.max,
  decimals: 0,
};

/** A body weight typed in the display unit, in kg for storing, clamped to the limits. */
export function typedBodyWeight(value: number, unit: WeightUnit): number {
  const kg = typedWeightToKg(value, unit);
  return Math.min(BODY_WEIGHT_KG.max, Math.max(BODY_WEIGHT_KG.min, kg));
}

/** "72,5 kg", "160 lb" or "–". */
export function bodyWeightText(kg: number | null, unit: WeightUnit): string {
  return kg === null ? t('profile.noValue') : weightText(kg, unit, 1);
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

/** "IMC 22,9: Normal", or "Añade peso y altura" while either is missing. */
export function bmiText(weightKg: number | null, heightCm: number | null): string {
  const value = weightKg !== null && heightCm !== null ? bmi(weightKg, heightCm) : null;
  if (value === null) return t('profile.bmiEmpty');
  // Categorise the shown (rounded) value, so "IMC 25,0" never reads "Normal".
  const shown = Math.round(value * 10) / 10;
  return t('profile.bmi', {
    // Always one decimal: "IMC 25,0".
    value: formatFixed(shown, 1),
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
    ? t('unit.lb', { n: formatDecimal(kgToLb(stepKg)) })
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

/** "9 dic 2026" / "Dec 9, 2026" (local date), for the date of a record. */
export function recordDateLabel(iso: string): string {
  const d = new Date(iso);
  return t('records.date', {
    day: d.getDate(),
    month: t(`date.monthAbbr.${d.getMonth()}` as StringKey),
    year: d.getFullYear(),
  });
}

/** Limits, precision and −/+ step of the bar weight, in the unit shown. */
export const BAR_RULES: Record<WeightUnit, NumberInputRules & { step: number }> = {
  kg: { min: 1, max: 50, decimals: 1, step: 2.5 },
  lb: { min: 1, max: 110, decimals: 1, step: 5 },
};

/** The bar one step lighter or heavier, snapped to the step grid (7 kg + -> 7,5) and clamped. */
export function stepBar(current: number, dir: 1 | -1, unit: WeightUnit): number {
  const { min, max, step } = BAR_RULES[unit];
  const grid = current / step;
  const next = (dir > 0 ? Math.floor(grid + 1e-9) + 1 : Math.ceil(grid - 1e-9) - 1) * step;
  return Math.min(max, Math.max(min, Math.round(next * 100) / 100));
}

/** The plate list with `plate` added, or removed if it was there (the service sorts it). */
export function togglePlate(plates: readonly number[], plate: number): number[] {
  return plates.includes(plate) ? plates.filter((p) => p !== plate) : [...plates, plate];
}
