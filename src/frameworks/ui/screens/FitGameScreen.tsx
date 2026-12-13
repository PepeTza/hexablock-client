import { Image as TrayArtwork } from 'expo-image';
import trayArtwork from '../../../../assets/arcilla/undulating-tray.png';
import { extentOf, originFor } from '@adapters/presentation/board/board-layout';
import type { FinishGameOutput } from '@application/use-cases/finish-game';
import { useFocusEffect } from '@react-navigation/native';
import type {
  BoardPoint,
  BoardProjectionFactory,
  IBoardProjection,
} from '@adapters/presentation/board/board-projection';
import type {
  FitGamePresenter,
  FitMoveRejectionReason,
} from '@adapters/presentation/hexa-fit/fit-game-presenter';
import type { LevelDefinition } from '@domain/content/level-definition';
import type { ICoord } from '@domain/engine/geometry/coord';
import type { ICellRenderer } from '@adapters/presentation/board/cell-renderer';
import type { PieceId } from '@domain/variants/hexa-fit/fit-state';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  Easing,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playPlacementHaptics } from '../components/placement-haptics';
import { ArcillaBackdrop } from '../components/ArcillaBackdrop';
import { ArcillaPressable } from '../components/ArcillaPressable';
import {
  ArcillaHeader,
  ArcillaIconButton,
  ArcillaRestartButton,
  ArcillaStatPill,
  ArcillaGameTitle,
} from '../components/ArcillaChrome';
import { FitPieceTarget } from '../components/FitPieceTarget';
import {
  GameHeaderActions,
  GamePauseLayer,
} from '../components/GamePauseLayer';
import {
  SkiaPolygonCanvas,
  type SkiaPolygonCell,
  type RotatingTrayPiece,
} from '../components/SkiaPolygonCanvas';
import { useDragReturn } from '../components/use-drag-return';
import { usePiecePickup } from '../components/use-piece-pickup';
import { usePrefersReducedMotion } from '../components/use-prefers-reduced-motion';
import { useBoardFeedbackMotion } from '../components/use-board-feedback-motion';
import {
  useLanguage,
  useLocalizedText,
  useMessages,
} from '../i18n/LanguageContext';
import { fitTrayFootprint } from '../layout/fit-tray-footprint';
import { BoardArea } from '../layout/BoardArea';
import { PORTRAIT_LAYOUT } from '../layout/portrait-layout';
import { useGameResultOverlay } from '../navigation/game-result-overlay-context';
import type {
  GameScreen,
  GameScreenProps,
} from '../navigation/game-screen-registry';
import { arcillaCopy } from '../theme/arcilla-copy';
import {
  ARCILLA_COLORS,
  ARCILLA_GEOMETRY,
  arcillaTileAt,
  arcillaVariantTheme,
} from '../theme/arcilla-theme';
import { BOARD_COLORS } from '../theme/board-colors';

const GAME_ID = 'hexa-fit';

type PiecePalette = readonly [string, ...string[]];
type FitPreview<TCoord extends ICoord> = ReturnType<
  FitGamePresenter<TCoord>['preview']
>;
const DEFAULT_PIECE_PALETTE: PiecePalette = [
  arcillaTileAt(0).face,
  arcillaTileAt(1).face,
  arcillaTileAt(2).face,
  arcillaTileAt(3).face,
  arcillaTileAt(4).face,
  arcillaTileAt(5).face,
];

function paletteColor(palette: PiecePalette, id: PieceId): string {
  return palette[id % palette.length] ?? palette[0];
}

/** Cell renderer of Hexa Fit for the menu demo (#118): each piece's colour. */
export const fitCellRenderer: ICellRenderer<PieceId> = {
  look: (pieceId) => ({
    color:
      pieceId === undefined
        ? BOARD_COLORS.emptyCell
        : paletteColor(DEFAULT_PIECE_PALETTE, pieceId),
    label: null,
  }),
};

