# Hexa Sort: the cascade

How a placement is resolved in Hexa Sort (RN-20, RN-21, RN-22), with worked
examples. The code is in
[`src/domain/variants/hexa-sort/`](../../src/domain/variants/hexa-sort/).

## 1. Terms

- **Stack:** the coloured chips on one cell, listed bottom to top. Colours are
  integer indexes (`0..colors-1`), as in the level spec (API contract §6).
- **Top run:** the contiguous chips of the same colour on top of a stack.
  In `[B, R, R]` the top colour is `R` and the top run is 2.
- **Transfer:** a stack moves its whole top run onto another stack whose top
  has the same colour. A stack left with no chips disappears.

## 2. The algorithm

After the tray stack is placed on an empty cell (RN-20), a queue starts with
that cell:

1. Take a cell from the queue. If it is empty, skip it. If its top run
   already reaches the goal size, remove it as in step 6 and skip it: a
   source can expose such a run when the goal size is lower than a stack.
2. **Group:** the cell itself, then its neighbours in the order the board
   geometry lists them, keeping only those whose top has the same colour.
3. If the group has only the cell, continue with the next cell.
4. **Target:** the stack of the group with the longest top run. On a tie,
   the first one in the group wins: the resolving cell, then its neighbours
   in the geometry's order (RN-22).
5. Every other stack of the group moves its top run onto the target. Each
   source goes back to the queue, because its top changed.
6. **Goal (RN-23):** once the whole group has moved, if the target's top run
   is 10 or more (`DEFAULT_CLEAR_AT`), that run is removed and counts as a
   goal. The chips under it stay on the cell and go back to the queue,
   because their top colour may now match a neighbour; a stack that was only
   the run leaves the cell empty. Otherwise the target goes back to the
   queue.
7. Repeat until the queue is empty: the board is stable.

Each transfer emits a `StackMerged` event (`from`, `to`, `color`, `count`)
and each goal a `GoalCompleted` event (`at`, `color`, `chips`) for the
screen.

**Points (RN-40):** every chip of a removed run is worth 1 point, and a
cascade that completes k goals multiplies its points by k. The game state
keeps the goals completed so far (`goals`) for the screen's counter.

**End of the game (RN-24):** after each move, once the cascade is
resolved, the rules check the end in this order:

1. **Victory** when the goals completed reach the level's `goalTarget`
   (`>=`, because one cascade can complete several goals).
2. **Defeat** when no empty cell is left to place the next stack on. Blocked
   cells are not part of the board's figure, so they never count as empty.
3. Otherwise the game goes on.

Victory is checked first, so the move that meets the goals always wins,
even when it also leaves the board full: a goal removes only the top run,
and the chips under it stay on their cell (RN-23). When the game ends, the
engine moves to its finished state and rejects every later move. `summarizeSortGame` hands the result (outcome, score,
moves and seed) to the finish use case, and `SortProgressModel` completes
the level and unlocks the next one on the first victory (RN-25), with no
stars; a defeat changes nothing (CU-07 A1).

**Why it always ends:** a transfer joins the source's top run with the
target's top run, so the total number of runs on the board drops by one with
every transfer, and a goal takes its run off the board.
The number of runs is finite, so the steps are too.

## 3. Worked examples

On hexagons the geometry lists the neighbours clockwise from the east:
E, SE, SW, W, NW, NE. `R`, `B` and `G` are three colours.

### Example 1: one transfer

| Cell | Before | After |
|---|---|---|
| centre (placed) | `[R, R]` | empty |
| east | `[B, R, R, R]` | `[B, R, R, R, R, R]` |

The group is centre and east. East has the longer top run (3 against 2), so
the centre's two reds move onto it and the centre disappears.

### Example 2: a chain

| Cell | Before | After the 1st transfer | After the 2nd |
|---|---|---|---|
| centre (placed) | `[B, B]` | `[B, B, B]` | `[B, B, B]` |
| east | `[G, B]` | `[G]` | empty |
| far east | `[G, G]` | `[G, G]` | `[G, G, G]` |

1. Centre and east share blue on top. The centre's run is longer (2 against
   1), so east's blue moves to the centre. East now shows green.
2. East goes back to the queue; its group is east and far east, both green.
   Far east is longer (2 against 1), so east's green moves there and east
   disappears.

### Example 3: a tie

| Cell | Before | After |
|---|---|---|
| centre (placed) | `[R]` | empty |
| south-east | `[G, R, R, R]` | `[G, R, R, R, R, R, R, R]` |
| west | `[B, R, R, R]` | `[B]` |

South-east and west both have a top run of 3. South-east comes first in the
geometry's order (E, **SE**, SW, **W**, ...), so it is the target and
receives the centre's red and west's three reds. If the centre had tied too,
the centre would have won, because the resolving cell always comes first.

### Example 4: a goal

| Cell | Before | After |
|---|---|---|
| centre (placed) | `[R, R]` | empty |
| east | `[B, B, B, R×8]` | `[B, B, B]` (goal) |

East has the longer top run (8 against 2), so the centre's two reds move
onto it. East's top run is now 10, so the ten reds are removed: one goal and
10 cleared chips, worth 10 points. The three blues stay on east and go back
to the queue; a neighbour with blue on top would now join them.

Only the top run counts: `[R×6, B, B, R×4]` holds ten reds, but its top run
is four, so it stays.

### Example 5: two goals in one cascade

