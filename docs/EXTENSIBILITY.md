# Extensibility

How to add a fifth variant (and other extensions) to HexaBlock Suite
**without modifying the engine**. This is the guide behind requirement RNF-01
and user story HU10.

Related: [`architecture.md`](./architecture.md) (layers, patterns),
[`domain-model.md`](./domain-model.md) (domain entities) and the class diagram in
[`diagrams/`](./diagrams).

## 1. The rule

A new variant supplies its own types, rules, factory and presentation.
Register its game ID and wire it in the composition root and menu. The
shared engine and game use cases keep their existing contracts.

The engine calls abstractions supplied by the variant. For example, Fit and
Lines share the turn sequence and substitute their own validation, resolution
and end checks. The sections below distinguish extension points implemented
in the engine from the planned app presentation wiring.

**What is true today** (checked by the rehearsal of §4 on 2026-12-02, after
#241): for a variant without levels and without a seed set from the admin
panel, the domain, the application layer and the existing screens need **no
change at all**; the variant, playable on screen, is new files plus **one
registration entry** in the composition root (its factory and its game
screen) and **one menu entry**. A level-based variant puts its bundled
levels and its level validator in that same entry, and a seeded one needs
nothing more: where its seed is set (nowhere, per game or per level) is
derived from its factory's `usesSeed` and `usesLevels` (#242); a seeded
variant is also listed once in the admin panel, to offer its seed
settings. These level and seed claims are checked by the tests of #242 (a
level-based fifth variant registered in the composition-root tests, a new
variant in the panel tests), not yet by a §4 rehearsal. §3 lists every file,
new and touched.

## 2. Extension points

What a new variant **must** provide, and what it **can reuse**.

### Domain (layer 1)

| Extension point | Required | Can reuse |
|---|---|---|
| Cell type (`TCell`) | Yes | A colour `string` (Lines), `ColorStack`, `Tile`, `PieceId` if they fit |
| Move (`TMove`) | Yes | `PlacePieceMove`, `PlaceStackMove`, `SlideMove`, `FitMove` |
| State (`TState extends GameState`, or `SourcedState<TSource>` if it draws during a move) | Yes | — |
| Rules (`BaseGameRules`, or `SourcedGameRules` for seeded sources) | Yes | — |
| Scoring (`IScoringPolicy<TResolution>`) | No | Any existing policy |
| Progress (`IProgressModel`) | Yes, through the factory | Models such as `FitProgressModel` when their semantics match |
| Piece source (`IPieceSource<TPiece>`) | No | `RandomPieceSource`, `FixedPieceSource` |
| Undo policy | Optional | `CommandHistory`, `ApplyMoveCommand` |
| Levels (`LevelSpec` + `ILevelValidator`) | Only if level-based | `LevelBuilder`, `LevelDefinition` |
| Factory (`IVariantFactory<TMove, TState>`) | Yes | — |

### Interface adapters (layer 3)

What exists today, per variant:

| Extension point | Required | Can reuse |
|---|---|---|
| Game presenter (`<Variant>GamePresenter<TCoord>`): receives the typed engine from its own start function, turns gestures into moves and builds a read-only view model; finishing calls the shared `FinishGame` service | Yes | The shape of `MergeGamePresenter` or `LinesGamePresenter` |
| Board projection (`IBoardProjection<TCoord>`, `BoardProjectionFactory`): maps coordinates to viewport centres and polygon vertices, and screen points back to coordinates | No | `HexBoardProjection` for hexagons |
| Gesture helpers | No | `resolveHexSwipeDirection` (Merge), `previewLinesPlacement` (Lines) |
| Menu entry (`MenuVariantEntry`: `gameId`, `name`, `progressKind`, `showStars`) | Yes | — |

The concrete move type never leaves the variant: its presenter receives the
engine returned by its own start function, and its game screen keeps that
presenter in a closure (below), so the generic code keeps the erased
`IGameSession` and a plain `GameScreen`, with no cast.

