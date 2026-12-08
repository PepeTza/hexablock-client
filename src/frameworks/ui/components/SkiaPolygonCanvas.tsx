import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  Canvas,
  Group,
  Path,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

/** One cell polygon to draw on a Skia canvas (`#229`, D-21, D-24). */
export interface SkiaPolygonCell {
  readonly corners: readonly BoardPoint[];
  readonly color: string;
}

interface SkiaPolygonLayer {
  readonly color: string;
  readonly path: SkPath;
}

type PolygonPathBuilder = ReturnType<typeof Skia.PathBuilder.Make>;

function appendPolygon(
  builder: PolygonPathBuilder,
  corners: readonly BoardPoint[],
): void {
  const [first, ...rest] = corners;
  if (first === undefined || corners.length < 3) return;
  builder.moveTo(first.x, first.y);
  for (const { x, y } of rest) {
    builder.lineTo(x, y);
  }
  builder.close();
}

export function buildPolygonLayers(
  cells: readonly SkiaPolygonCell[],
): readonly SkiaPolygonLayer[] {
  const byColor = new Map<string, PolygonPathBuilder>();
  for (const cell of cells) {
    let builder = byColor.get(cell.color);
    if (builder === undefined) {
      builder = Skia.PathBuilder.Make();
      byColor.set(cell.color, builder);
    }
    appendPolygon(builder, cell.corners);
  }
  return Array.from(byColor.entries(), ([color, builder]) => ({
    color,
    path: builder.build(),
  }));
}

/**
 * Batches only consecutive same-color cells so overlapping chip stacks (#249)
 * keep their exact painter draw order while still collapsing runs.
 */
export function buildOrderedPolygonLayers(
  cells: readonly SkiaPolygonCell[],
): readonly SkiaPolygonLayer[] {
  const layers: SkiaPolygonLayer[] = [];
  let currentColor: string | null = null;
  let builder: PolygonPathBuilder | null = null;
  for (const cell of cells) {
    if (builder === null || cell.color !== currentColor) {
      if (builder !== null && currentColor !== null) {
        layers.push({ color: currentColor, path: builder.build() });
      }
      currentColor = cell.color;
      builder = Skia.PathBuilder.Make();
    }
    appendPolygon(builder, cell.corners);
  }
  if (builder !== null && currentColor !== null) {
    layers.push({ color: currentColor, path: builder.build() });
  }
  return layers;
}

export interface SkiaPolygonCanvasProps {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly SkiaPolygonCell[];
  readonly floatingCells?: readonly SkiaPolygonCell[];
  readonly dragX?: SharedValue<number>;
  readonly dragY?: SharedValue<number>;
  /** Preserve cell order using run-length batching for overlapping stacks. */
  readonly preserveOrder?: boolean;
}

function FloatingPolygonGroup({
  layers,
  dragX,
  dragY,
}: {
  readonly layers: readonly SkiaPolygonLayer[];
  readonly dragX: SharedValue<number>;
  readonly dragY: SharedValue<number>;
}) {
  const transform = useDerivedValue(() => [
    { translateX: dragX.value },
    { translateY: dragY.value },
  ]);
  return (
    <Group transform={transform}>
      {layers.map((layer, index) => (
        <Path
          key={`${index}-${layer.color}`}
          path={layer.path}
          color={layer.color}
        />
      ))}
    </Group>
  );
}

/**
 * Shared Skia polygon renderer (`#229`, D-24): batches cells by fill color
 * into `SkPath` instances and optionally draws a floating piece translated on
 * the Reanimated UI thread so dragged pieces never clip inside the play area.
 */
export function SkiaPolygonCanvas({
  width,
  height,
  cells,
  floatingCells = [],
  dragX,
  dragY,
  preserveOrder = false,
}: SkiaPolygonCanvasProps) {
  const layers = useMemo(
    () =>
      preserveOrder
        ? buildOrderedPolygonLayers(cells)
        : buildPolygonLayers(cells),
    [cells, preserveOrder],
  );
  const floatingLayers = useMemo(
    () =>
      preserveOrder
        ? buildOrderedPolygonLayers(floatingCells)
        : buildPolygonLayers(floatingCells),
    [floatingCells, preserveOrder],
  );

  // One flat style object: on the web Skia wraps the canvas in its own <div>,
  // which spreads `style` (an array would become keys '0', '1') and drops the
  // `pointerEvents` prop, so it is also set as a style (#230).
  return (
    <Canvas
      pointerEvents="none"
      style={StyleSheet.flatten([styles.canvas, { width, height }])}
    >
      {layers.map((layer, index) => (
        <Path
          key={`${index}-${layer.color}`}
          path={layer.path}
          color={layer.color}
        />
      ))}
      {dragX !== undefined && dragY !== undefined ? (
        <FloatingPolygonGroup
          layers={floatingLayers}
          dragX={dragX}
          dragY={dragY}
        />
      ) : null}
    </Canvas>
  );
}

const styles = StyleSheet.create({
  canvas: {
    position: 'absolute',
    left: 0,
    top: 0,
    pointerEvents: 'none',
  },
});
