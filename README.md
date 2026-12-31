<div align="center">

# InstaLens

**Your private Instagram follower auditor**

[![★  Star InstaLens](assets/star.svg)](https://github.com/shabbirshowne/InstaLens) [![＋  Follow @shabbirshowne](assets/follow.svg)](https://github.com/shabbirshowne) [![↗  Official website](assets/website.svg)](https://shabbirshowne.com) [![{ }  View script](assets/code.svg)](instalens.js) [![§  License](assets/license.svg)](LICENSE)

Compare followers, find mutuals and review changes on your own device.  
**v1.1.0** · Advanced Analytics · Direct Check · Disk Mode

</div>

## How to use InstaLens

**Want to scan your own account?** Use the live script below. **Just exploring?** [Try the offline demo](#try-the-offline-demo) without signing in or copying code.

### Run a live scan on desktop

1. **Copy the script.** Open [instalens.js for v1.1.0](https://github.com/shabbirshowne/InstaLens/blob/v1.1.0/instalens.js). Review the code, then click **Copy raw file** beside **Raw**. You only need this one file.
2. **Switch to [Instagram](https://www.instagram.com/).** Sign in to your own account and open your profile. Stay on that tab.
3. **Open the Console** in desktop Brave or Chrome. Press **⌘ + Option + J** on Mac or **Ctrl + Shift + J** on Windows or Linux.
4. **Run the script.** It can act as your signed-in account. Only paste code you understand and trust. If the browser blocks pasting, stop and use the offline demo. Otherwise, paste the full script into the Console and press **Enter**.
5. **Check the dashboard.** Confirm your account and **InstaLens v1.1.0**, then click **Scan Now** once. Look for Following and Followers. If the scan says **Partial**, the lists may be incomplete. No unfollow action is needed.

### Try the offline demo

1. [Download the v1.1.0 ZIP](https://github.com/shabbirshowne/InstaLens/releases/download/v1.1.0/InstaLens-v1.1.0.zip) and extract it. Keep the files together.
2. Open **InstaLens-Offline.html** in a desktop browser and click **Try sample data**.
3. Check for **5 followers, 6 following and 3 friends**. To use your own export, choose **Choose JSON files** and select `following.json` and every `followers_*.json` part from the same export.

**[Full illustrated tutorial →](TUTORIAL.md)** · [Instagram exports](TUTORIAL.md#1-review-an-archive) · [Live scan help](TUTORIAL.md#3-optional-live-dashboard) · [Analytics](ANALYTICS.md) · [Disk Mode](Disk-Mode.md)

<div align="center">

![InstaLens v1.1.0 · Analytics, Direct Check, Smart Scan and Disk Mode](assets/cover-110.png)

[What changed](CHANGELOG.md) · [Test results](TEST-RESULTS.md) · [Contribute](CONTRIBUTING.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Accessibility](ACCESSIBILITY.md)

</div>

> **Independent software** · InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.

## ✨ What changed in v1.1.0

![InstaLens v1.1.0 features including snapshot history, list reconciliation, Direct Check and partial scans](assets/instalens-110.png)

| When you want to… | Open | What to look for |
|---|---|---|
| Understand growth | **Analytics** | Compare two complete dates, explore six types of change and check a username’s timeline. |
| Investigate a count gap | **Latest scan** | Compare the profile total with the number of unique accounts returned for each list. |
| Find names that differ | **List Reconciliation** | Compare loaded Instagram rows or a pasted list with scan results in both directions. |
| Check one relationship | **Direct Check** | Search each Instagram list separately. An exact match can confirm a relationship. An empty search is inconclusive. |
| Protect your history | **Storage manager & backup** | Review space by date and back up one archive history at a time. |

### See the dashboard

Open **Analytics-Demo.html** for 24 sample snapshots. The example grew from 312 followers to 435. Select a date range to see which changes contributed to that growth.

![Brave screenshot of the offline Analytics demo showing 435 followers and net growth of 123](assets/analytics-110.png)

## 🧭 Choose a method

| Method | Best for | Limits |
|---|---|---|
| [Offline archive](TUTORIAL.md#1-review-an-archive) | Local comparisons, stars, pending requests and exports | 1 million unique names per list and 512 MiB per selection |
| [Disk Mode](Disk-Mode.md) | Large exports and dated comparisons in a local viewer | Node.js 24+, 50 million input rows per list and 100 million combined |
| [Live dashboard](TUTORIAL.md#3-optional-live-dashboard) | Experimental desktop scans and Instagram list searches | 10,000 per list and 200 pages per pass. Rate limits may stop a smaller scan. |

**Device & Storage Check** recommends a mode using available device information and file size. These ceilings are limits, not performance guarantees. [Read the capacity notes](ANALYTICS.md#capacity).

## 🛡 Smart Scan and partial results

- Pause, resume or cancel a scan between requests. A small overlap can trigger one fresh pass. InstaLens counts repeated IDs once.
- If Following ends below the profile count, Followers can still finish. **Partial** analytics describe the returned accounts. Older dashboard cards are labeled separately. Incomplete results cannot replace a complete history snapshot.
- **Unfollow stays disabled on partial or disputed scans.** A complete live scan can enable account changes. Neither archive mode can change your Instagram account.
- HTTP 429 stops the operation. Wait for the countdown and retry manually only if appropriate. [See the cooldown guide](TUTORIAL.md#smart-scan).

## 🛡️ Privacy and accuracy

Offline comparisons run on this device. Disk Mode creates an unencrypted database and a loopback-only viewer. Keep exports, backups and viewer URLs private. Live mode uses your signed-in Instagram session and contacts Instagram. Profile images can load from Meta. Scan data, speed, whitelist and cooldown use browser storage on Instagram's origin, accessible to scripts on that origin. Clear Cache retains the cooldown. If storage is blocked, settings and cooldown may not persist after reload.

Counts describe the loaded data. Missing usernames can reflect renamed or unavailable accounts or incomplete exports. New Unfollowers cannot establish intent or an exact departure date. Use full-date exports from the same account.

## 💻 Compatibility

The offline viewer and selected live checks were tested in desktop Brave on macOS. Other desktop browsers and operating systems need independent testing. Narrow layouts were tested in a desktop browser. No Android, iOS or iPadOS live workflow is verified. Mobile console extensions are outside the supported setup. See the [method review](COMPATIBILITY.md).


## 🤝 Feedback and contributions

[Support](SUPPORT.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Private security reports](SECURITY.md) · [Accessibility](ACCESSIBILITY.md) · [Pull request checklist](.github/PULL_REQUEST_TEMPLATE.md)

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
