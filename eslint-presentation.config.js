// Presenters drive the game through use cases (#309): they inject a
// CommandService instead of calling the engine's move methods directly.
//
// CommonJS, like eslint-design-tokens.config.js, so that both eslint.config.mjs
// and the Jest test (eslint-presentation.test.ts) can load it.

const { NO_INSTANCEOF } = require('./eslint-design-tokens.config.js');

const ENGINE_MOVE_CALL = {
  selector:
    "CallExpression[callee.type='MemberExpression'][callee.property.name=/^(applyMove|undo|redo|pause|resume)$/]",
  message:
    'Presenters drive the game through its use cases (CU-02, CU-04, CU-05, CU-06): inject the CommandService instead of calling the engine (#309).',
};

/**
 * Builds the presenter block of the ESLint flat config. In a flat config the
 * last block that matches a file replaces the options of a rule set by an
 * earlier block, so this block repeats the `instanceof` ban of `src/`.
 *
 * @returns {import('eslint').Linter.Config[]}
 */
function presentationRules() {
  return [
    {
      files: ['src/adapters/presentation/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-syntax': ['error', NO_INSTANCEOF, ENGINE_MOVE_CALL],
      },
    },
  ];
}

module.exports = { presentationRules };
