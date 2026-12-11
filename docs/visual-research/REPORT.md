# HexaHUB · Arcilla mobile visual research

## Decisions and review status

HexaHUB is the display name. The approved mobile gameplay screens use Arcilla with a different backdrop and HUD rhythm for each variant. Illustrated clay wordmarks identify the games. The boards sit below the HUD, the Fit board fills more of the usable width and the piece tray sits near the lower fifth of the screen. The board floats over the screen background. Hexagons have narrow gaps, shallow recesses and softly beveled edges. Symbols distinguish tile colors. Merge preserves number hierarchy. Sort exposes stack layers and uses a small count badge where needed.

The latest approved menu preview assets are four double-sided 3D turntables. The cell side is modeled as a continuous surface. The upright board rotates at a uniform speed. The second face demonstrates a different move. The [storyboard](assets-candidates/turntable-storyboard.png) shows both faces and the edge.

| Variant | First face | Second face |
| --- | --- | --- |
| Lines | A placement completes and clears a horizontal line | A different piece completes and clears a diagonal line |
| Fit | A four-cell piece completes the silhouette | A three-cell piece fills a different gap in the same silhouette |
| Sort | Four colors transfer from one stack into matching neighbors | Two red tiles join a stack of eight and the resulting stack clears |
| Merge | A rightward swipe combines 512 + 512 into 1024, with room around the tiles | An upward diagonal swipe merges one pair in a different arrangement |

The selector uses a continuous backdrop, a centered game wordmark and a floating 3D preview. The bottom dock groups four variant buttons around Play, with the leaderboard entry just above it. The opening shows the HexaHUB wordmark, four board illustrations and a segmented loading indicator before revealing the menu. The level maps, leaderboard, settings and result views are reference compositions. They contain sample content. The mockup buttons, counters and sample moves are visual examples. Bind the production views to their existing data and available actions. Lines and Merge use direct entry. Fit and Sort use their existing level selection flow. The preview videos are original prerenders.

## Current visual set

Use the images listed below together. Each menu sample uses the artwork from the latest double-sided turntable. The victory study shows a three-star example revealing earned stars in sequence. The game result supplies the real number of stars.

## Files

- [Transparent menu animations](assets-candidates/transparent-previews/README.md)

- [Visual acceptance and layout measurements](VISUAL-ACCEPTANCE.md) · [Transparent artwork manifest](assets-candidates/ARTWORK-MANIFEST.md)

- [Loading screen](SCREENS/loading.png) · [Opening motion reference](assets-candidates/loading-entry.mp4)

- [Gameplay overview](SCREENS/approved-gameplay.png) · [Lines](SCREENS/lines-board.png) · [Fit](SCREENS/fit-board.png) · [Sort](SCREENS/sort-board.png) · [Merge](SCREENS/merge-board.png)
- [Selector](SCREENS/game-selector.png) · [Fit map](SCREENS/level-map-fit.png) · [Sort map](SCREENS/level-map-sort.png) · [Settings](SCREENS/settings.png) · [Both level maps](SCREENS/level-maps.png) · [Settings and leaderboard overview](SCREENS/settings-and-ranking.png)
- [Leaderboard](SCREENS/leaderboard.png) · [Victory](SCREENS/victory.png) · [Defeat](SCREENS/defeat.png) · [Results overview](SCREENS/results.png) · [Victory star sequence](SCREENS/victory-stars.png)
- [Design tokens](DESIGN-TOKENS.md) · [Implementation notes](IMPLEMENTATION-NOTES.md)

## Android baseline

The [ADB walkthrough and before/after comparison](before/README.md) show the existing Android build alongside the approved design.

## References

The phone sessions covered Hexa Sort, Hexa Sort Color Blast and Hexa Up!. Their narrow gaps, legible stack layers, embossed color cues and gesture feedback informed the mobile design. Third-party captures stayed in local scratch. [Hexa Sort store listing](https://play.google.com/store/apps/details?id=com.gamebrain.hexasort)

The rotating miniature is inspired by the supplied Nintendo 3DS menu examples. The Arcilla clips use original board geometry and game illustrations. [Cartridge banner](https://www.youtube.com/watch?v=HuvLtCmNmVQ) · [Demo banners](https://www.youtube.com/watch?v=TAol7kaYc3U) · [Custom banner](https://www.youtube.com/watch?v=MH9wHAVmPas)

The catalog scan covered movements, icon silhouettes and tile geometry. No catalog assets are included in the package. [LottieFiles](https://lottiefiles.com/free-animation/trophy-confetti-vKQ3ctAK2C) · [Game-icons.net](https://game-icons.net/) · [Rive](https://rive.app/game-ui) · [Kenney Hexagon Kit](https://kenney-assets.itch.io/hexagon-kit) · [React Bits](https://reactbits.dev/animations/animated-content)
