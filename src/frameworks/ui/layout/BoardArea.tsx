import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  type BoardExtent,
  type BoardFit,
  fitBoard,
} from '@adapters/presentation/board/board-layout';

import { PORTRAIT_LAYOUT } from './portrait-layout';
import { useAvailableArea } from './use-available-area';

interface BoardAreaProps {
  /** What the screen draws here, in cell units. */
  readonly extent: BoardExtent;
  /** Pixels the drawing keeps for text that does not scale (a label). */
  readonly reservedHeight?: number;
  /** Draws the board at the fitted size; called only once it fits. */
  readonly children: (fit: BoardFit, availableHeight: number) => ReactNode;
}

/**
 * The flexible space between a game screen's header and its controls
 * (RNF-07, D-30): it measures itself and draws the board at the largest
 * size that fits (`fitBoard`). Until it is measured, or when nothing
 * fits, it draws nothing, so no projection is built with no cell size.
 */
export function BoardArea({
  extent,
  reservedHeight = 0,
  children,
}: BoardAreaProps) {
  const { area, onLayout } = useAvailableArea();
  const availableHeight = Math.max(0, area.height - reservedHeight);
  const fit = fitBoard(
    { width: area.width, height: availableHeight },
    extent,
    PORTRAIT_LAYOUT,
  );
  return (
    <View style={styles.area} onLayout={onLayout}>
      {fit !== null && children(fit, availableHeight)}
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
