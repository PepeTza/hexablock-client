import { GameSessionControls } from '@adapters/presentation/game-session/game-session-controls';
import {
  aPaintSession,
  paint,
  PAINT_CELLS,
  RecordingFinishGame,
} from '@test/builders/game-session-test-builder';

function controlsOf(session = aPaintSession()) {
  const finishGame = new RecordingFinishGame();
  const controls = new GameSessionControls(session, () =>
    finishGame.execute({
      gameId: 'paint',
      levelId: null,
      reason: 'quit',
      score: session.state.score,
      moveCount: session.state.moveCount,
      durationMs: 0,
      seed: session.seed,
    }),
  );
  return { session, controls, finishGame };
}

describe('GameSessionControls', () => {
  it('should_end_the_game_as_quit_when_the_player_quits_from_pause', async () => {
    // Arrange
    const { session, controls, finishGame } = controlsOf();
    paint(session, PAINT_CELLS[0]);
    controls.pause();

    // Act
    const result = await controls.quit();

    // Assert (CU-06 A5 → CU-07)
    expect(result?.isRight()).toBe(true);
    expect(finishGame.finished).toEqual([
      expect.objectContaining({ reason: 'quit', score: 1, moveCount: 1 }),
    ]);
  });

  it('should_not_quit_when_the_game_is_not_paused', () => {
    // Arrange
    const { controls, finishGame } = controlsOf();

    // Act
    const result = controls.quit();

    // Assert
    expect(result).toBeNull();
    expect(finishGame.finished).toEqual([]);
  });

  it('should_tell_the_menu_when_the_game_pauses_and_resumes', () => {
    // Arrange
    const { session, controls } = controlsOf();
    const seen: boolean[] = [];
    controls.onPauseChange(() => seen.push(controls.isPaused));

    // Act: paused from outside the menu too, as going to the background does.
    session.pause();
    controls.resume();

    // Assert
    expect(seen).toEqual([true, false]);
  });

  it('should_reject_moves_while_paused_and_accept_them_after_resuming', () => {
    // Arrange
    const { session, controls } = controlsOf();
    controls.pause();

    // Act
    const whilePaused = session.applyMove({ cell: PAINT_CELLS[0] });
    controls.resume();
    const afterResume = session.applyMove({ cell: PAINT_CELLS[0] });

    // Assert (CU-06 A2)
    expect(whilePaused.kind).toBe('rejected');
    expect(afterResume.kind).toBe('applied');
  });
});
