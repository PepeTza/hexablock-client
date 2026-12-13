// ESLint flat config: the TypeScript baseline plus the layer and variant
// boundaries of Clean Architecture (eslint-boundaries.config.js, issue #8)
// and the design token rule of the UI (eslint-design-tokens.config.js, #345).
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

import boundaries from './eslint-boundaries.config.js';
import designTokens from './eslint-design-tokens.config.js';
import presentation from './eslint-presentation.config.js';

const { layerBoundaries, discoverVariants, VARIANTS_DIR } = boundaries;
const { designTokenRules, NO_INSTANCEOF } = designTokens;
const { presentationRules } = presentation;

export default tseslint.config(
  {
    ignores: [
      'node_modules/',
      '.expo/',
      'dist/',
      'coverage/',
      'android/',
      'ios/',
      'admin/',
      '**/*.config.js',
      '**/*.config.mjs',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // CONTRIBUTING §4: no `any`; use `unknown` and narrow.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      // AGENTS.md §3: no type assertions (`as`, `<T>value`, except `as const`),
      // non-null assertions (`!`), or `instanceof` in production code.
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'never' },
      ],
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-restricted-syntax': ['error', NO_INSTANCEOF],
      // AGENTS.md §4, RF-05, RN-05: randomness goes through an injected,
      // seedable source (IRandomSource, ISeedGenerator), so games replay from
      // their seed. Also catches `const { random } = Math`.
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message:
            'Do not call Math.random in production code; inject IRandomSource or ISeedGenerator (AGENTS.md §4). The adapter that implements ISeedGenerator gets a named exception.',
        },
      ],
    },
  },
  ...layerBoundaries(discoverVariants(VARIANTS_DIR)),
  // After the src/ block: it repeats its instanceof ban (#345).
  ...designTokenRules(),
  // After the src/ block: it repeats its instanceof ban (#309).
  ...presentationRules(),
  // Must stay last: turns off rules that conflict with Prettier.
  prettier,
);
