import { Linter } from 'eslint';

import { designTokenRules } from '../../eslint-design-tokens.config';

// Fixture: the rules run on small snippets with a fake file name, so no file
// with a literal colour has to exist in the repository (#345).
const config: Linter.Config[] = [
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  ...designTokenRules(),
];

function lint(filename: string, code: string): string[] {
  const linter = new Linter();
  return linter
    .verify(code, config, { filename })
    .map((message) => message.ruleId ?? message.message);
}

const RESTRICTED = 'no-restricted-syntax';

describe('design tokens', () => {
  it('should_report_error_when_a_screen_uses_a_literal_colour', () => {
    // Arrange
    const code = [
      "const shade = '#38201855';",
      "const veil = 'rgba(43, 22, 16, 0.58)';",
      'const path = <Path color="#FFD388" />;',
    ].join('\n');

    // Act
    const errors = lint('src/frameworks/ui/screens/GameResultView.tsx', code);

    // Assert
    expect(errors).toEqual([RESTRICTED, RESTRICTED, RESTRICTED]);
  });

  it('should_pass_when_the_theme_declares_a_literal_colour', () => {
    // Arrange
    const code = "export const ARCILLA_COLORS = { ink: '#2B1610' };";

    // Act
    const errors = lint('src/frameworks/ui/theme/arcilla-theme.ts', code);

    // Assert
    expect(errors).toEqual([]);
  });

  it('should_pass_when_a_screen_uses_a_non_colour_string', () => {
    // Arrange
    const code = [
      "const label = 'Level #3';",
      "const key = 'rgb-mode';",
      "const tag = '#12345';",
    ].join('\n');

    // Act
    const errors = lint('src/frameworks/ui/screens/MainMenuView.tsx', code);

    // Assert
    expect(errors).toEqual([]);
  });

  it('should_still_report_instanceof_when_a_screen_uses_it', () => {
    // Arrange
    const code = 'const isError = value instanceof Error;';

    // Act
    const errors = lint('src/frameworks/ui/screens/MainMenuView.tsx', code);

    // Assert
    expect(errors).toEqual([RESTRICTED]);
  });
});
