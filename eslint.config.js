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
  '**/ui',
  '**/ui/**',
];
const message =
  'domain, db, backup and library layers must not depend on react, react-native, expo-* or the UI.';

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
    // The only file allowed to import expo-sqlite (added in a later task).
    files: ['src/db/expoSqliteDatabase.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: [...baseRestricted, '!expo-sqlite'], message }] },
      ],
    },
  },
];
