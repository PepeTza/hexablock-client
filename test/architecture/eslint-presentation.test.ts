import { Linter } from 'eslint';

import { presentationRules } from '../../eslint-presentation.config';

// Fixture: the rule runs on small snippets with a fake file name (#309).
const config: Linter.Config[] = [
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  ...presentationRules(),
];

const PRESENTER = 'src/adapters/presentation/lines/lines-game-presenter.ts';
const RESTRICTED = 'no-restricted-syntax';

function lint(filename: string, code: string): string[] {
  const linter = new Linter();
  return linter
    .verify(code, config, { filename })
    .map((message) => message.ruleId ?? message.message);
}

describe('presenters drive the game through use cases', () => {
  it.each(['applyMove(move)', 'undo()', 'redo()', 'pause()'])(
    'should_report_error_when_a_presenter_calls_%s_on_the_engine',
    (call) => {
      // Arrange
      const code = `class P { run() { this.game.${call}; } }`;

      // Act
      const errors = lint(PRESENTER, code);

      // Assert
      expect(errors).toEqual([RESTRICTED]);
    },
  );

  it('should_pass_when_a_presenter_executes_its_move_command', () => {
    // Arrange
    const code = 'class P { run() { this.commands.apply.execute(move); } }';

    // Act
    const errors = lint(PRESENTER, code);

    // Assert
    expect(errors).toEqual([]);
  });

  it('should_pass_when_a_framework_screen_calls_the_presenter_undo', () => {
    // Arrange
    const code = 'const onUndo = () => presenter.undo();';

    // Act
    const errors = lint('src/frameworks/ui/screens/GameView.tsx', code);

    // Assert
    expect(errors).toEqual([]);
  });

  it('should_still_report_instanceof_in_presenters', () => {
    // Arrange
    const code = 'const same = a instanceof B;';

    // Act
    const errors = lint(PRESENTER, code);

    // Assert
    expect(errors).toEqual([RESTRICTED]);
  });
});
