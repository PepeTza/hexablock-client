---
name: add-variant
description: Add a game variant to HexaBlock Suite without modifying the generic engine, following docs/EXTENSIBILITY.md. Use when building any of the four variants, Hexa Quest, or rehearsing "add a fifth variant" for the defence.
---

# Add a variant

The rule of [`docs/EXTENSIBILITY.md`](../../../docs/EXTENSIBILITY.md) §1:

> A new variant supplies its own types, rules, factory and presentation.
> The engine, the use cases and the other variants are not modified.

The exact list of new and touched files, checked by rehearsal, is
`EXTENSIBILITY.md` §3; this skill follows it.

## 1. Plan it (gate 1)

Fill the mapping table of `EXTENSIBILITY.md` §5 (Hexa Quest) for the new variant: for each
extension point, say whether it is **new** or **reused** and which class.
List the files you will create and confirm the list of files you will **not**
touch.

## 2. Domain — `src/domain/variants/<variant>/`

| Extension point | Required |
|---|---|
| Cell type `TCell` | Yes (or reuse a colour `string`, `ColorStack`, `Tile`, `PieceId`) |
| Move `TMove` | Yes (or reuse an existing move) |
| State `TState extends GameState` (`SourcedState<TSource>` if it draws during a move) | Yes |
| Rules `extends BaseGameRules<TCell, TCoord, TMove, TState, TResolution>`, or `SourcedGameRules<…, TSource>` if it draws pieces or randomness during a move | Yes |
| Scoring `IScoringPolicy<TResolution>` | Only if no existing policy fits |
| Progress `IProgressModel` | Only if no existing model fits |
| Piece source `IPieceSource<TPiece>` | Only if no existing source fits |
| Undo (`CommandHistory` passed to `GameEngine.start`) | Optional |
| Levels (`LevelSpec` + `ILevelValidator`) | Only if level-based (see `design-level`) |
| Start function (board, history, `GameEngine.start`) | Yes |
| Factory `IVariantFactory<TMove, TState>` | Yes |

The rules implement the Template Method steps: `validate`, `apply`, `resolve`,
`evaluateEnd` (with `SourcedGameRules`, `resolveWith` instead of `resolve`).
Rules and scoring policies keep no memory between moves: everything that
changes (tray, streak, source) goes in the state. Never keep a piece or random
source as a field of the rules. Name every pattern in the class doc comment
(`/** Strategy: ... */`).

## 3. Presentation — `src/adapters/presentation/<variant>/` and the screen

- `<Variant>GamePresenter<TCoord>`: receives the typed engine from the
  variant's start function (never a cast: casts are banned, `AGENTS.md`
  §3), turns gestures into moves and builds a read-only view model. Read
  the `MoveResult` of `applyMove` (`kind`, `reason`, `points`,
  `pendingOutcome`) instead of guessing from `status`.
- `src/frameworks/ui/screens/<Variant>GameScreen.tsx`: a Humble View of the
  presenter. It exports a screen factory (`<variant>GameScreen({ start,
  createProjection, ... })`) that receives the variant's start function and
  returns a `GameScreen`, so the typed presenter stays in the closure. Reuse
  `HexCell`, `HexBoardProjection` and `resolveHexSwipeDirection` when they
  fit.
- Layout (RNF-07, D-30): draw the board inside `<BoardArea extent={...}>`,
  which measures the space the header and controls leave and calls its
  render prop with the fitted cell size (`fitBoard`), only once something
  fits. Give the extent in cell units (`extentOf` of the cell centres, plus
  the tray if it shares the area), never pixels or the window's size; keep
  the status message at `PORTRAIT_LAYOUT.status` so it never moves the
  board. Leave `PORTRAIT_LAYOUT.topInset` above the header for the
  pause button (`GamePauseLayer`, D-29).
- Menu demo (optional, D-31): a `DemoScript` (seed + moves the engine
  accepts) in `<variant>-demo-script.ts` next to the presenter and an
  `ICellRenderer<TCell>` (`board/cell-renderer.ts`) exported by the screen
  file, with the colours its board uses (`BOARD_COLORS` for empty cells); register `demo: () => new DemoReplay(start, script,
  renderer, unit)` in the `appVariants` entry. The composition-root test
  replays every registered demo, so a move the engine rejects fails it.
- The input mapper (`IInputMapper`) is planned, not built
  (`EXTENSIBILITY.md` §2).

## 4. Register — the only changes outside the variant's files

`EXTENSIBILITY.md` §3, "Existing files touched":

- `src/frameworks/composition-root.ts`: one entry in `appVariants`, the
  factory and its game screen (registered together in
  `VariantFactoryRegistry` and `GameScreenRegistry`).
- `src/adapters/presentation/main-menu/menu-variants.ts`: one entry.
- Level-based: `bundledLevels` and `levelValidator` in the same
  `appVariants` entry. Seeded: the screen's `loadSeed` calls
  `loadFixedSeed(factory)` (or `loadFixedSeed(factory, levelId)`); where the
  seed is set follows `usesSeed` and `usesLevels` (`SeedScope`).
- With a seed set from the admin panel: one entry in
  `admin/src/seed-variants.ts`.

## 5. Check

- [ ] `git diff --stat main` shows only new files and the touched files of
      `EXTENSIBILITY.md` §3.
- [ ] Lint passes: the variant imports nothing from another variant.
- [ ] No **new** `if` or `switch` on `gameId`.
- [ ] One test file per new behaviour, coverage at 80 % or more
      (`aaa-test` skill).
- [ ] `EXTENSIBILITY.md` still describes the steps accurately; update it in
      the same PR if not.
