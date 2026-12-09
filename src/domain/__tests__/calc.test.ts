import { bmi, bmiCategory, estimate1RM } from '../calc';

describe('estimate1RM', () => {
  it('returns the weight for a single rep', () => {
    expect(estimate1RM(100, 1)).toBe(100);
  });

  it('applies Epley for multiple reps', () => {
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2);
  });

  it('returns 0 for invalid reps or weight', () => {
    expect(estimate1RM(100, 0)).toBe(0);
    expect(estimate1RM(0, 10)).toBe(0);
  });
});

describe('bmi', () => {
  it('computes BMI', () => {
    expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
  });

  it('returns null for invalid height', () => {
    expect(bmi(70, 0)).toBeNull();
  });
});

describe('bmiCategory', () => {
  it('uses WHO thresholds', () => {
    expect(bmiCategory(18.4)).toBe('underweight');
    expect(bmiCategory(18.5)).toBe('normal');
    expect(bmiCategory(25)).toBe('overweight');
    expect(bmiCategory(30)).toBe('obese');
  });
});
