import {
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { ARCILLA_COLORS, arcillaVariantTheme } from '../theme/arcilla-theme';

interface ArcillaBackdropProps {
  readonly gameId: string;
}

/**
 * Full-bleed Arcilla gradient + warm radial center glow drawn in Skia behind a
 * screen without modifying layout metrics or requiring extra native packages.
 */
export function ArcillaBackdrop({ gameId }: ArcillaBackdropProps) {
  const { width, height } = useWindowDimensions();
  const theme = arcillaVariantTheme(gameId);
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const centerX = safeWidth / 2;
  const centerY = safeHeight * 0.42;
  const glowRadius = Math.max(safeWidth, safeHeight) * 0.56;

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: theme.backgroundTop },
      ]}
    >
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={safeWidth} height={safeHeight}>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, safeHeight)}
            colors={[theme.backgroundTop, theme.backgroundBottom]}
          />
        </Rect>
        <Circle cx={centerX} cy={centerY} r={glowRadius}>
          <RadialGradient
            c={vec(centerX, centerY)}
            r={glowRadius}
            colors={[theme.backgroundGlow, `${theme.backgroundTop}00`]}
          />
        </Circle>
      </Canvas>
      <View pointerEvents="none" style={[styles.sparkle, styles.sparkleLeft]} />
      <View
        pointerEvents="none"
        style={[styles.sparkle, styles.sparkleRight]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sparkle: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    opacity: 0.35,
  },
  sparkleLeft: {
    top: '36%',
    left: 18,
  },
  sparkleRight: {
    top: '56%',
    right: 22,
  },
});
