const LB_PER_KG = 2.2046226218;

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb / LB_PER_KG;
}

export function stepWeight(
  currentKg: number,
  stepKg: number,
  direction: 1 | -1,
): number {
  const next = Math.round((currentKg + direction * stepKg) * 100) / 100;
  return Math.max(0, next);
}
