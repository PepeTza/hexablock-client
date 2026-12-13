import type { SessionRejectionReason } from '@domain/engine/game/session-states';
import type { FitRejectionReason } from '@domain/variants/hexa-fit/fit-rules';
import type { SortRejectionReason } from '@domain/variants/hexa-sort/sort-game';

/**
 * Every text the app shows, by screen (RF-19, HU06). Texts with values are
 * functions, so each language can place the value where its grammar needs
 * it. One catalog per supported language implements this interface: the
 * compiler rejects a catalog with a missing text. Variant names (`Hexa
 * Lines`...) are proper names and stay in `MENU_VARIANTS`.
 */
export interface Messages {
  readonly common: {
    readonly moveRejected: Record<SessionRejectionReason, string>;
    readonly cancel: string;
    readonly undo: string;
    readonly redo: string;
    readonly tryAgain: string;
    readonly working: string;
    readonly unexpected: string;
    readonly score: (score: number) => string;
    readonly moves: (moves: number) => string;
    readonly cell: (key: string) => string;
    readonly piece: (number: number) => string;
    readonly chooseCell: string;
    readonly resultNotSaved: string;
    readonly comingSoon: (variantName: string) => string;
  };
  /** The pause button and menu of every game (CU-06). */
  readonly pause: {
    readonly pause: string;
    readonly paused: string;
    readonly resume: string;
    readonly restart: string;
    readonly settings: string;
    readonly quit: string;
    readonly quitAnyway: string;
  };
  readonly navigation: {
    readonly settings: string;
    readonly account: string;
    readonly leaderboard: string;
  };
  readonly mainMenu: {
    readonly loading: string;
    readonly bestScore: (score: number) => string;
    readonly levelsCompleted: (count: number) => string;
    readonly switchToList: string;
    readonly switchToCarousel: string;
    readonly previousVariant: string;
    readonly nextVariant: string;
    readonly demoPlaceholder: (variantName: string) => string;
    readonly demoComingSoon: string;
    readonly demoPlaying: (variantName: string) => string;
    readonly leaderboard: string;
    readonly account: string;
    readonly settings: string;
  };
  readonly settings: {
    readonly language: string;
    readonly languageSaveFailed: string;
    readonly audio: string;
    readonly soundEffects: string;
    readonly music: string;
    readonly audioSaveFailed: string;
    readonly hapticsSaveFailed: string;
  };
  readonly account: {
    readonly loading: string;
    readonly guest: string;
    readonly expired: string;
    readonly loggedIn: (username: string) => string;
    readonly username: string;
    readonly password: string;
    readonly logIn: string;
    readonly createAccount: string;
    readonly logOut: string;
    readonly logOutAnyway: string;
    readonly unsentDataWarning: string;
    readonly invalidInput: string;
    readonly invalidCredentials: string;
    readonly usernameTaken: string;
    readonly forbidden: string;
    readonly rateLimited: string;
    readonly unavailable: string;
    readonly usernameCharacters: string;
    readonly usernameLength: (min: number, max: number) => string;
    readonly passwordTooLong: string;
    readonly passwordLength: (min: number, max: number) => string;
  };
  readonly gameResult: {
    readonly victory: string;
    readonly defeat: string;
    readonly newRecord: string;
    readonly stars: (stars: number, max: number) => string;
    readonly seed: (seed: number) => string;
    readonly saveFailed: string;
    readonly retrySave: string;
    readonly nextLevel: string;
    readonly retry: string;
    readonly newGame: string;
    readonly leaderboard: string;
    readonly mainMenu: string;
  };
  readonly leaderboard: {
    readonly loading: string;
    readonly global: string;
    readonly level: (number: number) => string;
    readonly guest: string;
    readonly expired: string;
    readonly goToAccount: string;
    readonly offline: string;
    readonly notFound: string;
    readonly noOwnScore: string;
    readonly empty: string;
    readonly yourPosition: (rank: number, score: number) => string;
  };
  readonly levels: {
    readonly loading: string;
    readonly loadFailed: string;
    readonly none: string;
    readonly level: (order: number) => string;
    readonly lockedLevel: (label: string) => string;
    readonly locked: string;
    readonly completed: string;
    readonly stars: (stars: number, max: number) => string;
    readonly starsEarned: (stars: number) => string;
    readonly levelsCompleted: (done: number, total: number) => string;
  };
  readonly lines: {
    readonly starting: string;
    readonly instructions: string;
    readonly doesNotFit: string;
  };
  readonly fit: {
    readonly chooseLevel: string;
    readonly starting: string;
    /** Shown when the chosen level cannot be found on the phone. */
    readonly levelUnavailable: string;
    readonly title: string;
    readonly instructions: string;
    readonly resultNotLoaded: string;
    readonly moveRejected: Record<FitRejectionReason, string>;
    readonly empty: string;
    readonly tray: string;
    readonly rotate: string;
    readonly remove: string;
    readonly time: (minutes: number, seconds: string) => string;
  };
  readonly sort: {
    readonly chooseLevel: string;
    readonly starting: string;
    /** Shown when the chosen level cannot be found on the phone. */
    readonly levelUnavailable: string;
    readonly instructions: string;
    readonly moveRejected: Record<SortRejectionReason, string>;
    readonly sorting: string;
    readonly dropOnBoard: string;
    readonly goals: (goals: number, target: number) => string;
    readonly emptyCell: string;
    /** A stack's total chips and its top run, for screen readers. */
    readonly stack: (chips: number, topRun: number) => string;
    readonly nextStack: string;
    readonly nextStackHint: string;
  };
  readonly merge: {
    readonly starting: string;
    readonly instructions: string;
    readonly cannotMove: string;
    readonly undone: string;
    readonly targetReached: string;
  };
}
