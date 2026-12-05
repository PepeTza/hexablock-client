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

/** One pointy-top hex cell to draw on a Skia canvas (`#229`, D-21, D-24). */
export interface SkiaHexCell {
  readonly point: BoardPoint;
  readonly size: number;
  readonly color: string;
}

interface SkiaHexLayer {
  readonly color: string;
  readonly path: SkPath;
}

type HexPathBuilder = ReturnType<typeof Skia.PathBuilder.Make>;

function appendPointyHex(
  builder: HexPathBuilder,
  point: BoardPoint,
  size: number,
): void {
  for (let side = 0; side < 6; side += 1) {
    const angle = (Math.PI / 180) * (60 * side - 30);
    const x = point.x + size * Math.cos(angle);
    const y = point.y + size * Math.sin(angle);
    if (side === 0) {
      builder.moveTo(x, y);
    } else {
      builder.lineTo(x, y);
    }
  }
  builder.close();
}

function buildHexLayers(
  cells: readonly SkiaHexCell[],
): readonly SkiaHexLayer[] {
  const byColor = new Map<string, HexPathBuilder>();
  for (const cell of cells) {
    let builder = byColor.get(cell.color);
    if (builder === undefined) {
      builder = Skia.PathBuilder.Make();
      byColor.set(cell.color, builder);
    }
    appendPointyHex(builder, cell.point, cell.size);
  }
  return Array.from(byColor.entries(), ([color, builder]) => ({
    color,
    path: builder.build(),
  }));
}

/**
 * Batches only consecutive same-color cells so overlapping hex stacks (#249)
 * keep their exact painter draw order while still collapsing runs.
 */
export function buildOrderedHexLayers(
  cells: readonly SkiaHexCell[],
): readonly SkiaHexLayer[] {
  const layers: SkiaHexLayer[] = [];
  let currentColor: string | null = null;
  let builder: HexPathBuilder | null = null;
  for (const cell of cells) {
    if (builder === null || cell.color !== currentColor) {
      if (builder !== null && currentColor !== null) {
        layers.push({ color: currentColor, path: builder.build() });
      }
      currentColor = cell.color;
      builder = Skia.PathBuilder.Make();
    }
    appendPointyHex(builder, cell.point, cell.size);
  }
  if (builder !== null && currentColor !== null) {
    layers.push({ color: currentColor, path: builder.build() });
  }
  return layers;
}

export interface SkiaHexCanvasProps {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly SkiaHexCell[];
  readonly floatingCells?: readonly SkiaHexCell[];
  readonly dragX?: SharedValue<number>;
  readonly dragY?: SharedValue<number>;
  /** Preserve cell order using run-length batching for overlapping stacks. */
  readonly preserveOrder?: boolean;
}

function FloatingHexGroup({
  layers,
  dragX,
  dragY,
}: {
  readonly layers: readonly SkiaHexLayer[];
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
 * Shared Skia hex-board renderer (`#229`, D-24): batches cells by fill color
 * into `SkPath` instances and optionally draws a floating piece translated on
 * the Reanimated UI thread so dragged pieces never clip inside the play area.
 */
export function SkiaHexCanvas({
  width,
  height,
  cells,
  floatingCells = [],
  dragX,
  dragY,
  preserveOrder = false,
}: SkiaHexCanvasProps) {
  const layers = useMemo(
    () =>
      preserveOrder ? buildOrderedHexLayers(cells) : buildHexLayers(cells),
    [cells, preserveOrder],
  );
  const floatingLayers = useMemo(
    () =>
      preserveOrder
        ? buildOrderedHexLayers(floatingCells)
        : buildHexLayers(floatingCells),
    [floatingCells, preserveOrder],
  );

  return (
    <Canvas pointerEvents="none" style={[styles.canvas, { width, height }]}>
      {layers.map((layer, index) => (
        <Path
          key={`${index}-${layer.color}`}
          path={layer.path}
          color={layer.color}
        />
      ))}
      {dragX !== undefined && dragY !== undefined ? (
        <FloatingHexGroup layers={floatingLayers} dragX={dragX} dragY={dragY} />
      ) : null}
    </Canvas>
  );
}

const styles = StyleSheet.create({
  canvas: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
