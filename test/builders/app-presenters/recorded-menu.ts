import type {
  MenuVariantEntry,
  ProgressKind,
} from '@adapters/presentation/main-menu/main-menu-view-model';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import type { GameId } from '@domain/progress/player-progress';

import { MenuEntryMother } from './menu-entry-mother';

type Recorded =
  | {
      readonly kind: ProgressKind;
      readonly gameId: GameId;
      readonly name: string;
    }
  | 'the-app-menu';

/**
 * The menu entries a `given` records, in order, as plain data; `build`,
 * called from a `when`, turns them into entries with `MenuEntryMother` (or
 * the app's own `MENU_VARIANTS`).
 */
export class RecordedMenu {
  private readonly recorded: Recorded[] = [];

  addTheAppMenu(): void {
    this.recorded.push('the-app-menu');
  }

  add(kind: ProgressKind, gameId: GameId, name: string): void {
    this.recorded.push({ kind, gameId, name });
  }

  build(): MenuVariantEntry[] {
    return this.recorded.flatMap((entry) => {
      if (entry === 'the-app-menu') return [...MENU_VARIANTS];
      return [
        entry.kind === 'levels'
          ? MenuEntryMother.aLevelBasedVariant(entry.gameId, entry.name)
          : MenuEntryMother.aHighScoreVariant(entry.gameId, entry.name),
      ];
    });
  }
}
