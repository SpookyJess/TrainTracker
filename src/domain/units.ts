/** 1 lb in kg, exactly (international pound). */
export const KG_PER_LB = 0.45359237;

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/**
 * A stored weight in kg, rounded to 1e-9 kg. Fine enough that weights stepped in lb (5 lb is
 * 2.26796185 kg) read back as the same lb values with no visible drift (the error stays around
 * 1e-7 lb after a hundred steps), coarse enough to drop float noise (0.1 + 0.2 -> 0.3).
 */
export function roundKg(kg: number): number {
  return Math.round(kg * 1e9) / 1e9;
}

export function stepWeight(currentKg: number, stepKg: number, direction: 1 | -1): number {
  return Math.max(0, roundKg(currentKg + direction * stepKg));
}
