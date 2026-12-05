import { extentOf } from '@adapters/presentation/board/board-layout';
import type { BoardProjectionFactory } from '@adapters/presentation/board/board-projection';
import { resolveHexSwipeDirection } from '@adapters/presentation/hexa-merge/hex-swipe-direction';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import type { Tile } from '@domain/variants/hexa-merge/tile';
import type { MergeGamePresenter } from '@adapters/presentation/hexa-merge/merge-game-presenter';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { ICoord } from '@domain/engine/geometry/coord';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { GamePauseLayer } from '../components/GamePauseLayer';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { BoardArea } from '../layout/BoardArea';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useLocalizedText, useMessages } from '../i18n/LanguageContext';
import { BOARD_COLORS } from '../theme/board-colors';

/** Shortest swipe distance (px) on the Merge board before it slides tiles. */
const SWIPE_MIN_DISTANCE = 6;

interface TilePaletteEntry {
  readonly background: string;
  readonly text: string;
}

const DEFAULT_HIGH_TILE_STYLE: TilePaletteEntry = {
  background: '#1e293b',
  text: '#ffffff',
};
const TILE_PALETTE: Readonly<Record<number, TilePaletteEntry>> = {
  2: { background: '#e2e8f0', text: '#1e293b' },
  4: { background: '#cbd5e1', text: '#1e293b' },
  8: { background: '#f59e0b', text: '#ffffff' },
  16: { background: '#ea580c', text: '#ffffff' },
  32: { background: '#dc2626', text: '#ffffff' },
  64: { background: '#b91c1c', text: '#ffffff' },
  128: { background: '#ca8a04', text: '#ffffff' },
  256: { background: '#a16207', text: '#ffffff' },
  512: { background: '#0d9488', text: '#ffffff' },
  1024: { background: '#0284c7', text: '#ffffff' },
  2048: { background: '#4f46e5', text: '#ffffff' },
};

function styleForTile(value: number): TilePaletteEntry {
  return TILE_PALETTE[value] ?? DEFAULT_HIGH_TILE_STYLE;
}

/** Cell renderer of Hexa Merge for the menu demo (#118): the tile's colour and value. */
export const mergeCellRenderer: ICellRenderer<Tile> = {
  look: (tile) =>
    tile === undefined
      ? { color: BOARD_COLORS.emptyCell, label: null }
      : {
          color: styleForTile(tile.value).background,
          label: {
            text: String(tile.value),
            color: styleForTile(tile.value).text,
          },
        },
};

interface MergeGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly game: MergeGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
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

    return game === null ? (
      <Text accessibilityLiveRegion="polite">{t.merge.starting}</Text>
    ) : (
      <View style={styles.frame}>
        <MergeGameView
          navigation={navigation}
          game={game}
          createProjection={createProjection}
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
}: MergeGameViewProps<TCoord>) {
  const t = useMessages();
  const [view, setView] = useState(() => game.view);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useLocalizedText((m) => m.merge.instructions);

  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: 'hexa-merge',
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
        setMessage((m) => m.merge.cannotMove);
        return;
      }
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
    [game, setMessage],
  );

  const handleUndo = useCallback(() => {
    if (!game.undo()) return;
    setView(game.view);
    setMessage((m) => m.merge.undone);
  }, [game, setMessage]);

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
    <View style={styles.screen}>
      <View style={styles.stats}>
        <Text accessibilityRole="header" style={styles.score}>
          {t.common.score(view.score)}
        </Text>
        <Text style={styles.moves}>{t.common.moves(view.moveCount)}</Text>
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
      <BoardArea extent={extent}>
        {({ cellSize: size, width, height, origin }) => {
          const projection = createProjection(origin, size);
          const cellSize = size * 0.92;
          const cells = view.board.map(({ coord, value }) => ({
            coord,
            value,
            center: projection.centerOf(coord),
            tileStyle: value === null ? null : styleForTile(value),
          }));
          const canvasCells: SkiaPolygonCell[] = cells.map(
            ({ coord, tileStyle }) => ({
              corners: projection.cornersOf(coord, 0.92),
              color: tileStyle?.background ?? BOARD_COLORS.emptyCell,
            }),
          );
          return (
            <GestureDetector gesture={pan}>
              <View testID="merge-board" style={{ width, height }}>
                <SkiaPolygonCanvas
                  width={width}
                  height={height}
                  cells={canvasCells}
                />
                {cells.map(({ coord, value, center, tileStyle }) =>
                  value !== null && tileStyle !== null ? (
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
                        style={[
                          styles.tileLabel,
                          {
                            color: tileStyle.text,
                            fontSize: Math.max(12, Math.round(size * 0.48)),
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
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.undo}
          disabled={!view.canUndo}
          onPress={handleUndo}
          style={[styles.action, !view.canUndo && styles.disabled]}
        >
          <Text style={styles.actionLabel}>{t.common.undo}</Text>
        </Pressable>
      </View>
      <Text
        accessibilityLiveRegion="polite"
        numberOfLines={PORTRAIT_LAYOUT.status.lines}
        style={styles.status}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingTop: PORTRAIT_LAYOUT.topInset,
    backgroundColor: '#f4f7fb',
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 20,
    marginBottom: 8,
  },
  score: { fontSize: 24, color: '#17243c', fontWeight: '700' },
  moves: {
    fontSize: 16,
    color: '#465671',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  hidden: { opacity: 0 },
  targetNotice: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e3a8a',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 8,
  },
  tileLabelContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  action: {
    minHeight: 44,
    minWidth: 88,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    backgroundColor: '#2859aa',
    borderRadius: 8,
  },
  disabled: { opacity: 0.43 },
  actionLabel: { color: '#fff', fontWeight: '600', fontSize: 16 },
  status: {
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    fontSize: 15,
    color: '#465671',
    paddingHorizontal: 16,
    textAlign: 'center',
  },
});
