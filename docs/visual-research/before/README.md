# Before · Android baseline

ADB captures from the existing HexaBlock Suite client, revision `4e60583` (local `origin/main` at capture time). The app ran on the Infinix NOTE 50 Pro in Expo Go through a USB/Metro connection, with Wi-Fi disabled and the account signed out. The Expo tools bubble belongs to the development host.

## Compare

- [Before and after](comparison.png) · menu, four boards and a victory example. The victory examples are Fit in the capture and Sort in the redesign. The right-side images are design mockups.
- [All captured screens](contact-sheet.png) · full-resolution originals in [screens](screens/).

| Capture | What it shows |
| --- | --- |
| [Main menu](screens/01-main-menu.png) and [list selector](screens/23-game-selector.png) | Existing menu and game selection |
| [Lines](screens/02-lines-board.png), [placement](screens/03-lines-play.png) and [pause](screens/04-lines-pause.png) | Board, tray, score and pause actions |
| [Fit levels](screens/06-fit-level-selection.png), [Fit board](screens/07-fit-board.png) and [victory](screens/10-fit-outcome.png) | Level selection, local gameplay and a three-star result |
| [Sort levels](screens/13-sort-level-selection.png), [Sort board](screens/14-sort-board.png) and [placement](screens/15-sort-placement.png) | Level selection, stacks, goal and placement |
| [Merge](screens/17-merge-board.png), [late game](screens/19-merge-late-game.png) and [defeat](screens/20-merge-result.png) | Opening state, a populated board and a real result |
| [Settings](screens/21-settings.png), [leaderboard](screens/22-leaderboard-offline.png) and [guest account](screens/24-account-guest.png) | Settings and signed-out states |

The leaderboard capture shows the guest state. Signed-in and network-backed screens were outside this offline walkthrough. Fit's gameplay header reads “Demo de Fit” in this build.

## Video

- [Menu and Lines walkthrough](videos/01-gameplay-tour.mp4)
- [Fit placement and victory](videos/02-fit-example.mp4)
- [Sort and Merge walkthrough](videos/03-sort-and-merge.mp4)
- [Merge defeat and menu screens](videos/04-menus-and-defeat.mp4)

ADB screen recordings are silent. They show real interactions on the baseline app. The separate [redesign](../REPORT.md) catalog describes the proposed visual treatment.
