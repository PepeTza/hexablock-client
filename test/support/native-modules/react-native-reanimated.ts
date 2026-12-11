import { View } from 'react-native';

/**
 * Jest stand-in for `react-native-reanimated` (native code, cannot load in
 * Node). The composition root imports the game screens (D-27), so the
 * module must load; no test draws a screen (CONTRIBUTING §5), so the hooks
 * only keep a plain value.
 */
export interface SharedValue<T> {
  value: T;
}

export function useSharedValue<T>(value: T): SharedValue<T> {
  return { value };
}

export function useDerivedValue<T>(compute: () => T): SharedValue<T> {
  return { value: compute() };
}

export function useAnimatedStyle<T extends object>(compute: () => T): T {
  return compute();
}

export function useReducedMotion(): boolean {
  return false;
}

export function withTiming<T>(toValue: T): T {
  return toValue;
}

export function withSequence<T>(...values: T[]): T | undefined {
  return values[values.length - 1];
}

export function withDelay<T>(_delayMs: number, animation: T): T {
  return animation;
}

export class Keyframe {
  duration(): this {
    return this;
  }

  delay(): this {
    return this;
  }
}

export const Easing = {
  bezier: () => (value: number) => value,
  out: (fn: (value: number) => number) => fn,
  cubic: (value: number) => value,
};

export function createAnimatedComponent<TComponent>(
  component: TComponent,
): TComponent {
  return component;
}

export default {
  View,
  createAnimatedComponent,
};
