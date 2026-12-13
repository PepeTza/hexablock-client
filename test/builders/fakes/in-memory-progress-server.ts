import type {
  IProgressApi,
  ProgressPullResult,
  ProgressPushResult,
} from '@application/ports/progress-api';
import {
  type GameId,
  mergeProgress,
  type PlayerProgress,
} from '@domain/progress/player-progress';

/** How the server answers every request, whatever it receives. */
export type ProgressServerMood =
  'merges' | 'offline' | 'rejects-token' | 'rejects-as-invalid';

/**
 * Fake: the server's progress endpoints (CU-11, CU-12), kept in memory. It
 * keeps the account's progress per variant and, like the real server, merges
 * what it receives keeping the best (RN-36) and only the completed levels. It
 * answers only the account's token. It can also hold every push until the
 * test releases it, to see how many arrive at once.
 */
export class InMemoryProgressServer implements IProgressApi {
  private readonly account = new Map<GameId, PlayerProgress>();
  private mood: ProgressServerMood = 'merges';
  private duringPush: (() => Promise<void>) | null = null;
  private gate: Promise<void> | null = null;
  private openGate: () => void = () => undefined;
  private received = 0;
  private inFlight = 0;
  private mostAtOnce = 0;
  private answeredPushes = 0;
  private readonly waiters: { count: number; resolve: () => void }[] = [];

  constructor(private readonly accountToken: string) {}

  /** Progress the account already has on the server (from another phone). */
  holding(progress: PlayerProgress): void {
    this.account.set(progress.gameId, onlyCompleted(progress));
  }

  answering(mood: ProgressServerMood): void {
    this.mood = mood;
  }

  /** Runs `action` while a push is on its way, before the server answers. */
  whilePushing(action: () => Promise<void>): void {
    this.duringPush = action;
  }

  /** Every push waits until `releasePushes()`. */
  holdPushes(): void {
    this.gate = new Promise((resolve) => {
      this.openGate = resolve;
    });
  }

  releasePushes(): void {
    this.openGate();
  }

  async push(
    progress: PlayerProgress,
    accessToken: string,
  ): Promise<ProgressPushResult> {
    const result = await this.receive(progress, accessToken);
    this.answeredPushes += 1;
    for (const waiter of this.waiters.splice(0)) {
      if (this.answeredPushes >= waiter.count) waiter.resolve();
      else this.waiters.push(waiter);
    }
    return result;
  }

  private async receive(
    progress: PlayerProgress,
    accessToken: string,
  ): Promise<ProgressPushResult> {
    this.received += 1;
    this.inFlight += 1;
    this.mostAtOnce = Math.max(this.mostAtOnce, this.inFlight);
    await this.gate;
    await this.duringPush?.();
    this.inFlight -= 1;
    const refusal = this.refusal(accessToken);
    if (refusal !== null) return refusal;
    if (this.mood === 'rejects-as-invalid') return { status: 'invalid' };
    const stored = this.account.get(progress.gameId);
    const merged = onlyCompleted(
      stored === undefined ? progress : mergeProgress(stored, progress),
    );
    this.account.set(progress.gameId, merged);
    return { status: 'merged', progress: merged };
  }

  pull(accessToken: string): Promise<ProgressPullResult> {
    const refusal = this.refusal(accessToken);
    if (refusal !== null) return Promise.resolve(refusal);
    return Promise.resolve({
      status: 'ok',
      progress: [...this.account.values()],
    });
  }

  /** Resolves once the server answered `count` pushes, without timers. */
  untilPushesAnswered(count: number): Promise<void> {
    if (this.answeredPushes >= count) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push({ count, resolve }));
  }

  /** The account's progress of `gameId` on the server, or `null`. */
  progressOf(gameId: GameId): PlayerProgress | null {
    return this.account.get(gameId) ?? null;
  }

  /** How many pushes reached the server, answered or not. */
  pushesReceived(): number {
    return this.received;
  }

  /** The most pushes the server was handling at the same time. */
  mostPushesAtOnce(): number {
    return this.mostAtOnce;
  }

  private refusal(
    accessToken: string,
  ): { readonly status: 'retry-later' | 'unauthorized' } | null {
    if (this.mood === 'offline') return { status: 'retry-later' };
    if (this.mood === 'rejects-token' || accessToken !== this.accountToken)
      return { status: 'unauthorized' };
    return null;
  }
}

/** The server never hears of a level that is not completed. */
function onlyCompleted(progress: PlayerProgress): PlayerProgress {
  return {
    ...progress,
    levels: Object.fromEntries(
      Object.entries(progress.levels).filter(([, level]) => level.completed),
    ),
  };
}
