import { Image } from 'expo-image';
import landscape from '../../../../assets/arcilla/level-map-landscape.webp';
import type { BoardPoint } from '@adapters/presentation/board/board-projection';
import type { LevelSelection } from '@application/use-cases/load-levels';
import { MAX_STARS } from '@domain/progress/player-progress';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaStatPill,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import { useLanguage, useMessages } from '../i18n/LanguageContext';
import { buildZigzagLevelMap } from '../layout/level-map-layout';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';

const UNIT_HEX: readonly BoardPoint[] = [
  { x: 1, y: 0 },
  { x: 0.5, y: 0.866 },
  { x: -0.5, y: 0.866 },
  { x: -1, y: 0 },
  { x: -0.5, y: -0.866 },
  { x: 0.5, y: -0.866 },
];

function nodeCorners(cx: number, cy: number, radius: number) {
  return UNIT_HEX.map(({ x, y }) => ({
    x: cx + x * radius,
    y: cy + y * radius,
  }));
}

interface LevelSelectionViewProps {
  readonly gameId?: string;
  readonly sessionOnly?: boolean;
  readonly title: string;
  readonly showStars: boolean;
  readonly maxStars?: number;
  readonly selection: LevelSelection;
  readonly onSelectLevel: (id: string) => void;
  readonly onBack?: () => void;
  readonly onOpenSettings?: () => void;
}

/**
 * Humble View: displays CU-08 level progression as an interactive Arcilla
 * zigzag map with completed jade nodes, current golden callout, and locked
 * stone nodes.
 */