**Menu demo (optional, #118, D-31):** a `DemoScript<TMove>` (a seed and a
fixed list of moves, next to the presenter) and a cell renderer
(`ICellRenderer<TCell>`: colour and label of a cell, implemented in the
game screen file with its own colours). The composition root wraps them in
a `DemoReplay` on the variant's real engine; the main menu plays it on the
variant's card. Without one, the card keeps its placeholder. The port lives
in `src/adapters/presentation/board/cell-renderer.ts`; colours every board
shares are in `src/frameworks/ui/theme/board-colors.ts`.

**Planned, not built:** an input mapper (`IInputMapper<TMove>`), which with
the cell renderer would let a variant reuse a shared board screen. Today
each variant brings its whole game screen instead.

### Frameworks (layer 4)

| Extension point | Required | Can reuse |
|---|---|---|
| Game screen (`<Variant>GameScreen.tsx`), a Humble View of its presenter. The file exports a **screen factory** (`linesGameScreen(...)`) that receives the variant's own start function (and its seed loader and board projection, if it uses them) and returns a `GameScreen` | Yes | `SkiaPolygonCanvas`, `ColorStackCell`; the board layout (`BoardArea`, `fitBoard`, `PORTRAIT_LAYOUT`, D-30) and the pause menu (`GamePauseLayer`, D-29) |
| Game screen registration (`GameScreenRegistry`, `src/frameworks/ui/navigation/`): the `Variant` route renders the screen registered for its `gameId`, or "coming soon" | Filled by the composition root | — |

### Registration (layer 4, composition root)

`GameId` is an open `string`, so there is no list of game IDs to extend.
Add one entry to `appVariants` in the composition root: the domain factory
and the game screen, which the composition root registers together under
the factory's `gameId` (`VariantFactoryRegistry` and `GameScreenRegistry`),
so a variant can never have one without the other:

```ts
{
  factory: questFactory,
  screen: questGameScreen({
    start: () => new QuestGamePresenter(startQuestGame(), finishGame, Date.now),
    createProjection: createBoardProjection,
  }),
},
```

