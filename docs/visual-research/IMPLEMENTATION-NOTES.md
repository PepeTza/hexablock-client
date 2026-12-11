# Arcilla implementation notes

Apply in small pull requests. Use [visual acceptance](VISUAL-ACCEPTANCE.md) and the [transparent PNG pack](assets-candidates/ARTWORK-MANIFEST.md) for the menu and game titles. File names were checked against client `origin/main`. Paths below are relative to `src/frameworks/ui`. Keep board geometry sourced from the existing projected corners and keep feedback driven by existing outcomes and events. The game engine remains the authority for moves, counts, scoring, unlocks and results.

| PR | UI files | Scope and tokens | Verify on the phone |
| --- | --- | --- | --- |
| 1 | `theme/board-colors.ts`, `components/SkiaPolygonCanvas.tsx` | Central palette and projected bevel passes. Apply `cellScale`, `cellInsetScale`, `cornerCutback` and `cellRimWidth`. Draw appearance within the existing projected polygons and preserve hit targets. | Compare cell gaps on the densest Lines board. Check the free-form Fit outline and any existing non-hex projection coverage. |
| 2 | `screens/LinesGameScreen.tsx`, `screens/FitGameScreen.tsx` | Full-screen backdrops, fitted trays, title and HUD. Use variant colors, `trayRadius`, `minimumTouchTarget` and icon-labeled scores/moves where the game provides them. | Place pieces by touch and drag, check restart in the center, small-screen layout and focus behavior. |
| 3 | `components/ColorStackCell.tsx`, `screens/SortGameScreen.tsx`, `screens/MergeGameScreen.tsx` | Shape stamps and stack layers using `stackLayerDepth`. Merge numeric face colors, target hierarchy and existing input actions. | Check tall towers, four-digit values, occupied and empty cells, and direction handling. |
| 4 | The four game screens, `screens/GameResultView.tsx`, `screens/GameResultScreen.tsx` | Connect placement, rejection, transfer, fusion, line clear and goal feedback to existing UI events. Use the motion durations and static reduced-motion states. Reveal only the earned stars, with the final count visible immediately under reduced motion. Follow the [victory star study](SCREENS/victory-stars.png). | Compare adjacent-stack transfer, invalid drop, real victory and defeat. Enable reduced motion and repeat. |
| 5 | `screens/LevelSelectionView.tsx`, `screens/LevelSelectionScreen.tsx` | Present existing Fit and Sort levels on a rising zigzag. Distinguish completed, next available and locked. Preserve existing order and progression. | Scroll beyond the first Fit segment, open the current level, inspect locks and star counts, and return to the current node. |
| 6 | `screens/MainMenuView.tsx`, `screens/LeaderboardView.tsx`, `screens/LeaderboardScreen.tsx`, `screens/SettingsScreen.tsx` | HexaHUB wordmark, floating preview on a unified background, four game tabs around center Play in a bottom dock, leaderboard above the dock, podium mark and settings skin. Bind ranks, settings and route actions to existing sources. Preserve account access wherever the current menu exposes it. | Switch all four variants, check direct versus level-based entry, check ranking empty/long names and settings toggles. |
| 7 | `screens/MainMenuView.tsx` | Load the selected game's [transparent turntable](assets-candidates/transparent-previews/README.md) on demand. Use animated WebP as the portable path and a static PNG for reduced motion. Put shipping copies in the client's existing static asset tree after confirming native Android and Safari behavior. Keep a still for reduced motion and failed load. | Fast-switch all four, background and return, test offline, check Safari on iPhone and Android. Inspect the pause or static behavior with reduced motion. |
| 8 | App entry and existing UI loading surface | Recreate the [HexaHUB opening](SCREENS/loading.png) using the [motion reference](assets-candidates/loading-entry.mp4). Connect progress to actual readiness. Apply the selected game after transition and show the static art with reduced motion. | Cold start, fast local startup, offline loading and reduced motion. Confirm the menu appears when ready and that loading never blocks input after readiness. |

## Candidate asset manifest

The four menu turntables are silent, H.264, 640 × 640, 40 fps, 8 seconds each. The separate loading motion reference is 780 × 1688, 30 fps, 4.4 seconds. These are review masters. Downscale a production derivative only after testing readability at actual display size, particularly the Merge numbers.

| Asset | Bytes |
| --- | ---: |
| [lines-preview.mp4](assets-candidates/lines-preview.mp4) | 645877 |
| [fit-preview.mp4](assets-candidates/fit-preview.mp4) | 543929 |
| [sort-preview.mp4](assets-candidates/sort-preview.mp4) | 871746 |
| [merge-preview.mp4](assets-candidates/merge-preview.mp4) | 801472 |
| [loading-entry.mp4](assets-candidates/loading-entry.mp4) | 1356025 |
| [turntable-storyboard.png](assets-candidates/turntable-storyboard.png) | 345902 |

Profile the board and animation on Android and iPhone Safari before enabling bundled playback. The reference renders do not establish runtime frame rate.