| Cell | Before | After the 1st step | After the 2nd |
|---|---|---|---|
| centre (placed) | `[B×9]` | empty (goal) | empty |
| east | `[G×5, B]` | `[G×5]` | empty (goal) |
| far east | `[G×5]` | `[G×5]` | empty |

1. East's blue joins the centre's nine: ten blues, so the centre is removed.
   East now shows five greens.
2. East and far east tie at five; east is the resolving cell, so it wins and
   reaches ten greens: removed too.

Two goals and 20 cleared chips in one cascade score 20 × 2 = 40 points.

## 4. Other cell shapes (OCP)

The rules and the cascade use only `neighbours()` and `key()` of the board
geometry. They never read hexagonal coordinates, so the same code runs on
squares or triangles:

- `createSortGame` receives the geometry (`IBoardGeometry<TCoord>`) and the
  board figure (`BoardShape<TCoord>`) from outside (DIP).
- `createHexSortGame` is the only place that builds hexagons, from the
  level's radius (default 2, as the level spec v1 requires).
- Another shape adds its geometry and a function like `createHexSortGame`;
  nothing in Hexa Sort or the engine changes. `sort-game.test.ts` proves it
  by playing on a square board with four neighbours per cell.

With squares the tie-break follows the square geometry's own neighbour order,
so RN-22 holds without change.

## 5. How the screen shows the cascade

The engine resolves the whole cascade inside one `applyMove` and only reports
events (#61). The screen replays them so the player sees each step (#88):

1. `cascadeFrames` (`hexa-sort/cascade-frames.ts`) builds a first frame with
   the board before the move plus the placed stack, then one frame per
   event: a `StackMerged` moves `count` chips of `color` from the top of
   `from` onto `to`, and a `GoalCompleted` removes the top run of `at` (the
   chips under it stay). The last frame always
   equals the board the engine kept.
2. `SortGamePresenter` returns those frames as steps from `place(cell)`, or
   the session's reason when the move is rejected. A transfer step also says which chips
   moved, from which cell to which (`SortTransferView`). The presenter does
   not call `resolutionDone()`: the session stays `resolving` (D-22) and
   ignores any other move (RN-06).
3. `SortGameScreen` lets the player drag the tray stack onto a cell
   (`react-native-gesture-handler`, D-24); a drop outside the board places nothing and shows a hint. It shows one step every 350 ms (`FRAME_MS`, animation timing
   only); in a transfer the moved chips fly along a small arc to the target
   for 250 ms (`FLY_MS`), so the player sees where they go and why a cell
   empties. Then it calls `resolutionDone()`, refreshes the view and checks
   the end of the game. Dragging is off while `isResolving` is true.

Level Selection lists the 10 levels bundled from `levels/hexa-sort` (#89),
then the ones downloaded later. A game starts from its level's spec:
`SortVariantFactory` reads it with the Sort validator and builds the board,
the tray and the goals, with the seed the admin fixed for the level or a new
random one. The main menu demo keeps its own board (`frameworks/sort-demo.ts`,
D-31).

## 6. Not yet implemented

- A goal size per level: the level spec v1 (API contract §6) has no field
  for it, so every level uses `DEFAULT_CLEAR_AT`. Adding one changes the
  contract.

The goal decisions of #73 (top run only, only the chips of the removed run
score, checked after each step) are in RN-23 and RN-40.

## 7. Known duplication

`SortStackSource` checks the tray limits of the level spec (2 to 8 colours,
heights 1 to 9) with its own constants, as the backend does in
`plausibility-limits.ts`. If the spec changes those limits, both places must
change; the API contract (§6) is the source of truth.

The backend's score plausibility check (`plausibility-limits.ts`) assumes
RN-40's 1 point per chip. `SortScoringPolicy` takes the chip value as
configuration, so raising it means raising that limit too, or honest scores
are rejected.

## Initial stability (client #325, level spec section 6)

`SortLevelValidator` (`sort-level-validator.ts`) checks that every
`initialStacks` board is already settled before play begins, using the
geometry's `neighbours()` without assuming hexagonal coordinates:

1. **Top run below clearing threshold:** for every initial stack,
   `stack.topRun() < clearAt` (defaulting to `DEFAULT_SORT_RULES.clearAt`,
   which is `10` in `sort-rules.json`). A violation rejects
   `spec.initialStacks[i]`.
2. **No matching adjacent top colours:** no two neighbouring occupied cells
   in `initialStacks` may share the same top colour (`stack.top()`). Blocked
   and empty cells carry no stack, so they are excluded and never trigger a
   neighbour match. A violation rejects `spec.initialStacks[i]` for the
   conflicting stack.

### Backend verification status (`PepeTza/hexablock-backend`)

Read-only verification against `PepeTza/hexablock-backend` confirms:

- **Matching neighbouring top colours:** already enforced on the backend by
  `checkStable` in `SortSpecV1Validator` and documented in
  `docs/api-contracts.md` §6 (merged via backend PR #137 on
  `2026-12-13T21:27:35Z`).
- **Top run clearing threshold:** intentionally omitted in backend schema v1
  because v1 caps initial stack height at `9` (`MAX_HEIGHT = 9`), whereas the
  client's default `DEFAULT_CLEAR_AT` is `10` (`topRun` on a v1 stack can
  reach at most `9`). If the client's `clearAt` is ever lowered to `<= 9` or
  parameterized per level in a future schema version, coordinated backend
  validation must be added alongside the contract change.
