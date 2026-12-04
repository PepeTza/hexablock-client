const base = require('./jest.config');
const expoPreset = require('jest-expo/jest-preset');

/**
 * Pact consumer tests (D-05, decision 13): the real HTTP adapters against
 * Pact's mock server, which writes the contract to `pacts/`. They run apart
 * from `npm test` (`npm run test:pact`) because they open local ports and
 * write a file that is committed and copied to the backend.
 *
 * No `jest-expo` preset: it replaces `fetch` with React Native's polyfill,
 * which never reaches a real server. The adapters use Node's own `fetch`.
 */
/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  // Only the preset's TypeScript transform, without its setup files.
  transform: expoPreset.transform,
  moduleNameMapper: base.moduleNameMapper,
  roots: ['<rootDir>/test/pact'],
  testMatch: ['<rootDir>/test/pact/**/*.pact.ts'],
  // One file writes the whole contract.
  maxWorkers: 1,
};
