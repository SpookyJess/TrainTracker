/** @jest-environment node */
import { createRoutine } from '../../db/routineRepo';
import { getSetting, setSetting } from '../../db/settingsRepo';
import type { SqlDatabase } from '../../db/SqlDatabase';
import { libraryDb } from '../testing/fixtures';
import {
  backupFailureCode,
  backupFileName,
  BackupFileError,
  assertCanShare,
  exportBackupJson,
  pickBackupFile,
  restoreBackup,
  shareBackupFile,
  writeBackupFile,
} from '../backupFiles';

// In-memory stand-ins for the three Expo modules.
const mockFiles = new Map<string, string>();
const mockFailRead = { value: false };

jest.mock('expo-file-system', () => {
  class File {
    readonly uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
    }
    get name() {
      return this.uri.slice(this.uri.lastIndexOf('/') + 1);
    }
    create(options?: { overwrite?: boolean }) {
      if (mockFiles.has(this.uri) && !options?.overwrite) throw new Error('exists');
      mockFiles.set(this.uri, '');
    }
    async write(content: string) {
      mockFiles.set(this.uri, content);
    }
    async text() {
      if (mockFailRead.value) throw new Error('cannot read');
      const content = mockFiles.get(this.uri);
      if (content === undefined) throw new Error('missing');
      return content;
    }
    delete() {
      if (!mockFiles.delete(this.uri)) throw new Error('missing');
    }
  }
  class Directory {
    readonly uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    /** Files directly inside this directory. */
    list() {
      return [...mockFiles.keys()]
        .filter((u) => u.startsWith(`${this.uri}/`) && !u.slice(this.uri.length + 1).includes('/'))
        .map((u) => new File(u));
    }
  }
  return { File, Directory, Paths: { cache: new Directory('file:///cache') } };
});

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));

/* eslint-disable @typescript-eslint/no-require-imports -- the mocked modules, typed loosely */
const Sharing = require('expo-sharing') as {
  isAvailableAsync: jest.Mock;
  shareAsync: jest.Mock;
};
const DocumentPicker = require('expo-document-picker') as { getDocumentAsync: jest.Mock };
/* eslint-enable @typescript-eslint/no-require-imports */

async function snapshot(db: SqlDatabase) {
  return {
    routines: await db.all('SELECT * FROM routines ORDER BY id'),
    settings: await db.all('SELECT * FROM settings ORDER BY key'),
    workouts: await db.all('SELECT * FROM workouts ORDER BY id'),
  };
}

async function seeded(): Promise<SqlDatabase> {
  const db = await libraryDb();
  await createRoutine(db, 'Pierna', () => '2026-12-01T10:00:00.000Z');
  await setSetting(db, 'unit', 'lb');
  return db;
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return backupFailureCode(e);
  }
  throw new Error('expected a rejection');
}

beforeEach(() => {
  mockFiles.clear();
  mockFailRead.value = false;
  jest.clearAllMocks();
  Sharing.isAvailableAsync.mockResolvedValue(true);
});

describe('backupFileName', () => {
  it('uses the local date, zero padded', () => {
    expect(backupFileName(new Date(2026, 0, 5, 12))).toBe('traintracker-2026-01-05.json');
    // 23:30 local on 9 Dec is already 10 Dec in some zones' UTC terms, but not here: local wins.
    expect(backupFileName(new Date(2026, 11, 9, 23, 30))).toBe('traintracker-2026-12-09.json');
    expect(backupFileName(new Date(2026, 11, 10, 0, 30))).toBe('traintracker-2026-12-10.json');
  });
});

const DEC_10 = new Date(2026, 11, 10, 9, 0);
const DEC_10_URI = 'file:///cache/traintracker-2026-12-10.json';

