import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const ReducedMotionContext = createContext<boolean | null>(null);

/**
 * The one source of the system Reduce Motion preference (#341), across iOS,
 * Android and Web. It subscribes once for the whole app, refreshing on
 * `reduceMotionChanged` and when the app returns to the foreground, so
 * toggling Android's "Remove animations" takes effect without restarting.
 * Reanimated's `useReducedMotion` only gives the value at start, so the first
 * frame does not animate when the preference is already on; ESLint allows it
 * in this file only.
 */
export function ReducedMotionProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const initialReduced = useReducedMotion();
  const [reduced, setReduced] = useState<boolean>(initialReduced);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (active) setReduced(enabled);
        })
        .catch(() => undefined);
    };
    refresh();
    const motionSub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setReduced(enabled);
      },
    );
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refresh();
      }
    });
    return () => {
      active = false;
      motionSub.remove();
      appStateSub.remove();
    };
  }, []);

  return (
    <ReducedMotionContext.Provider value={reduced}>
      {children}
    </ReducedMotionContext.Provider>
  );
}

/**
 * Whether the system asks for reduced motion, as `ReducedMotionProvider`
 * last read it; throws if called outside that provider.
 */
export function usePrefersReducedMotion(): boolean {
  const reduced = useContext(ReducedMotionContext);
  if (reduced === null) {
    throw new Error(
      'usePrefersReducedMotion must be used inside ReducedMotionProvider',
    );
  }
  return reduced;
}
