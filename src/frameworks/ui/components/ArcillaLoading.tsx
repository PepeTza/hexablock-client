import { Image } from 'expo-image';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMessages } from '../i18n/LanguageContext';
import {
  ARCILLA_CHROME_ARTWORK,
  arcillaVariantArtwork,
} from '../theme/arcilla-artwork';
import { ARCILLA_COLORS, ARCILLA_MOTION } from '../theme/arcilla-theme';
import { ArcillaBackdrop } from './ArcillaBackdrop';
import { usePrefersReducedMotion } from './ReducedMotionContext';

const BOARDS = [
  { id: 'hexa-lines', x: 0, y: 0.02, width: 0.53, angle: '-11deg' },
  { id: 'hexa-fit', x: 0.48, y: 0.04, width: 0.51, angle: '12deg' },
  { id: 'hexa-sort', x: -0.02, y: 0.45, width: 0.58, angle: '-8deg' },
  { id: 'hexa-merge', x: 0.44, y: 0.49, width: 0.56, angle: '8deg' },
] as const;
const ENTER_EASING = Easing.bezier(0.23, 1, 0.32, 1);

/** The illustrated HexaHUB opening remains visible only while startup needs it. */
export function ArcillaLoading({
  animateEntrance = true,
}: {
  readonly animateEntrance?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const t = useMessages();
  const reducedMotion = usePrefersReducedMotion();
  const animate = animateEntrance && !reducedMotion;
  const stage = Math.max(
    160,
    Math.min(width - 30, (height - insets.top - insets.bottom) * 0.48, 420),
  );
  const brandWidth = Math.min(width - 16, 392);
  return (
    <Animated.View
      style={[
        styles.root,
        { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 28 },
      ]}
    >
      <ArcillaBackdrop gameId="hexa-lines" surface="loading" />
      <Animated.View
        entering={
          animate
            ? FadeInDown.duration(ARCILLA_MOTION.loadingLogoEnterMs).easing(
                ENTER_EASING,
              )
            : undefined
        }
      >
        <Image
          source={ARCILLA_CHROME_ARTWORK.hexahubWordmark.source}
          accessibilityLabel="HexaHUB"
          accessibilityRole="header"
          contentFit="contain"
          style={{
            width: brandWidth,
            height:
              brandWidth / ARCILLA_CHROME_ARTWORK.hexahubWordmark.aspectRatio,
          }}
        />
      </Animated.View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.stage, { width: stage, height: stage }]}
      >
        <View style={[styles.orbit, { transform: [{ rotate: '-23deg' }] }]} />
        <View style={[styles.orbit, { transform: [{ rotate: '19deg' }] }]} />
        <Text style={styles.spark}>✦</Text>
        {BOARDS.map(({ id, x, y, width: ratio, angle }, index) => {
          const art = arcillaVariantArtwork(id)?.boardArt;
          if (art === undefined) return null;
          const spriteWidth = stage * ratio;
          return (
            <Animated.View
              key={id}
              entering={
                animate
                  ? FadeInDown.duration(ARCILLA_MOTION.loadingSpriteEnterMs)
                      .delay(
                        index * ARCILLA_MOTION.loadingSpriteStaggerMs +
                          ARCILLA_MOTION.loadingSpriteDelayMs,
                      )
                      .easing(ENTER_EASING)
                  : undefined
              }
              style={[styles.sprite, { top: stage * y, left: stage * x }]}
            >
              <Image
                source={art.source}
                contentFit="contain"
                style={{
                  width: spriteWidth,
                  height: spriteWidth / art.aspectRatio,
                  transform: [{ rotate: angle }],
                }}
              />
            </Animated.View>
          );
        })}
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t.mainMenu.loading}
        accessibilityState={{ busy: true }}
        style={styles.footer}
      >
        <Text style={styles.label}>{t.mainMenu.loading}</Text>
        <View style={styles.track}>
          {Array.from({ length: 6 }, (_, index) => (
            <Animated.View
              key={index}
              entering={
                animate
                  ? FadeIn.duration(ARCILLA_MOTION.loadingSegmentEnterMs)
                      .delay(
                        ARCILLA_MOTION.loadingSegmentDelayMs +
                          index * ARCILLA_MOTION.loadingSegmentStaggerMs,
                      )
                      .easing(ENTER_EASING)
                  : undefined
              }
              style={styles.segment}
            />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ARCILLA_COLORS.loading.base,
  },
  stage: { justifyContent: 'center', alignItems: 'center' },
  orbit: {
    position: 'absolute',
    width: '92%',
    height: '62%',
    borderColor: ARCILLA_COLORS.loading.orbit,
    borderWidth: 1,
    borderRadius: 999,
  },
  spark: {
    color: ARCILLA_COLORS.loading.spark,
    fontSize: 32,
    position: 'absolute',
  },
  sprite: { position: 'absolute' },
  footer: { width: '76%', maxWidth: 320, gap: 10 },
  label: {
    color: ARCILLA_COLORS.contentInverse,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  track: {
    borderRadius: 14,
    backgroundColor: ARCILLA_COLORS.loading.trackFace,
    borderColor: ARCILLA_COLORS.loading.trackBorder,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    padding: 5,
  },
  segment: {
    height: 12,
    flex: 1,
    backgroundColor: ARCILLA_COLORS.loading.segmentFace,
    borderTopColor: ARCILLA_COLORS.loading.segmentHighlight,
    borderTopWidth: 1,
    borderRadius: 6,
  },
});
