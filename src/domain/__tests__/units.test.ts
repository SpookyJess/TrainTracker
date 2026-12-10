import { KG_PER_LB, kgToLb, lbToKg, roundKg, stepWeight } from '../units';

describe('units', () => {
  it('converts kg to lb', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 2);
  });

  it('converts lb to kg', () => {
    expect(lbToKg(220.462)).toBeCloseTo(100, 2);
  });

  it('steps weight up', () => {
    expect(stepWeight(60, 2.5, 1)).toBe(62.5);
  });

  it('never goes negative', () => {
    expect(stepWeight(1, 2.5, -1)).toBe(0);
  });

  it('avoids floating point error', () => {
    expect(stepWeight(0.1 + 0.2, 0.1, 1)).toBe(0.4);
  });

  it('uses the exact pound and rounds stored kg to 1e-9 kg', () => {
    expect(lbToKg(1)).toBe(KG_PER_LB);
    expect(kgToLb(KG_PER_LB * 135)).toBeCloseTo(135, 10);
    expect(roundKg(61.23496995000001)).toBe(61.23496995);
    expect(roundKg(0.1 + 0.2)).toBe(0.3);
    expect(stepWeight(roundKg(lbToKg(135)), lbToKg(5), 1)).toBe(roundKg(lbToKg(140)));
  });
});
