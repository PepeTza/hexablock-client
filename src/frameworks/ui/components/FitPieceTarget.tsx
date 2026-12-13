import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const PREVIEW_STEP = 8;

interface FitPieceTargetProps {
  readonly label: string;
  readonly hint?: string;
  readonly selected: boolean;
  readonly style: StyleProp<ViewStyle>;
  readonly onPress: () => void;
  readonly dragOrigin?: BoardPoint;
  readonly dragX?: SharedValue<number>;
  readonly dragY?: SharedValue<number>;
  readonly startPickup?: (x: number, y: number) => void;
  readonly finishPickup?: () => void;
  readonly onDragStart?: () => void;
  readonly onDrag?: (delta: BoardPoint) => void;
  readonly onDrop?: (delta: BoardPoint) => void;
  readonly onCancel: () => void;
  readonly children?: ReactNode;
}

export function FitPieceTarget({
  label,
  hint,
  selected,
  style,
  onPress,
  dragOrigin,
  dragX,
  dragY,
  startPickup,
  finishPickup,
  onDragStart,
  onDrag,
  onDrop,
  onCancel,
  children,
}: FitPieceTargetProps) {
  const started = useSharedValue(false);
  const previewX = useSharedValue(0);
  const previewY = useSharedValue(0);
  const callbacks = useRef({ onDragStart, onDrag, onDrop, onCancel });
  useLayoutEffect(() => {
    callbacks.current = { onDragStart, onDrag, onDrop, onCancel };
  }, [onDragStart, onDrag, onDrop, onCancel]);

  const notifyStart = useCallback(() => callbacks.current.onDragStart?.(), []);
  const notifyMove = useCallback(
    (x: number, y: number) => callbacks.current.onDrag?.({ x, y }),
    [],
  );
  const notifyDrop = useCallback(
    (x: number, y: number) => callbacks.current.onDrop?.({ x, y }),
    [],
  );
  const notifyCancel = useCallback(() => callbacks.current.onCancel(), []);
  const canDrag = onDrag !== undefined;
  const originX = dragOrigin?.x ?? 0;
  const originY = dragOrigin?.y ?? 0;
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canDrag)
        .minDistance(6)
        .maxPointers(1)
        .onStart(({ translationX, translationY }) => {
          'worklet';
          started.value = true;
          if (dragX) dragX.value = originX + translationX;
          if (dragY) dragY.value = originY + translationY;
          startPickup?.(originX, originY);
          previewX.value = translationX;
          previewY.value = translationY;
          scheduleOnRN(notifyStart);
          scheduleOnRN(notifyMove, translationX, translationY);
        })
        .onUpdate(({ translationX, translationY }) => {
          'worklet';
          if (dragX) dragX.value = originX + translationX;
          if (dragY) dragY.value = originY + translationY;
          // Keep the piece at the finger while sampling the board highlight.
          if (
            Math.abs(translationX - previewX.value) +
              Math.abs(translationY - previewY.value) >=
            PREVIEW_STEP
          ) {
            previewX.value = translationX;
            previewY.value = translationY;
            scheduleOnRN(notifyMove, translationX, translationY);
          }
        })
        .onEnd(({ translationX, translationY }, success) => {
          'worklet';
          finishPickup?.();
          if (success) scheduleOnRN(notifyDrop, translationX, translationY);
        })
        .onFinalize((_event, success) => {
          'worklet';
          if (started.value && !success) scheduleOnRN(notifyCancel);
          started.value = false;
        }),
    [
      canDrag,
      dragX,
      dragY,
      startPickup,
      finishPickup,
      notifyCancel,
      notifyDrop,
      notifyMove,
      notifyStart,
      originX,
      originY,
      previewX,
      previewY,
      started,
    ],
  );
  const target = (
    <View style={style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ selected }}
        onPress={onPress}
        style={FILL}
      >
        {children}
      </Pressable>
    </View>
  );
  return canDrag ? (
    <GestureDetector gesture={pan}>{target}</GestureDetector>
  ) : (
    target
  );
}

const FILL = { flex: 1 };
