import {
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  Rect,
  vec,
  interpolateColors,
} from '@shopify/react-native-skia';
import { type ComponentProps, memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useGameFrame } from '../layout/use-game-frame';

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
export const ArcillaBackdrop = memo(function ArcillaBackdrop({
  gameId,
  surface = 'game',
  previousGameId,
  transition,
}: ArcillaBackdropProps) {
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
  if (transition === undefined) {
    return (
      <BackdropCanvas
        surface={surface}
        topColor={topColor}
        gradient={[topColor, bottomColor]}
        glow={[glowColor, `${topColor}00`]}
      />
    );
  }
  return (
    <TransitionBackdrop
      surface={surface}
      topColor={topColor}
      glowColor={glowColor}
      bottomColor={bottomColor}
      previousGameId={previousGameId}
      transition={transition}
    />
  );
});

function TransitionBackdrop({
  surface,
  topColor,
  glowColor,
  bottomColor,
  previousGameId,
  transition,
}: {
  readonly surface: ArcillaBackdropProps['surface'];
  readonly topColor: string;
  readonly glowColor: string;
  readonly bottomColor: string;
  readonly previousGameId: string | undefined;
  readonly transition: SharedValue<number>;
}) {
  const previous =
    previousGameId === undefined ? null : arcillaVariantTheme(previousGameId);
  const fromTop = previous?.menuBackgroundTop ?? topColor;
  const fromGlow = previous?.menuBackgroundGlow ?? glowColor;
  const fromBottom = previous?.menuBackgroundBottom ?? bottomColor;
  const gradient = useDerivedValue(() => {
    const amount = transition.value;
    return [
      interpolateColors(amount, [0, 1], [fromTop, topColor]),
      interpolateColors(amount, [0, 1], [fromBottom, bottomColor]),
    ];
  });
  const glow = useDerivedValue(() => {
    const amount = transition.value;
    return [
      interpolateColors(amount, [0, 1], [fromGlow, glowColor]),
      interpolateColors(amount, [0, 1], [`${fromTop}00`, `${topColor}00`]),
    ];
  });
  return (
    <BackdropCanvas
      surface={surface}
      topColor={topColor}
      gradient={previous === null ? [topColor, bottomColor] : gradient}
      glow={previous === null ? [glowColor, `${topColor}00`] : glow}
    />
  );
}

function BackdropCanvas({
  surface,
  topColor,
  gradient,
  glow,
}: {
  readonly surface: ArcillaBackdropProps['surface'];
  readonly topColor: string;
  readonly gradient: ComponentProps<typeof LinearGradient>['colors'];
  readonly glow: ComponentProps<typeof RadialGradient>['colors'];
}) {
  const { width, height } = useGameFrame();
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
            colors={gradient}
          />
        </Rect>
        <Circle cx={centerX} cy={centerY} r={glowRadius}>
          <RadialGradient
            c={vec(centerX, centerY)}
            r={glowRadius}
            colors={glow}
          />
        </Circle>
      </Canvas>
    </View>
  );
}
