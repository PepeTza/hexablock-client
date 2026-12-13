import type { DomainEvent } from '../engine/events/domain-event';
import type { GameId } from '../progress/player-progress';

/**
 * New levels, a new seed configuration or a new board radius reached the
 * phone (CU-15 steps 5 and 6).
 * Whoever shows content subscribes (Observer), for example level selection
 * to list the new levels. Carries only the variants that changed.
 */
export interface ContentRefreshed extends DomainEvent {
  readonly type: 'ContentRefreshed';
  readonly gameIds: readonly GameId[];
}
