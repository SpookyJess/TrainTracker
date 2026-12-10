import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { getActiveWorkoutId } from '../../services';
// Not in the services index: it loads the file, sharing and picker native modules.
import {
  assertCanShare,
  backupFailureCode,
  exportBackupJson,
  pickBackupFile,
  restoreBackup,
  shareBackupFile,
  writeBackupFile,
} from '../../services/backupFiles';
import { useDatabase } from '../AppDataProvider';
import { backupErrorMessage, importConfirmBody } from '../profile/logic';
import { t } from '../strings';
import { enqueue } from './writeQueue';

/**
 * How long the export keeps the buttons busy once the share sheet was asked for. The sheet's
 * promise may resolve only when it closes (or, on some devices, never), so the busy flag does
 * not wait for it: this only absorbs a double tap while the sheet is opening.
 */
const SHARE_BUSY_MS = 1000;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const showExportError = (e: unknown) =>
  Alert.alert(t('backup.exportError'), backupErrorMessage(backupFailureCode(e)));

function confirmImport(workoutInProgress: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      t('backup.importTitle'),
      importConfirmBody(workoutInProgress),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
        { text: t('backup.importConfirm'), style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/**
 * Export (share sheet) and import (file picker → confirmation → import) of a backup. One action
 * at a time; only the database work goes through the shared write queue (not the file write,
 * the picker or the share sheet). After a successful import
 * `onImported` runs so the screen reloads; other screens refetch when they gain focus.
 */
export function useBackup(onImported: () => void) {
  const db = useDatabase();
  const busy = useRef(false);
  const [working, setWorking] = useState<'export' | 'import' | null>(null);

  const run = useCallback(async (kind: 'export' | 'import', fn: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setWorking(kind);
    try {
      await fn();
    } finally {
      busy.current = false;
      setWorking(null);
    }
  }, []);

  const exportData = useCallback(
    () =>
      run('export', async () => {
        try {
          await assertCanShare();
          const now = new Date();
          // Only the database read runs in the write queue; an open share sheet must never
          // hold up the writes queued behind it.
          const json = await enqueue(() => exportBackupJson(db, now));
          const uri = await writeBackupFile(json, now);
          const sharing = shareBackupFile(uri);
          sharing.catch(showExportError);
          // Released when the sheet closes or after SHARE_BUSY_MS, whichever comes first.
          await Promise.race([sharing.catch(() => undefined), delay(SHARE_BUSY_MS)]);
        } catch (e) {
          showExportError(e);
        }
      }),
    [db, run],
  );

  const importData = useCallback(
    () =>
      run('import', async () => {
        try {
          const picked = await pickBackupFile();
          if (!picked) return;
          const active = (await enqueue(() => getActiveWorkoutId(db))) !== null;
          if (!(await confirmImport(active))) return;
          await enqueue(() => restoreBackup(db, picked.text));
          onImported();
          Alert.alert(t('backup.imported'));
        } catch (e) {
          Alert.alert(
            t('backup.importError'),
            `${backupErrorMessage(backupFailureCode(e))} ${t('backup.untouched')}`,
          );
        }
      }),
    [db, run, onImported],
  );

  return { working, exportData, importData };
}