interface FitGameViewProps<TCoord extends ICoord> {
  readonly navigation: GameScreenProps['navigation'];
  readonly piecePalette: PiecePalette;
  readonly game: FitGamePresenter<TCoord>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  readonly onRestart: () => void;
}

/**
 * The tray under the Hexa Fit figure, in cell units (RNF-07): its height,
 * where its pieces and their touch areas sit from its top, and the width
 * its pieces need side by side when the figure is narrower.
 */
const FIT_TRAY = {
  height: 3.8,
  pieceCenterY: 1.98,
  slotTop: 0.8,
  slotHeight: 2.8,
  minWidth: 7,
} as const;

/** Where the figure and the tray of a Fit board are, at its fitted size. */
interface FitLayout<TCoord extends ICoord> {
  readonly projection: IBoardProjection<TCoord>;
  readonly trayTop: number;
  readonly bottom: number;
  readonly edge: number;
}

/** What the composition root gives the Hexa Fit screen (#241). */
export interface FitGameScreenWiring<TCoord extends ICoord> {
  /** Starts the level's spec; throws if the spec is invalid. */
  readonly start: (level: LevelDefinition) => FitGamePresenter<TCoord>;
  /** The chosen level, bundled or downloaded (RN-38), read before it starts. */
  readonly loadLevel: (levelId: string) => Promise<LevelDefinition | undefined>;
  readonly createProjection: BoardProjectionFactory<TCoord>;
  /** Colours of the pieces, by piece id; a default palette otherwise. */
  readonly piecePalette?: PiecePalette;
}

/** What the screen shows while it has no game. */
type Waiting = 'starting' | 'unavailable';

/**
 * Factory of the Hexa Fit game screen: it loads the chosen level, starts it
 * and renders it. The typed presenter stays inside this closure, so the
 * `Variant` route only sees a `GameScreen` (#241, no casts).
 */
