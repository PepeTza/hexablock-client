import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { StyleSheet, Text, View } from 'react-native';

import { HexCell } from './HexCell';

const EMPTY_CELL_COLOR = '#cfd9e8';
const STACK_CELL_COLOR = '#e8eef7';
/**
 * One display colour per chip colour index (the level spec allows 2 to 8
 * colours). A theme of the screen, not a rule: the domain only knows indexes.
 */
const CHIP_COLORS = [
  '#e11d48',
  '#2563eb',
  '#16a34a',
  '#f59e0b',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#57534e',
];

function chipColor(color: number): string {
  return CHIP_COLORS[color % CHIP_COLORS.length] ?? '#000000';
}

/**
 * A hex cell with its stack of chips drawn bottom to top, as thin bars, and
 * the number of chips on top so tall stacks stay readable.
 */
export function ColorStackCell({
  point,
  size,
  chips,
}: {
  point: BoardPoint;
  size: number;
  chips: readonly number[] | null;
}) {
  const barWidth = size * 1.1;
  const space = size * 1.3;
  const barHeight =
    chips === null ? 0 : Math.min(size * 0.2, space / chips.length);
  return (
    <>
      <HexCell
        point={point}
        size={size}
        color={chips === null ? EMPTY_CELL_COLOR : STACK_CELL_COLOR}
      />
      {chips !== null && (
        <View
          pointerEvents="none"
          style={[
            styles.stack,
            {
              left: point.x - barWidth / 2,
              top: point.y - space / 2,
              width: barWidth,
              height: space,
            },
          ]}
        >
          {chips.map((color, index) => (
            <View
              key={index}
              style={[
                styles.chip,
                {
                  height: Math.max(1, barHeight - 1),
                  backgroundColor: chipColor(color),
                },
              ]}
            />
          ))}
          <Text
            style={[
              styles.count,
              { fontSize: Math.max(10, Math.round(size * 0.32)) },
            ]}
          >
            {chips.length}
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  stack: {
    position: 'absolute',
    flexDirection: 'column-reverse',
    alignItems: 'center',
  },
  chip: { width: '100%', borderRadius: 2, marginTop: 1 },
  count: { fontWeight: '700', color: '#17243c' },
});
