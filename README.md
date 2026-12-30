<div align="center">

# InstaLens

**Your private Instagram follower auditor**

[Start here](TUTORIAL.md) · [Offline viewer](InstaLens-Offline.html) · [Disk Mode](Disk-Mode.md) · [Test results](TEST-RESULTS.md) · [Contribute](CONTRIBUTING.md)

![InstaLens overview illustration](assets/instalens-showcase.jpeg)

</div>

Compare followers and following on your own device. See mutuals, fans and accounts that do not follow back. Compare two follower lists to see which usernames disappeared. No InstaLens account, analytics service or upload required.

**Try it without Instagram.** Download the repository with **Code → Download ZIP**, extract it and open **InstaLens-Offline.html** in a desktop browser. Choose **Try sample data**. Expect 5 followers, 6 following and 3 friends. GitHub's file preview shows the source. Run the extracted HTML locally.

## Choose a method

| Method | Best for | Limits |
|---|---|---|
| [Offline archive](TUTORIAL.md#1-review-an-archive) | Local JSON comparison, search, stars, pending requests, CSV and JSON | 1 million unique usernames per list, 512 MiB combined per selection |
| [Disk Mode](Disk-Mode.md) | Large extracted archives, local SQLite, prefix search and five lists | Node.js 24+, 50 million input rows per list including duplicates, 100 million combined |
| [Live dashboard](TUTORIAL.md#3-optional-live-dashboard) | Optional desktop session, verified/private filters, account-specific whitelist and review | Experimental. Up to 200 pages requesting 50 rows per list. Rate limits or incomplete responses can stop a scan earlier. |

The two archive methods are read-only. They cannot change Instagram relationships. Use extracted JSON files. Direct ZIP import is unsupported. Resource limits can be lower on your device.

## v1.0.9 · Smart Protection

![Smart Protection feature illustration](assets/instalens-features.jpeg)

- **Cooldown and countdown.** HTTP 429 stops the operation. InstaLens honors a usable Retry-After value or waits 15 minutes locally. The timer cannot predict Instagram availability. Nothing restarts automatically.
- **Smart scan.** Concurrent starts are blocked in the same dashboard. Empty lists skip pagination. A second scan within one minute of a successful scan asks for confirmation. Pause, resume or cancel between requests.
- **Freshness and accuracy.** Check the age of the last complete scan. Cached results can be stale. Partial or unverified results require review. Diagnostics show page counts, duplicates, invalid rows and missing counts for finished list passes. A count mismatch permits one recheck. A failed scan keeps the previous snapshot.
- **Session protection and fallback.** Account changes, authorization failures and login challenges stop processing. If access is unavailable, use Offline Archive with an existing export.
- **Review controls.** Search, sort, copy or export the filtered list. Star accounts to protect them and back up the whitelist. Batch actions require confirmation, prechecks and verification, with a maximum of 50 per page. They can change your account and may fail. Avoid them when unsure.

## Privacy and accuracy

Offline comparisons run on this device. Disk Mode creates an unencrypted database and a loopback-only viewer. Keep exports, backups and viewer URLs private. Live mode uses your signed-in Instagram session and contacts Instagram. Profile images can load from Meta. Scan data, speed, whitelist and cooldown use browser storage on Instagram's origin, accessible to scripts on that origin. Clear Cache retains the cooldown. If storage is blocked, settings and cooldown may not persist after reload.

Counts describe the loaded data. Missing usernames can reflect renamed or unavailable accounts or incomplete exports. New Unfollowers cannot establish intent or an exact departure date. Use full-date exports from the same account.

## Compatibility

Desktop Brave on macOS was tested offline. Other desktop browsers and operating systems need independent testing. Narrow layouts were tested in a desktop browser. No Android, iOS or iPadOS live workflow is verified. Mobile console extensions are outside the supported setup. See the [method review](COMPATIBILITY.md).

## Feedback and licensing

[Report a problem or test the release](https://github.com/shabbirshowne/InstaLens/issues) using synthetic examples only. Star the repository to find it later. [Shabbir Showne](https://shabbirshowne.com) · [GitHub](https://github.com/shabbirshowne) · contact@shabbirshowne.com

Copyright © 2026 Shabbir Showne. Source available under the [InstaLens Personal Use and Contribution License](LICENSE). Personal testing and contribution forks are welcome. Commercial use, resale and independent redistribution require written permission. Independent of Instagram and Meta.
