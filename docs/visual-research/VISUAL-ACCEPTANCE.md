# HexaHUB visual acceptance

Use the versioned PNG artwork and the mobile screenshots together. Review a real capture at the same viewport and state before closing each UI change.

## Source of truth

- [Current menu](SCREENS/game-selector.png) · [all four gameplay screens](SCREENS/approved-gameplay.png) · [levels](SCREENS/level-maps.png) · [results](SCREENS/results.png)
- [Transparent artwork and dimensions](assets-candidates/ARTWORK-MANIFEST.md) · [color and motion tokens](DESIGN-TOKENS.md) · [before baseline](before/README.md)

## Menu at 390 × 844

| Element | Reference |
| --- | --- |
| Header | Brand artwork at upper left, with 16 dp horizontal inset. Settings is a 44–45 dp button at the opposite edge. |
| Selected-game title | Use its `menu-title-*.png` plaque, centered. The reference title area starts at roughly 14% of screen height and is approximately 290 × 108 dp. |
| Game art | Center the art at about 44% of screen height. The stage is approximately 87% of screen width, with transparent `board-art-*.png` stills above the continuous backdrop. Orbit strokes and sparks are decorative. |
| Description | One short line centered below the stage, around 63% of screen height. |
| Classification | Raised cream strip with the supplied podium icon. At reference size it sits 120 dp above the bottom and is about 55 dp high. |
| Dock | 99 dp high in the reference before device-specific insets. Order is Lines, Fit, Play, Sort, Merge. The visible Play emblem is approximately 70 dp wide at the reference size and overlaps the dock's upper edge. Measure its opaque pixels rather than its padded PNG canvas. |
| Interaction | A tab changes the selected game. Play opens Lines and Merge directly or the Fit and Sort level picker, using existing routes. Keep accessible text for artwork-only controls. |

Keep the underlying background continuous from title to dock. A framed hero card, carousel arrows and a rectangular video region materially change the approved composition.

| Variant | Menu gradient top | Center glow | Bottom |
| --- | --- | --- | --- |
| Lines | #EDAA73 | #FFE0AA | #C77855 |
| Fit | #C4BA87 | #F7DFA8 | #8BA487 |
| Sort | #D78C64 | #F5C18C | #A45743 |
| Merge | #CE9B99 | #F2D2AE | #956B85 |

Use the [transparent turntables](assets-candidates/transparent-previews/README.md) so the menu backdrop remains visible. Start with animated WebP and keep the transparent PNG still for reduced motion and load failures. Verify playback on Android and iPhone Safari.

## Gameplay

Use the supplied `game-title-*.png` artwork, which differs from the menu titles. Keep stats in the upper region, a visible gap before the board, and a tray centered around five sixths of usable screen height. Use responsive layout for the user's insets and large type.

- Lines shows the full board and three recognizable polyhex pieces in the tray.
- Fit uses a wider board stage. Increase the projection scale within the available stage while preserving the actual level silhouette, placement behavior and safe hit bounds.
- Sort preserves the goal bar, stamped symbols and visible sides on stacks. The reset control stays centered below the tray.
- Merge prioritizes numeric tile values and floating cells. The lower section presents the movement hint and real controls. Mockup arrow icons may act as input only if the implementation supplies those actions.

Use live UI for numbers, boards, trays, touch targets, labels, rankings, levels and results. The graphics provide visual details while the game data and existing components determine state. Use the reference loading animation as choreography. A production loading bar should follow real readiness.

## Review evidence

Capture the current native Android menu with Sort selected and compare it beside [the approved Sort menu](SCREENS/menu-sort.png). Then compare one ordinary board and a wider Fit board against the approved screenshots. Verify switching and launching all four games, small screens, safe areas, touch, and reduced motion. Report visual discrepancies separately from runtime or test results.
