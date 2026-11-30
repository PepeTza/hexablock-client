import type { BoardProjectionFactory } from '@adapters/presentation/board/board-projection';
import type {
  SortFrameView,
  SortGamePresenter,
} from '@adapters/presentation/hexa-sort/sort-game-presenter';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { ICoord } from '@domain/engine/geometry/coord';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { ColorStackCell } from '../components/ColorStackCell';
import type { RootStackParamList } from '../navigation/routes';
import { useServices } from '../services/ServicesContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Variant'>;

/** How long each cascade frame stays on screen: animation timing only. */
const FRAME_MS = 350;
const PLACE_INSTRUCTIONS = 'Tap an empty cell to place the stack.';

interface SortGameViewProps<TCoord extends ICoord> {
  readonly navigation: Props['navigation'];
  readonly variantName: string;
  readonly levelId: string;
  readonly game: SortGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/** Passive screen for Hexa Sort: starts the chosen level and renders it. */
export function SortGameScreen({ navigation, route }: Props) {
  const { startSort, createBoardProjection } = useServices();
  const levelId = route.params.levelId ?? null;
  const [game] = useState(() => (levelId === null ? null : startSort(levelId)));

  return game === null || levelId === null ? (
    <Text accessibilityLiveRegion="polite">Choose a level to play.</Text>
  ) : (
    <SortGameView
      navigation={navigation}
      variantName={route.params.name}
      levelId={levelId}
      game={game}
      createProjection={createBoardProjection}
    />
  );
}

/**
 * Shows each placement as its cascade frames, one every `FRAME_MS`, then
 * tells the presenter the resolution was shown (D-22). Taps are ignored
 * while a cascade is on screen (RN-06), and the session rejects them too.
 */
function SortGameView<TCoord extends ICoord>({
  navigation,
  variantName,
  levelId,
  game,
  createProjection,
}: SortGameViewProps<TCoord>) {
  const [view, setView] = useState(() => game.view);
  const [frame, setFrame] = useState<SortFrameView<TCoord> | null>(null);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useState(PLACE_INSTRUCTIONS);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  useFocusEffect(
    useCallback(() => {
      if (result !== null) {
        navigation.replace('GameResult', {
          gameId: 'hexa-sort',
          variantName,
          levelId,
          result,
        });
      }
      return clearTimers;
    }, [clearTimers, levelId, navigation, result, variantName]),
  );

  const finish = useCallback(() => {
    const outcome = game.finishIfOver();
    if (outcome === null) return;
    const showFinishError = () =>
      setMessage('Game over. The result could not be saved.');
    void outcome
      .then((either) => either.fold(showFinishError, setResult))
      .catch(showFinishError);
  }, [game]);

  const place = useCallback(
    (coord: TCoord) => {
      if (game.view.isResolving || game.view.isOver) return;
      const frames = game.place(coord);
      if (frames === null) {
        setMessage('That cell is taken. Choose an empty one.');
        return;
      }
      setView(game.view);
      setMessage('Sorting…');
      frames.forEach((shown, index) => {
        timers.current.push(
          setTimeout(() => setFrame(shown), index * FRAME_MS),
        );
      });
      timers.current.push(
        setTimeout(() => {
          game.resolutionDone();
          setFrame(null);
          setView(game.view);
          setMessage(PLACE_INSTRUCTIONS);
          finish();
        }, frames.length * FRAME_MS),
      );
    },
    [finish, game],
  );

  const { width, height } = useWindowDimensions();
  const board = frame ?? view.board;
  const unitProjection = createProjection({ x: 0, y: 0 }, 1);
  const unitPoints = board.map(({ coord }) => unitProjection.centerOf(coord));
  const xs = unitPoints.map((p) => p.x);
  const ys = unitPoints.map((p) => p.y);
  const minX = xs.length > 0 ? Math.min(...xs) : 0;
  const maxX = xs.length > 0 ? Math.max(...xs) : 0;
  const minY = ys.length > 0 ? Math.min(...ys) : 0;
  const maxY = ys.length > 0 ? Math.max(...ys) : 0;
  const spanX = Math.max(2, maxX - minX + 2);
  const spanY = Math.max(2, maxY - minY + 2);
  const maxWidth = Math.max(120, Math.min(width - 24, 440));
  const maxHeight = Math.max(120, height - 300);
  const size = Math.min(maxWidth / spanX, maxHeight / spanY);
  const boardWidth = spanX * size;
  const boardHeight = spanY * size;
  const projection = createProjection(
    {
      x: boardWidth / 2 - ((minX + maxX) / 2) * size,
      y: boardHeight / 2 - ((minY + maxY) / 2) * size,
    },
    size,
  );
  const cellSize = size * 0.92;

  return (
    <View style={styles.screen}>
      <View style={styles.stats}>
        <Text accessibilityRole="header" style={styles.score}>
          Goals: {view.goals} / {view.goalTarget}
        </Text>
        <Text style={styles.detail}>Score: {view.score}</Text>
        <Text style={styles.detail}>Moves: {view.moveCount}</Text>
      </View>
      <View
        testID="sort-board"
        style={{ width: boardWidth, height: boardHeight }}
      >
        {board.map(({ coord, chips }) => {
          const center = projection.centerOf(coord);
          return (
            <Pressable
              key={coord.key()}
              accessibilityRole="button"
              accessibilityLabel={
                chips === null ? 'Empty cell' : `Stack of ${chips.length} chips`
              }
              onPress={() => place(coord)}
              style={[
                styles.cellTarget,
                {
                  left: center.x - cellSize,
                  top: center.y - cellSize,
                  width: cellSize * 2,
                  height: cellSize * 2,
                },
              ]}
            >
              <ColorStackCell
                point={{ x: cellSize, y: cellSize }}
                size={cellSize}
                chips={chips}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.tray}>
        <Text style={styles.trayLabel}>Next stack</Text>
        <View style={{ width: size * 2, height: size * 2 }}>
          <ColorStackCell
            point={{ x: size, y: size }}
            size={size * 0.92}
            chips={view.tray}
          />
        </View>
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.status}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 18,
    backgroundColor: '#f4f7fb',
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 16,
    marginBottom: 8,
  },
  score: { fontSize: 22, color: '#17243c', fontWeight: '700' },
  detail: {
    fontSize: 15,
    color: '#465671',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  cellTarget: { position: 'absolute' },
  tray: { alignItems: 'center', marginTop: 12 },
  trayLabel: { fontSize: 14, color: '#465671', fontWeight: '600' },
  status: {
    fontSize: 15,
    color: '#465671',
    paddingHorizontal: 16,
    marginTop: 8,
    textAlign: 'center',
  },
});
