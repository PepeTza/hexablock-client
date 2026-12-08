import { extentOf } from '@adapters/presentation/board/board-layout';
import type { BoardProjectionFactory } from '@adapters/presentation/board/board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import { resolveHexSwipeDirection } from '@adapters/presentation/hexa-merge/hex-swipe-direction';
import type { MergeGamePresenter } from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { Tile } from '@domain/variants/hexa-merge/tile';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaButton,
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaRestartButton,
  ArcillaStatPill,
  ArcillaWordmark,
} from '../components/ArcillaChrome';
import { GamePauseLayer } from '../components/GamePauseLayer';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import { useBoardFeedbackMotion } from '../components/use-board-feedback-motion';
import {
  useLanguage,
  useLocalizedText,
  useMessages,
} from '../i18n/LanguageContext';
import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaMergeSwatch,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const GAME_ID = 'hexa-merge';

/** Shortest swipe distance (px) on the Merge board before it slides tiles. */
const SWIPE_MIN_DISTANCE = 6;

function tileFontFactor(value: number): number {
  if (value >= 1000) return 0.34;
  if (value >= 100) return 0.4;
  return 0.48;
}

/** Cell renderer of Hexa Merge for the menu demo (#118): the tile's colour and value. */
export const mergeCellRenderer: ICellRenderer<Tile> = {
  look: (tile) => {
    if (tile === undefined) {
      return { color: BOARD_COLORS.emptyCell, label: null };
    }
    const swatch = arcillaMergeSwatch(tile.value);
    return {
      color: swatch.face,
      label: {
        text: String(tile.value),
        color: swatch.text,
      },
    };
  },
};

interface MergeGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly game: MergeGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  readonly onRestart: () => void;
}