describe('export steps', () => {
  it('writes the backup to the cache directory and shares it as JSON', async () => {
    const db = await seeded();
    const json = await exportBackupJson(db, DEC_10);
    const uri = await writeBackupFile(json, DEC_10);
    expect(uri).toBe(DEC_10_URI);
    const parsed = JSON.parse(mockFiles.get(uri) ?? '');
    expect(parsed.app).toBe('gym-app');
    expect(parsed.exportedAt).toBe(DEC_10.toISOString());
    expect(parsed.tables.routines).toHaveLength(1);

    await shareBackupFile(uri);
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      uri,
      expect.objectContaining({ mimeType: 'application/json' }),
    );
  });

  it('deletes earlier exports from the cache and keeps other files', async () => {
    mockFiles.set('file:///cache/traintracker-2026-12-01.json', 'old');
    mockFiles.set(DEC_10_URI, 'old same day');
    mockFiles.set('file:///cache/other.json', 'keep');
    mockFiles.set('file:///cache/traintracker-notes.txt', 'keep');
    mockFiles.set('file:///cache/sub/traintracker-2026-12-02.json', 'keep');
    await writeBackupFile('{"new":true}', DEC_10);
    expect([...mockFiles.keys()].sort()).toEqual([
      'file:///cache/other.json',
      'file:///cache/sub/traintracker-2026-12-02.json',
      'file:///cache/traintracker-2026-12-10.json',
      'file:///cache/traintracker-notes.txt',
    ]);
    expect(mockFiles.get(DEC_10_URI)).toBe('{"new":true}');
  });

  it('fails with share_unavailable when the device cannot share', async () => {
    Sharing.isAvailableAsync.mockResolvedValue(false);
    expect(await codeOf(assertCanShare())).toBe('share_unavailable');
    Sharing.isAvailableAsync.mockResolvedValue(true);
    await expect(assertCanShare()).resolves.toBeUndefined();
  });

  it('reports a share sheet failure as unknown', async () => {
    Sharing.shareAsync.mockRejectedValueOnce(new Error('boom'));
    expect(await codeOf(shareBackupFile(DEC_10_URI))).toBe('unknown');
  });
});

describe('pickBackupFile', () => {
  it('returns null when the user cancels', async () => {
    DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickBackupFile()).toBeNull();
  });

  it('reads the picked file', async () => {
    mockFiles.set('file:///cache/picked/b.json', '{"x":1}');
    DocumentPicker.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/picked/b.json', name: 'b.json' }],
    });
    expect(await pickBackupFile()).toEqual({ name: 'b.json', text: '{"x":1}' });
    // The picker's cache copy is deleted once read.
    expect(mockFiles.has('file:///cache/picked/b.json')).toBe(false);
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith(
      expect.objectContaining({ copyToCacheDirectory: true, multiple: false }),
    );
  });

  it('fails with read_failed when the file cannot be read, still deleting the copy', async () => {
    mockFiles.set('file:///cache/picked/b.json', '{}');
    mockFailRead.value = true;
    DocumentPicker.getDocumentAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/picked/b.json', name: 'b.json' }],
    });
    const error = await pickBackupFile().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BackupFileError);
    expect(backupFailureCode(error)).toBe('read_failed');
    expect(mockFiles.has('file:///cache/picked/b.json')).toBe(false);
  });
});

describe('restoreBackup', () => {
  it('replaces the data with an exported backup', async () => {
    const source = await seeded();
    const text = await exportBackupJson(source, DEC_10);

    const target = await libraryDb();
    await createRoutine(target, 'Otra', () => '2026-11-01T10:00:00.000Z');
    await restoreBackup(target, text);
    expect((await snapshot(target)).routines).toEqual((await snapshot(source)).routines);
    expect(await getSetting(target, 'unit', 'kg')).toBe('lb');
  });

  it.each([
    ['not json', 'invalid_json'],
    [JSON.stringify({ app: 'other-app' }), 'wrong_app'],
    [
      JSON.stringify({
        app: 'gym-app',
        formatVersion: 99,
        schemaVersion: 1,
        exportedAt: 'x',
        tables: {},
      }),
      'future_version',
    ],
    [JSON.stringify({ app: 'gym-app', formatVersion: 1, schemaVersion: 1 }), 'invalid_data'],
  ])('rejects a bad file without touching the data (%#)', async (text, code) => {
    const db = await seeded();
    const before = await snapshot(db);
    expect(await codeOf(restoreBackup(db, text))).toBe(code);
    expect(await snapshot(db)).toEqual(before);
  });

  it('rolls back a backup that fails midway (a dangling routine reference)', async () => {
    const source = await seeded();
    const file = JSON.parse(await exportBackupJson(source, DEC_10));
    // Valid shape, but the routine exercise points at a routine that does not exist: the
    // foreign key fails only after the old data was deleted inside the transaction.
    file.tables.routine_exercises = [
      {
        id: 1,
        routine_id: 999,
        exercise_id: 1,
        position: 0,
        superset_group: null,
        target_sets: 3,
        rep_min: null,
        rep_max: null,
        target_duration_s: null,
        rest_s: null,
      },
    ];
    const db = await seeded();
    const before = await snapshot(db);
    expect(await codeOf(restoreBackup(db, JSON.stringify(file)))).toBe('invalid_data');
    expect(await snapshot(db)).toEqual(before);
  });
});

describe('backupFailureCode', () => {
  it('maps unknown errors to unknown', () => {
    expect(backupFailureCode(new Error('x'))).toBe('unknown');
    expect(backupFailureCode('x')).toBe('unknown');
  });
});
