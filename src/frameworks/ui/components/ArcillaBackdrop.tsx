import {
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { arcillaVariantTheme } from '../theme/arcilla-theme';

interface ArcillaBackdropProps {
  readonly gameId: string;
  readonly surface?: 'game' | 'menu';
}

/**
 * Full-bleed Arcilla gradient + warm radial center glow drawn in Skia behind a
 * screen without modifying layout metrics or requiring extra native packages.
 */
export function ArcillaBackdrop({
  gameId,
  surface = 'game',
}: ArcillaBackdropProps) {
  const { width, height } = useWindowDimensions();
  const theme = arcillaVariantTheme(gameId);
  const topColor =
    surface === 'menu' ? theme.menuBackgroundTop : theme.backgroundTop;
  const glowColor =
    surface === 'menu' ? theme.menuBackgroundGlow : theme.backgroundGlow;
  const bottomColor =
    surface === 'menu' ? theme.menuBackgroundBottom : theme.backgroundBottom;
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
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={safeWidth} height={safeHeight}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, safeHeight)}
            colors={[topColor, bottomColor]}
          />
        </Rect>
        <Circle cx={centerX} cy={centerY} r={glowRadius}>
          <RadialGradient
            c={vec(centerX, centerY)}
            r={glowRadius}
            colors={[glowColor, `${topColor}00`]}
          />
        </Circle>
      </Canvas>
    </View>
  );
}
