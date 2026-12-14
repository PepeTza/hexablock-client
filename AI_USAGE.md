# AI Usage

How the team uses generative AI in this repository, as required by section 7
of the project statement. The team is responsible for all delivered code,
whether or not it was AI-assisted, and must be able to explain any part of it.

## 1. Tools

| Tool | Model / version | Role in the workflow |
|---|---|---|
| Claude (claude.ai) | Claude Opus 5.5 | Requirements analysis, business rules, use cases, domain model, API contract, repository documentation. Consulted for design options; decisions are taken by the team. |
| Claude Code | To be recorded per entry | Implementation of approved tasks through the harness (`harness/`). Writes code and tests under human approval at each gate. |
| Antigravity | Gemini | Design review, geometry refactoring (`ICoord` / `HexCoord`) and verification under human approval at each gate. |

Add a row when a new tool is used.

## 2. Usage log

One entry per significant use. Copy the template.

### Template

```markdown
### [YYYY-MM-DD] — [Task]

- **Tool / model:**
- **Issue / PR:**
- **Prompt (literal or faithful paraphrase):**
- **Result:** what the AI produced (code, design, explanation).
- **Team modifications:** what was changed, rejected or corrected, and why.
- **Lessons / limitations:**
```

### 2026-11-04 to 2026-11-10 — Pre-implementation documentation

- **Tool / model:** Claude (claude.ai), Claude Opus 5.5.
- **Issue / PR:** initial repository skeleton.
- **Prompt (paraphrase):** review the project statement and the team's draft;
  detect inconsistencies; propose and refine requirements, business rules,
  use cases, the DDD model, the class diagram structure, the API contract,
  contribution rules and this repository skeleton, one piece at a time and
  explaining new concepts.
- **Result:** technical document (requirements, rules RN-01..43, use cases
  CU-01..18, user stories, DDD model, decisions), API contract,
  `CONTRIBUTING.md`, `AGENTS.md`, the harness and templates.
- **Team modifications:**
  - Business rules corrected by the team (e.g. Hexa Fit score based on moves
    and time, relocation counted as one move, levels immutable and only
    appended).
  - Seed configuration moved to an admin panel after clarification with the
    professor.
  - The AI first proposed squash-and-merge; it was replaced by rebase-and-merge
    because squash would erase the granular, per-author history the statement
    requires.
  - The team chose composition (`Board<TCell>` with an injected geometry)
    among the options presented.
- **Lessons / limitations:** the AI tends to propose more classes and patterns
  than needed; the team keeps only what it can justify. Diagram import into
  Lucidchart lost generic type parameters and had to be fixed manually.

### 2026-11-11 — Implementation plan and I0 issues

- **Tool / model:** Claude Code, Claude Opus 5.5.
- **Issue / PR:** #13.
- **Prompt (paraphrase):** read both repositories' docs and propose, as a
  gate 1 plan only, the iterations until 2026-12-14, a work split in three
  tracks, the issues, labels and milestones, the folder structure, the setup
  task, how to use agents and skills, and the decisions still open.
- **Result:** the plan now in `docs/implementation-plan.md`; the 15 issues of
  I0 (client #3–#12, backend #3–#7).
- **Team modifications:**
  - The first split gave Hexa Lines and Hexa Merge to one track and both
    level-based variants to another, leaving one member without a variant.
    The team required every member to own at least one variant; the split was
    redone.
  - The AI proposed creating all 83 issues, milestones and a GitHub Projects
    board at once. The team chose to create issues per iteration only, with
    no milestones and no board.
  - A separate progress file was proposed and dropped: `harness/phase-log.md`
    already records completed work.
  - The plan was written in Spanish for the team and translated to English
    for the repository; track letters were replaced by the members' names.
- **Lessons / limitations:** the AI stated two wrong facts that the team had
  to question: that GitHub issues cannot be deleted (repository owners can
  delete them), and issue counts per repository it had not actually counted.
  Counts and platform facts from the AI must be checked before acting on them.

### 2026-11-10 — Expo app setup (issue #5)

- **Tool / model:** Claude Code.
- **Issue / PR:** #5, PR #15.
- **Prompt (paraphrase):** set up the React Native app with Expo, strict
  TypeScript, ESLint, Prettier, Jest and commit hooks, following the
  approved plan, with a plan first and one commit per tool.
- **Result:** six commits: line-ending rules, the Expo SDK 58 template with a
  placeholder home screen, ESLint and Prettier, Jest with one screen test and
  the 80 % coverage threshold, husky with commitlint and lint-staged, and the
  documented commands.
- **Team modifications:**
  - The team member asked for the commit footer to read
    `AI-Assisted: Claude Code` without the model id; this differs from
    `AGENTS.md` and was agreed in the session. The first commit, already
    pushed, keeps the longer footer.
  - The AI proposed rebasing the branch onto `main`; the force push it
    needed was blocked, and the member chose a merge instead, which leaves a
    merge commit to flatten before the pull request is merged.
  - The member decided to see commits 4 to 6 together and approve them in
    one answer.
- **Lessons / limitations:**
  - The AI first planned to leave the coverage threshold for a later task;
    issue #5 required it, and Jest fails on a threshold path with no
    coverage data, so the threshold is enabled only when `src/domain` or
    `src/application` exists.
  - The AI's first attempt to normalise line endings changed nothing; this
    was noticed because the before and after counts were identical.
  - Verified by opening the app with Expo Go on an Android emulator (done by
    the AI, with a screenshot and a log check) and on a real phone (done by
    the team member).

### 2026-11-11 — Shared agent skills

- **Tool / model:** Claude Code, Claude Opus 5.5.
- **Issue / PR:** #12.
- **Prompt (paraphrase):** write the agent skills listed in §6 of the
  implementation plan and link them from `AGENTS.md`.
- **Result:** five `SKILL.md` files (`harness-task`, `aaa-test`,
  `log-ai-usage`, `add-variant`, `design-level`) and §7 of `AGENTS.md`. The
  three shared ones were copied to the backend (backend #7).
- **Team modifications:** none yet; to be reviewed in the pull request.
- **Lessons / limitations:** the first draft of `design-level` stated two
  undecided points as rules (fixed level ids, file naming); they were
  rewritten as open questions before committing.

### 2026-11-11 — Plan and documentation review

- **Tool / model:** Claude Code, claude-fable-5-1.
- **Issue / PR:** no issue; branch `claude/tender-babbage-cx0n60` in both
  repositories.
- **Prompt (paraphrase):** review the implementation plan against the
  documents of both repositories and note, in a separate document, the
  inconsistencies, missing files and wrong data; then write a note for the
  team on the problems of the open pull requests and a pull request that
  corrects the documents, explaining every decision before opening it.
- **Result:** `docs/plan-review-2026-11-11.md` (23 findings); the corrections
  of the plan, `architecture.md`, `requirements.md`, `use-cases.md`,
  `README.md`, `CONTRIBUTING.md` and the backend contract; a team note on the
  open pull requests.
- **Team modifications:** to be recorded after the review of the pull
  request.
- **Lessons / limitations:** the AI found that two open pull requests had
  resolved merge conflicts by deleting another member's rows and entries,
  something a human review of the diff would also catch if it looked at
  removed lines, not only added ones. The AI's own commits in the cloud
  session came out authored as `Claude` (the problem it was reporting), so
  the git identity must be set at the start of every session.

### 2026-11-11 — Layer and variant boundaries (issue #8)

- **Tool / model:** Claude Code, Claude Opus 5.5.
- **Issue / PR:** #8.
- **Prompt (paraphrase):** pick the open issues that do not wait for other
  members, then implement #8 through the harness, explaining every concept
  and decision before writing code.
- **Result:** `eslint-boundaries.config.js` with `no-restricted-imports`
  blocks per layer and per variant, wired into `eslint.config.mjs`; the
  `@domain`, `@application`, `@adapters` and `@frameworks` aliases in
  `tsconfig.json` and `jest.config.js`; a Jest test with 13 cases that runs
  the rules on sample imports.
- **Team modifications:**
  - The issue said adapters may import frameworks "except the composition
    root". The AI pointed out that the composition root lives in
    `frameworks/` and imports adapters, never the reverse; the team approved
    a rule with no exception.
  - The AI first planned a hand-written list of variant names. While
    explaining it, it proposed reading the folders of `src/domain/variants`
    instead, so a fifth variant needs no lint change; the team chose that.
  - The `admin/` rule was left to #7 because decision 19 (what the panel may
    import) is still open. The AI recommended allowing `src/domain` and
    `src/application`; the team has not recorded the decision yet.
  - The team member set the git author for all future cloud sessions
    through environment variables, after the identity problem came up in
    three sessions.
- **Lessons / limitations:** the plan said the test would run ESLint as a
  separate process with an `.mjs` config; during the build the AI switched
  to ESLint's `Linter` class inside Jest and a CommonJS config file, which
  was simpler, and reported the change at gate 3. A first run reported two
  errors for one aliased import (two patterns matched it); the pattern was
  narrowed before committing. The AI needed several explanations with
  examples (folder tree, what a linter and an alias are) before the plan
  could be approved: explaining the concepts first would have saved time.

### 2026-11-11 — Hex coordinates and geometry (issue #9)

- **Tool / model:** Claude Code, Claude Opus 5.5.
- **Issue / PR:** #9.
- **Prompt (paraphrase):** implement #9 through the harness, explaining
  each concept before asking for approval.
- **Result:** `Coord`, `Direction`, `Axis`, `IBoardGeometry` and
  `HexGeometry` (neighbours, lines along an axis, rings, 60° rotation) in
  `src/domain/engine/geometry`, with 30 test cases.
- **Team modifications:**
  - The hex orientation was not in any document; the AI asked and the team
    chose pointy-top, recorded as D-21.
  - The team approved that the geometry does not know the board edges
    (`line` receives `isInside`), because boards will not always be perfect
    hexagons.
  - The first version had the six directions and three axes fixed inside
    `Direction` and `Axis`. The team asked whether squares would need those
    files changed; they would, against `docs/EXTENSIBILITY.md`. The AI
    proposed that each geometry declares its own directions and axes
    (`HexDirection`, `HexAxis`); the team compared it with an abstract
    `Direction` with subclasses and chose the plain class.
- **Lessons / limitations:** the AI's first plan claimed the geometry was
  replaceable while `Direction` and `Axis` were hex-only; the team's
  question exposed it. TypeScript compares types by shape, so subclasses of
  `Direction` would not stop mixing directions of two geometries; a runtime
  check in `HexGeometry` does.

### 2026-11-12 — Generic board (issue #10)

- **Tool / model:** Claude Code, Claude Opus 5.5.
- **Issue / PR:** #10.
- **Prompt (paraphrase):** implement #10 through the harness, explaining
  generics, composition, the board shape and Prototype before asking for
  approval.
- **Result:** `BoardShape` (radius and free-form) and `Board<TCell>` with
  `cellAt`, `place`, `remove`, neighbours, lines, rotation and `clone()` in
  `src/domain/engine/board`, with 23 test cases and four test cell types.
- **Team modifications:**
  - The AI first named the board methods `get`, `set` and `clear`. The team
    questioned getters and setters; they were renamed to the domain terms
    `cellAt`, `place` and `remove`.
  - The AI also proposed a read-only view (`IReadonlyBoard<TCell>`) so that
    only the rules could change the board; the team rejected it for now.
  - The team approved an empty cell as `undefined`, with the constraint
    `TCell extends NonNullable<unknown>`, and a mutable board with
    `clone()`, as `use-cases.md` describes.
- **Lessons / limitations:** the AI said a Hexa Fit cell holds "which piece
  occupies the cell"; the team pointed out that a piece covers several
  cells (each cell holds the `PieceId` of the piece covering it). While
  building, the AI noticed that a negative radius gave an empty shape
  without an error and added the check. `clone()` copies cells, not the
  values in them, so cell types must stay immutable.

### 2026-11-17 — Coordinate contract ICoord and HexCoord (issues #9, #10)

- **Tool / model:** Antigravity (Gemini).
- **Issue / PR:** #25 (follow-up on #9 and #10; branch `refactor/25-coord-generic-geometry`).
- **Prompt (paraphrase):** review the repository state and project statement,
  advise how to keep the geometry layer ready for future 2D/3D topologies
  (`RNF-14`) without rewriting the engine, update the implementation plan and
  refactor the affected geometry and board files accordingly.
- **Result:** `ICoord` (`coord.ts`), `HexCoord` (`hex-coord.ts`),
  parameterised `IBoardGeometry<TCoord extends ICoord = HexCoord>` (with
  `origin` and `rotationSteps`), `BoardShape<TCoord>` and
  `Board<TCell, TCoord>`, 4 new test cases (including 3D test coordinates),
  and updated design documentation (`implementation-plan.md`,
  `architecture.md`, `EXTENSIBILITY.md`, `glossary.md`, `domain-model.md`).
- **Team modifications:**
  - The AI first suggested adding an optional `z = 0` attribute to `Coord`. The
    team rejected it because every 2D board would carry a dead-weight `z = 0`
    attribute and a hexagonal `.s` getter would be mixed into 3D coordinates.
    It was replaced by `ICoord` + `TCoord extends ICoord = HexCoord`.
  - The AI kept the name `Coord` for the hexagonal class; the team pointed out
    the asymmetry with `HexDirection`, `HexAxis` and `HexGeometry`, so it was
    renamed `HexCoord`.
  - The AI proposed adding `_axis?: Axis` to `IBoardGeometry.rotate` and
    ignoring it in `HexGeometry`. The team caught that this violates ISP and
    makes no mathematical sense in 2D (where rotating around an in-plane axis
    would flip the piece, forbidden by RN-03); `rotate` stayed planar and 3D
    axis rotation was left for a segregated interface.
- **Lessons / limitations:** initial AI proposals tried to pack 3D concerns
  into 2D types via optional fields and ignored parameters; questioning each
  design choice against SOLID (ISP, LSP) and domain invariants caught all
  three issues before writing code.

### 2026-11-18 — Admin panel setup (issue #7)

- **Tool / model:** Claude Code, claude-opus-5-5.
- **Issue / PR:** #7.
- **Prompt (paraphrase):** implement issue #7 through the harness and explain
  every step, so the owner can defend it.
- **Result:** Vite + React + strict TypeScript app in `admin/`; the `@domain`
  alias in Vite and tsconfig with a page that computes a radius-4 board with
  the domain; ESLint with an import boundary and six tests proving it; root
  type-check, Jest and lint-staged adjusted to ignore or lint `admin/`.
- **Team modifications:**
  - The owner approved `jsdom`, `@types/react` and `@types/react-dom`, missing
    from the plan's dependency list, and the D-19 boundary as recorded today
    (only `src/domain`), since decision 19 is still open.
  - The owner checked that the engine (Track A) is only used, not modified.
- **Lessons / limitations:**
  - The root type-check was silently checking the panel, including its build
    output; found by listing the files TypeScript included.
  - `jsdom` 31 needs Node 22.19 (through `undici` 8); `jsdom` 29 is the newest
    that runs on the Node 22.13 the repository declares.
  - The first commit message was rejected by commitlint (77 characters);
    the hook worked as intended.
  - The panel has no CI job yet: the client CI is issue #6.

### 2026-11-20 — Piece catalog as data (issue #29)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #29 (T12); follow-up issue #56.
- **Prompt (paraphrase):** after a class-by-class walkthrough of the engine,
  plan and build T12 following the harness, explaining every new concept, so
  the owner can explain the code.
- **Result:** `PieceShape`, `Piece` and `PieceCatalog` in `engine/pieces/`;
  `translate` in `IBoardGeometry`; the hexagonal data (`hex-pieces.json`, 21
  shapes) and its loader in `engine/hex/`; 20 tests; `docs/piece-catalog.md`
  with every shape drawn. The 48 shapes of 1 to 5 cells were enumerated with
  a throwaway script (not in the repository) and checked against OEIS A006534.
- **Team modifications:**
  - The owner found that placing a piece needs coordinate translation, which
    the geometry did not offer (RNF-14 forbids reading `q` and `r`); `translate`
    was added after his approval.
  - The AI proposed keeping `equals` in `ICoord` "until T12 needs it". The
    owner asked why to keep unused code; a compiler test showed that without
    `equals`, `ICoord` accepts any value. The comment of `coord.ts` was
    corrected and the deeper fix (`key()`) became issue #56.
  - The owner asked for 6 base 5-cell shapes plus a page listing the other 27,
    so the Hexa Lines owner can change the selection.
  - The owner questioned whether the rotation-duplicate check was needed; it
    was kept because it is what proves the hand-checked catalog is complete.
- **Lessons / limitations:**
  - The fixture linter of the lint tests does not parse `import type`; found
    when two fixtures failed with a parsing error.
  - The choice of the 6 shapes of 5 cells is a guess at variety, not tested
    with players; the Hexa Lines owner reviews it.

### 2026-11-21 — Game engine, rules template and domain events (issue #27)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #27 (HU08).
- **Prompt (paraphrase):** plan and build the engine with the harness,
  explaining it with concrete examples before deciding; the owner chose to
  build it without the planned mob sessions.
- **Result:** `GameEngine` (moves played on a copy of the board, the four
  session states of D-22, listeners, `preview`), `IGameRules` and
  `BaseGameRules` (Template Method), `GameState`, the engine events and
  `IScoringPolicy<TResolution>`; 18 tests with two test variants.
- **Team modifications:**
  - The owner asked for the design to be explained with a worked example and
    a class diagram before answering the four design questions.
  - The owner chose the Template Method in `BaseGameRules`, the scoring policy
    on the resolution of the move injected into the rules (the documents said
    `IScoringPolicy<TState>`; they were updated), a minimal `GameState` and
    `preview` in this task.
  - The mob sessions of the plan were replaced by a walkthrough for the team.
- **Lessons / limitations:**
  - TypeScript rejects extra fields in an object literal typed as the base
    `DomainEvent`; a union of the engine events (`EngineEvent`) keeps each one
    checked against its exact shape.
  - `play` of `BaseGameRules` must not be overridden, but TypeScript has no
    `final`: it is stated in the doc comment only.
  - `board` and `state` of the engine are readable and the board is mutable:
    nothing stops a caller from changing it directly.

### 2026-11-21 — Interchangeable piece sources and seeded random (issue #28)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** #28 (HU09).
- **Prompt (paraphrase):** recommend the next I1 issue to tackle, then plan
  and implement #28 through the harness, explaining the design and checking
  the owner's understanding before committing.
- **Result:** `IRandomSource` and `SeededRandom` (`mulberry32`, cited in code
  and `README.md`) in `src/domain/engine/random/`; `IPieceSource<TPiece>`,
  `FixedPieceSource<TPiece>` and `RandomPieceSource<TPiece>` (uniform and
  weighted) in `src/domain/engine/pieces/`; 24 unit/integration tests proving
  determinism, weighted draws, independent cloning and swapping strategies
  without modifying `GameEngine`; updated `docs/architecture.md` and
  `README.md`.
- **Team modifications:**
  - Before approving the plan, the owner asked how `FixedPieceSource` and
    `RandomPieceSource` differ and how Hexa Lines and Hexa Sort plug into
    `IPieceSource` (reusing vs composing/implementing custom sources).
  - Before approving the second commit, the owner questioned `Iterable<TPiece>`
    (confirming it is TypeScript's built-in iteration protocol, not our GoF
    Iterator implementation) and reviewed why `clone()` (Prototype) encapsulates
    internal state, why `RandomPieceSource` validates weights eagerly (fail
    fast), and why `GameEngine` stays unaware of `IPieceSource` and
    `IScoringPolicy` (OCP).
- **Lessons / limitations:**
  - `tsconfig.json` enables `noUncheckedIndexedAccess: true`, which caught
    direct array indexing in `SeededRandom.pick` and `pickWeighted` on the
    first type-check; `pickWeighted` was rewritten without casts using a
    `for...of` loop tracking the last entry.
  - `commitlint` rejected the first commit attempt because the unwrapped body
    exceeded 100 characters (`body-max-line-length`); wrapping the body at 72
    characters fixed it.

### 2026-11-21 — Admin panel application-layer boundary (issue #46)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** #46 (follow-up of #7, #8 and #45).
- **Prompt (paraphrase):** explain what #46 is based on and what it unblocks,
  confirm `src/domain` already forbids external packages, and implement #46
  through the harness.
- **Result:** `@application` alias configured in `admin/tsconfig.json` and
  `admin/vite.config.ts` (including `server.fs.allow`); updated
  `admin/eslint-boundaries.js` and `eslint-boundaries.config.js` so `admin/`
  may import `@application/*` while `src/application/**` forbids external
  packages (D-19); updated fixtures (9 panel tests, 19 root boundary tests);
  updated `AGENTS.md` and `README.md`; fixed stale `HexGeometry` import path in
  `admin/src/App.tsx` left behind by #53 in a separate commit.
- **Team modifications:**
  - The issue text suggested removing `application` from both the alias and
    relative-path patterns in `admin/eslint-boundaries.js`; after explaining the
    layer rule in plain terms, the owner approved keeping relative `src/` paths
    forbidden for both `domain` and `application` so the panel always uses the
    aliases consistently.
  - The owner approved fixing the broken `HexGeometry` import in
    `admin/src/App.tsx` in a separate `fix(panel)` commit so `admin/` builds
    and passes type-check and tests cleanly.
- **Lessons / limitations:**
  - Because `admin/` is excluded from root `tsc` and Jest (and CI #6 is not yet
    in place), moving `HexGeometry` in #53 silently broke `admin/src/App.tsx`
    until `admin/` checks were run locally.

### 2026-11-21 — Generic game use cases and logging aspect (issue #30)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** #30 (HU11).
- **Prompt (paraphrase):** explain #30 in Clean Architecture layer terms,
  discuss Builder vs engine patterns and run a 5-question conceptual check
  before planning and building #30 through the harness.
- **Result:** Domain contracts (`IVariantFactory`, `VariantFactoryRegistry`,
  `IGameSession`, `PlayerProgress` + `mergeProgress`, `IProgressModel`,
  `SeedConfig`), layer-2 ports (`ILogger`, `IClock`, `IProgressRepository`,
  `ISeedConfigRepository`, `ISeedGenerator`, `ILevelRepository`,
  `ISessionProvider`, `ISyncQueue`, `IEventBus`), `StartGameUseCase` (CU-01),
  `ApplyMoveUseCase` (CU-02), `FinishGameUseCase` (CU-07), and
  `LoggingUseCaseDecorator` (AOP via Decorator, RNF-04) with 20 tests using
  fake ports (100 % line coverage in `src/application`).
- **Team modifications:**
  - Before approving the plan, the owner questioned why domain contracts were
    part of a use-case task (clarifying the inward dependency rule: layer 1
    variants must implement `IVariantFactory` and `IProgressModel` without
    importing layer 2) and completed a 5-question defence check covering DIP,
    OCP/Abstract Factory, Template Method/Strategy, AOP/Decorator and generic
    constraints.
  - Before approving Commit 1, the owner asked for a file-by-file plain
    explanation of the new domain contracts.
- **Lessons / limitations:**
  - `GameEngine<TCell, TCoord, TMove, TState>` is invariant in `TCell`/`TCoord`
    and contravariant in `TMove`, so a heterogeneous `VariantFactoryRegistry`
    cannot store `GameEngine<unknown, ...>` without `any`; introducing the
    structural `IGameSession<TMove = never, TState extends GameState = GameState>`
    view solved it cleanly in strict TypeScript with zero `any` and zero edits
    to `GameEngine`.
  - `@typescript-eslint/require-await` caught `async` test fakes without
    `await`; switching them to `Promise.resolve`/`Promise.reject` fixed all
    lint errors.

### 2026-11-21 — Main menu with variants and settings (issue #36)

- **Tool / model:** Antigravity, Claude Opus 5.5 (after starting the session on Gemini 4 Neon).
- **Issue / PR:** #36 (HU01).
- **Prompt (paraphrase):** explain #36 in Clean Architecture layer terms before
  Gate 1, run architecture-focused check questions, obtain approval per commit,
  and handle push, PR, rebase-and-merge and cleanup after Gate 4.
- **Result:** Installed React Navigation dependencies (`@react-navigation/native`,
  `@react-navigation/native-stack`, `react-native-screens`,
  `react-native-safe-area-context`), added `LoadProgressSummaryUseCase` in
  `src/application/use-cases/` (CU-08 summary), `MainMenuPresenter`,
  `MENU_VARIANTS` and `InMemoryProgressRepository` in `src/adapters/`, and
  `composition-root.ts`, `ServicesContext`, `RootNavigator`, passive
  `MainMenuView`, `HomeScreen` container, `SettingsScreen` and
  `VariantPlaceholderScreen` placeholders in `src/frameworks/`, with 13 new
  unit/navigation tests (174/174 total).
- **Team modifications:**
  - Before Gate 1, the owner asked why menu presentation belonged to Track A
    (answered from `docs/implementation-plan.md` §2).
  - Raised iOS playability via a web build and asked to document abandoning
    Skia on web as an option, which was separated into its own docs issue
    (decision 23).
  - Challenged the §4 rule that only `composition-root.ts` imports adapters,
    leading to clarifying it as "instantiates adapters" (while allowing type
    imports for view models).
  - Questioned the need for `LoadProgressSummaryUseCase` versus T28's
    `LoadLevelsUseCase`, accepting the split after comparing responsibilities
    (summary query across all variants vs per-variant unlock rules).
  - Asked what the large diff blocks shown before commits were, shifting later
    commit previews to `--stat` plus key files and full diffs for docs.
- **Lessons / limitations:**
  - `@testing-library/react-native` v14 exposes async `render` and `fireEvent`
    APIs (`await render(...)`, `await fireEvent.press(...)`).
  - `@react-navigation/native-stack` rendered and navigated inside Jest under
    `jest-expo` without requiring global Jest config changes or extra mocks.
  - Prettier flagged minor formatting differences in generated test files on
    the first verification pass, so running `prettier --write` before
    verification prevented hook failures.

### 2026-11-21 — Victory and defeat screens showing the seed (issue #38)

- **Tool / model:** Antigravity, Gemini 4 Argon.
- **Issue / PR:** #38 (T14).
- **Prompt (paraphrase):** explain #38 in Clean Architecture layer terms and ask
  two architecture/design check questions before Gate 1; obtain approval per
  commit; push, open PR, rebase-and-merge and clean up branch after Gate 4.
- **Result:** Added `GameResultPresenter` and `GameResultViewModel` in
  `src/adapters/presentation/game-result/` (5 unit tests), passive
  `GameResultView` and `GameResultScreen` container in
  `src/frameworks/ui/screens/` (4 component tests), `GameResult` route in
  `routes.ts` / `RootNavigator.tsx` (1 navigation test) and presenter wiring
  in `composition-root.ts` (184/184 tests passing).
- **Team modifications:**
  - Before Gate 1, the owner answered the two design questions confirming that
    `GameResultPresenter` formats optional fields (`seed`, `stars`,
    `unlockedLevelId`, `isNewRecord`) based on data presence in
    `FinishGameOutput` rather than branching on `gameId` (OCP), and clarified
    `CU-07 A3` (when `saveFailed` is `true`, `FinishGameUseCase` has already
    caught and logged the storage failure, and the result screen renders a
    non-blocking warning banner).
- **Lessons / limitations:**
  - Passing optional `initialRouteName` and `initialResultParams` props to
    `RootNavigator` (defaulting to `'Home'`) allowed testing the `GameResult`
    screen transition back to `'Home'` inside the real native stack navigator
    with zero mocks.

### 2026-11-21 — Require explicit key() in ICoord instead of toString (issue #56)

- **Tool / model:** Antigravity, Gemini 4 Argon.
- **Issue / PR:** #56.
- **Prompt (paraphrase):** recommend between #41 and #56, then explain #56 in
  plain language and design terms, ask two architecture/design check questions
  before Gate 1, obtain approval per commit, and handle push, PR,
  rebase-and-merge and cleanup after Gate 4.
- **Result:** Narrowed `ICoord` (`src/domain/engine/geometry/coord.ts`) to
  `key(): string` (ISP), updated `Board`, `BoardShape` and `PieceShape` to
  index cells via `coord.key()`, added `key()` to `HexCoord` while keeping
  `equals()` and `toString()`, simplified `TestCubeCoord` test doubles, and
  added a compile-time `@ts-expect-error` type test in `hex-coord.test.ts`
  (185/185 app tests and 9/9 panel tests passing).
- **Team modifications:**
  - Before Gate 1, the owner answered the two design questions on TypeScript
    structural typing (`Object.prototype.toString` vs explicit `key()`) and
    coordinate opacity (`RNF-14`), and chose Option 1 (ISP: `ICoord` requires
    only `key(): string`, keeping `equals` on `HexCoord`).
- **Lessons / limitations:**
  - `@typescript-eslint/no-base-to-string` caught calling `.toString()` on a
    variable typed as `ICoord` once `toString()` was removed from `ICoord`;
    testing the compile-time rejection via a helper `(coord: ICoord) =>
    coord.key()` with `@ts-expect-error` satisfied both ESLint and
    `tsc --noEmit`.

### 2026-11-22 — Keep piece sources inside move atomicity (issue #111)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #111.
- **Prompt (paraphrase):** audit the Track A work of I0 and I1 and check that
  it makes sense; then go through the findings from the most important one,
  explaining the options with their pros, cons and the principles each one
  keeps or breaks, before any decision; then plan and build #111 through the
  harness with approval per commit.
- **Result:** the audit found that the engine copies the board but not the
  piece source, so a preview or a failed move would advance the real
  generator (RN-05). The AI drafted the issue and, after the decision,
  built `IPrototype<T>`, `Snapshot<T>` (Memento) and `SourcedGameRules`
  with 12 tests, plus the docs (architecture, extensibility guide,
  `add-variant` skill).
- **Team modifications:**
  - The owner rejected the first recommendation (the engine owns an optional
    source with a Null Object) because games that need no source should not
    have to carry one, and proposed using the Template Method to standardise
    the clone.
  - The owner added the requirement that any present or future variant must
    be able to get unlimited undo and redo, which changed the recommendation
    to a snapshot that cannot be advanced; the owner then asked how to close
    the remaining hole (a variant forgetting to store the new snapshot),
    which led to combining the snapshot with the Template Method.
  - In gate 1 the owner approved generalising the source type to `TSource`
    (any clonable source, so Merge can keep an `IRandomSource`) instead of
    `IPieceSource<TPiece>` as the issue text said.
- **Lessons / limitations:**
  - The AI first overstated the undo benefit; once the owner asked which
    variants have undo, the AI corrected the argument (only Merge has both a
    source and undo, with one level) and the decision rested on keeping T20
    generic instead.
  - The other audit findings stay as provisional recommendations, to be
    reviewed one by one before any issue or code.
  - `@typescript-eslint/no-unsafe-call` rejects calling a method that does
    not exist even under `@ts-expect-error`; the type test reads the missing
    properties into `unknown` instead.
  - The tests were checked by removing the line that stores the new snapshot:
    exactly the two tests that protect that hole failed.

### 2026-11-22 — Notify after the move and return what happened (issue #113)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #113.
- **Prompt (paraphrase):** review the remaining audit findings one at a time,
  in plain language and with a concrete example each, letting the owner
  explain them back before deciding; open the issues for the start of I2,
  with the ones that affect teammates first; then plan and build #113
  through the harness with approval per commit.
- **Result:** the AI found, by running a temporary test, that the engine
  notified listeners before moving the session to `resolving` (a throwing
  listener lost the outcome of a winning move; a listener could slip in a
  second move), that `ApplyMoveOutput.outcome` was always `null`, and that
  `IGameSession` accepted moves of another variant because TypeScript checks
  method parameters bivariantly. It then built an event outbox delivered
  after each action, listener isolation with `onListenerError`, `MoveResult`
  returned by `applyMove`, `applyMove` as a function-typed property, tests
  for the ignored transitions of CU-06, and the doc updates.
- **Team modifications:**
  - The owner questioned whether the move-type mix-up could really happen,
    and checked that the fix kept the dependency rule: no generic code may
    depend on a concrete variant. That fixed where the one explicit cast
    lives (each variant's presentation factory), and the owner chose this
    minimal fix (a function-typed property plus that cast) over the typed
    registry keys the AI had first recommended, after the AI admitted it had
    overstated the risk.
  - The owner set the priority rule for the follow-up issues: those that can
    affect teammates go first.
  - In gate 1 the owner approved applying the outbox to every action, not
    only to moves.
- **Lessons / limitations:**
  - The first explanations of these findings were too dense to be
    understood; one concept at a time, with a concrete example and an
    explanation back, worked.
  - The tests were checked by reverting the fixes: delivering events
    immediately again failed the three tests that protect the bug, and
    declaring `applyMove` as a method again failed the type test.
  - Sources cited: the WHATWG DOM Standard ("inner invoke") for isolating
    listeners, and the TypeScript 2.6 release notes for function parameter
    variance.

### 2026-11-22 — Refresh the main menu on focus (issue #114)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #114.
- **Prompt (paraphrase):** plan and build #114 through the harness with
  approval per commit.
- **Result:** `HomeScreen` reloads the progress with `useFocusEffect` every
  time the menu becomes visible, and `MainMenuPresenter` returns the whole
  menu without progress labels when loading fails, with tests for both and
  a minimal navigation stack in `HomeScreen.test.tsx`.
- **Team modifications:** none beyond the decisions taken in the audit (the
  fallback lives in the presenter, not in the screen).
- **Lessons / limitations:**
  - In tests, the stack header's back button is not a pressable button, so
    the test goes back through a navigation container reference instead; a
    throwaway probe test checked this before planning.
  - The first version of the test failed on its own data ("Best: 0" for both
    Lines and Merge), not on the code.
  - Checked by reverting to `useEffect`: the "new record" test failed.

### 2026-11-22 — Typed end-of-game events and resilient queueing (issue #115)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #115.
- **Prompt (paraphrase):** plan and build #115 through the harness with
  approval per commit.
- **Result:** the `GameFinished` and `LevelCompleted` event types in
  `domain/progress/progress-events.ts`, published with their data by
  `FinishGameUseCase`; a private `attempt()` helper so a failing save,
  session check or queue task only logs a warning; progress sync queued
  only after a successful save; `StartGameUseCase` rejecting a level that
  `findByGame` does not list; eight new or updated tests; domain model and
  CU-07 updated.
- **Team modifications:** none beyond the decisions taken in the audit. The
  team accepted two choices made during planning: the score submission is
  still tried when queueing the progress sync fails, and the events live in
  the progress domain, not in the engine.
- **Lessons / limitations:**
  - The plan had `attempt()` return a boolean; while building it became
    generic with a fallback value, because the session check needs the
    value it returns. It is a private helper, so the change was reported
    instead of re-planned.
  - The existing quit test also asserted the old `GameOver` event; that
    assertion moved to a dedicated quit test with the full event data.
  - Checked by mutation: removing the not-found guard, syncing after a
    failed save and calling the session check without `attempt()` each
    made its guarding test fail. The first run passed the source file to
    Jest, which ran no tests; it was repeated with the test file.
  - The first docs commit header was 73 characters and commitlint rejected
    it; it was shortened.

### 2026-11-22 — Log only allow-listed use case data (issue #116)

- **Tool / model:** Antigravity, Claude Opus 5.5.
- **Issue / PR:** #116 (follow-up of HU11 #30).
- **Prompt (paraphrase):** review open issues, verify whether Swarm fits #116,
  explain the logging risk on error messages, and implement the allowlist for
  `LoggingUseCaseDecorator` through the harness.
- **Result:** added `UseCaseLogDescription<TInput, TOutput>` and an optional
  `describe` parameter to `LoggingUseCaseDecorator` (defaulting to name,
  `durationMs` and error message only), updated and added unit tests
  including the password leak check, and documented the allowlist in
  `docs/architecture.md` §6.
- **Team modifications:**
  - Before approving gate 1, the owner asked for the trade-off on logging
    error messages without `describe` and chose option A (keep the message,
    and add the rule in `docs/architecture.md` §6 that error messages never
    contain user data).
  - Approved rewriting the two existing tests that expected raw `input` and
    `output` logging.
- **Lessons / limitations:**
  - A generic AOP decorator sees every use case's payload; without an
    explicit allowlist (`describe`), future use cases such as login would
    silently leak secrets or whole engine objects.

### 2026-11-22 — Command history for undo and redo (issue #58)

- **Tool / model:** Antigravity, Gemini 4 Argon (with Orchestrator and Claude
  Opus 5.5 in earlier turns).
- **Issue / PR:** #58 (`T20`).
- **Prompt (paraphrase):** review #58 through the harness, resolve doc
  inconsistencies (`CU-04`/`CU-06` session transitions and `IUndoable`),
  discuss how in-game booster Decorators can unlock extra undos mid-game, and
  implement generic command history in `GameEngine`.
- **Result:** added `src/domain/engine/commands/` (`ICommand`, `IUndoable`,
  `ApplyMoveCommand`, `CommandHistory` separating `maxDepth` from
  `allowancePerMove` + `grantUndo`), `MoveUndone` / `MoveRedone` events,
  `PlayingState` / `GameEngine` `undo()`, `redo()`, `canUndo`, `canRedo` and
  `grantUndo()`, 14 new unit and integration tests (245 / 245 app, 9 / 9 panel),
  aligned `docs/architecture.md` and `docs/use-cases.md`, and created #123
  for `UndoMoveUseCase` / `RedoMoveUseCase`.
- **Team modifications:**
  - Chose option A on `CU-06`: `undo` and `redo` stay in `PlayingState` and
    are ignored (return `false` with no events) when empty or not playing.
  - Kept #58 scoped strictly to `src/domain/engine/` and split layer-2
    use cases (`CU-04`, `CU-05`) into #123.
  - Asked for mid-game boosters (such as `+1` undo from 0→1 or 1→2) to stay
    decoupled via Decorator, leading to separating `maxDepth` from
    `allowancePerMove` and adding `grantUndo`.
- **Lessons / limitations:**
  - Separating history retention (`maxDepth`) from permission (`allowance`) in
    `CommandHistory` avoids breaking OCP later when booster Decorators unlock
    undo mid-game in variants without baseline undo.

### 2026-11-22 — Undo and redo move use cases (issue #123)

- **Tool / model:** Antigravity, Gemini 4 Argon.
- **Issue / PR:** #123 (CU-04, CU-05, follow-up of #58).
- **Prompt (paraphrase):** implement #123 through the harness (gate 1 plan,
  `UndoMoveUseCase`, `RedoMoveUseCase`, AAA tests and Gate 4 docs).
- **Result:** added segregated interface `IUndoableSession<TState>` in
  `src/domain/engine/commands/command.ts`, created `UndoMoveUseCase` and
  `RedoMoveUseCase` in `src/application/use-cases/` plus 7 tests covering
  undo, redo, booster-granted undo, ignored non-playing/empty states and
  `LoggingUseCaseDecorator` allowlist logging (100 % coverage; 252 / 252 app,
  9 / 9 panel).
- **Team modifications:** none; implemented the approved gate 1 plan as
  specified.
- **Lessons / limitations:**
  - Segregating `IUndoableSession` instead of adding `undo()`/`redo()` to
    `IGameSession` avoided churning existing session test doubles in
    `StartGameUseCase`, `FinishGameUseCase` and `VariantFactoryRegistry` tests
    (ISP).

### 2026-11-22 — Carousel main menu with list toggle (issue #117)

- **Tool / model:** Antigravity, Gemini 4 Argon.
- **Issue / PR:** #117 (improvement on HU01 #36).
- **Prompt (paraphrase):** implement #117 through the harness (gate 1 plan,
  circular carousel by default with swipe/arrows, demo placeholder, list mode
  toggle and tests, without touching the engine or `package.json`).
