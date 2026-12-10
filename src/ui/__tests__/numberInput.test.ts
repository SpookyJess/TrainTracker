import { kgToLb, lbToKg } from '../../domain/units';
import { weightNumber } from '../format';
import { setLanguage } from '../i18n';
import {
  numberInputText,
  parseTypedNumber,
  typedWeightToKg,
  weightInputRules,
  weightInputValue,
} from '../numberInput';

afterEach(() => setLanguage('es'));

const REPS = { min: 0, max: 999, decimals: 0 };
const KG = { min: 0, max: 1000, decimals: 2 };

describe('parseTypedNumber', () => {
  it('accepts a comma or a dot as the decimal separator, whatever the language', () => {
    expect(parseTypedNumber('62,5', KG)).toBe(62.5);
    expect(parseTypedNumber('62.5', KG)).toBe(62.5);
    setLanguage('en');
    expect(parseTypedNumber('62,5', KG)).toBe(62.5);
    expect(parseTypedNumber('62.5', KG)).toBe(62.5);
  });

  it('ignores spaces, including non-breaking ones', () => {
    expect(parseTypedNumber(' 1 2 0 ', REPS)).toBe(120);
    expect(parseTypedNumber(' 62,5 ', KG)).toBe(62.5);
  });

  it('accepts a bare leading or trailing separator', () => {
    expect(parseTypedNumber(',5', KG)).toBe(0.5);
    expect(parseTypedNumber('5.', KG)).toBe(5);
  });

  it('clamps to the min and max', () => {
    expect(parseTypedNumber('5000', KG)).toBe(1000);
    expect(parseTypedNumber('0', { min: 1, max: 10, decimals: 0 })).toBe(1);
    expect(parseTypedNumber('25', { min: 1, max: 10, decimals: 0 })).toBe(10);
  });

  it('rounds to the precision', () => {
    expect(parseTypedNumber('7,6', REPS)).toBe(8);
    expect(parseTypedNumber('7.4', REPS)).toBe(7);
    expect(parseTypedNumber('61,235', KG)).toBe(61.24);
    expect(parseTypedNumber('0.1', { min: 0, max: 10, decimals: 1 })).toBe(0.1);
  });

  it('returns null for empty or invalid input', () => {
    for (const text of [
      '',
      '   ',
      ',',
      '.',
      'abc',
      '1,2,3',
      '1.2.3',
      '1,2.3',
      '-5',
      '+5',
      '1e3',
      '5kg',
    ]) {
      expect(parseTypedNumber(text, KG)).toBeNull();
    }
  });
});

describe('numberInputText', () => {
  it('writes the number with the language decimal separator and no grouping', () => {
    expect(numberInputText(62.5, 2)).toBe('62,5');
    expect(numberInputText(2010, 2)).toBe('2010');
    expect(numberInputText(61.235, 2)).toBe('61,24');
    expect(numberInputText(8, 0)).toBe('8');
    setLanguage('en');
    expect(numberInputText(62.5, 2)).toBe('62.5');
    expect(numberInputText(2010.5, 1)).toBe('2010.5');
  });

  it('is empty for no value', () => {
    expect(numberInputText(null, 2)).toBe('');
  });

  it('reads back through parseTypedNumber', () => {
    for (const lang of ['es', 'en'] as const) {
      setLanguage(lang);
      expect(parseTypedNumber(numberInputText(1234.5, 2), { ...KG, max: 5000 })).toBe(1234.5);
    }
  });
});

describe('weights typed in the display unit', () => {
  it('kg keep two decimals; lb one, as shown', () => {
    expect(weightInputRules('kg').decimals).toBe(2);
    expect(weightInputRules('lb').decimals).toBe(1);
    expect(weightInputRules('kg').min).toBe(0);
  });

  it('typing 135 in lb stores the kg that shows back as exactly 135', () => {
    const kg = typedWeightToKg(135, 'lb');
    expect(kg).toBeCloseTo(lbToKg(135), 8);
    expect(weightNumber(kg, 'lb')).toBe('135');
    expect(kgToLb(kg)).toBeCloseTo(135, 6);
    expect(weightInputValue(kg, 'lb')).toBe(135);
  });

  it('a typed lb value with a decimal shows back the same', () => {
    const typed = parseTypedNumber('137,5', weightInputRules('lb'));
    expect(typed).toBe(137.5);
    expect(weightNumber(typedWeightToKg(137.5, 'lb'), 'lb')).toBe('137,5');
  });

  it('kg are stored as typed, without float noise', () => {
    expect(typedWeightToKg(62.5, 'kg')).toBe(62.5);
    expect(typedWeightToKg(0.1 + 0.2, 'kg')).toBe(0.3);
  });

  it('the input starts from the stored weight in the display unit', () => {
    expect(weightInputValue(62.5, 'kg')).toBe(62.5);
    expect(weightInputValue(60, 'lb')).toBeCloseTo(132.277, 3);
    expect(weightInputValue(null, 'kg')).toBeNull();
  });
});