export function fitGameScreen<TCoord extends ICoord>({
  start,
  loadLevel,
  createProjection,
  piecePalette = DEFAULT_PIECE_PALETTE,
}: FitGameScreenWiring<TCoord>): GameScreen {
  return function FitGameScreen({ navigation, route }: GameScreenProps) {
    const t = useMessages();
    const copy = arcillaCopy(useLanguage());
    const levelId = route.params.levelId ?? null;
    const [game, setGame] = useState<FitGamePresenter<TCoord> | null>(null);
    const [waiting, setWaiting] = useState<Waiting>('starting');

    useEffect(() => {
      if (levelId === null) return;
      let active = true;
      setGame(null);
      setWaiting('starting');
      void loadLevel(levelId)
        .catch(() => undefined)
        .then((level) => {
          if (!active) return;
          if (level === undefined) {
            setWaiting('unavailable');
            return;
          }
          try {
            setGame(start(level));
          } catch (error) {
            // A level that cannot start (an invalid spec, a bug) must not leave
            // the screen on "Starting" forever: say it and log why.
            console.error('The Hexa Fit level could not start', error);
            setWaiting('unavailable');
          }
        });
      return () => {
        active = false;
      };
    }, [levelId]);

    if (game === null || levelId === null) {
      const waitMessage =
        levelId === null
          ? t.fit.chooseLevel
          : waiting === 'unavailable'
            ? t.fit.levelUnavailable
            : t.fit.starting;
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
            center={<ArcillaGameTitle gameId={GAME_ID} title="FIT" />}
            right={
              <ArcillaIconButton
                icon="settings"
                label={t.navigation.settings}
                onPress={() => navigation.navigate('Settings')}
              />
            }
          />
          <View style={styles.waitingWrap}>
            <View style={styles.waitingCard}>
              <Text accessibilityLiveRegion="polite" style={styles.waitingText}>
                {waitMessage}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View style={styles.frame}>
        <FitGameView
          key={game.levelId}
          navigation={navigation}
          piecePalette={piecePalette}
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

function FitGameView<TCoord extends ICoord>({
  navigation,
  piecePalette,
  game,
  createProjection,
  onRestart,
}: FitGameViewProps<TCoord>) {
  const t = useMessages();
  const copy = arcillaCopy(useLanguage());
  const theme = arcillaVariantTheme(GAME_ID);
  const insets = useSafeAreaInsets();
  const { boardMotionStyle, triggerPlace, triggerReject } =
    useBoardFeedbackMotion();
  const pieceColor = (id: PieceId) => paletteColor(piecePalette, id);
  const reducedMotion = usePrefersReducedMotion();
  const [landing, setLanding] = useState<{ id: PieceId } | null>(null);
  const landingY = useSharedValue(0);
  const [view, setView] = useState(() => game.view);
  const landingStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: landingY.value }],
  }));
  useEffect(() => {
    if (landing === null) return;
    const timer = setTimeout(() => setLanding(null), 240);
    return () => clearTimeout(timer);
  }, [landing]);
  const [result, setResult] = useState<FinishGameOutput | null>(null);
  const showResult = useGameResultOverlay();
  useFocusEffect(
    useCallback(() => {
      if (result !== null && landing === null) {
        showResult({
          gameId: GAME_ID,
          // A proper name, never translated: Retry reuses it as the title.
          variantName: 'Hexa Fit',
          levelId: game.levelId,
          result,
        });
      }
    }, [game.levelId, landing, showResult, result]),
  );
  const [selected, setSelected] = useState<PieceId | null>(null);
  const [draggedPiece, setDraggedPiece] = useState<PieceId | null>(null);
  const [preview, setPreview] = useState<FitPreview<TCoord> | null>(null);
  const previewKey = useRef<string | null>(null);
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
  const [message, setMessage] = useLocalizedText((m) => m.fit.instructions);
  const unit = createProjection({ x: 0, y: 0 }, 1);
  const figure = extentOf(
    view.board.map(({ coord }) => unit.centerOf(coord)),
    PORTRAIT_LAYOUT.cellMargin,
  );
  const selectedPlacement = view.placed.find(({ id }) => id === selected);
  function clearDrag() {
    previewKey.current = null;
    setPreview(null);
    setDraggedPiece(null);
  }

  function run(
    action: () => FitMoveRejectionReason | null | void,
    keepSelection = false,
    placement?: PieceId,
    returnOrigin?: BoardPoint,
  ) {
    const reason = action();
    if (reason) {
      setPreview(null);
      if (returnOrigin) returnTo(returnOrigin, clearDrag);
      else clearDrag();
      triggerReject();
      setMessage((m) => game.rejectionMessage(reason, m));
      return;
    }
    clearDrag();
    triggerPlace(placement !== undefined);
    if (placement !== undefined && !reducedMotion) {
      setLanding({ id: placement });
      landingY.value = -7;
      landingY.value = withTiming(0, {
        duration: 155,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      setLanding(null);
    }
    setView(game.view);
    if (!keepSelection) setSelected(null);
    setMessage((m) =>
      keepSelection ? m.common.chooseCell : m.fit.instructions,
    );
    const finish = game.finishIfOver();
    if (finish !== null) {
      void finish
        .then((outcome) => {
          if (outcome.kind === 'left') {
            setMessage((m) => m.fit.resultNotLoaded);
            return;
          }
          setResult(outcome.value);
        })
        .catch(() => setMessage((m) => m.fit.resultNotLoaded));
    }
  }

  function select(id: PieceId | null) {
    setSelected(id);
    setMessage((m) => (id === null ? m.fit.instructions : m.common.chooseCell));
  }

  function pointFrom(origin: BoardPoint, delta: BoardPoint): BoardPoint {
    return { x: origin.x + delta.x, y: origin.y + delta.y };
  }

  function dragTo(
    { projection, trayTop }: FitLayout<TCoord>,
    id: PieceId,
    origin: BoardPoint,
    delta: BoardPoint,
  ) {
    const point = pointFrom(origin, delta);
    if (point.y >= trayTop) {
      if (previewKey.current !== null) {
        previewKey.current = null;
        setPreview(null);
      }
      return;
    }
    const anchor = projection.coordAt(point);
    const key = anchor.key();
    if (previewKey.current === key) return;
    previewKey.current = key;
    setPreview(game.preview(id, anchor));
  }

  function drop(
    { projection, trayTop, bottom, edge }: FitLayout<TCoord>,
    id: PieceId,
    origin: BoardPoint,
    delta: BoardPoint,
    fromBoard: boolean,
  ) {
    const point = pointFrom(origin, delta);
    if (point.y >= trayTop) {
      if (fromBoard && point.y <= bottom && point.x >= 0 && point.x <= edge) {
        run(() => game.remove(id));
      } else {
        returnTo(origin, clearDrag);
      }
      return;
    }
    run(() => game.place(id, projection.coordAt(point)), false, id, origin);
  }

  const highlighted = new Set(preview?.cells.map((cell) => cell.key()));
  const previewColor = preview?.valid
    ? ARCILLA_COLORS.previewValid
    : ARCILLA_COLORS.previewInvalid;

  function tileCellForPiece(
    corners: readonly BoardPoint[],
    id: PieceId,
    emphasized = false,
  ): SkiaPolygonCell {
    const swatch = arcillaTileAt(id);
    return {
      corners,
      color: pieceColor(id),
      kind: 'tile',
      cutback: ARCILLA_GEOMETRY.cornerCutback,
      highlightColor: emphasized ? ARCILLA_COLORS.goldStar : swatch.highlight,
      sideColor: swatch.side,
      markColor: swatch.mark,
      symbol: swatch.symbol,
      edgeColor: emphasized ? ARCILLA_COLORS.goldStar : undefined,
    };
  }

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
        center={<ArcillaGameTitle gameId={GAME_ID} title="FIT" />}
        right={
          <GameHeaderActions controls={game.controls} navigation={navigation} />
        }
      />
      <View style={styles.hudRow}>
        <ArcillaStatPill
          icon="⬢"
          caption={copy.left}
          value={`${view.tray.length}/${game.pieceCount}`}
          style={styles.hudPill}
        />
        <FitClockPill game={game} caption={copy.time} style={styles.hudPill} />
        <ArcillaStatPill
          icon="◆"
          caption={copy.moves}
          value={String(view.moveCount)}
          accentColor={theme.primaryPillStart}
          style={styles.hudPill}
        />
      </View>
      <Animated.View style={[styles.boardShell, boardMotionStyle]}>
        <BoardArea
          extent={{
            ...figure,
            width: Math.max(figure.width, FIT_TRAY.minWidth),
            height: figure.height + FIT_TRAY.height,
          }}
        >
          {(
            { cellSize: size, contentWidth: edge, height },
            availableHeight,
          ) => {
            const spareHeight = availableHeight - height;
            const boardTop = Math.round(spareHeight * 0.65);
            const trayTop = figure.height * size + spareHeight;
            const slotWidth = edge / game.pieceCount;

            const layout: FitLayout<TCoord> = {
              projection: createProjection(
                {
                  x: edge / 2 - figure.center.x * size,
                  y: boardTop + originFor(figure, size).y,
                },
                size,
              ),
              trayTop,
              bottom: availableHeight,
              edge,
            };
            const { projection } = layout;
            const board = view.board.map(({ coord, pieceId }) => {
              const center = projection.centerOf(coord);
              const placement = view.placed.find(({ id }) => id === pieceId);
              const origin = placement
                ? projection.centerOf(placement.anchor)
                : center;
              return { coord, pieceId, center, origin };
            });
            const tray = view.tray.map(({ id, cells, baseCells, rotation }) => {
              const vertices = baseCells.flatMap((cell) =>
                unit.cornersOf(cell, ARCILLA_GEOMETRY.tileScale),
              );
              const footprint = fitTrayFootprint(
                baseCells.map((cell) => unit.centerOf(cell)),
                vertices,
                ARCILLA_GEOMETRY.tileScale *
                  (ARCILLA_GEOMETRY.tileSideDepth + 0.045),
              );
              const pivot = {
                x: edge / 2 + (slotWidth * (id + 0.5) - edge / 2) * 0.92,
                y: trayTop + size * FIT_TRAY.pieceCenterY,
              };
              const radius = Math.min(
                slotWidth * 0.46 - 5,
                pivot.y - trayTop - 7,
                availableHeight - pivot.y - 7,
              );
              const pieceSize = Math.min(
                size * 0.69,
                Math.max(1, radius) / footprint.radius,
              );
              const baseProjection = createProjection(
                {
                  x: pivot.x - footprint.center.x * pieceSize,
                  y: pivot.y - footprint.center.y * pieceSize,
                },
                pieceSize,
              );
              const angle = (rotation * Math.PI) / 3;
              const cos = Math.cos(angle);
              const sin = Math.sin(angle);
              const center = {
                x:
                  pivot.x -
                  (footprint.center.x * cos - footprint.center.y * sin) *
                    pieceSize,
                y:
                  pivot.y -
                  (footprint.center.x * sin + footprint.center.y * cos) *
                    pieceSize,
              };
              return {
                id,
                center,
                cells,
                baseCells,
                rotation,
                pivot,
                baseProjection,
                pieceSize,
              };
            });
            const canvasCells: SkiaPolygonCell[] = [];
            let trayDragScale = 1;
            const floatingCells: SkiaPolygonCell[] = [];
            const landingCells: SkiaPolygonCell[] = [];
            const addFloatingCell = (
              id: PieceId,
              point: BoardPoint,
              origin: BoardPoint,
              cellProjection: IBoardProjection<TCoord>,
            ) => {
              floatingCells.push(
                tileCellForPiece(
                  cellProjection.cornersAt(
                    { x: point.x - origin.x, y: point.y - origin.y },
                    ARCILLA_GEOMETRY.tileScale,
                  ),
                  id,
                  true,
                ),
              );
            };
            for (const { coord, pieceId, center, origin } of board) {
              const dragging =
                pieceId !== undefined && pieceId === draggedPiece;
              if (dragging) {
                addFloatingCell(pieceId, center, origin, projection);
              }
              const isLanding =
                pieceId !== undefined && pieceId === landing?.id && !dragging;
              if (isLanding) {
                landingCells.push(
                  tileCellForPiece(
                    projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
                    pieceId,
                    true,
                  ),
                );
              }
              if (highlighted.has(coord.key())) {
                canvasCells.push({
                  corners: projection.cornersOf(
                    coord,
                    ARCILLA_GEOMETRY.tileScale,
                  ),
                  color: previewColor,
                  kind: 'flat',
                  cutback: ARCILLA_GEOMETRY.cornerCutback,
                });
              } else if (pieceId === undefined || dragging || isLanding) {
                canvasCells.push({
                  corners: projection.cornersOf(
                    coord,
                    ARCILLA_GEOMETRY.cellScale,
                  ),
                  color: ARCILLA_COLORS.cellInsetMiddle,
                  kind: 'recess',
                  cutback: ARCILLA_GEOMETRY.cornerCutback,
                  rimColor: ARCILLA_COLORS.cellRim,
                  edgeColor: ARCILLA_COLORS.cellEdge,
                });
              } else {
                canvasCells.push(
                  tileCellForPiece(
                    projection.cornersOf(coord, ARCILLA_GEOMETRY.tileScale),
                    pieceId,
                    pieceId === selected,
                  ),
                );
              }
            }
            const rotatingTrayPieces: RotatingTrayPiece[] = [];
            for (const {
              id,
              center,
              cells,
              baseCells,
              rotation,
              pivot,
              baseProjection,
              pieceSize,
            } of tray) {
              if (id === draggedPiece) {
                trayDragScale = pieceSize / size;
                const flightProjection = createProjection(center, size);
                for (const cell of cells) {
                  addFloatingCell(
                    id,
                    flightProjection.centerOf(cell),
                    center,
                    flightProjection,
                  );
                }
              } else {
                rotatingTrayPieces.push({
                  id,
                  center: pivot,
                  rotation,
                  reducedMotion,
                  cells: baseCells.map((cell) =>
                    tileCellForPiece(
                      baseProjection.cornersOf(
                        cell,
                        ARCILLA_GEOMETRY.tileScale,
                      ),
                      id,
                      id === selected,
                    ),
                  ),
                });
              }
            }
            return (
              <View style={{ width: edge, height: availableHeight }}>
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
                  height={availableHeight}
                  cells={canvasCells}
                  rotatingTrayPieces={rotatingTrayPieces}
                  floatingCells={floatingCells}
                  dragX={visualX}
                  dragY={visualY}
                  dragRotation={rotation}
                  dragLift={lift}
                  dragProgress={pickup}
                  dragStartScale={trayDragScale}
                />
                {landingCells.length > 0 && (
                  <Animated.View
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, landingStyle]}
                  >
                    <SkiaPolygonCanvas
                      width={edge}
                      height={availableHeight}
                      cells={landingCells}
                    />
                  </Animated.View>
                )}
                {board.map(({ coord, pieceId, center, origin }) => (
                  <FitPieceTarget
                    key={coord.key()}
                    label={t.common.cell(coord.key())}
                    hint={
                      pieceId === undefined
                        ? t.fit.empty
                        : t.common.piece(pieceId + 1)
                    }
                    selected={pieceId !== undefined && pieceId === selected}
                    style={{
                      position: 'absolute',
                      left: center.x - size * 0.82,
                      top: center.y - size * 0.85,
                      width: size * 1.64,
                      height: size * 1.7,
                    }}
                    onPress={() => {
                      if (selected !== null)
                        run(() => game.place(selected, coord), false, selected);
                      else if (pieceId !== undefined) select(pieceId);
                    }}
                    dragOrigin={origin}
                    dragX={dragX}
                    dragY={dragY}
                    startPickup={startPickup}
                    finishPickup={finishPickup}
                    onDragStart={() => {
                      playPlacementHaptics('grab');
                      cancelReturn();
                      if (pieceId !== undefined) setDraggedPiece(pieceId);
                    }}
                    onDrag={
                      pieceId === undefined
                        ? undefined
                        : (delta) => dragTo(layout, pieceId, origin, delta)
                    }
                    onDrop={
                      pieceId === undefined
                        ? undefined
                        : (delta) => drop(layout, pieceId, origin, delta, true)
                    }
                    onCancel={() => {
                      if (draggedPiece === pieceId) returnTo(origin, clearDrag);
                    }}
                  />
                ))}
                {tray.map(({ id, center }) => (
                  <FitPieceTarget
                    key={id}
                    label={t.common.piece(id + 1)}
                    selected={selected === id}
                    style={[
                      styles.slot,
                      {
                        left: id * slotWidth + 4,
                        top: trayTop + size * FIT_TRAY.slotTop,
                        width: slotWidth - 8,
                        height: size * FIT_TRAY.slotHeight,
                      },
                    ]}
                    onPress={() => {
                      if (selected === id) run(() => game.rotate(id), true);
                      else select(id);
                    }}
                    dragOrigin={center}
                    dragX={dragX}
                    dragY={dragY}
                    startPickup={startPickup}
                    finishPickup={finishPickup}
                    onDragStart={() => {
                      playPlacementHaptics('grab');
                      cancelReturn();
                      setDraggedPiece(id);
                    }}
                    onDrag={(delta) => dragTo(layout, id, center, delta)}
                    onDrop={(delta) => drop(layout, id, center, delta, false)}
                    onCancel={() => {
                      if (draggedPiece === id) returnTo(center, clearDrag);
                    }}
                  />
                ))}
              </View>
            );
          }}
        </BoardArea>
      </Animated.View>
      <View style={styles.actions}>
        <Action
          label={t.fit.rotate}
          icon="↻"
          disabled={selected === null}
          primary
          onPress={() => {
            if (selected !== null) run(() => game.rotate(selected), true);
          }}
        />
        <Action
          label={t.fit.remove}
          icon="−"
          disabled={selectedPlacement === undefined}
          onPress={() => {
            if (selectedPlacement !== undefined)
              run(() => game.remove(selectedPlacement.id));
          }}
        />
        <Action
          label={t.common.cancel}
          icon="×"
          disabled={selected === null}
          onPress={() => select(null)}
        />
        <Action
          label={t.common.undo}
          icon="↶"
          disabled={!view.canUndo}
          onPress={() => run(() => game.undo())}
        />
        <Action
          label={t.common.redo}
          icon="↷"
          disabled={!view.canRedo}
          onPress={() => run(() => game.redo())}
        />
      </View>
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