export function LevelSelectionView({
  sessionOnly,
  gameId = 'hexa-fit',
  title,
  showStars,
  maxStars = MAX_STARS,
  selection,
  onSelectLevel,
  onBack,
  onOpenSettings,
}: LevelSelectionViewProps) {
  const t = useMessages();
  const language = useLanguage();
  const copy = arcillaCopy(language);
  const theme = arcillaVariantTheme(gameId);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const mapWidth = Math.max(280, Math.min(windowWidth - 24, 440));

  const mapLayout = useMemo(
    () => buildZigzagLevelMap(selection.levels.length, mapWidth),
    [mapWidth, selection.levels.length],
  );

  const currentLevel = useMemo(() => {
    const firstOpen = selection.levels.find(
      (item) => !item.locked && !item.completed,
    );
    if (firstOpen !== undefined) return firstOpen;
    for (let i = selection.levels.length - 1; i >= 0; i -= 1) {
      const candidate = selection.levels[i];
      if (candidate !== undefined && !candidate.locked) return candidate;
    }
    return null;
  }, [selection.levels]);

  const mapScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [mapViewportHeight, setMapViewportHeight] = useState(0);
  const currentIndex = selection.levels.findIndex(
    (item) => item.id === currentLevel?.id,
  );
  const currentNode = mapLayout.nodes[currentIndex];
  const focusCurrentNode = useCallback(() => {
    if (currentNode === undefined || mapViewportHeight === 0) return;
    const padding = 12;
    const maxOffset = Math.max(
      0,
      mapLayout.height + padding * 2 - mapViewportHeight,
    );
    const offset = Math.min(
      maxOffset,
      Math.max(0, currentNode.y + padding - mapViewportHeight / 2),
    );
    mapScroll.current?.scrollTo({ y: offset, animated: false });
  }, [currentNode, mapLayout.height, mapViewportHeight]);

  useEffect(focusCurrentNode, [focusCurrentNode]);

  const connectorPath = useMemo(() => {
    const builder = Skia.PathBuilder.Make();
    for (const { from, to } of mapLayout.segments) {
      builder.moveTo(from.x, from.y);
      const midY = (from.y + to.y) / 2;
      builder.quadTo(from.x, midY, to.x, to.y);
    }
    return builder.build();
  }, [mapLayout.segments]);

  const nodeCells = useMemo<readonly SkiaPolygonCell[]>(() => {
    return selection.levels.flatMap(
      (item, index): readonly SkiaPolygonCell[] => {
        const coord = mapLayout.nodes[index];
        if (coord === undefined) return [];
        const isCurrent = currentLevel?.id === item.id;
        const corners = nodeCorners(coord.x, coord.y, mapLayout.nodeRadius);
        if (item.locked) {
          return [
            {
              corners,
              color: ARCILLA_COLORS.nodeLockedFace,
              kind: 'tile',
              cutback: ARCILLA_GEOMETRY.cornerCutback,
              highlightColor: ARCILLA_COLORS.surfaceCreamWarm,
              sideColor: ARCILLA_COLORS.nodeLockedEdge,
            },
          ];
        }
        if (isCurrent) {
          return [
            {
              corners,
              color: ARCILLA_COLORS.nodeCurrentStart,
              kind: 'tile',
              cutback: ARCILLA_GEOMETRY.cornerCutback,
              highlightColor: ARCILLA_COLORS.goldStar,
              sideColor: ARCILLA_COLORS.nodeCurrentEnd,
            },
          ];
        }
        return [
          {
            corners,
            color: ARCILLA_COLORS.nodeCompletedStart,
            kind: 'tile',
            cutback: ARCILLA_GEOMETRY.cornerCutback,
            highlightColor: ARCILLA_COLORS.previewValid,
            sideColor: ARCILLA_COLORS.nodeCompletedEnd,
          },
        ];
      },
    );
  }, [
    currentLevel?.id,
    mapLayout.nodeRadius,
    mapLayout.nodes,
    selection.levels,
  ]);

  const summary = showStars
    ? t.levels.starsEarned(selection.totalStars)
    : t.levels.levelsCompleted(
        selection.completedLevels,
        selection.levels.length,
      );

  return (
    <View style={styles.root}>
      <ArcillaBackdrop gameId={gameId} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={landscape}
          accessible={false}
          contentFit="cover"
          style={[StyleSheet.absoluteFill, { opacity: 0.47 }]}
        />
      </View>
      <ArcillaHeader
        left={
          onBack ? (
            <ArcillaIconButton icon="‹" label={copy.back} onPress={onBack} />
          ) : undefined
        }
        center={
          <ArcillaWordmark
            gameId={gameId}
            title={title.toUpperCase()}
            compact
          />
        }
        right={
          onOpenSettings ? (
            <ArcillaIconButton
              icon="settings"
              label={t.navigation.settings}
              onPress={onOpenSettings}
            />
          ) : undefined
        }
      />

      <View style={styles.summaryRow}>
        <ArcillaStatPill
          icon={showStars ? '★' : '✓'}
          caption={title}
          value={summary}
          accentColor={theme.primaryPillStart}
          style={styles.summaryPill}
        />
        {showStars && (
          <ArcillaStatPill
            icon="⬢"
            caption={copy.completed}
            value={`${selection.completedLevels}/${selection.levels.length}`}
            style={styles.summaryPill}
          />
        )}
      </View>

      {sessionOnly && (
        <Text accessibilityRole="alert" style={styles.storageNotice}>
          {language === 'es'
            ? 'El progreso solo se guarda hasta cerrar o recargar esta pestaña.'
            : 'Progress lasts until you close or reload this tab.'}
        </Text>
      )}
      <View style={styles.legendRow}>
        <LegendChip
          color={ARCILLA_COLORS.nodeCompletedStart}
          label={copy.completed}
        />
        <LegendChip
          color={ARCILLA_COLORS.nodeCurrentStart}
          label={copy.current}
        />
        <LegendChip color={ARCILLA_COLORS.nodeLockedFace} label={copy.locked} />
      </View>

      <ScrollView
        ref={mapScroll}
        onLayout={({ nativeEvent }) =>
          setMapViewportHeight(nativeEvent.layout.height)
        }
        onContentSizeChange={focusCurrentNode}
        contentContainerStyle={styles.scrollContent}
      >
        {selection.levels.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t.levels.none}</Text>
          </View>
        ) : (
          <View
            style={[
              styles.mapCanvas,
              { width: mapLayout.width, height: mapLayout.height },
            ]}
          >
            <Canvas
              pointerEvents="none"
              style={StyleSheet.flatten([
                styles.pathLayer,
                {
                  width: mapLayout.width,
                  height: mapLayout.height,
                  pointerEvents: 'none',
                },
              ])}
            >
              <Path
                path={connectorPath}
                color={ARCILLA_COLORS.trayRimBottom}
                style="stroke"
                strokeWidth={14}
                strokeCap="round"
              />
              <Path
                path={connectorPath}
                color={ARCILLA_COLORS.surfaceCreamWarm}
                style="stroke"
                strokeWidth={8}
                strokeCap="round"
              />
            </Canvas>

            <View
              pointerEvents="none"
              style={[
                styles.pathLayer,
                { width: mapLayout.width, height: mapLayout.height },
              ]}
            >
              <SkiaPolygonCanvas
                width={mapLayout.width}
                height={mapLayout.height}
                cells={nodeCells}
              />
            </View>

            {selection.levels.map((item, index) => {
              const coord = mapLayout.nodes[index];
              if (coord === undefined) return null;
              const isCurrent = currentLevel?.id === item.id;
              const label = t.levels.level(item.order);
              const statusPart = showStars
                ? t.levels.stars(item.stars, maxStars)
                : item.completed
                  ? t.levels.completed
                  : null;
              const nodeAccessibilityLabel = item.locked
                ? t.levels.lockedLevel(label)
                : [label, isCurrent ? copy.current : null, statusPart]
                    .filter((part): part is string => part !== null)
                    .join(', ');

              return (
                <View
                  key={item.id}
                  style={[
                    styles.nodeSlot,
                    {
                      left: coord.x - 46,
                      top: coord.y - 36,
                    },
                  ]}
                >
                  {isCurrent && (
                    <View style={styles.currentCallout}>
                      <Text style={styles.currentCalloutText}>
                        {copy.current}
                      </Text>
                    </View>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={nodeAccessibilityLabel}
                    accessibilityState={{ disabled: item.locked }}
                    disabled={item.locked}
                    onPress={() => onSelectLevel(item.id)}
                    style={({ pressed }) => [
                      styles.nodeButton,
                      pressed && !item.locked && styles.nodePressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.nodeNumber,
                        isCurrent && styles.nodeNumberCurrent,
                        item.locked && styles.nodeNumberLocked,
                      ]}
                    >
                      {item.order}
                    </Text>
                    {item.locked ? (
                      <Text accessible={false} style={styles.nodeLockIcon}>
                        🔒
                      </Text>
                    ) : !showStars && item.completed ? (
                      <Text accessible={false} style={styles.nodeDoneCheck}>
                        ✓
                      </Text>
                    ) : null}
                  </Pressable>
                  {showStars && !item.locked && (
                    <View style={styles.starsBar}>
                      {[0, 1, 2].map((starIndex) => (
                        <Text
                          key={starIndex}
                          accessible={false}
                          style={[
                            styles.miniStar,
                            starIndex < item.stars
                              ? styles.miniStarEarned
                              : styles.miniStarMuted,
                          ]}
                        >
                          ★
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {currentLevel !== null && (
        <View
          style={[
            styles.stickyFooter,
            { paddingBottom: Math.max(insets.bottom + 8, 16) },
          ]}
        >
          <ArcillaButton
            label={`${copy.play} · ${t.levels.level(currentLevel.order)}`}
            accentColor={theme.primaryPillStart}
            onPress={() => onSelectLevel(currentLevel.id)}
          />
        </View>
      )}
    </View>
  );
}

function LegendChip({
  color,
  label,
}: {
  readonly color: string;
  readonly label: string;
}) {
  return (
    <View style={styles.legendChip}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 8,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  summaryPill: { flex: 1 },
  storageNotice: {
    textAlign: 'center',
    color: ARCILLA_COLORS.contentPrimary,
    fontWeight: '600',
    paddingHorizontal: 12,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentSecondary,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  mapCanvas: {
    position: 'relative',
  },
  pathLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  nodeSlot: {
    position: 'absolute',
    width: 92,
    alignItems: 'center',
  },
  currentCallout: {
    position: 'absolute',
    top: -22,
    backgroundColor: ARCILLA_COLORS.badgeDark,
    borderColor: ARCILLA_COLORS.badgeBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    zIndex: 3,
  },
  currentCalloutText: {
    fontSize: 9,
    fontWeight: '800',
    color: ARCILLA_COLORS.goldStar,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  nodeButton: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodePressed: {
    transform: [{ scale: 0.96 }],
  },
  nodeNumber: {
    fontSize: 20,
    fontWeight: '900',
    color: ARCILLA_COLORS.contentInverse,
    textShadowColor: ARCILLA_COLORS.cardDarkClayBorder,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
    fontVariant: ['tabular-nums'],
  },
  nodeNumberCurrent: {
    color: ARCILLA_COLORS.contentPrimary,
    textShadowColor: ARCILLA_COLORS.surfaceCream,
  },
  nodeNumberLocked: {
    color: ARCILLA_COLORS.contentSecondary,
    textShadowColor: 'transparent',
  },
  nodeLockIcon: {
    fontSize: 10,
    marginTop: 1,
  },
  nodeDoneCheck: {
    fontSize: 11,
    fontWeight: '900',
    color: ARCILLA_COLORS.goldStar,
  },
  starsBar: {
    flexDirection: 'row',
    gap: 2,
    marginTop: -6,
    backgroundColor: ARCILLA_COLORS.cardDarkClay,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  miniStar: {
    fontSize: 16,
  },
  miniStarEarned: {
    color: ARCILLA_COLORS.goldStar,
  },
  miniStarMuted: {
    color: ARCILLA_COLORS.mutedStar,
  },
  emptyCard: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 22,
    padding: 24,
    marginTop: 40,
  },
  emptyText: {
    color: ARCILLA_COLORS.contentSecondary,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  stickyFooter: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
    backgroundColor: ARCILLA_COLORS.surfaceCreamWarm,
    borderTopWidth: 2,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
  },
});
