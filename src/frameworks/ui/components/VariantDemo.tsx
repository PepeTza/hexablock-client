import { extentOf } from '@adapters/presentation/board/board-layout';
import type { DemoFactory } from '@adapters/presentation/demo/menu-demo-registry';
import { useIsFocused } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { ARCILLA_COLORS, ARCILLA_GEOMETRY } from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';
import { SkiaPolygonCanvas, type SkiaPolygonCell } from './SkiaPolygonCanvas';

/** How the menu demos play and look (#118, D-31), in one place. */
const MENU_DEMO = {
  /** Time between two moves: slow enough to follow each one. */
  stepMs: 700,
  /** Share of a cell its polygon fills, leaving a thin gap between cells. */
  cellFill: 0.92,
  /** Size of a label's text, as a share of the cell size. */
  labelScale: 0.56,
} as const;

interface VariantDemoProps {
  /** Starts the demo; called once, when the card is centred. */
  readonly create: DemoFactory;
}

/**
 * Humble View of a variant's demo on its menu card (#118): a fresh replay
 * of the variant's real engine, drawn through the variant's own cell
 * renderer, one move every `DEMO_STEP_MS`, in a loop. The carousel mounts
 * it only on the centred card, keyed by the variant, so switching cards
 * unmounts it and its timer stops: a single board animates at a time. It
 * also waits while the menu is hidden under another screen.
 */
export function VariantDemo({ create }: VariantDemoProps) {
  const [player] = useState(() => create());
  const [frame, setFrame] = useState(() => player.frame);
  // The menu stays mounted under a game: the demo waits while it is hidden.
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused) return;
    const timer = setInterval(() => {
      player.step();
      setFrame(player.frame);
    }, MENU_DEMO.stepMs);
    return () => clearInterval(timer);
  }, [player, focused]);

  const extent = extentOf(
    frame.map(({ center }) => center),
    PORTRAIT_LAYOUT.cellMargin,
  );
  return (
    <View pointerEvents="none" style={styles.demo}>
      <BoardArea extent={extent}>
        {({ cellSize, width, height, origin }) => {
          const cells = frame.map(({ key, center, corners, look }) => ({
            key,
            look,
            corners: corners.map((corner) => ({
              x:
                origin.x +
                (center.x + (corner.x - center.x) * MENU_DEMO.cellFill) *
                  cellSize,
              y:
                origin.y +
                (center.y + (corner.y - center.y) * MENU_DEMO.cellFill) *
                  cellSize,
            })),
            point: {
              x: origin.x + center.x * cellSize,
              y: origin.y + center.y * cellSize,
            },
          }));
          const sideDepth = Math.max(1, cellSize * 0.1);
          const canvasCells: SkiaPolygonCell[] = cells.map(
            ({ corners, look }) =>
              look.color === BOARD_COLORS.emptyCell
                ? {
                    corners,
                    color: look.color,
                    kind: 'recess',
                    cutback: ARCILLA_GEOMETRY.cornerCutback,
                    rimColor: ARCILLA_COLORS.cellRim,
                    edgeColor: ARCILLA_COLORS.cellEdge,
                  }
                : {
                    corners,
                    color: look.color,
                    kind: 'tile',
                    cutback: ARCILLA_GEOMETRY.cornerCutback,
                    highlightColor: ARCILLA_COLORS.surfaceCreamWarm,
                    sideColor: ARCILLA_COLORS.cardDarkClay,
                    sideDepth,
                  },
          );
          return (
            <View style={{ width, height }}>
              <SkiaPolygonCanvas
                width={width}
                height={height}
                cells={canvasCells}
              />
              {cells.map(({ key, point, look }) =>
                look.label !== null ? (
                  <Text
                    key={key}
                    style={[
                      styles.label,
                      {
                        left: point.x - cellSize,
                        top: point.y - cellSize / 2,
                        width: cellSize * 2,
                        lineHeight: cellSize,
                        fontSize: cellSize * MENU_DEMO.labelScale,
                        color: look.label.color,
                      },
                    ]}
                  >
                    {look.label.text}
                  </Text>
                ) : null,
              )}
            </View>
          );
        }}
      </BoardArea>
    </View>
  );
}

const styles = StyleSheet.create({
  demo: { width: '100%', height: '100%' },
  label: {
    position: 'absolute',
    textAlign: 'center',
    fontWeight: '800',
  },
});
