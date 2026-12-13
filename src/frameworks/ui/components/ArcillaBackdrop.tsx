import {
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  Rect,
  vec,
  interpolateColors,
} from '@shopify/react-native-skia';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { ARCILLA_COLORS, arcillaVariantTheme } from '../theme/arcilla-theme';

interface ArcillaBackdropProps {
  readonly gameId: string;
  readonly previousGameId?: string;
  readonly transition?: SharedValue<number>;
  readonly surface?: 'game' | 'menu' | 'loading';
}

/**
 * Full-bleed Arcilla gradient + warm radial center glow drawn in Skia behind a
 * screen without modifying layout metrics or requiring extra native packages.
 */
export function ArcillaBackdrop({
  gameId,
  surface = 'game',
  previousGameId,
  transition,
}: ArcillaBackdropProps) {
  const { width, height } = useWindowDimensions();
  const theme = arcillaVariantTheme(gameId);
  const [topColor, glowColor, bottomColor] =
    surface === 'loading'
      ? [
          ARCILLA_COLORS.loading.backdropTop,
          ARCILLA_COLORS.loading.backdropGlow,
          ARCILLA_COLORS.loading.base,
        ]
      : surface === 'menu'
        ? [
            theme.menuBackgroundTop,
            theme.menuBackgroundGlow,
            theme.menuBackgroundBottom,
          ]
        : [theme.backgroundTop, theme.backgroundGlow, theme.backgroundBottom];
  const previous =
    previousGameId === undefined ? null : arcillaVariantTheme(previousGameId);
  const fromTop = previous?.menuBackgroundTop ?? topColor;
  const fromGlow = previous?.menuBackgroundGlow ?? glowColor;
  const fromBottom = previous?.menuBackgroundBottom ?? bottomColor;
  const gradient = useDerivedValue(() => {
    if (transition === undefined) return [topColor, bottomColor];
    const amount = transition.value;
    return [
      interpolateColors(amount, [0, 1], [fromTop, topColor]),
      interpolateColors(amount, [0, 1], [fromBottom, bottomColor]),
    ];
  });
  const glow = useDerivedValue(() => {
    if (transition === undefined) return [glowColor, `${topColor}00`];
    const amount = transition.value;
    return [
      interpolateColors(amount, [0, 1], [fromGlow, glowColor]),
      interpolateColors(amount, [0, 1], [`${fromTop}00`, `${topColor}00`]),
    ];
  });
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const centerX = safeWidth / 2;
  const centerY = safeHeight * (surface === 'menu' ? 0.44 : 0.42);
  const glowRadius = Math.max(safeWidth, safeHeight) * 0.56;

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: topColor }]}
    >
      <Canvas
        pointerEvents="none"
        style={StyleSheet.flatten([
          StyleSheet.absoluteFill,
          { pointerEvents: 'none' },
        ])}
      >
        <Rect x={0} y={0} width={safeWidth} height={safeHeight}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, safeHeight)}
            colors={previous === null ? [topColor, bottomColor] : gradient}
          />
        </Rect>
        <Circle cx={centerX} cy={centerY} r={glowRadius}>
          <RadialGradient
            c={vec(centerX, centerY)}
            r={glowRadius}
            colors={previous === null ? [glowColor, `${topColor}00`] : glow}
          />
        </Circle>
      </Canvas>
    </View>
  );
}
