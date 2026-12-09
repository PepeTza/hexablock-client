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
| [`auth-session/`](./auth-session/) | `WebAuthSessionTestAPI` | `AuthSessionMother` | `test/frameworks/web-auth-session-store.test.ts` |
| [`exception-handling/`](./exception-handling/) | `ExceptionHandlingTestAPI` (fakes `ScriptedCommandService`, `ScriptedAsyncCommandService`) | — | `test/application/aspects/exception-handling-decorator.test.ts` |
| [`finish-game/`](./finish-game/) | `FinishGameTestAPI` | `FinishedGameMother` | `test/application/use-cases/finish-game.test.ts` |
| [`game-result/`](./game-result/) | `GameResultTestAPI` | `GameResultMother` | `test/adapters/presentation/game-result/game-result-presenter.test.ts` |
| [`merge-game/`](./merge-game/) | `MergeGameTestAPI`, `SquareLineMergeTestAPI`, `MergeVariantFactoryTestAPI` | `MergeGameMother`, `SquareLineMergeMother` | `test/domain/variants/hexa-merge/hexa-merge-game.test.ts` |
| [`player-progress/`](./player-progress/) | — | `PlayerProgressMother` | `finish-game/` |

Shared fakes in [`fakes/`](./fakes/): `InMemoryProgressRepository`,
`InMemoryProgressSyncQueue`, `InMemoryScoreSubmissionQueue`,
`FixedSessionProvider`, `RecordingEventBus`, `RecordingLogger`.

## Not migrated yet (#281)

The flat files in this folder (`*-test-builder.ts`, `api-contract-mother.ts`,
`square-geometry.ts`, `node-sqlite-database.ts`, …) predate the three-level structure. Each layer's
migration moves the files it uses into a topic folder or `fakes/`; until
then, do not add new flat files.
