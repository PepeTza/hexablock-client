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
