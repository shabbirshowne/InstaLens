<div align="center">

# InstaLens

**Your private Instagram follower auditor**

[![★  Star InstaLens](assets/star.svg)](https://github.com/shabbirshowne/InstaLens) [![＋  Follow @shabbirshowne](assets/follow.svg)](https://github.com/shabbirshowne) [![↗  Official website](assets/website.svg)](https://shabbirshowne.com) [![{ }  View script](assets/code.svg)](instalens.js) [![§  License](assets/license.svg)](LICENSE)

Compare followers, find mutuals and review changes on your own device.  
**v1.0.9** · Smart Protection · Offline archive viewer · Disk Mode

![InstaLens overview illustration](assets/instalens-showcase.jpeg)

[Quick start](TUTORIAL.md) · [What changed](CHANGELOG.md) · [Test results](TEST-RESULTS.md) · [Contribute](CONTRIBUTING.md)

</div>

> **Independent software** · InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.

## ✨ Explore your audience

<table>
<tr>
<td width="50%" valign="top">
<h3>📊 Audience overview</h3>
<p>See who follows back, find mutual friends and compare follower counts across two snapshots.</p>
</td>
<td width="50%" valign="top">
<h3>🔍 Relationship filters</h3>
<p>Explore fans, pending requests and one-way connections. Search, sort and export your results as CSV or JSON.</p>
</td>
</tr>
<tr>
<td valign="top">
<h3>⭐ Protected accounts</h3>
<p>Star accounts in the live dashboard, paste a list of usernames or restore a whitelist backup before reviewing changes.</p>
</td>
<td valign="top">
<h3>🔒 Private archive review</h3>
<p>Compare extracted files locally without signing in. Use Disk Mode for larger lists. No InstaLens account or upload required.</p>
</td>
</tr>
</table>

## 🚀 Start with the sample

**Try it without Instagram.** Download the repository with **Code → Download ZIP**, extract it and open **InstaLens-Offline.html** in a desktop browser. Choose **Try sample data**. Expect 5 followers, 6 following and 3 friends. GitHub's file preview shows the source. Run the extracted HTML locally.

## 🧭 Choose a method

| Method | Best for | Limits |
|---|---|---|
| [Offline archive](TUTORIAL.md#1-review-an-archive) | Local JSON comparison, search, stars, pending requests, CSV and JSON | 1 million unique usernames per list, 512 MiB combined per selection |
| [Disk Mode](Disk-Mode.md) | Large extracted archives, local SQLite, prefix search and five lists | Node.js 24+, 50 million input rows per list including duplicates, 100 million combined |
| [Live dashboard](TUTORIAL.md#3-optional-live-dashboard) | Optional desktop session, verified/private filters, account-specific whitelist and review | Experimental. Up to 200 pages requesting 50 rows per list. Rate limits or incomplete responses can stop a scan earlier. |

The two archive methods are read-only. They cannot change Instagram relationships. Use extracted JSON files. Direct ZIP import is unsupported. Resource limits can be lower on your device.

## ⚡ v1.0.9 · Smart Protection

![Smart Protection feature illustration](assets/instalens-features.jpeg)

- **Cooldown and countdown.** HTTP 429 stops the operation. InstaLens honors a usable Retry-After value or waits 15 minutes locally. The timer cannot predict Instagram availability. Nothing restarts automatically.
- **Smart scan.** Concurrent starts are blocked in the same dashboard. Empty lists skip pagination. A second scan within one minute of a successful scan asks for confirmation. Pause, resume or cancel between requests.
- **Freshness and accuracy.** Check the age of the last complete scan. Cached results can be stale. Partial or unverified results require review. Diagnostics show page counts, duplicates, invalid rows and missing counts for finished list passes. A count mismatch permits one recheck. A failed scan keeps the previous snapshot.
- **Session protection and fallback.** Account changes, authorization failures and login challenges stop processing. If access is unavailable, use Offline Archive with an existing export.
- **Review controls.** Search, sort, copy or export the filtered list. Star accounts to protect them and back up the whitelist. Batch actions require confirmation, prechecks and verification, with a maximum of 50 per page. They can change your account and may fail. Avoid them when unsure.

## 🛡️ Privacy and accuracy

Offline comparisons run on this device. Disk Mode creates an unencrypted database and a loopback-only viewer. Keep exports, backups and viewer URLs private. Live mode uses your signed-in Instagram session and contacts Instagram. Profile images can load from Meta. Scan data, speed, whitelist and cooldown use browser storage on Instagram's origin, accessible to scripts on that origin. Clear Cache retains the cooldown. If storage is blocked, settings and cooldown may not persist after reload.

Counts describe the loaded data. Missing usernames can reflect renamed or unavailable accounts or incomplete exports. New Unfollowers cannot establish intent or an exact departure date. Use full-date exports from the same account.

## 💻 Compatibility

Desktop Brave on macOS was tested offline. Other desktop browsers and operating systems need independent testing. Narrow layouts were tested in a desktop browser. No Android, iOS or iPadOS live workflow is verified. Mobile console extensions are outside the supported setup. See the [method review](COMPATIBILITY.md).


## 🤝 Feedback and contributions

[Report a bug](https://github.com/shabbirshowne/InstaLens/issues/new/choose) · [Suggest an improvement](https://github.com/shabbirshowne/InstaLens/issues) · [Submit a contribution](CONTRIBUTING.md)

Please use sample data when sharing screenshots. Keep real usernames, cookies and private exports out of public issues.

## 💬 A note from Shabbir Showne

I love building tools that solve real problems. I made InstaLens because I wanted people to be able to see what changed in their Instagram connections without sharing their follower lists with another service.

My goal is to help people understand their own data while respecting the privacy of others. I have no intention of harming Meta, its platforms or any other business.

I used AI to help me write code, test features and improve the documentation. I take responsibility for what I publish. If something doesn’t work as expected, [I’d love to hear about it](https://github.com/shabbirshowne/InstaLens/issues).

**Shabbir Showne**  
Creator of InstaLens

## © Author and usage rights

| | |
|---|---|
| **Creator** | [Shabbir Showne](https://shabbirshowne.com) · [@shabbirshowne](https://github.com/shabbirshowne) |
| **Contact** | [contact@shabbirshowne.com](mailto:contact@shabbirshowne.com) |
| **License** | [InstaLens Personal Use and Contribution License 1.0](LICENSE) |
| **You may** | Use and modify InstaLens locally for personal, noncommercial purposes. Fork the project to test changes and contribute upstream. |
| **Written permission required** | Commercial use, resale, hosting as a service or redistribution outside the license. Keep authorship and license notices intact. |

<div align="center">

**© 2026 Shabbir Showne · InstaLens**  
All rights reserved except as granted in the [license](LICENSE).

<sub>Meta, Instagram and Facebook are trademarks of their respective owners. References to these names describe compatibility only.</sub>

</div>
