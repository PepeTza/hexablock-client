import type { DomainEvent } from '../engine/events/domain-event';
import type { GameId } from '../progress/player-progress';

/**
 * New levels or a new seed configuration reached the phone (CU-15 step 6).
 * Whoever shows content subscribes (Observer), for example level selection
 * to list the new levels. Carries only the variants that changed.
 */
export interface ContentRefreshed extends DomainEvent {
  readonly type: 'ContentRefreshed';
  readonly gameIds: readonly GameId[];
}
