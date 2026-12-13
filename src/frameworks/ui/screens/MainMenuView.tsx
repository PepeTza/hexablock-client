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
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Image as AnimatedPreviewImage } from 'expo-image';
import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import { ArcillaWordmark } from '../components/ArcillaChrome';
import { ArcillaPressable } from '../components/ArcillaPressable';
import { usePrefersReducedMotion } from '../components/ReducedMotionContext';
import { VariantDemo } from '../components/VariantDemo';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import {
  ARCILLA_CHROME_ARTWORK,
  type ArcillaVariantArtwork,
  arcillaVariantArtwork,
} from '../theme/arcilla-artwork';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  ARCILLA_MOTION,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';

const DRAG_CAPTURE_DISTANCE = 10;
const SWITCH_MS = 245;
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
  const [previousGame, setPreviousGame] = useState<GameId | null>(null);
  const [readyGame, setReadyGame] = useState<GameId | null>(null);
  const transition = useSharedValue(1);
  const switchDirection = useSharedValue(1);
  const outgoingOffset = useSharedValue(0);
  const dragOffsetX = useSharedValue(0);

  const count = viewModel.variants.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const activeVariant = viewModel.variants[safeIndex];
  const activeGameId = activeVariant?.gameId ?? 'hexa-lines';
  const activeArtwork = arcillaVariantArtwork(activeGameId);
  const activeDemo =
    activeVariant === undefined ? undefined : demoFor(activeVariant.gameId);

  const isLevelVariant = useMemo(() => {
    const entry = MENU_VARIANTS.find(
      (variant) => variant.gameId === activeGameId,
    );
    return entry?.progressKind === 'levels';
  }, [activeGameId]);

  useLayoutEffect(() => {
    transition.value = previousGame === null ? 1 : 0;
  }, [activeGameId, previousGame, transition]);

  useLayoutEffect(() => {
    if (previousGame === null || (!reducedMotion && readyGame !== activeGameId))
      return;
    transition.value = withTiming(1, {
      duration: reducedMotion ? 0 : SWITCH_MS,
      easing: TRANSITION_EASING,
    });
    const timer = setTimeout(
      () => setPreviousGame(null),
      reducedMotion ? 0 : SWITCH_MS,
    );
    return () => clearTimeout(timer);
  }, [activeGameId, previousGame, readyGame, reducedMotion, transition]);

  const selectIndex = useCallback(
    (nextIndex: number, direction?: CarouselStep) => {
      if (count <= 0) return;
      const normalized = ((nextIndex % count) + count) % count;
      if (normalized === safeIndex) return;
      if (!reducedMotion && readyGame !== null) {
        setPreviousGame(
          readyGame === viewModel.variants[normalized]?.gameId
            ? null
            : readyGame,
        );
        switchDirection.value = direction ?? Math.sign(normalized - safeIndex);
        outgoingOffset.value = dragOffsetX.value;
      } else {
        setPreviousGame(null);
        transition.value = 1;
      }
      dragOffsetX.value = 0;
      setActiveIndex(normalized);
    },
    [
      readyGame,
      viewModel.variants,
      count,
      dragOffsetX,
      outgoingOffset,
      reducedMotion,
      safeIndex,
      switchDirection,
      transition,
    ],
  );

  const moveCarousel = useCallback(
    (step: CarouselStep) => {
      selectIndex(stepCarouselIndex(safeIndex, count, step), step);
    },
    [count, safeIndex, selectIndex],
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

  const finishSwipe = useCallback(
    (translationX: number, canceled: boolean) => {
      const step = canceled ? 0 : resolveCarouselSwipe(translationX);
      if (step === 0) settleDrag();
      else moveCarousel(step);
    },
    [moveCarousel, settleDrag],
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .failOffsetY([-DRAG_CAPTURE_DISTANCE, DRAG_CAPTURE_DISTANCE])
    .onUpdate(({ translationX }) => {
      if (!reducedMotion) dragOffsetX.value = translationX * 0.42;
    })
    .onEnd(({ translationX }, success) => {
      scheduleOnRN(finishSwipe, translationX, !success);
    });

  const titleTransitionStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      opacity: 0.4 + 0.6 * transition.value,
      transform: [
        { translateX: (1 - transition.value) * switchDirection.value * 20 },
      ],
    };
  });

  const stageTransitionStyle = useAnimatedStyle(() => {
    if (reducedMotion) return {};
    return {
      opacity:
        previousGame !== null && readyGame !== activeGameId
          ? 0
          : transition.value,
      transform: [
        {
          translateX:
            dragOffsetX.value +
            (1 - transition.value) * switchDirection.value * 48,
        },
        { scale: 0.96 + 0.04 * transition.value },
      ],
    };
  });

  const raisedPlay = viewModel.variants.length >= 5;
  const splitAt = raisedPlay
    ? viewModel.variants.length
    : Math.ceil(viewModel.variants.length / 2);
  const leftDockVariants = viewModel.variants.slice(0, splitAt);
  const rightDockVariants = viewModel.variants.slice(splitAt);

  const isNarrow = windowWidth < 350;
  const titleWidth = Math.min(windowWidth * 0.74, 290);
  const titleHeight =
    activeArtwork !== undefined
      ? Math.round(titleWidth / activeArtwork.menuTitle.aspectRatio)
      : 108;
  const outgoingStyle = useAnimatedStyle(() => ({
    opacity: readyGame !== activeGameId ? 1 : 1 - transition.value,
    transform: [
      {
        translateX:
          outgoingOffset.value - transition.value * switchDirection.value * 48,
      },
    ],
  }));
  const previewGames =
    previousGame === null || previousGame === activeGameId
      ? [activeGameId]
      : [previousGame, activeGameId];

  const brandWidth = isNarrow ? 98 : 112;
  const brandHeight = Math.round(
    brandWidth / ARCILLA_CHROME_ARTWORK.hexahubWordmark.aspectRatio,
  );
  const stageWidth = Math.min(windowWidth * 0.87, 360);
  const stageHeight =
    raisedPlay && windowHeight < 760
      ? Math.min(230, Math.max(150, windowHeight * 0.36 - 48))
      : Math.min(Math.max(windowHeight * 0.36, 210), 328);
  const boardMaxWidth = Math.min(windowWidth * 0.79, 316);
  const boardMaxHeight = stageHeight * 0.9;
  const previewSide = Math.round(
    Math.min(windowWidth * 1.17, stageHeight * 1.32),
  );
  // The exported canvas includes transparent padding around the visible hexagon.
  const playArtworkSize = raisedPlay ? 92 : isNarrow ? 90 : 105;
  const playColumnWidth = raisedPlay ? 132 : isNarrow ? 94 : 110;
  const dockRise = raisedPlay ? 114 : isNarrow ? 17 : 22;
  const dockInset = isNarrow ? 4 : 8;
  const playLeft = (windowWidth - playColumnWidth) / 2;
  const dockWingWidth = Math.max(0, playLeft - dockInset);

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

  const allowAnimatedPreview = focused && !reducedMotion;
  const playLabel = isLevelVariant && !raisedPlay ? copy.seeLevels : copy.play;
  const dockPaddingBottom = Math.max(insets.bottom, 6);

  return (
    <View style={styles.root}>
      <ArcillaBackdrop
        gameId={activeGameId}
        surface="menu"
        previousGameId={previousGame ?? undefined}
        transition={transition}
      />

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
            pressScale={0.92}
            sinkDepth={2.5}
            style={styles.headerIconButton}
          >
            <View style={styles.headerIconWell}>
              <Canvas style={styles.accountCanvas}>
                <Path
                  path={accountIconPath}
                  color={ARCILLA_COLORS.contentPrimary}
                  style="stroke"
                  strokeWidth={2.1}
                  strokeCap="round"
                />
              </Canvas>
            </View>
          </ArcillaPressable>
          <ArcillaPressable
            accessibilityRole="button"
            accessibilityLabel={t.mainMenu.settings}
            onPress={onOpenSettings}
            elevated
            pressScale={0.92}
            sinkDepth={2.5}
            style={styles.headerIconButton}
          >
            <View style={styles.headerIconWell}>
              <Image
                source={ARCILLA_CHROME_ARTWORK.settingsIcon.source}
                resizeMode="contain"
                style={styles.settingsImage}
              />
            </View>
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
                style={StyleSheet.flatten([
                  StyleSheet.absoluteFill,
                  {
                    width: stageWidth,
                    height: stageHeight,
                    pointerEvents: 'none',
                  },
                ])}
              >
                <Path
                  path={orbitPath}
                  color={ARCILLA_COLORS.menu.sparkOrbit}
                  style="stroke"
                  strokeWidth={1.3}
                />
                <Path
                  path={sparkPath}
                  color={ARCILLA_COLORS.menu.spark}
                  style="fill"
                />
              </Canvas>

              {activeArtwork !== undefined ? (
                previewGames.map((id) => {
                  const artwork = arcillaVariantArtwork(id);
                  if (artwork === undefined) return null;
                  const incoming = id === activeGameId;
                  return (
                    <Animated.View
                      key={id}
                      pointerEvents="none"
                      accessibilityElementsHidden={!incoming}
                      importantForAccessibility={
                        incoming ? 'auto' : 'no-hide-descendants'
                      }
                      style={[
                        StyleSheet.absoluteFill,
                        styles.artFrame,
                        incoming ? stageTransitionStyle : outgoingStyle,
                      ]}
                    >
                      <MenuBoardPreview
                        artwork={artwork}
                        label={incoming ? activeVariant.name : ''}
                        side={previewSide}
                        stillSize={boardSize}
                        animated={allowAnimatedPreview}
                        still={reducedMotion}
                        onReady={incoming ? () => setReadyGame(id) : undefined}
                      />
                    </Animated.View>
                  );
                })
              ) : (
                <Animated.View style={[styles.artFrame, stageTransitionStyle]}>
                  {activeDemo !== undefined ? (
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
              )}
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
                    ARCILLA_GEOMETRY.selectorDockHeight +
                    dockPaddingBottom +
                    dockRise,
                  paddingBottom: dockPaddingBottom,
                },
              ]}
            >
              <View
                pointerEvents="none"
                style={[styles.dockSurface, { top: dockRise }]}
              />
              {raisedPlay && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.playDockBridge,
                    {
                      left: playLeft,
                      top: dockRise - 32,
                      width: playColumnWidth,
                    },
                  ]}
                />
              )}
              <View
                style={[
                  styles.dockGroup,
                  {
                    left: dockInset,
                    top: dockRise,
                    bottom: dockPaddingBottom,
                    width: raisedPlay
                      ? windowWidth - dockInset * 2
                      : dockWingWidth,
                  },
                ]}
              >
                {leftDockVariants.map((variant, localIndex) => (
                  <DockVariantTab
                    key={variant.gameId}
                    gameId={variant.gameId}
                    variantName={shortVariantName(variant.name)}
                    fullName={variant.name}
                    active={localIndex === safeIndex}
                    compact={raisedPlay || isNarrow}
                    onPress={() => selectIndex(localIndex)}
                  />
                ))}
              </View>

              {!raisedPlay && (
                <View
                  style={[
                    styles.dockGroup,
                    {
                      right: dockInset,
                      top: dockRise,
                      bottom: dockPaddingBottom,
                      width: dockWingWidth,
                    },
                  ]}
                >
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
              )}
              <ArcillaPressable
                accessibilityRole="button"
                accessibilityLabel={`${playLabel}: ${activeVariant.name}`}
                onPress={() =>
                  onSelectVariant(activeVariant.gameId, activeVariant.name)
                }
                elevated
                pressScale={0.96}
                sinkDepth={2}
                containerStyle={{
                  position: 'absolute',
                  top: 0,
                  bottom: raisedPlay ? undefined : dockPaddingBottom,
                  height: raisedPlay ? dockRise - 4 : undefined,
                  left: playLeft,
                  width: playColumnWidth,
                  zIndex: 1,
                }}
                style={styles.playButton}
              >
                <Image
                  source={ARCILLA_CHROME_ARTWORK.playEmblem.source}
                  resizeMode="contain"
                  style={{ width: playArtworkSize, height: playArtworkSize }}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.playCaption,
                    raisedPlay && styles.raisedPlayCaption,
                  ]}
                >
                  {playLabel}
                </Text>
              </ArcillaPressable>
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
  const iconSize = compact ? 30 : 34;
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
        active && {
          backgroundColor: arcillaVariantTheme(gameId).menuBackgroundTop,
        },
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

