import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import type { ScreenBox } from '@adapters/presentation/board/board-layout';

const NOT_MEASURED: ScreenBox = { width: 0, height: 0 };

/**
 * The space a flexible view really got on this screen (RNF-07): attach
 * `onLayout` to a view with `flex: 1` and `area` is what the header and
 * controls left for the board, measured instead of guessed. It is empty
 * until the first layout, and follows any later change (a split screen, a
 * window resized on the web build).
 */
export function useAvailableArea(): {
  readonly area: ScreenBox;
  readonly onLayout: (event: LayoutChangeEvent) => void;
} {
  const [area, setArea] = useState<ScreenBox>(NOT_MEASURED);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea((previous) =>
      previous.width === width && previous.height === height
        ? previous
        : { width, height },
    );
  }, []);
  return { area, onLayout };
}
