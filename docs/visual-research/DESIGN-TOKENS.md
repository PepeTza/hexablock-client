# Arcilla design tokens

Colors below specify the approved mobile visual direction. Geometry and animation values are proposed implementation defaults inferred from the reference screens. Validate at the real cell sizes on device. Place board palette definitions in the shared UI theme.

| Web prototype role | Token | Value |
| --- | --- | --- |
| Text on cream | contentPrimary | #4A261F |
| Secondary text on cream | contentSecondary | #75432E |
| Text on colored pills | contentInverse | #FFF1CF |
| Title face | headingFace | #FFF1CA |
| Board cell recess, upper | cellInsetUpper | #84614E |
| Board cell recess, middle | cellInsetMiddle | #AC826B |
| Board cell recess, lower | cellInsetLower | #BF9880 |
| Board cell rim | cellRim | #CDA082 |
| Board cell rim highlight | cellRimHighlight | #EAC3A1 |
| Board cell edge | cellEdge | #54362C |
| Board shadow | boardShadow | #371407 at 32% |
| Tray rim | trayRim | #9F654E to #69432F |
| Tray inset | trayInset | #372119 at 43% |
| Control face | controlFace | #FFF3D6 to #E9BD88 |
| Control edge | controlEdge | #8E5036 |
| Progress fill | progressFill | #FFE198 to #EDA14A |

| Game | backgroundTop | backgroundGlow | backgroundBottom | primaryPill |
| --- | --- | --- | --- | --- |
| Lines | #EDAE75 | #FFDAA0 | #CF8257 | #B65134 to #863821 |
| Fit | #C7B078 | #F5D7A6 | #8AA48A | #4D8873 to #2C6252 |
| Sort | #C87A55 | #EEAA73 | #915039 | #944736 to #652D26 |
| Merge | #C99892 | #EAC0AA | #946171 | #8B5472 to #6D3C58 |

| Tile | Face gradient | Side | Mark |
| --- | --- | --- | --- |
| Terracotta | #E98060 to #B84D35 | #77302A | #7A2A1C spark |
| Jade | #7BBA9D to #367F70 | #1D554E | #154D43 leaf |
| Honey | #FFD88C to #CE8B42 | #8A532B | #81501D crescent |
| Plum | #B17BAF to #946092 | #68426D | #522C54 diamond |
| Blue | #72ABC6 to #5C98B6 | #305F79 | #264C63 ring |
| Amber | #E8AA5D to #D48B43 | #995321 | #743E1E chevron |

Merge's preview maps 16 to amber, 32 to blue, 64 to jade, 128 to plum, 256 to amber, 512 to terracotta and 1024 to honey. For production, cover all supported powers of two, with readable numeric labels and a deterministic fallback above the final explicit entry. The game value is the primary identifier.

| Geometry | Token | Value |
| --- | --- | --- |
| Grid cell scale relative to projected corners | cellScale | 0.98 |
| Piece scale relative to projected corners | tileScale | 0.92 |
| Inner recess scale | cellInsetScale | 0.83 |
| Corner cutback from each polygon corner along its edges | cornerCutback | 0.10 of edge length |
| Drawn rim stroke | cellRimWidth | 0.8–1.2 dp |
| Tile side offset | tileSideDepth | 0.14 of cell radius |
| Sort layer spacing | stackLayerDepth | 0.15 of cell radius |
| Board cast-shadow offset and blur | boardShadowOffset / boardShadowBlur | 8 dp / 12 dp |
| HUD pill and tray radius | statRadius / trayRadius | 14 dp / 25 dp |
| Restart button | restartWidth / restartHeight / restartRadius | 52 dp / 47 dp / 17 dp |
| Title / HUD number / HUD caption | titleSize / statValueSize / statCaptionSize | 48 / 21–24 / 10–11 sp |
| Gameplay tray anchor | trayVerticalAnchor | center near 5/6 of usable screen height, adapted to safe areas and short screens |
| Fit gameplay stage | fitBoardWidth | target 90–95% of available content width for the mockup silhouette, with input-safe padding |
| Game selector dock | selectorDockHeight | 99 dp before system insets |
| Center Play emblem | playEmblemSize | 70 dp |
| Small controls | minimumTouchTarget | 44 × 44 dp |

| Motion | Duration | Curve or staging |
| --- | --- | --- |
| Press / release | 100 / 150 ms | cubic-bezier(0.23, 1, 0.32, 1) |
| Hand-off / placement | 180 ms | cubic-bezier(0.23, 1, 0.32, 1) |
| Rejected placement return | 160 ms | cubic-bezier(0.23, 1, 0.32, 1), with clear status |
| Sort transfer | 240 ms | arc, stagger consecutive tiles by 32–40 ms |
| Merge settle | 180 ms | scale 1 → 1.10 → 1, cubic-bezier(0.23, 1, 0.32, 1) |
| Lines clear | 220 ms | short highlight then opacity and scale out |
| Victory stars | 160 ms reveal per earned star with an 85 ms stagger | cubic-bezier(0.23, 1, 0.32, 1); reveal only the earned count |
| Goal or result entry | 260 ms | cubic-bezier(0.23, 1, 0.32, 1) |
| Loading wordmark entrance | 640 ms | ease out, gentle settle |
| Loading board artwork | 810 ms per board, staggered 110 ms | ease-out slide, scale and fade |
| Loading-to-menu transition | 720 ms in the reference | crossfade after loading completes; honor reduced motion |
| Menu turntable | 8,000 ms | linear axis rotation, 360°, 40 encoded fps |
| Reduced motion | immediate | final board state, accessible status, static front image for the preview |
