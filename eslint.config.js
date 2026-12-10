const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

const layerFiles = [
  'src/domain/**/*.{ts,tsx}',
  'src/db/**/*.{ts,tsx}',
  'src/backup/**/*.{ts,tsx}',
  'src/library/**/*.{ts,tsx}',
];
const baseRestricted = [
  'react',
  'react/*',
  'react-native',
  'react-native/*',
  'expo',
  'expo-*',
  '@expo/*',
  '@expo-google-fonts/*',
  '**/ui',
  '**/ui/**',
];
const message =
  'domain, db, backup and library layers must not depend on react, react-native, expo-* or the UI.';

// Services: pure async functions over SqlDatabase (no React, React Native or Expo). They may use
// src/db, but only src/services/bootstrap.ts may reach the expo-sqlite adapter.
const servicesFiles = ['src/services/**/*.{ts,tsx}'];
const expoAdapter = ['**/db/expoSqliteDatabase', '**/db/expoSqliteDatabase.*'];
const servicesMessage =
  'services must not depend on react, react-native, expo-* or the UI; only services/bootstrap.ts opens the expo-sqlite database.';

// UI (routes and src/ui): talks to the data only through src/services.
const uiFiles = ['app/**/*.{ts,tsx}', 'src/ui/**/*.{ts,tsx}'];
const uiRestricted = [
  '**/db',
  '**/db/**',
  '**/backup',
  '**/backup/**',
  'expo-sqlite',
  'expo-sqlite/*',
];
const uiMessage =
  'The UI must not import src/db, src/backup or expo-sqlite: go through src/services.';

module.exports = [
  { ignores: ['node_modules/', 'dist/', '.expo/', '.superpowers/', 'coverage/', 'docs/'] },
  ...expoConfig,
  prettierConfig,
  {
    // Node build scripts (CommonJS).
    files: ['scripts/**/*.js'],
    languageOptions: {
      globals: {
        __dirname: 'readonly',
        require: 'readonly',
        process: 'readonly',
        console: 'readonly',
      },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: layerFiles,
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: baseRestricted, message }] }],
    },
  },
  {
    // The only file allowed to import expo-sqlite.
    files: ['src/db/expoSqliteDatabase.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: [...baseRestricted, '!expo-sqlite'], message }] },
      ],
    },
  },
  {
    files: servicesFiles,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: [...baseRestricted, ...expoAdapter], message: servicesMessage }] },
      ],
    },
  },
  {
    // Opens the database for the app, so it may import the expo-sqlite adapter (not expo-sqlite).
    files: ['src/services/bootstrap.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: baseRestricted, message: servicesMessage }] },
      ],
    },
  },
  {
    // Backup files on the device: the only module allowed to import these three Expo packages.
    files: ['src/services/backupFiles.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                ...baseRestricted,
                ...expoAdapter,
                '!expo-file-system',
                '!expo-sharing',
                '!expo-document-picker',
              ],
              message: servicesMessage,
            },
          ],
        },
      ],
    },
  },
  {
    files: uiFiles,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: uiRestricted, message: uiMessage }] },
      ],
      // Colors come from useTheme(); raw hex values live only in src/ui/theme.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]',
          message: 'No hardcoded colors: use useTheme().colors (tokens live in src/ui/theme).',
        },
      ],
    },
  },
  {
    files: ['src/ui/theme/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': 'off' },
  },
];
