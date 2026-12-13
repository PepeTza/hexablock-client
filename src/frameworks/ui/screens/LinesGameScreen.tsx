import { Image as TrayArtwork } from 'expo-image';
import trayArtwork from '../../../../assets/arcilla/undulating-tray.png';
import { extentOf, originFor } from '@adapters/presentation/board/board-layout';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import type { Either } from '@application/common/either';
import { useFocusEffect } from '@react-navigation/native';
import type {
  BoardPoint,
  BoardProjectionFactory,
} from '@adapters/presentation/board/board-projection';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import type { LinesGamePresenter } from '@adapters/presentation/hexa-lines/lines-game-presenter';
import type { LinesPlacementPreview } from '@adapters/presentation/hexa-lines/lines-placement-preview';
import type { ICoord } from '@domain/engine/geometry/coord';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Group, Paint, Path } from '@shopify/react-native-skia';
import {
  CLEAR_DURATION,
  clearGroupDelay,
  clearTileFrame,
} from '../layout/lines-clear';
import Animated, {
  type SharedValue,
  useDerivedValue,
  Easing,
  withTiming,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  GameplayRewardNotice,
  useGameplayReward,
} from '../components/GameplayRewardNotice';
import { playComboSound } from '../components/combo-sound';
import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import {
  ArcillaRestartButton,
  ArcillaStatPill,
} from '../components/ArcillaChrome';
import { GameHeader } from '../components/GameHeader';
import { GamePauseLayer } from '../components/GamePauseLayer';
import {
  buildPolygonLayers,
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
} from '../components/SkiaPolygonCanvas';
import { useDragReturn } from '../components/use-drag-return';
import { usePrefersReducedMotion } from '../components/ReducedMotionContext';
import { usePiecePickup } from '../components/use-piece-pickup';
import { useBoardFeedbackMotion } from '../components/use-board-feedback-motion';
import {
  useLanguage,
  useLocalizedText,
  useMessages,
} from '../i18n/LanguageContext';
import { useBoardGeometry } from '../layout/use-board-geometry';
import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import {
  resolveFinishOutcome,
  useGameResultOverlay,
} from '../navigation/game-result-overlay-context';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { useServices } from '../services/ServicesContext';
import { playPlacementHaptics } from '../components/placement-haptics';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaTileAt,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const ORIGIN: BoardPoint = { x: 0, y: 0 };
const GAME_ID = 'hexa-lines';

interface TrayPieceTargetProps {
  readonly slot: number;
  readonly center: BoardPoint;
  readonly size: number;
  readonly touchWidth: number;
  readonly selected: boolean;
  readonly startPickup: (x: number, y: number) => void;
  readonly finishPickup: () => void;
  readonly dragX: SharedValue<number>;
  readonly dragY: SharedValue<number>;
  readonly onSelect: () => void;
  readonly onDragStart: () => void;
  readonly onDragMove: (x: number, y: number) => void;
  readonly onDrop: (x: number, y: number) => void;
  readonly onCancel: () => void;
}

