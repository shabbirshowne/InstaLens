# InstaLens v1.1.0 · Walkthrough

**Choose your goal** · [Scan my account now](#3-optional-live-dashboard) · [Download my Instagram data](#download-your-instagram-data) · [Try sample data](#1-review-an-archive)

The controls shown here were captured in desktop Brave on macOS. The live guide uses cropped GitHub, Brave and InstaLens controls. Meta screens show the options before you change them. Archive and chart examples use fictional accounts.

[Quick start](README.md#how-to-use-instalens) · [Analytics](ANALYTICS.md) · [Disk Mode](Disk-Mode.md) · [Troubleshooting](SUPPORT.md)

**Jump to a task** · [Live scan](#3-optional-live-dashboard) · [Offline archive](#1-review-an-archive) · [Compare dates](#2-compare-two-dates) · [Resolve a mismatch](#4-reconcile-a-partial-scan) · [Verify one account](#5-verify-one-username) · [Practice offline](#6-practice-without-account-changes)

## 1. Review an archive

1. Extract the [InstaLens ZIP](https://github.com/shabbirshowne/InstaLens/releases/download/v1.1.0/InstaLens-v1.1.0.zip) and open **InstaLens-Offline.html** locally. Choose **Try sample data**. The sample includes a duplicate to demonstrate how counts are calculated.
2. Select **Friends** to see three mutual accounts. **Fans** has two. **Not Following Back** has three. Search by username, try a different sort order or save a row with the star. CSV and JSON contain personal information if you use a real export.
3. For your own account, [download your Instagram data](#download-your-instagram-data). Request **Followers and following** in JSON for **All time** through Meta Accounts Center's information export options. Extract the export on your device. Find the followers and following directory, often under `connections/followers_and_following`.
4. Click **Choose JSON files** and select **following.json** and all **followers_*.json** parts together. Include **pending_follow_requests.json** if available. Check all parts belong to the same export. A missing final part can escape detection.
5. For a comparison select **New Unfollowers → Choose older followers**. Select the earlier follower parts from the same account. Do not reverse the dates. Save any reports before clearing data or refreshing.

![Sample archive showing 5 followers, 6 following, 3 friends and three one-way connections](assets/archive-110.png)

For larger exports follow the [Disk Mode instructions](Disk-Mode.md). Use a new database per account and export.

## Download your Instagram data

**Two ZIPs, two jobs.** The InstaLens ZIP contains the viewer. Instagram creates a separate private ZIP containing your lists. Extract each into its own folder. You only need the second ZIP for your own offline results.

1. Open [Your information and permissions](https://accountscenter.instagram.com/info_and_permissions/) in Instagram’s Accounts Center. Choose **Export your information → Create export**. If asked, select your own Instagram profile.
2. Choose **Export to device** to keep the download on your computer.
3. Find **Customize information**, **Date range** and **Format**. The screenshot shows the defaults we saw. Change these before starting.

![Accounts Center with Create export, Export to device and the three settings to change](assets/ilguide-setup.png)

4. Open **Customize information**. Use **Clear all** in each section as needed. Under **Connections**, select only **Followers and following**. Check the other sections are empty, then select **Save**. This avoids including unrelated content such as messages.
5. Open **Date range**, select **All time** and save. A shorter range may exclude older connections.
6. Open **Format**, select **JSON** and save. The viewer cannot import HTML. The controls below show where to click, before selecting the radio buttons.
7. Confirm the correct profile, **Followers and following**, **All time** and **JSON**. Only when you are ready to request your own archive, choose **Start export**.

![The Followers and following checkbox, All time and JSON options and Start export button](assets/ilguide-choices.png)

### When the export is ready

8. Return to **Export your information** in Accounts Center. Download the completed export for the correct profile. Complete any identity check directly with Meta. The download button appears after processing. This guide stops its screenshots before submission.
9. On Mac, double-click the ZIP. On Windows, right-click it and choose **Extract All**. Look inside `connections/followers_and_following` or search the extracted folder for `following.json`.
10. Open **InstaLens-Offline.html** from the app folder. Click **Choose JSON files** and select `following.json` plus every `followers_*.json` part from that export together. Use Command-click on Mac or Ctrl-click on Windows. Include `pending_follow_requests.json` if available.

**Check your result.** You should see your own counts instead of sample data. If files are missing, [check the archive](SUPPORT.md#archive-and-history). Keep the ZIP, JSON and account details private.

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

1. Open the [official v1.1.0 script](https://github.com/shabbirshowne/InstaLens/blob/v1.1.0/instalens.js). Review it. Click **Copy raw file**, the two overlapping squares beside **Raw**. No ZIP is needed.
2. Switch to [Instagram](https://www.instagram.com/) and open your own signed-in profile. In that tab, press **Command + Option + J** on Mac or **Ctrl + Shift + J** on Windows or Linux in Brave or Chrome. Select **Console**.
3. Find the **>** prompt. The code can act as your account. Only if you understand and trust the script, paste it at the prompt and press **Enter**. If pasting is blocked, stop and [try the offline viewer](#1-review-an-archive). Never disable protections or share Console output.
4. Confirm **InstaLens v1.1.0** and the correct account. Click **Scan Now** once if enabled. Keep the tab open. A scan does not require an unfollow.
5. **If you see 429**, stop. The countdown estimates a wait. It cannot guarantee the next scan will work. Use offline review while waiting.

![Copy raw file beside Raw, Brave Console and prompt, Scan Now and an actual 429 cooldown](assets/ilguide-scan.png)

### Read the result

| What you see | What to do |
|---|---|
| Complete | Check both lists in **Latest scan**. **Friends** are mutuals. Open **Analytics** for changes between complete dates. |
| Partial or Unverified | Read the status before using the numbers. Older cards may be cached. [Compare the lists](#4-reconcile-a-partial-scan) before drawing conclusions. |
| Rate limit (429) | The screenshot above shows this state. Do not keep clicking Scan Now. [Review a saved export](#1-review-an-archive) instead. |

The **Offline Archive** button downloads a separate viewer. The live **Pending** tab only imports pending requests. [Troubleshoot the live scan](SUPPORT.md#live-scan).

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
