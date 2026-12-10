import { longDate } from '../format';
import { monthCount, monthTitle, sessionSubtitle } from '../history/logic';
import { getLanguage, languageFromCode, resolveLanguage, setLanguage } from '../i18n';
import { bmiText, recordDateLabel } from '../profile/logic';
import { sessionDateLabel } from '../stats/logic';
import {
  en,
  equipmentLabel,
  es,
  LABEL_MAPS,
  muscleGroupLabel,
  muscleLabel,
  t,
  tCount,
  type StringKey,
} from '../strings';

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('es and en strings', () => {
  it('have exactly the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  });

  it('use the same placeholders in every key', () => {
    const mismatches = (Object.keys(es) as StringKey[]).filter(
      (key) => placeholders(es[key]).join() !== placeholders(en[key]).join(),
    );
    expect(mismatches).toEqual([]);
  });

  it('have no empty texts', () => {
    expect(Object.values(en).filter((v) => v.trim() === '')).toEqual([]);
  });

  it('translate every muscle-group, muscle and equipment key', () => {
    for (const map of Object.values(LABEL_MAPS)) {
      expect(Object.keys(map.en).sort()).toEqual(Object.keys(map.es).sort());
    }
  });
});

describe('effective language', () => {
  it('maps device language codes: Spanish variants to es, anything else to en', () => {
    expect(languageFromCode('es')).toBe('es');
    expect(languageFromCode('es-MX')).toBe('es');
    expect(languageFromCode('ES')).toBe('es');
    expect(languageFromCode('en')).toBe('en');
    expect(languageFromCode('fr')).toBe('en');
    expect(languageFromCode(null)).toBe('en');
    expect(languageFromCode(undefined)).toBe('en');
  });

  it('uses the setting, or the device language with "system"', () => {
    expect(resolveLanguage('es', 'en-US')).toBe('es');
    expect(resolveLanguage('en', 'es-ES')).toBe('en');
    expect(resolveLanguage('system', 'es-ES')).toBe('es');
    expect(resolveLanguage('system', 'de-DE')).toBe('en');
  });
});

describe('t() follows the current language', () => {
  afterEach(() => setLanguage('es'));

  it('switches texts, labels and plurals', () => {
    expect(getLanguage()).toBe('es');
    expect(t('tabs.history')).toBe('Historial');
    expect(tCount('count.workouts', 1)).toBe('1 entreno');
    setLanguage('en');
    expect(t('tabs.history')).toBe('History');
    expect(t('workout.finishBody', { done: 3, total: 9 })).toBe('3 of 9 sets completed.');
    expect(tCount('count.workouts', 1)).toBe('1 workout');
    expect(tCount('count.exercises', 4)).toBe('4 exercises');
    expect(muscleGroupLabel('legs')).toBe('Legs');
    expect(muscleLabel('hamstrings')).toBe('Hamstrings');
    expect(equipmentLabel('barbell')).toBe('Barbell');
    expect(muscleGroupLabel('unknown')).toBe('unknown');
  });

  it('translates dates; the week still starts on Monday', () => {
    const wed = new Date(2026, 11, 9, 18, 30);
    const session = {
      id: 1,
      name: null,
      startedAt: wed.toISOString(),
      durationMin: 58,
      exerciseCount: 6,
      family: null,
    };
    expect(longDate(wed)).toBe('Miércoles, 9 de diciembre');
    expect(sessionSubtitle(session)).toBe('Mié 9, 58 min, 6 ejercicios');
    expect(monthTitle({ year: 2026, month: 12 })).toBe('Diciembre 2026');
    setLanguage('en');
    expect(longDate(wed)).toBe('Wednesday, December 9');
    expect(sessionSubtitle(session)).toBe('Wed 9, 58 min, 6 exercises');
    expect(monthTitle({ year: 2026, month: 12 })).toBe('December 2026');
    expect(monthCount(5, 12)).toBe('5 workouts in December');
    expect(sessionDateLabel(wed.toISOString())).toBe('Wed, Dec 9');
    expect(recordDateLabel(wed.toISOString())).toBe('Dec 9, 2026');
    expect(t('date.weekdayShort.1')).toBe('M');
  });

  it('writes the BMI with the language decimal separator', () => {
    expect(bmiText(80, 178.9)).toBe('IMC 25,0: Sobrepeso');
    setLanguage('en');
    expect(bmiText(80, 178.9)).toBe('BMI 25.0: Overweight');
  });
});
