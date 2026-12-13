# Arcilla visual update and performance notes

## Changes in the client

- The [Arcilla redesign](https://github.com/PepeTza/hexablock-client/pull/301) updates the game's visual presentation.
- The [web gameplay and control fixes](https://github.com/PepeTza/hexablock-client/pull/308) synchronize Merge tile numbers with movement, recreate level-map canvases on return and align the pause and settings controls across the four games.
- The [Arcilla app icon update](https://github.com/PepeTza/hexablock-client/pull/327) updates the app icon and adds a web favicon.

## Android performance measurements

On an Infinix X6855 running Android 16, two development APKs from the graphics
optimisation branch were compared in Hexa Sort level 1. Six starting stack
configurations were matched between builds. For each stack, the test recorded
six returns to the tray and one successful placement.

| Gesture | Baseline median P95 | Updated median P95 |
| --- | ---: | ---: |
| Return a stack to the tray | 28 ms | 24 ms |
| Place a stack | 28.5 ms | 24.5 ms |

These are medians of the Android `gfxinfo` 95th-percentile frame times for each
matched stack. The metric covers the full window during the gesture. The
updated runs followed the baseline runs and the device was cooler, so the
difference cannot be attributed entirely to the build. The results apply to
the tested short stacks and APKs.

Development builds: [baseline](https://github.com/PepeTza/hexablock-client/commit/7813b5f9aa4a698f0f6945ba2c524852b91b8b5d)
and [updated](https://github.com/PepeTza/hexablock-client/commit/2ceee5b973d137d071fb8f69a6381236128e4d06).
