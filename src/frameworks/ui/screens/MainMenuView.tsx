import type { DemoFactory } from '@adapters/presentation/demo/menu-demo-registry';
import {
  resolveCarouselSwipe,
  stepCarouselIndex,
} from '@adapters/presentation/main-menu/main-menu-presenter';
import type {
  CarouselStep,
  MainMenuViewModel,
} from '@adapters/presentation/main-menu/main-menu-view-model';
import { MENU_VARIANTS } from '@adapters/presentation/main-menu/menu-variants';
import type { GameId } from '@domain/progress/player-progress';
import { useIsFocused } from '@react-navigation/native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import { ArcillaWordmark } from '../components/ArcillaChrome';
import { ArcillaPressable } from '../components/ArcillaPressable';
import { usePrefersReducedMotion } from '../components/use-prefers-reduced-motion';
import { VariantDemo } from '../components/VariantDemo';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import {
  ARCILLA_CHROME_ARTWORK,
  arcillaVariantArtwork,
} from '../theme/arcilla-artwork';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  ARCILLA_MOTION,
} from '../theme/arcilla-theme';

const DRAG_CAPTURE_DISTANCE = 10;
const TRANSITION_EASING = Easing.bezier(0.23, 1, 0.32, 1);

function shortVariantName(name: string): string {
  return name.replace(/^Hexa\s+/i, '').trim() || name;
}

function buildOrbitDecoration(width: number, height: number) {
  const cx = width / 2;
  const cy = height / 2;
  const rx = width * 0.43;
  const ry = height * 0.34;
  const orbit = Skia.PathBuilder.Make();
  orbit.moveTo(cx, cy - ry);
  orbit.quadTo(cx + rx, cy - ry * 0.92, cx + rx, cy);
  orbit.quadTo(cx + rx, cy + ry * 0.92, cx, cy + ry);
  orbit.quadTo(cx - rx, cy + ry * 0.92, cx - rx, cy);
  orbit.quadTo(cx - rx, cy - ry * 0.92, cx, cy - ry);
  orbit.close();

  const sparks = Skia.PathBuilder.Make();
  const points: readonly (readonly [number, number, number])[] = [
    [cx - rx * 0.88, cy - ry * 0.68, 9],
    [cx + rx * 0.78, cy - ry * 0.92, 6],
    [cx + rx * 0.92, cy + ry * 0.42, 6.5],
    [cx - rx * 0.72, cy + ry * 0.95, 5.5],
  ];
  for (const [sx, sy, size] of points) {
    sparks.moveTo(sx, sy - size);
    sparks.quadTo(sx + size * 0.16, sy - size * 0.16, sx + size, sy);
    sparks.quadTo(sx + size * 0.16, sy + size * 0.16, sx, sy + size);
    sparks.quadTo(sx - size * 0.16, sy + size * 0.16, sx - size, sy);
    sparks.quadTo(sx - size * 0.16, sy - size * 0.16, sx, sy - size);
    sparks.close();
  }

  return { orbitPath: orbit.build(), sparkPath: sparks.build() };
}

/** Props for the passive `MainMenuView`. */
export interface MainMenuViewProps {
  readonly viewModel: MainMenuViewModel;
  readonly onSelectVariant: (gameId: GameId, name: string) => void;
  readonly onOpenSettings: () => void;
  readonly onOpenAccount: () => void;
  readonly onOpenLeaderboard: () => void;
  /** The demo of a variant's card (#118); fallback for variants without PNG/WebP art. */
  readonly demoFor: (gameId: GameId) => DemoFactory | undefined;
}

/**
 * Passive view (Humble View): renders the approved HexaHUB Arcilla menu with
 * continuous variant backdrop, centered illustrated title plaque, floating
 * animated transparent WebP turntable (falling back to transparent PNG while
 * loading, on decode error, unfocused, or under reduced motion), classification
 * strip, and tactile bottom dock around Play.
 */
