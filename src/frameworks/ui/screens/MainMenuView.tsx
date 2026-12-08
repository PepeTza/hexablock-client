import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import type { DemoFactory } from '@adapters/presentation/demo/menu-demo-registry';
import {
  resolveCarouselSwipe,
  stepCarouselIndex,
  toggleMenuMode,
} from '@adapters/presentation/main-menu/main-menu-presenter';
import type {
  CarouselStep,
  MainMenuMode,
  MainMenuViewModel,
} from '@adapters/presentation/main-menu/main-menu-view-model';
import type { GameId } from '@domain/progress/player-progress';
import { useCallback, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaIconButton,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { SkiaPolygonCanvas } from '../components/SkiaPolygonCanvas';
import { VariantDemo } from '../components/VariantDemo';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';

const DRAG_CAPTURE_DISTANCE = 10;
const DEMO_HEIGHT = 172;
const UNIT_HEX: readonly BoardPoint[] = [
  { x: 1, y: 0 },
  { x: 0.5, y: 0.866 },
  { x: -0.5, y: 0.866 },
  { x: -1, y: 0 },
  { x: -0.5, y: -0.866 },
  { x: 0.5, y: -0.866 },
];

function playEmblemCorners(cx: number, cy: number, radius: number) {
  return UNIT_HEX.map(({ x, y }) => ({
    x: cx + x * radius,
    y: cy + y * radius,
  }));
}

function shortVariantName(name: string): string {
  return name.replace(/^Hexa\s+/i, '').trim() || name;
}

/** Props for the passive `MainMenuView`. */
export interface MainMenuViewProps {
  readonly viewModel: MainMenuViewModel;
  readonly onSelectVariant: (gameId: GameId, name: string) => void;
  readonly onOpenSettings: () => void;
  readonly onOpenAccount: () => void;
  readonly onOpenLeaderboard: () => void;
  /** The demo of a variant's card (#118); `undefined` keeps the placeholder. */
  readonly demoFor: (gameId: GameId) => DemoFactory | undefined;
}

/**
 * Passive view (Humble View): renders the `HexaHUB` shell, configured variants
 * in a carousel (default) or list mode, and access to leaderboard, account,
 * and settings without holding business or navigation logic (#117, #85).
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
  const [mode, setMode] = useState<MainMenuMode>('carousel');
  const [activeIndex, setActiveIndex] = useState(0);
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const didDragRef = useRef(false);

  const count = viewModel.variants.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const activeVariant = viewModel.variants[safeIndex];
  const activeGameId = activeVariant?.gameId ?? 'hexa-lines';
  const activeTheme = arcillaVariantTheme(activeGameId);
  const activeDemo =
    activeVariant === undefined ? undefined : demoFor(activeVariant.gameId);

  const selectIndex = useCallback(
    (nextIndex: number) => {
      if (count <= 0) return;
      const normalized = ((nextIndex % count) + count) % count;
      setActiveIndex(normalized);
      translateX.setValue(0);
      cardOpacity.setValue(0.75);
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
    },
    [cardOpacity, count, translateX],
  );

  const moveCarousel = useCallback(
    (step: CarouselStep) => {
      setActiveIndex((current) => stepCarouselIndex(current, count, step));
      translateX.setValue(0);
      cardOpacity.setValue(0.75);
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
    },
    [cardOpacity, count, translateX],
  );

  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-DRAG_CAPTURE_DISTANCE, DRAG_CAPTURE_DISTANCE],
    failOffsetY: [-DRAG_CAPTURE_DISTANCE, DRAG_CAPTURE_DISTANCE],
    onBegin: () => {
      didDragRef.current = false;
    },
    onActivate: () => {
      didDragRef.current = true;
    },
    onUpdate: ({ translationX }) => {
      translateX.setValue(translationX);
    },
    onDeactivate: ({ translationX, canceled }) => {
      translateX.setValue(0);
      if (canceled) {
        return;
      }
      const step = resolveCarouselSwipe(translationX);
      if (step !== 0) {
        didDragRef.current = true;
        moveCarousel(step);
      }
    },
    onFinalize: () => {
      translateX.setValue(0);
    },
  });

  const splitAt = Math.ceil(viewModel.variants.length / 2);
  const leftDockVariants = viewModel.variants.slice(0, splitAt);
  const rightDockVariants = viewModel.variants.slice(splitAt);

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId={activeGameId} />
      <View
        style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}
      >
        <View style={styles.brandBadge}>
          <Text accessibilityRole="header" style={styles.brandText}>
            {ARCILLA_COLORS.brandName}
          </Text>
        </View>
        <View style={styles.topActions}>
          <ArcillaIconButton
            icon="👤"
            label={t.mainMenu.account}
            onPress={onOpenAccount}
          />
          <ArcillaIconButton
            icon={mode === 'carousel' ? '☰' : '◫'}
            label={
              mode === 'carousel'
                ? t.mainMenu.switchToList
                : t.mainMenu.switchToCarousel
            }
            onPress={() => setMode((current) => toggleMenuMode(current))}
          />
          <ArcillaIconButton
            icon="⚙"
            label={t.mainMenu.settings}
            onPress={onOpenSettings}
          />
        </View>
      </View>

      {mode === 'carousel' && activeVariant !== undefined ? (
        <View style={styles.carouselBody}>
          <View style={styles.heroHeader}>
            <ArcillaWordmark
              gameId={activeVariant.gameId}
              title={shortVariantName(activeVariant.name).toUpperCase()}
            />
            <Text style={styles.subtitle}>{copy.hubSubtitle}</Text>
          </View>

          <View style={styles.carouselRow}>
            <ArcillaIconButton
              icon="‹"
              label={t.mainMenu.previousVariant}
              onPress={() => moveCarousel(-1)}
            />

            <View
              testID="carousel-card-wrapper"
              style={styles.carouselCardWrapper}
            >
              <GestureDetector gesture={pan}>
                <Animated.View
                  style={{ opacity: cardOpacity, transform: [{ translateX }] }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={activeVariant.name}
                    accessibilityHint={activeVariant.progressLabel ?? undefined}
                    onPress={() => {
                      if (didDragRef.current) {
                        didDragRef.current = false;
                        return;
                      }
                      onSelectVariant(activeVariant.gameId, activeVariant.name);
                    }}
                    style={({ pressed }) => [
                      styles.carouselCard,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    {activeDemo !== undefined ? (
                      <View
                        style={styles.demoArea}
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

                    {activeVariant.progressLabel !== null && (
                      <View style={styles.progressBadge}>
                        <Text style={styles.progressLabel}>
                          {activeVariant.progressLabel}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                </Animated.View>
              </GestureDetector>
            </View>

            <ArcillaIconButton
              icon="›"
              label={t.mainMenu.nextVariant}
              onPress={() => moveCarousel(1)}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.mainMenu.leaderboard}
            onPress={onOpenLeaderboard}
            style={({ pressed }) => [
              styles.leaderboardBar,
              pressed && styles.cardPressed,
            ]}
          >
            <Text style={styles.leaderboardBarText}>
              🏆 {t.mainMenu.leaderboard}
            </Text>
            <Text accessible={false} style={styles.leaderboardBarChevron}>
              ›
            </Text>
          </Pressable>

          <View
            style={[
              styles.bottomDock,
              { paddingBottom: Math.max(insets.bottom, 8) },
            ]}
          >
            <View style={styles.dockGroup}>
              {leftDockVariants.map((variant, localIndex) => {
                const index = localIndex;
                const active = index === safeIndex;
                return (
                  <DockVariantTab
                    key={variant.gameId}
                    variantName={shortVariantName(variant.name)}
                    fullName={variant.name}
                    accent={arcillaVariantTheme(variant.gameId).bannerStart}
                    active={active}
                    onPress={() => selectIndex(index)}
                  />
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${copy.play} ${activeVariant.name}`}
              onPress={() =>
                onSelectVariant(activeVariant.gameId, activeVariant.name)
              }
              style={({ pressed }) => [
                styles.playEmblemWrap,
                pressed && styles.playEmblemPressed,
              ]}
            >
              <SkiaPolygonCanvas
                width={ARCILLA_GEOMETRY.playEmblemSize}
                height={ARCILLA_GEOMETRY.playEmblemSize}
                cells={[
                  {
                    corners: playEmblemCorners(
                      ARCILLA_GEOMETRY.playEmblemSize / 2,
                      ARCILLA_GEOMETRY.playEmblemSize / 2 - 2,
                      30,
                    ),
                    color: activeTheme.primaryPillStart,
                    kind: 'tile',
                    cutback: ARCILLA_GEOMETRY.cornerCutback,
                    highlightColor: ARCILLA_COLORS.goldStar,
                    sideColor: activeTheme.primaryPillEnd,
                  },
                ]}
              />
              <Text accessible={false} style={styles.playEmblemIcon}>
                ▶
              </Text>
            </Pressable>

            <View style={styles.dockGroup}>
              {rightDockVariants.map((variant, localIndex) => {
                const index = splitAt + localIndex;
                const active = index === safeIndex;
                return (
                  <DockVariantTab
                    key={variant.gameId}
                    variantName={shortVariantName(variant.name)}
                    fullName={variant.name}
                    accent={arcillaVariantTheme(variant.gameId).bannerStart}
                    active={active}
                    onPress={() => selectIndex(index)}
                  />
                );
              })}
            </View>
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.listContainer}>
          <Text style={styles.listHeadline}>{viewModel.title}</Text>
          <View style={styles.list}>
            {viewModel.variants.map((variant) => {
              const variantTheme = arcillaVariantTheme(variant.gameId);
              return (
                <Pressable
                  key={variant.gameId}
                  accessibilityRole="button"
                  accessibilityLabel={variant.name}
                  accessibilityHint={variant.progressLabel ?? undefined}
                  onPress={() => onSelectVariant(variant.gameId, variant.name)}
                  style={({ pressed }) => [
                    styles.listCard,
                    pressed && styles.cardPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.variantSwatch,
                      { backgroundColor: variantTheme.bannerStart },
                    ]}
                  >
                    <Text accessible={false} style={styles.variantSwatchGlyph}>
                      ⬢
                    </Text>
                  </View>
                  <View style={styles.listCardText}>
                    <Text style={styles.variantName}>{variant.name}</Text>
                    {variant.progressLabel !== null && (
                      <Text style={styles.progressLabel}>
                        {variant.progressLabel}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.listPlayLabel}>{copy.play} ›</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.listActions}>
            <ArcillaButton
              label={t.mainMenu.leaderboard}
              tone="primary"
              onPress={onOpenLeaderboard}
            />
            <ArcillaButton
              label={t.mainMenu.account}
              tone="cream"
              onPress={onOpenAccount}
            />
            <ArcillaButton
              label={t.mainMenu.settings}
              tone="cream"
              onPress={onOpenSettings}
            />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function DockVariantTab({
  variantName,
  fullName,
  accent,
  active,
  onPress,
}: {
  readonly variantName: string;
  readonly fullName: string;
  readonly accent: string;
  readonly active: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={fullName}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.dockTab,
        active && styles.dockTabActive,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.dockDot, { backgroundColor: accent }]} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.dockTabLabel, active && styles.dockTabLabelActive]}
      >
        {variantName}
      </Text>
    </Pressable>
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
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  brandBadge: {
    backgroundColor: ARCILLA_COLORS.badgeDark,
    borderColor: ARCILLA_COLORS.badgeBorder,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  brandText: {
    color: ARCILLA_COLORS.goldStar,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  carouselBody: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 6,
  },
  heroHeader: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  carouselRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    flex: 1,
    justifyContent: 'center',
  },
  carouselCardWrapper: {
    flex: 1,
    maxWidth: 340,
  },
  carouselCard: {
    padding: 14,
    borderRadius: 26,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    alignItems: 'center',
    gap: 10,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ translateY: 1 }],
  },
  demoArea: {
    width: '100%',
    height: DEMO_HEIGHT,
  },
  demoPlaceholder: {
    width: '100%',
    height: DEMO_HEIGHT,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  demoHex: {
    fontSize: 34,
    color: ARCILLA_COLORS.contentSecondary,
  },
  demoPlaceholderText: {
    fontSize: 13,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
  },
  progressBadge: {
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
  },
  leaderboardBar: {
    marginHorizontal: 20,
    marginBottom: 14,
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    backgroundColor: ARCILLA_COLORS.controlFaceTop,
    borderColor: ARCILLA_COLORS.controlEdge,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderRadius: 18,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leaderboardBarText: {
    fontSize: 15,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  leaderboardBarChevron: {
    fontSize: 20,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentSecondary,
  },
  bottomDock: {
    minHeight: ARCILLA_GEOMETRY.selectorDockHeight,
    backgroundColor: ARCILLA_COLORS.cardDarkClay,
    borderTopWidth: 3,
    borderColor: ARCILLA_COLORS.trayRimTop,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 10,
    gap: 6,
  },
  dockGroup: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  dockTab: {
    flex: 1,
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: ARCILLA_COLORS.trayInset,
    borderWidth: 1,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 4,
  },
  dockTabActive: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    borderBottomWidth: 3,
  },
  dockDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dockTabLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentInverse,
  },
  dockTabLabelActive: {
    color: ARCILLA_COLORS.contentPrimary,
    fontWeight: '800',
  },
  playEmblemWrap: {
    width: ARCILLA_GEOMETRY.playEmblemSize,
    height: ARCILLA_GEOMETRY.playEmblemSize,
    marginTop: -22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playEmblemPressed: {
    transform: [{ scale: 0.95 }],
  },
  playEmblemIcon: {
    position: 'absolute',
    fontSize: 22,
    color: ARCILLA_COLORS.contentInverse,
    paddingLeft: 3,
    textShadowColor: ARCILLA_COLORS.cardDarkClayBorder,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  listContainer: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 16,
  },
  listHeadline: {
    fontSize: 22,
    fontWeight: '800',
    color: ARCILLA_COLORS.headingFace,
    textShadowColor: ARCILLA_COLORS.headingEdge,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
    textAlign: 'center',
  },
  list: {
    gap: 12,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  variantSwatch: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  variantSwatchGlyph: {
    fontSize: 22,
    color: ARCILLA_COLORS.contentInverse,
  },
  listCardText: {
    flex: 1,
    gap: 2,
  },
  variantName: {
    fontSize: 17,
    fontWeight: '800',
    color: ARCILLA_COLORS.contentPrimary,
  },
  listPlayLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: ARCILLA_COLORS.primaryPillStart,
  },
  listActions: {
    gap: 10,
    marginTop: 6,
  },
});
