import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import type { PathCommand } from '@test/support/native-modules/react-native-skia';

/** How many commands of `op` a path holds. */
export function countOf(
  commands: readonly PathCommand[],
  op: PathCommand['op'],
): number {
  return commands.filter((command) => command.op === op).length;
}

/** The commands of a closed straight outline through `corners`. */
export function straightOutline(
  corners: readonly BoardPoint[],
): readonly PathCommand[] {
  return [
    ...corners.map(({ x, y }, index) => ({
      op: index === 0 ? ('moveTo' as const) : ('lineTo' as const),
      args: [x, y],
    })),
    { op: 'close', args: [] },
  ];
}
