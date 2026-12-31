# Advanced Analytics · v1.1.0

## Explore the demo

Open Analytics-Demo.html in a desktop browser. It contains 24 synthetic snapshots. No Instagram connection is required. The sample starts with 312 followers and ends with 435, giving net growth of 123. Reload to reset the demo. Downloads and live account actions are simulated or disabled.

- Choose **From** and **To** to change the comparison. **All dates** restores the full range.
- Use **Every snapshot**, **Daily**, **Weekly** or **Monthly** to change chart detail. Each bucket shows its last observation in UTC. Weeks start on Monday. Missing periods have no observed data. The line connects observations. The cards always compare the exact endpoints.
- Choose a category, filter usernames and select a name to see its timeline. Find also accepts an exact username with or without @. The timeline lists every saved observation in the selected range, including accounts absent on some dates.
- Net growth equals ending followers minus starting followers. Follow-back rate equals mutuals divided by following, displayed as a percentage. A dash means the denominator is zero. Broken mutuals can result from changes in either direction.
- Delete an individual snapshot or clear history in the real viewer. These actions require confirmation and cannot be undone. The protected demo declines confirmations.

## Compare real archives privately

Open InstaLens-Offline.html. Enter an account label before selecting files to enable snapshots. Load all follower parts and following.json from one full-date export. Expand Analytics, select the export date and save the current snapshot. Repeat with another complete export from the same account. This is separate from the older-followers-only comparison in New Unfollowers. The archive cannot verify ownership. Do not mix accounts, samples or partial exports. Reload to start over. Replacing an existing date asks for confirmation.

Archive history exists in tab memory only, until refresh, Clear data or close. Matching uses usernames, so renames can look like gains and losses. A missing name does not prove an unfollow.

## Live dashboard

Successful, cached live scans automatically add a dated snapshot of account IDs and usernames to that account's history in Instagram-origin local storage. Only the new build records history. Previous cache entries are not backfilled. Cancelled or incomplete scans do not add entries. Stable numeric IDs allow matching after a rename. Invalid identities prevent saving the snapshot. Site scripts may read local storage. Clear Cache also clears the current account's analytics history. Keep this in mind on shared computers.

## Capacity

| Mode | Per list, per snapshot | History |
| --- | ---: | --- |
| Offline browser | 1,000,000 unique names | Up to 90 dates within 192 MiB of packed data |
| Disk Analytics | 50,000,000 input rows including duplicates | 2–90 completed databases |
| Live | 10,000 accounts | Up to 90 dates within 2.25 million serialized characters |

The live scan stops after 200 pages of up to 50 results per list. Incomplete scans cannot provide a reliable baseline. Live history also competes for browser storage and older entries roll off. Choose full offline exports for larger accounts.

The archive worker sorts names, stores shared names once per date and pages through changes in groups of 25. The 192 MiB budget covers packed history only. Import, sorting, search indexes and the rest of the browser require additional memory. When the budget is full, remove an older date or switch to [Disk Analytics](Disk-Mode.md#compare-dated-archives).

## Device & Storage Check

Start with the sample. Check the selected file size and packed history before adding another date. Browser RAM estimates may be unavailable, rounded or capped. They cannot measure free memory. An 8 GiB Mac completed the synthetic desktop tests. This is one reference device, not a minimum specification. Prefer Disk Mode on memory-constrained desktops or if the tab becomes slow. Avoid large imports on phones.

Disk Analytics reports physical RAM and current free memory locally. The OS can reclaim some cache, so a low reading alone cannot predict failure. Review free disk space, reserve and estimated maximum temporary data together. These values stay on your device.

### Automatic mode recommendation

The viewer checks combined file size before import and updates the suggestion after counting each list. Above the suggested size, you can cancel before reading the files. Browser RAM is a rough estimate. These conservative defaults are guidance, not benchmarked device requirements.

| Reported RAM | Suggested combined files | Suggested names per list |
| --- | ---: | ---: |
| Up to 2 GiB | 16 MiB | 50,000 |
| Over 2 through 4 GiB or unavailable | 32 MiB | 100,000 |
| Over 4 and below 8 GiB | 64 MiB | 250,000 |
| 8 GiB or more | 128 MiB | 500,000 |

Exceeding either threshold or 128 MiB of packed history recommends Disk Mode. Browser imports still stop above 512 MiB combined or one million unique names per list. No files are transferred automatically. Use the [Disk Mode guide](Disk-Mode.md) to switch.


## Storage manager and recovery

Each label has its own in-memory archive history. Labels are case-insensitive. Use **Open history** to view another label without reassigning loaded lists. **Sample history** is separate. Check the active list label before saving. An invalid or cancelled import leaves the old lists visible but disables saving until a new full import succeeds. Identical personal snapshots require confirmation.

Open **Analytics → Storage manager & backup** to see bytes per date, profile totals and the shared 192 MiB history budget. Download the current profile as an unencrypted .ilens file before closing the tab. Store it privately. This backup covers archive analytics snapshots only. It excludes pending requests, stars, live-session data and Disk Mode databases.

To restore, open a fresh tab, enter the same label, select **Open history**, then **Restore history**. For a sample backup, choose **Sample history** instead. Only use trusted backups. Restore validates structure and ordered usernames before applying the entire file to an empty history. It cannot authenticate its author.

Devices reporting 4 GiB RAM or less block regular imports and backup restores over 128 MiB. Browser estimates can be capped. For larger imports use desktop Disk Mode. A backup requires the browser viewer on a suitable device.

The live viewer reads earlier snapshots and stores compact ID and username pairs. Limited site storage can still prevent writes. A failed write leaves the saved baseline intact. Live histories remain scoped to the signed-in account.
