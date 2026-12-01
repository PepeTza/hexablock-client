import type { LevelDefinition } from '@domain/content/level-definition';
import type { GameId } from '@domain/progress/player-progress';

/**
 * Port (DIP): the levels downloaded from the server, kept on the phone so
 * they can be played offline (RN-38, CU-15 step 4). Published levels never
 * change and are only appended at the end (RN-37), so the store only adds.
 */
export interface ILevelStore {
  /** The downloaded levels of a variant, in order. */
  findByGame(gameId: GameId): Promise<readonly LevelDefinition[]>;
  /** Adds levels at the end; a level already stored is kept as it is. */
  append(levels: readonly LevelDefinition[]): Promise<void>;
}
