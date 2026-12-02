const fs = require('node:fs');
const path = require('node:path');

// Layers that must keep at least 80 % coverage (CONTRIBUTING §5, D-05).
const COVERED_LAYERS = ['src/domain', 'src/application'];
const MINIMUM = { statements: 80, branches: 80, functions: 80, lines: 80 };

// Jest fails when a threshold path has no coverage data, so a layer is only
// enforced once its folder exists. No change is needed here when it appears.
const coverageThreshold = Object.fromEntries(
  COVERED_LAYERS.filter((layer) =>
    fs.existsSync(path.join(__dirname, layer)),
  ).map((layer) => [`./${layer}/`, MINIMUM]),
);

// Same path aliases as tsconfig.json (`@domain/*`, `@application/*`..., `@test/*`).
const LAYERS = ['domain', 'application', 'adapters', 'frameworks'];
const moduleNameMapper = {
  ...Object.fromEntries(
    LAYERS.map((layer) => [`^@${layer}/(.*)$`, `<rootDir>/src/${layer}/$1`]),
  ),
  '^@test/(.*)$': '<rootDir>/test/$1',
  // The composition root imports the game screens (D-27), and the Skia
  // screens import native modules that cannot load in Node (their own Jest
  // mocks need a native runtime too). No test draws a screen (CONTRIBUTING
  // §5), so these stand-ins only let the modules load.
  '^react-native-reanimated$':
    '<rootDir>/test/support/native-modules/react-native-reanimated.ts',
  '^react-native-worklets$':
    '<rootDir>/test/support/native-modules/react-native-worklets.ts',
  '^@shopify/react-native-skia$':
    '<rootDir>/test/support/native-modules/react-native-skia.tsx',
};

/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testEnvironment: 'node',
  // No React Native runtime mocks: tests target pure domain, application and
  // presentation logic (no UI component tests), keeping feedback fast. The one
  // exception is Gesture Handler's own Jest setup: the Skia screens use its
  // `Gesture` API, whose native module must be stubbed for them to load when
  // the composition root imports them (see moduleNameMapper).
  setupFiles: ['react-native-gesture-handler/jestSetup'],
  roots: ['<rootDir>/src', '<rootDir>/test'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}'],
  coverageThreshold,
  moduleNameMapper,
  // `admin/` is a separate web app tested with Vitest (D-18).
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  modulePathIgnorePatterns: ['<rootDir>/admin/'],
};
