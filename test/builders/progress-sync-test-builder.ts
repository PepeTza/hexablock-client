import type {
  IProgressApi,
  ProgressPullResult,
  ProgressPushResult,
} from '@application/ports/progress-api';
import type { PlayerProgress } from '@domain/progress/player-progress';

/** Test Doubles for the progress sync (CU-12). */

/** Answers pushes with the merge the server would do, unless scripted. */
export class FakeProgressApi implements IProgressApi {
  readonly pushed: PlayerProgress[] = [];
  pushAnswer: ((progress: PlayerProgress) => ProgressPushResult) | null = null;

  push(progress: PlayerProgress): Promise<ProgressPushResult> {
    this.pushed.push(progress);
    return Promise.resolve(
      this.pushAnswer?.(progress) ?? { status: 'merged', progress },
    );
  }

  pull(): Promise<ProgressPullResult> {
    return Promise.resolve({ status: 'ok', progress: [] });
  }
}

/** Object Mother: Hexa Lines progress with a high score. */
export function aLinesProgress(highScore = 1540): PlayerProgress {
  return { gameId: 'hexa-lines', highScore, levels: {} };
}