/** What the composition root gives the Hexa Merge screen (#241). */
export interface MergeGameScreenWiring<TCoord extends ICoord> {
  /** Starts a game with the seed, or a random one when there is none. */
  readonly start: (seed?: number) => MergeGamePresenter<TCoord>;
  /** The seed the admin fixed (RN-05), read before the game starts. */
  readonly loadSeed?: () => Promise<number | undefined>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/**
 * Factory of the passive Hexa Merge screen: it loads the seed, starts the
 * game and renders `MergeGameView`. The typed presenter stays inside this
 * closure, so the `Variant` route only sees a `GameScreen` (#241, no casts).
 */
export function mergeGameScreen<TCoord extends ICoord>({
  start,
  loadSeed,
  createProjection,
}: MergeGameScreenWiring<TCoord>): GameScreen {
  return function MergeGameScreen({ navigation, route }: GameScreenProps) {
    const t = useMessages();
    const copy = arcillaCopy(useLanguage());
    const [game, setGame] = useState(() => (loadSeed ? null : start()));

    useEffect(() => {
      if (!loadSeed) return;
      let active = true;
      void loadSeed()
        .catch(() => undefined)
        .then((seed) => {
          if (active) setGame(start(seed));
        });
      return () => {
        active = false;
      };
    }, []);

    if (game === null) {
      return (
        <View style={styles.screen}>
          <ArcillaBackdrop gameId={GAME_ID} />
          <ArcillaHeader
            sideWidth={96}
            left={
              navigation.canGoBack() ? (
                <ArcillaIconButton
                  icon="‹"
                  label={copy.back}
                  onPress={() => navigation.goBack()}
                />
              ) : undefined
            }
            center={<ArcillaWordmark gameId={GAME_ID} title="MERGE" compact />}
            right={
              <ArcillaIconButton
                icon="⚙"
                label={t.navigation.settings}
                onPress={() => navigation.navigate('Settings')}
              />
            }
          />
          <View style={styles.waitingWrap}>
            <View style={styles.waitingCard}>
              <Text accessibilityLiveRegion="polite" style={styles.waitingText}>
                {t.merge.starting}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.frame}>
        <MergeGameView
          navigation={navigation}
          game={game}
          createProjection={createProjection}
          onRestart={() => navigation.replace('Variant', route.params)}
        />
        <GamePauseLayer
          controls={game.controls}
          navigation={navigation}
          route={route}
        />
      </View>
    );
  };
}

function MergeGameView<TCoord extends ICoord>({
  navigation,
  game,
  createProjection,
  onRestart,
}: MergeGameViewProps<TCoord>) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const insets = useSafeAreaInsets();
  const { boardMotionStyle, triggerPlace, triggerReject } =
    useBoardFeedbackMotion();
  const [view, setView] = useState(() => game.view);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useLocalizedText((m) => m.merge.instructions);

  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: GAME_ID,
          variantName: 'Hexa Merge',
          levelId: null,
          result,
        });
      }
    }, [navigation, result]),
  );

  const handleSwipe = useCallback(
    (dx: number, dy: number) => {
      if (game.view.isOver) return;
      const direction = resolveHexSwipeDirection(dx, dy);
      if (direction === null) return;
      if (!game.slide(direction)) {
        triggerReject();
        setMessage((m) => m.merge.cannotMove);
        return;
      }
      triggerPlace();
      setView(game.view);
      setMessage((m) => m.merge.instructions);
      const finish = game.finishIfOver();
      if (finish !== null) {
        const showFinishError = () =>
          setMessage((m) => m.common.resultNotSaved);
        void finish
          .then((outcome) => outcome.fold(showFinishError, setResult))
          .catch(showFinishError);
      }
    },
    [game, setMessage, triggerPlace, triggerReject],
  );

  const handleUndo = useCallback(() => {
    if (!game.undo()) return;
    triggerPlace();
    setView(game.view);
    setMessage((m) => m.merge.undone);
  }, [game, setMessage, triggerPlace]);

  const pan = usePanGesture({
    runOnJS: true,
    enabled: !view.isOver,
    minDistance: SWIPE_MIN_DISTANCE,
    onDeactivate: ({ translationX, translationY, canceled }) => {
      if (!canceled) handleSwipe(translationX, translationY);
    },
  });

  const unitProjection = createProjection({ x: 0, y: 0 }, 1);
  const extent = extentOf(
    view.board.map(({ coord }) => unitProjection.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );

  return (
    <View
      style={[
        styles.screen,
        { paddingBottom: Math.max(insets.bottom + 8, 10) },
      ]}
    >
      <ArcillaBackdrop gameId={GAME_ID} />
      <ArcillaHeader
        sideWidth={96}
        left={
          navigation.canGoBack() ? (
            <ArcillaIconButton
              icon="‹"
              label={copy.back}
              onPress={() => navigation.goBack()}
            />
          ) : undefined
        }
        center={<ArcillaWordmark gameId={GAME_ID} title="MERGE" compact />}
        right={
          <ArcillaIconButton
            icon="⚙"
            label={t.navigation.settings}
            onPress={() => navigation.navigate('Settings')}
          />
        }
      />
      <View style={styles.hudRow}>
        <ArcillaStatPill
          icon="★"
          caption={copy.score}
          value={String(view.score)}
          accentColor={theme.primaryPillStart}
          style={styles.hudPill}
        />
        <ArcillaStatPill
          icon="◆"
          caption={copy.moves}
          value={String(view.moveCount)}
          style={styles.hudPill}
        />
      </View>
      {/* Always takes its space, so the board does not move when it shows. */}
      <Text
        accessibilityLiveRegion="polite"
        accessibilityElementsHidden={!view.targetReached}
        importantForAccessibility={
          view.targetReached ? 'auto' : 'no-hide-descendants'
        }
        style={[styles.targetNotice, !view.targetReached && styles.hidden]}
      >
        {t.merge.targetReached}
      </Text>
      <Animated.View style={[styles.boardShell, boardMotionStyle]}>
        <BoardArea extent={extent}>
          {({ cellSize: size, width, height, origin }) => {
            const projection = createProjection(origin, size);
            const cellSize = size * ARCILLA_GEOMETRY.tileScale;
            const cells = view.board.map(({ coord, value }) => ({
              coord,
              value,
              center: projection.centerOf(coord),
              swatch: value === null ? null : arcillaMergeSwatch(value),
            }));
            const canvasCells: SkiaPolygonCell[] = cells.map(
              ({ coord, swatch }) =>
                swatch === null
                  ? {
                      corners: projection.cornersOf(
                        coord,
                        ARCILLA_GEOMETRY.cellScale,
                      ),
                      color: BOARD_COLORS.emptyCell,
                      kind: 'recess',
                      cutback: ARCILLA_GEOMETRY.cornerCutback,
                      rimColor: ARCILLA_COLORS.cellRim,
                      edgeColor: ARCILLA_COLORS.cellEdge,
                    }
                  : {
                      corners: projection.cornersOf(
                        coord,
                        ARCILLA_GEOMETRY.tileScale,
                      ),
                      color: swatch.face,
                      kind: 'tile',
                      cutback: ARCILLA_GEOMETRY.cornerCutback,
                      highlightColor: swatch.highlight,
                      sideColor: swatch.side,
                    },
            );
            return (
              <GestureDetector gesture={pan}>
                <View testID="merge-board" style={{ width, height }}>
                  <SkiaPolygonCanvas
                    width={width}
                    height={height}
                    cells={canvasCells}
                  />
                  {cells.map(({ coord, value, center, swatch }) =>
                    value !== null && swatch !== null ? (
                      <View
                        key={coord.key()}
                        pointerEvents="none"
                        style={[
                          styles.tileLabelContainer,
                          {
                            left: center.x - cellSize * 0.85,
                            top: center.y - cellSize * 0.55,
                            width: cellSize * 1.7,
                            height: cellSize * 1.1,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          style={[
                            styles.tileLabel,
                            {
                              color: swatch.text,
                              fontSize: Math.max(
                                12,
                                Math.round(size * tileFontFactor(value)),
                              ),
                            },
                          ]}
                        >
                          {value}
                        </Text>
                      </View>
                    ) : null,
                  )}
                </View>
              </GestureDetector>
            );
          }}
        </BoardArea>
      </Animated.View>
      <View style={styles.actions}>
        <ArcillaButton
          label={t.common.undo}
          tone="cream"
          disabled={!view.canUndo}
          onPress={handleUndo}
        />
      </View>
      <Text style={styles.hint}>{copy.swipeHint}</Text>
      <View style={styles.footer}>
        <View style={styles.statusChip}>
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={PORTRAIT_LAYOUT.status.lines}
            style={styles.status}
          >
            {message}
          </Text>
        </View>
        <ArcillaRestartButton label={t.pause.restart} onPress={onRestart} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    paddingBottom: 10,
  },
  hudRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    marginBottom: 4,
    width: '100%',
    maxWidth: 420,
  },
  hudPill: { flex: 1 },
  hidden: { opacity: 0 },
  targetNotice: {
    fontSize: 13,
    fontWeight: '800',
    color: ARCILLA_COLORS.badgeDark,
    backgroundColor: ARCILLA_COLORS.goldStar,
    borderColor: ARCILLA_COLORS.goldStarBorder,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 4,
    overflow: 'hidden',
  },
  boardShell: {
    flex: 1,
    width: '100%',
  },
  tileLabelContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 4,
  },
  hint: {
    fontSize: 12,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentSecondary,
    marginBottom: 4,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  statusChip: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 5,
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    justifyContent: 'center',
    maxWidth: 380,
  },
  status: {
    fontSize: 13,
    fontWeight: '600',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
  waitingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  waitingCard: {
    backgroundColor: ARCILLA_COLORS.surfaceCream,
    borderColor: ARCILLA_COLORS.surfaceCreamBorder,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  waitingText: {
    fontSize: 16,
    fontWeight: '700',
    color: ARCILLA_COLORS.contentPrimary,
    textAlign: 'center',
  },
});
