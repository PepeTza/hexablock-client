import type { MenuVariantEntry } from '@adapters/presentation/main-menu/main-menu-view-model';
import type { GameId } from '@domain/progress/player-progress';

type BuildData = MenuVariantEntry;

/**
 * Object Mother (test data): the entries of a menu configuration, as
 * `MENU_VARIANTS` lists them (RNF-01). Every actor is static and goes
 * through `build`, the only place that assembles an entry and the one that
 * refuses an invalid one.
 */
export class MenuEntryMother {
  /** An endless variant: its progress is a high score. */
  static aHighScoreVariant(gameId: GameId, name: string): MenuVariantEntry {
    return MenuEntryMother.build({ gameId, name, progressKind: 'high-score' });
  }

  /** A level-based variant: its progress is the levels completed. */
  static aLevelBasedVariant(gameId: GameId, name: string): MenuVariantEntry {
    return MenuEntryMother.build({ gameId, name, progressKind: 'levels' });
  }

  private static build(data: BuildData): MenuVariantEntry {
    if (data.gameId.trim() === '' || data.name.trim() === '') {
      throw new Error('MenuEntryMother: refused an invalid menu entry');
    }
    return { ...data };
  }
}
