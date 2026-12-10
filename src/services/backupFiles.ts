// Backup files on the device: export to a JSON file and share it, or pick a JSON file and
// import it. The only module that touches expo-file-system, expo-sharing and
// expo-document-picker (see eslint.config.js).
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { BackupError, exportBackup, importBackup, type BackupErrorCode } from '../backup/backup';
import type { SqlDatabase } from '../db/SqlDatabase';

/**
 * Why a backup action failed. The BackupError codes, plus:
 * - `read_failed`: the picked file could not be read;
 * - `share_unavailable`: the device has no share sheet;
 * - `unknown`: anything else (writing the file, the share sheet failing).
 */
export type BackupFailure = BackupErrorCode | 'read_failed' | 'share_unavailable' | 'unknown';

/** A failed backup action, with a code the UI turns into a message. */
export class BackupFileError extends Error {
  readonly code: BackupFailure;
  constructor(code: BackupFailure, message?: string) {
    super(message ?? code);
    this.name = 'BackupFileError';
    this.code = code;
    Object.setPrototypeOf(this, BackupFileError.prototype);
  }
}

/** The failure code of any error thrown by this module (or by the backup layer). */
export function backupFailureCode(e: unknown): BackupFailure {
  if (e instanceof BackupFileError || e instanceof BackupError) return e.code;
  return 'unknown';
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** "traintracker-2026-12-10.json", from the local date of `now`. */
export function backupFileName(now: Date): string {
  return `traintracker-${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}.json`;
}

const JSON_MIME = 'application/json';
const BACKUP_FILE_PATTERN = /^traintracker-\d{4}-\d{2}-\d{2}\.json$/;

/** Throws BackupFileError('share_unavailable') when the device has no share sheet. */
export async function assertCanShare(): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new BackupFileError('share_unavailable');
}

/**
 * Exporting is split in three steps so that only the database read has to run in the UI's
 * write queue: the file write and the share sheet (which may stay open for a long time) run
 * outside it.
 *
 * Step 1, the database read: every user data table as JSON.
 */
export function exportBackupJson(db: SqlDatabase, now: Date): Promise<string> {
  return exportBackup(db, () => now.toISOString());
}

/** Deletes earlier backup exports left in the cache directory. Best effort: never throws. */
function deleteOldExports(): void {
  try {
    for (const entry of Paths.cache.list()) {
      if (entry instanceof File && BACKUP_FILE_PATTERN.test(entry.name)) {
        try {
          entry.delete();
        } catch {
          // A file that cannot be deleted is left for the system to clear.
        }
      }
    }
  } catch {
    // Listing failed: nothing to clean up.
  }
}

/**
 * Step 2: deletes older `traintracker-*.json` exports from the cache directory, then writes
 * `json` to `traintracker-YYYY-MM-DD.json` there. Returns the file's URI.
 */
export async function writeBackupFile(json: string, now: Date): Promise<string> {
  deleteOldExports();
  try {
    const file = new File(Paths.cache, backupFileName(now));
    file.create({ overwrite: true });
    await file.write(json);
    return file.uri;
  } catch (e) {
    throw new BackupFileError('unknown', e instanceof Error ? e.message : String(e));
  }
}

/** Step 3: opens the system share sheet with the file. Resolves when the sheet closes. */
export async function shareBackupFile(uri: string): Promise<void> {
  try {
    await Sharing.shareAsync(uri, { mimeType: JSON_MIME, UTI: 'public.json' });
  } catch (e) {
    throw new BackupFileError('unknown', e instanceof Error ? e.message : String(e));
  }
}

/** A backup file the user picked, already read; not yet validated. */
export interface PickedBackup {
  name: string;
  text: string;
}

/**
 * Opens the system file picker for a JSON file and reads it. Null when the user cancels.
 * Throws BackupFileError('read_failed') when the file cannot be read. The picker's cache copy is
 * deleted once read. Nothing is imported yet.
 */
export async function pickBackupFile(): Promise<PickedBackup | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Some providers report .json files as plain text or a generic binary type.
    type: [JSON_MIME, 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    const text = await file.text();
    return { name: asset.name, text };
  } catch (e) {
    throw new BackupFileError('read_failed', e instanceof Error ? e.message : String(e));
  } finally {
    // The picker copied the file into the cache (copyToCacheDirectory); the text is all we need.
    try {
      file.delete();
    } catch {
      // Left for the system to clear.
    }
  }
}

/**
 * Replaces all user data with the backup's contents. Validation runs first and the writes run
 * in one transaction, so a failure (BackupError, rethrown as is) leaves the data unchanged.
 */
export async function restoreBackup(db: SqlDatabase, text: string): Promise<void> {
  await importBackup(db, text);
}