function TrayPieceTarget({
  slot,
  center,
  size,
  touchWidth,
  selected,
  dragX,
  dragY,
  startPickup,
  finishPickup,
  onSelect,
  onDragStart,
  onDragMove,
  onDrop,
  onCancel,
}: TrayPieceTargetProps) {
  const t = useMessages();
  const startX = useSharedValue(center.x);
  const startY = useSharedValue(center.y);
  const callbacks = useRef({
    onDragStart,
    onDragMove,
    onDrop,
    onCancel,
  });
  useLayoutEffect(() => {
    callbacks.current = { onDragStart, onDragMove, onDrop, onCancel };
  }, [onDragStart, onDragMove, onDrop, onCancel]);

  const lastPreviewX = useSharedValue(0);
  const lastPreviewY = useSharedValue(0);

  const notifyStart = useCallback(() => callbacks.current.onDragStart(), []);
  const notifyMove = useCallback(
    (x: number, y: number) => callbacks.current.onDragMove(x, y),
    [],
  );
  const notifyDrop = useCallback(
    (x: number, y: number) => callbacks.current.onDrop(x, y),
    [],
  );
  const notifyCancel = useCallback(() => callbacks.current.onCancel(), []);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(2)
        .maxPointers(1)
        .onStart(() => {
          'worklet';
          startX.value = center.x;
          startY.value = center.y;
          lastPreviewX.value = center.x;
          lastPreviewY.value = center.y;
          dragX.value = center.x;
          dragY.value = center.y;
          startPickup(center.x, center.y);
          scheduleOnRN(notifyStart);
        })
        .onUpdate((event) => {
          'worklet';
          const nextX = startX.value + event.translationX;
          const nextY = startY.value + event.translationY;
          dragX.value = nextX;
          dragY.value = nextY;
          if (
            Math.abs(nextX - lastPreviewX.value) +
              Math.abs(nextY - lastPreviewY.value) >=
            8
          ) {
            lastPreviewX.value = nextX;
            lastPreviewY.value = nextY;
            scheduleOnRN(notifyMove, nextX, nextY);
          }
        })
        .onEnd((event) => {
          'worklet';
          finishPickup();
          scheduleOnRN(
            notifyDrop,
            startX.value + event.translationX,
            startY.value + event.translationY,
          );
        })
        .onFinalize((_event, success) => {
          'worklet';
          if (!success) {
            scheduleOnRN(notifyCancel);
          }
        }),
    [
      center.x,
      center.y,
      dragX,
      dragY,
      startPickup,
      finishPickup,
      lastPreviewX,
      lastPreviewY,
      notifyCancel,
      notifyDrop,
      notifyMove,
      notifyStart,
      startX,
      startY,
    ],
  );

  return (
    <GestureDetector gesture={pan}>
      <View
        style={{
          position: 'absolute',
          left: center.x - touchWidth / 2,
          top: center.y - 2 * size,
          width: touchWidth,
          height: size * 4,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.piece(slot + 1)}
          accessibilityState={{ selected }}
          onPress={onSelect}
          style={styles.trayTouch}
        />
      </View>
    </GestureDetector>
  );
}

interface DragPreview<TCoord extends ICoord> {
  readonly slot: number;
  readonly anchor: TCoord;
  readonly preview: LinesPlacementPreview<TCoord>;
}

interface LinesGameViewProps<TCoord extends ICoord> {
  readonly game: LinesGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  readonly onRestart: () => void;
}

const PLACED_SWATCH = arcillaTileAt(3);
const PLACED_CELL_COLOR = PLACED_SWATCH.face;

/** Cell renderer of Hexa Lines for the menu demo (#118): placed or empty. */
export const linesCellRenderer: ICellRenderer<string> = {
  look: (cell) => ({
    color: cell === undefined ? BOARD_COLORS.emptyCell : PLACED_CELL_COLOR,
    label: null,
  }),
};

/**
 * The tray under the Hexa Lines board, in cell units (RNF-07): its height,
 * the height of the centre of its pieces from its top, and the width its
 * three slots need so a flat five-cell piece fits its slot.
 */
const LINES_TRAY = { height: 6, pieceCenterY: 3.05, minWidth: 16.5 } as const;

/** What the composition root gives the Hexa Lines screen (#241). */
export interface LinesGameScreenWiring<TCoord extends ICoord> {
  /** Starts a game (CU-01) with the seed the admin fixed or a random one. */
  readonly start: () => Promise<Either<Error, LinesGamePresenter<TCoord>>>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
}

/**
 * Factory of the Hexa Lines game screen: the returned screen keeps the typed
 * presenter inside this closure, so the `Variant` route only sees a
 * `GameScreen` (`GameScreenRegistry`, no casts).
 */
export function linesGameScreen<TCoord extends ICoord>({
  start,
  createProjection,
}: LinesGameScreenWiring<TCoord>): GameScreen {
  return function LinesGameScreen({ navigation, route }: GameScreenProps) {
    const insets = useSafeAreaInsets();
    const t = useMessages();
    const [game, setGame] = useState<LinesGamePresenter<TCoord> | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      let active = true;
      void start()
        .then((started) => {
          if (!active) return;
          if (started.isLeft()) setFailed(true);
          else setGame(started.value);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
      return () => {
        active = false;
      };
    }, []);

    if (game === null) {
      return (
        <View style={styles.frame}>
          <ArcillaBackdrop gameId={GAME_ID} />
          <View style={styles.screen}>
            <GameHeader
              navigation={navigation}
              gameId={GAME_ID}
              title="LINES"
            />
            <View style={styles.waitingWrap}>
              <View style={styles.waitingCard}>
                <Text
                  accessibilityLiveRegion="polite"
                  style={styles.waitingText}
                >
                  {failed ? t.common.unexpected : t.lines.starting}
                </Text>
              </View>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.frame}>
        <ArcillaBackdrop gameId={GAME_ID} />
        <View
          style={[
            styles.screen,
            { paddingBottom: Math.max(insets.bottom + 8, 12) },
          ]}
        >
          <GameHeader
            navigation={navigation}
            gameId={GAME_ID}
            title="LINES"
            controls={game.controls}
          />
          <LinesGameView
            game={game}
            createProjection={createProjection}
            onRestart={() => navigation.replace('Variant', route.params)}
          />
        </View>
        <GamePauseLayer
          controls={game.controls}
          navigation={navigation}
          route={route}
        />
      </View>
    );
  };
}

