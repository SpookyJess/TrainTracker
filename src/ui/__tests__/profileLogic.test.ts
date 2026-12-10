import { LB_STEP_KG } from '../../services/settings';
import {
  BAR_RULES,
  backupErrorMessage,
  bmiText,
  bodyWeightText,
  heightText,
  importConfirmBody,
  KG_PER_LB,
  languageLabel,
  recordDateLabel,
  sameStep,
  stepBar,
  stepBodyWeight,
  stepHeight,
  togglePlate,
  typedBodyWeight,
  weightStepLabel,
  weightStepOptions,
} from '../profile/logic';

describe('profile logic', () => {
  it('stores a typed body weight in kg, clamped to the limits', () => {
    expect(typedBodyWeight(72.5, 'kg')).toBe(72.5);
    expect(typedBodyWeight(5, 'kg')).toBe(20);
    expect(typedBodyWeight(900, 'kg')).toBe(300);
    // 160 lb typed shows back as 160 lb
    expect(bodyWeightText(typedBodyWeight(160, 'lb'), 'lb')).toBe('160 lb');
    expect(typedBodyWeight(10, 'lb')).toBe(20);
  });

  it('steps the body weight by 0,5 kg on the grid, starting at 70', () => {
    expect(stepBodyWeight(null, 1, 'kg')).toBe(70);
    expect(stepBodyWeight(null, -1, 'kg')).toBe(70);
    expect(stepBodyWeight(72.5, 1, 'kg')).toBe(73);
    expect(stepBodyWeight(72.5, -1, 'kg')).toBe(72);
    // Off the grid (e.g. imported): snaps to the next grid point in that direction.
    expect(stepBodyWeight(72.3, 1, 'kg')).toBe(72.5);
    expect(stepBodyWeight(72.3, -1, 'kg')).toBe(72);
    expect(stepBodyWeight(20, -1, 'kg')).toBe(20);
    expect(stepBodyWeight(300, 1, 'kg')).toBe(300);
  });

  it('steps the body weight by exactly 1 lb without drift', () => {
    expect(KG_PER_LB).toBeCloseTo(0.45359237, 12);
    let kg = 160 * KG_PER_LB;
    for (let i = 0; i < 50; i++) kg = stepBodyWeight(kg, 1, 'lb');
    expect(kg / KG_PER_LB).toBeCloseTo(210, 4);
    for (let i = 0; i < 50; i++) kg = stepBodyWeight(kg, -1, 'lb');
    expect(kg / KG_PER_LB).toBeCloseTo(160, 4);
  });

  it('steps the height by whole cm, starting at 170', () => {
    expect(stepHeight(null, 1)).toBe(170);
    expect(stepHeight(178, 1)).toBe(179);
    expect(stepHeight(178, -1)).toBe(177);
    expect(stepHeight(100, -1)).toBe(100);
    expect(stepHeight(250, 1)).toBe(250);
  });

  it('formats body data and the BMI', () => {
    expect(bodyWeightText(72.5, 'kg')).toBe('72,5 kg');
    expect(bodyWeightText(null, 'kg')).toBe('–');
    expect(heightText(178)).toBe('178 cm');
    expect(heightText(null)).toBe('–');
    expect(bmiText(72.5, 178)).toBe('IMC 22,9: Normal');
    expect(bmiText(50, 180)).toBe('IMC 15,4: Bajo peso');
    expect(bmiText(90, 178)).toBe('IMC 28,4: Sobrepeso');
    expect(bmiText(110, 175)).toBe('IMC 35,9: Obesidad');
    // 24,98 shows as 25,0: the category follows the shown value.
    expect(bmiText(80.94, 180)).toBe('IMC 25,0: Sobrepeso');
    expect(bmiText(null, 178)).toBe('Añade peso y altura');
    expect(bmiText(72.5, null)).toBe('Añade peso y altura');
  });

  it('offers the weight steps of each unit', () => {
    expect(weightStepOptions('kg').map((o) => o.label)).toEqual([
      '1 kg',
      '1,25 kg',
      '2,5 kg',
      '5 kg',
    ]);
    const lb = weightStepOptions('lb');
    expect(lb.map((o) => o.label)).toEqual(['2,5 lb', '5 lb', '10 lb']);
    // The 5 lb choice is the service's exact default lb step.
    expect(sameStep(lb[1].kg, LB_STEP_KG)).toBe(true);
    expect(weightStepLabel(LB_STEP_KG, 'lb')).toBe('5 lb');
    expect(weightStepLabel(2.5, 'kg')).toBe('2,5 kg');
    expect(sameStep(2.5, LB_STEP_KG)).toBe(false);
  });

  it('labels languages, backup errors and the import confirmation', () => {
    expect(['system', 'es', 'en'].map((l) => languageLabel(l as 'system'))).toEqual([
      'Sistema',
      'Español',
      'English',
    ]);
    expect(backupErrorMessage('wrong_app')).toBe(
      'Este archivo no es una copia de seguridad de TrainTracker.',
    );
    for (const code of [
      'invalid_json',
      'wrong_app',
      'future_version',
      'invalid_data',
      'read_failed',
      'share_unavailable',
      'unknown',
    ] as const) {
      expect(backupErrorMessage(code)).not.toMatch(/^backup\./);
    }
    expect(importConfirmBody(false)).toBe('Esto reemplaza todos tus datos.');
    expect(importConfirmBody(true)).toBe(
      'Esto reemplaza todos tus datos.\n\nTienes un entreno en curso: también se reemplaza.',
    );
  });

  it('dates a record by its local day', () => {
    expect(recordDateLabel(new Date(2026, 11, 9, 23, 30).toISOString())).toBe('9 dic 2026');
  });
});

describe('Mi gimnasio', () => {
  it('toggles a plate size in or out of the list', () => {
    expect(togglePlate([25, 20, 10], 15)).toEqual([25, 20, 10, 15]);
    expect(togglePlate([25, 20, 10], 20)).toEqual([25, 10]);
    expect(togglePlate([], 1.25)).toEqual([1.25]);
  });

  it('steps the bar on its grid, within limits', () => {
    expect(stepBar(20, 1, 'kg')).toBe(22.5);
    expect(stepBar(20, -1, 'kg')).toBe(17.5);
    expect(stepBar(7, 1, 'kg')).toBe(7.5);
    expect(stepBar(7, -1, 'kg')).toBe(5);
    expect(stepBar(BAR_RULES.kg.min, -1, 'kg')).toBe(BAR_RULES.kg.min);
    expect(stepBar(BAR_RULES.kg.max, 1, 'kg')).toBe(BAR_RULES.kg.max);
    expect(stepBar(45, 1, 'lb')).toBe(50);
    expect(stepBar(33, -1, 'lb')).toBe(30);
  });
});
