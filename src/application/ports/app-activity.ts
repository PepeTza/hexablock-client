/** Whether the player can see the app (`foreground`) or not (`background`). */
export type AppActivity = 'foreground' | 'background';

/**
 * Port (DIP): tells when the app goes to the background (a call, switching
 * apps, the screen turning off) and comes back (CU-06, RN-07). The framework
 * adapter wraps React Native's `AppState`; the application never imports it.
 */
export interface IAppActivity {
  /** Observer: `listener` runs on every change; returns how to stop. */
  subscribe(listener: (activity: AppActivity) => void): () => void;
}