function LinesGameView<TCoord extends ICoord>({
  game,
  createProjection,
  onRestart,
}: LinesGameViewProps<TCoord>) {
  const t = useMessages();
  const isSpanish = useLanguage() === 'es';
  const { audioPlayer, loadHighScore } = useServices();
  const highScore = useRef<number | undefined>(undefined);
  const recordAnnounced = useRef(false);
  useEffect(() => {
    let active = true;
    void loadHighScore(GAME_ID).then((score) => {
      if (active) highScore.current = score;
    });
    return () => {
      active = false;
    };
  }, [loadHighScore]);
  const { reward, showReward } = useGameplayReward();
  useEffect(() => {
    if (reward?.record) audioPlayer.playEffect('new-record');
    if (reward?.chainStep !== undefined)
      playComboSound(audioPlayer, reward.chainStep);
  }, [audioPlayer, reward]);
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const { boardMotionStyle, triggerPlace, triggerReject } =
    useBoardFeedbackMotion();
  const reducedMotion = usePrefersReducedMotion();
  const [clearing, setClearing] = useState<{
    serial: number;
    cells: readonly { coord: TCoord; slot: number }[];
  } | null>(null);
  const clearTime = useSharedValue(0);
  const clearDelay = clearGroupDelay(clearing?.cells.length ?? 0);
  const clearTransform = useDerivedValue(() => [
    { scale: clearTileFrame(clearTime.value, clearDelay).scale },
  ]);
  const clearOpacity = useDerivedValue(
    () => clearTileFrame(clearTime.value, clearDelay).opacity,
  );
  const clearedInChain = useRef(0);
  const [view, setView] = useState(() => game.view);
  useEffect(() => {
    if (clearing === null) return;
    // Start after the board commits so building the paths cannot consume the pop.
    const duration = CLEAR_DURATION + clearDelay;
    clearTime.value = withTiming(duration, { duration, easing: Easing.linear });
    const timer = setTimeout(() => setClearing(null), 375);
    return () => clearTimeout(timer);
  }, [clearing, clearDelay, clearTime]);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const [message, setMessage] = useLocalizedText((m) => m.lines.instructions);
  const runFinish = useCallback(() => {
    resolveFinishOutcome(game, setResult, () =>
      setMessage((m) => m.common.resultNotSaved),
    );
  }, [game, setMessage]);
  // RN-06: the move stays `resolving` until its animation ends.
  const resolutionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishResolution = useCallback(() => {
    resolutionTimer.current = null;
    game.resolutionDone();
    setView(game.view);
    runFinish();
  }, [game, runFinish]);
  useEffect(
    () => () => {
      if (resolutionTimer.current === null) return;
      clearTimeout(resolutionTimer.current);
      resolutionTimer.current = null;
      game.resolutionDone();
    },
    [game],
  );
  // Pausing mid-animation drops the lock (D-22): on resume the game may
  // have ended, and the timer's own check ran while it was paused.
  useEffect(() => game.controls.onPauseChange(runFinish), [game, runFinish]);
  const showResult = useGameResultOverlay();
  useFocusEffect(
    useCallback(() => {
      if (result !== null && clearing === null) {
        showResult(
          {
            gameId: GAME_ID,
            variantName: 'Hexa Lines',
            levelId: null,
            result,
          },
          result.saveFailed ? runFinish : undefined,
        );
      }
    }, [clearing, result, runFinish, showResult]),
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const previewAnchor = useRef<string | null>(null);
  const [dragPreview, setDragPreview] = useState<DragPreview<TCoord> | null>(
    null,
  );
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const {
    startPickup,
    finishPickup,
    visualX,
    visualY,
    rotation,
    lift,
    pickup,
  } = usePiecePickup(dragX, dragY, reducedMotion);
  const { cancelReturn, returnTo } = useDragReturn(
    dragX,
    dragY,
    reducedMotion,
    pickup,
  );
  const {
    unit,
    project,
    extent: boardExtent,
  } = useBoardGeometry(createProjection, view.board);
  const remainingPieces = view.tray.filter((slot) => slot !== null).length;

  function clearDrag() {
    previewAnchor.current = null;
    setDragSlot(null);
    setDragPreview(null);
  }

  function place(slot: number, anchor: TCoord, origin?: BoardPoint) {
    if (game.view.isResolving) {
      if (origin) returnTo(origin, clearDrag);
      else clearDrag();
      return;
    }
    const removal = reducedMotion
      ? []
      : game.preview(slot, anchor).clearing.map((coord) => ({
          coord,
          slot: game.placedSlot(coord) ?? slot,
        }));
    if (!game.place(slot, anchor)) {
      setDragPreview(null);
      if (origin) returnTo(origin, clearDrag);
      else clearDrag();
      triggerReject();
      setMessage((m) => m.lines.doesNotFit);
      return;
    }
    clearDrag();
    const nextView = game.view;
    const lines = game.lastClear;
    triggerPlace(lines === 0);
    if (lines === 0) clearedInChain.current = 0;
    else {
      playPlacementHaptics('reward');
      const previousCount = clearedInChain.current;
      clearedInChain.current += lines;
      showReward(
        ...Array.from({ length: lines }, (_, index) => {
          const chainStep = previousCount + index + 1;
          const last = index === lines - 1;
          let title = isSpanish ? '¡Línea completa!' : 'Line cleared!';
          if (chainStep > 1) title = `Combo ×${chainStep}`;
          if (last && lines === 2 && chainStep === 2) {
            title = isSpanish ? '¡Doble línea! ×2' : 'Double line! ×2';
          }
          return {
            title,
            chainStep,
            points: last ? nextView.score - view.score : undefined,
            accent: ARCILLA_COLORS.reward.linesAccent,
            durationMs: last ? 880 : 510,
          };
        }),
      );
    }
    if (
      !recordAnnounced.current &&
      highScore.current !== undefined &&
      nextView.score > highScore.current
    ) {
      recordAnnounced.current = true;
      showReward({
        title: isSpanish ? '¡Nuevo récord!' : 'New record!',
        record: true,
        accent: ARCILLA_COLORS.reward.recordAccent,
      });
    }
    setSelected(null);
    setView(nextView);
    setMessage((m) => m.lines.instructions);
    if (removal.length > 0) {
      clearTime.value = 0;
      setClearing({ serial: (clearing?.serial ?? 0) + 1, cells: removal });
      resolutionTimer.current = setTimeout(finishResolution, 375);
    } else finishResolution();
  }

  /** The board, the tray and the dragged piece at the fitted cell size. */
  function drawAt(size: number, edge: number, spareHeight: number) {
    // Centred across the drawing, which may be wider than the board.
    const projection = project(
      {
        x: edge / 2 - boardExtent.center.x * size,
        y: originFor(boardExtent, size).y + Math.round(spareHeight * 0.65),
      },
      size,
    );
    const ghostProjection = createProjection(ORIGIN, size);
    const slotWidth = edge / view.tray.length;
    const trayTop = boardExtent.height * size + spareHeight;
    const trayCenter = (slot: number) => ({
      x: edge / 2 + (slotWidth * (slot + 0.5) - edge / 2) * 0.92,
      y: trayTop + size * LINES_TRAY.pieceCenterY,
    });

    const canvasCells: SkiaPolygonCell[] = [];
    const clearingKeys =
      dragPreview &&
      new Set(dragPreview.preview.clearing.map((cell) => cell.key()));
    const previewKeys =
      dragPreview &&
      new Set(dragPreview.preview.cells.map((cell) => cell.key()));
    for (const { coord, occupied } of view.board) {
      const key = coord.key();
      const preview = previewKeys?.has(key);
      if (clearingKeys?.has(key)) {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: ARCILLA_COLORS.previewClearing,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor: ARCILLA_COLORS.goldStar,
          sideColor: ARCILLA_COLORS.goldStarBorder,
        });
      } else if (preview) {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: dragPreview?.preview.valid
            ? ARCILLA_COLORS.previewValid
            : ARCILLA_COLORS.previewInvalid,
          kind: 'flat',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
        });
      } else if (occupied) {
        const swatch = arcillaTileAt(game.placedSlot(coord) ?? 3);
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: swatch.face,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor: swatch.highlight,
          sideColor: swatch.side,
          markColor: swatch.mark,
          symbol: swatch.symbol,
        });
      } else {
        canvasCells.push({
          corners: projection.cornersOf(coord, ARCILLA_GEOMETRY.cellScale),
          color: ARCILLA_COLORS.cellInsetMiddle,
          kind: 'recess',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          rimColor: ARCILLA_COLORS.cellRim,
          edgeColor: ARCILLA_COLORS.cellEdge,
        });
      }
    }

    let trayDragScale = 1;
    let trayDragOffset = ORIGIN;
    view.tray.forEach((cells, slot) => {
      if (cells === null) return;
      const bounds = extentOf(
        cells.map((cell) => unit.centerOf(cell)),
        2,
      );
      const pieceSize = Math.min(
        size * 0.63,
        Math.max(1, slotWidth - 16) / bounds.width,
        (size * 4) / bounds.height,
      );
      const center = trayCenter(slot);
      const trayProjection = createProjection(
        {
          x: center.x - bounds.center.x * pieceSize,
          y: center.y - (bounds.center.y + 0.08) * pieceSize,
        },
        pieceSize,
      );
      const swatch = arcillaTileAt(slot);
      const scale = ARCILLA_GEOMETRY.tileScale;
      if (dragSlot === slot) {
        trayDragScale = pieceSize / size;
        trayDragOffset = {
          x: -bounds.center.x * pieceSize,
          y: -(bounds.center.y + 0.08) * pieceSize,
        };
        for (const coord of cells) {
          canvasCells.push({
            corners: trayProjection.cornersOf(coord, scale),
            color: ARCILLA_COLORS.linesDragGhost,
            kind: 'flat',
            cutback: ARCILLA_GEOMETRY.cornerCutback,
          });
        }
        return;
      }
      for (const coord of cells) {
        canvasCells.push({
          corners: trayProjection.cornersOf(coord, scale),
          color: swatch.face,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor:
            selected === slot ? ARCILLA_COLORS.goldStar : swatch.highlight,
          sideColor: swatch.side,
          edgeColor: selected === slot ? ARCILLA_COLORS.goldStar : undefined,
          markColor: swatch.mark,
          symbol: swatch.symbol,
        });
      }
    });

    const activeGhostCells =
      dragSlot === null ? null : (view.tray[dragSlot] ?? null);
    const valid = dragPreview?.preview.valid ?? false;
    const liftSwatch = arcillaTileAt(dragSlot ?? 0);
    const floatingCells: SkiaPolygonCell[] = activeGhostCells
      ? activeGhostCells.map((coord) => ({
          corners: ghostProjection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
          color: liftSwatch.face,
          kind: 'tile',
          cutback: ARCILLA_GEOMETRY.cornerCutback,
          highlightColor: valid
            ? ARCILLA_COLORS.goldStar
            : liftSwatch.highlight,
          sideColor: liftSwatch.side,
          markColor: liftSwatch.mark,
          symbol: liftSwatch.symbol,
        }))
      : [];
    return {
      projection,
      trayTop,
      slotWidth,
      trayCenter,
      canvasCells,
      floatingCells,
      trayDragScale,
      trayDragOffset,
    };
  }

  return (
    <>
      <View style={styles.hudRow}>
        <ArcillaStatPill
          icon="★"
          caption={copy.score}
          value={String(view.score)}
          accentColor={
            reward?.record
              ? ARCILLA_COLORS.reward.recordScorePill
              : theme.primaryPillStart
          }
          style={styles.hudPill}
        />
        <ArcillaStatPill
          icon="⬢"
          caption={copy.left}
          value={`${remainingPieces}/${view.tray.length}`}
          style={styles.hudPill}
        />
      </View>
      <GameplayRewardNotice reward={reward} />
      <Animated.View style={[styles.boardShell, boardMotionStyle]}>
        <BoardArea
          extent={{
            ...boardExtent,
            width: Math.max(boardExtent.width, LINES_TRAY.minWidth),
            height: boardExtent.height + LINES_TRAY.height,
          }}
        >
          {({ cellSize: size, width: edge, height }, availableHeight) => {
            const {
              projection,
              trayTop,
              slotWidth,
              trayCenter,
              canvasCells,
              floatingCells,
              trayDragScale,
              trayDragOffset,
            } = drawAt(size, edge, Math.max(0, availableHeight - height));
            const playHeight = availableHeight;
            return (
              <View style={{ width: edge, height: playHeight }}>
                <TrayArtwork
                  source={trayArtwork}
                  accessible={false}
                  pointerEvents="none"
                  contentFit="fill"
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: trayTop,
                    bottom: 0,
                  }}
                />
                <SkiaPolygonCanvas
                  width={edge}
                  height={playHeight}
                  cells={canvasCells}
                  floatingCells={floatingCells}
                  dragX={visualX}
                  dragY={visualY}
                  dragRotation={rotation}
                  dragLift={lift}
                  dragProgress={pickup}
                  dragStartScale={trayDragScale}
                  dragStartOffset={trayDragOffset}
                >
                  {clearing?.cells.map(({ coord, slot }) => (
                    <ClearingTile
                      key={clearing.serial + ':' + coord.key()}
                      center={projection.centerOf(coord)}
                      corners={projection.cornersOf(
                        coord,
                        ARCILLA_GEOMETRY.tileScale,
                      )}
                      size={size}
                      slot={slot}
                      transform={clearTransform}
                      opacity={clearOpacity}
                    />
                  ))}
                </SkiaPolygonCanvas>
                {view.board.map(({ coord }) => {
                  const center = projection.centerOf(coord);
                  return (
                    <Pressable
                      key={coord.key()}
                      accessibilityRole="button"
                      accessibilityLabel={t.common.cell(coord.key())}
                      onPress={() => {
                        if (selected !== null) place(selected, coord);
                      }}
                      style={{
                        position: 'absolute',
                        left: center.x - size * 0.73,
                        top: center.y - size * 0.72,
                        width: size * 1.46,
                        height: size * 1.44,
                      }}
                    />
                  );
                })}
                {view.tray.map(
                  (cells, slot) =>
                    cells && (
                      <TrayPieceTarget
                        key={slot}
                        slot={slot}
                        center={trayCenter(slot)}
                        touchWidth={Math.min(slotWidth, size * 4.5)}
                        size={size}
                        selected={selected === slot}
                        dragX={dragX}
                        dragY={dragY}
                        startPickup={startPickup}
                        finishPickup={finishPickup}
                        onSelect={() => {
                          setSelected(slot);
                          setMessage((m) => m.common.chooseCell);
                        }}
                        onDragStart={() => {
                          playPlacementHaptics('grab');
                          cancelReturn();
                          previewAnchor.current = null;
                          setDragSlot(slot);
                        }}
                        onDragMove={(x, y) => {
                          const anchor = projection.coordAt({ x, y });
                          const key = anchor.key();
                          if (previewAnchor.current === key) return;
                          previewAnchor.current = key;
                          setDragPreview({
                            slot,
                            anchor,
                            preview: game.preview(slot, anchor),
                          });
                        }}
                        onDrop={(x, y) =>
                          place(
                            slot,
                            projection.coordAt({ x, y }),
                            trayCenter(slot),
                          )
                        }
                        onCancel={() => {
                          if (dragSlot === slot)
                            returnTo(trayCenter(slot), clearDrag);
                        }}
                      />
                    ),
                )}
              </View>
            );
          }}
        </BoardArea>
      </Animated.View>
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
    </>
  );
}

