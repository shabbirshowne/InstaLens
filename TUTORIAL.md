# InstaLens v1.1.0 · Walkthrough

The screenshots below were captured in Brave on macOS using the v1.1.0 offline viewer and demo with synthetic accounts. You can complete the first two sections without signing in.

[Quick start](README.md#how-to-use-instalens) · [Analytics](ANALYTICS.md) · [Disk Mode](Disk-Mode.md) · [Troubleshooting](SUPPORT.md)

**Jump to a task** · [Live scan](#3-optional-live-dashboard) · [Offline archive](#1-review-an-archive) · [Compare dates](#2-compare-two-dates) · [Resolve a mismatch](#4-reconcile-a-partial-scan) · [Verify one account](#5-verify-one-username) · [Practice offline](#6-practice-without-account-changes)

## 1. Review an archive

1. Extract the [InstaLens ZIP](https://github.com/shabbirshowne/InstaLens/releases/download/v1.1.0/InstaLens-v1.1.0.zip) and open **InstaLens-Offline.html** locally. Choose **Try sample data**. The sample includes a duplicate to demonstrate how counts are calculated.
2. Select **Friends** to see three mutual accounts. **Fans** has two. **Not Following Back** has three. Search by username, try a different sort order or save a row with the star. CSV and JSON contain personal information if you use a real export.
3. For your own account, request **Followers and following** in JSON for **All time** through Meta Accounts Center's information export options. Extract the export on your device. Find the followers and following directory, often under `connections/followers_and_following`.
4. Choose **Choose JSON files** and select **following.json** and all **followers_*.json** parts together. Include **pending_follow_requests.json** if available. Check all parts belong to the same export. A missing final part can escape detection.
5. For a comparison select **New Unfollowers → Choose older followers**. Select the earlier follower parts from the same account. Do not reverse the dates. Save any reports before clearing data or refreshing.

![Sample archive showing 5 followers, 6 following, 3 friends and three one-way connections](assets/archive-110.png)

For larger exports follow the [Disk Mode instructions](Disk-Mode.md). Use a new database per account and export.

## 2. Compare two dates

Open **Analytics-Demo.html**. The 24 sample snapshots let you try the chart before importing an archive.

![Brave showing the Analytics demo with date selectors, 435 followers and a follower growth chart](assets/analytics-110.png)

1. Start with **All dates**. The demo has 146 new followers and 23 lost followers. Subtracting gives the **+123** net change.
2. Change **From** and **To**, then select a group under **What changed**. Search a name and open its relationship timeline. The chart interval changes how observations are grouped.
3. For your own data, return to **InstaLens-Offline.html**. Enter an **Account label** before choosing files. Expand **Analytics**, choose the actual export date and select **Save current snapshot**.
4. Load a second complete export under the same label, set the second date and save. Archive comparisons use usernames, so renames can look like changes.
5. Use **Storage manager & backup** before refreshing. History lives in this tab. Restore a private backup into an empty history with the same label.

If **Device & Storage Check** recommends Disk Mode, see [how to build a local database](Disk-Mode.md). A recommendation cannot measure all free memory.

## 3. Optional live dashboard

This experimental desktop workflow contacts Instagram. It may encounter rate limits or account restrictions. Only use your own account. Prefer archive mode if you cannot review the source or if the browser warns against console use.

1. Review the official [instalens.js](https://github.com/shabbirshowne/InstaLens/blob/v1.1.0/instalens.js) and use **Copy raw file**. It runs with the privileges of the signed-in page. Never share session information.
2. In your own signed-in Instagram desktop tab, open the browser developer tools and select Console. In Brave or Chrome, press **Command + Option + J** on Mac or **Ctrl + Shift + J** on Windows or Linux. If you understand and trust the script, paste it into the Console and press **Enter**. Respect browser security warnings. Do not disable protections.
3. Confirm the account and version. Choose **Scan Now** once. Wait for the result and read its status. Check both counts, the snapshot age and diagnostics. Do not use account actions as a test.
4. On 429 wait for the local timer. Expiry permits another manual attempt. If Instagram still limits access, stop. For an expired session, check the account normally before reopening the dashboard.
5. **Offline Archive** downloads a separate viewer. Open that file locally and follow step 1. The live Pending tab only imports pending requests.

## 4. Reconcile a partial scan

1. Read **Latest scan**. If the profile shows 286 and 285 accounts are available, one fewer identity was returned. That number cannot tell you which name is missing.
2. Open **Analytics** for observed mutuals and the follow-back rate. These figures use the returned accounts. History charts use complete snapshots only.
3. On your own English-language profile, choose **Compare Following**, scroll the Instagram dialog to the end and close it. Repeat with **Compare Followers**. You can also use **Paste usernames** with one username per line.
4. Read **Only in Instagram** and **Only in scan**. Equal totals can hide different names. Closing early can create apparent gaps.

## 5. Verify one username

Under **Direct Check**, enter an exact username. Click **Search Following**, enter the same username in Instagram and wait at least one second after the result settles. Close the dialog and repeat with **Search Followers**.

| Result | Interpretation |
|---|---|
| Yes · Exact match | The matching Instagram row showed Following or Remove in the relevant list. |
| No search result (unconfirmed) | Instagram returned no match. The account may be unavailable. |
| Not checked | Run the other search to check that direction. |

Leave **Following** and **Remove** untouched. Direct Check reads the labels. It never needs you to change a relationship.

## 6. Practice without account changes

Open **Smart-Protection-Demo.html** and choose **Scan Now** to simulate a cooldown. Open **Scan-Controls-Demo.html** for pause, resume and cancellation checks. These demos use synthetic data.

## Smart Scan

Open your own profile before starting. Exact positive English counts in a visible profile header with a matching username and Edit profile link can save one request. Missing, abbreviated, ambiguous or zero counts require the usual profile check. Counts are checked again before accepting results. Page changes can interrupt a scan. Never assume a profile total verifies the identity of every account.

A short list with one or two duplicate rows, no invalid entries and up to six pages can trigger one recheck from scratch. A count mismatch alone allows read-only review when both lists finish. Session failures, malformed lists and rate limits can interrupt the scan. Check the affected stage and page in diagnostics. Old results stay visible but are unverified for the current scan. Incomplete results cannot update history or authorize a batch.

HTTP 429 stops requests. **Server Retry-After** reflects server guidance. **Estimated wait** starts at 15 minutes without guidance. Repeated limits within 24 hours of the previous deadline increase the local wait to 30, 60 and then 120 minutes. **Extended local wait** means the local delay exceeds the server minimum. Longer server waits are preserved. A successful full scan resets the sequence. The countdown allows another manual attempt and cannot predict server availability. Use offline review during restrictions.

### When a list ends below the profile total

If all pages finish without invalid rows, expand **Review returned usernames** to inspect the sorted list in memory. It is read-only. Duplicate IDs are counted once and up to five repeated names are shown. An ID absent from a previous list or the current response is not proof of an unfollow. The profile total alone cannot identify an omitted account. Compare a complete dated export if available. No partial snapshot is saved.
