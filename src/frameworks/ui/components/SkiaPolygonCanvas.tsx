import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import {
  Canvas,
  type CanvasProps,
  Group,
  Path,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import {
  Easing,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  type TileSymbol,
} from '../theme/arcilla-theme';

export type SkiaPolygonKind = 'flat' | 'recess' | 'tile';

/** One cell polygon to draw on a Skia canvas (`#229`, `#250`, Arcilla bevels). */
export interface SkiaPolygonCell {
  readonly corners: readonly BoardPoint[];
  readonly color: string;
  readonly kind?: SkiaPolygonKind;
  readonly cutback?: number;
  readonly sideColor?: string;
  readonly sideDepth?: number;
  readonly highlightColor?: string;
  readonly edgeColor?: string;
  readonly rimColor?: string;
  readonly insetUpperColor?: string;
  readonly markColor?: string;
  readonly symbol?: TileSymbol;
}

interface SkiaPolygonLayer {
  readonly color: string;
  readonly path: SkPath;
}

interface PrimitiveShape {
  readonly color: string;
  readonly corners: readonly BoardPoint[];
  readonly cutback: number;
  readonly symbol?: TileSymbol;
}

type PolygonPathBuilder = ReturnType<typeof Skia.PathBuilder.Make>;

/** Arithmetic centroid of a polygon's vertices. */
export function polygonCentroid(corners: readonly BoardPoint[]): BoardPoint {
  if (corners.length === 0) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  for (const { x, y } of corners) {
    sumX += x;
    sumY += y;
  }
  return { x: sumX / corners.length, y: sumY / corners.length };
}

/** Average radial distance from centroid to polygon corners. */
export function polygonRadius(
  corners: readonly BoardPoint[],
  center = polygonCentroid(corners),
): number {
  if (corners.length === 0) return 0;
  let total = 0;
  for (const { x, y } of corners) {
    total += Math.hypot(x - center.x, y - center.y);
  }
  return total / corners.length;
}

/** Scales any polygon radially around `center` without geometry assumptions. */
export function scalePolygon(
  corners: readonly BoardPoint[],
  scale: number,
  center: BoardPoint = polygonCentroid(corners),
  offsetY = 0,
): readonly BoardPoint[] {
  return corners.map(({ x, y }) => ({
    x: center.x + (x - center.x) * scale,
    y: center.y + (y - center.y) * scale + offsetY,
  }));
}

/** Translates every vertex of `corners` by `(dx, dy)`. */
export function offsetPolygon(
  corners: readonly BoardPoint[],
  dx: number,
  dy: number,
): readonly BoardPoint[] {
  return corners.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
}

/** Appends a closed straight or corner-rounded polygon path for any N-gon. */
export function appendRoundedPolygon(
  builder: PolygonPathBuilder,
  corners: readonly BoardPoint[],
  cutback = 0,
): void {
  const count = corners.length;
  const first = corners[0];
  if (first === undefined || count < 3) return;
  const t = Math.max(0, Math.min(0.35, cutback));
  if (t === 0) {
    builder.moveTo(first.x, first.y);
    for (let i = 1; i < count; i += 1) {
      const pt = corners[i];
      if (pt !== undefined) builder.lineTo(pt.x, pt.y);
    }
    builder.close();
    return;
  }

  const last = corners[count - 1] ?? first;
  const remaining = 1 - t;
  builder.moveTo(
    last.x + (first.x - last.x) * remaining,
    last.y + (first.y - last.y) * remaining,
  );
  for (let i = 0; i < count; i += 1) {
    const curr = corners[i];
    const next = corners[(i + 1) % count];
    if (curr === undefined || next === undefined) continue;
    const dx = next.x - curr.x;
    const dy = next.y - curr.y;
    builder.quadTo(curr.x, curr.y, curr.x + dx * t, curr.y + dy * t);
    builder.lineTo(curr.x + dx * remaining, curr.y + dy * remaining);
  }
  builder.close();
}

/** Appends an embossed geometric symbol scaled to the enclosing polygon. */
export function appendSymbolPath(
  builder: PolygonPathBuilder,
  corners: readonly BoardPoint[],
  symbol: TileSymbol,
): void {
  if (corners.length < 3) return;
  const c = polygonCentroid(corners);
  const r = polygonRadius(corners, c) * 0.4;
  if (r <= 0.5) return;

  switch (symbol) {
    case 'spark': {
      const w = r * 0.34;
      builder.moveTo(c.x, c.y - r);
      builder.quadTo(c.x + w * 0.35, c.y - w * 0.35, c.x + r, c.y);
      builder.quadTo(c.x + w * 0.35, c.y + w * 0.35, c.x, c.y + r);
      builder.quadTo(c.x - w * 0.35, c.y + w * 0.35, c.x - r, c.y);
      builder.quadTo(c.x - w * 0.35, c.y - w * 0.35, c.x, c.y - r);
      builder.close();
      return;
    }
    case 'leaf': {
      builder.moveTo(c.x, c.y - r * 0.95);
      builder.quadTo(c.x + r * 0.95, c.y, c.x, c.y + r * 0.95);
      builder.quadTo(c.x - r * 0.95, c.y, c.x, c.y - r * 0.95);
      builder.close();
      return;
    }
    case 'crescent': {
      builder.moveTo(c.x + r * 0.38, c.y - r * 0.86);
      builder.quadTo(c.x - r * 0.92, c.y, c.x + r * 0.38, c.y + r * 0.86);
      builder.quadTo(c.x - r * 0.25, c.y, c.x + r * 0.38, c.y - r * 0.86);
      builder.close();
      return;
    }
    case 'diamond': {
      builder.moveTo(c.x, c.y - r * 0.95);
      builder.lineTo(c.x + r * 0.72, c.y);
      builder.lineTo(c.x, c.y + r * 0.95);
      builder.lineTo(c.x - r * 0.72, c.y);
      builder.close();
      return;
    }
    case 'ring': {
      const outer = r * 0.84;
      const inner = r * 0.42;
      builder.moveTo(c.x, c.y - outer);
      builder.quadTo(c.x + outer, c.y - outer, c.x + outer, c.y);
      builder.quadTo(c.x + outer, c.y + outer, c.x, c.y + outer);
      builder.quadTo(c.x - outer, c.y + outer, c.x - outer, c.y);
      builder.quadTo(c.x - outer, c.y - outer, c.x, c.y - outer);
      builder.close();
      builder.moveTo(c.x, c.y - inner);
      builder.quadTo(c.x - inner, c.y - inner, c.x - inner, c.y);
      builder.quadTo(c.x - inner, c.y + inner, c.x, c.y + inner);
      builder.quadTo(c.x + inner, c.y + inner, c.x + inner, c.y);
      builder.quadTo(c.x + inner, c.y - inner, c.x, c.y - inner);
      builder.close();
      return;
    }
    case 'chevron': {
      const h = r * 0.45;
      builder.moveTo(c.x, c.y - r * 0.65);
      builder.lineTo(c.x + r * 0.85, c.y + r * 0.2);
      builder.lineTo(c.x + r * 0.55, c.y + r * 0.55);
      builder.lineTo(c.x, c.y + h - r * 0.45);
      builder.lineTo(c.x - r * 0.55, c.y + r * 0.55);
      builder.lineTo(c.x - r * 0.85, c.y + r * 0.2);
      builder.close();
      return;
    }
    case 'cross': {
      const arm = r * 0.28;
      const len = r * 0.88;
      builder.moveTo(c.x - arm, c.y - len);
      builder.lineTo(c.x + arm, c.y - len);
      builder.lineTo(c.x + arm, c.y - arm);
      builder.lineTo(c.x + len, c.y - arm);
      builder.lineTo(c.x + len, c.y + arm);
      builder.lineTo(c.x + arm, c.y + arm);
      builder.lineTo(c.x + arm, c.y + len);
      builder.lineTo(c.x - arm, c.y + len);
      builder.lineTo(c.x - arm, c.y + arm);
      builder.lineTo(c.x - len, c.y + arm);
      builder.lineTo(c.x - len, c.y - arm);
      builder.lineTo(c.x - arm, c.y - arm);
      builder.close();
      return;
    }
    case 'dot': {
      builder.addCircle(c.x, c.y, r * 0.58);
    }
  }
}

function appendPrimitive(
  builder: PolygonPathBuilder,
  primitive: PrimitiveShape,
): void {
  if (primitive.symbol !== undefined) {
    appendSymbolPath(builder, primitive.corners, primitive.symbol);
    return;
  }
  appendRoundedPolygon(builder, primitive.corners, primitive.cutback);
}

/** Expands one logical `SkiaPolygonCell` into sculpted paint primitives. */
export function expandPolygonPrimitives(
  cell: SkiaPolygonCell,
): readonly PrimitiveShape[] {
  const kind = cell.kind ?? 'flat';
  const cutback =
    cell.cutback ?? (kind === 'flat' ? 0 : ARCILLA_GEOMETRY.cornerCutback);

  if (kind === 'flat') {
    return [{ color: cell.color, corners: cell.corners, cutback }];
  }

  const center = polygonCentroid(cell.corners);
  const radius = polygonRadius(cell.corners, center);
  if (kind === 'recess') {
    return [
      {
        color: cell.edgeColor ?? ARCILLA_COLORS.cellEdge,
        corners: cell.corners,
        cutback,
      },
      {
        color: cell.rimColor ?? ARCILLA_COLORS.cellRim,
        corners: scalePolygon(cell.corners, 0.945, center),
        cutback,
      },
      {
        color: cell.insetUpperColor ?? ARCILLA_COLORS.cellInsetUpper,
        corners: scalePolygon(cell.corners, 0.87, center, radius * 0.015),
        cutback,
      },
      {
        color: cell.color,
        corners: scalePolygon(cell.corners, 0.825, center, radius * 0.045),
        cutback,
      },
    ];
  }

  const sideDepth =
    cell.sideDepth ?? radius * (ARCILLA_GEOMETRY.tileSideDepth + 0.045);
  const primitives: PrimitiveShape[] = [];
  if (cell.sideColor !== undefined && sideDepth > 0) {
    primitives.push({
      color: cell.sideColor,
      corners: offsetPolygon(cell.corners, 0, sideDepth),
      cutback,
    });
  }
  const topCorners =
    cell.edgeColor !== undefined
      ? scalePolygon(cell.corners, 0.91, center)
      : cell.corners;
  if (cell.edgeColor !== undefined) {
    primitives.push({
      color: cell.edgeColor,
      corners: cell.corners,
      cutback,
    });
  }
  if (cell.highlightColor !== undefined) {
    primitives.push({
      color: cell.highlightColor,
      corners: topCorners,
      cutback,
    });
    primitives.push({
      color: cell.color,
      corners: scalePolygon(topCorners, 0.945, center, radius * 0.038),
      cutback,
    });
  } else {
    primitives.push({
      color: cell.color,
      corners: topCorners,
      cutback,
    });
  }
  if (cell.symbol !== undefined && cell.markColor !== undefined) {
    primitives.push({
      color: cell.highlightColor ?? cell.color,
      corners: offsetPolygon(cell.corners, 0, radius * 0.05),
      cutback: 0,
      symbol: cell.symbol,
    });
    primitives.push({
      color: cell.markColor,
      corners: cell.corners,
      cutback: 0,
      symbol: cell.symbol,
    });
  }
  return primitives;
}

export function buildPolygonLayers(
  cells: readonly SkiaPolygonCell[],
): readonly SkiaPolygonLayer[] {
  const byColor = new Map<string, PolygonPathBuilder>();
  try {
    for (const cell of cells) {
      for (const primitive of expandPolygonPrimitives(cell)) {
        let builder = byColor.get(primitive.color);
        if (builder === undefined) {
          builder = Skia.PathBuilder.Make();
          byColor.set(primitive.color, builder);
        }
        appendPrimitive(builder, primitive);
      }
    }
    return Array.from(byColor, ([color, builder]) => ({
      color,
      path: builder.detach(),
    }));
  } finally {
    for (const builder of byColor.values()) builder.dispose();
  }
}

/**
 * Batches only consecutive same-color primitives so overlapping chip stacks
 * (#249) keep their exact painter draw order while still collapsing runs.
 */
export function buildOrderedPolygonLayers(
  cells: readonly SkiaPolygonCell[],
  disjointBaseCount = 0,
): readonly SkiaPolygonLayer[] {
  if (disjointBaseCount > 0) {
    return [
      ...buildPolygonLayers(cells.slice(0, disjointBaseCount)),
      ...buildOrderedPolygonLayers(cells.slice(disjointBaseCount)),
    ];
  }
  const layers: SkiaPolygonLayer[] = [];
  let currentColor: string | null = null;
  if (cells.length === 0) return layers;
  // detach() leaves the path with Skia and resets the builder for the next run.
  const builder = Skia.PathBuilder.Make();
  try {
    for (const cell of cells) {
      for (const primitive of expandPolygonPrimitives(cell)) {
        if (currentColor !== null && primitive.color !== currentColor) {
          layers.push({ color: currentColor, path: builder.detach() });
        }
        currentColor = primitive.color;
        appendPrimitive(builder, primitive);
      }
    }
    if (currentColor !== null) {
      layers.push({ color: currentColor, path: builder.detach() });
    }
    return layers;
  } finally {
    builder.dispose();
  }
}

export interface RotatingTrayPiece {
  readonly id: number;
  readonly cells: readonly SkiaPolygonCell[];
  readonly center: BoardPoint;
  readonly rotation: number;
  readonly reducedMotion: boolean;
}

function RotatingTrayGroup({
  cells,
  center,
  rotation,
  reducedMotion,
}: RotatingTrayPiece) {
  const radiansPerStep = Math.PI / 3;
  const angle = useSharedValue(rotation * radiansPerStep);
  const lastRotation = useRef(rotation);
  const target = useRef(rotation * radiansPerStep);
  useEffect(() => {
    const step = ((rotation - lastRotation.current + 9) % 6) - 3;
    lastRotation.current = rotation;
    if (step === 0) return;
    target.current += step * radiansPerStep;
    angle.value = reducedMotion
      ? target.current
      : withTiming(target.current, {
          duration: 185,
          easing: Easing.out(Easing.cubic),
        });
  }, [angle, radiansPerStep, reducedMotion, rotation]);
  const transform = useDerivedValue(() => [{ rotate: angle.value }]);
  const layers = useMemo(() => buildPolygonLayers(cells), [cells]);

  return (
    <Group origin={center} transform={transform}>
      {layers.map(({ path, color }, index) => (
        <Path key={`${index}-${color}`} path={path} color={color} />
      ))}
    </Group>
  );
}

export interface SkiaPolygonCanvasProps {
  readonly canvasRef?: CanvasProps['ref'];
  readonly children?: ReactNode;
  /** Sort hover sits above the stacks but behind the dragged piece. */
  readonly highlight?: SkiaPolygonCell;
  readonly width: number;
  readonly height: number;
  readonly cells: readonly SkiaPolygonCell[];
  readonly rotatingTrayPieces?: readonly RotatingTrayPiece[];
  readonly floatingCells?: readonly SkiaPolygonCell[];
  readonly dragX?: SharedValue<number>;
  readonly dragY?: SharedValue<number>;
  readonly dragRotation?: SharedValue<number>;
  readonly dragLift?: SharedValue<number>;
  readonly dragProgress?: SharedValue<number>;
  readonly dragStartScale?: number;
  readonly dragStartOffset?: BoardPoint;
  readonly dragPivot?: BoardPoint;
  /** Preserve cell order using run-length batching for overlapping stacks. */
  readonly preserveOrder?: boolean;
  /** Leading board recesses never overlap and can share paths by color. */
  readonly disjointBaseCount?: number;
}

function FloatingPolygonGroup({
  layers,
  shadows,
  dragX,
  dragY,
  rotation,
  lift,
  pivot,
  progress,
  startScale = 1,
  startOffset,
}: {
  readonly layers: readonly SkiaPolygonLayer[];
  readonly shadows: readonly SkiaPolygonLayer[];
  readonly dragX: SharedValue<number>;
  readonly dragY: SharedValue<number>;
  readonly rotation?: SharedValue<number>;
  readonly lift?: SharedValue<number>;
  readonly pivot?: BoardPoint;
  readonly progress?: SharedValue<number>;
  readonly startScale?: number;
  readonly startOffset?: BoardPoint;
}) {
  const transform = useDerivedValue(() => [
    {
      translateX:
        dragX.value + (startOffset?.x ?? 0) * (1 - (progress?.value ?? 1)),
    },
    {
      translateY:
        dragY.value + (startOffset?.y ?? 0) * (1 - (progress?.value ?? 1)),
    },
  ]);
  const tilt = useDerivedValue(() => [
    { rotate: rotation?.value ?? 0 },
    { scale: startScale + (1 - startScale) * (progress?.value ?? 1) },
  ]);
  const liftTransform = useDerivedValue(() => [
    { translateY: lift?.value ?? -4 },
  ]);
  return (
    <Group transform={transform}>
      <Group origin={pivot} transform={tilt}>
        {shadows.map(({ path }, index) => (
          <Path
            key={index}
            path={path}
            color={ARCILLA_COLORS.floatingCellShadow}
          />
        ))}
        <Group transform={liftTransform}>
          {layers.map((layer, index) => (
            <Path
              key={`${index}-${layer.color}`}
              path={layer.path}
              color={layer.color}
            />
          ))}
        </Group>
      </Group>
    </Group>
  );
}

/**
 * Shared Skia polygon renderer (`#229`, `#250`, Arcilla bevels): batches
 * geometry-defined polygons by fill color into `SkPath` instances and
 * optionally draws a floating piece translated on the Reanimated UI thread.
 */
export function SkiaPolygonCanvas({
  canvasRef,
  children,
  highlight,
  width,
  height,
  cells,
  rotatingTrayPieces = [],
  floatingCells = [],
  dragX,
  dragY,
  dragRotation,
  dragLift,
  dragPivot,
  dragProgress,
  dragStartScale,
  dragStartOffset,
  preserveOrder = false,
  disjointBaseCount = 0,
}: SkiaPolygonCanvasProps) {
  const layers = useMemo(
    () =>
      preserveOrder
        ? buildOrderedPolygonLayers(cells, disjointBaseCount)
        : buildPolygonLayers(cells),
    [cells, preserveOrder, disjointBaseCount],
  );
  const highlightLayers = useMemo(
    () => (highlight ? buildOrderedPolygonLayers([highlight]) : []),
    [highlight],
  );
  const floatingLayers = useMemo(
    () =>
      preserveOrder
        ? buildOrderedPolygonLayers(floatingCells)
        : buildPolygonLayers(floatingCells),
    [floatingCells, preserveOrder],
  );

  const shadows = useMemo(
    () =>
      buildPolygonLayers(
        floatingCells.map(({ corners, cutback }) => ({
          corners: offsetPolygon(corners, 0, 4),
          cutback,
          color: ARCILLA_COLORS.floatingCellShadow,
        })),
      ),
    [floatingCells],
  );
  // One flat style object: on the web Skia wraps the canvas in its own <div>,
  // which spreads `style` (an array would become keys '0', '1') and drops the
  // `pointerEvents` prop, so it is also set as a style (#230).
  return (
    <Canvas
      ref={canvasRef}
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
      {highlightLayers.map(({ path, color }, index) => (
        <Path key={'highlight-' + index} path={path} color={color} />
      ))}
      {rotatingTrayPieces.map((piece) => (
        <RotatingTrayGroup key={piece.id} {...piece} />
      ))}
      {floatingLayers.length > 0 &&
      dragX !== undefined &&
      dragY !== undefined ? (
        <FloatingPolygonGroup
          layers={floatingLayers}
          shadows={shadows}
          dragX={dragX}
          dragY={dragY}
          rotation={dragRotation}
          lift={dragLift}
          pivot={dragPivot}
          progress={dragProgress}
          startScale={dragStartScale}
          startOffset={dragStartOffset}
        />
      ) : null}
      {children}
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
