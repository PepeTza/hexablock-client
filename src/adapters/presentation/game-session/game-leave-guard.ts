import type { Either } from '@application/common/either';
import type { FinishGameOutput } from '@application/use-cases/finish-game';

/** Session status values relevant to the pause and leave-guard layer (CU-06). */
export type PauseLayerStatus = 'playing' | 'paused' | 'finished';

/** Active modal mode rendered by `GamePauseLayer`. */
export type GameLeaveMode = 'hidden' | 'pause-menu' | 'confirm-leave';

/** Minimal session controls required by `GameLeaveGuard` (satisfied by `GameSessionControls`). */
export interface LeaveGuardControls {
  readonly isPaused: boolean;
  readonly isFinished: boolean;
  pause(): void;
  resume(): void;
  quit(): Promise<Either<Error, FinishGameOutput>> | null;
}

/** Immutable snapshot of the leave-guard state machine for declarative rendering. */
export interface GameLeaveSnapshot<TAction> {
  readonly status: PauseLayerStatus;
  readonly mode: GameLeaveMode;
  readonly isVisible: boolean;
  readonly isRemovalPrevented: boolean;
  readonly pendingAction: TAction | null;
  readonly canCancel: boolean;
  readonly quitting: boolean;
  readonly saveFailed: boolean;
  readonly approved: boolean;
}

/**
 * Pure TypeScript state machine governing leave/restart confirmation and
 * pause-menu quit handling across all four game variants (CU-06 A4, #343).
 *
 * Keeps `GamePauseLayer` as a thin React/Navigation wrapper around
 * `@react-navigation/native`'s `usePreventRemove` without duplicating
 * quit/save-failure/finished edge-case logic in UI code.
 */
export class GameLeaveGuard<TAction> {
  private status: PauseLayerStatus;
  private pendingAction: TAction | null = null;
  private quitting = false;
  private saveFailed = false;
  private approved = false;
  private cached: GameLeaveSnapshot<TAction>;
  private readonly listeners = new Set<() => void>();

  constructor(initialStatus: PauseLayerStatus = 'playing') {
    this.status = initialStatus;
    this.cached = this.buildSnapshot(initialStatus);
  }

  /** Subscribes to snapshot changes (for `useSyncExternalStore`); returns unsubscribe. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Stable snapshot reference for the guard's last synced status. */
  snapshot(): GameLeaveSnapshot<TAction> {
    return this.cached;
  }

  /**
   * Pure render-time projection for `status` so UI and `usePreventRemove` react
   * immediately on the same render before `syncStatus(status)` commits.
   */
  stateFor(status: PauseLayerStatus): GameLeaveSnapshot<TAction> {
    return status === this.status ? this.cached : this.buildSnapshot(status);
  }

  /**
   * Synchronizes session `status` and clears any stale unconfirmed prompt if
   * a resolving move finishes the game so `ResultOverlay` takes over cleanly.
   */
  syncStatus(status: PauseLayerStatus): void {
    const shouldClearPending =
      status === 'finished' &&
      !this.quitting &&
      !this.saveFailed &&
      !this.approved &&
      this.pendingAction !== null;
    if (this.status === status && !shouldClearPending) return;
    this.status = status;
    if (shouldClearPending) {
      this.pendingAction = null;
    }
    this.commit();
  }

  /** Records an intercepted back/restart action while no quit or prompt is active. */
  requestLeave(action: TAction): void {
    if (this.quitting || this.approved || this.pendingAction !== null) return;
    this.pendingAction = action;
    this.commit();
  }

  /**
   * Dismisses the confirmation prompt before saving fails, returning to play
   * or the pause menu without altering session state. Once `saveFailed` is
   * `true`, cancellation is blocked so the player cannot resume after
   * `FinishGameOnce` has already recorded `retrySave = true`.
   */
  cancelLeave(): void {
    if (this.quitting || this.saveFailed || this.pendingAction === null) return;
    this.pendingAction = null;
    this.saveFailed = false;
    this.commit();
  }

  /**
   * Confirms leaving (when `pendingAction !== null`) or quits directly from the
   * pause menu (`pendingAction === null`). Pauses an active session first if
   * needed, then runs CU-07 via `controls.quit()`.
   */
  async confirmQuit(controls: LeaveGuardControls): Promise<void> {
    if (this.quitting || this.approved) return;
    this.quitting = true;
    this.saveFailed = false;
    this.commit();

    if (controls.isFinished) {
      this.quitting = false;
      this.approved = true;
      this.commit();
      return;
    }

    if (!controls.isPaused) {
      const pauseSession = controls.pause.bind(controls);
      pauseSession();
    }

    if (controls.isFinished) {
      this.quitting = false;
      this.approved = true;
      this.commit();
      return;
    }

    const pending = controls.quit();
    if (pending === null) {
      this.quitting = false;
      this.saveFailed = true;
      this.commit();
      return;
    }

    try {
      const outcome = await pending;
      if (outcome.isRight() && !outcome.value.saveFailed) {
        this.quitting = false;
        this.approved = true;
      } else {
        this.quitting = false;
        this.saveFailed = true;
      }
    } catch {
      this.quitting = false;
      this.saveFailed = true;
    }
    this.commit();
  }

  /** Approves the pending exit or Home navigation without waiting for save retry. */
  leaveAnyway(): void {
    if (this.quitting || this.approved) return;
    this.approved = true;
    this.commit();
  }

  /** Resumes from the pause menu and clears any previous save-failure warning. */
  resume(controls: LeaveGuardControls): void {
    if (this.quitting || this.approved || this.pendingAction !== null) return;
    this.saveFailed = false;
    this.commit();
    const resumeSession = controls.resume.bind(controls);
    resumeSession();
  }

  private commit(): void {
    this.cached = this.buildSnapshot(this.status);
    this.listeners.forEach((listener) => listener());
  }

  private buildSnapshot(status: PauseLayerStatus): GameLeaveSnapshot<TAction> {
    const stalePromptCleared =
      status === 'finished' &&
      !this.quitting &&
      !this.saveFailed &&
      !this.approved;
    const pendingAction = stalePromptCleared ? null : this.pendingAction;
    const mode: GameLeaveMode =
      pendingAction !== null
        ? 'confirm-leave'
        : status === 'paused'
          ? 'pause-menu'
          : 'hidden';
    return {
      status,
      mode,
      isVisible: mode !== 'hidden',
      isRemovalPrevented:
        (status !== 'finished' || this.quitting || this.saveFailed) &&
        !this.approved,
      pendingAction,
      canCancel: pendingAction !== null && !this.saveFailed,
      quitting: this.quitting,
      saveFailed: this.saveFailed,
      approved: this.approved,
    };
  }
}