function MenuBoardPreview({
  artwork,
  label,
  side,
  stillSize,
  animated,
  still,
  onReady,
}: {
  readonly artwork: ArcillaVariantArtwork;
  readonly label: string;
  readonly side: number;
  readonly stillSize: { readonly width: number; readonly height: number };
  readonly animated: boolean;
  readonly still: boolean;
  readonly onReady?: () => void;
}) {
  const blend = useSharedValue(0);
  const liveStyle = useAnimatedStyle(() => ({ opacity: blend.value }));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.previewBox, { width: side, height: side }]}
    >
      {still && (
        <Image
          source={artwork.boardArt.source}
          resizeMode="contain"
          style={stillSize}
        />
      )}
      {animated && (
        <Animated.View
          style={[{ width: side, height: side }, liveStyle]}
          pointerEvents="none"
        >
          <AnimatedPreviewImage
            source={artwork.boardPreview.source}
            contentFit="contain"
            autoplay
            cachePolicy="disk"
            onLoadStart={() => {
              blend.value = 0;
            }}
            onDisplay={() => {
              blend.value = withTiming(1, {
                duration: 120,
                easing: TRANSITION_EASING,
              });
              onReady?.();
            }}
            onError={onReady}
            style={{ width: side, height: side }}
          />
        </Animated.View>
      )}
    </View>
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
    borderColor: ARCILLA_COLORS.menu.iconButtonHighlight,
    borderBottomColor: ARCILLA_COLORS.rankingStripLip,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ARCILLA_COLORS.badgeDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  headerIconWell: {
    width: 33,
    height: 33,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1,
  },
  accountCanvas: {
    width: 24,
    height: 24,
    pointerEvents: 'none',
  },
  settingsImage: {
    width: 30,
    height: 30,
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
    borderColor: ARCILLA_COLORS.menu.rankingStripHighlight,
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
    flexDirection: 'row',
    alignItems: 'center',
  },
  dockSurface: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: ARCILLA_COLORS.dockSurface,
    borderTopWidth: 2,
    borderTopColor: ARCILLA_COLORS.dockTopHighlight,
  },
  playDockBridge: {
    position: 'absolute',
    height: 38,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: ARCILLA_COLORS.dockSurface,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: ARCILLA_COLORS.dockTopHighlight,
  },
  dockGroup: {
    position: 'absolute',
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
    borderColor: ARCILLA_COLORS.goldStar,
    borderBottomColor: ARCILLA_COLORS.dockTabActiveBorder,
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
  playButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  raisedPlayCaption: {
    marginTop: -11,
    paddingHorizontal: 19,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    borderRadius: 13,
    backgroundColor: ARCILLA_COLORS.goldStar,
    flexShrink: 0,
    lineHeight: 21,
    fontSize: 17,
    fontWeight: '900',
  },
  playCaption: {
    fontSize: 12,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
});
