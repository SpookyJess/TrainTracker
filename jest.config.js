// Pin the timezone so date tests (e.g. local calendar days) give the same result on
// every machine. Set here, before Jest starts its workers: they inherit the variable,
// and with --runInBand Node picks up the change at runtime.
process.env.TZ = 'Europe/Madrid';

module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts?(x)'],
};
