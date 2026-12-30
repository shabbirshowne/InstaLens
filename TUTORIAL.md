# InstaLens walkthrough

These screenshots show the v1.0.9 interface in Brave with synthetic accounts. No real account or password is needed.

## 1. Review an archive

1. Extract the project ZIP and open **InstaLens-Offline.html** locally. Choose **Try sample data**. The sample includes a duplicate to demonstrate how counts are calculated.
2. Select **Friends** to see three mutual accounts. **Fans** has two. **Not Following Back** has three. Search by username, try a different sort order or save a row with the star. CSV and JSON contain personal information if you use a real export.
3. For your own account, request **Followers and following** in JSON for **All time** through Meta Accounts Center's information export options. Extract the export on your device. Find the followers and following directory, often under `connections/followers_and_following`.
4. Choose **Choose JSON files** and select **following.json** and all **followers_*.json** parts together. Include **pending_follow_requests.json** if available. Check all parts belong to the same export. A missing final part can escape detection.
5. For a comparison select **New Unfollowers → Choose older followers**. Select the earlier follower parts from the same account. Do not reverse the dates. Save any reports before clearing data or refreshing.

![Sample archive showing 5 followers, 6 following, 3 friends and three one-way connections](assets/archive.png)

For larger exports follow the [Disk Mode instructions](Disk-Mode.md). Use a new database per account and export.

## 2. Test the protection controls

Open **Smart-Protection-Demo.html**. The initial data is marked Cached. Press **Scan Now** once. A simulated HTTP 429 disables scanning and displays the local countdown. Watch the seconds change. The 120 and 90 totals are still the older sample. Reload to reset this demo. Account actions, profile links and downloads are simulated or disabled.

![Demo showing a 429 cooldown, retained counts and disabled scan button](assets/protection.png)

To try pause, resume and cancellation, open **Scan-Controls-Demo.html** and wait for its automatic checks to finish.

## 3. Optional live dashboard

This experimental desktop workflow contacts Instagram. It may encounter rate limits or account restrictions. Only use your own account. Prefer archive mode if you cannot review the source or if the browser warns against console use.

1. Inspect the official [instalens.js](instalens.js) locally. It runs with the privileges of the signed-in page. Never share session information.
2. In your own signed-in Instagram desktop tab, open the browser developer tools and select Console. Run the reviewed file contents only if you understand them. Respect browser security warnings. Do not disable protections.
3. Confirm the account and version. Choose **Scan Now** once. Wait for a complete result. Check both counts, the snapshot age and diagnostics. Do not use account actions as a test.
4. On 429 wait for the local timer. Expiry permits another manual attempt. If Instagram still limits access, stop. For an expired session, check the account normally before reopening the dashboard.
5. **Offline Archive** downloads a separate viewer. Open that file locally and follow step 1. The live Pending tab only imports pending requests.

## Independence

InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.
