import { useLocales } from 'expo-localization';
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';

import type { LanguageSetting, WeightUnit } from '../services';
import { resolveLanguage, setLanguage, type Language } from './i18n';

export interface Locale {
  /** The language shown: the setting, or the device's with 'system'. */
  language: Language;
  /** The stored choice ('system', 'es' or 'en'). */
  languageSetting: LanguageSetting;
  /** The weight unit shown (weights are always stored in kg). */
  unit: WeightUnit;
  /** Applies new settings at once (Perfil, the stored settings after startup or an import). */
  apply: (prefs: { language?: LanguageSetting; unit?: WeightUnit }) => void;
}

const LocaleContext = createContext<Locale | null>(null);

/**
 * Holds the language and the weight unit for the whole app (see i18n.ts for how `t()` follows
 * it). Until the settings are read it follows the device language, in kg. Device language
 * changes are followed too (`useLocales` re-renders on them).
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locales = useLocales();
  const [languageSetting, setLanguageSetting] = useState<LanguageSetting>('system');
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const language = resolveLanguage(languageSetting, locales[0]?.languageCode);
  // Set while rendering, before any child renders, so every `t()` below reads it. Idempotent:
  // the value is derived from this render's state.
  setLanguage(language);

  const apply = useCallback((prefs: { language?: LanguageSetting; unit?: WeightUnit }) => {
    if (prefs.language !== undefined) setLanguageSetting(prefs.language);
    if (prefs.unit !== undefined) setUnit(prefs.unit);
  }, []);

  const value = useMemo(
    () => ({ language, languageSetting, unit, apply }),
    [language, languageSetting, unit, apply],
  );
  return <LocaleContext value={value}>{children}</LocaleContext>;
}

/**
 * The current language and weight unit. Every screen calls this, so a change in Perfil
 * re-renders it at once with the new texts and units.
 */
export function useLocale(): Locale {
  const locale = use(LocaleContext);
  if (!locale) throw new Error('useLocale must be used inside LocaleProvider');
  return locale;
}
