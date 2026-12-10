// The language the app is shown in.
//
// How it works:
// - The effective language is the Perfil setting when it is 'es' or 'en'; with 'system' it is
//   the device's language ('es*' -> Spanish, anything else -> English).
// - `LocaleProvider` (src/ui/LocaleProvider.tsx) works it out and stores it here with
//   `setLanguage` while it renders, before any screen below it renders. `t()` and the formatters
//   read it with `getLanguage()`, so the pure helpers (format.ts, */logic.ts) need no extra
//   parameter.
// - Changing the language changes the provider's context value. Every screen calls
//   `useLocale()`, so they all re-render at once and their `t()` calls pick up the new language
//   (no component is memoized; FlatLists get the language as `extraData`).
//
// No React or Expo here, so it is unit tested.
import type { Language, LanguageSetting } from '../services/settings';

export type { Language };

/** 'es', 'es-ES', 'es_MX'... -> 'es'; anything else (or nothing) -> 'en'. */
export function languageFromCode(code: string | null | undefined): Language {
  return code && code.toLowerCase().startsWith('es') ? 'es' : 'en';
}

/** The language to show: the setting, or the device language when the setting is 'system'. */
export function resolveLanguage(
  setting: LanguageSetting,
  deviceCode: string | null | undefined,
): Language {
  return setting === 'system' ? languageFromCode(deviceCode) : setting;
}

let current: Language = 'es';

/** The language `t()` and the formatters use right now. */
export function getLanguage(): Language {
  return current;
}

/** Sets the current language (LocaleProvider, and tests). */
export function setLanguage(language: Language): void {
  current = language;
}
