import type { ReactNode } from 'react';

/**
 * Jest stand-in for `@shopify/react-native-skia` (native code, cannot load
 * in Node). It lets the game screens load in the composition-root tests: no
 * test draws a screen (CONTRIBUTING §5), so nothing here paints. Its path
 * builders only record the commands they receive, so the tests of the pure
 * helpers that build paths can read them back with `commandsOf`.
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

/** One call made on a path builder, in order. */
export interface PathCommand {
  readonly op: 'moveTo' | 'lineTo' | 'quadTo' | 'addCircle' | 'close';
  readonly args: readonly number[];
}

/** The path a recording builder built: it only holds what was drawn. */
class RecordedPath {
  constructor(readonly commands: readonly PathCommand[]) {}
}

/** A path builder that keeps its own commands; `Make()` gives a fresh one. */
class RecordingPathBuilder {
  private readonly commands: PathCommand[] = [];

  moveTo(x: number, y: number): this {
    return this.record('moveTo', [x, y]);
  }

  lineTo(x: number, y: number): this {
    return this.record('lineTo', [x, y]);
  }

  quadTo(x1: number, y1: number, x2: number, y2: number): this {
    return this.record('quadTo', [x1, y1, x2, y2]);
  }

  addCircle(x: number, y: number, radius: number): this {
    return this.record('addCircle', [x, y, radius]);
  }

  close(): this {
    return this.record('close', []);
  }

  build(): SkPath {
    return new RecordedPath([...this.commands]);
  }

  detach(): SkPath {
    return new RecordedPath(this.commands.splice(0));
  }

  dispose(): void {
    this.commands.length = 0;
  }

  private record(op: PathCommand['op'], args: readonly number[]): this {
    this.commands.push({ op, args });
    return this;
  }
}

/** What a path was drawn with, for the tests of the helpers that build paths. */
export function commandsOf(path: object): readonly PathCommand[] {
  if (!(path instanceof RecordedPath)) {
    throw new Error('commandsOf: the path was not built by this stand-in');
  }
  return path.commands;
}

export const Skia = { PathBuilder: { Make: () => new RecordingPathBuilder() } };
