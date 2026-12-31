# InstaLens support

Start with the [illustrated walkthrough](TUTORIAL.md). For a quick check, open **InstaLens-Offline.html** and choose **Try sample data**.

## Live scan

| Problem | What to try |
|---|---|
| I cannot find the Console | Open your own Instagram profile in desktop Brave or Chrome. Use the browser menu → More tools → Developer tools → Console. [See the controls](TUTORIAL.md#3-optional-live-dashboard). |
| Pasting is blocked or the code is unfamiliar | Leave the warning in place. Close DevTools and [use the offline viewer](TUTORIAL.md#1-review-an-archive). |
| No dashboard appears | Check that you used the Instagram tab and the full official script. If your session expired, sign in through Instagram directly. Never share cookies or console logs. |
| Scan Now is unavailable or I see 429 | Stop live attempts and use an archive. A countdown cannot guarantee access. |
| Counts differ | Check **Latest scan** for partial data. [Compare the lists](TUTORIAL.md#4-reconcile-a-partial-scan). Missing names alone cannot confirm an unfollow. |

## Archive and history

| Symptom | Next step |
|---|---|
| Archive does not load | Extract the ZIP. Select the following file and every follower part from one JSON export. |
| History is empty | Save two dated snapshots under one account label. Restore a backup before adding data to an empty history. |
| Only HTML files | [Request JSON](TUTORIAL.md#download-your-instagram-data) and choose All time. Renaming an HTML file will not convert it. |
| Files are missing | Extract the Instagram ZIP separately. Search for following.json and all numbered followers files. Keep parts from the same export together. |
| I still see sample counts | Open the app viewer instead of Analytics-Demo.html. Select your own JSON files and check for an import error. |
| My archive is too large | Follow the [Mac](Disk-Mode.md#mac) or [Windows](Disk-Mode.md#windows) steps. |

## Disk Mode

| Symptom | Next step |
|---|---|
| node is not recognized | Install Node.js 24+ and reopen Terminal or PowerShell. Run `node --version`. |
| Cannot find module | Open the folder containing instalens-disk.cjs. Check with `ls` on Mac or `Get-ChildItem` in PowerShell. |
| Database already exists | Keep it. Use a new name for a new export, or run only the view command for an existing database. |
| Local page will not open | Leave the viewer running and use the exact address it printed. Do not share that address. |

For a public question, use [Discussions](https://github.com/shabbirshowne/InstaLens/discussions). For reproducible bugs or ideas, [choose an issue template](https://github.com/shabbirshowne/InstaLens/issues/new/choose). Share synthetic examples only. Report vulnerabilities [privately](SECURITY.md) and behavior concerns under the [code of conduct](CODE_OF_CONDUCT.md).
