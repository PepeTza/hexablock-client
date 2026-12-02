import type { ReactNode } from 'react';

/**
 * Jest stand-in for `@shopify/react-native-skia` (native code, cannot load
 * in Node). Only lets the game screens load in the composition-root tests:
 * no test draws a screen (CONTRIBUTING §5), so nothing here paints.
 */
interface Children {
  readonly children?: ReactNode;
}

export type SkPath = object;

export function Canvas({ children }: Children): ReactNode {
  return children;
}

export function Group({ children }: Children): ReactNode {
  return children;
}

export function Path(): null {
  return null;
}

const builder = {
  moveTo: () => builder,
  lineTo: () => builder,
  close: () => builder,
  build: (): SkPath => ({}),
};

export const Skia = { PathBuilder: { Make: () => builder } };
