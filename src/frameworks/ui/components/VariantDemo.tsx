import { Fragment, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { extentOf } from '@adapters/presentation/board/board-layout';
import type { DemoFactory } from '@adapters/presentation/demo/menu-demo-registry';

import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { HexCell } from './HexCell';

/** Time between two moves of a demo: slow enough to follow each one. */
const DEMO_STEP_MS = 700;
/** Share of a cell its hexagon fills, leaving a thin gap between cells. */
const CELL_FILL = 0.92;
/** Size of a label's text, as a share of the cell size. */
const LABEL_SCALE = 0.6;

interface VariantDemoProps {
  /** Starts the demo; called once, when the card is centred. */
  readonly create: DemoFactory;
}

/**
 * Humble View of a variant's demo on its menu card (#118): a fresh replay
 * of the variant's real engine, drawn through the variant's own cell
 * renderer, one move every `DEMO_STEP_MS`, in a loop. The carousel mounts
 * it only on the centred card, keyed by the variant, so switching cards
 * unmounts it and its timer stops: a single board animates at a time.
 */
export function VariantDemo({ create }: VariantDemoProps) {
  const [player] = useState(create);
  const [frame, setFrame] = useState(() => player.frame);

  useEffect(() => {
    const timer = setInterval(() => {
      player.step();
      setFrame(player.frame);
    }, DEMO_STEP_MS);
    return () => clearInterval(timer);
  }, [player]);

  const extent = extentOf(
    frame.map(({ center }) => center),
    PORTRAIT_LAYOUT.cellMargin,
  );
  return (
    <View pointerEvents="none" style={styles.demo}>
      <BoardArea extent={extent}>
        {({ cellSize, width, height, origin }) => (
          <View style={{ width, height }}>
            {frame.map(({ key, center, look }) => {
              const point = {
                x: origin.x + center.x * cellSize,
                y: origin.y + center.y * cellSize,
              };
              return (
                <Fragment key={key}>
                  <HexCell
                    point={point}
                    size={cellSize * CELL_FILL}
                    color={look.color}
                  />
                  {look.label !== null && (
                    <Text
                      style={[
                        styles.label,
                        {
                          left: point.x - cellSize,
                          top: point.y - cellSize / 2,
                          width: cellSize * 2,
                          lineHeight: cellSize,
                          fontSize: cellSize * LABEL_SCALE,
                          color: look.label.color,
                        },
                      ]}
                    >
                      {look.label.text}
                    </Text>
                  )}
                </Fragment>
              );
            })}
          </View>
        )}
      </BoardArea>
    </View>
  );
}

const styles = StyleSheet.create({
  demo: { width: '100%', height: '100%' },
  label: {
    position: 'absolute',
    textAlign: 'center',
    fontWeight: '700',
  },
});
