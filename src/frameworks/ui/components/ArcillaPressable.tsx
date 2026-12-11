import type { ReactNode } from 'react';
import {
  Pressable,
  type AccessibilityRole,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ARCILLA_MOTION } from '../theme/arcilla-theme';
import { usePrefersReducedMotion } from './use-prefers-reduced-motion';

const PRESS_EASING = Easing.bezier(0.23, 1, 0.32, 1);

export interface ArcillaPressableProps {
  readonly children: ReactNode;
  readonly onPress?: () => void;
  readonly disabled?: boolean;
  readonly elevated?: boolean;
  readonly pressScale?: number;
  readonly sinkDepth?: number;
  readonly style?: StyleProp<ViewStyle>;
  readonly containerStyle?: StyleProp<ViewStyle>;
  readonly accessibilityRole?: AccessibilityRole;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly accessibilityState?: AccessibilityState;
  readonly testID?: string;
}

/**
 * Tactile clay button wrapper (`DESIGN-TOKENS.md`): interruptible 100 ms press
 * (~0.97 scale + 1–2 dp sink when elevated) and 150 ms recovery on the UI
 * thread. Fires `onPress` immediately and switches to opacity-only feedback
 * when reduced motion is enabled.
 */
export function ArcillaPressable({
  children,
  onPress,
  disabled = false,
  elevated = true,
  pressScale = 0.97,
  sinkDepth = 1.5,
  style,
  containerStyle,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
  testID,
}: ArcillaPressableProps) {
  const reducedMotion = usePrefersReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return {
        opacity: 1 - 0.16 * pressed.value,
      };
    }
    const translateY = (elevated ? sinkDepth : 0) * pressed.value;
    const scale = 1 - (1 - pressScale) * pressed.value;
    return {
      transform: [{ translateY }, { scale }],
    };
  });

  function handlePressIn() {
    if (disabled) return;
    if (reducedMotion) {
      pressed.value = 1;
      return;
    }
    pressed.value = withTiming(1, {
      duration: ARCILLA_MOTION.pressMs,
      easing: PRESS_EASING,
    });
  }

  function handlePressOut() {
    if (reducedMotion) {
      pressed.value = 0;
      return;
    }
    pressed.value = withTiming(0, {
      duration: ARCILLA_MOTION.releaseMs,
      easing: PRESS_EASING,
    });
  }

  return (
    <Animated.View style={[containerStyle, animatedStyle]}>
      <Pressable
        testID={testID}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={accessibilityState ?? { disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