- **Result:** added pure `stepCarouselIndex`, `toggleMenuMode` and
  `resolveCarouselSwipe` helpers to `main-menu-presenter.ts` (with `MainMenuMode`
  and `CarouselStep` in `main-menu-view-model.ts`), updated `MainMenuView.tsx`
  with React Native's built-in `PanResponder` and `Animated` (no new
  dependencies), demo placeholder pointing to #118 and `☰` / `◫` toggle, and
  updated presenter and screen tests (`257 / 257` app, `9 / 9` panel).
- **Team modifications:** none; confirmed with the owner before starting that
  `src/domain/` and `src/application/` stayed completely untouched.
- **Lessons / limitations:**
  - Keeping circular wrap-around and swipe threshold resolution as pure
    functions in layer 3 lets them be tested independently of React Native
    gesture internals while keeping `MainMenuView` a Humble View.
  - Testing in Expo Go on a real phone caught that a child `<Pressable>`
    claimed the JS touch responder before the parent `PanResponder` captured
    horizontal movement; fixed in a follow-up (`onMoveShouldSetPanResponderCapture`
    at 10 px, `translateX` feedback, outer touch listeners separated from
    `panHandlers` so React Native Testing Library keeps touch events enabled,
    and drag-suppression on `onPress`; `258 / 258` app, `9 / 9` panel).

### 2026-11-22 — Client CI

- **Tool / model:** Codex.
- **Issue / PR:** #6.
- **Prompt:** Set up client CI now that the Expo app and admin panel exist,
  keeping the in-progress Skia changes in a separate checkout.
- **Result:** Added separate GitHub Actions jobs for the Expo app and Vite
  panel using the backend workflow as a reference. Isolated Jest from panel
  tests after reproducing cross-discovery on Windows.
- **Team modifications:** Jesus approved adding Vitest's V8 coverage provider
  for the panel.
- **Lessons / limitations:** The workflow still needs a GitHub run. Vitest
  reports panel coverage; Jest enforces the shared domain and application
  thresholds.

### 2026-11-23 — Hexa Lines clearing and scoring

- **Tool / model:** Codex (GPT-6).
- **Issue / PR:** #31.
- **Prompt (paraphrase):** Implement three-axis clears and D-08 scoring
  in an isolated branch from origin/main, write tests first, and assess
  a streak cap. Leave the changes local for review.
- **Result:** Added the Lines resolution step, the scoring policy, and
  tests for each axis, crossing lines, streak reset, and score examples.
