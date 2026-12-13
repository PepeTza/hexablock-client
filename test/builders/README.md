# Testing API (`test/builders/`)

Start here when you write or read a test. The rules are in
[`CONTRIBUTING.md` §5](../../CONTRIBUTING.md#5-tests) and the
[`aaa-test` skill](../../.claude/skills/aaa-test/SKILL.md).

Every test is built from three levels, each with one responsibility:

| Level | Answers | Lives in |
| --- | --- | --- |
| **Object Mother** | _Who_ or _what_ do we play with? | `<topic>/<name>-mother.ts` |
| **Testing API** | _How_ is the scenario set up and checked? | `<topic>/<name>-test-api.ts` |
| **Clean `it`** | _Which_ behaviour is protected? | `test/<layer>/...` |

## Layout

- `<topic>/`: one folder per aggregate or use case, holding its Mother(s)
  and its Testing API. The test file imports only from here.
- `fakes/`: hand-written port fakes shared by several Testing APIs. A fake
  works (in memory) and is asked for its final state, never for the calls it
  received.

## Topics

| Folder | Testing API | Mothers | Used by |
| --- | --- | --- | --- |
| [`account/`](./account/) | `LoginTestAPI`, `RegisterUserTestAPI`, `LogoutTestAPI` (fake `RecordingAuthServer`; logout runs the real score submission and progress sync against the server fakes) | `AuthSessionMother` from `auth-session/`, `PendingScoreMother` from `score-submission/`, `PlayerProgressMother` from `player-progress/` | `test/application/use-cases/login.test.ts`, `register-user.test.ts`, `logout.test.ts`, `app-presenters/` (`RecordingAuthServer`) |
| [`api-contract/`](./api-contract/) | `ApiContractTestAPI` and its factory `anApiContract()` (run the real HTTP adapters against Pact's mock server; one `PactV3` for the whole run, so the five interactions land in one contract file) | `ApiContractMother` (the example values of the contract; the backend's provider states build the data they need, so a change here needs the twin backend PR) | `test/pact/hexablock-api.pact.ts` (not `npm test`: `jest.pact.config.js`, `npm run test:pact`) |
| [`app-presenters/`](./app-presenters/) | `AccountPresenterTestAPI`, `LeaderboardPresenterTestAPI`, `SettingsPresenterTestAPI`, `MainMenuPresenterTestAPI` (on the real use cases with their fakes; `aFailingUseCase` in `failing-use-case.ts` breaks one by returning an error or throwing, `ChangingLanguageMidRequest` switches the language while a request runs, and `RecordedMenu` keeps the menu entries a `given` records until the `when` builds them) and `MenuCarouselTestAPI` (carousel helpers that only the menu view calls) | `MenuEntryMother`, `AuthSessionMother` from `auth-session/`, `LeaderboardTableMother` from `leaderboard/`, `PendingScoreMother` from `score-submission/`, `PlayerProgressMother` from `player-progress/` | `test/adapters/presentation/{account,leaderboard,settings,main-menu}/*.test.ts` |
| [`app-wiring/`](./app-wiring/) | `AppTestAPI` (base: the app on a real SQLite database in memory, an offline fake for every server, the recording logger and audio player, and `Date` frozen at `NOW` only while the app is created) and `AppLevelsTestAPI`, `AppLevelProgressTestAPI`, `AppSeedsTestAPI`, `AppVariantsTestAPI`, `AppLanguageTestAPI`, `AppAudioTestAPI` | `WiredAppMother` (the app, the app with its own Hexa Fit levels, and a level-based test variant), `SortLevelMother` and `FitLevelMother` from their folders, `LevelDataMother` from `level-builder/`, `SeedVariantMother` from `seed-settings/` | `test/frameworks/composition-root/{levels,level-progress,seeds,variants,language,audio}.test.ts` |
| [`audio-settings/`](./audio-settings/) | `LoadAudioSettingsTestAPI`, `UpdateAudioSettingsTestAPI` (fakes `InMemoryAudioSettingsStore`, `RecordingAudioPlayer` in `audio-fakes.ts`) | `AudioSettingsMother` | `test/application/use-cases/load-audio-settings.test.ts`, `update-audio-settings.test.ts`, `app-presenters/`, `native-audio/` |
| [`auth-session/`](./auth-session/) | `WebAuthSessionTestAPI`, `SecureStoreAuthSessionTestAPI` (fake `FakeSecureStorage`, the phone's secure storage) | `AuthSessionMother`, `StoredAuthSessionMother` (the damaged text the phone may hold instead of a session) | `test/frameworks/web-auth-session-store.test.ts`, `secure-store-auth-session-store.test.ts`, `account/`, `leaderboard/`, `score-submission/`, `progress-sync/`, `outbox-queues/`, `http-api/`, `app-presenters/` |
| [`authorization/`](./authorization/) | `AuthorizationTestAPI` (fake `RecordingCommandService`) | — | `test/application/aspects/authorization-decorator.test.ts` |
| [`board/`](./board/) | `BoardTestAPI` | `BoardMother` (3D cube geometry in `cube-geometry.ts`; two-cell line geometry shared by Lines and Fit in `two-cell-geometry.ts`; 3 x 3 square grid for Sort and the Merge line in `square-grid-geometry.ts`) | `test/domain/engine/board/board.test.ts` |
| [`board-drawing/`](./board-drawing/) | `BoardLayoutTestAPI`, `ChipTowerTestAPI`, `HexBoardProjectionTestAPI`, `HexSwipeTestAPI` (board drawing helpers that no presenter calls; see below) | `ScreenMother` | `test/adapters/presentation/board/*.test.ts`, `test/adapters/presentation/hexa-merge/hex-swipe-direction.test.ts` |
| [`bundled-levels/`](./bundled-levels/) | `BundledLevelsTestAPI` (reads the real `levels/<variant>/*.json` files and checks them with the game's own validator) | `BundledLevelsMother` (the Fit and Sort catalogues and how many levels each must hold) | `test/levels/bundled-levels.test.ts` |
| [`caching/`](./caching/) | `CachingTestAPI` (fake `SequenceCommandService`) | — | `test/application/aspects/caching-decorator.test.ts` |
| [`coalescing/`](./coalescing/) | `CoalescingTestAPI` (fake `GatedCommandService`) | — | `test/application/aspects/coalescing-decorator.test.ts` |
| [`demo-replay/`](./demo-replay/) | `DemoReplayTestAPI` (and `playThrough`, which plays a whole demo) | `GameSessionMother` from `game-session/` | `test/adapters/presentation/demo/demo-replay.test.ts` |
| [`content-refresh/`](./content-refresh/) | `RefreshContentTestAPI` (fakes `ScriptedLevelCatalogApi`, `ScriptedSeedConfigApi`, `InMemorySeedConfigStore`, `ListValidator` in `content-servers.ts`) | `LevelDataMother` from `level-builder/` | `test/application/use-cases/refresh-content.test.ts` |
| [`either/`](./either/) | `EitherTestAPI` | — | `test/application/common/either.test.ts` |
| [`event-bus/`](./event-bus/) | `EventBusTestAPI` | — | `test/adapters/events/in-memory-event-bus.test.ts` |
| [`exception-handling/`](./exception-handling/) | `ExceptionHandlingTestAPI` | — | `test/application/aspects/exception-handling-decorator.test.ts` |
| [`finish-game/`](./finish-game/) | `FinishGameTestAPI` (Fit, Lines and Sort decided by their real progress model) | `FinishedGameMother` | `test/application/use-cases/finish-game.test.ts`, `fit-game/`, `outbox-queues/` |
| [`fit-game/`](./fit-game/) | `FitGameTestAPI`, `FitScoringTestAPI`, `FitLevelValidatorTestAPI`, `FitVariantFactoryTestAPI` | `FitGameMother` (both geometries), `FitLevelMother` | `test/domain/variants/hexa-fit/fit-game.test.ts`, `game-presenters/` |
| [`game-commands/`](./game-commands/) | `ApplyMoveTestAPI`, `MoveHistoryTestAPI` (undo and redo) | `GameSessionMother` from `game-session/` | `test/application/use-cases/apply-move.test.ts`, `undo-move.test.ts`, `redo-move.test.ts` |
| [`game-session/`](./game-session/) | `GameSessionTestAPI`, `DealingGameTestAPI`, `GameRulesTestAPI`, `PlayClockTestAPI` | `GameSessionMother` (test variants in `test-variants.ts`) | `test/domain/engine/game/*.test.ts`, `test/domain/engine/pieces/piece-source.test.ts`, `game-commands/`, `pause-on-background/`, `demo-replay/`, `session-controls/` |
| [`game-presenters/`](./game-presenters/) | `GamePresenterTestAPI` (base: finish and quit, with `FakeClock` and `RecordingFinishGame`), `TranslatingPresenterTestAPI` (base: rejections in both languages) and `MergePresenterTestAPI`, `SortPresenterTestAPI`, `FitPresenterTestAPI`, `LinesPresenterTestAPI` (with the placement preview) | `MergeGameMother`, `MergeLineMother`, `SortGameMother`, `FitGameMother`, `LinesGameMother`, `LinesPositionMother` from the variants' folders | `test/adapters/presentation/hexa-*/*-game-presenter.test.ts` |
| [`game-result/`](./game-result/) | `GameResultTestAPI` | `GameResultMother` | `test/adapters/presentation/game-result/game-result-presenter.test.ts` |
| [`game-screen-registry/`](./game-screen-registry/) | `GameScreenRegistryTestAPI` | `GameScreenMother` | `test/frameworks/ui/navigation/game-screen-registry.test.ts` |
| [`hex-geometry/`](./hex-geometry/) | `HexGeometryTestAPI` | `HexGeometryMother` | `test/domain/engine/hex/hex-geometry.test.ts` |
| [`http-api/`](./http-api/) | `HttpAdapterTestAPI` (base) and `AuthHttpTestAPI`, `LeaderboardHttpTestAPI`, `LevelCatalogHttpTestAPI`, `ProgressHttpTestAPI`, `ScoreHttpTestAPI`, `SeedConfigHttpTestAPI` (fake `RecordingHttpServer` instead of `fetch`) | `AuthSessionMother`, `LeaderboardTableMother`, `LevelDataMother`, `PlayerProgressMother`, `PendingScoreMother` | `test/adapters/http/*.test.ts` |
| [`language/`](./language/) | `LoadLanguageTestAPI`, `ChangeLanguageTestAPI` (fakes `FixedDeviceLanguage`, `InMemoryLanguageSettingStore` in `language-fakes.ts`) | — | `test/application/use-cases/load-language.test.ts`, `change-language.test.ts`, `app-presenters/` |
| [`leaderboard/`](./leaderboard/) | `GetLeaderboardTestAPI` (fake `InMemoryLeaderboardServer`) | `LeaderboardTableMother` | `test/application/use-cases/get-leaderboard.test.ts`, `http-api/`, `app-presenters/` |
| [`level-builder/`](./level-builder/) | `LevelBuilderTestAPI` | `LevelDataMother` | `test/domain/content/level-builder.test.ts`, `fit-game/`, `level-selection/`, `content-refresh/`, `http-api/`, `local-database/` |
| [`level-publishing/`](./level-publishing/) | `CreateLevelTestAPI` (fake `RecordingLevelPublisher`) | — | `test/application/use-cases/create-level.test.ts` |
| [`level-selection/`](./level-selection/) | `LoadLevelTestAPI`, `LoadLevelsTestAPI` | `LevelDataMother` from `level-builder/`, `PlayerProgressMother` from `player-progress/` | `test/application/use-cases/load-level.test.ts`, `load-levels.test.ts` |
| [`lines-game/`](./lines-game/) | `LinesGameTestAPI`, `LinesPositionTestAPI`, `LinesScoringTestAPI`, `LinesVariantFactoryTestAPI` | `LinesGameMother`, `LinesPositionMother` (two-cell line geometry from `board/`) | `test/domain/variants/hexa-lines/lines-game.test.ts`, `game-presenters/` |
| [`local-database/`](./local-database/) | `LocalDatabaseTestAPI` (base: in memory, or a temporary file when the app reopens) and `SqliteLevelStoreTestAPI`, `PendingScoreStoreTestAPI`, `PendingProgressSyncStoreTestAPI`, `ProgressRepositoryTestAPI`, `SeedConfigStoreTestAPI`, `LanguageSettingStoreTestAPI`, `AudioSettingsStoreTestAPI`; `SqliteSchemaTestAPI` and `CombinedLevelRepositoryTestAPI` stand alone | `LevelDataMother` from `level-builder/`, `PendingScoreMother` from `score-submission/`, `PlayerProgressMother` from `player-progress/` | `test/adapters/persistence/*.test.ts` |
| [`logging/`](./logging/) | `LoggingTestAPI` | — | `test/application/aspects/logging-use-case-decorator.test.ts` |
| [`merge-game/`](./merge-game/) | `MergeGameTestAPI`, `MergeLineTestAPI`, `MergeVariantFactoryTestAPI` | `MergeGameMother`, `MergeLineMother` (its square line on the grid of `board/`) | `test/domain/variants/hexa-merge/hexa-merge-game.test.ts`, `game-presenters/` |
| [`native-audio/`](./native-audio/) | `ExpoAudioPlayerTestAPI` (fakes `FakeNativeAudioHandle`, `AndroidLikeAudioHandle` and `ScriptedNativeAudioFactory`, the native module that creates players; `EFFECT_CUES` in `all-effect-cues.ts` is typed to fail when a cue is added) | `AudioSettingsMother` from `audio-settings/` | `test/frameworks/expo-audio-player.test.ts` |
| [`outbox-queues/`](./outbox-queues/) | `ScoreSubmissionQueueTestAPI`, `ProgressSyncQueueTestAPI` | `FinishedGameMother` from `finish-game/` | `test/adapters/queue/*.test.ts` |
| [`pause-on-background/`](./pause-on-background/) | `PauseOnBackgroundTestAPI` | `GameSessionMother` from `game-session/` | `test/application/use-cases/pause-on-background.test.ts` |
| [`phone-storage/`](./phone-storage/) | `ExpoSqliteDatabaseTestAPI` (fakes `RecordingSqliteConnection`, `ScriptedSqliteOpener`) | — | `test/frameworks/expo-sqlite-database.test.ts` |
| [`piece-catalog/`](./piece-catalog/) | `PieceCatalogTestAPI` | `PieceCatalogMother` | `test/domain/engine/pieces/piece-catalog.test.ts`, `test/domain/engine/hex/hex-piece-catalog.test.ts` |
| [`piece-source/`](./piece-source/) | `PieceSourceTestAPI` | `PieceSourceMother` | `test/domain/engine/pieces/piece-source.test.ts` |
| [`player-progress/`](./player-progress/) | `PlayerProgressTestAPI` | `PlayerProgressMother` | `test/domain/progress/player-progress.test.ts`, `finish-game/`, `merge-game/`, `lines-game/`, `fit-game/`, `start-game/`, `level-selection/`, `progress-summary/`, `http-api/`, `local-database/`, `app-presenters/` |
| [`progress-summary/`](./progress-summary/) | `LoadProgressSummaryTestAPI` | `PlayerProgressMother` from `player-progress/` | `test/application/use-cases/load-progress-summary.test.ts` |
| [`progress-sync/`](./progress-sync/) | `SyncProgressTestAPI`, `PullProgressTestAPI` (`RecordingSync` from `fakes/`) | `PlayerProgressMother` from `player-progress/`, `AuthSessionMother` from `auth-session/` | `test/application/use-cases/sync-progress.test.ts`, `pull-progress.test.ts` |
| [`retry/`](./retry/) | `RetryTestAPI` (fakes `DrainingCommandService`, `RecordingDelay`) | — | `test/application/aspects/retry-decorator.test.ts` |
| [`score-submission/`](./score-submission/) | `SubmitPendingScoresTestAPI` (the outbox is the in-memory `InMemoryPendingScoreStore` adapter of `src/`) | `PendingScoreMother` | `test/application/use-cases/submit-pending-scores.test.ts`, `account/`, `http-api/`, `local-database/`, `app-presenters/` |
| [`seed-settings/`](./seed-settings/) | `LoadFixedSeedTestAPI`, `SaveSeedConfigTestAPI`, `LoadSeedConfigsTestAPI` (fake `InMemoryAdminSeedConfigRepository`) | `SeedVariantMother` | `test/application/use-cases/load-fixed-seed.test.ts`, `seed-settings.test.ts` |
| [`session-controls/`](./session-controls/) | `GameSessionControlsTestAPI` (fake `RecordingFinishGame`) | `GameSessionMother` from `game-session/` | `test/adapters/presentation/game-session/game-session-controls.test.ts` |
| [`session-storage/`](./session-storage/) | `SessionStorageTestAPI` (real SQLite adapters wrapped in `createSessionStorage` over `UnopenableSqlDatabase`, `FailOnceSqlDatabase` and `NodeSqliteDatabase`, plus `LogoutUseCase`) | `AuthSessionMother` from `auth-session/`, `LevelDataMother` from `level-builder/`, `PlayerProgressMother` from `player-progress/`, `PendingScoreMother` from `score-submission/` | `test/frameworks/session-storage.test.ts` |
| [`sort-game/`](./sort-game/) | `SortGameTestAPI`, `SortCascadeTestAPI`, `SortScoringTestAPI`, `SortLevelValidatorTestAPI`, `SortProgressTestAPI`, `SortVariantFactoryTestAPI` | `SortGameMother` (both geometries), `SortBoardMother`, `ColorStackMother`, `SortLevelMother` | `test/domain/variants/hexa-sort/sort-game.test.ts`, `game-presenters/` |
| [`start-game/`](./start-game/) | `StartGameTestAPI` (fake `RecordingVariantFactory`) | `PlayerProgressMother` from `player-progress/` | `test/application/use-cases/start-game.test.ts` |
| [`ui-drawing/`](./ui-drawing/) | `ColorStackTestAPI`, `PolygonGeometryTestAPI`, `PolygonPathTestAPI`, `PolygonLayersTestAPI` (polygon helpers that only the Skia UI calls; the fake `SquareCorners` gives square cells, and the paths are read from the Skia stand-in, see below) | `PolygonMother`, `PolygonCellMother` | `test/frameworks/ui/components/*.test.ts` |
| [`ui-layout/`](./ui-layout/) | `FitTrayFootprintTestAPI`, `LevelMapLayoutTestAPI`, `SortChipFlightTestAPI` (layout helpers that only the screens call) | `TrayPieceMother` | `test/frameworks/ui/layout/*.test.ts` |
| [`unexpected-error/`](./unexpected-error/) | `UnexpectedErrorTestAPI` | — | `test/application/common/unexpected-error.test.ts` |
| [`variant-registry/`](./variant-registry/) | `VariantRegistryTestAPI` | `VariantFactoryMother` | `test/domain/engine/game/variant-factory.test.ts` |

`auth-session/` also holds `NOW`, the moment every account test happens
at, and `storedSessionFor` (`session-state.ts`), which turns the session
state a `given` records into the stored session.

Shared fakes in [`fakes/`](./fakes/): `InMemoryProgressRepository` (it can
hold progress saved before the test, and fail loading, saving or erasing),
`InMemoryLevelRepository` (summaries or whole levels), `InMemoryLevelStore`,
`InMemorySeedConfigRepository` (reading it can fail), `FakeAppActivity`,
`RecordingFinishGame`, `InMemoryAuthSessionStore` (also the app's
`ISessionProvider`, reading `now` to tell when a session expires),
`InMemoryPendingProgressSyncs`,
`InMemoryScoreServer` and `InMemoryProgressServer` (they answer only the
account's token; the progress server merges like the real one and can hold
pushes), `RecordingHttpServer` (the API seen through `fetch`: it answers,
fails the network or never answers, and keeps every request, because what
the client sends is the contract the HTTP adapter tests protect),
`NodeSqliteDatabase` (a real SQLite database on Node's built-in
`node:sqlite`, in memory or in the file `aTemporaryDatabaseFile` gives),
`FailingSqlDatabase` (its disk fails once, on the nth statement that starts
with a given text),
`SequentialIdGenerator`, `RecordingSubmission`, `RecordingSync`,
`InMemoryProgressSyncQueue`, `InMemoryScoreSubmissionQueue`,
`FixedSessionProvider`, `RecordingEventBus`, `RecordingLogger` (every
level, in order, and `untilLogged` to wait for background work that fires
no event), `FakeClock`, and `ScriptedCommandService` /
`ScriptedAsyncCommandService` (a wrapped service that returns, fails or
throws, and can take time on a `FakeClock`).

`test/application/use-cases/use-case.test.ts` is the one deliberate
exception: it is a type test, so it keeps `new`, `expect` and Arrange /
Act / Assert comments. Its `@ts-expect-error` guards that a
`CommandService` takes only two generics (D-23), and `npm run typecheck`,
not Jest, is what checks it.

The board drawing helpers are another exception. `fitBoard`,
`chipTowerLayers` and `resolveHexSwipeDirection` are called only by UI
components, and `HexBoardProjection` is wired by the composition root only
for the screens and the menu demo: no use case or presenter goes through
them for game logic, and UI components have no tests. So each keeps its
own three-level suite in `board-drawing/` instead of being tested through
a presenter. The same holds for the polygon helpers of the Skia components
(`chipStackPolygons`, `buildSortPlayAreaPolygons`, `buildPolygonLayers`,
`appendRoundedPolygon`...) in `ui-drawing/`, the layout helpers
(`fitTrayFootprint`, `buildZigzagLevelMap`, `sortChipFlightWindow`) in
`ui-layout/` and the `GameScreenRegistry` in `game-screen-registry/`. The
main menu's carousel helpers, `stepCarouselIndex` and
`resolveCarouselSwipe`, are the same exception: only the menu view calls
them, so they have their own `describe` with `MenuCarouselTestAPI`
(`app-presenters/`).

The Skia stand-in (`test/support/native-modules/react-native-skia.tsx`)
records the commands of every path builder: `Skia.PathBuilder.Make()` gives
a fresh builder and `commandsOf(path)` reads back what was drawn on the path
it built, so no test spies on Skia. Nothing is shared between builders, so
there is nothing to reset.

The SQLite adapter suites check a refusal by the text of its message
(`thenItFailsNaming` in `local-database/`): the adapters throw plain
`Error`s whose message names the field, column or reason, so the text is
the only thing that tells two refusals apart. Call it before the `then`
that read what is still stored: those fail on an error no test expected.

`test/architecture/eslint-boundaries.test.ts` is not migrated yet: it keeps
`new Linter`, `expect` and Arrange / Act / Assert comments, and its own
helper `lint`. It is an optional follow-up (8f).

## Not migrated yet (#281)

The flat files in this folder (`*-test-builder.ts`, …) predate the
three-level structure. Each layer's migration moves the files it uses into
a topic folder or `fakes/`; until then, do not add new flat files.

`sort-variant-factory-test-builder.ts` only re-exports
the Sort level that `composition-root.test.ts` still reads; it goes away
with the frameworks migration. `content-test-builder.ts` keeps only the
level data and fakes that `composition-root.test.ts` reads, and
`node-sqlite-database.ts` only re-exports the fake from `fakes/` for it;
the frameworks migration removes both.
`seed-settings-test-builder.ts` keeps only the seed variant and fake of
`composition-root.test.ts`. `audio-test-builder.ts` and
`language-test-builder.ts` keep only what `composition-root.test.ts` reads;
write new tests with `audio-settings/`, `language/` and `app-presenters/`.

`game-session-test-builder.ts` only re-exports `FakeClock`,
`FakeAppActivity` and `RecordingFinishGame` from `fakes/` for
`composition-root.test.ts`, and `demo-test-builder.ts` only
re-exports `playThrough` from `demo-replay/` for `composition-root.test.ts`; those
migrations remove both.

`auth-test-builder.ts`, `score-test-builder.ts`,
`progress-sync-test-builder.ts` and `leaderboard-test-builder.ts` keep only
what `composition-root.test.ts` reads; `auth-test-builder.ts`
re-exports `NOW` from `auth-session/`. Write new
account, leaderboard, score and sync tests with `account/`, `leaderboard/`,
`score-submission/`, `progress-sync/` and `app-presenters/`.