function ClearingTile({
  center,
  corners,
  size,
  slot,
  transform,
  opacity,
}: {
  center: BoardPoint;
  corners: readonly BoardPoint[];
  size: number;
  slot: number;
  transform: SharedValue<{ scale: number }[]>;
  opacity: SharedValue<number>;
}) {
  const swatch = arcillaTileAt(slot);
  const layers = useMemo(
    () =>
      buildPolygonLayers([
        {
          corners,
          color: swatch.face,
          kind: 'tile',
          sideColor: swatch.side,
          highlightColor: ARCILLA_COLORS.goldStar,
          markColor: swatch.mark,
          symbol: swatch.symbol,
        },
      ]),
    [corners, swatch],
  );
  // Fade the finished tile as one image so its bevels do not show through.
  return (
    <Group
      origin={center}
      transform={transform}
      clip={{
        x: center.x - size,
        y: center.y - size,
        width: size * 2,
        height: size * 2,
      }}
    >
      <Group layer={<Paint opacity={opacity} />}>
        {layers.map(({ path, color }, i) => (
          <Path key={i} path={path} color={color} />
        ))}
      </Group>
    </Group>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: ARCILLA_COLORS.surfaceCream },
  trayTouch: { flex: 1 },
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingBottom: 12,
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
  boardShell: {
    flex: 1,
    width: '100%',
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
    paddingHorizontal: 16,
    paddingVertical: 6,
    minHeight: PORTRAIT_LAYOUT.status.minHeight,
    justifyContent: 'center',
    maxWidth: 380,
  },
  status: {
    fontSize: 14,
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
