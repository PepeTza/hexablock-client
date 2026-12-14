# HexaBlock Suite

[![CI](https://github.com/PepeTza/hexablock-client/actions/workflows/ci.yml/badge.svg)](https://github.com/PepeTza/hexablock-client/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

> **Status:** the generic engine, the four variants (Hexa Lines, Hexa Fit,
> Hexa Sort and Hexa Merge), the admin web panel and the architecture and class
> diagrams are implemented and covered by tests. See
> [`docs/implementation-plan.md`](./docs/implementation-plan.md).

## Contents

- [Description](#description) · [Demo](#demo--screenshots) ·
  [Features](#features) · [How to Play](#how-to-play)
- [Architecture](#architecture) · [Project Structure](#project-structure) ·
  [Generic Engine](#generic-engine) · [Design Patterns](#design-patterns) ·
  [SOLID Principles](#solid-principles) · [AOP](#aop) ·
  [Communication with the Backend](#communication-with-the-backend)
- [Getting Started](#getting-started) · [Testing](#testing) ·
  [Continuous Integration](#continuous-integration) ·
  [Documentation](#documentation)
- [AI Usage](#ai-usage-documentation) · [References](#references) ·
  [Team](#team) · [Contributing](#contributing) · [License](#license)

## Description

HexaBlock Suite is a mobile app (React Native + TypeScript) with four casual
puzzle games on hexagonal boards — **Hexa Lines**, **Hexa Fit**,
**Hexa Sort** and **Hexa Merge** — built on **a single generic engine**. Each
game is a variant that plugs its own rules into the engine instead of
duplicating the board, rendering, persistence or game flow.

The repository also contains the **admin web panel** (`admin/`), where levels
are designed and validated with the same domain code as the game.

Accounts, progress sync, leaderboards and level content are served by the
[backend](https://github.com/PepeTza/hexablock-backend) (NestJS + PostgreSQL).

## Demo / Screenshots

| Hexa Lines | Hexa Fit | Hexa Sort | Hexa Merge |
|---|---|---|---|
| <img src="./docs/screenshots/hexa-lines.png" alt="Hexa Lines: pieces placed on the board to clear lines" width="200"> | <img src="./docs/screenshots/hexa-fit.png" alt="Hexa Fit: pieces to fill the figure" width="200"> | <img src="./docs/screenshots/hexa-sort.png" alt="Hexa Sort: stacks of tiles and the next stack" width="200"> | <img src="./docs/screenshots/hexa-merge.png" alt="Hexa Merge: numbered tiles that merge when slid" width="200"> |

## Features

| Feature | What it does | Where it lives |
|---|---|---|
| Four games, one engine | Hexa Lines, Hexa Fit, Hexa Sort and Hexa Merge plug their own rules into the same generic engine (see [How to Play](#how-to-play)). | [`src/domain/variants/`](./src/domain/variants), [`src/domain/engine/`](./src/domain/engine) |
| Levels | 15 Hexa Fit and 10 Hexa Sort levels ship with the app. New levels published from the admin panel are downloaded when there is a network, without an account (RN-38). | [`levels/`](./levels), [`refresh-content.ts`](./src/application/use-cases/refresh-content.ts) |
| Play as a guest | Every game works without an account and without a network (RN-32). | [`start-game.ts`](./src/application/use-cases/start-game.ts) |
| Accounts | Register with a username and a password, log in, and renew the session. Logging out sends anything pending, then deletes the account's progress from the phone (RN-42). | [`register-user.ts`](./src/application/use-cases/register-user.ts), [`login.ts`](./src/application/use-cases/login.ts), [`logout.ts`](./src/application/use-cases/logout.ts), [`renew-session.ts`](./src/application/use-cases/renew-session.ts) |
| Offline progress | High scores, completed levels and stars are kept in SQLite on the phone. | [`sqlite-progress-repository.ts`](./src/adapters/persistence/sqlite-progress-repository.ts) |
| Progress sync | With a session, progress is pushed to the server and pulled on login; the server keeps the best of both (RN-36). Pushes that fail wait in a queue and are retried. | [`sync-progress.ts`](./src/application/use-cases/sync-progress.ts), [`pull-progress.ts`](./src/application/use-cases/pull-progress.ts), [`progress-sync-queue.ts`](./src/adapters/queue/progress-sync-queue.ts) |
| Score outbox | Each finished game's score is saved on the phone first and sent to the leaderboard when the network and a session are available, so no score is lost offline. | [`submit-pending-scores.ts`](./src/application/use-cases/submit-pending-scores.ts), [`sqlite-pending-score-store.ts`](./src/adapters/persistence/sqlite-pending-score-store.ts), [`score-submission-queue.ts`](./src/adapters/queue/score-submission-queue.ts) |
| Leaderboards | One table per game and, in Hexa Fit and Hexa Sort, per level, with each player's best score (RN-34, RN-43). | [`get-leaderboard.ts`](./src/application/use-cases/get-leaderboard.ts), [`LeaderboardScreen.tsx`](./src/frameworks/ui/screens/LeaderboardScreen.tsx) |
| Undo and redo | Unlimited undo and redo in Hexa Fit, one undo per move in Hexa Merge, none in Hexa Lines and Hexa Sort. Each game sets its own policy. | [`command-history.ts`](./src/domain/engine/commands/command-history.ts), [`undo-move.ts`](./src/application/use-cases/undo-move.ts), [`redo-move.ts`](./src/application/use-cases/redo-move.ts) |
| Pause | Sending the app to the background pauses the game, and its clock, until the player resumes it (RN-07). | [`pause-on-background.ts`](./src/application/use-cases/pause-on-background.ts) |
| Reproducible games | Every random game uses a seed, fixed or random as the administrator configures it; the same seed and moves give the same game (RN-05). | [`seeded-random.ts`](./src/domain/engine/random/seeded-random.ts), [`load-fixed-seed.ts`](./src/application/use-cases/load-fixed-seed.ts) |
| Sound and vibration | Music and effects that can be turned on or off, and a vibration when a piece is placed. | [`update-audio-settings.ts`](./src/application/use-cases/update-audio-settings.ts), [`placement-haptics.ts`](./src/application/use-cases/placement-haptics.ts) |
| Spanish and English | The app starts in the phone's language when it is Spanish or English, and the player can switch it in the settings (RN-41). | [`change-language.ts`](./src/application/use-cases/change-language.ts), [`src/adapters/presentation/i18n/`](./src/adapters/presentation/i18n) |
| Admin panel | A web app to build, validate and publish levels and configure seeds, on the same domain code as the game. | [`admin/`](./admin) |
| Android and web | An installable APK for every release, and a web build of the game. | [`release-apk.yml`](./.github/workflows/release-apk.yml), [`deploy-web.yml`](./.github/workflows/deploy-web.yml) |

## How to Play

All four games are played on a hexagonal board, where each cell has six
neighbours (RN-01). The rules, with their IDs, are in
[`docs/business-rules.md`](./docs/business-rules.md). The values below are
the defaults; each game reads them from its rules file, so they can change
without touching the code.

### Hexa Lines

- **Goal:** score as many points as possible.
- **Move:** drag one of the 3 pieces of the tray onto free cells. Pieces do
  not rotate. A new tray comes when all 3 are used (RN-08, RN-11).
- **Lines:** a row that is full along any of the 3 axes is cleared. Several
  lines in one move are a combo (RN-09).
- **Score:** `cells × 1 + 10 × lines² × (1 + 0.5 × (streak − 1))`, where the
  streak counts consecutive moves that clear lines (RN-10, D-08 in
  [`architecture.md`](./docs/architecture.md)).
- **End:** when no piece left in the tray fits on the board (RN-12).

### Hexa Fit

- **Goal:** cover a figure exactly with a given set of pieces. There are 15
  levels; completing one unlocks the next (RN-13, RN-19).
- **Move:** place a piece, rotate it in 60° steps, move it or take it back to
  the tray. Only placing counts as a move (RN-14, RN-17).
- **End:** the figure is fully covered, with no gaps or overlaps. There is no
  defeat (RN-15).
- **Score:** `max(100, 1000 − 20 × extra moves − 2 × seconds)`. One star for
  completing the level, two and three for reaching its two score thresholds
  (RN-18, D-08).

### Hexa Sort

- **Goal:** complete the level's number of goals. There are 10 levels;
  completing one unlocks the next (RN-24, RN-25).
- **Move:** place a stack of coloured chips from the tray on an empty cell.
  Neighbouring stacks with the same top colour gather their top chips on one
  stack, in a cascade (RN-20, RN-21).
- **Goal completed:** when 10 or more chips of one colour sit on top of a
  stack, they leave the board (RN-23).
- **Score:** 1 point per cleared chip, multiplied by the number of goals the
  same cascade completes (RN-40).
- **End:** victory when the goals are reached; defeat when the board is full
  (RN-24).

### Hexa Merge

- **Goal:** reach the 2048 tile, then keep playing for a higher score
  (RN-30).
- **Move:** slide in one of the 6 directions; every tile moves until the edge
  or another tile. Two equal tiles that collide merge into one of double
  value. After each move a new 2 (90 %) or 4 (10 %) appears (RN-26 to RN-28).
- **Score:** the sum of the values produced by each merge (RN-29).
- **End:** when no direction changes the board (RN-30). The last move can be
  undone once (RN-31).

## Architecture

The client follows Clean Architecture with four layers. Arrows show code
dependencies pointing toward application and domain. See
[`docs/architecture.md`](./docs/architecture.md) and the
[diagram sources](./docs/diagrams/README.md).

![Four client layers with inward dependencies. The admin panel imports application and domain directly.](./docs/diagrams/client-layers.svg)

The classes of each part, in UML notation:

**Generic engine** ([source](./docs/diagrams/client-classes-engine.d2))

![Classes of the generic engine](./docs/diagrams/client-classes-engine.svg)

**Variants** ([source](./docs/diagrams/client-classes-variants.d2))

![Classes of the four variants](./docs/diagrams/client-classes-variants.svg)

**Application** ([source](./docs/diagrams/client-classes-application.d2))

![Classes of the application layer](./docs/diagrams/client-classes-application.svg)

**Adapters** ([source](./docs/diagrams/client-classes-adapters.d2))

![Classes of the adapters](./docs/diagrams/client-classes-adapters.svg)

## Project Structure

```text
src/
  domain/          Layer 1: entities and rules, no framework imports
    engine/        the generic engine: board, geometry, game, commands, scoring
    variants/      Hexa Lines, Hexa Fit, Hexa Sort and Hexa Merge
    content/       levels and LevelBuilder.fromData
    progress/      progress models (high score, Fit stars, Sort unlocks)
    account/ settings/
  application/     Layer 2: use cases, ports (interfaces) and AOP aspects
  adapters/        Layer 3: HTTP, SQLite, queues, presenters, seeds, events
  frameworks/      Layer 4: React Native UI, audio, storage, composition root
test/              tests by layer, plus builders/ (Object Mothers, Testing APIs)
levels/            the bundled Fit and Sort levels as JSON
admin/             the admin web panel (Vite + React), reusing domain and
                   application
docs/              requirements, rules, use cases, architecture and diagrams
harness/           the AI workflow gates and the phase log
```

## Generic Engine

[`Board<TCell, TCoord>`](./src/domain/engine/board/board.ts) stores occupied
cells and delegates neighbour and line calculations to the geometry. A cell value
must be non-null because the board uses `undefined` to represent an empty
cell. The coordinate must implement
[`ICoord`](./src/domain/engine/geometry/coord.ts), which supplies a stable key
for looking up cells.

[`GameEngine<TCell, TCoord, TMove, TState, TEvent>`](./src/domain/engine/game/game-engine.ts)
runs a session with injected rules. Each variant supplies its own move type.
State implements `GameState` so all sessions expose a score and move count.
A variant can provide a narrower `DomainEvent` type, so a preview can return
data such as the coordinates of a cleared line.

| Variant in the domain | Cell contents | Move used by the engine |
|---|---|---|
| [Hexa Lines](./src/domain/variants/hexa-lines/lines-game.ts) | Placed colour | Tray slot and anchor |
| [Hexa Fit](./src/domain/variants/hexa-fit/fit-rules.ts) | Placed piece ID | Place, relocate, remove or rotate a piece |
| [Hexa Merge](./src/domain/variants/hexa-merge/merge-game.ts) | Tile | Slide direction |

Factories wire these rules to a hex geometry. The rules can still use other
coordinate types when they only need keys and board operations. The
[Fit game tests](./test/domain/variants/hexa-fit/fit-game.test.ts) run the
same rules on a hexagonal board and on a two-cell line, and the
[Sort](./test/adapters/presentation/hexa-sort/sort-game-presenter.test.ts) and
[Merge](./test/adapters/presentation/hexa-merge/merge-game-presenter.test.ts)
presenter tests play on a square board, without a hex coordinate.

To add a variant, supply its move and state, rules, and factory. Then wire
the variant into the app and give it its presentation. The
[extensibility guide](./docs/EXTENSIBILITY.md) walks through a fifth variant
as a design example.

![Four variants share the generic engine. Hexa Quest illustrates the domain and presentation extension points.](./docs/diagrams/client-extensibility.svg)

## Design Patterns

| Category | Pattern | Implementation and purpose |
|---|---|---|
| Creational | Abstract Factory | [`IVariantFactory`](./src/domain/engine/game/variant-factory.ts) supplies `createEngine(context)` and `createProgressModel()`. The registry can start a variant and later select its progress policy through the same factory. |
| Creational | Static factory method | [`LevelBuilder.fromData(data)`](./src/domain/content/level-builder.ts) validates shared level metadata and returns an immutable snapshot in one call. Despite its name it is not a step-by-step Builder. |
| Creational | Prototype | [`Board.clone()`](./src/domain/engine/board/board.ts) gives a preview a separate board while retaining its shape and geometry. |
| Structural | Decorator | [`LoggingCommandServiceDecorator.execute(command)`](./src/application/aspects/logging-use-case-decorator.ts) surrounds a use case with logging and preserves its command interface. |
| Behavioural | Strategy | [`IScoringPolicy.pointsFor(resolution)`](./src/domain/engine/scoring/scoring-policy.ts) lets each variant score its own resolution while sharing the turn sequence. |
| Behavioural | Template Method | [`BaseGameRules.play(board, state, move)`](./src/domain/engine/game/base-game-rules.ts) runs validation, placement, resolution, scoring and end detection in order. |
| Behavioural | State | [`PlayingState`, `ResolvingState`, `PausedState`, and `FinishedState`](./src/domain/engine/game/session-states.ts) govern which actions a session accepts. |
| Behavioural | Command | [`CommandHistory`](./src/domain/engine/commands/command-history.ts) keeps applied moves so supported variants can undo and redo them. |
| Behavioural | Memento | [`Snapshot.fork()`](./src/domain/engine/state/snapshot.ts) gives turn resolution a working copy of the piece source. Preview and failed moves leave the saved source intact. |
| Behavioural | Observer | [`GameEngine.subscribe(listener)`](./src/domain/engine/game/game-engine.ts) lets callers observe game events after a turn completes. |

## SOLID Principles

| Principle | Example |
|---|---|
| Single Responsibility | [`HexBoardProjection`](./src/adapters/presentation/board/hex-board-projection.ts) converts between touch positions and board coordinates. Drawing and placement rules live in their own modules. |
| Open/Closed | [`GameEngine`](./src/domain/engine/game/game-engine.ts) accepts variant rules through `IGameRules`. Fit provides its own placement and victory checks without an engine branch for Fit. |
| Liskov Substitution | [`FitRules`](./src/domain/variants/hexa-fit/fit-rules.ts) plugs into the shared rules contract. Rejected placements leave the session unchanged, as the [Fit game tests](./test/domain/variants/hexa-fit/fit-game.test.ts) verify. |
| Interface Segregation | [`LoadLevelsUseCase`](./src/application/use-cases/load-levels.ts) takes only `findByGame` from each repository port. It has no write operation in its dependency interface. |
| Dependency Inversion | [`FinishGameUseCase`](./src/application/use-cases/finish-game.ts) uses [`IProgressRepository`](./src/application/ports/progress-repository.ts). The composition root supplies the concrete store. |

## AOP

AOP is implemented without an AOP library, with the SOLID strategy of the
course: every use case implements `CommandService<TCommand, TResult>` (or
`AsyncCommandService`), and each aspect is a **Decorator** that implements
the same interface and wraps another one (Mark Seemann, *Dependency Injection
Principles, Practices, and Patterns*, Ch. 10). The use case never knows it is
wrapped, and the composition root
([`composition-root.ts`](./src/frameworks/composition-root.ts)) decides which
aspects each use case gets. Six aspects exist:

| Aspect | Decorator | What it does | Where it is used |
|---|---|---|---|
| Logging | [`logging-use-case-decorator.ts`](./src/application/aspects/logging-use-case-decorator.ts) | Records the use case, elapsed time and outcome; an explicit allowlist controls which input and output fields enter the log | Apply, undo, redo and pause moves, and the async use cases of the composition root (progress, levels, sync, leaderboard…) |
| Exception handling | [`exception-handling-decorator.ts`](./src/application/aspects/exception-handling-decorator.ts) | Turns an unexpected exception into `Either.left(Error)`, so callers handle it through the same result contract | Every use case with logging (inside it), plus one wrapped only by this aspect |
| Authorization | [`authorization-decorator.ts`](./src/application/aspects/authorization-decorator.ts) | Runs the use case only with an active session; otherwise returns an injected `denied` result (RN-35, CU-14 A1) | `GetLeaderboard` (a guest is invited to register) |
| Caching | [`caching-decorator.ts`](./src/application/aspects/caching-decorator.ts) | Keeps a successful result for a short time set by a `CachePolicy`, so repeating the same query does not call the server again | `GetLeaderboard` |
| Retry | [`retry-decorator.ts`](./src/application/aspects/retry-decorator.ts) | Runs the use case again while its result asks for it, waiting the times listed in a `RetryPolicy` (CU-12 A1) | `SyncProgress` while the server is unreachable |
| Coalescing | [`coalescing-decorator.ts`](./src/application/aspects/coalescing-decorator.ts) | Lets only one run happen at a time: a call that arrives meanwhile shares the running result and one more pass runs at the end (CU-12 A1) | `SyncProgress`, so games finished offline share one retry cycle |

Each aspect has its own tests under
[`test/application/aspects/`](./test/application/aspects/). The
[architecture notes](./docs/architecture.md) explain the design.

## Communication with the Backend

The game works offline first: the network is best-effort and never blocks
or breaks a game. The API contract is
[`api-contracts.md`](https://github.com/PepeTza/hexablock-backend/blob/main/docs/api-contracts.md)
in the backend repository; the client adapts to it and never changes it.

- **Ports and adapters.** Use cases depend on ports in
  [`src/application/ports/`](./src/application/ports/); the HTTP adapters in
  [`src/adapters/http/`](./src/adapters/http/) implement them. All of them
  share the [`HttpClient`](./src/adapters/http/http-client.ts) Facade, which
  adds the JSON and Bearer headers, applies a 10-second deadline and turns a
  network failure or timeout into `unreachable`.
- **Endpoints used:** `/auth` (register, login, refresh), `/levels`,
  `/seed-config`, `/board-config`, `/scores`, `/progress` and
  `/leaderboard`, under `EXPO_PUBLIC_API_URL`. Without that variable the app
  runs offline only.
- **Errors.** Each adapter maps the documented status codes to a fixed
  result (for scores: accepted, unauthorized, implausible, invalid or retry
  later) and never shows the server's message (decision 22).
- **Offline.** A finished game's score and progress are stored in SQLite
  first and sent later by
  [`ScoreSubmissionQueue`](./src/adapters/queue/score-submission-queue.ts)
  and [`ProgressSyncQueue`](./src/adapters/queue/progress-sync-queue.ts), so
  finishing a game never waits on the network. Progress sync retries with
  the Retry and Coalescing aspects (see [AOP](#aop)).
- **Levels.**
  [`CombinedLevelRepository`](./src/adapters/persistence/combined-level-repository.ts)
  shows the bundled levels and the downloaded ones as a single list.
- **Contract tests.** The consumer tests in [`test/pact/`](./test/pact/)
  write [`pacts/`](./pacts/), which the backend verifies (decision 13).

The admin panel uses the same API for publishing levels and the seed and
board settings, through its own adapters in [`admin/src/`](./admin/src/).

## Getting Started

Prerequisites: Node.js 22.13 or newer, and an Android phone with the Expo Go
app or an Android emulator.

```bash
npm install     # installs dependencies and activates the git hooks
npm start       # starts Expo; scan the QR code with Expo Go
npm run android # starts Expo and opens an Android emulator or device
```

### Android APK

Every release has an installable APK, built by
[`release-apk.yml`](./.github/workflows/release-apk.yml) when a tag `vX.Y.Z` is
pushed (`expo prebuild` + Gradle). Download `hexablock-suite-vX.Y.Z.apk` from
the [Releases](https://github.com/PepeTza/hexablock-client/releases) page,
open it on the phone and allow installing apps from that source. It talks to
the deployed API; without network the games still work offline.

The APK is signed with the debug key of Expo's template, so it needs no
secrets and installs on any phone, but it is not meant for Google Play.

#### Android launch screen

On a cold start, Android displays the Arcilla icon centered on a cream
background (`#FDEBD1`). The app then shows its loading animation and opens
the game menu. The `expo-splash-screen` plugin in [app.json](./app.json)
uses the transparent Android foreground artwork at a proportional size.

To check a change, run `npx expo config --type public`, build and install
a fresh APK, force-stop the app and open it from the launcher. Check the
icon proportions and the transition to the menu. This sequence was verified
on an Infinix X6855 for [#329](https://github.com/PepeTza/hexablock-client/issues/329).

### Web game

[Play HexaHUB in the browser](https://d213qkfo8sbtyk.cloudfront.net).
The game fills viewports up to 480 CSS pixels wide. On wider screens it
stays in a centered column with cream margins. The menu, boards and drag
targets use the column's dimensions. The web loading screen provides a
status message and a retry button if startup fails.

To check [#280](https://github.com/PepeTza/hexablock-client/issues/280),
resize the browser across 480 px, then open each game, make a move and
pause and resume. In Sort and Fit, return to the level map and check that
the landscape and level markers reappear. The layout was checked at 390,
480, 481, 1280 and 1440 px in Chromium and Playwright WebKit.

For deployment and cross-origin isolation headers, see the
[web hosting guide](./docs/web-hosting.md).

To check [#230](https://github.com/PepeTza/hexablock-client/issues/230),
verify the published headers (`Cross-Origin-Opener-Policy: same-origin`,
`Cross-Origin-Embedder-Policy: require-corp` and `crossOriginIsolated === true`),
play a game and change settings, reload the page (and reopen the browser) to
confirm progress persists in OPFS SQLite, finish a game offline while signed in
and reload online so the queued score is submitted automatically on startup,
and test sign-in and score submission from the published origin on real Safari
on an iPhone.

Verification results for [#230](https://github.com/PepeTza/hexablock-client/issues/230):

- **Verified:** CI web export (`index.html`, `favicon.ico`, `canvaskit.wasm`
  and `wa-sqlite*.wasm`), CloudFront `COOP`/`COEP` headers and `480px`/`390px`
  Arcilla layout, Render API `CORS_ORIGINS` (`OPTIONS` and live `POST /auth/login`
  from `https://d213qkfo8sbtyk.cloudfront.net` without CORS errors), and local
  exported build persistence across reloads and restarts in Chromium (OPFS
  SQLite progress, settings, whole-millisecond `durationMs` and automatic
  submission of offline-queued scores on reload) plus integer `durationMs`
  payloads in Playwright WebKit.
- **Pending physical / account check:** real Safari on a physical iPhone (no
  iOS device was connected; Playwright WebKit on Windows is not iOS Safari and
  falls back to session-only memory because its OPFS backend rejects
  `createSyncAccessHandle`) and an authenticated sign-in plus live
  `POST /scores` round-trip with a real player account after deploy.

### Admin panel

The admin web panel lives in [`admin/`](./admin): a separate Vite + React app
(D-18) with its own `package.json`. It reuses the game's domain and
application layers through the `@domain` and `@application` aliases (D-19),
and a lint rule forbids it from importing anything else of the app.

Run `npm install` in the repository root first so Vite can resolve shared
domain and application imports under `../src`, then install and run the panel:

```bash
cd admin
npm install     # installs the panel's dependencies
npm run dev     # serves the panel at http://localhost:5173
npm run build   # type-checks and builds it into admin/dist
npm run preview # serves the built panel
```

Set `VITE_API_URL` to the backend API base URL (including `/api/v1`) when
serving the panel and API from different origins. The backend must allow the
panel origin. Sign in with an administrator account. The panel keeps the
session in memory and signs out when the page is reloaded.

## Testing

Tests live outside `src/`, under [`test/`](./test), mirroring the layer they
test. They check what a game session, a use case, an aspect or a presenter
does, not how it does it, so a refactor does not break them. The full rules
are in [`CONTRIBUTING.md` §5](./CONTRIBUTING.md#5-tests), and
[`test/builders/README.md`](./test/builders/README.md) lists every Testing
API.

Every test is built from three levels, each with one job:

| Level | Answers | Example |
|---|---|---|
| Object Mother | _Who_ or _what_ do we play with? A ready-made, valid object (a game, a level, a session). | `PlayerProgressMother.aPlayerProgress()` |
| Testing API | _How_ is the scenario set up and checked? It owns the fakes and builds the system under test. | `MoveHistoryTestAPI` |
| Clean `it` | _Which_ behaviour is protected? Only domain words, in Given / When / Then. | the test below |

```ts
it('should_take_back_the_last_move_and_allow_undo_and_redo_when_more_moves_remain', () => {
  // Given
  api.givenTheUndoPolicy('unlimited').givenTheNumbersPlayed(5, 3);

  // When
  api.whenTheLastMoveIsUndone();

  // Then
  api
    .thenTheMoveIsTakenBack()
    .thenTheScoreIs(5)
    .thenTheMoveCountIs(1)
    .thenTheGameIsPlaying()
    .thenUndoIsAvailable()
    .thenRedoIsAvailable();
});
```

From [`undo-move.test.ts`](./test/application/use-cases/undo-move.test.ts).

Team rules:

- Names follow `should_<result>_when_<condition>`, so a failing test reads
  as the broken behaviour.
- Ports are replaced by hand-written fakes that really work in memory (a
  repository, a server, a clock). Tests check their final state, not which
  calls they received, and never use generated mocks.
- Anything random uses a fixed seed, so every run is the same.
- Domain and use-case tests run without UI, network or database.
- Coverage must stay at 80 % or more in the domain and application layers;
  CI fails below that.

```bash
npm test               # all tests
npm run test:coverage  # same, with the 80 % coverage threshold
npm run test:pact      # Pact contract tests against the API (rewrites pacts/)
npm run lint           # ESLint
npm run format:check   # Prettier
npm run typecheck      # TypeScript strict mode
```

Admin panel, from `admin/`:

```bash
npm test               # Vitest: the page and the import boundary rule
npm run lint           # ESLint, including the import boundary
npm run typecheck      # TypeScript strict mode
```

## Continuous Integration

GitHub Actions in [`.github/workflows/`](./.github/workflows/):

| Workflow | When | What it does |
|---|---|---|
| [`ci.yml`](./.github/workflows/ci.yml) | Every pull request and push to `main` | `app`: lint, type-check and tests with coverage; `web`: exports the web build; `admin`: lint, type-check, tests and build of the panel |
| [`release-apk.yml`](./.github/workflows/release-apk.yml) | `vX.Y.Z` tags, pull requests that change the app's build files or assets, and by hand | Builds the Android APK; a tag also publishes it on the Releases page |
| [`deploy-web.yml`](./.github/workflows/deploy-web.yml) | Push to `main` that changes the game (not docs, Markdown, `harness/` or the panel); also by hand | Exports the web game and uploads it to S3 behind CloudFront |
| [`deploy-panel.yml`](./.github/workflows/deploy-panel.yml) | Push to `main` that changes `admin/`, the domain or the application; also by hand | Builds the admin panel and publishes it on GitHub Pages |

`main` is protected: every change arrives through a pull request, and CI
must pass before it merges ([`CONTRIBUTING.md`](./CONTRIBUTING.md)).

## Documentation

| Document | What it holds |
|---|---|
| [`requirements.md`](./docs/requirements.md) | Functional (RF-xx) and non-functional (RNF-xx) requirements |
| [`business-rules.md`](./docs/business-rules.md) | Game and business rules (RN-xx) |
| [`rules/`](./docs/rules/) | The rules of each variant in detail |
| [`use-cases.md`](./docs/use-cases.md) · [`user-stories.md`](./docs/user-stories.md) | Use cases (CU-xx) and user stories |
| [`domain-model.md`](./docs/domain-model.md) · [`glossary.md`](./docs/glossary.md) | Domain model and the shared vocabulary |
| [`architecture.md`](./docs/architecture.md) · [`EXTENSIBILITY.md`](./docs/EXTENSIBILITY.md) | Layers, patterns, design decisions (D-xx) and how to add a variant |
| [`implementation-plan.md`](./docs/implementation-plan.md) | The plan, its tasks and its numbered decisions ("decision NN") |
| [`diagrams/`](./docs/diagrams/README.md) | Architecture and class diagrams (D2 sources and SVGs) |

**Reading the IDs:** `RF-` is a functional requirement, `RNF-` a
non-functional one, `RN-` a business rule, `CU-` a use case, `D-` a design
decision of [`architecture.md` §10](./docs/architecture.md) and `ADR-` an
architecture decision record. Code comments and tests cite them, so each
rule can be traced from the document to the code that applies it.

## AI Usage Documentation

See [`AI_USAGE.md`](./AI_USAGE.md). AI agents follow [`AGENTS.md`](./AGENTS.md)
and the [`harness/`](./harness/README.md).

## References

External sources of algorithms and ideas. We reimplement them; we do not copy
their code. Each one is also cited in a comment in the file that uses it.

| Source | What we took | Where |
|---|---|---|
| Game-icons.net, [Pause button by Guard13007](https://game-icons.net/1x1/guard13007/pause-button.html) and [Cog by Lorc](https://game-icons.net/1x1/lorc/cog.html), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Recolored transparent PNGs | assets/arcilla/header-icons.txt |
| Red Blob Games, ["Hexagonal Grids"](https://www.redblobgames.com/grids/hexagons/) | Axial and cube coordinates; neighbours, rings and 60° rotation | `src/domain/engine/hex/hex-coord.ts`, `hex-geometry.ts` |
| OEIS, [A006534](https://oeis.org/A006534) (one-sided polyhexes) | The number of piece shapes of 1 to 5 cells (1, 1, 3, 10, 33), used to check the catalog is complete | `src/domain/engine/hex/hex-piece-catalog.test.ts`, `docs/piece-catalog.md` |
| Tommy Ettinger, [`mulberry32`](https://gist.github.com/tommyettinger/46a874533244883189141785d1235295) (2017, public domain; see also [bryc's PRNG notes](https://github.com/bryc/code/blob/master/jshash/PRNGs.md#mulberry32)) | 32-bit seeded pseudo-random number generator algorithm | `src/domain/engine/random/seeded-random.ts` |
| WHATWG, [DOM Standard, "inner invoke"](https://dom.spec.whatwg.org/#concept-event-listener-inner-invoke) | A listener that throws has its error reported while the other listeners still run | `src/domain/engine/game/game-engine.ts` |
| Gabriele Cirulli, [2048](https://github.com/gabrielecirulli/2048) (2014, MIT) | Equal tiles merge once per move, starting from the edge being slid towards; new and starting tiles spawn as 2 (90 %) or 4 (10 %) | `src/domain/variants/hexa-merge/merge-tiles.ts`, `spawn-tile.ts` |
| MDN, ["Error: cause"](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause) (ECMAScript 2022) | The `cause` option of `Error`, which keeps the original thrown value when wrapping it | `src/application/common/unexpected-error.ts` |
| TypeScript, [2.6 release notes, "Strict function types"](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-2-6.html) | Function-typed properties are checked contravariantly, methods bivariantly; why `IGameSession.applyMove` is a property | `src/domain/engine/game/variant-factory.ts` |
| IETF, [RFC 3629 §3, "UTF-8 definition"](https://www.rfc-editor.org/rfc/rfc3629#section-3) | Bytes per code point (1 to 4) to count a password's UTF-8 length against bcrypt's 72-byte limit | `src/domain/account/credential-policy.ts` |
| SQLite, ["PRAGMA user_version"](https://www.sqlite.org/pragma.html#pragma_user_version) | The schema version kept in the database file, so each migration runs once per phone | `src/adapters/persistence/sqlite-schema.ts` |
| Expo, ["SQLite"](https://docs.expo.dev/versions/latest/sdk/sqlite/) (`withTransactionAsync`, `withExclusiveTransactionAsync`) | Other queries can enter an open transaction, and the exclusive one fails writes that arrive meanwhile; why statements take turns | `src/frameworks/storage/expo-sqlite-database.ts` |
| React Native Skia, ["Web Support"](https://github.com/Shopify/react-native-skia/blob/main/apps/docs/docs/getting-started/web.mdx) | How Skia runs on the web: `canvaskit.wasm` (2.9 MB gzipped), `setup-skia-web`, loading Skia before the screens that use it | `docs/architecture.md` §10 D-24 |
| MDN, ["SharedArrayBuffer: Security requirements"](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer#security_requirements) | Why the web build must be cross-origin isolated (COOP `same-origin`, COEP `require-corp`) for `expo-sqlite` on the web | `docs/web-hosting.md` §2, `docs/architecture.md` §10 D-33 |
| Donald E. Knuth, [*Dancing Links*](https://arxiv.org/abs/cs/0011047) (2000, `arXiv:cs/0011047`) | Exact-cover Algorithm X (adapted with set cover, rotational footprint deduplication, identical-piece symmetry breaking, and MRV selection) | `src/domain/variants/hexa-fit/fit-solver.ts`, `docs/architecture.md` §10 D-40 |
| React Navigation, [`usePreventRemove`](https://reactnavigation.org/docs/preventing-going-back/) (`@react-navigation/native`, MIT) | Intercepts back and replace navigation actions on active or paused game screens | `src/frameworks/ui/components/GamePauseLayer.tsx`, `docs/architecture.md` §10 D-43 |

### Third-party assets

Credits and licences for third-party assets (RNF-12).

| Asset | Author | Licence | Where |
| --- | --- | --- | --- |
| [Bubble Pops](https://freesound.org/people/Abacagi/sounds/497198/) | Abacagi | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Adapted for `assets/sounds/bubble-fit.wav`, `bubble-merge.wav` and `bubble-place.wav` |

### Original audio

- `assets/sounds/music.wav` is original music composed by Jesus Obando, with assistance from ChatGPT during review and revision.
- The six `assets/sounds/combo-piano-*.wav` effects were created by Jesus Obando with assistance from ChatGPT.

See the [Arcilla visual update and performance notes](./docs/arcilla-performance.md) for implementation references and Android measurements.

## Team

| Name | GitHub |
|---|---|
| Kenneth Fung | [@KeneFu](https://github.com/KeneFu) |
| Ronald Gómez | [@PepeTza](https://github.com/PepeTza) |
| Jesus Obando | [@jesusobando32](https://github.com/jesusobando32) |

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md): Conventional Commits, branch
workflow (GitHub Flow, protected `main`) and pull request process.

## License

[MIT](./LICENSE)
