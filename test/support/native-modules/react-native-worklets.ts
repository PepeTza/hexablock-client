/** Jest stand-in for `react-native-worklets`: runs the callback in place. */
export function scheduleOnRN<TArgs extends unknown[]>(
  callback: (...args: TArgs) => void,
  ...args: TArgs
): void {
  callback(...args);
}
