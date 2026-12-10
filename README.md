<div align="center">

# InstaLens

**Your private Instagram follower auditor**

[![Star Repo](https://img.shields.io/badge/Star_This_Repo-Save_For_Later-F59E0B?style=for-the-badge)](https://github.com/shabbirshowne/InstaLens)
[![Follow Author](https://img.shields.io/badge/Follow-@shabbirshowne-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/shabbirshowne)
[![Official Website](https://img.shields.io/badge/Website-shabbirshowne.com-DC2743?style=for-the-badge&logo=google-chrome&logoColor=white)](https://shabbirshowne.com)
[![Source Script](https://img.shields.io/badge/Script-instalens.js-833AB4?style=for-the-badge&logo=javascript&logoColor=white)](./instalens.js)
[![License](https://img.shields.io/badge/License-All_Rights_Reserved-0F172A?style=for-the-badge)](./LICENSE)

InstaLens helps you track your Instagram following list, spot non-followers, discover fans and mutual friends, monitor new unfollowers, inspect pending follow requests, and clean up your list safely, running locally inside your own browser on Windows, Mac, Android, and iPhone with zero external data collection.

<img src="./assets/instalens-showcase.jpeg" alt="InstaLens Dashboard Showcase" width="100%" />

> **Found this tool helpful?** Click **Star** at the top-right of this repository to save it for future updates, and **Follow** the developer **[@shabbirshowne](https://github.com/shabbirshowne)** for more privacy-first web utilities!

</div>

---

> [!IMPORTANT]
> **100% Client-Side Privacy:** InstaLens runs strictly inside your active `instagram.com` browser session. Your password, session cookies, and follower lists are never transmitted to any external server.

---

## Core Features & Modules

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📊 Audience Overview Cards</h3>
      <ul>
        <li><strong>Total Following:</strong> Exact count of accounts you currently follow.</li>
        <li><strong>Total Followers:</strong> Exact count of accounts following you.</li>
        <li><strong>Follow Ratio:</strong> Automatic follower-to-following ratio calculation.</li>
        <li><strong>Friends:</strong> Total mutual connections where both follow each other.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🔍 Smart Relationship Tabs</h3>
      <ul>
        <li><strong>Not Following Back:</strong> Accounts you follow that do not follow you back.</li>
        <li><strong>Fans:</strong> Accounts following you that you have not followed back yet.</li>
        <li><strong>Friends:</strong> Verified mutual followers.</li>
        <li><strong>New Unfollowers:</strong> Compares your current scan against your last snapshot to spot recent unfollowers.</li>
        <li><strong>Pending Requests:</strong> Upload <code>pending_follow_requests.json</code> from your Instagram data archive to inspect unaccepted requests.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🛡️ Whitelist & Verified Batch Unfollow</h3>
      <ul>
        <li><strong>In-Place Star Toggle (☆ / ★):</strong> Star important accounts directly inside the list to add them to Whitelist without losing your scroll position.</li>
        <li><strong>Whitelist Backup & Bulk Paste:</strong> Export/import JSON backups or bulk-paste dozens of usernames at once.</li>
        <li><strong>Verified Unfollow Guard:</strong> Capped at 50 accounts per batch with <strong>Safe</strong>, <strong>Balanced</strong>, and <strong>Fast</strong> pacing presets and ghost-unfollow verification.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>⚡ Instant Cache, Filters & Exports</h3>
      <ul>
        <li><strong>0ms Instant Cache:</strong> Reopen your previous scan directly from local browser storage without hitting Instagram's API again, or use <strong>Clear Cache</strong> to reset saved data anytime.</li>
        <li><strong>Precision Filters:</strong> Filter by <strong>Verified</strong> or <strong>Private</strong>, sort A–Z or Z–A, and search by username.</li>
        <li><strong>One-Click Copy & Reports:</strong> Copy filtered usernames to clipboard or download structured <strong>CSV</strong> and <strong>JSON</strong> reports.</li>
      </ul>
    </td>
  </tr>
</table>

<div align="center">
  <img src="./assets/instalens-features.jpeg" alt="InstaLens Core Modules and Features" width="100%" />
</div>

---

## How to Run InstaLens

### Method 1: Developer Console (Primary & Most Reliable)

> [!TIP]
> If your browser blocks pasting into the Console, type `allow pasting` and press **Enter** first, then paste the [`instalens.js`](./instalens.js) code and press **Enter**.

| Platform | How to Run via Developer Console |
| :--- | :--- |
| **Windows PC** | 1. Open **[instalens.js](./instalens.js)** in this repo and click the **Copy raw file** icon.<br/>2. Log into **[instagram.com](https://www.instagram.com)** and press **`Ctrl + Shift + J`** (Chrome/Edge/Brave) or **`Ctrl + Shift + K`** (Firefox).<br/>3. If Chrome/Edge blocks pasting, type `allow pasting` and press **Enter**.<br/>4. Paste the script (**`Ctrl + V`**) and press **Enter**. |
| **MacBook (macOS)** | 1. Open **[instalens.js](./instalens.js)** and click the **Copy raw file** icon.<br/>2. Log into **[instagram.com](https://www.instagram.com)** and press **`Cmd + Option + J`** (Chrome/Edge) or **`Cmd + Option + C`** (Safari).<br/>3. If pasting is blocked, type `allow pasting` and press **Return**, then paste (**`Cmd + V`**) and press **Return**. |
| **Android (Kiwi / Eruda)** | 1. Install **Kiwi Browser** or **Eruda Browser** from the Google Play Store.<br/>2. Copy the code from **[instalens.js](./instalens.js)**, open **[instagram.com](https://www.instagram.com)**, and log in.<br/>3. Tap `⋮` → **Developer tools → Console** (or the Eruda icon), paste the code, and press **Enter**. |
| **iPhone / iPad (iOS)** | 1. Install **Web Inspector** (free on iOS App Store) and enable it in **Settings → Safari → Extensions**.<br/>2. Copy **[instalens.js](./instalens.js)**, open **[instagram.com](https://www.instagram.com)** in Safari, tap the **Extensions** icon → **Web Inspector → Console**, paste, and tap **Run**. |

### Method 2: Instagram Data Archive JSON Upload

1. Go to Instagram **Settings → Accounts Center → Your information and permissions → Download your information**.
2. Request **Followers and following** in **JSON** format.
3. Extract the downloaded ZIP file and locate the JSON files inside `connections/followers_and_following` (including `pending_follow_requests.json` if checking pending requests).
4. Launch **InstaLens** and upload the relevant JSON file inside the dashboard.

### Method 3: Mobile DevTools / Console Browser

- **Android:** Use Kiwi Browser or Eruda Browser to open the Console directly on mobile and run [`instalens.js`](./instalens.js).
- **iPhone / iPad:** Use Web Inspector in Safari (**Settings → Safari → Extensions**) to run [`instalens.js`](./instalens.js) from the Console.
- If pasting is blocked on any Console prompt, type `allow pasting` and confirm before pasting the script.

---

## Stay Updated

- **Star this repository** at the top-right to save it to your GitHub list for future updates.
- **Need help or found a bug?** Open a ticket in the **[Issues tab](https://github.com/shabbirshowne/InstaLens/issues)**.

---

## Author, Official Links & Copyright

| Field | Details |
| :--- | :--- |
| **Developer & Author** | **Shabbir Showne** |
| **Official Website** | [![Website](https://img.shields.io/badge/Visit-shabbirshowne.com-DC2743?style=flat-square)](https://shabbirshowne.com) |
| **GitHub Profile** | [![Follow](https://img.shields.io/badge/Follow-@shabbirshowne-181717?style=flat-square&logo=github)](https://github.com/shabbirshowne) |
| **Contact Email** | `contact@shabbirshowne.com` |
| **License & Rights** | Copyright © 2026 **Shabbir Showne**. **All Rights Reserved.** Unauthorized copying, modification, or redistribution is strictly prohibited. See [`LICENSE`](./LICENSE). |