function FitClockPill<TCoord extends ICoord>({
  game,
  caption,
  style,
}: {
  readonly game: FitGamePresenter<TCoord>;
  readonly caption: string;
  readonly style?: { readonly flex: number };
}) {
  const t = useMessages();
  const [seconds, setSeconds] = useState(() =>
    Math.floor(game.durationMs / 1000),
  );
  useEffect(() => {
    const interval = setInterval(
      () => setSeconds(Math.floor(game.durationMs / 1000)),
      250,
    );
    return () => clearInterval(interval);
  }, [game]);
  const minutes = Math.floor(seconds / 60);
  const remainder = String(seconds % 60).padStart(2, '0');
  return (
    <View
      accessible
      accessibilityLabel={t.fit.time(minutes, remainder)}
      style={style}
    >
      <ArcillaStatPill
        icon="⏱"
        caption={caption}
        value={`${minutes}:${remainder}`}
      />
    </View>
  );
}

function Action({
  label,
  icon,
  disabled,
  primary = false,
  onPress,
}: {
  readonly label: string;
  readonly icon: string;
  readonly disabled: boolean;
  readonly primary?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <ArcillaPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.action,
        primary && styles.actionPrimary,
        disabled && styles.disabled,
      ]}
    >
      <Text
        accessible={false}
        style={[styles.actionIcon, primary && styles.actionPrimaryLabel]}
      >
        {icon}
      </Text>
      <Text
        numberOfLines={1}
        style={[styles.actionLabel, primary && styles.actionPrimaryLabel]}
      >
        {label}
      </Text>
    </ArcillaPressable>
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
    gap: 8,
    paddingHorizontal: 14,
    marginBottom: 4,
    width: '100%',
    maxWidth: 440,
  },
  hudPill: { flex: 1 },
  boardShell: {
    flex: 1,
    width: '100%',
  },
  slot: { position: 'absolute' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 5,
    marginVertical: 5,
    paddingHorizontal: 8,
  },
  action: {
    minHeight: ARCILLA_GEOMETRY.minimumTouchTarget,
    minWidth: ARCILLA_GEOMETRY.minimumTouchTarget,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 4,
    backgroundColor: ARCILLA_COLORS.controlFaceTop,
    borderColor: ARCILLA_COLORS.controlEdge,
    borderWidth: 1.5,
    borderBottomWidth: 3.5,
    borderRadius: 14,
  },
  actionPrimary: {
    backgroundColor: ARCILLA_COLORS.primaryPillStart,
    borderColor: ARCILLA_COLORS.cardDarkClayBorder,
  },
  disabled: { opacity: 0.43 },
  actionIcon: {
    color: ARCILLA_COLORS.contentPrimary,
    fontSize: 19,
    lineHeight: 20,
    fontWeight: '900',
  },
  actionLabel: {
    color: ARCILLA_COLORS.contentPrimary,
    fontWeight: '700',
    fontSize: 11,
  },
  actionPrimaryLabel: { color: ARCILLA_COLORS.contentInverse },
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
