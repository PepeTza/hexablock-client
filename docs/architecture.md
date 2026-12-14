# Architecture

Technology, layers, generic engine, patterns, SOLID, AOP, persistence and the
architectural decisions of HexaBlock Suite. This document lives only in the
client repository; the backend links to it instead of keeping a copy.

The domain entities and value objects are described in [`domain-model.md`](./domain-model.md).

## 1. Technology

Hard criterion of the statement: the language must support generics with
constraints.

| Part | Choice |
|---|---|
| Client | React Native + TypeScript with Expo (managed workflow; `expo prebuild` for the APK); rendering and drag with Skia and Reanimated; navigation with React Navigation |
| Admin panel | React + TypeScript with Vite; SVG hex grid; imports `src/domain` and `src/application` through the `@domain` and `@application` aliases (D-19); hosted on GitHub Pages |
| Backend | Node.js + TypeScript with NestJS; OpenAPI/Swagger; hosted on Render |
| Database | PostgreSQL managed on Supabase (used only as a database) |
| Web build (iOS) | The same client on `react-native-web`, played in Safari on iOS; Skia draws on CanvasKit (WebAssembly) (D-24); hosted on AWS, a private S3 bucket behind CloudFront ([`web-hosting.md`](./web-hosting.md), D-33) |
| Client local storage | SQLite (`expo-sqlite`) behind `IProgressRepository` and `IPendingScoreStore` (D-06); on the web, `expo-sqlite`'s WebAssembly build (D-33) |
| Client session storage | `expo-secure-store` (Android Keystore) behind `IAuthSessionStore`, for the account JWT only (#62); `localStorage` on the web (D-33) |
| Client random ids | `expo-crypto` (`randomUUID`) behind `IIdGenerator`, for the `sessionId` of each score (#75) |
| Client audio | `expo-audio` behind `IAudioPlayer`, for looping music and sound effects (RF-18, #65) |
| CI/CD | GitHub Actions |

TypeScript is the course language and lets both repositories share one
language; its constrained generics (`T extends IMergeable<T>`) are checked at
compile time and erased at runtime. Flutter and Godot with C# were evaluated
(see §8). Rendering and drag performance with Skia is validated by the
Skia spike of iteration I0 (#11).

In the backend, Supabase is only the database: the REST API, JWT
authentication, roles and aspects belong to NestJS, because the statement
requires our own API. Supabase access sits behind repository ports
(Adapter). Tests use an in-memory database or a disposable PostgreSQL
container, never Supabase; Supabase keys live in environment variables,
outside the repository (RNF-10).

## 2. Clean Architecture

Four concentric layers; **dependencies only point inwards**.

| Layer | Content | Rule |
|---|---|---|
| 1. Entities / Domain | `ICoord`, `HexCoord`, `Board<TCell, TCoord>`, `Piece`, `GameEngine<...>`, `IGameRules`, `IPieceSource<TPiece>`, `IScoringPolicy<TResolution>`, `IProgressModel`, the rules of each variant, domain events | No external dependencies. The whole engine lives here. |
| 2. Use cases | One generic class per use case of [`use-cases.md`](./use-cases.md) (CU-01 to CU-18, e.g. `StartGameUseCase`, `ApplyMoveUseCase`, `FinishGameUseCase`), implementing `CommandService<TCommand, TResult>` / `AsyncCommandService<TCommand, TResult>` returning `Either<Error, TResult>`, plus the `<<aspect>>` decorators (`LoggingCommandServiceDecorator`, `ExceptionHandlingCommandServiceDecorator`) and ports listed below | Depend only on their own interfaces. No use cases duplicated per game. |
| 3. Interface adapters | Presenters / view models / controllers, `IBoardProjection` (`TCoord` ↔ screen), repositories implementing the ports, entity ↔ DTO mappers, per-variant state serialisation | Translate between domain and frameworks. |
| 4. Frameworks & drivers | UI / rendering, local database, HTTP client, audio, remote database (PostgreSQL on Supabase) and the REST backend as an external service | Replaceable without touching inner layers. |

### Ports

The interfaces the use cases depend on (DIP). Every port named in a use case
or in the domain model is listed here; a new port is added here first.

| Port | Repo | Named in | Used by |
|---|---|---|---|
| `IProgressRepository` | client (local SQLite, D-06, #40; remote with #74), backend | §2, `domain-model.md` | CU-07, CU-08, CU-12 |
| `ILevelRepository` | client, backend | §2, `domain-model.md` | Client: CU-01, CU-08, CU-15. Backend: only which level ids exist, for CU-12, CU-13, CU-14 and CU-18 (publishing goes through `ILevelCatalog`). In the client it is generic in the type of its levels (`TLevel`, `ILevelSummary` by default), so `StartGameUseCase` gets whole `LevelDefinition`s, spec included, to start a Hexa Sort level (#89) |
| `ISeedConfigRepository` | client (the SQLite copy of the last download, #91) | `domain-model.md` | CU-01, CU-15, CU-18 |
| `ILevelStore` | client (local SQLite, D-06, #91) | CU-15 | CU-15 (downloaded levels, only appended, RN-37, RN-38); level selection reads them through `CombinedLevelRepository` with the bundled ones |
| `ILevelCatalogApi` | client | CU-15 | CU-15 (`GET /levels/{gameId}?after=`; returns raw JSON that the use case builds and validates, D-16, #91) |
| `ISeedConfigApi` | client | CU-15 | CU-15 (`GET /seed-config/{gameId}`, the whole configuration of a variant; split from `ISeedConfigRepository` by ISP, #91) |
| `ISeedConfigStore` | client (local SQLite, D-06, #91) | CU-15 | CU-15 (replaces the stored configuration of a variant) |
| `IAdminSeedConfigRepository` | client (`admin/`) | §2 | CU-18 (admin panel seed configuration read/save) |
| `IBoardConfigApi` | client | CU-15 | CU-15 (`GET /board-config/{gameId}`, the board radius of each game in `BOARD_CONFIG_GAMES`; split from `IBoardConfigStore` by ISP, #348) |
| `IBoardConfigStore` | client (local SQLite `settings` table, D-06, #348) | CU-15 | CU-15 (caches the downloaded radius); CU-01 (`LoadBoardRadiusUseCase` reads it when a Hexa Merge game starts; nothing cached or a failing store gives the default board) |
| `IAdminBoardConfigRepository` | client (`admin/`) | §2 | Admin panel board size read/save (`PUT /board-config/{gameId}` with the admin's token, #348) |
| `ILevelPublisher` | client (`admin/`) | CU-17 | CU-17 (`POST /levels/{gameId}` with the admin's token; `CreateLevelUseCase` runs the game's validator first, so an invalid level never reaches the server, D-16, #93) |
| `ILeaderboardRepository` | client (future offline cache, CU-14 A2), backend | `domain-model.md` | Client: CU-13, CU-14. Backend: CU-14 (CU-13 updates the leaderboard through `IScoreRepository`) |
| `ILeaderboardApi` | client | CU-14 | CU-14 (`GET /leaderboard/{gameId}?levelId=`; translates to the application shape, #85) |
| `IAuthService` | client | §2 | CU-11 (app and admin panel log in) |
| `IAccountRegistration` | client | §2 | CU-10 (only the app creates accounts; split from `IAuthService` by ISP, #62) |
| `IAuthSessionStore` | client (secure storage in the app, memory in the panel) | §2 | CU-10, CU-11 (keeps the account session between launches, #62) |
| `ISessionProvider` | client | CU-07 | CU-07 and the security aspect (RN-35); implemented by the secure-store session adapter, where an expired session is no session (CU-11 A5, #62) |
| `IScoreSubmissionQueue` | client | CU-07 | CU-07, CU-13 (outbox: stores the score, then starts sending it; split from progress sync by ISP, #75) |
| `IProgressSyncQueue` | client | CU-07 | CU-07, CU-12 (outbox: queues the variant for the account, then starts the sync, #74) |
| `IPendingProgressSyncStore` | client (local SQLite, D-06, #74) | CU-12 | CU-12 (variants waiting to be synced, one entry per account and variant) |
| `IProgressApi` | client | CU-12 | CU-11, CU-12 (`PUT /progress/{gameId}` and `GET /progress`; translates to the contract's shape, #74) |
| `IDelay` | client | §6 | The waits of the retry aspect, so tests never wait (#74) |
| `IPendingScoreStore` | client (local SQLite, D-06, #40) | CU-13 | CU-13 (scores not sent yet, each with its `sessionId` and `userId`, #75) |
| `IAccountLocalData` | client (the SQLite score and progress sync outboxes and the progress repository, #231) | CU-11 | CU-11 log out (RN-42): each store of account data counts what is still unsent and erases the account's data; a new kind of account data (HU34) is one more store in the list |
| `IDeviceLanguage` | client (`expo-localization`, #66) | CU-09 | CU-09 A1 (the phone's preferred languages, RN-41) |
| `IAppActivity` | client (React Native `AppState`, #95) | CU-06 | CU-06 step 1 and A3 (the app goes to the background or comes back; `PauseOnBackgroundUseCase` pauses the game on screen, RN-07) |
| `ILanguageSettingStore` | client (local SQLite `settings` table, #66) | CU-09 | CU-09 (the language the player chose; never synced, RN-41) |
| `IAudioSettingsStore` | client (local SQLite `settings` table, #65) | CU-09 | CU-09 (sound effects and music toggles; never synced, RN-41) |
| `IAudioPlayer` | client (`expo-audio`, #65) | CU-09 | CU-09, CU-02, CU-07 (applies mute/music state and plays sound-effect cues, RF-18) |
| `IScoreApi` | client | CU-13 | CU-13 (`POST /scores`, #75) |
| `IIdGenerator` | client (`expo-crypto`) | CU-13 | CU-13 (`sessionId` of each queued score, #75) |
| `IEventBus` | client | CU-07 | CU-02, CU-06, CU-07, CU-09, CU-10, CU-11 (Observer); `InMemoryEventBus` in the app, where the composition root subscribes (`SessionStarted` sends the account's queued scores, #75) |
| `ILogger` | client (the backend logs in `frameworks/http`, with no port) | `implementation-plan.md` §4 | Logging aspect (RNF-04) |
| `ISeedGenerator` | client | CU-01, RN-05 | `StartGameUseCase` (injectable random seeds) |
| `IUserRepository` | backend | `domain-model.md` | CU-10, CU-11 |
| `IScoreRepository` | backend | CU-13 | CU-13 (`SubmitScoreUseCase`: stores the submission and updates the leaderboard) |
| `ILevelCatalog` | backend | CU-15, CU-17 | CU-15, CU-17 (`ListLevelsUseCase`, `PublishLevelUseCase`: published levels in order) |
| `ISeedConfigStore` (backend) | backend; not the client's `ISeedConfigStore` above | `domain-model.md` | CU-15, CU-18 (`GetSeedConfigUseCase` reads and `ConfigureSeedUseCase` writes the seed configuration of a variant) |
| `IDatabaseProbe` | backend | `GET /health` | `CheckHealthUseCase` (whether the database answers, backend #15) |
| `IPasswordHasher`, `ITokenService`, `IClock` | client (`IClock`), backend | `implementation-plan.md` §4 | CU-10, CU-11, CU-13, logging duration (RNF-04); on the client `IClock` is declared in the domain (`src/domain/engine/time/clock.ts`, #95) for the game time of `PlayClock` (RN-07), and the application's `ports/logger.ts` re-exports it, so there is one clock port |

## 3. Generic engine

- **`Board<TCell, TCoord extends ICoord>`**: instantiated with `Color`,
  `PieceId`, `ColorStack` or `Tile`. On hexagons the variants write
  **`HexBoard<TCell>`**, the statement's name, an alias for
  `Board<TCell, HexCoord>`.
- **No default coordinate type (DIP):** the generic engine (`engine/geometry/`,
  `engine/board/` and the rest of `engine/`) never imports a concrete
  geometry. The hexagonal one (`HexCoord`, `HexGeometry`, `HexBoard`) lives in
  `engine/hex/` and depends on the generic engine, never the reverse. A lint
  rule enforces it (test files are exempt, as they use the hexagonal geometry
  as an example).
- **`IBoardGeometry<TCoord extends ICoord>`**: geometry injected into
  the board by composition (Strategy): `origin`, neighbourhood and axes.
  Planar geometries also implement **`IPlanarRotation<TCoord>`**
  (`rotationSteps`, `rotate(coord, steps, centre?)`), used by pieces and
  variants that rotate (ISP).
  Today `HexGeometry` with `HexCoord`; changing to another 2D cell shape (e.g.
  squares) or a 3D grid (e.g. `CubeCoord` + `CubeGeometry`) means adding a new
  `ICoord` and `IBoardGeometry<TCoord>` implementation (plus an `IBoardProjection`
  adapter in layer 3) without touching `Board` or the rules (RNF-14). A 3D
  grid does not implement `IPlanarRotation`; if it needs rotation, it gets its
  own interface with the axis as a parameter.
- **Pieces (`engine/pieces/`)**: `PieceShape<TCoord>` is one shape of the
  catalog, with cells relative to its centre (the origin); `Piece<TCoord>` is
  a shape in a rotation, immutable, and gives the board cells it would cover
  with `cellsAt(anchor)` (turn with `IPlanarRotation`, then move with
  `IBoardGeometry.translate`). `PieceCatalog<TCoord>` loads the shapes from
  data and rejects repeated ids, oversized shapes and shapes that are another
  one turned. The hexagonal data and its loader live in `engine/hex/` (D-07).
  Whether a piece fits on the board (RN-02) is decided by the variant rules.
- **`IGameRules<TCell, TCoord, TMove, TState, TEvent extends DomainEvent = DomainEvent, TReason extends string = string>`**:
  `play(board, state, move)` returns a `MoveOutcome<TState, TEvent, TReason>`: rejected
  with a reason, or applied with the new state, its points, the variant's typed
  events and the outcome if the game ended. Variants extend
  **`BaseGameRules<TCell, TCoord, TMove, TState, TResolution, TEvent extends DomainEvent = DomainEvent, TReason extends string = string>`**,
  whose `play` is the Template Method: `validate` → `apply` → `resolve` → score →
  `evaluateEnd` (`engine/game/`). The optional `TEvent` parameter (client #188)
  preserves a variant's event types through `MoveOutcome` and `preview(move)` so
  presentation code reads variant event data without runtime subtype checks or
  casts.
- **`GameEngine<TCell, TCoord, TMove, TState, TEvent extends DomainEvent = DomainEvent, TReason extends string = string>`**
  (`engine/game/`): the game session. It plays
  each move on a copy of the board (`Board.clone`, Prototype) and keeps the
  copy only when the move is applied, so a rejected move or an error changes
  nothing. Its session state (`PlayingState`, `ResolvingState`, `PausedState`,
  `FinishedState`, D-22) decides what each action does. `applyMove` returns a
  `MoveResult` (rejected with its reason, or applied with its points and the
  pending outcome), so the UI never guesses what happened (CU-02). Listeners
  receive a `SessionEvent<TMove, TEvent, TReason>` (Observer), the union of
  engine events and the variant events from `IGameRules`. Both `subscribe`
  and `onListenerError` preserve this union (#233). Events are
  queued while the session state works and delivered after it, so after a
  move the session is already `resolving` (RN-06), and a listener that throws
  does not stop the others (`onListenerError`, #113). `preview(move)` answers
  CU-03 without changing the game. It does not know the variant.
  The game presenters apply, undo, redo and pause through the use cases
  (`ApplyMoveUseCase`, `UndoMoveUseCase`, `RedoMoveUseCase`, `PauseGameUseCase`),
  never through the engine (D-36); `resolutionDone()` stays outside CU-02, as
  the UI's "resolution animation finished" signal. All four presenters leave
  the session `resolving` after an applied move. Each screen calls
  `resolutionDone()` when its resolution animation ends (at once with reduced
  motion) and then checks the end of the game. Input and undo are ignored while
  the session is resolving (RN-06, #88, #309), and Merge no longer queues a
  swipe made during the animation.
- **`IScoringPolicy<TResolution>`** (`engine/scoring/`): `pointsFor(resolution)`,
  where the resolution is what happened in the move as the rules describe it
  (for example cells placed, lines cleared and streak in Hexa Lines). It is
  injected into the rules, so the engine never sees the resolution type.
- **`IRandomSource` and `SeededRandom`** (`engine/random/`): injectable,
  seedable randomness (Strategy, RF-05, RN-05) implemented with `mulberry32`.
  Exposes `next`, `nextInt`, `pick`, `pickWeighted` and `clone` (Prototype),
  so undo (RN-31) and move previews (CU-03) can restore or fork the generator
  without leaking its internal state.
- **`IPieceSource<TPiece>`** (`engine/pieces/`): interchangeable source of
  pieces, stacks or tiles (Strategy, RF-04) with `next`, `draw`, `hasNext`
  and `clone` (Prototype). Ships with `FixedPieceSource<TPiece>` (finite,
  ordered lists such as Hexa Fit levels) and `RandomPieceSource<TPiece>`
  (uniform or weighted draws backed by `IRandomSource`); variants with custom
  generation (Hexa Lines rotated spawns, Hexa Sort stacks) implement the same
  interface.
- **`Snapshot<T extends IPrototype<T>>` and `SourcedGameRules<..., TEvent extends DomainEvent = DomainEvent>`**
  (`engine/state/`, `engine/game/`, #111): keep sources inside the atomicity
  of a move. A variant that draws pieces or randomness during a move keeps
  its source in the state as a `Snapshot` (Memento), which can only fork new
  copies, so a saved state never advances. `SourcedGameRules` fills the
  `resolve` step: it forks the snapshot, hands the working copy to the
  variant's `resolveWith` and always stores the advanced snapshot. Previews
  (CU-03), rejected moves, errors and going back to an older state (undo,
  RN-16, RN-31) therefore never change the pieces a seed deals (RN-05).
  `IPrototype<T>` names the `clone()` contract that `IPieceSource` and
  `IRandomSource` follow. Hexa Fit draws nothing during a move and extends
  `BaseGameRules` directly.
- **`CommandHistory`, `ApplyMoveCommand`, `ICommand` and `IUndoableSession`**
  (`engine/commands/`, #58): Command pattern for generic undo and redo across
  any variant (RF-07). `ApplyMoveCommand` keeps isolated clones of the board
  before and after the move together with the immutable `TState` (and any
  `Snapshot<TSource>` inside it). `CommandHistory` separates stack memory
  (`maxDepth`) from the undo allowance (`allowancePerMove` and `grantUndo`),
  so baseline limits (0 in Lines/Sort, 1 without redo in Merge, unlimited with
  redo in Fit) are configuration and an in-game booster Decorator can unlock
  extra undos mid-game without touching the engine or the variants.
- **`IVariantFactory` and `VariantFactoryRegistry`** (`engine/game/`): Abstract
  Factory contract producing a variant's `IGameSession` (`GameEngine`) and
  `IProgressModel`, registered by open `GameId` (`string`) so adding a fifth
  variant touches neither the engine nor the use cases (OCP, RNF-01). The
  registry erases the move type (`IGameSession`); `applyMove` is a
  function-typed property, which TypeScript checks contravariantly, so the
  type is never recovered from the registry: the variant's presenter
  receives the typed engine from its own start function in the composition
  root, and its game screen keeps the presenter in a closure (D-27), with no
  cast.
- **`IProgressModel` and `PlayerProgress`** (`domain/progress/`): Strategy
  evaluating finished games (high score, level stars, unlocks) plus
  `mergeProgress` keeping the best of each (RN-36).
- **Type constraints** (justified in the README): e.g.
  `TCell extends IMergeable<TCell>` for Merge and `TState extends GameState`
  for every variant. Undo needs no type constraint: it depends on the
  `CommandHistory` a variant is built with (`disabled()` by default,
  `unlimited()` in Fit, an undo allowance in Merge; RF-07).
- **ISP:** the undo and redo use cases depend only on `IUndoableSession`,
  not on the whole engine; sources expose only `clone()` through
  `IPrototype<T>`.
- **Common state:** every variant state extends `GameState` (score and move
  count), an immutable plain object, and the engine requires it with the
  constraint `TState extends GameState`. The status is the engine's session
  state (D-22) and the seed belongs to the engine, since both concern the
  whole game; the duration is measured by `PlayClock`, an Observer of the
  session's events that stops while paused (RN-07, D-29). Move count and
  duration let the server validate scores (RN-39). Rules and scoring
  policies keep no memory between moves: the tray, a streak or the position
  of a source go in the state (a source as a `Snapshot`).

## 4. Design patterns

| Pattern | Where it applies |
|---|---|
| Strategy (required) | Interchangeable resolution rules, scoring, piece source, progress model and level validator; board geometry |
| Abstract Factory (required) | `LinesVariantFactory`, `FitVariantFactory`, `SortVariantFactory`, `MergeVariantFactory` (behind `IVariantFactory`) create rules, source, scoring and board shape |
| Static factory method | `LevelBuilder.fromData` validates a Fit or Sort level's JSON and returns an immutable level in one call (ADR-07); despite its name it is not a step-by-step Builder |
| Prototype | Cloning pieces, boards and states for rotation, preview and undo; forking piece and random sources (`IPrototype<T>`) |
| Memento | `Snapshot<T>`: a frozen point of a piece or random source kept in the game state, which can only fork copies (#111) |
| Singleton / single-scope DI | One `IAudioPlayer` (`ExpoAudioPlayer`) and one account session, built once in the composition root |
| Decorator | The basis of AOP on use cases (logging, security, retries, cache). Rules decorators (time limit, boosters) are a planned extension point (see [`EXTENSIBILITY.md`](./EXTENSIBILITY.md)) |
| Adapter | Wrapping database, network and audio |
| Observer | Domain events to the presenters and analytics; `GameSessionFrame.onFinished` tells the screen the end of a game (D-39) |
| Command | Each move as a command for undo/redo |
| State | `PlayingState`, `ResolvingState`, `PausedState`, `FinishedState`: the session states inside `GameEngine`, each deciding which actions it allows (D-22). The menu is navigation, not a game state |
| Template Method | Turn skeleton: validate, apply, resolve, evaluate |

A pattern is kept only if the team can justify it; any pattern dropped during
implementation is removed from this table in the same PR.

## 5. SOLID

- **SRP:** `HexGeometry`, `HexaLinesRules`, `BoardRenderer`,
  `ProgressRepository` are separate.
- **OCP:** a new variant = new classes + `IGameRules`; the engine does not
  change.
- **LSP:** `HexaSortRules` and `HexaMergeRules` are interchangeable wherever
  `IGameRules` is expected.
- **ISP:** small interfaces (`IUndoableSession`, `IPrototype<T>`, `IMergeable<T>`).
- **DIP:** use cases depend on `IProgressRepository` and `IPieceSource`.

## 6. AOP without libraries

Decorators (`<<aspect>>`, Mark Seemann, *Dependency Injection Principles,
Practices, and Patterns*, Ch. 10) wrap `CommandService<TCommand, TResult>`
and `AsyncCommandService<TCommand, TResult>` returning
`Either<Error, TResult>`, so one aspect applies uniformly to the four
variants without runtime type casting (`as`) or throwing exceptions across the
UI boundary:

- **Logging (`LoggingCommandServiceDecorator`, `AsyncLoggingCommandServiceDecorator`):**
  logs name, duration and outcome (`info` on `Right`, `error` with `left.message`
  on `Left` or unexpected failure) for every use case except CU-03.
  - Input and output are logged only through an allowlist
    (`describe: { input?, output? }`) supplied in the composition root when
    each command service is wrapped. Without it, only the name, duration and
    error message are logged.
  - A denylist of key names was rejected (it only protects the names someone
    remembered).
  - Error messages must never contain user data (passwords, tokens,
    usernames), because the message is always logged (decision 22).
- **Exception handling (`ExceptionHandlingCommandServiceDecorator`, `AsyncExceptionHandlingCommandServiceDecorator`):**
  catches unexpected rejections/throws from infrastructure ports and turns them
  into `Either.left(new UnexpectedError(error))`: the message is
  `String(error)` and the original value stays in `cause`, so nothing thrown
  is inspected with `instanceof` (#172).
- **Retries (`AsyncRetryCommandServiceDecorator`):** runs the use case again
  while an injected condition asks for it, waiting longer each time through
  the `IDelay` port (statement 3.5, CU-12 A1). The waits are data: the
  progress sync retries after 2, 4, 8, 16 and 32 s while the server cannot be
  reached, then its queue waits for the next trigger (#74). The condition is
  injected, so the aspect inspects no result type.
- **One run at a time (`AsyncCoalescingCommandServiceDecorator`):** a call
  that arrives while the wrapped command runs gets that run's result and asks
  for one more pass at the end, so several triggers share one retry cycle
  instead of each starting its own (progress sync, #74).
- **Authorization (`AsyncAuthorizationCommandServiceDecorator`):** checks
  `ISessionProvider.hasActiveSession()` before running the wrapped use case
  (RN-35, #85). Without an active session it returns an injected `denied`
  result without running the inner service or inspecting `TResult`.
- **Short-lived cache (`AsyncCachingCommandServiceDecorator`):** keeps `Right`
  results accepted by an injected policy (`ttlMs`, `keyOf`, `shouldCache`)
  for a short interval (1 minute on `GetLeaderboardUseCase`, CU-14, #85) and
  exposes `clear()` for when the active session changes (`SessionStarted`).
- **Other planned aspects:** profiling of the Hexa Sort cascade.
- **Backend:** NestJS interceptors, guards and exception filters. One
  exception: body-parser errors (malformed JSON, body over the size limit)
  are translated by one Express error middleware registered right after the
  parsers, because Nest wraps them before any filter sees them and the raw
  `JSON.parse` text would reach the client (backend #50).

## 7. Persistence and sync

- Local save after each relevant move and when going to the background
  (Android lifecycle).
- Queue of pending operations; sent when there is a network; silent failure
  offline.
- Conflict resolution: the best score and the maximum stars per level win
  (RN-36).

## 8. Stack evaluation (summary)

Criteria: constrained generics; domain separated from UI; unit and UI tests;
runs on GitHub Actions; lightweight Android build; smooth touch input; VS Code
comfort; affinity with the course language (TypeScript).

| Client option | Main reason it was not chosen |
|---|---|
| Flutter (Dart) | Strong candidate; not the course language |
| Godot 4 with C# | C# export to Android is experimental in Godot 4.3 |
| Unity (C#) | Heavy editor, delicate version control (`.meta`, scenes) |
| Kotlin + Jetpack Compose | Android only; Android Studio rather than VS Code |
| **React Native + TypeScript (chosen)** | Risk: game rendering needs Skia + Reanimated and performance tuning |

| Backend option | Main reason it was not chosen |
|---|---|
| **NestJS (chosen)** | Built-in OpenAPI, DI, and interceptors that fit the required aspects |
| Express / Fastify | Manual architecture and DI |
| ASP.NET Core | Heavier tooling; different language from the client |
| FastAPI (Python) | Weaker typing and generics; an extra language |
| Firebase | Does not provide our own REST API with JWT and Swagger |

## 9. Architecture decision records (ADR)

| ID | Decision |
|---|---|
| ADR-01 | Client and backend technology (accepted 2026-11-04): React Native + TypeScript; NestJS + PostgreSQL on Supabase |
| ADR-02 | Thick client with all game logic on the device; zero touch latency |
| ADR-03 | Pure domain with no framework imports |
| ADR-04 | Deferred sync with a local queue |
| ADR-05 | Generic engine with type constraints instead of inheritance per variant |
| ADR-06 | Aspects through decorators on use cases |
| ADR-07 | Levels as data (JSON) served by the API, with a bundled copy for offline use |

## 10. Decisions (D-xx)

### Decided

| ID | Decision |
|---|---|
| D-01 | Client stack: React Native + TypeScript (ADR-01) |
| D-02 | Backend stack and database: NestJS + PostgreSQL on Supabase (ADR-01) |
| D-03 | AI tooling: Claude as the common tool; `AI-Assisted` commit footer; `AGENTS.md` and the harness |
| D-05 | Test coverage: 80 % in domain and use cases; Pact contract tests between client and backend: the client's real HTTP adapters run against Pact's mock server (`test/pact/`, `npm run test:pact`) and write the contract to `pacts/`, which the backend verifies against the real API (decision 13) |
| D-06 | Client local storage (taken 2026-11-29, #40; provisional since 2026-11-11): SQLite (`expo-sqlite`, file `hexablock.db`) behind `IProgressRepository` and `IPendingScoreStore`. Two tables for progress: `progress` (one row per variant, its high score) and `level_progress` (one row per level played); `save` replaces both in one transaction. `pending_scores` holds the score outbox and `pending_progress_syncs` the progress sync outbox (#74). Migration 2 (#74) makes `level_progress.stars` nullable: a completed level of a variant without stars (Hexa Sort) is stored as NULL, like the API contract, while the domain keeps 0 (a completed level always earns at least one star where stars exist, RN-18, RN-19). The schema is versioned with `PRAGMA user_version` (`sqlite-schema.ts`): a new requirement adds a migration. The adapters use a small `ISqlDatabase` interface, so their integration tests run on Node's built-in SQLite in memory. `ExpoSqliteDatabase` runs statements one at a time and a transaction takes one turn (`withTransactionAsync`): `expo-sqlite` lets other queries into an open transaction, and its exclusive transaction makes writes arriving meanwhile fail with "database is locked". A key-value JSON store was the alternative; changing it only touches the storage adapters |
| D-07 | Piece catalog (2026-11-11): the 15 poly-hex shapes of 1 to 4 cells plus about 6 shapes of 5 cells, kept as data. Hexa Lines gives each shape a spawn weight and may spawn a piece already rotated; the player still cannot rotate it (RN-11). Format (T12, 2026-11-20): `src/domain/engine/hex/hex-pieces.json`, one entry per shape with a stable `id` (`p<cells>-<nn>`) and its axial cells relative to the piece's centre `[0, 0]`, the cell it turns around (the cell closest to all the others). The 5-cell selection is `p5-01`, `p5-07`, `p5-16`, `p5-22`, `p5-26` and `p5-33`; [`piece-catalog.md`](./piece-catalog.md) draws every shape and the 27 alternatives. Spawn weights are not in the catalog: they belong to Hexa Lines |
| D-08 | Scoring and stars: Hexa Lines and Hexa Fit formulas decided (see "D-08 — Hexa Lines scoring" and "D-08 — Hexa Fit scoring" below; client #129, #181); server plausibility in backend `api-contracts.md` §5 (backend #43); final values of RN-29 (Merge) and RN-40 (Sort) remain pending |
| D-10 | Backend deployed online on Render (free plan), with the database on Supabase (free plan). Known limits: the service sleeps after 15 minutes idle (first request takes 30–60 s) and Supabase pauses a project after 7 days without use |
| D-11 | All documentation in English |
| D-12 | Basic server-side score validation (RN-39); the leaderboard shows the top 50 and the player's position |
| D-13 | Level creation is protected: admin role in the JWT and an admin web panel with a level editor on the hex grid; current scope: create levels and configure seeds |
| D-16 | No domain package is shared between repositories. The domain lives only in the client repo, and so does the admin panel (`admin/`), a web app that imports the level validators directly and calls the API. The backend checks the format of levels, not their solvability; the game re-validates every downloaded level (CU-15 A2). Server-side replay of games is dropped |
| D-14 | Hexa Fit keeps a per-level leaderboard, ranked by level score (RN-18); the global one ranks by the sum of scores (RN-34) |
| D-15 | The admin configures the seed mode (fixed or random) of Hexa Lines, Hexa Merge and each Hexa Sort level; the seed is shown at the end (RN-05) |
| D-17 | Client on Expo, managed workflow (2026-11-11): Skia, Reanimated and Gesture Handler are supported, the app runs on phones through Expo Go from day one, and the APK is built in GitHub Actions with `expo prebuild` and Gradle, with no external build account |
| D-18 | Admin panel with Vite + React + TypeScript (2026-11-11): the same React as the app; no server rendering is needed, so Next.js was not chosen; React Native Web was not chosen because Skia on the web is complex. The level editor draws the hex grid with SVG. **Hosting (2026-12-02, client #77; decision 15 of the plan):** static deploy to **GitHub Pages** at `https://pepetza.github.io/hexablock-client/` via `.github/workflows/deploy-panel.yml` (`VITE_BASE=/hexablock-client/`, `VITE_API_URL=https://hexablock-api.onrender.com/api/v1`), with `base` in `admin/vite.config.ts` defaulting to `/` for local dev and preview; Render `CORS_ORIGINS` allows `https://pepetza.github.io` |
| D-19 | The admin panel imports the domain and the application layer through the `@domain` and `@application` path aliases (2026-11-11, extended to `src/application` on 2026-11-18), with no shared package (D-16). The panel is a separate layer-4 web app, not part of the APK: it reuses the generic use cases (CU-11, CU-17, CU-18) and brings its own adapters for their ports (HTTP, browser storage for drafts). Lint forbids it from importing `adapters`, `frameworks` or the mobile UI packages. So the panel always builds in a browser, `src/application`, like `src/domain`, imports no external package: anything platform-specific (ids, clock, storage) goes through a port |
| D-20 | Navigation with React Navigation (2026-11-11): screens are declared in code inside `src/frameworks/ui`; Expo Router was not chosen because it derives routes from an `app/` folder outside the layers |
| D-21 | Pointy-top hexagons with axial coordinates (2026-11-11): the six directions are east, south-east, south-west, west, north-west and north-east (`HexDirection`), and rows run west to east. The renderer and the Hexa Merge swipe use the same orientation. Directions and axes are declared by each geometry, so another cell shape is a new `IBoardGeometry` in its own file |
| D-22 | State pattern limited to the game session (2026-11-18): `GameEngine` delegates `applyMove`, `undo`, `redo`, `pause`, `resume` and `resolutionDone` to one of four states, `PlayingState`, `ResolvingState` (the RN-06 lock, released by the UI with `resolutionDone` when its animation ends), `PausedState` and `FinishedState` (with `outcome` victory or defeat), and exposes the current one as a `GameStatus` value. Of the six states of the statement, `MenuState` was dropped because the menu is navigation (D-20), and `GameOverState` and `VictoryState` became one state because they allow the same actions. The rules check for the end of the game when the move is applied, so pausing during an animation goes to `PausedState` and `resume` goes straight to `PlayingState` or `FinishedState`. Undo is rejected once the game is finished. Reaching the Hexa Merge target emits `TargetReached` and the game stays in `PlayingState` (HU28). Transition table in `use-cases.md` CU-06 |
| D-23 | Application use cases via `CommandService<TCommand, TResult>` / `AsyncCommandService` returning `Either<Error, TResult>` (2026-11-23, client #147; revised 2026-11-28, #214): replaces `IUseCase` across every app and admin-panel use case (Mark Seemann, _Dependency Injection Principles, Practices, and Patterns_, Ch. 10), so domain and validation failures never throw across the UI boundary and AOP decorators (`Logging`, `ExceptionHandling`) wrap every use case with zero runtime type casts. **Revision (#214):** the third generic `TError` was dropped to match the pattern taught in class, `Either<Error, TResult>`; one interface covers commands (`TResult = void`) and queries, so there is no `QueryService`. A use case may still declare a narrower `Error` subclass in its own `execute` (e.g. `SeedSettingsError` with its `code`); callers typed with the interface see `Error`, so a screen that needs the `code` receives the concrete class or its own type |
| D-24 | Web build for iOS with Skia on the web too (2026-11-29, client #107; decision 23 of the plan): iOS players, the professor included, play the client in Safari, since a signed iOS build needs a Mac and a paid Apple Developer account; Android keeps the APK (S-02). The board is drawn with Skia on every platform: on the web Skia runs on CanvasKit (`canvaskit.wasm`, 2.9 MB gzipped), served with the site and loaded before any screen that imports Skia; files named `*.web.ts` replace their phone version only on the web. Spike measurements (the radius-4 board of #130 with a three-cell piece): about 106 FPS on Android in Expo Go (#11); 60 FPS on GNOME Web (WebKit, the engine of Safari); smooth on an Android browser; 58.5 to 60.5 FPS on Safari on an iPhone, with snapping and the return to the tray working. Rules for the web build that came out of the spike: (1) every gesture uses `react-native-gesture-handler`, not `PanResponder`, which the mobile browser takes over for scrolling (the main menu carousel does not swipe on the web today); (2) a Skia canvas clips what is drawn outside it, so it covers the whole play area or the dragged piece is drawn on a layer above; (3) `expo-sqlite` does not bundle on the web without extra setup, so the web gets its own storage adapters behind `IProgressRepository` and `IPendingScoreStore`, chosen in the composition root (replaced by D-33: the web reuses the SQLite adapters through `expo-sqlite`'s web build). Rejected: SVG on every platform and Skia on phones with SVG on the web (two renderers to keep in step, and Skia worked on the web), and no web build (no way to play on iOS). Source: React Native Skia, "Web Support" (https://github.com/Shopify/react-native-skia/blob/main/apps/docs/docs/getting-started/web.mdx) |
| D-25 | Android APK signed with the debug key of Expo's template (2026-11-30, client #39; decision 24 of the plan): `release-apk.yml` builds the APK with `expo prebuild` + Gradle on a `vX.Y.Z` tag and attaches it to the GitHub Release; the package id is `com.hexablock.suite`. No secret or account is needed, and phones install it by sideloading. Changing the package id or the signing key later forces players to uninstall the app (losing local data), and the public debug key lets anyone sign an "update", so a project keystore in a secret replaces it before any store release |
| D-26 | Own i18n with `expo-localization` and audio with `expo-audio` (2026-12-01, client #66; extended 2026-12-02, client #65; decision 16 of the plan): every text lives in a typed `Messages` catalog per language (`src/adapters/presentation/i18n/`), keyed by `Language` from `SUPPORTED_LANGUAGES` in the domain, so a new language does not compile until its catalog is complete. Presenters read the current catalog through `ITextSource` when they build a view model; screens read it with `useMessages()`. `LoadLanguageUseCase` picks the stored choice or the phone's language (RN-41, `IDeviceLanguage` on `expo-localization`); `ChangeLanguageUseCase` saves it (`ILanguageSettingStore`, SQLite `settings` table) and publishes `LanguageChanged`, which moves `LanguageTexts` and redraws the UI (Observer) without restarting. Status lines keep a message selector, not a text, so they switch too. Rejected: i18next (a dependency for two languages and a few hundred texts; its untyped keys lose the compile-time check). Move rejection codes (#240): the engine carries a generic reason type through rule outcomes, move results and rejection events. Each variant defines its own validation codes, and the session supplies codes for resolving, paused and finished. Fit and Sort presenters translate these codes through the typed catalogs, and their screens retain a message selector so visible rejections follow language changes. Lines and Merge display their existing localized move feedback. **Audio (#65):** `AudioSettings` (`soundEffectsEnabled`, `musicEnabled`, both `true` by default per CU-09 A1) stays local in SQLite `settings` (`SqliteAudioSettingsStore` behind `IAudioSettingsStore`, keys `sound_effects` and `music`, never synced per RN-41); `LoadAudioSettingsUseCase` and `UpdateAudioSettingsUseCase` coordinate `IAudioPlayer`, while `ExpoAudioPlayer` (`src/frameworks/audio/`) lazily imports `expo-audio` (safe in Node tests), loops bundled ambient music, and plays the bundled WAV cue a screen asks for. Which cue a move or the end of a game plays is decided by the presenters and carried in their results (D-39); no result asks for `victory`, so a won game is silent apart from its stars. |
| D-27 | Level ids come from the server; the first admin comes from a seed (2026-12-02, backend #36; decisions 9 and 14 of the plan; decision 9 pending confirmation by Ronald and Jesus in PR backend #93): the admin publishes every Fit and Sort level from the panel (CU-17), the server assigns its `id` UUID and `order`, and the app bundles what `GET /levels/{gameId}` returns, unchanged (`design-level` skill §4). Progress, scores and the leaderboard use that `levelId` (RN-37), and the content refresh adds levels by `order` (CU-15). The backend seed (`npm run db:seed`) creates only admins, from the hosting secrets `ADMIN_USERNAME` and `ADMIN_PASSWORD`: the first one, or another one if the name changes. It is idempotent for the same name and refuses a name that belongs to a player, because promoting it would give admin rights to whoever registered that name. Rejected: fixed UUIDs in `levels/*.json` inserted by a seed, which needs a copy of every level in the backend (`prisma/seed-data/`) kept in step with the app, and contradicts api-contracts §6, where the server assigns the `id`. Consequence: a new database gets no levels until they are published from the panel |
| D-27 | Game screens registered by `gameId` (taken 2026-12-02, client #241; approved by PepeTza): `GameScreenRegistry` (Registry, `src/frameworks/ui/navigation/`) is the presentation twin of `VariantFactoryRegistry`. Each game screen file exports a factory (`linesGameScreen({ start, loadSeed, createProjection })`) that receives the variant's own start function and returns a plain `GameScreen`, so the typed presenter stays inside the closure (no casts). The composition root lists the app's variants in `appVariants`, each with its domain factory and its screen, and registers both under the factory's `gameId`; the `Variant` route (`VariantScreen`) renders `screenFor(gameId)` or "coming soon", with no branch on `gameId`. `AppServices` exposes `gameScreens` instead of one start and one seed field per variant. A composition-root test checks that every registered variant has a menu entry and every menu entry a registered variant, without listing the variants. Rejected: the finer `ICellRenderer` / `IInputMapper` registry of `EXTENSIBILITY.md` §2 (it needs one generic board screen that the four screens do not share yet), and keeping per-variant fields (every variant edited `AppServices` and the screen chooser) Approved by PepeTza (2026-12-02), including the Jest stand-ins that let the composition-root tests load the Skia screens (`test/support/native-modules/`). |
| D-28 | Per-variant data in the variant's registration (taken 2026-12-02, client #242; approved by PepeTza): where a variant's seed is set is a `SeedScope` derived in the domain from its factory, `seedScopeOf({ usesSeed, usesLevels })`: `none` without a seed (Hexa Fit), `game` without levels (Lines, Merge), `level` for a level-based variant (Sort), which is how D-15 and CU-01 step 4 already read. `SeedGameId` and the closed `SeedTarget` union are gone (`SeedTarget` is `{ gameId, levelId? }`); `LoadSeedConfigsUseCase` and `SaveSeedConfigUseCase` receive the variants they serve and validate against their scope; the HTTP adapters (app and panel) read per-level or per-game entries from the shape of the answer (`levels` or `config`, `api-contracts.md` §7), with no branch on `gameId`. `LoadFixedSeedUseCase` looks up the fixed seed of a game or a level, so a Hexa Sort level now starts with the seed the admin fixed for it. Each `appVariants` entry carries its `bundledLevels` and `levelValidator`, replacing `DEFAULT_LEVELS` and `LEVEL_VALIDATORS`. The panel lists its variants once, in `admin/src/seed-variants.ts`, because it cannot import the app's composition root (D-19). Rejected: an explicit `seedScope` field on `IVariantFactory` (a change to a public domain interface that repeats what `usesSeed` and `usesLevels` already say) Approved by PepeTza (2026-12-02), including the change to the seed settings API, Sort levels starting with the seed fixed for them and the changed HTTP reader test; that no test compares `PANEL_VARIANTS` with the app's factories stays as known debt (`EXTENSIBILITY.md` §3). |
| D-29 | Pause, resume and background (taken 2026-12-02, client #95, T35; approved by PepeTza): the session states of D-22 do the pausing; nothing else checks the status. `PlayClock` (domain, Observer) counts the time played from the session's events (`GamePaused`, `GameResumed`, `GameOver`), reading the time through the domain port `IClock` (the composition root gives every game the monotonic `performance.now`, so changing the phone's time during a game does not change its duration; tests a `FakeClock`; both asked by PepeTza in the #95 review), so every duration sent with a score (RN-39) and the Hexa Fit clock leave out the pauses (RN-07). The app's activity enters through the `IAppActivity` port (adapter `ReactNativeAppActivity` on `AppState`, where `inactive` counts as background); `PauseOnBackgroundUseCase` pauses the game on screen and does nothing on return (CU-06 A3). Each game presenter owns a `GameSessionControls` (composition) with pause, resume and quit; `GamePauseLayer` is the one pause button and menu (resume, restart, settings, quit) for every game screen. Quitting is allowed only from pause and runs CU-07 for every variant, then goes to the menu with no result screen (CU-06 A5). The reason is `quitReason` (domain policy): `quit`, unless the last move already ended the game and the pause came while its resolution was on screen; then the game keeps that end, so a won Hexa Sort or Hexa Fit level still earns its stars and unlock. For that, `GameEngine` exposes `pendingOutcome` (read from `ResolvingState` and `PausedState`), an addition to the domain's public interface approved by PepeTza. The summaries live next to the existing ones (`summarizeFitQuit`, `summarizeSortQuit`). With a quit, the progress models of Lines and Merge keep a better score as the record, those of Fit and Sort change nothing (CU-07 A1). `PauseOnBackgroundUseCase` is wrapped in the logging and exception-handling aspects like every use case. Rejected: a `quit` transition in the engine (quitting is navigation plus CU-07, the session stays paused) and pausing from the presenters' own `AppState` listener (the application would depend on React Native) Approved by PepeTza (2026-12-02): `pendingOutcome` and `quitReason`, iOS `inactive` counted as the background, the domain `IClock` and the monotonic game clock. |
| D-30 | Portrait layout fitted to the space each screen leaves (taken 2026-12-02, client #96, HU02, RNF-07; approved by PepeTza): the app stays locked to portrait (`app.json`). Each game screen draws its board inside `BoardArea`, a `flex: 1` view between its header and its controls that measures itself (`useAvailableArea`, `onLayout`) and sizes the cells with `fitBoard` (presentation policy, `src/adapters/presentation/board/board-layout.ts`): the largest cell size at which the drawing, given in cell units (`BoardExtent`: `extentOf` of the board's cell centres plus the screen's tray, so a different board radius or Fit figure still fits), fits the area without clipping. `fitBoard` returns `null` until something fits (an area not measured yet), and `BoardArea` draws nothing then, so no projection is built with no cell size. The status message keeps two lines and a fixed height, and the Merge target notice always takes its space, so the board never jumps during a game. The layout values (gutter, widest content for tablets, cell margin, the space for the pause button, the status and label heights) are data in `PORTRAIT_LAYOUT` (`src/frameworks/ui/layout/`). Tests check a small phone, a large phone and a tablet. Rejected: subtracting a guessed height for the controls from the window (each screen had its own number and a taller header clipped the board) and a `ScrollView` around the board (it conflicts with dragging pieces) Approved by PepeTza (2026-12-02) on one condition: before the merge, someone opens the four games on a small and a large phone and confirms nothing is clipped; the layout tests cover the three screen sizes meanwhile. Hexa Fit's 38 px cell cap is dropped. |
| D-31 | Menu demos played by the real engine (taken 2026-12-02, client #118, owner's design; approved by PepeTza): each variant may register a `demo` in its `appVariants` entry: a `DemoReplay` (Adapter, `src/adapters/presentation/demo/`) that replays a `DemoScript` (a seed and a fixed list of moves, RN-05) on the variant's own `GameEngine` and shows the board through the variant's `ICellRenderer<TCell>` (a port the game screen file implements with its own colours). `MenuDemoRegistry` (Registry) gives the carousel the demo of the centred card; `VariantDemo` plays one move every 700 ms in a loop, mounted only on the centred card and keyed by the variant, so a single board animates at a time. A variant without a demo keeps the placeholder; there is no `if` on `gameId`. The demo comes from the variant's registration instead of a separate `VariantPresentationFactory` (the name in the issue), because the registration is already where each variant's presentation is listed (D-27). A rejected move restarts the demo; a composition-root test replays every registered demo to catch it. This builds the cell renderer that D-27 left out, only for the demo: the game screens keep drawing their own boards, with the same colours (`BOARD_COLORS`, each screen's palette), and Hexa Sort's demo shows the top chip's colour and the stack's height instead of the tower of chip tiles (#249), which is too small to read at menu size. The demo waits while the menu is hidden under another screen (`useIsFocused`). Rejected: recorded videos or GIFs (assets, and not the engine at work) Approved by PepeTza (2026-12-02): the demo in each variant's registration, `ICellRenderer` only for the demo, the simplified Sort demo and `BOARD_COLORS`; the Fit and Sort scripts are recorded again when #89 wires the real levels. Update (2026-12-03, #89): Sort games start from the bundled levels, and the Sort menu demo keeps its own board (`SORT_DEMO_SPEC`) and script, so it was not recorded again (D-32); the Fit script waits for the Fit levels (#84). |
| D-32 | Hexa Sort levels start from their spec (taken 2026-12-03, client #89, owner's design): `SortVariantFactory` (Abstract Factory, `src/domain/variants/hexa-sort/`) reads the level's `spec` with the Sort validator (`readLevel`) and starts its board, tray and goals; its `SortProgressModel` gives the next level by `order` among the bundled levels (`SORT_LEVELS`, the 10 files of `levels/hexa-sort`). `ILevelRepository<TLevel extends ILevelSummary = ILevelSummary>` and `CombinedLevelRepository<TLevel>` keep the type of their levels, so `LoadLevelUseCase` (Query, with the logging and exception-handling aspects) returns whole `LevelDefinition`s, spec included, bundled or downloaded, without casts. The Sort screen loads the level and its seed together and says when the level cannot be found or started. The Sort validator is registered, so downloaded Sort levels are checked before they are stored (D-16). Limits: the "next level" of a win only knows the bundled levels (a downloaded level 11 still unlocks by order, without the button); like the other game screens, Sort starts its session in the composition root instead of through `StartGameUseCase` (known debt shared by the four screens: the unlock check and the seed generator port are skipped there; updated 2026-12-13, #309: all games start through `StartGameUseCase` and `LoadLevelUseCase` was removed, D-37). Rejected: a framework-level demo factory per level (the spec is data, D-07); reading the spec in the screen (business rules stay out of the UI). |
| D-33 | Web build on one storage engine, hosted on S3 + CloudFront (taken 2026-12-07, client #230; approved by PepeTza): the web uses the same SQLite adapters as Android through `expo-sqlite`'s web build (`wa-sqlite` WebAssembly in a worker, stored in the browser's private file system), replacing rule (3) of D-24 (separate web adapters behind `IProgressRepository` and `IPendingScoreStore`): one set of adapters and tests, the same schema everywhere. It needs `SharedArrayBuffer`, so the site must be cross-origin isolated: every response carries `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. The database opens with `openDatabaseAsync`, because the web worker is not ready for the synchronous API. The account session, which `expo-secure-store` cannot keep on the web, lives in `localStorage` (`platform-key-value-storage.web.ts`), not encrypted, readable by any script on the page; the site loads no third-party scripts. `register-app.web.ts` loads CanvasKit before importing `App`, because Skia's web module reads CanvasKit when it is imported. Hosting: a private S3 bucket served by CloudFront with origin access control and a response headers policy that adds the two headers; `deploy-web.yml` publishes every merge to `main` and the CI `web` job builds the site on every pull request. The AWS Free plan of the owner's account blocks OIDC identity providers, so GitHub deploys with the access key of an IAM user allowed only to write that bucket and invalidate that distribution. The API allows the site's origin in `CORS_ORIGINS` (backend twin PR). Setup, cache rules and troubleshooting: [`web-hosting.md`](./web-hosting.md). Rejected: `localStorage` adapters per storage port (a second implementation of every repository for one platform); GitHub Pages and other hosts that cannot add the two headers; upgrading the AWS account to the paid plan for OIDC (an irreversible billing change for a student account). Source: MDN, "SharedArrayBuffer: Security requirements" (https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer#security_requirements) |
| D-34 | Read-only board view on `GameEngine` (taken 2026-12-13, client #316): `Board<TCell, TCoord>` implements `ReadonlyBoard<TCell, TCoord>` (`shape`, `geometry`, `contains`, `cellAt`, `isEmpty`, `neighbours`, `line`, `lines`, `clone`), and `GameEngine.board` exposes only `ReadonlyBoard` (ISP). Code outside the rules cannot call `place` or `remove` without taking a `clone()`, so `ApplyMoveCommand` stores and restores snapshot boards directly without defensive re-cloning. |
| D-35 | Per-variant rule defaults as bundled JSON data (taken 2026-12-13, client #322): Hexa Lines (`lines-rules.json`), Hexa Merge (`merge-rules.json`) and Hexa Sort (`sort-rules.json`) store their rule defaults in bundled JSON files validated with `isRecord` / `isIntIn` and passed by each variant factory. Hexa Lines removes `placedColor` from the domain in favour of a neutral `FILLED_CELL` marker and takes `weights` only in `LinesGameOptions`. Hexa Merge evaluates combo and large-fusion thresholds (`evaluateMergeCombo`) in the domain instead of hardcoding literals in `MergeGamePresenter`. |
| D-36 | Presenters drive the game through its use cases (taken 2026-12-13, client #309): the game presenters apply, undo and redo through `ApplyMoveUseCase`, `UndoMoveUseCase` and `RedoMoveUseCase`, injected as `CommandService`s (a `commands` object per presenter) and wrapped `Logging(ExceptionHandling(uc))` in `composition-root.ts`; the engine travels in the command, and a `Left` (unexpected exception, already logged) means the move did not happen. `resolutionDone()` stays outside CU-02: it is the UI's "resolution animation finished" signal, not a business action, so it is not logged. CU-03 Preview has no use-case class: it is a read-only simulation and, since the revision of D-23, there is no `QueryService`, so the presenter calls `engine.preview` directly. The player's pause and resume go through the new `PauseGameUseCase` (logged as `PauseGame`); `PauseOnBackgroundUseCase` still covers the app lifecycle. The menu demo (`DemoReplay`) uses `ApplyMoveUseCase` with only the exception-handling aspect, so the looping demo does not flood the log and a throwing rule restarts it. `eslint-presentation.config.js` forbids calls to `applyMove`, `undo`, `redo`, `pause` and `resume` in `src/adapters/presentation/**`. |
| D-37 | Games start through StartGameUseCase; RN-06 applied the same way in the four variants (taken 2026-12-13, client #309): `IVariantFactory<TSession, TOptions>` is generic so each variant's start keeps its typed session without casts (the registry keeps `RegisteredVariantFactory`); there is one `StartGameUseCase` per variant, wrapped `Logging(ExceptionHandling)` and logged as `StartGame` with game, level and seed. The seed is the fixed seed from the wrapped `LoadFixedSeed` service (a failure is logged and falls back) or, otherwise, `ClockSeedGenerator`. The level unlock is checked in the use case (RN-19, RN-25) and a refused start shows the unavailable card. `LoadLevelUseCase` was removed (no caller). RN-06: every presenter leaves the session `resolving`, each screen calls `resolutionDone()` when its animation ends (at once with reduced motion) and then checks the end, input and undo are ignored while resolving, and Merge's buffered swipe is dropped. |
| D-38 | Settings rules in the domain and segregated SQLite stores (taken 2026-12-13, client #319): `src/domain/settings/audio-settings.ts` owns `VOLUME_RANGE` (`{ min: 0, max: 100 }`), `DEFAULT_EFFECTS_VOLUME` (`100`), `DEFAULT_MUSIC_VOLUME` (`35`), `DEFAULT_PLACEMENT_HAPTICS_ENABLED` (`true`) and `isVolume`; `AudioSettings` requires `effectsVolume` and `musicVolume` (legacy rows missing volume keys are filled on read by `SqliteAudioSettingsStore`, while corrupt toggles or volumes throw consistently). Placement vibration moves behind `IHapticsSettingStore` + `LoadPlacementHapticsUseCase` / `UpdatePlacementHapticsUseCase` with one-time legacy key migration (`hexahub.placement-haptics`). `SqliteSettingsStore`, `SqliteAudioSettingsStore` and `SqliteHapticsSettingStore` each implement one port (ISP) over the shared `settings` table, and `SettingsViewModel` exposes `volumeRange` and `placementHapticsEnabled` so `SettingsScreen` holds no bounds or defaults. |
| D-39 | One way to tell the screen what a move did, how a game ended and what to play (taken 2026-12-13, client #310): (1) **Move results carry their events.** An applied `MoveResult<TReason, TEvent>` lists the domain events of the move (`events`), typed per variant (`LinesEvent` adds `LinesResolved` with the combo and streak of every placement; Merge emits `TileMoved` for every tile, moved or not), so a presenter reads what happened from the result instead of subscribing for one move. Each presenter returns a result the screen draws: Lines `place()` returns the combo, streak, points and new record; Merge `slide()` the travels, merged cells, combo, points and new record; Sort `place()` the cascade steps, goals and points. The high-score check (`HighScoreProgress`, `beatsHighScore`) moves from the screens to the domain and the presenters. (2) **The end of a game is an event.** `GameSessionFrame` (`src/adapters/presentation/game-session/`) is shared by the four presenters: it owns the pause controls and the play clock, hears `GameOver`, finishes the game once through `FinishGameUseCase` and tells the screen through `onFinished` (Observer), also when the game ends on resuming from pause; a late listener gets the stored result. When saving fails the screen gets the played result marked `saveFailed`, and `retryFinish` saves it again. Screens no longer ask after every move whether the game is over. (3) **Presenters decide the sounds; screens only time them.** Each result carries its cues (RF-18): Lines the landing, one rising piano note per cleared line and the record jingle; Merge the pop of a merge, the combo note and the record jingle; Sort the landing, one note per completed goal and one click per landing chip (at most 8, rising in three pitches); Fit `fit-place` for a placement or a move, `move` for a removal and nothing for a rotation. `onFinished` passes the end sound with the first result only (`defeat` for a defeat, nothing otherwise), so a retry does not play it again. The cue rules live in `game-sounds.ts`; the screens play each cue when its animation or notice shows it. The composition root no longer subscribes the audio player to `MoveApplied` or `GameFinished`, so quitting from the pause menu plays nothing. Notifications that cross layers stay `IEventBus` events; callbacks stay inside the UI. Rejected: a temporary subscription per move (it misses events emitted outside the call and leaks when a move throws), a screen polling for the end after each move and on resume (it missed the end on resume), and sounds wired from domain events in the composition root (the wiring had to inspect untyped moves to pick the Fit cue, and it could not time a cue with its animation). |
| D-40 | Hexa Fit exact-cover solver optimization and bounded cover cache (taken 2026-12-14, client #323): `solveFitFigure` (`src/domain/variants/hexa-fit/fit-solver.ts`) adapts Donald E. Knuth's *Dancing Links* / Algorithm X (`arXiv:cs/0011047`) to coordinate sets with per-piece rotational footprint deduplication, identical-piece symmetry breaking (`previousCopy` enforcing canonical placement order for repeated shapes), and Minimum Remaining Values (MRV) uncovered-cell selection with immediate zero-candidate pruning so 12-piece figures solve or fail fast. `FitLevelValidator` keeps a bounded cover cache (`MAX_CACHED_COVERS = 128`, evicting the oldest entry on overflow) that caches only non-null `solution` placements keyed by sorted figure cell keys and input-order shape IDs: `readSpec` reuses cached covers after structural validation passes while rebuilding `figure` cell order, `pieces`, and `starThresholds` freshly from input, whereas `validate` and `validateSpec` always re-solve so invalid specs or star thresholds never hit a stale cover. `composition-root.ts` wires `fitFactory.validator` so refresh and game start share the same validator cache. |
| D-41 | Hexa Sort initial board stability validation (taken 2026-12-14, client #325): `SortLevelValidator<TCoord>` receives a geometry-agnostic `neighbours(cell)` lookup and `clearAt` (wired from `sort-rules.json` via `SortVariantFactory` and `createHexSortLevelValidator(rules.clearAt)`) to verify that every initial board is settled before play starts: no entry in `initialStacks` may have `topRun() >= clearAt`, and no two neighbouring occupied cells may share the same top colour (blocked and empty cells hold no stack and are excluded). Read-only verification against `PepeTza/hexablock-backend` confirms `SortSpecV1Validator` already enforces `checkStable` for adjacent matching top colours (`api-contracts.md` §6, backend PR #137), while omitting `topRun >= clearAt` in schema v1 because `MAX_HEIGHT = 9 < DEFAULT_CLEAR_AT = 10` (if `clearAt` is lowered `<= 9` or parameterized per level later, coordinated backend validation must be added). |
| D-42 | Immutable level identity, conflict handling, and order-based progression (taken 2026-12-14, client #318, #334): Published levels keep immutable `id` identity (`RN-37`). `CombinedLevelRepository` (`withConflictLogger` wired in `composition-root.ts`) silently skips exact `(id, order)` overlaps across bundled and downloaded sources and retains the earlier source's `id` and `order` on any `id` or `order` conflict while emitting a diagnostic warning (protecting player progress keyed by `id`). `RefreshContentUseCase` validates incoming levels against stored IDs and orders and stops the download series with a diagnostic conflict reason instead of overwriting stored entries. Level progression, unlock checks, next-level replay navigation, leaderboard labels, and synced completion counts (`level-sequence.ts`: `orderedLevels`, `nextLevelAfter`, `currentLevel`, `unlockedAt`, `completedCount`) read the local `ILevelRepository` catalog ordered by `order` (tolerating gaps): `FinishGameUseCase` resolves `nextLevelId` from the catalog outside `ProgressUpdateQueue` so replay victories offer `nextLevelId` even when `unlockedLevelId` is `null`, `LoadProgressSummaryUseCase` excludes synced completions absent from the device catalog, and `currentLevel` keeps the furthest unlocked level even when earlier levels are inserted. |
| D-43 | Pure TypeScript leave guard for active and paused game navigation (taken 2026-12-14, client #343): `GameLeaveGuard<TAction>` (`src/adapters/presentation/game-session/game-leave-guard.ts`, zero React/Navigation imports) encapsulates leave/restart confirmation, pause-menu quit, CU-07 save, and `saveFailed` retry/`Leave anyway` transitions for all four variants. Once `saveFailed` occurs, `Cancel` is omitted from the confirmation prompt so a player cannot return to Pause and Resume after `FinishGameOnce` has already recorded `retrySave = true`. `GamePauseLayer` wires a single `@react-navigation/native` `usePreventRemove` hook driven by `guard.stateFor(status).isRemovalPrevented` so header back, device/browser back, gesture back, footer restart, and pause restart all confirm when `'playing'` or `'paused'` while `'finished'` games exit immediately through `ResultOverlay` (and `Settings` navigation pushes without triggering removal). If a resolving move finishes the game while an unconfirmed prompt is open, `syncStatus('finished')` clears `pendingAction` so `ResultOverlay` takes over cleanly; if `controls.isFinished` becomes `true` during `confirmQuit`, navigation is approved without treating `controls.quit() === null` as `saveFailed`. |
| — | Backend ORM: Prisma, behind the repository ports (see the backend `docs/data-model.md`) |
| — | Licence: MIT |
| — | Merge strategy: rebase and merge (see `CONTRIBUTING.md`) |

### D-07 — Hexa Lines tray

Hexa Lines supplies positive relative spawn weights by catalog shape ID.
The default weight is 1 per shape. The source draws with replacement from
six equally weighted orientations per shape, preserving the relative shape
weights. Each placement uses the rotation already stored on the piece
(RN-11).

The game starts with three pieces. Each accepted placement empties its
selected slot and the third placement deals a full replacement tray
(RN-08). The tray and its source snapshot live in the Lines state.
Previewing a refill forks the source, so only an applied move commits the
advanced sequence.

### D-08 — Hexa Lines scoring

Each accepted placement earns `cellPoints * C + linePoints * L² * (1 + 0.5 * (S - 1))`
([#31 scoring proposal](https://github.com/PepeTza/hexablock-client/issues/31#issuecomment-6998461493)).
`C` is the size of the placed piece, `L` is the number of complete lines
cleared together, and `S` is the current streak, including this move.
The streak starts at zero, increases once per clearing move and resets to
zero on an accepted move without a clear. Rejected moves leave it unchanged.
The defaults are 1 point per cell and 10 per line. An even line value keeps
the line bonus integral. A shared cell is removed once, and each complete
line still contributes to the combo.

The scoring multiplier uses the full streak. A cap of five would simplify
the server's plausibility check (RN-39) but would lower the score from the
sixth consecutive clearing move onward. With the RN-03 catalog, a piece
has at most five cells and can complete at most 15 lines: each new complete
line crosses one of the placed cells, each of which lies on three axes.
On move `m`, the streak is at most `m`, so default scoring gives a
conservative per-move bound of `5 + 1125 * (m + 1)`. This bound
assumes the board has no complete lines before placement and does not set
the server's validation policy.

### D-08 — Hexa Fit scoring

Completion earns `max(100, 1000 − 20 × extraMoves − 2 × seconds)`.
Extra moves are counted placements beyond the number of required pieces
(RN-17). Seconds are whole elapsed seconds, rounded down from milliseconds.
The level awards one star on completion, two at its first threshold and
three at its second threshold. Both thresholds are inclusive (RN-18).
A repeat may improve the score or stars already saved for that level.

### Pending design items

| ID | Item | Scope |
|---|---|---|
| D-08 | Scoring and stars | Final values of RN-29 and RN-40. Fit thresholds are defined per level (RN-18). |
| D-09 | Level design tools | Candidate generator as a design aid (manual selection and adjustment) and validator with solution search (RN-13) |

## 11. Testing strategy

- **Unit** (Given / When / Then, `should_<result>_when_<condition>`, written
  in three levels: Object Mother, Testing API, clean `it`): rules of the 4
  variants (lines on 3 axes, exact coverage, cascade, merge), geometry and
  engine with a test cell; hand-written fakes for the ports and a fixed seed.
- **Integration:** use cases with an in-memory database; REST endpoints with
  an HTTP client, including the `gameId` filter; save-and-load flow per
  variant.
- **UI:** rendering and navigation home → game selection → level selection
  (Fit and Sort) → game → victory/defeat.
- **Contract:** Pact between client and backend (D-05).
- **CI:** GitHub Actions runs everything on every pull request; protected
  branches; commitlint.
