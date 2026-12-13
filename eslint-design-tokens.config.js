// Design tokens (#345): colours live in the Arcilla theme
// (src/frameworks/ui/theme/), so a palette change edits one file.
//
// CommonJS, like eslint-boundaries.config.js, so that both eslint.config.mjs
// and the Jest test (eslint-design-tokens.test.ts) can load it.

// AGENTS.md §3: no `instanceof` in production code.
const NO_INSTANCEOF = {
  selector: "BinaryExpression[operator='instanceof']",
  message:
    'Do not use instanceof in production code; use polymorphism, generics, or discriminated unions (AGENTS.md §3).',
};

const COLOUR_MESSAGE =
  'Do not write a literal colour in the UI; add a token to ARCILLA_COLORS in theme/arcilla-theme.ts (#345).';

// A hex colour (#RGB, #RGBA, #RRGGBB, #RRGGBBAA) or an rgb()/rgba() string.
const LITERAL_COLOURS = [
  {
    selector:
      'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
    message: COLOUR_MESSAGE,
  },
  { selector: 'Literal[value=/^rgba?\\(/]', message: COLOUR_MESSAGE },
];

/**
 * Builds the design token block of the ESLint flat config. In a flat config
 * the last block that matches a file replaces the options of a rule set by an
 * earlier block, so this block repeats the `instanceof` ban of `src/`.
 *
 * @returns {import('eslint').Linter.Config[]}
 */
function designTokenRules() {
  return [
    {
      files: ['src/frameworks/ui/**/*.{ts,tsx}'],
      ignores: ['src/frameworks/ui/theme/**'],
      rules: {
        'no-restricted-syntax': ['error', NO_INSTANCEOF, ...LITERAL_COLOURS],
      },
    },
  ];
}

module.exports = { designTokenRules, NO_INSTANCEOF };
