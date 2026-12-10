// Pure helpers for typing a number into a stepper value (tap the number to type it).
// Pure modules imported directly, so this file stays testable in plain Jest.
import { kgToLb, lbToKg, roundKg } from '../domain/units';
import type { WeightUnit } from '../domain/types';
import { getLanguage, type Language } from './i18n';

/** Limits and precision of a typed value, in the unit shown on screen. */
export interface NumberInputRules {
  min: number;
  max: number;
  /** Decimals kept: 0 for reps, sets, seconds and cm. */
  decimals: number;
}

/** Digits with at most one decimal separator (comma or dot), and at least one digit. */
const NUMBER = /^(\d+[.,]?\d*|[.,]\d+)$/;

/**
 * The value typed in a number field, or null when it is empty or not a number (the field then
 * keeps its previous value). A comma or a dot is the decimal separator in any language, and
 * spaces are ignored. The result is rounded to `decimals`, then clamped to `min`..`max`.
 */
export function parseTypedNumber(text: string, rules: NumberInputRules): number | null {
  const clean = text.replace(/\s/g, '');
  if (!NUMBER.test(clean)) return null;
  const n = Number(clean.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const f = 10 ** rules.decimals;
  const rounded = Math.round(n * f) / f;
  return Math.min(rules.max, Math.max(rules.min, rounded));
}

/**
 * The text a number field starts with: the value with at most `decimals` decimals, the
 * language's decimal separator and no thousands grouping (so it reads back as the same
 * number). Empty for no value.
 */
export function numberInputText(
  n: number | null,
  decimals: number,
  language: Language = getLanguage(),
): string {
  if (n === null) return '';
  const f = 10 ** decimals;
  const text = String(Math.round(n * f) / f);
  return language === 'en' ? text : text.replace('.', ',');
}

/** Highest weight a set takes by typing, per unit. */
const WEIGHT_MAX: Record<WeightUnit, number> = { kg: 1000, lb: 2200 };

/** A set's weight, typed in the display unit: kg with two decimals, lb with one (as shown). */
export function weightInputRules(unit: WeightUnit): NumberInputRules {
  return { min: 0, max: WEIGHT_MAX[unit], decimals: unit === 'lb' ? 1 : 2 };
}

/** A stored weight (kg) in the display unit, for the field to start from. */
export function weightInputValue(kg: number | null, unit: WeightUnit): number | null {
  if (kg === null) return null;
  return unit === 'lb' ? kgToLb(kg) : kg;
}

/**
 * A weight typed in the display unit, in kg for storing. Rounded like the steppers
 * (`roundKg`), so 135 typed in lb shows back as exactly "135".
 */
export function typedWeightToKg(value: number, unit: WeightUnit): number {
  return roundKg(unit === 'lb' ? lbToKg(value) : value);
}