- **Team modifications:** Pending review.
- **Lessons / limitations:** Board geometry already enumerates rows.
  Discovering all full rows before removing cells preserves crossing
  combos. The uncapped streak has a bound based on move count for RN-39.
  The tray and end-of-game rules are separate tasks (#32 and #33).
### 2026-11-23 — Level definition, builder and validator port

- **Tool / model:** Codex (GPT-6).
- **Issue / PR:** #60 (T22).
- **Prompt:** Implement the level definition, JSON Builder and validator port
  for RN-13 and RN-37 in an isolated checkout, with tests first and no
  speculative Fit or Sort schema.
- **Result:** Added an immutable level snapshot, field-specific errors for
  malformed common data and a validator port for variant playability checks.
- **Team modifications:** Pending team review.
- **Lessons / limitations:** Backend #32 owns the variant-specific JSON
  format. The Builder preserves the spec as JSON and leaves version support
  and playability to the variant validator.

### 2026-11-23 — Align Hexa Sort rules with the project statement

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #133.
- **Prompt (paraphrase):** check the project statement against both
  repositories, then align the client docs with the Hexa Sort format of
  backend #42.
- **Result:** a read-only audit of the statement against both repositories,
  and RN-23, the glossary, the domain model, HU21 and decisions 10 and 11
  updated to a tray of one stack and whole-stack removal.
- **Team modifications:** The statement removes the whole stack at 10 chips
  of one colour, while RN-23 cleared only the top run and was labelled
  Statement. The owner chose the statement.
- **Lessons / limitations:** The AI first checked the Sort values only
  against decision 10 and proposed a tray of up to 3 stacks; the statement
  had to be read first. Issue #73 still has the old title.

### 2026-11-23 — Hexa Lines seeded tray

- **Tool / model:** Codex (GPT-6).
- **Issue / PR:** #32.
- **Prompt (paraphrase):** Implement the RN-08 seeded three-piece tray on
  top of #31 in a separate worktree, covering D-07 weights and orientations.
  Write tests first and leave the changes local for review.
- **Result:** Added the Lines piece source and session. Tests cover tray
  replacement, rejected placements, seeded previews, and the #31 scoring
  integration.
- **Team modifications:** Pending review.
- **Lessons / limitations:** D-07 gives no numeric spawn weights, so every
  shape starts at weight 1 and can be configured by ID. The source
  snapshot prevents previews from consuming future pieces.

### 2026-11-23 — Hexa Fit figure coverage

- **Tool / model:** Codex (GPT-6).
- **Issue / PR:** #71 (HU15).
- **Prompt:** Implement the Fit placement core on top of #60 using
  catalog-resolved pieces and tests first.
- **Result:** Added a typed session starter, Fit placement rules and engine
  tests for exact coverage, invalid placements and preview.
- **Team modifications:** Pending team review.
- **Lessons / limitations:** Session-local piece IDs distinguish copies of
  the same catalog shape. The starter expects an already resolved figure
  and pieces. Rotation interactions, undo and solution search are separate.
### 2026-11-23 — Client architecture diagrams

- **Tool / model:** Codex.
- **Issue / PR:** #41.
- **Prompt:** Prepare the Track B Clean Architecture and extensibility
  diagrams from the agreed client design.
- **Result:** Added Mermaid sources, scalable SVG exports and README links.
- **Team modifications:** Jesus reported that the professor accepts image
  exports. The written Lucidchart requirement remains documented.
- **Lessons / limitations:** The client class diagram is tracked separately
  within #41. Both SVGs were rendered and checked locally.

### 2026-11-23 — Hexa Merge six-direction tile sliding (issue #59)

- **Tool / model:** Antigravity (Gemini 4 Argon).
- **Issue / PR:** #59 (HU24).
- **Prompt (paraphrase):** explain what HU24 is based on and what each Clean
  Architecture layer needs, then produce and execute the gate 1 plan for
  Hexa Merge six-direction sliding inside `src/domain/variants/hexa-merge/`
  without touching the generic engine.
- **Result:** created the `Tile` value object (power-of-two invariant),
  `SlideMove` and geometry-agnostic `slideTiles` ray compaction (using only
  `IBoardGeometry.neighbour` and `ICoord.key()`), `MergeRules` (`BaseGameRules`
  subclass), `startMergeGame` on the radius-2 hex board, and unit tests
  covering all six directions plus multi-tile packing and atomic rejection
  (`334 / 334` app, `9 / 9` panel).
- **Team modifications:** replaced 32-bit bitwise power-of-two checking in
  `Tile` with safe integer division so powers of two at or above 2^31 are
  handled without truncation; tested collision ordering with distinct tile
  values so future merge rules in #69 remain compatible.
- **Lessons / limitations:** tracing rays from cells without a predecessor in
  the slide direction and sliding backwards from the target edge prepares the
  exact traversal order needed for closest-to-edge merge precedence (RN-27) in
  #69 while keeping hex coordinates opaque outside `HexGeometry`.

### 2026-11-23 — Admin login

- **Tool / model:** Codex.
- **Issue / PR:** #63.
- **Prompt:** Complete the admin-only login using the existing API contract.
- **Result:** Added a role-aware use case, HTTP adapter and panel form.
- **Team modifications:** None recorded.
- **Lessons / limitations:** The browser needed a wrapper around fetch.
  Role checks passed against simulated API responses; deployment is separate.

### 2026-11-23 — CommandService with Either and zero production type casts (issue #146)

- **Tool / model:** Antigravity (Gemini 4 Argon).
- **Issue / PR:** #146.
- **Prompt (paraphrase):** align Layer 2 AOP use cases with Mark Seemann's
  `CommandService` + `Either<Error, TResult>` whiteboard pattern from class,
  remove all production `as` type casts, and document the rule in `AGENTS.md`
  and `docs/architecture.md`.
- **Result:** created `Either<TLeft, TRight>` (`Left`/`Right` with `fold`,
  `map`, `mapLeft`, `flatMap`), replaced `IUseCase` with `CommandService` and
  `AsyncCommandService`, refactored `LoggingCommandServiceDecorator`, added
  `ExceptionHandlingCommandServiceDecorator` (`<<aspect>>`), migrated all 7
  use cases (including `LoginUseCase` after rebasing on #63), `MainMenuPresenter`
  and `admin/src/App.tsx`, removed the remaining 4 `as` casts from
  `src/domain/engine/`, and updated `AGENTS.md` and `docs/architecture.md`
  (`345 / 345` app, `17 / 17` panel).
- **Team modifications:** separated `CommandService` and
  `AsyncCommandService` into explicit sync/async contracts instead of mixing
  `TOutput | Promise<TOutput>`, eliminating the 3 `as` casts in the logging
  decorator; kept exception-throwing tests aligned with ESLint's
  `only-throw-error` rule.
- **Lessons / limitations:** checking `src/` with `grep " as "` confirmed zero
  production type assertions remain (`as const` literal narrowing and `export`
  aliases only). Keeping the rule in `AGENTS.md` ensures all team members and
  agents follow `CommandService` + `Either` without casts.

### 2026-11-23 — Hexa Fit undo and redo

- **Tool / model:** Codex.
- **Issue / PR:** #81.
- **Prompt:** Give Fit unlimited undo and redo under RN-16 and RN-17.
- **Result:** Reused the generic command history and verified that undo restores
  the board, tray and move count. A successful move clears the redo history.
- **Team modifications:** None recorded.
- **Lessons / limitations:** Elapsed time belongs to the session clock, outside
  the command history. The clock test in the Fit screen draft (#155) verifies
  that undo does not give back time.

### 2026-11-23 — Hexa Fit placement rotation preview

- **Tool / model:** Codex.
- **Issue / PR:** #80.
- **Prompt:** Use the catalog piece's 60-degree rotation for preview and drop.
- **Result:** Preview and placement use the rotated cells for validation. A
  failed placement keeps the piece in the tray and the move count unchanged.
- **Team modifications:** None recorded.
- **Lessons / limitations:** The two tests fail on the previous rules in
  opposite directions. The Fit screen integration in #155 handles gestures.

### 2026-11-23 — Hex board projection

- **Tool / model:** Codex.
- **Issue / PR:** #34 (projection review in #149).
- **Prompt:** Translate touch positions to board coordinates through a
  presentation port shared by the game renderers.
- **Result:** Added the generic projection interface and the axial hex
  implementation. Tests cover cell round trips and boundary cases.
- **Team modifications:** PepeTza reviewed the separation between the
  projection and the renderer and requested landing the projection first.
- **Lessons / limitations:** The native drag interaction still needs device
  verification. The projection can be tested independently of rendering.

### 2026-11-24 — Generic line resolution

- **Tool / model:** Codex.
- **Issue / PR:** #165 (Lines resolver).
- **Prompt:** Remove the HexCoord dependency from the shared line resolver.
- **Result:** The resolver and its event retain the board's coordinate type.
- **Team modifications:** The issue specifies the generic coordinate bound.
- **Lessons / limitations:** The regression first failed at type-checking.
  It also checks that the non-hex board is cleared at runtime.

### 2026-11-24 — Generic Fit rules

- **Tool / model:** Codex.
- **Issue / PR:** #165 (Fit rules).
- **Prompt:** Keep Fit placement rules independent of concrete coordinates.
- **Result:** Fit state, moves and rules share the board coordinate type.
  The Fit factory still supplies the hex geometry.
- **Team modifications:** The issue specifies the generic coordinate bound.
- **Lessons / limitations:** The non-hex control first failed type-checking.
  It also exercises placement and victory through the rules at runtime.

### 2026-11-24 — Lines game configuration

- **Tool / model:** Codex.
- **Issue / PR:** #165 (Lines configuration).
- **Prompt:** Let the Lines factory take board, tray and placement defaults.
- **Result:** Added options for the board shape or radius, tray size,
  color and piece weights. Existing callers can still pass weights second.
- **Team modifications:** The issue specifies configurable rule values.
- **Lessons / limitations:** The non-default board test expected seven cells
  but got 61 before the change. It also checks refilling a two-piece tray.

### 2026-11-24 — Fit piece edits

- **Tool / model:** Codex.
- **Issue / PR:** #87 (domain piece edits).
- **Prompt:** Reuse the Fit draft's piece edits on the generic domain in main.
- **Result:** The rules handle relocation, removal and in-place rotation.
  Command history restores the footprint and tray state.
- **Team modifications:** The game rules define how each action counts (RN-17).
- **Lessons / limitations:** Relocation and removal tests first returned
  rejected. The tests also cover invalid changes and rotation without a
  move charge. Native interaction is tracked separately.

### 2026-11-23 — Hexa Fit score and stars

- **Tool / model:** Codex.
- **Issue / PR:** #83.
- **Prompt:** Apply the D-08 Fit score and award stars from each level's thresholds.
- **Result:** Added a Fit progress strategy and a domain victory summary that
  calculates the score. The test plays a real move and saves the stars
  through the progress port.
- **Team modifications:** PepeTza requested configurable scoring parameters
  and scoring in the domain in the #160 review.
- **Lessons / limitations:** The test uses a temporary progress store and test
  thresholds. The mobile screen and persistent repository are tracked separately.
  The integration test follows the Either result introduced by #146.

### 2026-11-23 — Level selection query and view

- **Tool / model:** Codex.
- **Issue / PR:** #90.
- **Prompt:** Display Fit stars, Sort completion and sequential locks. Adapt
  the selection query to the asynchronous command contract introduced by #146.
- **Result:** Added the CU-08 query and the shared mobile list. A progress
  read failure returns a controlled result. The view takes a maximum star count.
- **Team modifications:** None recorded.
- **Lessons / limitations:** Navigation and local data providers are integration
  work. Component tests cover locked and unlocked levels with fixtures.

### 2026-11-24 — Generic Fit solution search

- **Tool / model:** Codex.
- **Issue / PR:** #72 and #165 (solution search).
- **Prompt:** Extract the geometry-independent solver from the Fit validator.
- **Result:** Added exact cover search and verified that identical catalog
  pieces remain distinct even on non-hex coordinates.
- **Team modifications:** The #139 review requested generic coordinates.
- **Lessons / limitations:** Removing the used-piece guard made the test
  return piece indices [0, 0] instead of [0, 1]. The validator and publication
  flow still need the agreed level contract.

### 2026-11-24 — Typed Lines placement preview

- **Tool / model:** Codex.
- **Issue / PR:** #35 (preview) and #165 (coordinate independence).
- **Prompt:** Expose the simulated footprint and cleared cells independently
  of the Lines screen.
- **Result:** The engine carries each variant's event type through preview.
  The Lines adapter maps the typed cells without a runtime subtype check.
- **Team modifications:** The #159 review requested removing that check.
- **Lessons / limitations:** Reading the cells failed with TS2339 before the
  engine retained the event type. Preview leaves live state and listeners
  untouched. Native drag remains part of the Lines screen verification.

### 2026-11-24 — README generic-engine explanation

- **Tool / model:** Codex.
- **Issue / PR:** #99 (layers and extensibility).
- **Prompt:** Replace the generic-engine placeholder with verified examples.
- **Result:** Explained the engine constraints and linked the domain
  implementations and tests for coordinate reuse.
- **Team modifications:** None recorded.
- **Lessons / limitations:** A link check found 10 valid local paths and
  failed when one path was replaced in a copy. Final README work remains
  linked to the release and contributions from the other tracks.

### 2026-11-23 — Hexa Sort stacks and cascade (issue #61)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #61.
- **Prompt:** Plan and build HU20: place the tray stack on an empty cell and
  transfer top runs in cascade until the board is stable, with a
  deterministic tie-break, following the Hexa Lines pattern.
- **Result:** `ColorStack` value object, seeded `SortStackSource`, the
  `resolveCascade` queue algorithm, `SortGameRules` on the engine's Template
  Method, `createSortGame` and `createHexSortGame`, `SortScoringPolicy`, 43
  tests and `docs/rules/hexa-sort.md`.
- **Team modifications:** The team chose the transfer semantics (top run,
  longest run wins, resolving cell first on a tie). A teammate pointed out
  that the first `createSortGame` built a hexagonal board inside it, breaking
  OCP; it now receives the geometry and the figure, and a square-board test
  proves another shape needs no change. RN-22 was reworded without axial
  coordinates (#164).
- **Lessons / limitations:** The AI first wrote two `as number` casts, which
  `AGENTS.md` forbids; they were replaced with explicit `undefined` checks.
  The tray limits (2-8 colours, heights 1-9) duplicate the API contract.

### 2026-11-23 — Design-for-change rule (issue #162)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #162 (twin: PepeTza/hexablock-backend#48).
- **Prompt (paraphrase):** after the review of backend #43 found plausibility
  limits fixed at 19 cells, write the rule "never assume a requirement will
  not change" into the repositories so every teammate's agent sees it, and add
  a subagent that asks "what if tomorrow they ask for this?", bounded by the
  kinds of change the teacher raised in class.
- **Result:** a "Design for change" rule in `CONTRIBUTING.md` §4 and
  `AGENTS.md` §4, a review bullet in `CONTRIBUTING.md` §3, the shared
  `change-scenarios` skill (late change test, catalog of six kinds of change,
  out-of-bounds list, three verdicts, guard against over-engineering), a
  read-only Claude Code subagent, and a "Change scenarios" section in the
  gate 1 plan (template, checklist, `harness-task` skill).
- **Team modifications:** Ronald supplied the catalog from the teacher's
  examples in class (cell geometry, 2D to 3D, database swap, multiplayer) and
  added triangles and frameworks; renamed the measure from a single day before
  the delivery to a late change of requirements in the last days; and added
  the "human first" rule, so the planner or reviewer writes their own scenario
  before the skill, which stays a second opinion. Commits were reordered so
  the rule never links to a skill that does not exist yet.
- **Lessons / limitations:** in a dry run on the merged backend #43, with no
  human scenario given, the subagent reminded the reviewer to add their own,
  found the 19-cell limits on its own, and also found hand-copied rule values
  (`FIT_MAX_SCORE = 1000`, the Lines factor `1125`) that the human review had
  missed. New subagent definitions load only when a Claude Code session
  starts. Ronald will confirm with the teacher that using this subagent in
  reviews is acceptable.
- **Update (same day):** until the teacher approves it, Ronald removed the
  `change-scenarios` skill, its subagent and the "Change scenarios" section
  of the gate 1 plan; only the "Design for change" rule remains. Restoring
  them is a revert of that commit.

### 2026-11-24 — Implementation plan review and alignment (issues #174, #168)

- **Tool / model:** Claude Code (claude-opus-5-5) and Antigravity (Gemini 4 Neon).
- **Issue / PR:** #174 (absorbs #168).
- **Prompt:** Audit every section of `docs/implementation-plan.md` against both
  repositories (code, docs, issues, PRs, CI and branch protection) without
  rewriting the plan, then walk through the 36 findings one decision at a time.
- **Result:** Audited 36 findings across both repositories and applied the
  resolutions directly to `docs/implementation-plan.md` §1–§8 (including
  decision 23 for iOS web build and item 16 in §8) and `docs/architecture.md`
  (`TEvent` in §3, Iterator and `GameServiceFacade` removed from §4, `D-06`,
  `D-08` and `D-23` in §10).
- **Team modifications:** Ronald reviewed and decided each non-mechanical entry
  individually, kept teammate-track changes as pending proposals, enabled
  required CI checks in both repos, verified `origin/main` after #169 merged
  (updating Sort references and dropping already-resolved #164 items from §8),
  and chose to keep each non-architecture decision in its owning document.
- **Lessons / limitations:** Checking live commits, PRs and issues (`#169`,
  `#107`) before proposing each option avoided stale citations and duplicate
  rules across documents.

### 2026-11-25 — Hexa Sort goals (issue #73)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #73.
- **Prompt:** Plan and build HU21: remove stacks of ten or more same-colour
  chips as goals and score them per RN-40, with a visible goal counter.
- **Result:** goal removal inside `resolveCascade` with a `GoalCompleted`
  event, `DEFAULT_CLEAR_AT`, the RN-40 multiplier in `SortScoringPolicy`,
  the `goals` counter in `SortGameState`, 15 tests (2 of them replace older
  scoring tests), and RN-23, RN-40 and
  `docs/rules/hexa-sort.md` updated.
- **Team modifications:** The owner made the three decisions the rules left
  open (#164): the trigger is the top run, not every chip of the colour;
  every chip of a removed stack scores; the check runs after each cascade
  step, once the whole group has moved. The owner also asked for the goal
  size to be changeable (for example to 12), so it lives in one constant and
  reaches the cascade as configuration.
- **Lessons / limitations:** A goal size per level is not possible without a
  new field in the level spec (API contract §6). The RN-40 values are still a
  team proposal, which is why they stay configurable. The gate 4 review found
  that a goal size below a stack's height left completed goals on the board
  and that no test told "after each step" apart from "at the end of the
  cascade"; both were fixed before the PR.

### 2026-11-26 — Hexa Sort victory and defeat (issue #82)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #82.
- **Prompt:** Start #82 (HU22): win by meeting the goals, lose when the
  board fills up, with correct result screens; explain every commit for a
  beginner.
- **Result:** `goalTarget` in `SortSetup` and `evaluateEnd` in the Sort
  rules, `summarizeSortGame`, `SortProgressModel`, 18 tests (domain, the
  finish use case with the real model, and the result presenter) and
  `docs/rules/hexa-sort.md` updated.
- **Team modifications:** The owner chose the scope (domain, summary and
  progress model here; screen wiring in #88), that victory wins when both
  ends happen, and the name `goalTarget` over the API's `goals`, which the
  state already uses for the completed counter. The owner asked to confirm
  the rules hard-code no board size and accept any number of colours. A
  commit header over 72 characters was shortened before committing.
  The gate 4 review by a separate agent found two summary tests without
  `_when_` and no test for a repeat win with an equal score; both were
  fixed in their own commit.
- **Lessons / limitations:** Victory and defeat in one move cannot happen,
  since a goal frees a cell, so that order has no test. No variant has a
  game screen yet, so the result screen is reached only from #88. The
  tests build boards from the stack each seed deals, so they hold for any
  tray colours.
  - The review found that Sort progress saves `stars: 0` while the API
    contract expects `null` for Hexa Sort and rejects a value. Nothing
    syncs progress yet; the future sync (CU-12) must send `null`, as the
    `SortProgressModel` comment says.

### 2026-11-26 — Hexa Merge merges equal tiles (issue #69)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #69.
- **Prompt:** Gate 1 of #69 (HU25, RN-27 and RN-29), including a merge on a
  radius-3 board as commented on #69; walk through the current Merge code
  class by class before the design, and offer each real decision with its
  options.
- **Result:** `merge-tiles.ts` (`mergeTiles`, `MergeResolution`,
  `TileMerged`), `MergeScoringPolicy`, the merge step in `MergeRules`
  (`resolve`, and `validate` accepting a move that only merges),
  `Tile.doubled()`, 13 tests and the 2048 row in README → References.
- **Team modifications:** The owner chose each design option: merging in
  `resolve` instead of in the slide, a resolution with the cell and value
  of each merge scored by its own Strategy, and emitting `TileMerged`
  although the issue does not ask for it. The owner checked that the board
  geometry is chosen in one place only, so a square Merge would need new
  geometry and assembly files and no change to the rules; after comparing
  it with the planned folder structure, he weighed renaming the assembly
  files and kept the current names. The gate 4 review by a
  separate agent suggested `Tile.doubled()`; the owner accepted it in its
  own commit.
- **Lessons / limitations:** The first draft of `mergeTiles` recorded the
  cell of a merge before closing the gaps, so in a line like `[2,2,4,4]`
  the event would name a cell the new tile does not end on; it was
  rewritten to rebuild each line at once before any commit. The engine's
  `MoveResult` does not carry variant events, so the event test plays
  `MergeRules` directly, as Lines and Sort do. A first mutation for "edge
  first" broke a different rule and was redone.

### 2026-11-27 — Hexa Merge tile spawning (issue #70)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #70.
- **Prompt (paraphrase):** Start issue #70 (HU26, RN-28 and RN-44) following the
  four-gate harness after confirming #70 unblocks #79: move `MergeRules` onto
  `SourcedGameRules`, spawn a 2 (90 %) or 4 (10 %) on a random empty cell
  after valid moves, place configurable starting tiles on non-border cells,
  document RN-44, and cite Gabriele Cirulli's 2048.
- **Result:** `spawn-tile.ts` (`DEFAULT_MERGE_SPAWN_WEIGHTS`,
  `DEFAULT_MERGE_INITIAL_TILE_COUNT`, `TileSpawned`, `interiorCells`,
  `spawnTile`, `spawnInitialTiles`), `MergeRules` migrated to
  `SourcedGameRules` with `Snapshot<IRandomSource>`, `startMergeGame(seed,
  options)`, 14 new tests (`spawn-tile.test.ts`, `merge-game.test.ts`,
  `merge-rules.test.ts`), `RN-44` in `docs/business-rules.md`, and the updated
  2048 reference in `README.md`.
- **Team modifications:** The owner chose to use the same configurable 90/10
  2-or-4 pool for starting tiles (RN-44) as for post-move spawns (RN-28) and
  required citing Gabriele Cirulli's 2048. The gate 4 review by a separate
  agent caught two combined AAA test comments, which were split into explicit
  Arrange / Act / Assert blocks.
- **Lessons / limitations:** `GameEngine.subscribe` types listeners as
  `(event: DomainEvent) => void`, so tests inspecting `TileSpawned` narrow
  the event via a type guard without casts. Running `prettier --write` while
  files were open in the IDE triggered dirty-buffer save conflicts; closing
  `README.md` reverted its unstaged edit and had to be re-checked with
  `git status` before committing.

### 2026-11-27 — Hexa Merge target tile and defeat detection (issue #79)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #79.
- **Prompt (paraphrase):** Plan and implement #79 (HU28, RN-30, D-22) through
  the four-gate harness after #70 unblocked it: emit `TargetReached` once when
  reaching the configurable target tile while keeping the game playable, and
  end the game as a defeat when no move can change the board.
- **Result:** `DEFAULT_MERGE_TARGET_TILE = 2048`, `TargetReached`,
  `MergeState.targetReached`, geometry-agnostic short-circuit `hasValidMove`
  in `MergeRules.evaluateEnd`, `targetTile` option in `startMergeGame`, and 7
  new tests (`merge-game.test.ts` and `merge-rules.test.ts`).
- **Team modifications:** In gate 1, the owner checked whether running
  `evaluateEnd` on every move (returning `null` on most turns) was a design
  smell; the check confirmed it matches `BaseGameRules`'s contract across all
  four variants and that `hasValidMove` short-circuits on the first available
  move without cloning the board, only scanning every cell when the board is
  full.
- **Lessons / limitations:** The first draft of the HU28 tests expected
  `outcome` on `MoveResult` instead of `game.outcome`, missed calling
  `game.resolutionDone()` before checking `PlayingState` (D-22 `ResolvingState`
  lock), and placed an initial `2048` tile in the "emit only once" test (which
  correctly initialized `targetReached = true`). All three were fixed before
  committing.

### 2026-11-27 — Hexa Merge single undo (issue #78)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #78.
- **Prompt (paraphrase):** Plan and implement #78 (HU27, RN-31) through the
  four-gate harness: enable one level of undo in Hexa Merge restoring board,
  score, `targetReached` and the seeded random generator state, while keeping
  the undo allowance configurable as data.
- **Result:** `DEFAULT_MERGE_UNDO_ALLOWANCE = 1` and `undoAllowance?: number`
  in `MergeGameOptions`, `CommandHistory` wired in `startMergeGame` with
  `allowRedo: false`, and 6 new tests in `merge-game.test.ts`.
- **Team modifications:** The AI first proposed injecting a `CommandHistory`
  object via `MergeGameOptions.history`. The owner checked whether the number
  of undos should stay configurable as plain data (consistent with
  `boardRadius`, `initialTileCount`, `spawnWeights` and `targetTile`), and
  chose `undoAllowance?: number` with `DEFAULT_MERGE_UNDO_ALLOWANCE = 1`.
- **Lessons / limitations:** Because `#58` (`CommandHistory`), `#111`
  (`Snapshot<IRandomSource>` in `SourcedGameRules`) and `#79`
  (`MergeState.targetReached` and `FinishedState` defeat) were already in
  place, enabling undo in Hexa Merge required zero changes to the generic
  engine or `MergeRules`.

### 2026-11-25 — Generic Lines game rules over TCoord (issue #165)

- **Tool / model:** Antigravity (Gemini 4 Neon), cross-reviewed by Codex.
- **Issue / PR:** #165.
- **Prompt:** Parameterize `LinesGameRules`, `PlacePieceMove`, and
  `LinesGameState` over `TCoord extends ICoord` and `IPieceSource`, leaving
  `HexCoord`/`HexGeometry` in `createLinesGame`, and prove geometry
  independence with a non-hexagonal board test.
- **Result:** Exported generic `LinesGameRules<TCoord, TSource>`,
  `LinesGameState<TCoord, TSource>`, and `PlacePieceMove<TCoord>` with
  hexagonal defaults so existing callers remain unchanged, removed the
  `HexBoard` import from rules, and added a non-hexagonal board test verifying
  placement, line clearing, typed `LineCleared` events, scoring and tray refill.
- **Team modifications:** Follow-up requested on #165 after #188 merged.
- **Lessons / limitations:** Default type parameters preserve backwards
  compatibility with open Lines/Fit UI branches while allowing arbitrary
  `IBoardGeometry<TCoord>` boards without engine changes.

### 2026-11-25 — Navigation flow test and level-selection route (issue #97)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #97 (completes #90 navigation integration and #99 admin README note).
- **Prompt:** Connect `LevelSelectionView` into `RootNavigator` for
  level-based variants driven by `MENU_VARIANTS` configuration and add
  end-to-end navigation flow tests covering Home → level → game → result.
- **Result:** Added `LevelSelection` route, `LevelSelectionScreen` container
  with loading/error/retry states, `showStars` declarative config on
  `MENU_VARIANTS`, injectable `loadLevels` in `createAppServices`, visual
  polish in `LevelSelectionView`, four full navigation flow tests in
  `navigation-flow.test.tsx`, and the root `npm install` note in `README.md`.
- **Team modifications:** Kept `variantComponent` injectable on
  `RootNavigator` so end-to-end flows test real React Navigation transitions
  before every variant screen merges to `main`.
- **Lessons / limitations:** Tested with `@testing-library/react-native`;
  on-device gesture transitions remain part of physical Android QA.

### 2026-11-23 — Hexa Lines playable screen

- **Tool / model:** Codex.
- **Issue / PR:** #37 / screen draft #179 (integrates work from #33, #34 and #35).
- **Prompt:** Connect the existing Lines engine, preview and projection into
  a playable screen and verify the route from menu to result. Port the draft
  to #146's asynchronous command contract.
- **Result:** Added the presenter, the native board and tray, tap and drag
  input, and the finish-game integration. The compatibility pass unwraps
  successful results before navigation, handles controlled failures inline,
  and retains the result with a warning if the record cannot be saved.
  The finish command logs the game, outcome and save status.
- **Team modifications:** The reviewer requested typed previews and a
  logging aspect with an explicit allowlist.
- **Lessons / limitations:** Navigation and a seeded finishing move were
  tested with the React Native test renderer, including both Either branches
  and the save warning. Device drag remains a separate check. Records use the
  in-memory adapter pending #40.

### 2026-11-24 — Hexa Fit mobile screen

- **Tool / model:** Codex.
- **Issue / PR:** #87.
- **Prompt:** Connect the Fit screen to the generic rules and domain scoring.
- **Result:** Wired the offline session, board and tray, edit controls and
  clock into the native navigation and shared finish-game command.
- **Team modifications:** The #155 review requested Either handling, logging,
  domain scoring, generic coordinates and a configurable piece palette.
- **Lessons / limitations:** Before the route was wired, four navigation
  tests failed because Fit still opened a placeholder. Expo exported an
  Android bundle, but native touch and restart persistence remain unverified.

### 2026-11-24 — Seed settings use cases

- **Tool / model:** Codex.
- **Issue / PR:** #76 (application layer).
- **Prompt:** Validate seed changes using the documented game and level scopes.
- **Result:** Added the read and save commands behind an admin seed port.
  Validation rejects an empty Sort level or a seed outside the proposed
  unsigned 32-bit range, and preserves the server's forbidden response.
- **Team modifications:** None recorded.
- **Lessons / limitations:** The tests use an in-process port. Configured
  seeds on real devices require the backend endpoint and client wiring.

### 2026-11-24 — Admin seed settings HTTP and panel

- **Tool / model:** Codex.
- **Issue / PR:** #76 (panel and HTTP adapter).
- **Prompt:** Read and edit the published seed configuration through the
  admin endpoint contract.
- **Result:** Added the variant and level form, fixed and random modes,
  response parsing and permission feedback.
- **Team modifications:** None recorded.
- **Lessons / limitations:** Edge verified 403 and a level-scoped fixed
  seed update with simulated API replies. The deployed endpoint and the
  next-game effect are pending backend #28.

### 2026-11-27 — Remove instanceof from production code (issue #172)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #172.
- **Prompt (paraphrase):** plan #172 again from `main` through the harness
  (an earlier uncommitted attempt existed in the working tree), remove every
  `instanceof` from production code and the temporary ESLint exceptions.
- **Result:** `UnexpectedError` in `src/application/common/` used by both
  exception-handling aspects, `LoadLevelsUseCase` and
  `LoadProgressSummaryUseCase`; `String(error)` in the logging aspect's throw
  path and in `FinishGameUseCase`; `SessionState.outcome` with a `FinishedState`
  override so `GameEngine.outcome` delegates; `deliver()` rethrowing the
  original listener error; `HexCoord.equals(other: HexCoord)`; the #172 block
  removed from `eslint.config.mjs` and the legacy note from `AGENTS.md` §3;
  7 new tests and 10 updated assertions (`547 / 547` app, `28 / 28` panel).
- **Team modifications:** the owner had the earlier attempt saved as a patch
  and the task replanned from `main` instead of reusing it. When the planned
  `String(error)` changed the logged text of `Either.left` failures, he chose
  to keep `outcome.value.message` there, since the left value is already typed
  `Error`, and to use `String(error)` only for thrown `unknown` values. He
  checked that this rule still holds once #214 drops the `TError` generic.
- **Lessons / limitations:** `String(error)` on an `Error` adds its type
  (`"Error: disk full"`), which changed logged text and needed a decision;
  unexpected failures now carry that prefix and expected ones do not. The
  first commit header was rejected by commitlint (`application` is not a
  scope; header over 72 characters) and was fixed to `usecases`. Mutation
  checks: dropping `cause`, the `FinishedState` override, the original-error
  rethrow or the `HexCoord` parameter type each made a test or `tsc` fail.

### 2026-11-28 — Align CommandService with Either<Error, TResult> (issue #214)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #214.
- **Prompt (paraphrase):** explain why `CommandService` had three generics,
  trace where `TError` came from, then align the contract with the class
  pattern `Either<Error, TResult>` through the harness, keeping the name and
  without a `QueryService`.
- **Result:** the history showed `TError` came from the #146 issue text, not
  from class. `CommandService<TCommand, TResult = void>` and its async
  counterpart now return `Either<Error, TResult>`; the logging and
  exception-handling aspects lost `TError`; `LoadSeedConfigsUseCase` and
  `SaveSeedConfigUseCase` declare `SeedSettingsError` in their own `execute`;
  the panel's `SeedSettingsServices` uses two generics; `AGENTS.md` §4 and
  `docs/architecture.md` §2, §6 and D-23 updated; 2 new type tests
  (`555 / 555` app, `28 / 28` panel).
- **Team modifications:** the owner decided to follow the class pattern and
  checked with the AI that `TResult` already covers queries, so the name
  `CommandService` stays and no `QueryService` is added. When #76 started
  using `TError` the same day, he reviewed that new use and decided to go
  ahead, after the AI showed with `tsc` that a narrower return type keeps the
  error `code` on the concrete class. He also had #172 finished first,
  because it touched the same aspects.
- **Lessons / limitations:** an issue's text can introduce design that no
  decision records; tracing it through the issue, commit and `AI_USAGE.md`
  history settled it. Existing tests checked `code` with `toMatchObject`,
  which `tsc` does not check, so a typed test was added to protect the
  narrower return. Planned commits were merged into one because splitting
  the panel file would have left a commit that fails the panel type-check.
  One full-suite failure was seen once and never reproduced in 12 later
  runs; its name was not captured, so later runs use `--json`.

### 2026-11-28 — Hexa Merge screen with six-direction swipe and undo (issue #86)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #86.
- **Prompt (paraphrase):** review pending issues, verify the coordination risk
  of #37 remaining open while its UI pieces are already in `main`, and
  implement #86 (Hexa Merge screen with 6-direction swipe input and undo)
  through the four harness gates.
- **Result:** `MergeVariantFactory` with its high-score `MergeProgressModel`,
  optional `listeners` pass-through in `startMergeGame`, pure
  `resolveHexSwipeDirection` mapping 60° screen sectors to pointy-top
  `HexDirection` (D-21), geometry-agnostic `MergeGamePresenter<TCoord>`,
  passive `MergeGameScreen` wired into `composition-root.ts` and
  `VariantPlaceholderScreen.tsx`, and 21 new tests (`576 / 576` app).
- **Team modifications:** the owner checked the dependency status of `#37`
  against `main` before approving Gate 1, split delivery into atomic commits
  (domain/adapters, UI/wiring, review fixes, Gate 4 logs), and deferred a
  broader review of the test suite until after `#86` closes.
- **Lessons / limitations:** the first version of `MergeGameScreen` used fixed
  multipliers (`edge / 9.2`, `size * 8.6`) assuming a radius-2 hex board; the
  Gate 4 second-opinion `review` subagent caught this design-for-change gap,
  and board sizing was switched to compute bounds from projected coordinates.
  During `npm run test:coverage`, the intermittent Jest timeout previously
  observed on `main` was finally captured in
  `src/frameworks/ui/screens/LevelSelectionView.test.tsx`
  (`should_show_earned_stars_and_open_only_unlocked_fit_levels`, > 5000 ms).

### 2026-11-28 — Test Boundary, Fast Feedback and Testing API (issue #218)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #218.
- **Prompt (paraphrase):** audit the client test suite against the course
  testing standard (Clean Architecture Ch. 28 and Khorikov Ch. 2–4), clarify
  what plays the role of domain aggregates in HexaBlock (`GameEngine`,
  `LevelDefinition`, `PlayerProgress` — flat, never nested), and refactor the
  client suite through the harness.
- **Result:** moved all 70 non-UI test suites from `src/` to `test/` (plus
  `test/architecture/eslint-boundaries.test.ts`), removed the 8 slow React
  Native UI test files, switched Jest to `testEnvironment: 'node'` with
  `setupFiles: []` (cutting `npm test` from ~20 s with >5000 ms timeouts to
  3.6 s, `479 / 479` passing), enforced `TEST_BOUNDARY_PATTERN` in ESLint so
  `src/**` and `admin/src/**` can never import `test/` or `@test/*`, added
  `HexaMergeTestBuilder`, `LineSquareGeometry` and reusable application port
  fakes in `test/builders/`, consolidated the 6 Hexa Merge test files into
  `hexa-merge-game.test.ts` at the `GameEngine` session level, and updated
  `CONTRIBUTING.md` §5, `AGENTS.md` §4 and `aaa-test`.
- **Team modifications:** the owner verified before Gate 2 that `GameEngine`
  is a single generic aggregate parameterized per variant (not nested
  aggregates), notified the team before moving shared test files, and kept
  teammates' Fit/Lines/Sort suites intact in `test/` so they can adopt
  `test/builders/` without merge conflicts.
- **Lessons / limitations:** removing React Native UI tests alone still left
  `jest-expo`'s default `setupFiles` running (~8.3 s); overriding
  `testEnvironment: 'node'` and `setupFiles: []` while keeping `jest-expo`'s
  Babel TypeScript transform cut warm runs to 3.6 s with zero new
  dependencies. `CONTRIBUTING.md` and `aaa-test` are shared with
  `hexablock-backend`, so a twin update is needed there.

### 2026-11-28 — Constrain merge rules with `IMergeable<T>` (issue #221)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #221.
- **Prompt (paraphrase):** explain `IMergeable<T>` from `docs/architecture.md`,
  open a GitHub issue, and implement full `TCell extends IMergeable<TCell>`
  genericity across `MergeRules` and its helpers through the harness.
- **Result:** added `IMergeable<TSelf>` (`canMergeWith`, `mergeWith`) in
  `src/domain/engine/board/mergeable.ts`, implemented it in `Tile`,
  parameterized `MergeRules`, `mergeTiles`, `hasValidMove`, `spawnTile` and
  `MergeEvent` over `TCell` with an injected `IMergeTargetSpec<TCell, TTarget>`
  Strategy, wired `tileTargetSpec` in `merge-game.ts`, and added a session-level
  test with a non-numeric `LetterTile` (`480 / 480` app tests passing).
- **Team modifications:** the owner chose full cell-type genericity over a
  partial refactor limited to helper functions, and approved creating `#221`
  first to keep branch traceability.
- **Lessons / limitations:** the Gate 4 second-opinion `review` subagent caught
  three small polish items missed in the first commit: `MergeTargetSpec` lacked
  the `I` Strategy prefix (`IMergeTargetSpec`), `merge-rules.ts` and
  `merge-tiles.ts` still carried `import type { Tile }` defaults despite
  claiming `merge-game.ts` was the sole chooser of `Tile`, and the new test
  name omitted `_when_<condition>`. All three were fixed before opening the PR.

### 2026-11-28 — Register and log in from the app (issue #62)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #62.
- **Prompt (paraphrase):** implement HU30 (register and log in from the app,
  CU-10, CU-11, RN-32, decision 22) through the harness, explaining each design
  choice before deciding it.
- **Result:** `CredentialPolicy` in `src/domain/account/` (contract limits as
  data, UTF-8 byte count per RFC 3629), the `IAccountRegistration` and
  `IAuthSessionStore` ports, `LoginUseCase` with a list of allowed roles,
  `RegisterUserUseCase` and `LogoutUseCase`, `HttpAuthService` for the app,
  a `SecureStoreAuthSessionStore` adapter on `expo-secure-store`,
  `AccountPresenter` and `AccountScreen`, the panel's `MemorySessionStore`,
  docs, and 33 new tests.
- **Team modifications:**
  - The owner chose a list of allowed roles over a single optional role, so a
    future role is one more entry.
  - He approved `expo-secure-store` after checking that it ships inside the
    APK and is not limited to Expo Go.
  - He checked how the account session relates to local progress and saved
    games, and decided to keep them separate but keyed by an owner. This added
    `userId` to `AuthSession` and an open question on #74 about in-progress
    games on logout.
  - He added `expiresAt` to the session, so a stored session can be resumed
    after closing the app and an expired one is not treated as active.
  - He chose splitting the auth port by ISP over a placeholder `register` in
    the admin panel.
  - He kept the strict format rules on login against the review's suggestion to
    check only non-empty fields, as a deliberate standard; the trade-off is
    written in `use-cases.md`.
- **Lessons / limitations:** the Gate 4 `review` subagent found that the app
  adapter accepted a token the server returned already expired, which the
  panel adapter rejected. It also found that the request timeout had no test
  and that a success test depended on the real date. All were fixed before the
  PR. `npx expo install` left `app.json` in a format Prettier rejected, and the
  pre-commit hook caught it. The secure-store adapter was unit-tested with an
  injected fake storage. The real Keystore still needs a check on a device.

### 2026-11-29 — Submit finished game scores (issue #75)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #75.
- **Prompt (paraphrase):** implement T29 (queue and send finished game scores
  to `POST /scores`, CU-13, RN-39, RN-43) through the harness, explaining
  each design choice before deciding it.
- **Result:**
  - `ISyncQueue` split into `IScoreSubmissionQueue` and `IProgressSyncQueue`.
  - New ports: `IPendingScoreStore`, `IScoreApi` and `IIdGenerator`.
  - `SubmitPendingScoresUseCase`, the `ScoreSubmissionQueue` outbox,
    `HttpScoreApi` and an `expo-crypto` id generator.
  - The `SessionStarted` domain event and `InMemoryEventBus`.
  - Docs and 28 new tests.
- **Team modifications:**
  - The owner chose to keep the queue in memory behind a port until the local
    storage of #40, instead of picking a storage library ahead of that issue.
  - He approved `expo-crypto` for the `sessionId`, so two players never share
    an id.
  - He chose splitting the queue port by ISP.
  - He chose tagging each queued score with its `userId`, so it is only sent
    with that account.
  - He decided that logging out also deletes suspended games; this was
    recorded on #74.
  - He rejected a callback from the account presenter to the score queue as
    the way to send scores after logging in. The team's convention is that
    layers notify each other through events (Observer), so the use cases now
    publish `SessionStarted` and the composition root subscribes. Callbacks
    stay limited to UI components.
- **Lessons / limitations:**
  - The Gate 4 `review` subagent found that two submissions started together
    (finishing a game while logging in) could send the same score twice.
    Submissions now run one at a time.
  - It also found an untested guard against unhandled rejections and an
    integration test that waited on a timer instead of a deterministic
    signal. All three were fixed before the PR.
  - Pending scores are lost if the app closes before sending, until #40.

### 2026-11-29 — Share pr-review and write decisions back (issue #167)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #167, twin of backend #58.
- **Prompt (paraphrase):** close the remaining criteria of the reviewer
  skills issue through the harness, comparing each criterion with what
  `main` already has.
- **Result:**
  - The `pr-review` skill and its read-only subagent moved into both
    repositories and are listed as shared.
  - The decisions rule in `CONTRIBUTING.md` §3 and `AGENTS.md` §3, and a
    **Decisions** section in the PR template.
  - Gate 1 says whether a task differs from the plan or a decision; gate 4
    runs `review`; the reviewer drafts with `pr-review`.
- **Team modifications:**
  - The owner kept the single `review` skill of 2026-11-26 instead of the
    two separate reviewer skills the issue first proposed.
  - He chose to share `pr-review` in both repositories, so every teammate
    reviews in the same format.
  - He left the four backend cast exemptions to backend #51.
- **Lessons / limitations:**
  - The agent's first commit messages used the scope `harness`, which
    commitlint rejects; they were rewritten with `docs`.
  - Dry run of the repository copy on client #154, with no hint: it found
    the overlap with #160, #178 and #181 (check 5) and the Fit formula of
    the open decision 8 (check 4), and reminded the reviewer to write their
    own finding first.

### 2026-11-29 — Save progress and records locally in SQLite (issue #40)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #40 (HU29, D-06), taken over from KeneFu with his agreement.
- **Prompt (paraphrase):** implement local persistence with SQLite through
  the harness, explaining each design choice before deciding it.
- **Result:**
  - `ISqlDatabase` (the part of SQLite the adapters use) and `SqliteSchema`,
    which migrates once per phone with `PRAGMA user_version`.
  - `SqliteProgressRepository` (tables `progress` and `level_progress`,
    `save` in one transaction) and `SqlitePendingScoreStore` (the score
    outbox of #75, now kept across launches).
  - `ExpoSqliteDatabase` on `expo-sqlite`, wired in the composition root.
  - D-06 recorded as taken in plan §7 and architecture §10.
  - 20 new tests: integration tests on Node's built-in SQLite, in memory and
    in a temporary file for "survives closing the app".
- **Team modifications:**
  - The owner chose two tables over one JSON column, so the data uses
    SQLite as a relational database.
  - He checked the integration tests against the course's testing
    standard (Fast Feedback, Khorikov): repositories are tested against a
    real database in memory, while use cases keep their fakes. The 13
    SQLite tests run in under a second.
  - He approved `expo-sqlite`, `expo-asset` (needed by `expo-sqlite` and only
    nested inside `expo`) and `@types/node` for the tests.
  - He approved running statements in turns with `withTransactionAsync`
    instead of the planned `withExclusiveTransactionAsync`, which makes other
    writes fail while it is open.
  - From the gate 4 review he chose to refuse decimal numbers when storing,
    so one bad value can never block the outbox.
- **Lessons / limitations:**
  - `expo-sqlite` needs the native module, so the composition tests now
    receive Node's SQLite; the phone's file is only exercised by hand.
  - The gate 4 `review` subagent found the two pending score stores
    disagreeing on a repeated `sessionId`, a newer database accepted
    silently and decimals blocking the outbox; all were fixed.
  - One test first waited on timing instead of a signal and hung; it was
    rewritten to wait until the transaction was open.
  - `InMemoryPendingScoreStore` is now used only by tests and should move to
    `test/builders` (follow-up).

### 2026-11-29 — Decision 23: web build for iOS with Skia (issue #107)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #107.
- **Prompt (paraphrase):** evaluate how iOS players can play the game, test
  Skia on the web, and record decision 23.
- **Result:**
  - A local web spike, not pushed: the Skia spike of #130 on
    `react-native-web`, with Skia loaded before its screen and a web
    placeholder for storage.
  - A temporary public link, so a teammate could test it on an iPhone.
  - D-24 in architecture §10, decision 23 taken in plan §7, requirements §1
    and S-02 updated.
- **Team modifications:**
  - The owner kept the web build as part of the delivery: it is the team's
    way to reach iOS, which the statement requires.
  - He pointed out that the Skia measurement on Android (#11) was already
    done, which corrected a draft that treated it as pending.
  - He chose to test the web build himself and decide as task owner,
    instead of waiting for answers; he ran it on GNOME Web and on his phone,
    and KeneFu ran it on an iPhone.
  - He reported that the main menu carousel does not swipe on the mobile web
    and that the dragged piece disappears at the canvas edge; both became
    rules in D-24.
- **Lessons / limitations:**
  - The first draft of the decision assumed the board did not use Skia yet
    and proposed keeping plain `View`s; it was rewritten once the #11 result
    was checked.
  - `expo-sqlite` does not bundle on the web without extra Metro setup, so
    the web build needs its own storage adapters.
  - The iPhone test had short drags and no device model or iOS version.

### 2026-11-29 — Sync progress with a retry queue (issue #74)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #74 (HU31, CU-12).
- **Prompt (paraphrase):** implement the progress sync through the harness,
  asking before each design choice.
- **Result:**
  - The progress sync outbox in SQLite, with one entry per account and
    variant, and migration 2 of the local database.
  - `SyncProgressUseCase` (`PUT /progress`) and `PullProgressUseCase`
    (`GET /progress` when a session starts).
  - `HttpProgressApi`, which translates between the domain and the contract.
  - Two aspects: retries with growing waits, and one run at a time.
  - Triggers: finishing a game, a session starting, and opening the app
    (`onAppOpen`).
  - 32 new tests, plus docs (CU-12, ports, §6, D-06).
- **Team modifications:**
  - The owner split the logout of RN-42 into its own issue, to keep the PR
    reviewable.
  - He pointed out that no level is completed with 0 stars. That showed the
    domain's 0 meant "this variant has no stars" (Hexa Sort). He kept the
    domain's structure unchanged and limited `null` to what is stored and
    sent, so storage got migration 2 and the translator maps 0 to `null`.
  - He chose to name that value once in the domain (`NO_STARS`).
  - From the gate 4 review, he chose to fix the repeated retry cycles in this
    issue with a one-run-at-a-time aspect.
- **Lessons / limitations:**
  - The gate 4 `review` subagent found a race. A game finishing while its
    progress was being sent lost the newer progress, because the answer was
    merged into the copy that had been sent. It also found that an expired
    token was tried once per game, and that building the services started a
    sync as a side effect. All were fixed with tests.
  - The composition tests at first left retry timers running after they
    ended. They now use a fake progress API.
  - A mutation check hung, because a test helper waited in an unbounded loop
    that never let Jest's timeout fire. The helper now gives up after a fixed
    number of turns.
  - "Regaining the connection" is not detected yet; it needs a new library.
  - The Fit demo's level ids are not server UUIDs, so the server rejects them
    (logged and dropped) until the real levels arrive with #91.

### 2026-11-30 — Hexa Sort game screen (issue #88)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #88.
- **Prompt (paraphrase):** build the Hexa Sort game screen, so a player can
  place stacks and watch the cascade, following the harness and the
  course's testing architecture.
- **Result:**
  - `cascadeFrames`, which replays the `StackMerged` and `GoalCompleted`
    events as boards, ending on the board the engine kept.
  - `SortGamePresenter`, which keeps the session `resolving` until the
    screen has shown every step (D-22, RN-06), and returns each step with
    the chips that moved, from which cell to which.
  - `SortGameScreen` and `ColorStackCell`: drag of the tray stack with
    `react-native-gesture-handler` (D-24), and the moved chips flying to
    their target along a small arc.
  - A temporary demo level, so Level Selection can open Hexa Sort before the
    10 levels of #89.
  - Tests through `HexaSortTestBuilder` and `ColorStackMother` (Builder and
    Object Mother), with RED observed first and mutation checks.
- **Team modifications:**
  - The owner noticed that #89 (the levels) is blocked by backend #32 and
    chose to go on with a demo level instead of waiting.
  - He asked that every new test use the course's Testing API.
  - He tested the screen on his iPhone: the cascade was visible and taps
    were ignored while it resolved. He then asked for drag and drop instead
    of taps, and chose `react-native-gesture-handler` over `PanResponder`,
    because D-24 requires it for the web build.
  - He said the empty cell a cascade leaves between two stacks looked bad.
    Once it was shown that RN-21 asks for it, he chose to improve the
    animation (the flying chips) instead of changing the rule.
- **Lessons / limitations:**
  - The AI wrote the presenter before its tests; it noticed, removed the
    code, watched the tests fail and restored it.
  - Rebasing on `main` after #40 broke one test, because the app now opens
    Expo SQLite; it passes the Node SQLite database, as #40's tests do.
  - The gesture-handler 3 API was read from the package's own type
    definitions. The drag and the flight have no automated test (the project
    has no component tests); they were checked only on the owner's iPhone.
  - `expo start --tunnel` did not work on Windows; the phone connected over
    the LAN once the VPN was off.
  - The demo level id (`sort-demo`) is not a server UUID, so the progress
    sync of #74 is rejected for it (logged and dropped) until #89.

### 2026-11-30 — Move the Hexa Sort specs to the Testing API (issue #225)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #225.
- **Prompt (paraphrase):** move `hex-sort-game.test.ts` and
  `sort-progress-model.test.ts` to the course's Testing API (Builder and
  Object Mother) without deleting or weakening any test.
- **Result:**
  - `HexaSortTestBuilder.buildGame()` and `SortGameScenario`, with givens
    in the game's language (`givenTowerForTheTray`,
    `givenEveryCellFilledBut`, `givenATwoColourTray`...), replacing the
    loose helpers.
  - `ColorStackMother` takes the colour count instead of assuming four.
  - `aSortProgress` and `aSortWin` Object Mothers.
  - The two specs rewritten with the same 29 test names.
- **Team modifications:**
  - The owner approved extending the existing `HexaSortTestBuilder`
    instead of the separate `SortGameTestBuilder`, `SortBoardMother` and
    `PlayerProgressMother` the issue named, so one game has one builder
    and the mothers follow the repository's style.
- **Lessons / limitations:**
  - The proof that no test was weakened is the same count (29) and one
    mutant per spec file: a victory that needs `>` instead of `>=` and an
    equal score counted as a record. Both were caught.
  - The other six Hexa Sort specs still use their own setup; they were out
    of the issue's scope.

### 2026-11-30 — Leaderboard screen per variant and level (issue #85)

- **Tool / model:** Antigravity (Claude Opus 5.5, Gemini 4 Neon).
- **Issue / PR:** #85 (`HU32`, CU-14).
- **Prompt (paraphrase):** check whether #85 is unblocked by backend #33, plan
  it through gate 1 of the harness with explicit design choices, implement the
  leaderboard port, use case, AOP aspects, HTTP adapter, presenter, passive
  view and navigation wiring, and run the gate 4 review.
- **Result:**
  - `ILeaderboardApi` and `HttpLeaderboardApi` (Anti-Corruption Layer reading
    `GET /leaderboard/{gameId}?levelId=`, validating every field and mapping
    `401` / `400` / `404` / timeout without reading server text, decision 22).
  - `GetLeaderboardUseCase` (CU-14), `AsyncAuthorizationCommandServiceDecorator`
    (RN-35) and `AsyncCachingCommandServiceDecorator` (1-minute TTL, caching
    only `ok` results), wired in `composition-root.ts` with authorization
    outside the cache and `SessionStarted` clearing the cache.
  - `LeaderboardPresenter`, passive `LeaderboardView`, `LeaderboardScreen`,
    `Leaderboard` stack route, and entry buttons from both the main menu and
    the game result screen.
  - 34 new unit and integration tests (`636 / 636` app) plus `architecture.md`
    and `use-cases.md` updates.
- **Team modifications:**
  - Chose online + short in-memory cache aspect (~1 min) and deferred the
    CU-14 A2 dated SQLite copy.
  - Chose to introduce `AsyncAuthorizationCommandServiceDecorator` scoped to
    `GetLeaderboardUseCase` without refactoring Sync/Pull/SubmitScores.
  - Confirmed both entry points (main menu button next to Account/Settings
    and post-game button on `GameResultScreen`) and renamed the planned port
    from `ILeaderboardRepository` to `ILeaderboardApi` for consistency with
    `IScoreApi` and `IProgressApi`.
  - Gate 4 `review` subagent caught that swapping authorization and caching
    in `composition-root.ts` had no logout regression test, plus four untested
    presenter branches (`session-expired`, `not-found`, empty table, `Left`);
    all five tests were added before opening the PR.
- **Lessons / limitations:**
  - Ordering authorization *outside* the cache is load-bearing for RN-35
    after logout and needs an explicit composition-root test.
  - `Array.isArray` on a `T | readonly T[]` union widened to `any[]` under
    strict ESLint (`no-unsafe-assignment`); narrowing via `'status' in answers`
    kept full type safety without casts.

### 2026-11-30 — Android APK on releases (issue #39)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #39, PR #237.
- **Prompt (paraphrase):** build the Android APK in GitHub Actions with
  `expo prebuild` and Gradle when a version tag is pushed, and attach it to
  the GitHub Release.
- **Result:**
  - `.github/workflows/release-apk.yml`: a `build` job (read-only) and a
    `release` job, the only one allowed to write, which runs on `vX.Y.Z`
    tags.
  - Pull requests that change the workflow, `app.json`, the dependencies
    or the assets build the APK as a workflow artifact, so a broken native
    build shows up before a release.
  - The version and Android `versionCode` come from the tag
    (`v1.2.3` -> `10203`); malformed tags fail before Gradle runs.
  - `android.package` `com.hexablock.suite` in `app.json`; README section
    on downloading and installing the APK.
- **Team modifications:**
  - The owner chose the package id and signing with the debug key of
    Expo's template (installable without secrets, not for Google Play).
  - The owner installed the APK on a Redmi phone and tested it: the games
    play and login works once the Render instance is awake.
- **Lessons / limitations:**
  - The first build passed in CI on the first try (run 46520752332 on
    `3317457`, 10.6 minutes); the build after the review fixes passed too
    (run 46534673392 on `ca81ed2`, 13.7 minutes). The phone test used the
    APK from `3317457`. Before
    the phone test, the APK was inspected without installing it: package,
    Hermes bundle, inlined API URL, ARM libraries and v2 signature.
  - The phone could not log in at first ("could not reach the server")
    while the browser reached the API. The cause was the free Render
    service sleeping: it took 53 seconds to wake up and the client gives
    up after 10. That is outside this issue; it is proposed as a team
    decision (keep-alive ping, longer client wait, or a paid plan).
  - Gentle AI's review flagged the run-number `versionCode`, the narrow
    pull request trigger and loose tag checks; those were fixed. Its
    warning that the debug key lets anyone sign an "update" was kept as a
    documented choice.

### 2026-11-24 — Fit level validation against the proposed format

- **Tool / model:** Codex, Antigravity (Gemini 4 Neon).
- **Issue / PR:** #72 and #165 (validator).
- **Prompt:** Connect the validator to the shared solver and check its payload.
- **Result:** The generic validator accepts injected geometry, catalog and
  coordinate parser. It rejects unknown spec, cell and threshold fields and
  non-object specs via `validateSpec(unknown)`. Moved validator tests under
  `test/domain/variants/hexa-fit/`.
- **Team modifications:** The #139 review requested injected dependencies.
- **Lessons / limitations:** The previous validator accepted the three
  unknown-field fixtures. Those now fail validation, and the valid
  catalog example still produces a solution. Aligned with backend #66.

### 2026-11-24 — Local Fit level editor

- **Tool / model:** Codex, Antigravity (Gemini 4 Neon).
- **Issue / PR:** #92 (draft and validation).
- **Prompt:** Draw the figure, edit catalog pieces and thresholds, persist
  the draft locally and show the solution.
- **Result:** Added the editor behind admin sign-in alongside SeedSettings
  and reused the shared validator without inventing publication metadata
  for drafts.
- **Team modifications:** Integrated onto #192's session-aware admin panel
  and current `LoginUseCase` wiring.
- **Lessons / limitations:** Edge verified keyboard input, an invalid area,
  a solved figure and reload recovery with a simulated admin response.
  Remote publishing depends on backend `FitSpecV1Validator` (#34).

### 2026-12-01 — Guide to add a fifth variant (issue #64)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #64 (branch `docs/64-fifth-variant-guide`).
- **Prompt (paraphrase):** do issue #64 on its own, with approval for every
  gate given in advance; leave a summary for the owner.
- **Result:** a throwaway rehearsal (a one-file `hexa-paint` variant,
  registered and run through type-check, lint and tests, not committed) and
  the guide rewritten from what it showed: the list of new files, touched
  files and untouched files, a rehearsal procedure with a log, and the
  `add-variant` skill aligned with it.
- **Team modifications:** none yet; pending the owner's review. The
  rehearsals of 12-11 and 12-12 (second acceptance criterion) are the
  team's.
- **Lessons / limitations:**
  - The old guide described a presentation registry (`ICellRenderer`,
    `IInputMapper`) that does not exist, and the skill asked for a cast that
    `AGENTS.md` forbids; both now say what is built and what is planned.
  - The rehearsal found two menu tests coupled to the real variant list and
    a screen that branches on `gameId`; they are documented, not changed.

### 2026-12-01 — Log out and erase the account's data (issue #231)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #231 (branch `feat/231-logout-erases-account-data`).
- **Prompt (paraphrase):** do issue #231 on its own, with approval for every
  gate given in advance; respect SOLID, the layers and ports, clean tests
  without structural coupling; leave a summary of what, why, how and
  implications for the owner to review the next day.
- **Result:** the `IAccountLocalData` port, implemented by the SQLite score
  and progress sync outboxes and the progress repository; `LogoutUseCase`
  (send, count what is left, confirm, erase, clear the session); the
  confirmation step in `AccountPresenter` and `AccountScreen`; a
  `LogoutScenarioBuilder` that runs the real sync and score submission on
  fake ports; adapter and composition-root tests.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - The retry aspect around the sync would make an offline logout wait
    about a minute, so logging out uses the same sync instance with a single
    attempt. Without that the use case tests would still pass: it is a
    wiring decision, explained in the composition root.
  - Saved progress has no owner column, so "the account's progress" is all
    of it; this relies on a guest's progress being merged at login (CU-12
    A3).

### 2026-12-01 — Refresh levels and seed config (issue #91)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #91 (branch `feat/91-refresh-content`).
- **Prompt (paraphrase):** do issue #91 on its own, with approval for every
  gate given in advance; respect SOLID, the layers and ports, clean tests
  without structural coupling; leave a summary for the owner.
- **Result:** `RefreshContentUseCase` and its ports (`ILevelCatalogApi`,
  `ILevelStore`, `ISeedConfigApi`, `ISeedConfigStore`), SQLite migration 3
  with the level and seed configuration stores, `HttpLevelCatalogApi`,
  `HttpSeedConfigReader.fetch`, `CombinedLevelRepository`, the wiring on app
  open and the level selection refresh, with a `ContentRefreshBuilder` in the
  Testing API.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - Only the Hexa Fit validator exists (#72, merged while this branch was
    open, so the branch was rebased and wires it); Hexa Sort levels are
    rejected and logged until #89 adds its validator. The use case tests use
    a fake validator.
  - Games now read the stored seed configuration instead of asking the
    server at start (CU-01 step 4): the first game after installing, before
    any refresh, is random.
  - Migration 3 may collide with another branch that also adds a migration;
    whoever merges second appends theirs as the next version.

### 2026-12-01 — Spanish and English (issue #66)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #66 (branch `feat/66-language-switch`).
- **Prompt (paraphrase):** do issue #66 on its own, with approval for every
  gate given in advance and the recommended options; respect SOLID, the
  layers and ports, clean tests; leave a summary for the owner.
- **Result:** the language rule in the domain (RN-41), two use cases, two
  ports and their adapters (`expo-localization`, SQLite), the typed catalogs
  in English and Spanish, `LanguageTexts` and `LanguageProvider` (Observer),
  every presenter and screen reading the catalog, and the settings screen.
  Decision 16 of the plan taken as D-26.
- **Team modifications:** none yet; pending the owner's review, especially
  the Spanish wording.
- **Lessons / limitations:**
  - `npx expo install` could not reach Expo's API from the cloud session;
    the package was added with npm at the SDK 58 line (`~58.0.5`). Worth
    running `npx expo install --check` locally.
  - The engine's move rejection reasons are English text inside the domain;
    translating them needs reason codes in the domain (a public interface
    change), so it was left out and the screens show a fixed message.
  - Migration 3 collided with #91, which also added one; at integration the
    settings table became migration 4.
  - Not tried on a phone: only type-check, lint and tests ran.

### 2026-12-02 — Sort stacks as hex towers (issue #249)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #249 (branch `feat/249-sort-chip-tower`).
- **Prompt (paraphrase):** the owner did not like the thin bars inside the
  Hexa Sort cells and wanted the stack filled like the hex sort games
  online.
- **Result:** a pure layout function (`chipTowerLayers`) with a Testing
  API builder and mutants, `ChipStack` drawing hex tiles with a darker edge,
  the board drawn top to bottom, three HTML mock-ups to choose the look, and
  follow-up issue #250.
- **Team modifications:** the owner rejected two versions on the phone (a
  tower kept inside its cell, then tiles filling the whole cell, which hid
  both the cell lines and the stack) and picked the online look from the
  mock-ups. He also pointed out that the game must work with other cell
  shapes; the AI checked that positions already come from the injected
  projection but every screen still paints `HexCell`, and opened #250.
- **Lessons / limitations:**
  - Tuning a look blind on the phone wasted two rounds; side-by-side
    mock-ups settled it at once.
  - The AI removed a guard as dead code after a mutant survived; a review
    found that it protected a cell not measured yet (size 0 gave NaN). A
    surviving mutant can mean a missing test, not dead code.
  - Only the layout is unit tested; the drawing was checked by eye.

### 2026-12-02 — Sort level validator and Kenneth's four levels (issue #89)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #89 (branch `feat/89-sort-levels`).
- **Prompt (paraphrase):** start with four Hexa Sort levels that grow in
  difficulty.
- **Result:** a generic Sort level spec v1 validator and reader with a
  Testing API builder and one mutant per rule; four level designs measured
  with two throwaway bots (random and greedy, 300 seeds each); a PowerShell
  script the owner ran to publish them one by one; the bundled files and a
  test that validates every file of the folder.
- **Team modifications:** the owner published the levels himself with his
  admin account, so no credential went through the AI. The wiring into the
  game was postponed until the open PRs #247/#248 merge.
- **Lessons / limitations:**
  - Publishing first showed `404`: the Render service had never deployed
    after its creation (auto-deploy is not reaching it). The owner ran a
    manual deploy; the permanent fix needs the repository owner.
  - The first script read the level list wrongly (the answer is
    `{ "levels": [...] }`) and re-encoded the server's answer with
    PowerShell 5.1; both were fixed before they mattered.
  - A surviving mutant (a stack with an unknown field) showed a missing
    test, which was added.
  - The AI wrongly told the owner that PRs #247/#248 were not Ronald's; the
    GitHub login PepeTza is Ronald.
  - The bots only show that the curve grows; real players have not tried
    the levels.

### 2026-12-02 — Hexa Sort level editor (issue #93)

- **Tool / model:** Claude Code (claude-opus-5-5).
- **Issue / PR:** #93 (branch `feat/93-sort-level-editor`).
- **Prompt (paraphrase):** build the panel's Sort level editor with seed
  mode that publishes through the API.
- **Result:** the `ILevelPublisher` port and `CreateLevelUseCase` (CU-17),
  the panel's HTTP adapter, the editor and its wiring, with tests through
  the real use case and validator and one mutant per rule.
- **Team modifications:** the gate 4 review found that an accepted level
  whose answer could not be read was reported as "Nothing was published",
  which could make the admin publish it twice (a level is final); the
  editor built its own validator and repeated the spec's fixed values; it
  asked to confirm before validating; the new port was missing from the
  ports table. All were fixed. Checking `seedConfig` per game was left for
  after #248's seed scope.
- **Lessons / limitations:**
  - Once a server call may have succeeded, an error message must not say
    it failed; the `try` now covers only the network call.
  - Not tried against the real server: publishing from a test would leave
    a permanent level.

### 2026-12-02 — Draw Hexa Lines with Skia and move menu to gesture-handler (issue #229)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #229 (first screen PR: Hexa Lines + MainMenuView).
- **Prompt (paraphrase):** add `@shopify/react-native-skia`,
  `react-native-reanimated` and `react-native-worklets`, extract a
  geometry-agnostic Skia board renderer, migrate `LinesGameScreen` to Skia
  + `Gesture.Pan()` without canvas clipping, and replace `PanResponder` in
  `MainMenuView` with `usePanGesture`.
- **Result:**
  - Installed `@shopify/react-native-skia@2.14.0`,
    `react-native-reanimated@4.7.1`, and `react-native-worklets@0.13.0`
    matching the verified Expo SDK 58 spike (#11, D-17, D-24).
  - Created `SkiaHexCanvas` in `src/frameworks/ui/components/` batching hex
    cells by fill color into `SkPath` layers and translating floating dragged
    pieces on the Reanimated UI thread via `useDerivedValue`.
  - Migrated `LinesGameScreen` from 3-View `HexCell` and `PanResponder` to a
    full play-area `SkiaHexCanvas` with `Gesture.Pan()` + `scheduleOnRN`
    (only triggering React state updates when hovered anchor coords change),
    preserving tap-to-place accessibility targets and zero `HexCoord` imports.
  - Replaced `PanResponder` and touch handlers in `MainMenuView` carousel
    with `usePanGesture` (`activeOffsetX` / `failOffsetY`).
- **Team modifications:** Kept `HexCell.tsx` untouched for Fit until the
  follow-up Fit Skia PR, and left Merge and Sort screens to their owners.
- **Lessons / limitations:** Local Jest runs `753 / 753` domain,
  application, adapter and composition tests; native Skia drawing and APK
  packaging are verified through CI (`app`, `admin`, `release-apk`).

### 2026-12-02 — Game screen registry (issue #241)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #241 (branch `refactor/241-game-screen-registry`), first
  of five stacked issues (#241, #242, #95, #96, #118).
- **Prompt (paraphrase):** do the five issues one after another, each in its
  own branch and draft PR stacked on the previous one, with approval for
  every gate given in advance and the recommended options; respect SOLID,
  the layers and ports, no casts, clean tests without structural coupling;
  run the `review` agent at gate 4 and leave a summary in Spanish for the
  owner on each PR.
- **Result:** `GameScreenRegistry`, a screen factory in each of the four game
  screens, `appVariants` in the composition root (factory and screen
  registered together), `VariantScreen` without branches, the invariant test
  and an Object Mother for the wired app; the fifth-variant rehearsal
  repeated with a playable `hexa-paint` (not committed); `EXTENSIBILITY.md`,
  the `add-variant` skill, D-27, plan decision 25 and the diagram updated.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - The end-of-game integration tests called `startLines` on `AppServices`;
    they now get the app's own Lines start function through the wiring the
    composition root hands its variants. The `review` agent noticed that a
    first version built the presenter in the test, which no longer covered
    the app's entry.
  - The `Variant` route still needs a typed start per variant inside the
    composition root; the finer `ICellRenderer` / `IInputMapper` registry
    stays planned.
  - Rebased onto `main` after #229 (Hexa Lines on Skia): since the
    composition root imports the game screens, the composition-root tests
    now load the Skia screen. Jest maps Skia, Reanimated and Worklets to
    import-only stand-ins (`test/support/native-modules/`) and runs Gesture
    Handler's own `jestSetup`; their official mocks need a native runtime.
    No test draws a screen, and the type-check still uses the real types.

### 2026-12-02 — Settings with sound effects and music toggles & audio (issue #65)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** #65 (HU05, RF-18, RN-41).
- **Prompt (paraphrase):** implement sound effects and music toggles with
  persistence in the local `settings` SQLite table and audio playback via
  `expo-audio` behind Clean Architecture ports, with unit and integration
  tests under `test/`, decision 16 recorded in `implementation-plan.md` §7
  and `architecture.md` §2/§10.
- **Result:** `AudioSettings` and `AudioSettingsChanged` in
  `src/domain/settings/`; `IAudioSettingsStore`, `IAudioPlayer`,
  `LoadAudioSettingsUseCase`, and `UpdateAudioSettingsUseCase` in
  `src/application/`; `SqliteAudioSettingsStore` (keys `sound_effects` and
  `music` in `settings`), localized strings (`en`/`es`), and audio toggles in
  `SettingsPresenter`; `ExpoAudioPlayer` (`src/frameworks/audio/`) with
  original synthesized PCM WAV assets (`assets/sounds/*.wav`), startup
  loading in `App.tsx`, accessible `Switch` controls in `SettingsScreen`,
  event-driven move/victory/defeat cues in `composition-root.ts`, and 15 new
  tests under `test/` (768/768 app tests passing).
- **Team modifications:** none yet; pending human review on branch
  `feat/65-audio-settings`.
- **Lessons / limitations:**
  - `expo-audio`'s `ExpoAudio.js` patches `AudioModule.AudioPlayer.prototype`
    at module import time, which throws in Node Jest (`setupFiles: []`).
    Lazily loading `expo-audio` via dynamic `import('expo-audio')` inside
    `ExpoAudioPlayer` keeps Node tests fast and green while allowing real
    device playback.
  - Because `ILanguageSettingStore` already defines `load()` / `save()`, a
    dedicated `SqliteAudioSettingsStore` implements `IAudioSettingsStore` on
    top of the shared `settings` table without overloading `load()`.
  - Checked with Jest/lint/typecheck; not yet tested interactively on a
    physical device.

### 2026-12-02 — Host the admin panel on GitHub Pages (issue #77)

- **Tool / model:** Antigravity (Gemini 4 Neon).
- **Issue / PR:** #77 (T37, branch `chore/77-panel-github-pages`).
- **Prompt (paraphrase):** configure the admin panel Vite base path and add a
  GitHub Actions workflow to build and deploy `admin/dist` to GitHub Pages,
  record decision 15 in the docs, and verify locally.
- **Result:** parameterised `base` in `admin/vite.config.ts` via
  `VITE_BASE ?? '/'`, added `.github/workflows/deploy-panel.yml` building with
  `VITE_BASE=/hexablock-client/` and the Render API URL and deploying via
  `actions/configure-pages@v5`, `upload-pages-artifact@v3` and
  `deploy-pages@v4`, and recorded decision 15 in `docs/implementation-plan.md`
  and `docs/architecture.md`.
- **Team modifications:** recorded the hosting decision under `D-18` in
  `docs/architecture.md` §10 instead of claiming `D-27` to avoid colliding
  with parallel PRs `#247`/`#248`.
- **Lessons / limitations:**
  - GitHub Pages serves the repository site under `/hexablock-client/`, so
    `VITE_BASE` must be set at build time while Render `CORS_ORIGINS` only
    needs the origin (`https://pepetza.github.io`); live deployment still
    requires enabling GitHub Pages (source: GitHub Actions) in repository
    settings and configuring `CORS_ORIGINS` on Render.

### 2026-12-02 — Publish Hexa Fit levels from the admin panel

- **Tool / model:** Codex (GPT-6).
- **Issue / PR:** Client #92.
- **Prompt:** Wire the Fit editor to the existing publication use case and test
  validation, confirmation, success, and errors.
- **Result:** The admin panel shares the Fit validator between the editor and
  the use case and publishes with the signed-in admin's token.
- **Team modifications:** The task owner specified the flow and test cases.
- **Lessons / limitations:** Tests use simulated publisher responses. Live
  publication waits for the backend to register `FitSpecV1Validator` (#34).

### 2026-12-02 — Draw Hexa Fit with Skia (issue #229)

- **Tool / model:** Codex (GPT-6).
- **Issue / PR:** Client #229, second renderer migration.
- **Prompt:** Migrate Fit to the shared Skia canvas and Gesture Handler
  while preserving previews, accessibility, piece numbers, and game controls.
- **Result:** The canvas covers the board and tray. The gesture moves a
  floating piece and its number on the UI thread, and React updates the
  placement preview only when the target cell changes or leaves the board.
- **Team modifications:** The task owner specified the migration scope and
  the behavior to preserve.
- **Lessons / limitations:** The board view supplies the occupied cells of a
  placed piece. Its actual drag performance still needs a device run.

### 2026-12-02 — Per-variant data in the registration (issue #242)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #242 (branch `refactor/242-variant-registration-data`),
  second of the five stacked issues; same prompt as #241.
- **Result:** `SeedScope` and `seedScopeOf` in the domain; the seed settings
  use cases validate against the variants they receive; the app's and the
  panel's HTTP adapters read the answer's shape; `LoadFixedSeedUseCase`;
  bundled levels and level validators in each `appVariants` entry; the panel
  lists its variants once; Object Mother fakes for the seed ports and a
  level-based test variant.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - Making seeds load per level means Hexa Sort now plays the seed the admin
    fixed for a level; before, it always drew a random one. It is a
    behaviour change, written in the PR for the owner's approval.
  - The `review` agent found the seed lookup rule twice (here and in
    `StartGameUseCase`); both now call `findFixedSeed`.
  - The panel's list of variants cannot be checked against the factories
    from a test today (the app's Jest ignores `admin/`), so it can drift.
  - One existing test changed: the HTTP reader no longer skips the request
    for Hexa Fit by name; the server's 400 gives the same `null`.

### 2026-12-02 — Pause, resume and background (issue #95)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #95 (branch `feat/95-pause-resume-background`), third of
  the five stacked issues; same prompt as #241.
- **Result:** `PlayClock` in the engine; the `IAppActivity` port, its
  `AppState` adapter and `PauseOnBackgroundUseCase`; `GameSessionControls`
  in the four presenters and one shared `GamePauseLayer`; quitting from
  pause through CU-07 with no result screen; `GameEngine.pendingOutcome`
  and the domain policy `quitReason`; a paint test variant in
  `test/builders/game-session-test-builder.ts`, so no test depends on one
  of the four variants.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - The `review` agent found that a Hexa Sort level paused during its
    winning cascade and then quit was saved as a quit, losing its stars.
    The fix adds `pendingOutcome` to the engine, a change to a public
    domain interface written in the PR for the owner's approval.
  - The first commit of the branch referenced the activity port before the
    commit that created it; the history was rebuilt so every commit passes
    on its own.
  - iOS `inactive` (notification centre, system dialogs) counts as the
    background and pauses the game; RN-07 does not say, so the owner
    confirms it.
  - Nothing tests the React components (`GamePauseLayer`), as the
    repository's rules ask; the pause flow is checked at the presenter and
    composition-root levels.

### 2026-12-02 — Portrait layout for screen sizes (issue #96)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #96 (branch `feat/96-portrait-layout`), fourth of the five
  stacked issues; same prompt as #241.
- **Result:** the presentation policy `fitBoard` (with `extentOf` and
  `originFor`), `BoardArea` and `useAvailableArea` in the UI, the layout
  values in `PORTRAIT_LAYOUT`, the four game screens moved onto them, and
  an Object Mother of screen sizes and hex boards for the tests.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - The `review` agent found that the first version would crash every game
    screen on its first render (a zero cell size reached
    `HexBoardProjection`), while all tests and the type-check passed: the
    tests checked the layout math, not that a screen never builds a
    projection with no size. Fixed with a nullable fit and `BoardArea`.
  - It also found two drawings sized for today's board (Lines radius 4, the
    demo Fit figure); both are now measured from the board.
  - The app cannot be rendered in this environment (no `react-native-web`,
    no emulator), so "no clipping on three screen sizes" is checked by the
    layout policy's tests and the Android bundle, not on a phone. The team
    should look at the three sizes on a device before the merge.
  - Rebased onto `main` after #229 and #249: the Skia Lines screen was moved
    into `BoardArea` (its tray as data, `LINES_TRAY`, at least 16.5 cells
    wide so a flat five-cell piece fits its slot), and the tower headroom of
    #249 is part of the Sort board and tray extent, so towers never clip.

### 2026-12-02 — Variant demos in the main menu (issue #118)

- **Tool / model:** Claude Code, Claude Opus 5.5 (cloud session, unattended).
- **Issue / PR:** #118 (branch `feat/118-menu-variant-demos`), last of the
  five stacked issues; same prompt as #241.
- **Result:** the `ICellRenderer` port, `DemoReplay` and `MenuDemoRegistry`;
  a demo script per variant and a cell renderer per game screen; the
  `demo` field of `appVariants`; `VariantDemo` on the centred carousel
  card; `BOARD_COLORS`; a demo Object Mother on the paint test variant.
- **Team modifications:** none yet; pending the owner's review.
- **Lessons / limitations:**
  - The move lists were generated once with a throwaway test against the
    real engines and then written as data; the composition-root test
    replays them, so a rules change that rejects one fails it.
  - The `review` agent found that the demo kept running under a game
    (the menu stays mounted in the stack) and that no test checked the
    second lap of a demo; both fixed.
  - The Fit and Sort scripts depend on the temporary demo levels; #89 must
    record them again.
  - The demo could not be watched here (no emulator or web build): only its
    replay is tested; the look on the card needs a check on a phone.

### 2026-12-03 — Hexa Sort levels 5 to 10 and their wiring (issue #89)

- **Tool / model:** Claude Code, Claude Opus 5.5 (interactive session with
  the owner, approval per commit).
- **Issue / PR:** #89 (branch `feat/89-sort-levels`).
- **Result:** the design of levels 5 to 10 (colours, goals, tray, blocked
  cells and stacks); step-by-step instructions to publish them from the
  panel; the bundled files and their tests; `SortVariantFactory`,
  `LoadLevelUseCase`, the generic `ILevelRepository<TLevel>` /
  `CombinedLevelRepository<TLevel>`, the Sort screen and composition-root
  wiring; docs (D-32) and the phase-log row.
- **Team modifications:** the owner decided to design all 10 Sort levels
  instead of the 4/3/3 split, published them himself from the panel and set
  `CORS_ORIGINS` on Render, which was empty and blocked the panel's login.
- **Lessons / limitations:**
  - The difficulty curve was measured with a throwaway greedy bot playing
    each level with 1000 seeds (not committed). The first designs were far
    too hard: the most colours per tray stack weighs more than the number of
    colours, which the bot showed and intuition did not.
  - The bot plays worse than a person: its win rate (55 % at level 5, 8 % at
    level 10) only orders the levels; a person must still play them.
  - Levels 6 and 7 were published with a different blocked cell (1,1 instead
    of 2,-1) because the panel editor loses a stack when its cell is clicked
    again (#263). Published levels are immutable (RN-37); the bot confirmed
    the curve still drops at every level.
  - The AI told the owner to click a stack to select it, which with this
    editor clears it; it corrected the instructions once the owner reported
    the problem.
  - The `review` agent found that a level that cannot start left the screen
    on "Starting" forever, that the generic port was not written back as a
    decision, and that the "lookup fails" aspect had no test; all fixed.

### 2026-12-04 — Hexa Fit spec loading and sequential unlocking (issue #84)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** Refs #84 (branch `feat/84-fit-level-wiring`).
- **Result:** `FitLevelValidator.readSpec`, `FitVariantFactory` (supporting
  both bundled levels and dynamically loaded downloads with star thresholds),
  `FIT_LEVELS` / `FIT_FACTORY` (`fit-levels.ts`), valid spec on `FIT_DEMO_LEVEL`,
  asynchronous level loading and unavailable-spec handling in `FitGameScreen`,
  `startFitWith` wiring in `composition-root.ts`, EN/ES Fit i18n messages,
  end-to-end SQLite progression/download tests, 15-draft compatibility verification,
  and Playwright desktop/mobile Admin Panel walkthrough (mocked API).
- **Team modifications:** Kept `FIT_LEVELS` pointing to `[FIT_DEMO_LEVEL]` with
  valid spec (D-27) while awaiting backend `FitSpecV1Validator` so `main` never
  ships unserver-issued IDs; isolated `FitVariantFactory` per app instance.
- **Lessons / limitations:**
  - Jest on Windows skips tests inside dot-prefixed `.worktrees\` directories
    unless moved to a non-dot path or passed `--testMatch`.
  - `react-native-web` is pending (`#230`), so Playwright exercised the real
    Admin Panel web app while mobile Fit journeys ran via Jest, SQLite and
    Android bundle export.
### 2026-12-04 — Pact consumer contract tests (issue #94)

- **Tool / model:** Claude Code, Claude Opus 5.5 (interactive session with
  the owner, Kenneth).
- **Issue / PR:** #94 (branch `test/94-pact-consumer`); twin backend #35.
- **Prompt (literal or faithful paraphrase):** "vamos con el pact pues",
  after choosing option A of decision 13 (a versioned file copied by hand)
  and asking how it affects the team.
- **Result:** the consumer tests (`test/pact/hexablock-api.pact.ts`, five
  interactions run through the real HTTP adapters), the contract file in
  `pacts/`, the `test:pact` script and config, the CI check that fails on a
  stale contract, and decision 13, D-05 and the docs.
- **Team modifications:** the owner chose option A over a CI copy (it needs
  a cross-repository token only the repository owner can add) and over
  Pactflow; the AI explained what it costs the team (a new dev dependency,
  lockfile conflicts, failing checks when the contract changes).
- **Lessons / limitations:**
  - The first run reached no server: the `jest-expo` preset replaces `fetch`
    with React Native's polyfill. The Pact config keeps the preset's
    TypeScript transform without its setup files, so Node's `fetch` is used.
  - The AI wrote one wrong assertion (`push` returns `merged`, not `ok`); the
    failing test showed it.
  - The `review` agent found that the score interaction could pass only
    once (the API answers `201` only for a new `sessionId`), that the
    contract required a score body the adapter never reads, and that the CI
    check missed new untracked contract files; all fixed. Gentle AI's risk
    lens found that Pact pulls `@scarf/scarf`, which sends install analytics;
    it is turned off with `scarfSettings` in `package.json`.

### 2026-12-04 — Bundle the 15 published Hexa Fit levels (issue #84)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** Closes #84 (branch `feat/84-bundle-fit-levels`).
- **Result:** Verified `FitSpecV1Validator` live on production, published the 15
  progressive Hexa Fit drafts sequentially (`order` 1 to 15), saved the
  verbatim `GET /api/v1/levels/hexa-fit` payloads into
  `levels/hexa-fit/level-01.json` through `level-15.json`, wired `FIT_LEVELS`
  in `src/frameworks/fit-levels.ts`, and extended `BundledLevelsTestBuilder`,
  `bundled-levels.test.ts` and `composition-root.test.ts` to validate all 15
  files, their sequential order and non-decreasing figure areas.
- **Team modifications:** Human provided production admin credentials at runtime
  after backend #96 deployed; all 15 server UUIDs match the server catalog verbatim
  per D-27.
- **Lessons / limitations:**
  - Server publication returned HTTP 201 for all 15 drafts without needing any
    payload edits, confirming strict alignment between `FitLevelValidator`, the
    admin panel and backend `FitSpecV1Validator`.

### 2026-12-04 — Replace PanResponder with gesture-handler on Merge screen (issue #229)

- **Tool / model:** Antigravity, Gemini 4 Neon.
- **Issue / PR:** Refs #229 (branch `feat/229-merge-gesture-handler`).
- **Result:** Replaced `PanResponder` in `MergeGameScreen.tsx` with `usePanGesture`
  and `GestureDetector` from `react-native-gesture-handler`, preserving the 6 px
  swipe threshold, disabling the gesture once the game is over, and keeping
  `resolveHexSwipeDirection(dx, dy)` on deactivation to unblock iPhone Safari
  touch capture for the web build (`#230`).
- **Team modifications:** None; omitted horizontal/vertical axis locks so all
  six hex swipe directions stay handled by the board gesture rather than browser
  scroll.
- **Lessons / limitations:** Visual touch feel on iPhone Safari still requires
  verification once #230 enables the web build.

### Rendering Hexa Sort boards and chip towers with Skia (#229)

- **Tool / model:** Antigravity (Gemini 4 Neon) + OpenAI Codex (`gpt-6.2-sol`, cross-review).
- **Issue / PR:** Refs #229 (branch `feat/229-skia-sort`).
- **Result:** Replaced `HexCell` SVG rendering in `ColorStackCell.tsx` and
  `SortGameScreen.tsx` with a single Skia canvas (`SkiaHexCanvas` with
  `preserveOrder` run-length batching via `buildOrderedHexLayers`), Reanimated
  `useSharedValue` / `useAnimatedStyle` tray dragging, `buildSortPlayAreaCells`
  with bled canvas bounds so tall towers do not clip during drags, headroom-sized
  `FlyingChips`, and unit tests in `test/frameworks/ui/components/color-stack-cell.test.ts`.
- **Team modifications:** Cross-reviewed by Codex (`codex exec review --uncommitted`);
  applied both Codex findings (added canvas bleed around the play area and extracted
  `buildSortPlayAreaCells` so unit tests cover the exact composition consumed by
  `SortGameScreen`).
- **Lessons / limitations:**
  - Running Skia with `preserveOrder` coalesces consecutive same-color runs without
    reordering layers that depend on top-to-bottom and bottom-to-top painter order.

### Translatable reason codes for rejected moves (#240)

- **Tool / model:** OpenAI Codex (`gpt-6.2-sol`) + Antigravity (Gemini 4 Neon, audit and test expansion).
- **Issue / PR:** Closes #240 (branch `feat/240-move-reason-codes`).
- **Result:** Replaced all English rejection strings in `src/domain` with typed
  session (`resolving | paused | finished`) and variant reason codes propagated
  generically (`TReason extends string`) through `IGameRules`, `BaseGameRules`,
  `SourcedGameRules`, `GameEngine`, `IVariantFactory`, and `ApplyMoveUseCase`;
  added complete English and Spanish `Messages` catalogs, updated
  `FitGamePresenter` / `SortGamePresenter` and `FitGameScreen` /
  `SortGameScreen` to translate codes reactively across language changes, and
  updated `docs/architecture.md` (D-26) and `docs/implementation-plan.md` (§7).
- **Team modifications:** Antigravity audited Codex's diff and expanded
  `fit-game-presenter.test.ts` and `sort-game-presenter.test.ts` so every Fit,
  Sort, and session rejection code is asserted in both English and Spanish.
- **Lessons / limitations:**
  - Parameterizing `TReason extends string = string` lets the engine transport
    narrower variant unions with zero type casts and zero variant branches.

### Migrating Hexa Merge and menu demos to Skia (closes #229)

- **Tool / model:** Antigravity (Gemini 4 Neon) + OpenAI Codex (`gpt-6.2-sol`, cross-review).
- **Issue / PR:** Closes #229 (branch `feat/229-skia-merge-demo`).
- **Result:** Migrated `MergeGameScreen.tsx` and `VariantDemo.tsx` from `HexCell`
  to `SkiaHexCanvas`, preserving tile overlays and menu demo labels, and removed
  the obsolete `src/frameworks/ui/components/HexCell.tsx` component with zero
  remaining `HexCell` or `PanResponder` references.
- **Team modifications:** None; Codex cross-review (`codex exec review --uncommitted`)
  confirmed zero defects and clean removal.
- **Lessons / limitations:**
  - All four game screens and main menu previews now share a single Skia canvas
    path, unblocking geometry-driven cell polygons in `#250`.

### Geometry-defined cell polygons on Skia canvas (closes #250)

- **Tool / model:** OpenAI Codex (`gpt-6.2-sol`) + Antigravity (Gemini 4 Neon, audit).
- **Issue / PR:** Closes #250 (branch `refactor/250-geometry-polygon-cells`).
- **Result:** Extended `IBoardProjection<TCoord>` with `cornersOf(coord, scale)`
  and `cornersAt(center, scale)` implemented by `HexBoardProjection`, added
  unit `corners` to `DemoCellView` in `DemoReplay`, replaced `SkiaHexCanvas.tsx`
  with generic `SkiaPolygonCanvas.tsx` (`appendPolygon`, `buildPolygonLayers`,
  `buildOrderedPolygonLayers`), and updated all four game screens,
  `ColorStackCell.tsx`, `VariantDemo.tsx`, and `docs/EXTENSIBILITY.md` so no UI
  component assumes hexagon geometry; added `SquareProjection` (4 vertices) and
  projection/polygon unit tests.
- **Team modifications:** Audited by Antigravity for visual scale parity across
  Fit, Lines, Merge, Sort, and menu demos and verified zero remaining hex math
  inside `src/frameworks/ui/`.
- **Lessons / limitations:**
  - Computing cell and tower vertices through `IBoardProjection` keeps Skia
    rendering completely geometry-agnostic without losing painter draw order.

### Typing session event listeners by variant event union (closes #233)

- **Tool / model:** OpenAI Codex (`gpt-6.2-sol`) + Antigravity (Gemini 4 Neon, audit).
- **Issue / PR:** Closes #233 (branch `refactor/233-typed-event-listeners`).
- **Result:** Parameterized `EventListener`, `ListenerErrorHandler`, and
  `SessionEvent<TMove, TEvent, TReason>` in `domain-event.ts`, typed
  `GameEngine.subscribe` / `onListenerError` and `SortGameRules` by
  `SortEvent<TCoord>`, deleted `isSortEvent` across `src/` and `test/`,
  extended `DemoReplay`, `LinesGamePresenter`, and `MergeGamePresenter` type
  parameters, updated `docs/architecture.md`, and added typed listener/error
  unit tests in `game-engine.test.ts` removing an obsolete `as Error` test cast.
- **Team modifications:** Audited by Antigravity for zero `isSortEvent` remnants,
  zero `as` casts, and preserved compatibility with `ObservableSession`,
  `PausableSession`, and `IGameSession`.
- **Lessons / limitations:**
  - Returning `SessionEvent<TMove, TEvent, TReason>` from `GameEngine.subscribe`
    narrows variant events directly via `event.type` without custom type
    predicates.

### 2026-12-08 — Arcilla · HexaHUB visual redesign (Steps 1–6)

- **Tool / model:** Antigravity (Gemini 4 Neon, visual implementation) + OpenAI Codex (`t2` via Herdr coordinator, adversarial cross-review).
- **Branch / PR:** `feat/arcilla-visual-redesign` (visual UI layer only; zero edits to `src/domain/`, `src/application/`, `src/adapters/`, or `package.json`).
- **Result:** Implemented Arcilla warm-clay tokens (`arcilla-theme.ts`, `arcilla-copy.ts`), full-bleed Skia gradient `ArcillaBackdrop`, unified `ArcillaHeader`/`ArcillaWordmark`/`ArcillaChrome`, beveled `recess`/`tile` polygons with 8 color-blind symbols in `SkiaPolygonCanvas`, Reanimated board motion feedback (`useBoardFeedbackMotion`), sequential star reveals on `GameResultView`, deterministic zigzag `LevelSelectionView` maps (`level-map-layout.ts`), `HexaHUB` `MainMenuView` dock & `VariantDemo`, `LeaderboardView` 3-place podium, and clay `SettingsScreen`/`AccountScreen` cards (`900 / 900` app, `5 / 5` Pact, `58 / 58` panel, Android `1882` modules).
- **Team modifications:** Codex (`t2`) cross-reviewed the full branch diff and flagged 6 UI/a11y improvements (bottom safe-area insets on Fit/Lines/Sort/Merge and `LevelSelectionView`, podium score scaling and first-place WCAG contrast, `44 dp` leaderboard sub-chip touch targets, `Current` state in level accessibility labels, hollow `ring` symbol path, and tile `edgeColor` selection border rendering), all fixed and verified with a new `skia-polygon-canvas.test.ts` case.
- **Lessons / limitations:**
  - Computing beveled polygon primitives through existing projection points preserves domain geometry independence while delivering 3D clay depth without extra rendering dependencies.

### 2026-12-08 — Arcilla fidelity and Android preview playback

- **Tool:** OpenAI Codex.
- **Scope:** UI only. Diagnosed Android playback through before/after ADB frame comparison, integrated the SDK-compatible Expo Image decoder and retained the static reduced-motion fallback. Connected the approved gameplay title artwork, fitted the Fit board and tray to the available vertical area, and corrected and tested the ascending level map.
- **Evidence:** Real playback through multiple turns in Expo Go on the Infinix X6855. Verified the pause-and-resume behavior for reduced motion in the same device. iPhone Safari remains unverified.

### 2026-12-09 — Web build for iOS hosted on AWS (issue #230)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** Refs #230 (branch `feat/230-web-build`); twin backend PR on
  branch `ci/230-web-cors`.
- **Prompt:** Build the web version of the client so iOS players can play in
  Safari (D-24), with local storage working on the web, a CI check, an
  automatic deploy to the owner's AWS account and the documentation.
- **Result:** Web dependencies and Metro setup (`.wasm` assets),
  `register-app.web.ts` that loads CanvasKit before importing `App`, the
  SQLite file opened with `openDatabaseAsync` (the web worker is not ready for
  the synchronous API), one flat style on the Skia canvas (Skia's web `<div>`
  dropped `pointerEvents`), the account session in `localStorage` on the web
  with tests in the three-level structure of #281, the CI `web` job,
  `deploy-web.yml`, step-by-step AWS console instructions, `docs/web-hosting.md`,
  D-33 and the backend `CORS_ORIGINS` change.
- **Team modifications:** The owner chose `expo-sqlite`'s web build over the
  issue's per-port `localStorage` adapters (one set of adapters, at the cost of
  the COOP/COEP headers), chose loading Skia in `register-app.web.ts` over
  `App.tsx`, and chose AWS (S3 + CloudFront) as the host. He created every AWS
  resource himself in the console, following the instructions one screen at a
  time; the AI never had access to the account. When the account's Free plan
  blocked the OIDC identity provider, he chose an IAM user's access key with an
  inline policy over upgrading the account, and he put the key straight into
  GitHub secrets.
- **Lessons / limitations:**
  - The AI's first deploy design assumed an OIDC role and a standalone
    (managed) IAM policy; the AWS Free plan allowed neither, which only showed
    up in the console. The same policy works inline on the user.
  - The AI suggested the `us-east-1` region out of habit; the bucket lives in
    `us-east-2` and CloudFront is global, so it made no difference.
  - The Expo web dev server sends COOP/COEP only with the bundles, not the
    page, so cross-origin isolation had to be tested on the exported site
    served with both headers (headless Firefox, `crossOriginIsolated` true).
  - The first real deploy runs on the merge; the iPhone Safari check comes
    after it.

### 2026-12-09 — Three-level test structure, rules and reference suites (issue #281, PR 1)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** Refs #281 (branch `test/281-three-level-tests`); the
  backend copy of the `aaa-test` skill goes in a twin PR.
- **Prompt:** Migrate the tests to three levels (Object Mother, Testing API,
  clean `it`), starting with the written rules and one reference suite per
  layer, so the rest of the suite can follow them layer by layer.
- **Result:** `CONTRIBUTING.md` §5 and the `aaa-test` skill describe the
  three levels; `test/builders/README.md` is the entry point; hand-written
  fakes in `test/builders/fakes/`; four suites rewritten: `FinishGameUseCase`
  (20 tests), the Hexa Merge game (30), the exception-handling aspect (3
  behaviours, sync and async) and the game result presenter (12). Each was
  checked by comparing coverage with the old suite and by mutating the
  production code by hand.
- **Team modifications:** The owner chose to phase the migration by layers,
  hand-written fakes over a mocking library, a neutral default actor in each
  Mother (only the datum that is the test's condition is named), one
  behaviour per test with several `then` allowed, and running the Merge rules
  over both geometries in the domain-layer PR instead of this one. The owner
  also corrected the AI's reading of the statement's test requirements
  (§3.6): repository tests against a local database are enough; the gaps
  found went to #289 and #290, with UI tests kept apart from the fast suite.
- **Lessons / limitations:**
  - Mutation checks found a gap that coverage hid: neither the old nor the
    first new Merge suite caught a mutant announcing the target on every
    merge; one test's setup was strengthened. One mutant (no seed check)
    survives because `SeededRandom` already rejects the seed: equivalent.
  - The AI proposed a commit scope (`application`) that commitlint does not
    allow; the hook caught it.

### 2026-12-12 — Arcilla app icon on Android, iOS and web (issue #324)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`).
- **Issue / PR:** #324.
- **Prompt (paraphrase):** read the icon package a teammate shared (four
  1024 × 1024 PNGs and a Spanish README with install steps), say whether it
  can be used as is, then open the issue and plan and apply the change.
- **Result:** checked the files before using them: `icon.png` has no alpha
  channel (iOS needs that), the foreground and monochrome drawings fit the
  adaptive icon safe zone, the monochrome layer reads as line art once
  tinted, and the background colour is exactly `#FDEBD1`. Found in
  `@expo/cli` (`export/favicon.js`) that the web export had no favicon,
  because neither `web.favicon` nor `public/favicon.ico` existed. Replaced
  the four PNGs, set the adaptive icon background colour and `web.favicon`,
  and verified `expo config` and the web export (`favicon.ico` with 16, 32
  and 48 px, linked from `index.html`).
- **Team modifications:** the owner left the splash screen out of the issue,
  on the AI's claim that Android 12+ would show the launcher icon on its
  default splash. Testing the PR's APK on the owner's phone proved it wrong:
  the app opens on Expo's template splash image, stretched (it was already
  in older builds). The splash moved to #329.
- **Lessons / limitations:** an AI claim about platform behaviour (the
  default splash) was wrong and only a real device caught it. The launcher
  icon was checked on the owner's phone with the PR's APK. The icon's
  original source is not known yet; it is tracked in #326 so it can be
  cited.

### 2026-12-12 — Listener error logging and nested event order (issue #315)

- **Tool / model:** Antigravity (`Gemini 4 Neon`), with a separate read-only `review` subagent at gate 4.
- **Issue / PR:** #315.
- **Prompt (paraphrase):** inspect remaining open issues and prioritize by impact before the defence; then plan and implement #315 in an isolated worktree following the harness gates.
- **Result:** non-reentrant FIFO delivery guard in `GameEngine.deliver()`, `onListenerError` threaded through `VariantStartContext` and all four variants, wired to `ILogger` in `composition-root.ts` and `fit-demo.ts`, plus three-level engine, wiring, and variant-factory tests.
- **Team modifications:** the owner approved prioritizing high-priority bugs before low-priority refactors and approved adding the two gate 4 review test gaps (Fit wiring and variant factory `onListenerError` forwarding) as a separate commit.
- **Lessons / limitations:** the gate 4 `review` subagent caught that `startFitWith` and the four `IVariantFactory.createEngine` forwards were not yet exercised by tests, and running the new Fit wiring test caught that bundled level 1's first piece requires rotation while the single-cell piece fits directly.

### 2026-12-12 — Resilient finished-game result on progress read failure (issue #331)

- **Tool / model:** Antigravity (`Gemini 4 Neon`), with a separate read-only `review` subagent at gate 4.
- **Issue / PR:** #331.
- **Prompt (paraphrase):** implement issue #331 following the 4-gate harness workflow in an isolated worktree, then apply all gate 4 review findings.
- **Result:** wrapped `FinishGameUseCase` progress reads in `attempt` so read failures keep intrinsic stars and queue/event side effects with `saveFailed: true`; added `retrySave` to avoid duplicate score queueing and end events on save retry; replaced single-shot presenter finish caching with `FinishGameOnce`, added retry/quit-confirmation UI paths and i18n keys, and added unit, `FinishGameOnce`, and presenter tests across all four variants.
- **Team modifications:** the owner approved applying all three gate 4 `review` subagent findings (`retrySave` deduplication, presenter `unsavedResult`/retry coverage across all four variants, and splitting/recording the rejected `FinishGameOnce` command tests) in a separate commit.
- **Lessons / limitations:** the gate 4 `review` subagent caught that retrying `FinishGameOnce` after `saveFailed: true` would re-enqueue the score and re-publish the game-end event without an explicit `retrySave` flag; runtime UI overlay behavior was verified by TypeScript/presenters rather than an interactive UI runner.

### 2026-12-13 — Serialized progress updates and transactional reads (issue #332)

- **Tool / model:** Antigravity (`Gemini 4 Neon`), with a separate read-only `review` subagent at gate 4.
- **Issue / PR:** #332.
- **Prompt (paraphrase):** implement issue #332 following the 4-gate harness workflow in an isolated worktree, decide how to serialize progress updates in gate 1, and resolve gate 4 review findings before opening the PR.
- **Result:** introduced `ProgressUpdateQueue` shared by `FinishGameUseCase`, `SyncProgressUseCase` and `PullProgressUseCase` (wired in `composition-root.ts`), generalized `ISqlDatabase.transaction<T>` and `ExpoSqliteDatabase.transaction<T>`, wrapped both `SqliteProgressRepository.findByGame` queries in a single transaction, serialized `NodeSqliteDatabase` turns for concurrent `Promise.all` reads, and added use-case, adapter and framework concurrency tests.
- **Team modifications:** chose Option 1 (`ProgressUpdateQueue`) at gate 1 so `FinishGameUseCase`'s local save + outbox enqueue and `SyncProgressUseCase`'s merge + save + outbox removal are mutually exclusive without changing `IProgressRepository`; after gate 4 review, updated `InMemoryProgressRepository.onNthRead` and `ProgressSyncTestAPI` to yield microtasks so both race tests fail if `ProgressUpdateQueue` is removed.
- **Lessons / limitations:** the gate 4 `review` subagent caught that synchronous `onNthRead` hooks let `SyncProgress`/`PullProgress` save ahead of `FinishGameUseCase`'s deeper async chain, making the new race tests pass even without serialization; additionally, running `SqliteProgressRepository.findByGame` inside a transaction exposed that `NodeSqliteDatabase` needed per-turn queuing to handle `LoadProgressSummaryUseCase`'s concurrent `Promise.all` reads.

### 2026-12-13 — Web session-only storage for every local store (issue #335)

- **Tool / model:** Antigravity (`Gemini 4 Neon`), with a separate read-only `review` subagent at gate 4.
- **Issue / PR:** #335.
- **Prompt (paraphrase):** implement issue #335 following the 4-gate harness workflow in an isolated worktree, verify whether `expo-sqlite` `:memory:` works when OPFS fails in Gate 1, and apply Gate 4 review findings before opening the PR.
- **Result:** inspected `expo-sqlite/web/worker.ts` and found `AccessHandlePoolVFS` initializes before `MemoryVFS`, so `:memory:` would hit the same OPFS failure; replaced `level-storage.ts` with `session-storage.ts` (`createSessionStorage`, `SESSION_ONLY_STORAGE_ERRORS`, `isSessionOnlyStorageError`) covering all 7 local stores (`progress`, `levels`, `seedConfigs`, `pendingScores`, `pendingProgressSyncs`, `languageSettings`, `audioSettings`), updated `composition-root.ts` to inject port types, and wrote `SessionStorageTestAPI` against real SQLite stores and `LogoutUseCase`.
- **Team modifications:** approved Option 1 (`createSessionStorage`) at gate 1 and approved extracting `SessionStorageTestAPI` into `test/builders/session-storage/` plus covering outbox removals, sorting/deduplication, persisted stores, and `web: false` propagation in a separate commit after gate 4 review.
- **Lessons / limitations:** checking `expo-sqlite/web/worker.ts` directly prevented choosing a broken `:memory:` database fallback without a separate JS SQL dependency; the gate 4 `review` subagent caught untested paths (`pendingScores.remove`, `pendingProgressSyncs.list`/`remove`, `web: false`) and the three-level test builder extraction.

### 2026-12-13 — Game presenters drive the game through use cases, PR A (issue #309)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`) planned and reviewed; Claude Sonnet subagents read the code and wrote the changes.
- **Issue / PR:** #309 (PR A of two).
- **Prompt (paraphrase):** implement issue #309 following the 4-gate harness workflow in an isolated worktree: make the game presenters apply, undo, redo and pause through the use cases instead of calling the engine, and keep PR B (StartGame, RN-06) separate.
- **Result:** `ApplyMoveUseCase`, `UndoMoveUseCase` and `RedoMoveUseCase` injected into the four presenters as `CommandService`s and wrapped with logging and exception handling in `composition-root.ts`; new `PauseGameUseCase`; `DemoReplay` on `ApplyMoveUseCase` with only the exception-handling aspect; `VariantFactoryRegistry.register` reading `factory.gameId`; `LoadLevels` and `LoadProgressSummary` wrapped with the aspects instead of catching their own exceptions; an ESLint rule forbidding `applyMove`/`undo`/`redo`/`pause`/`resume` calls in `src/adapters/presentation/**`; tests and documentation (`use-cases.md`, `architecture.md` D-36, `implementation-plan.md`).
- **Team modifications:** PepeTza made the design checks and decisions at gate 1: he approved the plan with the recommended options for RN-06, StartGame and splitting the work into PR A and PR B, and decided that `resolutionDone()` stays outside CU-02, that CU-03 has no use-case class, and that the menu demo is not logged.
- **Lessons / limitations:** mutation checks showed the new tests detect regressions: removing the `ApplyMove` logging failed 4 HU11 tests, making pause call the engine failed 2 `PauseGame` tests, and a presenter calling `applyMove` produced a lint error. A stale "CU-03" label for ApplyMove in `apply-move-test-api.ts` was corrected to CU-02.

### 2026-12-13 — Games start through StartGame and RN-06 in the four variants, PR B (issue #309)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`) planned and reviewed; Claude Sonnet subagents read the code and wrote the changes.
- **Issue / PR:** #309 (PR B of two).
- **Prompt (paraphrase):** continue issue #309 with PR B: make every screen start its game through a per-variant `StartGameUseCase`, and apply RN-06 the same way in Lines, Merge, Fit and Sort.
- **Result:** variant factories typed by session and options (`IVariantFactory<TSession, TOptions>`); one `StartGameUseCase` per variant with seed (fixed via `LoadFixedSeed`, else `ClockSeedGenerator`) and unlock check; screens start through it and show the unavailable card on refusal; `LoadLevelUseCase` removed; presenters leave the session `resolving` and the screens call `resolutionDone` at the end of their animation, ignore input and undo meanwhile, and Merge's buffered swipe was dropped; tests and documentation (D-37, `use-cases.md`, `implementation-plan.md`).
- **Team modifications:** PepeTza made the design checks and decisions at gate 1: he approved the options for StartGame and RN-06 and the split into two PRs. Opus corrected the generated code in review: a silent `.catch` on the seed lookup was replaced by the injected wrapped `LoadFixedSeed` service so the failure is logged; `LoadLevelUseCase` was removed instead of left without callers; the screens re-run the finish check after a pause, like Sort.
- **Lessons / limitations:** mutation checks showed the new tests detect regressions: changing the `StartGame` log name and disabling the lock check failed 3 new tests, and putting `resolutionDone` back in the Lines `place()` failed the resolving test. No automated test renders the screens, so the timer, pause and unmount paths are not covered.

### 2026-12-13 — A move returns what it produced, PR A (issue #310)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`) planned, wrote most of the code and reviewed; Claude Sonnet subagents read the code for the plan and wrote the engine and domain events.
- **Issue / PR:** #310 (PR A of three).
- **Prompt (paraphrase):** implement issue #310 following the 4-gate harness workflow: one way to report what a move produced, the end of a game and its sounds; PR A covers the move results.
- **Result:** the applied `MoveResult` and `ApplyMoveOutput` list the variant events of that move; Hexa Lines emits `LinesResolved` (combo and streak) and Hexa Merge emits `TileMoved` for every tile from the same pass that merges; `mergeTiles` returns the travels instead of taking `onTravel`; one `HighScoreProgress` with `beatsHighScore` replaces two identical progress models; the Lines, Merge and Sort presenters return combo, streak, goals, points and whether the move first beat the saved high score, loaded at start; the screens stop reading `last*` getters, subtracting views and loading the high score; Sort no longer subscribes around a move.
- **Team modifications:** PepeTza made the design checks and decisions at gate 1: move results instead of getters, the end of a game as a returned result, sounds carried in results, three PRs, and the Lines notice showing only the combo of one placement (RN-09). Opus corrected the generated code in review: `TileMoved` must also report tiles that stay and carry the tile, because the Merge screen draws the whole board from it while animating; assertions loosened to `toMatchObject` were made strict again.
- **Lessons / limitations:** mutation checks showed the new tests detect regressions: an empty event list failed 2 engine and use-case tests, `>=` in the record rule failed 2 presenter tests, and Sort reporting 0 points failed 1 test. No automated test renders the screens, so the notice and sound timing are checked by playing the web build.

### 2026-12-13 — The end of a game reaches the screen by an event, PR B (issue #310)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`) planned, wrote the code and reviewed.
- **Issue / PR:** #310 (PR B of three).
- **Prompt (paraphrase):** continue issue #310 with PR B: reach the end of a game the same way in the four variants without polling, build every summary in the variant's domain and put the frame the presenters repeat in one place.
- **Result:** `GameSessionFrame` holds the play clock, the pause controls and finishing once; it listens to the engine's `GameOver` and tells the screen through `onFinished`, with the unsaved result when saving fails and `retryFinish` for the retry; the four presenters use it; the screens stop calling `finishIfOver` after every move and on pause changes (Sort holds the result while the last goal's reward is shown); `summarizeLinesGame/Quit` and `summarizeMergeGame/Quit` over a shared high-score policy; `resolveFinishOutcome` and two fallback texts removed; the presenter and app tests now wait for the result the screen is told.
- **Team modifications:** at gate 1 the plan was to return the end of the game as the result of `resolutionDone`. While building, Opus found that a game can also end on resuming from a pause in mid-animation, and the shared pause layer resumes, not the screen. PepeTza chose to reach the end by an event (`onFinished`, like the existing `onPauseChange`) instead of returning it from both `resolutionDone` and `resume`.
- **Lessons / limitations:** mutation check: ignoring `GameOver` in the frame failed 18 presenter and app tests. A new test covers the end reached on resume. No automated test renders the screens, so the result overlay timing (including Sort's hold) is checked by playing the web build.

### 2026-12-13 — Presenters decide the sounds and screens time them, PR C (issue #310)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`) planned, wrote the code and reviewed.
- **Issue / PR:** #310 (PR C of three).
- **Prompt (paraphrase):** finish issue #310 with PR C: the sounds of a move and of the end of a game come in the presenters' results, the screens only play them at the right moment, and the old audio wiring goes away.
- **Result:** `game-sounds.ts` with the piano notes of a combo, the record jingle and the end sound (`defeat` only); Lines, Merge and Sort results carry their cues, Sort transfers carry one click per landing chip (at most 8, rising in pitch), Fit actions return `applied` with their sound or `rejected` with the reason; `onFinished` passes the end sound with the first result only; the reward notice plays the cue of each notice it shows; `withMoveAudio`, the `GameFinished` defeat subscription and `combo-sound.ts` removed; D-26 corrected and D-39 written for the whole issue.
- **Team modifications:** PepeTza approved at gate 1 that sounds travel in the results. Opus moved the composition-root sound tests to presenter tests, since the wiring no longer plays anything; the listener-failure tests, which used the failing audio player as their throwing listener, now wrap the start service to add a listener that throws.
- **Lessons / limitations:** mutation checks showed the new tests detect regressions: no defeat sound failed 3 tests, playing the end sound on every result failed 1, the wrong Fit placement cue failed 1, no record jingle failed 2, a pop on every slide failed 1 and a flat chip pitch failed 1. Behaviour change: quitting from the pause menu while a defeat is still pending no longer plays `defeat`. No automated test renders the screens, so when each cue plays is checked by playing the web build.

### 2026-12-13 — README features, game rules and testing sections (issue #384)

- **Tool / model:** Claude Code, Claude Opus 5.5 (`claude-opus-5-5`) compared the READMEs, planned and wrote the text.
- **Issue / PR:** #384.
- **Prompt (paraphrase):** compare our two READMEs with the reference project the professor shared (`ACifuentesH/ucab-arrowmaze-mobile` and `LevinJimenez/ucab-arrowmaze-api`) and say how close we are; then add the three most important missing sections.
- **Result:** a list of gaps ranked by weight; in the client README, a "Features" table with a link to the main file of each feature, a "How to Play" section with the goal, move, end and score of each game citing its RN and the D-08 formulas, and a "Testing" section with the three test levels, the team rules and a real test copied from `undo-move.test.ts`.
- **Team modifications:** PepeTza chose to do only the three sections that most change how a reader understands the app and to leave the other gaps for later issues. At gate 1 he approved two writing rules: no counts that change with every PR (such as the number of tests) and every RN or D cited by ID.
- **Lessons / limitations:** the issue listed "notifications" as a feature, but #310 was an internal refactor of how events reach the screen, so it was left out of the table. A link and name check caught a Mother method that does not exist (`aFreshPlayer` instead of `aPlayerProgress`), and every figure (levels, defaults, undo policy per game) was checked against the rules files and the code. The check also found three older links in "Generic Engine" and "SOLID" that point to tests moved to `test/` by #281; they were reported in #314 instead of fixed here.

### 2026-12-13 — Web score persistence across reloads and #230 verification (issue #230)

- **Tool / model:** Antigravity (Gemini).
- **Issue / PR:** #230 (branch `feat/230-web-ios-verification`).
- **Prompt (paraphrase):** check the remaining acceptance criteria of #230 against the published web build at `https://d213qkfo8sbtyk.cloudfront.net`, reproduce and fix proven issues without changing the API contract, schema, Arcilla visuals or animations, and document verification steps and honest results in `README.md`.
- **Result:** reproduced two score-persistence bugs on the live CloudFront build (`PlayClock.elapsedMs` returning fractional `performance.now()` values rejected by `SqlitePendingScoreStore`'s integer check, and `onAppOpen` only calling `syncProgress` without `submitPendingScores`), plus a 403 on `/favicon.ico` missing from `deploy-web.yml`. Rounded `PlayClock.elapsedMs` to whole milliseconds, wired `submitPendingScores` into `onAppOpen`, added `favicon.ico` check and upload to `ci.yml`/`deploy-web.yml`/`docs/web-hosting.md`, added two red-to-green tests (`play-clock.test.ts` and `scores-and-sync.test.ts`), verified a local web export in Chromium and Playwright WebKit and live CloudFront-to-Render CORS, and documented the steps and pending physical iPhone Safari / authenticated live checks in `README.md`.
- **Team modifications:** the owner confirmed no physical iPhone was available and asked to finish all fixes and documentation on the branch without claiming Safari-on-iPhone verification.
- **Lessons / limitations:** unit tests had not caught the `performance.now()` fractional bug because `FakeClock` and Jest fake timers advance in whole milliseconds; testing the live browser export with OPFS SQLite active exposed the silent `Failed to queue score submission` warning immediately. Playwright WebKit on Windows is WinCairo (lacks OPFS `createSyncAccessHandle`) and cannot substitute for physical iOS Safari.

### 2026-12-12 — Web gameplay compatibility (Codex)
Assisted with Merge labels, map lifecycle and fallback for unavailable browser storage. Verified with Jest, TypeScript, ESLint and local Playwright Chromium/WebKit runs. Safari on device remains pending.

### 2026-12-13 — Original audio credits and Arcilla documentation

- **Tool:** ChatGPT.
- **Human contribution:** Jesus Obando composed the soundtrack and created the combo effects with ChatGPT assistance. He identified the Freesound recording used for the bubble effects.
- **AI contribution:** Assisted in reviewing and revising the soundtrack and creating the combo effects. For this documentation update, ChatGPT verified the Freesound credit and licence, checked the bundled filenames against the audio player and summarized the available Android measurements.

### 2026-12-12 — Arcilla performance phase 1 (Codex)
Codex derived 720 px previews and lossless front frames from the existing WebPs, converted audio to MP3, implemented progressive loading and updated web startup and tests. An initial preload fetched CanvasKit twice in WebKit. Local request tracing caught this and verified the corrected single fetch. WebKit on Windows reported storage errors. Safari and native playback still require device testing.

### 2026-12-12 — Android profiling and optimizations (Codex)
Codex measured Android frame and memory counters, staged native audio effects, combined level map drawing and bounded the Sort canvas. Expo Go initialized seven players instead of nineteen. Lower graphics memory did not establish fewer late frames. Tested on Android 16 and local Chromium/WebKit. The installed APK predates these follow-up changes.

### 2026-12-12 — Sort drag profiling (Codex)
Codex used a fixed seed in temporary Expo Go builds to compare identical stacks, grouped disjoint board recesses and added an ordering regression test. The earlier APK spike was not reproduced in Expo Go. Placement timing remained mixed.

### 2026-12-12 — Sort flights and Lines clears (Codex)
Codex grouped each Sort transfer on a bounded Skia canvas and moved Lines clear effects into the board canvas. Tests cover tower offsets, arc bounds and the shared clear delay observed in the original build. In local Chromium with seed 320, extra canvases fell from three to one for Sort and five to zero for Lines. Median P95 frame intervals did not improve in three DPR 2 trials. On an Infinix X6855, five matched Expo Go trials per version showed median P95 values of 28 to 22 ms for Lines and 22 to 21 ms for Sort. Video review prompted starting the Lines clock after board commit to preserve the initial growth. Release APK and Safari remain unverified.

### 2026-12-13 — Board geometry and Sort pause (Codex)
Codex added geometry and map comparison tests, reused board geometry across all four games and separated the Sort highlight. A Chromium pause test exposed late sounds during cascades. An Android Expo Go run exposed a missing initial board, prompting a redraw after the opening transition. Matched median P95 stayed at 22 ms in Sort and 23 ms in Lines. The 100-cycle test used the previous release. New release and real Safari verification remain pending.

### 2026-12-13 — Polygon construction (Codex)
Codex added an inset equivalence test and reduced transient geometry allocations. In ten matched warm Sort openings per version on an Infinix X6855 in Expo Go, median layer preparation fell from 3.13 to 2.28 ms. Median frame P95 went from 42 to 43 ms. No improvement in overall opening smoothness was established.

### 2026-12-13 — Game startup (Codex)
Codex profiled Sort startup in Expo Go. Earlier view measurement and vector picture batching increased frame P95 in separate trials and were discarded. The four games now keep the header outside the board subtree. A Chromium mutation observer counted one title image instead of two per game. Restoring the original layout hierarchy removed an Android board offset. Ten warm Sort entries per version on the Infinix X6855 in Expo Go showed median React board mount times of 109.8 to 97.3 ms, frame P95 of 41 to 37 ms and 10/662 to 11/658 janky frames. This does not establish a release performance gain.

### 2026-12-13 — Level map focus changes (Codex)
Codex stabilized navigation callbacks and memoized the level map while keeping progress checks on focus. Instrumented Expo Go builds on the Infinix X6855 showed 24 to 0 repeated map renders over 12 unchanged Sort round trips. Median return P95 went from 36 to 33 ms and P99 from 43 to 44 ms. Release performance remains unverified.

### 2026-12-13 — Level entry and temporary path builders (Codex)
Codex separated static backdrop rendering from animated color calculations, reused a builder across consecutive color runs and disposed temporary builders after detaching paths. Added a regression case for ordered layers. All 1,085 app tests passed. Android performance measurements require a release build.

### 2026-12-13 — Android launch icon and web column (Codex)
Codex configured the approved SDK 58 splash plugin with the existing transparent Arcilla artwork and removed the unused template. The web boot screen retains its status and retry controls. Web layout uses a centered 480 px root and the measured safe area frame for the menu and full-screen drawings. Native layout still uses window dimensions. Checked the Expo public config and generated Android resources in an isolated Windows prebuild with normalized glob paths. Device launch remains unverified.


### 2026-12-13 — Arcilla integration (Codex)
Codex reconciled 4c701b9 with a984371, retaining current motion controls, result handling, board radius settings and test builders. Updated audio startup cleanup for deferred effects. The integrated web build passed four game interactions in Chromium and WebKit. WebKit logged context losses. Real Safari remains unverified.

### 2026-12-13 — Client D2 diagrams (Gemini)
Gemini wrote the six D2 diagrams in `docs/diagrams/` (layers, engine extensibility and the classes of the engine, variants, application and adapters) in UML notation and rendered them to SVG with the ELK layout; each SVG was checked visually. Claude Code embedded them in the README, updated the diagrams index and finished the README for the delivery (CI badge, status, screenshots of the four variants). The diagrams are drawn by hand, so they must change in the same pull request as the classes they show.

### 2026-12-14 — Client audit follow-ups: Fit solver, Sort stability, level identity/progression, and leave confirmation (issues #318, #323, #325, #334, #343)

- **Tool / model:** Antigravity (Gemini) orchestrating parallel milestone implementers across disjoint file sets and integrating in `composition-root.ts` and `SortVariantFactory`.
- **Issue / PR:** #318, #323, #325, #334, #343 (PR #388, branch `fix/318-client-audit-followups`).
- **Prompt (paraphrase):** implement the five remaining client audit follow-ups without regressing Arcilla UI, `#230`, `#280`, `#309`, `#310`, `#316`, `#319`, `#322`, `#329`, `#336`, or `#342`, keeping strict Clean Architecture boundaries, zero type casts/`any`/`instanceof`, three-level AAA tests, and documenting decisions and external references in the same format as `main`.
- **Result:**
  - `#323`: updated `solveFitFigure` (`fit-solver.ts`) with Algorithm X rotational footprint deduplication, `previousCopy` symmetry breaking for identical pieces, and MRV uncovered-cell selection with zero-candidate pruning, plus bounded `128`-entry cover caching in `FitLevelValidator` (`readSpec` reuses cached `solution`; `validate`/`validateSpec` always re-solve after structural validation) shared via `fitFactory.validator` in `composition-root.ts`.
  - `#325`: added geometry-agnostic `neighbours` and `clearAt` initial-stability checks (`topRun < clearAt` and no matching adjacent top colours, excluding blocked/empty cells) in `SortLevelValidator`, wired `rules.clearAt` through `SortVariantFactory` and `SORT_FACTORY.validator`, and recorded read-only backend verification against `PepeTza/hexablock-backend` (PR #137 already enforces `checkStable` on adjacent matching top colours; `topRun >= clearAt` is omitted in schema v1 because `MAX_HEIGHT = 9 < DEFAULT_CLEAR_AT = 10` and only needs backend coordination if `clearAt <= 9` or becomes configurable per level).
  - `#334`: added `CombinedLevelRepository.withConflictLogger` (wired in `composition-root.ts`) so exact `(id, order)` overlaps deduplicate silently while `id` or `order` conflicts preserve the earlier source's `id` and `order` and log a warning, and updated `RefreshContentUseCase` to stop on `id` or `order` conflicts with diagnostic reasons.
  - `#318`: introduced `level-sequence.ts` (`orderedLevels`, `nextLevelAfter`, `currentLevel`, `unlockedAt`, `completedCount`), updated `FinishGameUseCase` (reading `levels.findByGame` outside `ProgressUpdateQueue` so replays offer `nextLevelId` while `unlockedLevelId` stays `null`), `LoadLevelsUseCase`, `LoadProgressSummaryUseCase` (wired with `levels` in `composition-root.ts` so synced completions absent on device are excluded), `StartGameUseCase`, `GameResultPresenter`, `LeaderboardPresenter`, and `LevelSelectionView.tsx` to derive progression and ordering from the catalog by `order` (tolerating gaps).
  - `#343`: extracted pure TypeScript `GameLeaveGuard<TAction>` (`game-leave-guard.ts`) and wired one `@react-navigation/native` `usePreventRemove` hook in `GamePauseLayer.tsx` across all four variants to confirm active/paused back and restart navigation, run CU-07 on confirm, omit `Cancel` once `saveFailed` occurs, clear stale unconfirmed prompts if a resolving move finishes the game, and allow immediate exit when `'finished'`.
  - Updated `docs/architecture.md` (D-40 to D-43), `docs/implementation-plan.md` (§7 rows 36–39), `docs/use-cases.md` (CU-06 A4), `docs/rules/hexa-sort.md`, `README.md` (`## References` for Knuth *Dancing Links* and React Navigation `usePreventRemove`), and `harness/phase-log.md`.
- **Team modifications:** coordinated parallel disjoint milestones, rebased onto `origin/main` (`af0c43b`) preserving `#68` and `#314` docs structure and full-board Sort test, wired shared validators (`fitFactory.validator`, `SORT_FACTORY.validator`), `CombinedLevelRepository.withConflictLogger`, `LoadProgressSummaryUseCase({ progress, levels })`, and `createFinishGame({ levels, ... })` in `composition-root.ts`, and verified `typecheck`, `lint`, `format:check`, root Jest, Pact (`6 / 6`), admin (`70 / 70` Vitest + `lint`, `typecheck`, and `build`), `expo export --platform web`, local web playtest (Chromium and Playwright WebKit), and real Android ADB playtest on an Infinix X6855.
- **Lessons / limitations:**
  - Read-only verification against `PepeTza/hexablock-backend` confirmed `#325` requires no backend schema/validator changes under current `MAX_HEIGHT = 9 < clearAt = 10` defaults.
  - Local web verification (`crossOriginIsolated: true`, `0` console errors) confirmed `#343` header Back, footer/pause Restart, Cancel retaining the active game, and Confirm restarting or returning to Main Menu; because `NavigationContainer` has no web `linking`, browser Back navigates outside the SPA rather than dispatching React Navigation `beforeRemove`.
  - Real Android verification via ADB on an Infinix X6855 (`host.exp.exponent`, `0` fatal/JS/Skia/Reanimated errors, `gfxinfo` P50 `15 ms`) confirmed all four variants, Fit Level 1 victory + `#318` replay `Siguiente nivel`, `#343` hardware Back & Restart confirmations plus immediate exit after victory, `RN-07` background auto-pause, `AudioTrack` playback, and hardware vibration pulses (`16 ms` grab / `24 ms` placement).

## 3. Critical evaluation

Final evaluation of the client (app and admin panel), written for issue #68
at the end of the project (snapshot: `main` at `50a56db`, 2026-12-13; the
footer counts include the commit of this branch that tidied §2). It
builds on Jesus's interim evaluation of layers and extensibility (draft
PR #183), whose method and cases are kept and credited below. The backend's
evaluation is in the backend's `AI_USAGE.md` §3 (issue #31).

### 3.1 Approximate percentage of AI-assisted code

**About 80 % of the client's added production lines carry an AI footer, and
the team estimates the real share is close to 100 %** (see the gap below).
Measured by commit footer, the method of Jesus's interim evaluation:

- **Production code** (`src/`, `admin/src/`, `App.tsx` and `index.ts`,
  excluding `test/`, `*.test.ts` and `*.test.tsx`): **257 of 260**
  non-merge commits that add lines carry an `AI-Assisted` footer, covering
  **36,071 of 45,169** added lines (98.8 % of commits, 79.9 % of lines).
- **Tests** (`test/` and every `*.test.ts(x)` file under `src/` or
  `admin/`): **326 of 327** commits, **78,876 of 79,561** added lines.
- **The gap is mostly a traceability failure.** Three production commits
  from 2026-12-11 have no footer. The largest, `2c0b2b6` ("apply Arcilla
  visual fidelity redesign", 8,891 lines), is work that §2 records as
  AI-assisted ("Arcilla · HexaHUB visual redesign": Antigravity with
  Gemini 4 Neon, cross-reviewed by Codex). The other two, `d3e394b` (web
  audio unlock, 119 lines) and `ed3f727` (menu dock layout, 88 lines), have
  no §2 record, so whether they were AI-assisted is not documented. The
  missing footers break the rule in `AGENTS.md` §5: this is the clearest
  case where the footer alone understates AI use.
- **Negative control:** treating one marked commit (`2959449`, 2 lines) as
  unmarked drops the result to 256 commits and 36,069 lines, so the count
  reacts to a missing footer.
- **Tools, by footer line** (all 622 footers, docs included): Claude Code or
  Claude with Opus 5.5 in 453; Antigravity with Gemini (4 Neon, 4 Argon, 4)
  in 94; Codex (with or without GPT-6) in 43; Antigravity with Claude Opus
  5.5 in 8; Claude Fable in 6; 8 name Claude Code without a model; the
  other 10 combine two tools (for example Codex and Antigravity). ChatGPT
  was also used for the soundtrack work (§2, "Original audio credits").

How to read the number:

- It is an **upper bound of attribution, not of authorship**: a footer marks
  a commit the AI helped write, not how many of its lines survived the
  human review (Jesus's interim evaluation made the same point).
- It counts historical additions, including code later refactored or
  removed.
- What was **not** delegated: the generic engine design
  (`GameEngine<TCell, TMove, TState>`, `ICoord`, `IBoardGeometry`), the
  layer boundaries, the patterns and every business-rule decision (RN-xx,
  D-xx). They were decided by the team at gate 1, often by rejecting the
  AI's first proposal (§3.2).
- Tests were also written with the AI, which departs from the statement's
  preference (§7.3, practice 3) that the team write them. The team's
  control was to approve each test case at gate 1 and to break each rule on
  purpose (a mutant) to see a test fail.

Command used (Git Bash, from the repository root; for tests, change the
pathspec to `test 'src/**/*.test.ts' 'src/**/*.test.tsx'
'admin/**/*.test.ts' 'admin/**/*.test.tsx'`):

```bash
for c in $(git rev-list --no-merges HEAD); do
  add=$(git show --numstat --format= "$c" -- src admin/src App.tsx index.ts \
    ':!test' ':!*.test.ts' ':!*.test.tsx' | awk '$1!="-"{s+=$1} END{print s+0}')
  [ "$add" -gt 0 ] || continue
  git show -s --format=%B "$c" | grep -qiE '^AI-Assisted:' \
    && echo "marked $add" || echo "unmarked $add"
done | awk '{n[$1]++; l[$1]+=$2} END{for (k in n) print k, n[k], l[k]}'
```

### 3.2 Cases where the AI was wrong or suboptimal, how they were detected and corrected

Grouped by what caught them. Each case names its issue; the details are in
its §2 entry.

**Design review at gate 1 (team questions against SOLID and the rules)**

- **3D concerns packed into 2D types (#9, #10):** the AI proposed adding
  an ignored `_axis?: Axis` parameter to `IBoardGeometry.rotate`. The team
  caught that it violates ISP and makes no sense in 2D (an in-plane flip is
  forbidden by RN-03); `rotate` stayed planar. The same review renamed the
  AI's `Coord` to `HexCoord` for symmetry with `HexGeometry`.
- **Undo as an object instead of data (#78):** the AI proposed injecting a
  `CommandHistory` into Hexa Merge's options; the owner chose
  `undoAllowance?: number`, consistent with the other Merge settings.
- **Process:** the AI first proposed squash-and-merge; the team chose
  rebase-and-merge to keep the per-author history (pre-implementation
  documentation, §2).

**Peer and independent reviews (team PR review, gate 4 `review`, Gentle AI)**

- **Layer leak in Fit scoring (#155 → #181, from Jesus's evaluation):** an
  early Fit screen computed score thresholds in the presenter. Peer review
  caught it; the formula moved to the domain's `FitProgressModel`.
- **Double publication risk (#93):** an accepted level whose answer could
  not be read was reported as "Nothing was published", which could make the
  admin publish it twice although a published level is final. Fixed before
  the merge.
- **Contract mismatch (#82):** Sort progress saved `stars: 0` where the API
  contract expects `null` for Hexa Sort and rejects any value. Not fixed in
  that PR, since nothing synced progress yet: it was left as a rule for the
  future sync (CU-12).
- **Untested authorization path (#85):** swapping authorization and caching
  in `composition-root.ts` had no logout regression test; it and four
  untested presenter branches were added.
- **Retry that repeats side effects (#331):** retrying `FinishGameOnce`
  after a failed save would have queued the score and published the
  game-end event again; an explicit `retrySave` flag now deduplicates it.
- **Race tests that could not fail (#332):** synchronous test hooks let the
  sync use cases save ahead of `FinishGameUseCase`, so the new race tests
  passed even without serialization; the hooks now yield microtasks, and
  both tests fail if the queue is removed.

**Tests, type checks and mutants**

- **Hidden coupling to `HexCoord` (#165, #175, #176, from Jesus's
  evaluation):** the first Lines and Fit rules accepted only `HexCoord`
  although they needed only `ICoord.key()` and `IBoardGeometry`. Tests with
  a `SquareCoord` double failed type checking first; the rules were made
  generic, and the tests proved they run without importing `engine/hex/`.

- **Dead code that was not dead (#249):** after a mutant survived, the AI
  removed a guard as dead code; a review found it protected a cell not yet
  measured (size 0 gave `NaN`). A surviving mutant can mean a missing test.
- **Wrong test expectations (#79):** the first Merge tests read `outcome`
  from the wrong object, skipped `resolutionDone()` before checking the
  state, and set up the "emit only once" test so it could not fail. All
  fixed before committing.
- **Lint and strict types caught AI code:** `noUncheckedIndexedAccess`
  (#28), `require-await` on async fakes (#30) and `no-base-to-string` on a
  coordinate (#56).
- **Native module in Node tests (#65, PR #257, from Jesus's evaluation):**
  importing `expo-audio` eagerly crashed Jest test discovery; running Jest
  on the adapter caught it and led to a lazy import behind `IAudioPlayer`.

**Real devices and the real deployment**

- **Touch handling (#117):** testing in Expo Go on a phone caught that a
  child `<Pressable>` took the touch before the carousel's `PanResponder`.
- **Platform claim (#324):** the AI claimed how Android's default splash
  behaves; the PR's APK on the owner's phone proved it wrong (stretched
  template splash), and the splash moved to #329.
- **Web build (#230):** testing the live web export showed scores that
  were silently never queued. The cause was a fractional
  `performance.now()` play time that the score store rejects; unit tests
  missed it because the fake clock advances in whole milliseconds. The same
  check found that opening the app did not resend pending scores. Both were
  fixed (whole-millisecond play time, `submitPendingScores` on app open),
  each with a test that was red first.

**Agent and coordination mistakes**

- The AI wrongly told the owner that PRs #247 and #248 were not Ronald's;
  the GitHub login PepeTza is Ronald (#89).
- A first script read the level list with the wrong shape (#89).
- Parallel branches nearly collided on decision `D-27` (#77, #253, #258,
  from Jesus's evaluation); hosting was recorded under `D-18` instead.

### 3.3 Impact on productivity and quality

**Productivity.** Time was not measured against a manual baseline, so this
is the team's judgement. AI assistance let a team of three deliver in about
five weeks four game variants on one generic engine, an admin panel, local
storage with sync, Android, web and iOS (web) builds, and about 79,000
added test lines against 45,000 production lines. Most of the gain came
from repetitive work: variant scaffolding, ports and adapters, Skia drawing,
Testing API builders and documentation. The cost was review time, rework
when a first proposal broke the design (§3.2) and, with several tools in
parallel, keeping branches, decision ids and footers consistent.

**Quality.** The AI alone was not reliable: it proposed designs that broke
ISP, wrote tests that could not fail, removed a needed guard and made wrong
claims about platform behaviour. Quality came from the checks around it:
gate 1 design review, review of every diff, ESLint layer boundaries and
strict TypeScript, unit tests with a mutant per rule, independent reviews
at gate 4, and testing on real phones and the deployed web build. Some
limits remain: iPhone Safari was not verified on a device for every
feature, and three commits lack their footer.

**Main lesson.** The AI is fast at producing code that looks finished. What
made it trustworthy was making every claim checkable: tests that fail
first, mutants that must be caught, design choices questioned against
SOLID, and behaviour checked on the real device instead of assumed.
