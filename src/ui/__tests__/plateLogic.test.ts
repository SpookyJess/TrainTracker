import { calculatePlates } from '../../domain/plates';
import type { SetPlates } from '../../services/plates';
import { setLanguage } from '../i18n';
import {
  plateA11yLabel,
  plateCaption,
  plateColor,
  plateLegend,
  plateNote,
  PLATE_CHOICES,
} from '../plates/logic';

function load(target: number, bar: number, plates: number[], unit: 'kg' | 'lb'): SetPlates {
  const l = calculatePlates(target, bar, plates);
  return { ...l, unit, barWeight: bar, achievedTotalKg: l.achievedTotal };
}

const KG = [25, 20, 15, 10, 5, 2.5, 1.25];

describe('plateColor', () => {
  it('colors kg plates like competition plates', () => {
    expect(plateColor(25, 'kg')).toBe('push');
    expect(plateColor(20, 'kg')).toBe('pull');
    expect(plateColor(15, 'kg')).toBe('legs');
    expect(plateColor(10, 'kg')).toBe('core');
    expect(plateColor(5, 'kg')).toBe('white');
    expect(plateColor(2.5, 'kg')).toBe('chrome');
    expect(plateColor(1.25, 'kg')).toBe('chrome');
    expect(plateColor(0.5, 'kg')).toBe('chrome');
  });

  it('colors lb plates by their kg match', () => {
    expect(plateColor(55, 'lb')).toBe('push');
    expect(plateColor(45, 'lb')).toBe('pull');
    expect(plateColor(35, 'lb')).toBe('legs');
    expect(plateColor(25, 'lb')).toBe('core');
    expect(plateColor(10, 'lb')).toBe('white');
    expect(plateColor(5, 'lb')).toBe('chrome');
    expect(plateColor(2.5, 'lb')).toBe('chrome');
  });

  it('puts odd sizes with the next smaller standard plate', () => {
    expect(plateColor(50, 'kg')).toBe('push');
    expect(plateColor(12.5, 'kg')).toBe('core');
    expect(plateColor(7.5, 'kg')).toBe('white');
    expect(plateColor(100, 'lb')).toBe('push');
  });

  it('offers the standard sizes plus the small ones as choices', () => {
    expect(PLATE_CHOICES.kg).toEqual([25, 20, 15, 10, 5, 2.5, 1.25, 0.5]);
    expect(PLATE_CHOICES.lb).toEqual([55, 45, 35, 25, 10, 5, 2.5]);
  });
});

describe('plate texts', () => {
  afterEach(() => setLanguage('es'));

  it('builds the legend with counts, largest first', () => {
    expect(plateLegend(load(82.5, 20, KG, 'kg'))).toEqual([
      { plate: 25, label: '25', color: 'push' },
      { plate: 5, label: '5', color: 'white' },
      { plate: 1.25, label: '1,25', color: 'chrome' },
    ]);
    expect(plateLegend(load(120, 20, KG, 'kg'))).toEqual([
      { plate: 25, label: '2 × 25', color: 'push' },
    ]);
  });

  it('writes the caption with the bar', () => {
    expect(plateCaption(load(82.5, 20, KG, 'kg'))).toBe('Por lado, con barra de 20');
    setLanguage('en');
    expect(plateCaption(load(135, 45, [45], 'lb'))).toBe('Per side, on a 45 bar');
  });

  it('adds a note only when the load is not exact or below the bar', () => {
    expect(plateNote(load(82.5, 20, KG, 'kg'))).toBeNull();
    expect(plateNote(load(82.5, 20, [25, 5, 2.5], 'kg'))).toBe(
      'Con tus discos: 80 kg (faltan 2,5)',
    );
    expect(plateNote(load(15, 20, KG, 'kg'))).toBe('Solo la barra');
    setLanguage('en');
    expect(plateNote(load(82.5, 20, [25, 5, 2.5], 'kg'))).toBe(
      'With your plates: 80 kg (2.5 short)',
    );
    expect(plateNote(load(15, 20, KG, 'kg'))).toBe('Just the bar');
  });

  it('describes the whole load for screen readers', () => {
    expect(plateA11yLabel(load(82.5, 20, KG, 'kg'))).toBe(
      'Discos por lado: 25, 5 y 1,25 kg, con barra de 20 kg',
    );
    expect(plateA11yLabel(load(120, 20, KG, 'kg'))).toBe(
      'Discos por lado: 2 de 25 kg, con barra de 20 kg',
    );
    expect(plateA11yLabel(load(82.5, 20, [25, 5, 2.5], 'kg'))).toBe(
      'Discos por lado: 25 y 5 kg, con barra de 20 kg. Con tus discos: 80 kg (faltan 2,5)',
    );
    expect(plateA11yLabel(load(15, 20, KG, 'kg'))).toBe('Solo la barra, de 20 kg');
    setLanguage('en');
    expect(plateA11yLabel(load(135, 45, [45], 'lb'))).toBe(
      'Plates per side: 45 lb, on a 45 lb bar',
    );
  });
});
