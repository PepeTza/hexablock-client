import type {
  DomainEvent,
  EngineEvent,
  EventListener,
} from '../events/domain-event';

/** What the clock needs from a running game: its events. */
export interface ObservableSession {
  subscribe(listener: EventListener): () => void;
}

/**
 * Whether an event starts or stops the clock; other events change nothing.
 * Keyed by the engine's own event types, so a renamed event does not compile.
 */
const CLOCK_CHANGES: ReadonlyMap<string, 'run' | 'stop'> = new Map<
  EngineEvent<unknown>['type'],
  'run' | 'stop'
>([
  ['GamePaused', 'stop'],
  ['GameResumed', 'run'],
  ['GameOver', 'stop'],
]);

/** The session events after which a game is paused, running again or over. */
export const PAUSE_CHANGE_EVENTS: ReadonlySet<string> = new Set(
  CLOCK_CHANGES.keys(),
);

/**
 * Observer (RN-07, CU-06): the time a game has been played, without the
 * time it spent paused. Created when the game starts, it counts while the
 * game is in progress, stops when the session pauses (by the player or by
 * going to the background) or ends, and continues on resume. The duration
 * sent with the score comes from it (RN-39), and Hexa Fit scores it (D-08).
 *
 * `now` is injected (milliseconds, any origin), so tests use a fake clock.
 */
export class PlayClock {
  private counted = 0;
  private runningSince: number | null;

  constructor(
    session: ObservableSession,
    private readonly now: () => number,
  ) {
    this.runningSince = now();
    session.subscribe((event) => this.follow(event));
  }

  /** Milliseconds played so far: frozen while paused and once the game ended. */
  get elapsedMs(): number {
    const running =
      this.runningSince === null ? 0 : this.now() - this.runningSince;
    return Math.max(0, this.counted + running);
  }

  private follow(event: DomainEvent): void {
    const change = CLOCK_CHANGES.get(event.type);
    if (change === 'stop' && this.runningSince !== null) {
      this.counted += this.now() - this.runningSince;
      this.runningSince = null;
    } else if (change === 'run' && this.runningSince === null) {
      this.runningSince = this.now();
    }
  }
}
