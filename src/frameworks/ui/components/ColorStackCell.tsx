import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import { chipTowerLayers } from '@adapters/presentation/board/chip-tower';
import type { ICellRenderer } from '@adapters/presentation/demo/demo-replay';
import type { ColorStack } from '@domain/variants/hexa-sort/color-stack';
import { Fragment } from 'react';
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
 * Cell renderer of Hexa Sort for the menu demo (#118): the colour of the
 * top chip and the number of chips.
 */
export const colorStackRenderer: ICellRenderer<ColorStack> = {
  look: (stack) => {
    const top = stack?.chips.at(-1);
    return top === undefined || stack === undefined
      ? { color: EMPTY_CELL_COLOR, label: null }
      : {
          color: chipColor(top),
          label: { text: String(stack.chips.length), color: '#ffffff' },
        };
  },
};

/** A chip tile is a little smaller than its cell, so the cell rim shows. */
const TILE_SCALE = 0.9;
/** How far a tile's darker edge shows below it, in cell sizes. */
const EDGE_DEPTH = 0.07;
/** Brightness of a tile's edge compared with its face. */
const EDGE_SHADE = 0.62;
/** Font size of the chip count on the top tile, in cell sizes. */
const COUNT_SCALE = 0.36;

/** The same colour with each channel scaled down, for a tile's edge. */
function darker(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) =>
    Math.round(((value >> shift) & 0xff) * EDGE_SHADE)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

/**
 * A hex cell with its stack of chips drawn as a tower of hex tiles, bottom
 * to top, and the number of chips on the top tile so tall stacks stay
 * readable.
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
  return (
    <>
      <HexCell
        point={point}
        size={size}
        color={chips === null ? EMPTY_CELL_COLOR : STACK_CELL_COLOR}
      />
      {chips !== null && <ChipStack point={point} size={size} chips={chips} />}
    </>
  );
}

/**
 * Chips drawn as a tower of hex tiles around `point`, without a cell: on a
 * stack, or flying between stacks during a cascade (then without the count).
 * Each tile has a darker edge under it, so the tower reads as stacked chips;
 * `chipTowerLayers` decides where each tile goes (#249). A tall tower covers
 * part of the cell above it, so the board draws its cells top to bottom.
 */
export function ChipStack({
  point,
  size,
  chips,
  showCount = true,
}: {
  point: BoardPoint;
  size: number;
  chips: readonly number[];
  showCount?: boolean;
}) {
  const tile = size * TILE_SCALE;
  const edge = Math.max(1, size * EDGE_DEPTH);
  const layers = chipTowerLayers(chips.length, size);
  const top = layers[layers.length - 1] ?? 0;
  return (
    <>
      {chips.map((color, index) => {
        const y = point.y + (layers[index] ?? 0);
        const face = chipColor(color);
        return (
          <Fragment key={index}>
            <HexCell
              point={{ x: point.x, y: y + edge }}
              size={tile}
              color={darker(face)}
            />
            <HexCell point={{ x: point.x, y }} size={tile} color={face} />
          </Fragment>
        );
      })}
      {showCount && chips.length > 0 && (
        <View
          pointerEvents="none"
          style={[
            styles.count,
            {
              left: point.x - size,
              top: point.y + top - size,
              width: size * 2,
              height: size * 2,
            },
          ]}
        >
          <Text
            style={[
              styles.countText,
              { fontSize: Math.max(10, Math.round(size * COUNT_SCALE)) },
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
  count: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontWeight: '700',
    color: '#ffffff',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowRadius: 2,
  },
});