export function MainMenuView({
  viewModel,
  onSelectVariant,
  onOpenSettings,
  onOpenAccount,
  onOpenLeaderboard,
  demoFor,
}: MainMenuViewProps) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const insets = useSafeAreaInsets();
  const reducedMotion = usePrefersReducedMotion();
  const focused = useIsFocused();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const [webpReady, setWebpReady] = useState(false);
  const [webpFailed, setWebpFailed] = useState(false);
  const transition = useSharedValue(1);
  const dragOffsetX = useSharedValue(0);

  const count = viewModel.variants.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const activeVariant = viewModel.variants[safeIndex];
  const activeGameId = activeVariant?.gameId ?? 'hexa-lines';
  const activeArtwork = arcillaVariantArtwork(activeGameId);
  const activeDemo =
    activeVariant === undefined ? undefined : demoFor(activeVariant.gameId);

  useEffect(() => {
    setWebpReady(false);
    setWebpFailed(false);
  }, [activeGameId]);

  const isLevelVariant = useMemo(() => {
    const entry = MENU_VARIANTS.find(
      (variant) => variant.gameId === activeGameId,
    );
    return entry?.progressKind === 'levels';
  }, [activeGameId]);

  const playVariantTransition = useCallback(() => {
    dragOffsetX.value = 0;
    if (reducedMotion) {
      transition.value = 1;
      return;
    }
    transition.value = 0;
    transition.value = withTiming(1, {
      duration: ARCILLA_MOTION.placementMs,
      easing: TRANSITION_EASING,
    });
  }, [dragOffsetX, reducedMotion, transition]);

  const selectIndex = useCallback(
    (nextIndex: number) => {
      if (count <= 0) return;
      const normalized = ((nextIndex % count) + count) % count;
      if (normalized === safeIndex) return;
      setActiveIndex(normalized);
      playVariantTransition();
    },
    [count, playVariantTransition, safeIndex],
  );

  const moveCarousel = useCallback(
    (step: CarouselStep) => {
      const next = stepCarouselIndex(safeIndex, count, step);
      if (next === safeIndex) return;
      setActiveIndex(next);
      playVariantTransition();
    },
    [count, playVariantTransition, safeIndex],
  );

  const settleDrag = useCallback(() => {
    if (reducedMotion) {
      dragOffsetX.value = 0;
      return;
    }
    dragOffsetX.value = withTiming(0, {
      duration: ARCILLA_MOTION.releaseMs,
      easing: TRANSITION_EASING,
    });
  }, [dragOffsetX, reducedMotion]);

  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-DRAG_CAPTURE_DISTANCE, DRAG_CAPTURE_DISTANCE],
    failOffsetY: [-DRAG_CAPTURE_DISTANCE, DRAG_CAPTURE_DISTANCE],
    onUpdate: ({ translationX }) => {
      if (!reducedMotion) {
        dragOffsetX.value = translationX * 0.42;
      }
    },
    onDeactivate: ({ translationX, canceled }) => {
      if (canceled) {
        settleDrag();
        return;
      }
      const step = resolveCarouselSwipe(translationX);
      if (step !== 0) {
        moveCarousel(step);
      } else {
        settleDrag();
      }
    },
    onFinalize: () => {
      settleDrag();
    },
  });

  const titleTransitionStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      opacity: 0.55 + 0.45 * transition.value,
      transform: [{ translateY: (1 - transition.value) * 5 }],
    };
  });

  const stageTransitionStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      opacity: 0.65 + 0.35 * transition.value,
      transform: [
        { translateX: dragOffsetX.value },
        { scale: 0.96 + 0.04 * transition.value },
      ],
    };
  });

  const splitAt = Math.ceil(viewModel.variants.length / 2);
  const leftDockVariants = viewModel.variants.slice(0, splitAt);
  const rightDockVariants = viewModel.variants.slice(splitAt);

  const isNarrow = windowWidth < 350;
  const titleWidth = Math.min(windowWidth * 0.74, 290);
  const titleHeight =
    activeArtwork !== undefined
      ? Math.round(titleWidth / activeArtwork.menuTitle.aspectRatio)
      : 108;
  const brandWidth = isNarrow ? 98 : 112;
  const brandHeight = Math.round(
    brandWidth / ARCILLA_CHROME_ARTWORK.hexahubWordmark.aspectRatio,
  );
  const stageWidth = Math.min(windowWidth * 0.87, 360);
  const stageHeight = Math.min(Math.max(windowHeight * 0.36, 210), 328);
  const boardMaxWidth = Math.min(windowWidth * 0.79, 316);
  const boardMaxHeight = stageHeight * 0.9;
  const previewSide = Math.round(Math.min(windowWidth * 0.86, stageHeight));
  const playEmblemSize = isNarrow ? 60 : ARCILLA_GEOMETRY.playEmblemSize;
  const playColumnWidth = isNarrow ? 68 : 82;

  const { orbitPath, sparkPath } = useMemo(
    () => buildOrbitDecoration(stageWidth, stageHeight),
    [stageHeight, stageWidth],
  );

  const accountIconPath = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    builder.addCircle(12, 8.2, 3.8);
    builder.moveTo(5.2, 19.2);
    builder.quadTo(12, 13.4, 18.8, 19.2);
    return builder.build();
  }, []);

  const boardSize = useMemo(() => {
    if (activeArtwork === undefined) {
      return { width: boardMaxWidth, height: boardMaxHeight };
    }
    const ratio = activeArtwork.boardArt.aspectRatio;
    const widthFromHeight = boardMaxHeight * ratio;
    if (widthFromHeight <= boardMaxWidth) {
      return { width: widthFromHeight, height: boardMaxHeight };
    }
    return { width: boardMaxWidth, height: boardMaxWidth / ratio };
  }, [activeArtwork, boardMaxHeight, boardMaxWidth]);

  const showAnimatedPreview =
    activeArtwork !== undefined && focused && !reducedMotion && !webpFailed;
  const showStaticFallback =
    activeArtwork !== undefined && (!showAnimatedPreview || !webpReady);

  const playLabel = isLevelVariant ? copy.seeLevels : copy.play;
  const dockPaddingBottom = Math.max(insets.bottom, 6);

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId={activeGameId} surface="menu" />

      <View
        style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}
      >
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={ARCILLA_COLORS.brandName}
        >
          <Image
            source={ARCILLA_CHROME_ARTWORK.hexahubWordmark.source}
            resizeMode="contain"
            style={{ width: brandWidth, height: brandHeight }}
          />
        </View>

        <View style={styles.topActions}>
          <ArcillaPressable
            accessibilityRole="button"
            accessibilityLabel={t.mainMenu.account}
            onPress={onOpenAccount}
            elevated
            style={styles.headerIconButton}
          >
            <Canvas style={styles.accountCanvas}>
              <Path
                path={accountIconPath}
                color={ARCILLA_COLORS.contentPrimary}
                style="stroke"
                strokeWidth={2.1}
                strokeCap="round"
              />
            </Canvas>
          </ArcillaPressable>
          <ArcillaPressable
            accessibilityRole="button"
            accessibilityLabel={t.mainMenu.settings}
            onPress={onOpenSettings}
            elevated
            style={styles.headerIconButton}
          >
            <Image
              source={ARCILLA_CHROME_ARTWORK.settingsIcon.source}
              resizeMode="contain"
              style={styles.settingsImage}
            />
          </ArcillaPressable>
        </View>
      </View>

      {activeVariant !== undefined && (
        <View style={styles.body}>
          <Animated.View
            style={[
              styles.titleWrap,
              { marginTop: Math.max(8, windowHeight * 0.025) },
              titleTransitionStyle,
            ]}
          >
            {activeArtwork !== undefined ? (
              <Image
                source={activeArtwork.menuTitle.source}
                resizeMode="contain"
                accessibilityLabel={activeVariant.name}
                style={{ width: titleWidth, height: titleHeight }}
              />
            ) : (
              <ArcillaWordmark
                gameId={activeVariant.gameId}
                title={shortVariantName(activeVariant.name).toUpperCase()}
              />
            )}
          </Animated.View>

          <GestureDetector gesture={pan}>
            <View
              testID="carousel-card-wrapper"
              style={[styles.stage, { width: stageWidth, height: stageHeight }]}
            >
              <Canvas
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { width: stageWidth, height: stageHeight },
                ]}
              >
                <Path
                  path={orbitPath}
                  color="rgba(255, 243, 214, 0.28)"
                  style="stroke"
                  strokeWidth={1.3}
                />
                <Path
                  path={sparkPath}
                  color="rgba(255, 245, 221, 0.72)"
                  style="fill"
                />
              </Canvas>

              <Animated.View style={[styles.artFrame, stageTransitionStyle]}>
                {activeArtwork !== undefined ? (
                  <View
                    style={[
                      styles.previewBox,
                      { width: previewSide, height: previewSide },
                    ]}
                  >
                    {showStaticFallback && (
                      <Image
                        source={activeArtwork.boardArt.source}
                        resizeMode="contain"
                        accessibilityLabel={activeVariant.name}
                        style={{
                          width: boardSize.width,
                          height: boardSize.height,
                        }}
                      />
                    )}
                    {showAnimatedPreview && (
                      <Image
                        key={activeGameId}
                        source={activeArtwork.boardPreview.source}
                        resizeMode="contain"
                        accessibilityLabel={activeVariant.name}
                        onLoad={() => setWebpReady(true)}
                        onError={() => setWebpFailed(true)}
                        style={[
                          styles.animatedPreview,
                          {
                            width: previewSide,
                            height: previewSide,
                            opacity: webpReady ? 1 : 0,
                          },
                        ]}
                      />
                    )}
                  </View>
                ) : activeDemo !== undefined ? (
                  <View
                    style={{
                      width: boardMaxWidth,
                      height: boardMaxHeight,
                    }}
                    accessibilityLabel={t.mainMenu.demoPlaying(
                      activeVariant.name,
                    )}
                  >
                    <VariantDemo
                      key={activeVariant.gameId}
                      create={activeDemo}
                    />
                  </View>
                ) : (
                  <View
                    style={styles.demoPlaceholder}
                    accessibilityLabel={t.mainMenu.demoPlaceholder(
                      activeVariant.name,
                    )}
                  >
                    <Text style={styles.demoHex}>⬡</Text>
                    <Text style={styles.demoPlaceholderText}>
                      {t.mainMenu.demoComingSoon}
                    </Text>
                  </View>
                )}
              </Animated.View>
            </View>
          </GestureDetector>

          <View style={styles.descriptionWrap}>
            <Text style={styles.tagline}>
              {copy.variantTagline(activeVariant.gameId)}
            </Text>
            {activeVariant.progressLabel !== null && (
              <Text style={styles.progressText}>
                {activeVariant.progressLabel}
              </Text>
            )}
          </View>

          <View style={styles.lowerSection}>
            <ArcillaPressable
              accessibilityRole="button"
              accessibilityLabel={`${t.mainMenu.leaderboard}, ${copy.viewPodium}`}
              onPress={onOpenLeaderboard}
              elevated
              containerStyle={styles.rankingContainer}
              style={styles.rankingStrip}
            >
              <Image
                source={ARCILLA_CHROME_ARTWORK.rankingEmblem.source}
                resizeMode="contain"
                style={styles.rankingEmblem}
              />
              <View style={styles.rankingTextWrap}>
                <Text style={styles.rankingTitle}>
                  {t.mainMenu.leaderboard}
                </Text>
                <Text style={styles.rankingSubtitle}>{copy.viewPodium}</Text>
              </View>
              <Text accessible={false} style={styles.rankingArrow}>
                ↗
              </Text>
            </ArcillaPressable>

            <View
              style={[
                styles.bottomDock,
                {
                  height:
                    ARCILLA_GEOMETRY.selectorDockHeight + dockPaddingBottom,
                  paddingBottom: dockPaddingBottom,
                  paddingHorizontal: isNarrow ? 4 : 8,
                },
              ]}
            >
              <View style={styles.dockGroup}>
                {leftDockVariants.map((variant, localIndex) => (
                  <DockVariantTab
                    key={variant.gameId}
                    gameId={variant.gameId}
                    variantName={shortVariantName(variant.name)}
                    fullName={variant.name}
                    active={localIndex === safeIndex}
                    compact={isNarrow}
                    onPress={() => selectIndex(localIndex)}
                  />
                ))}
              </View>

              <View
                style={[
                  styles.playColumn,
                  {
                    width: playColumnWidth,
                    marginTop: isNarrow ? -30 : -36,
                  },
                ]}
              >
                <ArcillaPressable
                  accessibilityRole="button"
                  accessibilityLabel={`${playLabel}: ${activeVariant.name}`}
                  onPress={() =>
                    onSelectVariant(activeVariant.gameId, activeVariant.name)
                  }
                  elevated
                  pressScale={0.96}
                  sinkDepth={2}
                  style={[
                    styles.playButton,
                    { width: playEmblemSize, height: playEmblemSize },
                  ]}
                >
                  <Image
                    source={ARCILLA_CHROME_ARTWORK.playEmblem.source}
                    resizeMode="contain"
                    style={{ width: playEmblemSize, height: playEmblemSize }}
                  />
                </ArcillaPressable>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={styles.playCaption}
                >
                  {playLabel}
                </Text>
              </View>

              <View style={styles.dockGroup}>
                {rightDockVariants.map((variant, localIndex) => {
                  const index = splitAt + localIndex;
                  return (
                    <DockVariantTab
                      key={variant.gameId}
                      gameId={variant.gameId}
                      variantName={shortVariantName(variant.name)}
                      fullName={variant.name}
                      active={index === safeIndex}
                      compact={isNarrow}
                      onPress={() => selectIndex(index)}
                    />
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

function DockVariantTab({
  gameId,
  variantName,
  fullName,
  active,
  compact,
  onPress,
}: {
  readonly gameId: string;
  readonly variantName: string;
  readonly fullName: string;
  readonly active: boolean;
  readonly compact: boolean;
  readonly onPress: () => void;
}) {
  const artwork = arcillaVariantArtwork(gameId);
  const iconSize = compact ? 22 : 26;
  return (
    <ArcillaPressable
      accessibilityRole="tab"
      accessibilityLabel={fullName}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      elevated={active}
      pressScale={0.97}
      sinkDepth={1.5}
      style={[
        styles.dockTab,
        compact && styles.dockTabCompact,
        active && styles.dockTabActive,
        active && compact && styles.dockTabActiveCompact,
      ]}
    >
      {artwork !== undefined ? (
        <Image
          source={artwork.tabIcon.source}
          resizeMode="contain"
          style={{ width: iconSize, height: iconSize }}
        />
      ) : (
        <Text accessible={false} style={styles.dockTabFallback}>
          ⬢
        </Text>
      )}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.dockTabLabel, active && styles.dockTabLabelActive]}
      >
        {variantName}
      </Text>
    </ArcillaPressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconButton: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: ARCILLA_COLORS.rankingStripFace,
    borderWidth: 1,
    borderBottomWidth: 3.5,
    borderColor: 'rgba(255, 248, 232, 0.7)',
    borderBottomColor: ARCILLA_COLORS.rankingStripLip,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ARCILLA_COLORS.badgeDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  accountCanvas: {
    width: 24,
    height: 24,
  },
  settingsImage: {
    width: 24,
    height: 24,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  artFrame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedPreview: {
    position: 'absolute',
  },
  demoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  demoHex: {
    fontSize: 42,
    color: ARCILLA_COLORS.contentPrimary,
  },
  demoPlaceholderText: {
    fontSize: 13,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
  },
  descriptionWrap: {
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 3,
  },
  tagline: {
    fontSize: 15,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
    textAlign: 'center',
  },
  lowerSection: {
    width: '100%',
    gap: 20,
  },
  rankingContainer: {
    marginHorizontal: 20,
  },
  rankingStrip: {
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: ARCILLA_COLORS.rankingStripFace,
    borderWidth: 1,
    borderColor: 'rgba(255, 248, 232, 0.72)',
    borderBottomWidth: 3.5,
    borderBottomColor: ARCILLA_COLORS.rankingStripLip,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: ARCILLA_COLORS.badgeDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  rankingEmblem: {
    width: 38,
    height: 38,
  },
  rankingTextWrap: {
    flex: 1,
    gap: 1,
  },
  rankingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  rankingSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
  },
  rankingArrow: {
    fontSize: 20,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  bottomDock: {
    width: '100%',
    backgroundColor: ARCILLA_COLORS.dockSurface,
    borderTopWidth: 2,
    borderTopColor: ARCILLA_COLORS.dockTopHighlight,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dockGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  dockTab: {
    minWidth: 54,
    height: 62,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    gap: 4,
  },
  dockTabCompact: {
    minWidth: 44,
    height: 56,
    paddingHorizontal: 3,
  },
  dockTabActive: {
    minWidth: 62,
    backgroundColor: ARCILLA_COLORS.dockTabActive,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.dockTabActiveBorder,
    shadowColor: ARCILLA_COLORS.badgeDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 3,
  },
  dockTabActiveCompact: {
    minWidth: 50,
  },
  dockTabFallback: {
    fontSize: 20,
    color: ARCILLA_COLORS.contentPrimary,
  },
  dockTabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  dockTabLabelActive: {
    fontWeight: '800',
  },
  playColumn: {
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 3,
  },
  playButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCaption: {
    fontSize: 12,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
});
