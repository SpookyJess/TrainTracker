import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { getAppSettings, updateAppSettings, type AppSettings } from '../../services';
import { useDatabase } from '../AppDataProvider';
import { useLocale } from '../LocaleProvider';
import { t } from '../strings';
import { enqueue } from './writeQueue';

/**
 * The app settings, reloaded on focus. `update` shows the change at once and stores it through
 * the shared write queue (taps are written in order); once no write is pending the stored
 * settings replace the optimistic ones. The language and the unit also go to LocaleProvider at
 * once, so every screen re-renders in them; other settings reach the screens that read them on
 * focus (e.g. the workout's weight step).
 */
export function useSettings() {
  const db = useDatabase();
  const [settings, setSettingsState] = useState<AppSettings | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const latest = useRef<AppSettings | undefined>(undefined);
  const pending = useRef(0);
  const live = useRef(false);
  const { apply } = useLocale();

  const setSettings = useCallback(
    (s: AppSettings) => {
      latest.current = s;
      setSettingsState(s);
      apply({ language: s.language, unit: s.unit });
    },
    [apply],
  );

  const reload = useCallback(() => {
    enqueue(() => getAppSettings(db)).then(
      (s) => {
        if (!live.current) return;
        setError(null);
        if (pending.current === 0) setSettings(s);
      },
      (e: unknown) => {
        if (live.current) setError(e instanceof Error ? e : new Error(String(e)));
      },
    );
  }, [db, setSettings]);

  useFocusEffect(
    useCallback(() => {
      live.current = true;
      reload();
      return () => {
        live.current = false;
      };
    }, [reload]),
  );

  /** Applies `patch` (or the patch computed from the latest settings) and stores it. */
  const update = useCallback(
    (patch: Partial<AppSettings> | ((current: AppSettings) => Partial<AppSettings>)) => {
      const current = latest.current;
      if (!current) return;
      const values = typeof patch === 'function' ? patch(current) : patch;
      setSettings({ ...current, ...values });
      pending.current += 1;
      enqueue(() => updateAppSettings(db, values))
        .catch((e: unknown) => {
          Alert.alert(t('common.error'), e instanceof Error ? e.message : String(e));
        })
        .finally(() => {
          pending.current -= 1;
          if (pending.current === 0) reload();
        });
    },
    [db, reload, setSettings],
  );

  return { settings, error, update, reload };
}