`finishGame`, `createBoardProjection` and `loadFixedSeed` come from the
`VariantWiring` that `appVariants` receives. A level-based variant adds
`bundledLevels` (the levels shipped with the app, RN-38) and
`levelValidator` (checks its downloaded levels, D-16) to the same entry; a
seeded one passes `loadSeed: () => loadFixedSeed(questFactory)` (or
`(levelId) => loadFixedSeed(questFactory, levelId)` with levels) to its
screen factory. Then add its menu entry (§3).
A test of the composition root fails if a registered variant has no menu
entry or a menu entry has no registered variant. If the variant
syncs with the server, coordinate support for its ID in the API and
persistence layer as a separate contract change: today the server answers
`400` to an unknown `gameId`, so its scores and progress are dropped and
logged, never retried forever, and the game keeps working offline. The
engine and the use cases need no change, but the server does: `GameId` is a
PostgreSQL enum, so the new ID needs a database migration
(`ALTER TYPE "game_id" ADD VALUE`, backend
[`data-model.md` §3](https://github.com/PepeTza/hexablock-backend/blob/main/docs/data-model.md#3-enumerations), backend #23).

## 3. Step by step: the files

Checked by the rehearsal of §4. Paths are from the repository root;
`<variant>` is the folder name (for example `hexa-quest`).

### New files

| Layer | File | Content |
|---|---|---|
| Domain | `src/domain/variants/<variant>/*.ts` | Cell, move, state, rules (`BaseGameRules` or `SourcedGameRules`), scoring policy, the start function that builds the board and calls `GameEngine.start`, the progress model and the factory (`IVariantFactory`). It may import anything in `src/domain/` except another variant, which lint forbids |
| Domain (levels) | `src/domain/variants/<variant>/<variant>-level-validator.ts` | Only if level-based: an `ILevelValidator` for its levels (D-16, CU-15 A2) |
| Adapters | `src/adapters/presentation/<variant>/<variant>-game-presenter.ts` | The game presenter and its view model |
| Frameworks | `src/frameworks/ui/screens/<Variant>GameScreen.tsx` | The game screen factory (`<variant>GameScreen(...)`, §2) and, with a menu demo, its `<variant>CellRenderer` (`ICellRenderer<TCell>`) |
| Adapters (optional) | `src/adapters/presentation/<variant>/<variant>-demo-script.ts` | Only with a menu demo: its `DemoScript` (a seed and moves the engine accepts, D-31) |
| Tests | `test/domain/variants/<variant>/*.test.ts`, `test/adapters/presentation/<variant>/*.test.ts` | Session tests through `GameEngine` and presenter tests (`aaa-test` skill); an Object Mother and Testing API in `test/builders/<topic>/` (`test/builders/README.md`) |
| Data | Level JSON files | Only if level-based (`design-level` skill) |

### Existing files touched (one line or one block each)

| File | Change | Why it cannot be avoided today |
|---|---|---|
| `src/frameworks/composition-root.ts` | One entry in `appVariants`: the factory and the game screen built with its start function (§2), and optionally its `demo` (`DemoReplay` of its script and cell renderer, D-31) | The composition root is the only place that creates objects (DIP) |
| `src/adapters/presentation/main-menu/menu-variants.ts` | One `MenuVariantEntry` | Configuration: the menu, the leaderboard and the progress pull read this list |

**Level-based variants** put their bundled levels (`bundledLevels`) and
their level validator (`levelValidator`) in their `appVariants` entry; no
other file changes. Without a validator their downloaded levels are
rejected and logged, never stored unchecked.

**Variants with a seed configured from the admin panel also touch:**

| File | Change |
|---|---|
| `admin/src/seed-variants.ts` | One `PANEL_VARIANTS` entry (`gameId`, `name`, `usesSeed`, `usesLevels`), so the panel lists its seed settings, per game or per level. It must say what the factory says: the panel cannot import the app's composition root (D-19) and the app's Jest ignores `admin/` (D-18), so no test compares them yet |

The app needs nothing more: the seed settings use cases, the HTTP adapters
and `LoadFixedSeedUseCase` follow the variant's `SeedScope`, derived from
`usesSeed` and `usesLevels` (D-28), or the shape of the server's answer.

### Existing files left untouched

- The whole engine: `src/domain/engine/**` (board, geometry, `GameEngine`,
  rules templates, history, random, scoring contracts).
- The other variants: `src/domain/variants/hexa-{lines,fit,sort,merge}/**`
  and their presenters and screens.
- Progress and content: `src/domain/progress/**`, `src/domain/content/**`.
- The whole application layer: `src/application/**` (every use case,
  aspect and port: starting, finishing, saving, syncing, scores,
  leaderboard, seed settings).
- Storage and HTTP adapters: `src/adapters/persistence/**`,
  `src/adapters/http/**`, `src/adapters/queue/**`.
- Navigation (`RootNavigator.tsx`, `routes.ts`, `GameScreenRegistry`), the
  `Variant` route (`VariantScreen.tsx`), the other game screens, the main
  menu, result, level selection, leaderboard and account screens: they read
  the menu list, the screen registry and the generic result.

### Existing tests

No existing test changes: adding a variant must not break any test (a test
that fails only because a variant was added is a false positive). Tests
build their own variant lists instead of asserting the app's
`MENU_VARIANTS`.

### Checklist

- [ ] `git diff --stat main` shows only the new files, the touched files of
      the tables above that apply to the variant.
- [ ] Every existing test still passes without being edited.
- [ ] Lint passes: the variant imports nothing from another variant.
- [ ] No **new** `if` or `switch` on `gameId`.
- [ ] One test file per new behaviour, coverage at 80 % or more.
- [ ] This guide still matches; update it in the same PR if not.

## 4. Rehearsal

How to rehearse "add a fifth variant" for the defence, and what each
rehearsal found. Work in a throwaway branch (`rehearsal/<date>`) or
worktree; it is never merged.

1. Create a tiny variant in `src/domain/variants/<variant>/` with the
   pieces of §2 (it can be one file).
2. Register it and add its menu entry (§3).
3. Run `npm run typecheck`, `npm run lint` and `npm test`; write down every
   file you had to touch and every test that failed.
4. If the result differs from §3, update this guide in a pull request.

| Date | Who | Variant | Result |
|---|---|---|---|
| 2026-12-01 | Claude Code, dry run for #64 | `hexa-paint`: tap a cell to paint it, win when all are painted; one domain file (`Paint` cell, `PaintMove`, rules on `BaseGameRules`, scoring, `startPaintGame`, progress model, factory) | Type-check and lint passed with no change to the engine or the application layer. Registering it took one line in the composition root and one menu entry. Two main-menu presenter tests failed because they asserted the real menu list. Not wired to a screen: that needs the `AppServices` field and the screen branch of §3 |
| 2026-12-02 | Claude Code, after rewriting those two tests (#64) | `hexa-paint` again | Type-check and lint passed and all 654 tests passed with no test edited; only the composition root and `menu-variants.ts` changed |
| 2026-12-02 | Claude Code, after the game screen registry (#241) | `hexa-paint` again, now playable: the domain file, a `PaintGamePresenter` and a `PaintGameScreen.tsx` exporting `paintGameScreen(...)` | Type-check, lint, the Android bundle and all 713 tests passed with no test edited; only the composition root (one `appVariants` entry) and `menu-variants.ts` changed. Removing the menu entry made the composition-root test of #241 fail, as intended |
| 2026-12-11 | | | |
| 2026-12-12 | | | |

## 5. Worked example: Hexa Quest

A small turn-based RPG on a hex map, designed to show that the engine
supports a game unlike the four required variants. It is a **design example**
and an **optional extra**: it is implemented only if the four required
variants are finished and polished.

### The game

- The board is a map (a free-form figure, as in Hexa Fit).
- The player controls a hero, one hex. Other hexes are enemies, items and
  walls.
- The player moves the hero one step in one of the 6 directions.
- Moving onto another entity triggers an **interaction**, modelled as a merge:
  hero + potion = healed hero; hero + enemy = combat, the winner remains.
- After the hero moves, enemies take their turn.
- **Victory:** the hero reaches the exit. **Defeat:** the hero's health
  reaches 0.
- Levels (maps) are data, like Fit and Sort levels, with stars by score.

### Mapping to the engine

| Piece | Hexa Quest | New or reused |
|---|---|---|
| Board | Map as a free-form `BoardShape` | Reused |
| `TCell` | `Entity` (hero, enemy, item, wall) | **New** |
| `TMove` | `SlideMove` (one direction) | **Reused** from Merge |
| Interaction | A Quest interaction policy for combat and items | **New**, using the same Strategy idea |
| `TState` | `QuestState extends GameState`: hero health, turn, `levelId` | **New** |
| Rules | `HexaQuestRules extends BaseGameRules<Entity, HexCoord, SlideMove, QuestState, QuestTurn>` | **New** |
| Enemy spawns | A seeded source injected into Quest rules | Reuses `SourcedGameRules` and `SeededRandom` |
| Scoring | `QuestScoringPolicy` (e.g. turns, health left, enemies defeated) | **New** |
| Progress | A Quest progress model | Reuses the `IProgressModel` contract |
| Levels | `QuestLevelSpec` + `QuestLevelValidator` (the exit is reachable) | **New**, built with the existing `LevelBuilder` |
| Undo | `new CommandHistory({ allowancePerMove: 0, allowRedo: false })` | Reuses the engine's history |
| Presenter | `QuestGamePresenter<TCoord>`: swipes to `SlideMove`, view model of the map | **New** |
| Input | `resolveHexSwipeDirection` | Reused from Merge |
| Screen | `QuestGameScreen.tsx`, projection vertices drawn with `SkiaPolygonCanvas` | **New**, reusing the polygon canvas |
| Factory | `HexaQuestFactory implements IVariantFactory<SlideMove, QuestState>` | **New** |

### How the Template Method steps fit

| Step | Hexa Quest |
|---|---|
| `validate` | The target cell is inside the map and is not a wall |
| `apply` | Move the hero one step |
| `resolve` | Resolve the interaction, then the enemies' turn |
| `evaluateEnd` | Victory at the exit; defeat at 0 health |

### Files

**New** (domain in `src/domain/variants/hexa-quest/`):

| File | Content |
|---|---|
| `entity.ts` | `Entity` and its kinds |
| `quest-state.ts` | `QuestState extends GameState` |
| `hexa-quest-rules.ts` | `HexaQuestRules` |
| `quest-scoring-policy.ts` | `QuestScoringPolicy` |
| `quest-game.ts` | `startQuestGame`: map board, history, `GameEngine.start` |
| `quest-level-validator.ts` | `QuestLevelValidator` (the exit is reachable) |
| `hexa-quest-factory.ts` | `HexaQuestFactory` and its progress model |
| `src/adapters/presentation/hexa-quest/quest-game-presenter.ts` | `QuestGamePresenter` |
| `src/frameworks/ui/screens/QuestGameScreen.tsx` | The screen |
| Tests | Session tests through `GameEngine`, presenter tests |
| Level files | The maps, as JSON |

**Integration:** the touched files of §3, including those for a level-based variant. The engine, board, geometry,
history and generic use cases are reused.

### Ideas to explore

- **No backtracking:** forbid moves that go back towards where the hero came
  from. It can be a rule inside `validate`, or a reusable rules decorator
  (see §6) applicable to any variant with directional moves.
- **Escalating difficulty:** challenges get harder as the hero advances, e.g.
  stronger enemies by distance or by turn, generated from the seed so runs
  stay reproducible.

## 6. Other planned extensions

| Extension | How | What is not touched |
|---|---|---|
| Time-limit mode, boosters or score multipliers for any variant | A **rules decorator**: a class that implements `IGameRules`, wraps another rules object and adds behaviour (e.g. `TimeLimitRulesDecorator`, `BonusMultiplierDecorator`). Decorators can be stacked | The engine and the decorated variant |
| A new piece shape | A new entry in the piece catalog (data) | All code |
| Another 2D cell shape or 3D grid (e.g. squares or cubes) | New `ICoord` + `IBoardGeometry<TCoord>` implementations, plus an `IBoardProjection` adapter in presentation (plus `IPlanarRotation` for a 2D grid that rotates pieces; a 3D grid that needs rotation gets its own interface with an axis) | `Board`, `BoardShape`, `GameEngine`, and rules that keep coordinates opaque |
| Another scoring or progress model | A new `IScoringPolicy` / `IProgressModel`, selected by the factory | The engine and the use cases |
| A different board size for an endless variant (Merge) | `boardRadius` in `MergeGameOptions`; the default lives in one named constant (`DEFAULT_MERGE_BOARD_RADIUS`). It is a value of the server configuration (backend #47): edited from the admin panel, downloaded with the content refresh and cached locally for offline play, like the seed config; `startMergeWith` passes the cached radius when a game starts (#348). Another game with a server board size only joins `BOARD_CONFIG_GAMES`. The server derives its plausibility limits from the same value, not a fixed cell count | Merge rules, the engine, `BoardShape` |
| Another database | See the backend [`data-model.md` §8](https://github.com/PepeTza/hexablock-backend/blob/main/docs/data-model.md) | Domain and use cases |

## 7. Extensibility diagram

The dashed Hexa Quest box illustrates the domain and presentation extension
points from §2: a variant brings a presenter and a game screen factory, and
the composition root registers the screen in `GameScreenRegistry` next to
the domain factory (§2, §3). The finer cell renderer and input mapper of §2
are planned, not drawn.
See the [diagram index](./diagrams/README.md) for the editable Mermaid source.

![Four variants share the generic engine. Hexa Quest shows the extension points and the two registrations, the domain factory and the game screen, made together in the composition root.](./diagrams/client-extensibility.svg)
