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

export function Rect(): null {
  return null;
}

export function RoundedRect(): null {
  return null;
}

export function Circle(): null {
  return null;
}

export function LinearGradient(): null {
  return null;
}

export function RadialGradient(): null {
  return null;
}

export function Shadow(): null {
  return null;
}

export function BlurMask(): null {
  return null;
}

export function vec(x = 0, y = 0): { readonly x: number; readonly y: number } {
  return { x, y };
}

const builder = {
  moveTo: () => builder,
  lineTo: () => builder,
  quadTo: () => builder,
  addCircle: () => builder,
  close: () => builder,
  build: (): SkPath => ({}),
  detach: (): SkPath => ({}),
  dispose: (): void => undefined,
};

export const Skia = { PathBuilder: { Make: () => builder } };
