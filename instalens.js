(() => {
  'use strict';

  const APP_NAME = 'InstaLens';
  const APP_VERSION = 'v1.0';
  const APP_SUBTITLE = 'Your private Instagram follower auditor';
  const AUTHOR_NAME = 'Shabbir Showne';
  const AUTHOR_URL = 'https://shabbirshowne.com';
  const REPO_URL = 'https://github.com/shabbirshowne/InstaLens';
  const ISSUES_URL = 'https://github.com/shabbirshowne/InstaLens/issues';
  const CONTACT_EMAIL = 'contact@shabbirshowne.com';

  const VERIFIED_BADGE_SVG = `<span class="il-verified-badge" title="Verified" style="display:inline-flex;align-items:center;"><svg aria-label="Verified" class="x1lliihq x1n2onr6" fill="rgb(0, 149, 246)" height="16" role="img" viewBox="0 0 40 40" width="16"><title>Verified</title><path d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z" fill-rule="evenodd"></path></svg></span>`;

  const STORAGE_KEYS = {
    cache: 'instalens_v1_cache',
    whitelist: 'instalens_v1_whitelist',
    speed: 'instalens_v1_speed'
  };

  console.info(
    `%c${APP_NAME} ${APP_VERSION} — ${APP_SUBTITLE}`,
    'font-size:14px;font-weight:700;color:#d62976;'
  );
  console.info(
    'Tip: If your browser blocks pasting into the Console, type "allow pasting" and press Enter first.'
  );

  if (
    window.location.hostname !== 'www.instagram.com' &&
    window.location.hostname !== 'instagram.com'
  ) {
    alert('Please open instagram.com and log in before running InstaLens.');
    return;
  }

  document.getElementById('instalens-root')?.remove();

  const loadJson = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  };

  const saveJson = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  };

  const state = {
    activeView: 'dashboard',
    activeTab: 'not-following-back',
    speed: loadJson(STORAGE_KEYS.speed, 'Balanced'),
    scanning: false,
    unfollowing: false,
    statusText: 'Ready. Click Scan Now or view your locally cached scan.',
    following: [],
    followers: [],
    pendingRequests: [],
    previousFollowingUsernames: [],
    whitelist: loadJson(STORAGE_KEYS.whitelist, []),
    filters: {
      verified: false,
      privateOnly: false,
      sort: 'default',
      search: ''
    },
    selectedUsernames: new Set()
  };

  const cached = loadJson(STORAGE_KEYS.cache, null);
  if (cached && Array.isArray(cached.following) && Array.isArray(cached.followers)) {
    state.following = cached.following;
    state.followers = cached.followers;
    state.previousFollowingUsernames = cached.following.map((u) =>
      String(u.username || '').toLowerCase()
    );
    state.statusText = `Loaded ${cached.following.length} Following and ${cached.followers.length} Followers from local cache.`;
  }

  const clearCachedScan = () => {
    if (!confirm('Clear all cached data, whitelist, and saved settings? Everything will reset to zero.')) return;
    try {
      Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('instalens_')) {
          localStorage.removeItem(k);
        }
      });
    } catch (_) {}
    state.following = [];
    state.followers = [];
    state.pendingRequests = [];
    state.previousFollowingUsernames = [];
    state.whitelist = [];
    state.selectedUsernames.clear();
    state.filters = {
      verified: false,
      privateOnly: false,
      sort: 'default',
      search: ''
    };
    state.activeTab = 'not-following-back';
    state.statusText = 'All cached data and whitelist cleared. Click Scan Now to fetch fresh data.';
    render();
  };

  const getCsrfToken = () => {
    const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  };

  const getUserIdFromCookie = () => {
    const m = document.cookie.match(/(?:^|;\s*)ds_user_id=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const getSpeedDelay = () => {
    if (state.speed === 'Safe') return 1800;
    if (state.speed === 'Fast') return 450;
    return 950;
  };

  const normalizeUser = (raw) => {
    const username = String(raw?.username || '').trim();
    if (!username) return null;
    const pic = String(
      raw?.profile_pic_url ||
        raw?.hd_profile_pic_url_info?.url ||
        raw?.profilePicUrl ||
        ''
    ).trim();

    return {
      id: String(raw?.pk || raw?.id || username),
      username,
      fullName: String(raw?.full_name || raw?.fullName || ''),
      avatarUrl: pic,
      isVerified: Boolean(raw?.is_verified || raw?.isVerified),
      isPrivate: Boolean(raw?.is_private || raw?.isPrivate),
      profileUrl: `https://www.instagram.com/${username}/`
    };
  };

  async function fetchFollowList(userId, listType) {
    const collected = [];
    const seen = new Set();
    let maxId = '';
    let hasMore = true;
    let page = 0;

    while (hasMore && page < 200) {
      page += 1;
      const params = new URLSearchParams({
        count: '50',
        search_surface: 'follow_list_page'
      });
      if (maxId) params.set('max_id', maxId);

      const res = await fetch(`/api/v1/friendships/${userId}/${listType}/?${params.toString()}`, {
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          'X-IG-App-ID': '936619743392459'
        }
      });

      if (!res.ok) throw new Error(`HTTP ${res.status} while loading ${listType}`);
      const data = await res.json();
      const users = Array.isArray(data.users) ? data.users : [];
      let newlyAdded = 0;

      for (const raw of users) {
        const item = normalizeUser(raw);
        const key = item ? item.username.toLowerCase() : '';
        if (item && key && !seen.has(key)) {
          seen.add(key);
          collected.push(item);
          newlyAdded += 1;
        }
      }

      state.statusText = `Fetching ${listType}... ${collected.length} accounts loaded (page ${page}).`;
      render();

      const nextMax = data.next_max_id ? String(data.next_max_id) : '';
      if (nextMax && nextMax !== maxId && users.length > 0) {
        maxId = nextMax;
        hasMore = true;
        await sleep(getSpeedDelay());
      } else if (Boolean(data.has_more) && users.length > 0 && newlyAdded > 0) {
        maxId = String(collected.length);
        hasMore = true;
        await sleep(getSpeedDelay());
      } else {
        hasMore = false;
      }
    }

    return collected;
  }

  async function startScan() {
    if (state.scanning) return;
    const userId = getUserIdFromCookie();
    if (!userId) {
      state.statusText = 'Could not detect logged-in session. Please log in to Instagram first.';
      render();
      return;
    }

    state.scanning = true;
    state.activeView = 'dashboard';
    state.statusText = 'Scanning your Following and Followers lists...';
    render();

    try {
      const prevFollowing = state.following.map((u) => String(u.username || '').toLowerCase());
      const followingList = await fetchFollowList(userId, 'following');
      await sleep(getSpeedDelay());
      const followersList = await fetchFollowList(userId, 'followers');

      state.previousFollowingUsernames = prevFollowing;
      state.following = followingList;
      state.followers = followersList;

      saveJson(STORAGE_KEYS.cache, {
        timestamp: Date.now(),
        following: followingList,
        followers: followersList
      });

      state.statusText = `Scan complete: ${followingList.length} Following and ${followersList.length} Followers.`;
    } catch (err) {
      state.statusText = `Scan interrupted: ${err.message}.`;
    } finally {
      state.scanning = false;
      render();
    }
  }

  function getComputedLists() {
    const followerSet = new Set(
      state.followers.map((u) => String(u.username || '').toLowerCase())
    );
    const followingSet = new Set(
      state.following.map((u) => String(u.username || '').toLowerCase())
    );
    const whitelistSet = new Set(
      state.whitelist.map((u) => String(u || '').toLowerCase())
    );

    const notFollowingBack = state.following.filter(
      (u) => !followerSet.has(String(u.username || '').toLowerCase())
    );
    const fans = state.followers.filter(
      (u) => !followingSet.has(String(u.username || '').toLowerCase())
    );
    const friends = state.following.filter(
      (u) => followerSet.has(String(u.username || '').toLowerCase())
    );
    const newUnfollowers = state.previousFollowingUsernames.length
      ? state.previousFollowingUsernames
          .filter((uname) => !followingSet.has(uname))
          .map((uname) => {
            const oldObj = cached?.following?.find(
              (u) => String(u.username || '').toLowerCase() === uname
            );
            return {
              id: uname,
              username: uname,
              fullName: oldObj?.fullName || 'Unfollowed since previous scan',
              avatarUrl: oldObj?.avatarUrl || '',
              isVerified: Boolean(oldObj?.isVerified),
              isPrivate: Boolean(oldObj?.isPrivate),
              profileUrl: `https://www.instagram.com/${uname}/`
            };
          })
      : [];

    const whitelistedUsers = state.whitelist.map((uname) => {
      const found =
        state.following.find(
          (u) => String(u.username || '').toLowerCase() === String(uname).toLowerCase()
        ) ||
        state.followers.find(
          (u) => String(u.username || '').toLowerCase() === String(uname).toLowerCase()
        );
      return (
        found || {
          id: uname,
          username: uname,
          fullName: 'Saved in Whitelist',
          avatarUrl: '',
          isVerified: false,
          isPrivate: false,
          profileUrl: `https://www.instagram.com/${uname}/`
        }
      );
    });

    return {
      notFollowingBack,
      fans,
      friends,
      newUnfollowers,
      pending: state.pendingRequests,
      whitelisted: whitelistedUsers,
      whitelistSet
    };
  }

  function getFilteredUsers(lists) {
    let source = [];
    if (state.activeTab === 'not-following-back') source = lists.notFollowingBack;
    else if (state.activeTab === 'fans') source = lists.fans;
    else if (state.activeTab === 'friends') source = lists.friends;
    else if (state.activeTab === 'new-unfollowers') source = lists.newUnfollowers;
    else if (state.activeTab === 'pending') source = lists.pending;
    else if (state.activeTab === 'whitelisted') source = lists.whitelisted;

    const q = state.filters.search.trim().toLowerCase();
    const out = source.filter((u) => {
      if (state.filters.verified && !u.isVerified) return false;
      if (state.filters.privateOnly && !u.isPrivate) return false;
      if (q && !`${u.username} ${u.fullName}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (state.filters.sort === 'az') out.sort((a, b) => a.username.localeCompare(b.username));
    else if (state.filters.sort === 'za') out.sort((a, b) => b.username.localeCompare(a.username));

    return out;
  }

  function selectBatchCount(users, whitelistSet, count) {
    state.selectedUsernames.clear();
    let added = 0;
    for (const u of users) {
      const key = String(u.username || '').toLowerCase();
      if (!key || whitelistSet.has(key)) continue;
      state.selectedUsernames.add(key);
      added += 1;
      if (added >= count) break;
    }
    state.statusText = `Selected ${added} account(s) (up to ${count}).`;
    render();
  }

  function toggleWhitelist(username) {
    const clean = String(username || '').trim().replace(/^@/, '');
    if (!clean) return;
    const idx = state.whitelist.findIndex(
      (u) => String(u).toLowerCase() === clean.toLowerCase()
    );
    if (idx >= 0) {
      state.whitelist.splice(idx, 1);
    } else {
      state.whitelist.push(clean);
      state.selectedUsernames.delete(clean.toLowerCase());
    }
    saveJson(STORAGE_KEYS.whitelist, state.whitelist);
    render();
  }

  function handleBulkWhitelistPaste() {
    const input = prompt(
      'Paste usernames (separated by commas, spaces, or new lines) for Whitelist:'
    );
    if (!input) return;
    const tokens = input
      .split(/[\s,;\n\r]+/)
      .map((s) => s.trim().replace(/^@/, ''))
      .filter(Boolean);
    const set = new Set(state.whitelist.map((u) => String(u).toLowerCase()));
    for (const t of tokens) {
      if (!set.has(t.toLowerCase())) {
        set.add(t.toLowerCase());
        state.whitelist.push(t);
        state.selectedUsernames.delete(t.toLowerCase());
      }
    }
    saveJson(STORAGE_KEYS.whitelist, state.whitelist);
    render();
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportWhitelistJson() {
    downloadFile(
      JSON.stringify(
        { exportedAt: new Date().toISOString(), whitelist: state.whitelist },
        null,
        2
      ),
      'instalens-whitelist.json',
      'application/json'
    );
  }

  function importWhitelistJson() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.whitelist)
            ? parsed.whitelist
            : [];
        const set = new Set(state.whitelist.map((u) => String(u).toLowerCase()));
        for (const item of list) {
          const uname = String(typeof item === 'string' ? item : item?.username || '')
            .trim()
            .replace(/^@/, '');
          if (uname && !set.has(uname.toLowerCase())) {
            set.add(uname.toLowerCase());
            state.whitelist.push(uname);
          }
        }
        saveJson(STORAGE_KEYS.whitelist, state.whitelist);
        render();
      } catch (_) {
        alert('Invalid whitelist JSON file.');
      }
    };
    input.click();
  }

  function uploadPendingRequestsJson() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const rawList = Array.isArray(data.relationships_follow_requests_sent)
          ? data.relationships_follow_requests_sent
          : Array.isArray(data)
            ? data
            : [];

        const parsedUsers = [];
        for (const entry of rawList) {
          const sld =
            Array.isArray(entry.string_list_data) && entry.string_list_data[0]
              ? entry.string_list_data[0]
              : entry;
          const username = String(sld.value || entry.title || '')
            .trim()
            .replace(/^@/, '');
          if (username) {
            parsedUsers.push({
              id: username,
              username,
              fullName: sld.timestamp
                ? `Requested: ${new Date(sld.timestamp * 1000).toLocaleDateString()}`
                : 'Pending request',
              avatarUrl: '',
              isVerified: false,
              isPrivate: true,
              profileUrl: sld.href || `https://www.instagram.com/${username}/`
            });
          }
        }

        state.pendingRequests = parsedUsers;
        state.activeTab = 'pending';
        state.statusText = `Loaded ${parsedUsers.length} pending follow request(s) from ${file.name}.`;
        render();
      } catch (_) {
        alert('Could not read pending_follow_requests.json.');
      }
    };
    input.click();
  }

  async function runBatchUnfollow(usersToProcess) {
    if (state.unfollowing) return;
    const whitelistSet = new Set(
      state.whitelist.map((u) => String(u).toLowerCase())
    );
    const eligible = usersToProcess
      .filter((u) => !whitelistSet.has(u.username.toLowerCase()))
      .slice(0, 50);

    if (!eligible.length) {
      alert('No eligible accounts to unfollow.');
      return;
    }

    if (
      !confirm(
        `Unfollow ${eligible.length} selected account(s) [${state.speed}]? Whitelisted accounts are skipped.`
      )
    )
      return;

    const csrf = getCsrfToken();
    state.unfollowing = true;

    for (let i = 0; i < eligible.length; i += 1) {
      const target = eligible[i];
      state.statusText = `Unfollowing ${i + 1}/${eligible.length}: @${target.username}...`;
      render();

      try {
        const res = await fetch(`/api/v1/friendships/destroy/${target.id}/`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-CSRFToken': csrf,
            'X-Requested-With': 'XMLHttpRequest',
            'X-IG-App-ID': '936619743392459'
          },
          body: `user_id=${encodeURIComponent(target.id)}`
        });

        if (res.ok) {
          state.following = state.following.filter(
            (u) => u.username.toLowerCase() !== target.username.toLowerCase()
          );
          state.selectedUsernames.delete(target.username.toLowerCase());
        }
      } catch (_) {}

      if (i < eligible.length - 1) await sleep(getSpeedDelay());
    }

    saveJson(STORAGE_KEYS.cache, {
      timestamp: Date.now(),
      following: state.following,
      followers: state.followers
    });

    state.unfollowing = false;
    state.statusText = `Done. ${state.following.length} Following remaining.`;
    render();
  }

  function exportRows(rows, format) {
    if (!rows.length) {
      alert('No rows in current view to export.');
      return;
    }
    if (format === 'json') {
      downloadFile(
        JSON.stringify(rows, null, 2),
        `instalens-${state.activeTab}.json`,
        'application/json'
      );
      return;
    }
    const header = ['username', 'full_name', 'is_verified', 'is_private', 'profile_url'];
    const lines = [
      header.join(','),
      ...rows.map((r) =>
        [
          `"${String(r.username).replace(/"/g, '""')}"`,
          `"${String(r.fullName || '').replace(/"/g, '""')}"`,
          r.isVerified,
          r.isPrivate,
          `"${r.profileUrl}"`
        ].join(',')
      )
    ];
    downloadFile(lines.join('\n'), `instalens-${state.activeTab}.csv`, 'text/csv;charset=utf-8;');
  }

  function copyUsernames(rows) {
    if (!rows.length) return;
    navigator.clipboard?.writeText(rows.map((r) => r.username).join('\n')).catch(() => {});
    state.statusText = `Copied ${rows.length} username(s) to clipboard.`;
    render();
  }

  function renderAvatar(u) {
    const initial = (u.username || '?').charAt(0).toUpperCase();
    const safeUrl = String(u.avatarUrl || '').replace(/"/g, '&quot;');
    if (safeUrl) {
      return `
        <span class="il-avatar-wrap">
          <img class="il-avatar" src="${safeUrl}" alt="@${u.username}" referrerpolicy="origin-when-cross-origin" loading="lazy" onerror="this.remove();"/>
          <span class="il-avatar-fallback">${initial}</span>
        </span>
      `;
    }
    return `
      <span class="il-avatar-wrap">
        <span class="il-avatar-fallback">${initial}</span>
      </span>
    `;
  }

  function renderPendingBox() {
    return `
      <div class="il-pending-card il-glass">
        <div class="il-pending-top">
          <div>
            <h3>Pending Follow Requests</h3>
            <p class="il-muted">
              Upload <code>pending_follow_requests.json</code> from your Instagram data download to see sent requests still waiting for approval.
            </p>
          </div>
          <button class="il-btn il-scan-btn" data-action="upload-pending-json">
            Upload pending_follow_requests.json
          </button>
        </div>
        <ol class="il-pending-steps">
          <li>Go to Instagram Settings → Accounts Center → Your information and permissions → Download your information.</li>
          <li>Request Followers and following in JSON format and download the ZIP file.</li>
          <li>Extract the file, find <code>connections/followers_and_following/pending_follow_requests.json</code>, and upload it above.</li>
        </ol>
      </div>
    `;
  }

  function renderHowItWorks() {
    const steps = [
      {
        heading: 'Step 1 - Log in & Start a Scan',
        paragraph:
          'Open your logged-in Instagram session and click Scan Now so InstaLens can read your Following and Followers lists directly inside your browser.'
      },
      {
        heading: 'Step 2 - Browse Relationship Tabs & Filters',
        paragraph:
          'Switch across Not Following Back, Fans, Friends, and New Unfollowers, filter by Verified or Private, sort A–Z or Z–A, or search any username.'
      },
      {
        heading: 'Step 3 - Star Accounts to Make Whitelist',
        paragraph:
          'Click the ☆ star button on any account to fill it as ★ and add it to Whitelist. Starred accounts stay protected from batch unfollowing, and clicking ★ again removes them.'
      },
      {
        heading: 'Step 4 - Upload Pending Requests or Export Lists',
        paragraph:
          'Upload pending_follow_requests.json inside the Pending tab to inspect unaccepted sent requests, or export your current list as CSV or JSON.'
      }
    ];

    const glossary = [
      {
        term: 'Following & Followers',
        desc: 'Accounts you follow vs. accounts that follow you. Not Following Back means they do not follow you back; Fans follow you while you do not follow back; Friends follow each other.'
      },
      {
        term: 'Star (☆ / ★) & Whitelist',
        desc: 'Clicking ☆ fills the star to ★ and adds the account to your Whitelist (favorite/safe list) so batch unfollow never removes it.'
      },
      {
        term: 'Pending',
        desc: 'Sent follow requests (usually to private accounts) from your downloaded Instagram JSON archive that have not been accepted yet.'
      },
      {
        term: 'Cache & Speed',
        desc: 'Cache keeps your last scan in your browser so you can open it quickly or wipe it with Clear Cache; Speed sets how gently requests run (Safe, Balanced, or Fast).'
      }
    ];

    return `
      <div class="il-doc-card il-glass">
        <div class="il-doc-header">
          <h2>How InstaLens Works</h2>
          <p class="il-muted">Your private Instagram follower auditor — step-by-step guide and what each term means.</p>
        </div>

        <div class="il-step-flow">
          ${steps
            .map(
              (item) => `
            <div class="il-flow-block il-glass-sub">
              <h3 class="il-flow-title">${item.heading}</h3>
              <div class="il-flow-divider"></div>
              <p class="il-flow-para">${item.paragraph}</p>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="il-end-segment il-glass-sub">
          <h3>What Each Term Means</h3>
          <div class="il-flow-divider"></div>
          <div class="il-glossary-list">
            ${glossary
              .map(
                (g) => `
              <div class="il-glossary-item">
                <div class="il-glossary-term">${g.term}</div>
                <p class="il-glossary-desc">${g.desc}</p>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderPrivacyPage() {
    const items = [
      {
        heading: 'Disclaimer',
        paragraph:
          'InstaLens is an independent browser utility built for reviewing your own audience lists. It is not affiliated with, endorsed by, or sponsored by Instagram or Meta Platforms, Inc.'
      },
      {
        heading: 'How It Works',
        paragraph:
          'All list comparisons, filtering, whitelist protection, and exports happen directly inside your open browser tab on instagram.com. InstaLens operates with zero external backend servers.'
      },
      {
        heading: 'Data Collection & Storage',
        paragraph:
          "We never collect, transmit, or store your password, session cookies, follower/following lists, or whitelist on any external server. Cached scan results and whitelist entries stay strictly inside your browser's localStorage and can be cleared anytime."
      },
      {
        heading: 'Usage & Best Practices',
        paragraph:
          'You can audit follower relationships, protect accounts using the ★ star / Whitelist, parse local Instagram archive JSON files for pending requests, and export CSV/JSON reports. To keep your account and session running smoothly, avoid running overly fast batch scans or exceeding normal browsing speeds.'
      },
      {
        heading: 'Copyright & Attribution',
        paragraph: `Copyright © 2026 · Developed by <a href="${AUTHOR_URL}" target="_blank" rel="noopener noreferrer">${AUTHOR_NAME}</a> · Repository: <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">github.com/shabbirshowne/InstaLens</a>. If you find a bug or need help, share it on the <a href="${ISSUES_URL}" target="_blank" rel="noopener noreferrer">GitHub Issues page</a> or contact <code>${CONTACT_EMAIL}</code>.`
      }
    ];

    return `
      <div class="il-doc-card il-glass">
        <div class="il-doc-header">
          <h2>Privacy & Terms</h2>
          <p class="il-muted">Clear, local-first privacy details arranged step by step from top to bottom.</p>
        </div>

        <div class="il-step-flow">
          ${items
            .map(
              (item) => `
            <div class="il-flow-block il-glass-sub">
              <h3 class="il-flow-title">${item.heading}</h3>
              <div class="il-flow-divider"></div>
              <p class="il-flow-para">${item.paragraph}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function render() {
    const lists = getComputedLists();
    const filteredUsers = getFilteredUsers(lists);

    const followingCount = state.following.length;
    const followersCount = state.followers.length;
    const ratio = followingCount > 0 ? (followersCount / followingCount).toFixed(2) + 'x' : '0.00x';
    const friendsCount = lists.friends.length;

    const selectedCount = [...state.selectedUsernames].filter(
      (u) => !lists.whitelistSet.has(String(u).toLowerCase())
    ).length;

    const existingRoot = document.getElementById('instalens-root');
    const prevRootScrollTop = existingRoot ? existingRoot.scrollTop : 0;
    const existingList = existingRoot ? existingRoot.querySelector('.il-list') : null;
    const prevListScrollTop = existingList ? existingList.scrollTop : 0;

    const activeElement = document.activeElement;
    const wasSearchFocused =
      activeElement && activeElement.getAttribute('data-action') === 'search-input';
    const prevSelectionStart = wasSearchFocused ? activeElement.selectionStart : null;
    const prevSelectionEnd = wasSearchFocused ? activeElement.selectionEnd : null;

    let root = existingRoot;
    if (!root) {
      root = document.createElement('div');
      root.id = 'instalens-root';
      document.body.appendChild(root);
    }

    root.innerHTML = `
      <style>
        #instalens-root, #instalens-root * {
          box-sizing: border-box;
          user-select: text !important;
          -webkit-user-select: text !important;
        }
        #instalens-root input[type="checkbox"],
        #instalens-root button,
        #instalens-root select {
          user-select: none !important;
        }
        #instalens-root {
          position: fixed;
          inset: 0;
          z-index: 999999;
          background: rgba(15, 23, 42, 0.56);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          overflow-y: auto;
          padding: 16px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          color: #1e293b;
        }
        .il-shell {
          max-width: 1120px;
          margin: 0 auto;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.85);
          border-radius: 22px;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.22);
          padding: 20px;
        }
        .il-glass {
          background: rgba(255, 255, 255, 0.78);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(226, 232, 240, 0.9);
        }
        .il-glass-sub {
          background: rgba(255, 255, 255, 0.86);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
        }
        .il-topbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding-bottom: 14px;
          border-bottom: 1px solid #e2e8f0;
        }
        .il-brand-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .il-brand-title {
          margin: 0;
          font-size: 25px;
          font-weight: 800;
          background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          letter-spacing: -0.02em;
        }
        .il-badge {
          background: #f1f5f9;
          color: #475569;
          font-size: 11px;
          font-weight: 700;
          padding: 3px 10px;
          border-radius: 999px;
          border: 1px solid #e2e8f0;
        }
        .il-subtitle {
          margin: 4px 0 0;
          font-size: 13px;
          color: #475569;
        }
        .il-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        #instalens-root .il-btn {
          border: 1px solid #cbd5e1;
          background: rgba(255, 255, 255, 0.88);
          color: #1e293b;
          -webkit-text-fill-color: #1e293b;
          padding: 7px 14px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
        }
        #instalens-root .il-btn:hover:not(:disabled) {
          background: #f8fafc;
          border-color: #94a3b8;
        }
        #instalens-root .il-btn.active-view {
          background: #1e293b !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border-color: #1e293b !important;
        }
        #instalens-root .il-btn.il-scan-btn {
          background: linear-gradient(45deg, #f09433 0%, #dc2743 50%, #bc1888 100%) !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border: none !important;
          font-weight: 700 !important;
        }
        #instalens-root .il-btn.il-star-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          padding: 0;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #64748b;
          -webkit-text-fill-color: #64748b;
          font-size: 19px;
          line-height: 1;
        }
        #instalens-root .il-btn.il-star-btn:hover {
          border-color: #f59e0b;
          color: #d97706;
          -webkit-text-fill-color: #d97706;
          background: #fffbeb;
        }
        #instalens-root .il-btn.il-star-btn.starred {
          background: #fef3c7 !important;
          color: #d97706 !important;
          -webkit-text-fill-color: #d97706 !important;
          border-color: #f59e0b !important;
          font-weight: 800;
          box-shadow: 0 2px 8px rgba(245, 158, 11, 0.22);
        }
        #instalens-root .il-btn.danger {
          background: #fff1f2;
          color: #be123c;
          -webkit-text-fill-color: #be123c;
          border-color: #fecdd3;
        }
        #instalens-root .il-btn.unfollow-active {
          background: #be123c !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border-color: #be123c !important;
        }
        #instalens-root .il-btn:disabled {
          opacity: 1;
          background: #f1f5f9;
          color: #64748b;
          -webkit-text-fill-color: #64748b;
          border-color: #e2e8f0;
          cursor: not-allowed;
        }
        .il-status-bar {
          margin-top: 14px;
          background: rgba(248, 250, 252, 0.85);
          backdrop-filter: blur(10px);
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 10px 16px;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          font-size: 13px;
          color: #334155;
        }
        .il-status-right {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .il-select {
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          font-size: 12.5px;
          color: #1e293b;
        }
        .il-stats {
          margin-top: 14px;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }
        .il-stat-card {
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 14px 16px;
          background: rgba(255, 255, 255, 0.84);
          backdrop-filter: blur(10px);
        }
        .il-stat-label {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #64748b;
        }
        .il-stat-val {
          margin-top: 6px;
          font-size: 23px;
          font-weight: 800;
          color: #0f172a;
        }
        .il-panel {
          margin-top: 14px;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          padding: 14px;
          background: rgba(255, 255, 255, 0.82);
          backdrop-filter: blur(12px);
        }
        .il-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin-bottom: 14px;
        }
        .il-tab {
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          padding: 7px 14px;
          border-radius: 999px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .il-tab:hover {
          background: #f1f5f9;
        }
        .il-tab.active {
          background: #0f172a;
          color: #ffffff;
          border-color: #0f172a;
        }
        .il-pending-card {
          margin-bottom: 14px;
          padding: 16px;
          border-radius: 16px;
        }
        .il-pending-top {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }
        .il-pending-top h3 {
          margin: 0 0 4px;
          font-size: 15px;
          color: #0f172a;
        }
        .il-pending-steps {
          margin: 12px 0 0;
          padding-left: 18px;
          font-size: 12px;
          line-height: 1.6;
          color: #334155;
        }
        .il-toolbar {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding-bottom: 12px;
          border-bottom: 1px solid #e2e8f0;
        }
        .il-filters {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .il-filter-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: rgba(255, 255, 255, 0.86);
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          cursor: pointer;
        }
        .il-filter-pill.is-active {
          background: #eff6ff;
          border-color: #3b82f6;
          color: #1d4ed8;
        }
        .il-right-tools {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
        }
        .il-search {
          padding: 7px 14px;
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          font-size: 12.5px;
          min-width: 170px;
          color: #0f172a;
          background: #ffffff;
        }
        .il-list {
          margin-top: 12px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          max-height: 430px;
          overflow-y: auto;
        }
        .il-row {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.86);
        }
        .il-user-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .il-avatar-wrap {
          position: relative;
          width: 36px;
          height: 36px;
          border-radius: 999px;
          overflow: hidden;
          border: 1px solid #cbd5e1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          background: #f1f5f9;
        }
        .il-avatar {
          position: relative;
          z-index: 2;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .il-avatar-fallback {
          position: relative;
          z-index: 1;
          width: 100%;
          height: 100%;
          color: #334155;
          font-weight: 700;
          font-size: 13px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .il-avatar + .il-avatar-fallback {
          position: absolute;
          inset: 0;
        }
        .il-user-name-line {
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .il-user-link {
          font-weight: 700;
          color: #0f172a;
          text-decoration: none;
          font-size: 13.5px;
        }
        .il-user-link:hover {
          text-decoration: underline;
        }
        .il-user-sub {
          font-size: 12px;
          color: #64748b;
        }
        .il-tag {
          font-size: 11px;
          font-weight: 600;
          padding: 2px 9px;
          border-radius: 999px;
          background: #f1f5f9;
          color: #475569;
        }
        .il-doc-card {
          margin-top: 14px;
          border-radius: 18px;
          padding: 18px;
        }
        .il-doc-header {
          padding-bottom: 10px;
          border-bottom: 1px solid #e2e8f0;
        }
        .il-doc-header h2 {
          margin: 0 0 4px;
          font-size: 19px;
          color: #0f172a;
        }
        .il-step-flow {
          margin-top: 14px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .il-flow-block {
          padding: 15px 18px;
          border: 1px solid #e2e8f0;
          border-radius: 15px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .il-flow-title {
          margin: 0;
          font-size: 15px;
          font-weight: 700;
          color: #0f172a;
        }
        .il-flow-divider {
          height: 1px;
          width: 100%;
          background: #e2e8f0;
        }
        .il-flow-para {
          margin: 0;
          font-size: 13px;
          line-height: 1.6;
          color: #334155;
        }
        .il-flow-para a {
          color: #2563eb;
          font-weight: 600;
        }
        .il-end-segment {
          margin-top: 16px;
          padding: 16px 18px;
          border: 1px solid #cbd5e1;
          border-radius: 16px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .il-end-segment h3 {
          margin: 0;
          font-size: 15px;
          color: #0f172a;
        }
        .il-glossary-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .il-glossary-item {
          padding: 10px 12px;
          border-radius: 12px;
          background: rgba(248, 250, 252, 0.85);
          border-bottom: 1px solid #e2e8f0;
        }
        .il-glossary-item:last-child {
          border-bottom: none;
        }
        .il-glossary-term {
          font-size: 13px;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 3px;
        }
        .il-glossary-desc {
          margin: 0;
          font-size: 12.5px;
          line-height: 1.55;
          color: #334155;
        }
        .il-footer-note {
          margin-top: 16px;
          padding: 12px 16px;
          border-radius: 14px;
          background: rgba(248, 250, 252, 0.85);
          backdrop-filter: blur(8px);
          border: 1px solid #e2e8f0;
          font-size: 12px;
          color: #475569;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
        }
        .il-footer-note a {
          color: #0f172a;
          font-weight: 700;
          text-decoration: none;
        }
        .il-footer-note a:hover {
          text-decoration: underline;
        }
        .il-muted {
          color: #64748b;
          font-size: 12.5px;
        }

        @media (max-width: 820px) {
          .il-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 540px) {
          #instalens-root {
            padding: 8px;
          }
          .il-shell {
            padding: 14px;
            border-radius: 16px;
          }
          .il-stats {
            grid-template-columns: 1fr 1fr;
            gap: 8px;
          }
          .il-search {
            width: 100%;
            min-width: 0;
          }
        }
      </style>

      <div class="il-shell">
        <div class="il-topbar">
          <div>
            <div class="il-brand-row">
              <h1 class="il-brand-title">${APP_NAME}</h1>
              <span class="il-badge">${APP_VERSION}</span>
            </div>
            <p class="il-subtitle">${APP_SUBTITLE}</p>
          </div>

          <div class="il-actions">
            <button class="il-btn ${state.activeView === 'dashboard' ? 'active-view' : ''}" data-action="view-dashboard">Dashboard</button>
            <button class="il-btn ${state.activeView === 'how-it-works' ? 'active-view' : ''}" data-action="view-how">How It Works</button>
            <button class="il-btn ${state.activeView === 'privacy' ? 'active-view' : ''}" data-action="view-privacy">Privacy</button>
            <button class="il-btn" data-action="whitelist-manager">Whitelist (${state.whitelist.length})</button>
            <button class="il-btn il-scan-btn" data-action="start-scan" ${state.scanning || state.unfollowing ? 'disabled' : ''}>
              ${state.scanning ? 'Scanning...' : 'Scan Now'}
            </button>
            <button class="il-btn" data-action="export-csv">CSV</button>
            <button class="il-btn" data-action="export-json">JSON</button>
            <button class="il-btn danger" data-action="close-app">Close</button>
          </div>
        </div>

        <div class="il-status-bar">
          <div>${state.statusText}</div>
          <div class="il-status-right">
            <button class="il-btn" data-action="clear-cache">Clear Cache</button>
            <label for="il-speed-select"><strong>Speed:</strong></label>
            <select id="il-speed-select" class="il-select" data-action="change-speed">
              <option value="Safe" ${state.speed === 'Safe' ? 'selected' : ''}>Safe</option>
              <option value="Balanced" ${state.speed === 'Balanced' ? 'selected' : ''}>Balanced</option>
              <option value="Fast" ${state.speed === 'Fast' ? 'selected' : ''}>Fast</option>
            </select>
          </div>
        </div>

        ${
          state.activeView === 'how-it-works'
            ? renderHowItWorks()
            : state.activeView === 'privacy'
              ? renderPrivacyPage()
              : `
        <div class="il-stats">
          <div class="il-stat-card">
            <div class="il-stat-label">FOLLOWING</div>
            <div class="il-stat-val">${followingCount}</div>
          </div>
          <div class="il-stat-card">
            <div class="il-stat-label">FOLLOWERS</div>
            <div class="il-stat-val">${followersCount}</div>
          </div>
          <div class="il-stat-card">
            <div class="il-stat-label">FOLLOW RATIO</div>
            <div class="il-stat-val">${ratio}</div>
          </div>
          <div class="il-stat-card">
            <div class="il-stat-label">FRIENDS</div>
            <div class="il-stat-val">${friendsCount}</div>
          </div>
        </div>

        <div class="il-panel">
          <div class="il-tabs">
            <button class="il-tab ${state.activeTab === 'not-following-back' ? 'active' : ''}" data-tab="not-following-back">
              Not Following Back (${lists.notFollowingBack.length})
            </button>
            <button class="il-tab ${state.activeTab === 'fans' ? 'active' : ''}" data-tab="fans">
              Fans (${lists.fans.length})
            </button>
            <button class="il-tab ${state.activeTab === 'friends' ? 'active' : ''}" data-tab="friends">
              Friends (${lists.friends.length})
            </button>
            <button class="il-tab ${state.activeTab === 'new-unfollowers' ? 'active' : ''}" data-tab="new-unfollowers">
              New Unfollowers (${lists.newUnfollowers.length})
            </button>
            <button class="il-tab ${state.activeTab === 'pending' ? 'active' : ''}" data-tab="pending">
              Pending (${lists.pending.length})
            </button>
            <button class="il-tab ${state.activeTab === 'whitelisted' ? 'active' : ''}" data-tab="whitelisted">
              Whitelisted (${state.whitelist.length})
            </button>
          </div>

          ${state.activeTab === 'pending' ? renderPendingBox() : ''}

          ${
            state.activeTab === 'whitelisted'
              ? `
              <div style="margin-bottom:12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                <button class="il-btn" data-action="bulk-whitelist">Bulk Paste Usernames</button>
                <button class="il-btn" data-action="export-whitelist">Export Whitelist JSON</button>
                <button class="il-btn" data-action="import-whitelist">Import Whitelist JSON</button>
              </div>
              `
              : ''
          }

          <div class="il-toolbar">
            <div class="il-filters">
              <label class="il-filter-pill ${state.filters.verified ? 'is-active' : ''}">
                <input type="checkbox" data-filter="verified" ${state.filters.verified ? 'checked' : ''}/>
                <span>Verified</span>
              </label>
              <label class="il-filter-pill ${state.filters.privateOnly ? 'is-active' : ''}">
                <input type="checkbox" data-filter="privateOnly" ${state.filters.privateOnly ? 'checked' : ''}/>
                <span>Private</span>
              </label>
            </div>

            <div class="il-right-tools">
              <button class="il-btn" data-action="select-50">Select 50</button>
              <button class="il-btn" data-action="select-100">Select 100</button>
              <button class="il-btn" data-action="copy-users">Copy (${filteredUsers.length})</button>
              <button class="il-btn danger ${selectedCount > 0 && !state.unfollowing ? 'unfollow-active' : ''}" data-action="batch-unfollow" ${selectedCount === 0 || state.unfollowing ? 'disabled' : ''}>
                Unfollow Selected (${Math.min(selectedCount, 50)}/50)
              </button>
              <select class="il-select" data-action="change-sort">
                <option value="default" ${state.filters.sort === 'default' ? 'selected' : ''}>Default</option>
                <option value="az" ${state.filters.sort === 'az' ? 'selected' : ''}>A - Z</option>
                <option value="za" ${state.filters.sort === 'za' ? 'selected' : ''}>Z - A</option>
              </select>
              <input type="text" class="il-search" placeholder="Search username..." value="${state.filters.search.replace(/"/g, '&quot;')}" data-action="search-input"/>
            </div>
          </div>

          <div class="il-list">
            ${
              filteredUsers.length
                ? filteredUsers
                    .map((u) => {
                      const key = u.username.toLowerCase();
                      const isKept = lists.whitelistSet.has(key);
                      const isChecked = state.selectedUsernames.has(key) && !isKept;
                      return `
                        <div class="il-row">
                          <div class="il-user-left">
                            ${
                              state.activeTab === 'not-following-back' || state.activeTab === 'new-unfollowers'
                                ? `<input type="checkbox" data-select-user="${key}" ${isChecked ? 'checked' : ''} ${isKept ? 'disabled' : ''}/>`
                                : ''
                            }
                            ${renderAvatar(u)}
                            <div>
                              <div class="il-user-name-line">
                                <a class="il-user-link" href="${u.profileUrl}" target="_blank" rel="noopener noreferrer">@${u.username}</a>
                                ${u.isVerified ? VERIFIED_BADGE_SVG : ''}
                              </div>
                              ${u.fullName ? `<div class="il-user-sub">${u.fullName}</div>` : ''}
                            </div>
                            ${u.isPrivate ? `<span class="il-tag">Private</span>` : ''}
                          </div>
                          <div>
                            <button
                              type="button"
                              class="il-btn il-star-btn ${isKept ? 'starred' : ''}"
                              data-toggle-keep="${u.username}"
                              title="${isKept ? 'Whitelisted ★ — click to unstar' : 'Star ☆ to add to Whitelist'}"
                              aria-label="${isKept ? 'Remove from Whitelist' : 'Add to Whitelist'}"
                            >
                              ${isKept ? '★' : '☆'}
                            </button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
                : `<p class="il-muted">No accounts match the current view or filters.</p>`
            }
          </div>
        </div>
        `
        }

        <div class="il-footer-note">
          <span>Copyright &copy; 2026 &middot; Developed by <a href="${AUTHOR_URL}" target="_blank" rel="noopener noreferrer">Shabbir Showne</a></span>
          <span>Not affiliated with Instagram or Meta Platforms, Inc.</span>
        </div>
      </div>
    `;

    const nextRoot = document.getElementById('instalens-root');
    if (nextRoot && prevRootScrollTop > 0) {
      nextRoot.scrollTop = prevRootScrollTop;
    }
    const nextList = nextRoot ? nextRoot.querySelector('.il-list') : null;
    if (nextList && prevListScrollTop > 0) {
      nextList.scrollTop = prevListScrollTop;
    }

    bindEvents(root, filteredUsers, lists);

    if (wasSearchFocused) {
      const searchEl = root.querySelector('[data-action="search-input"]');
      if (searchEl) {
        searchEl.focus();
        try {
          searchEl.setSelectionRange(
            prevSelectionStart ?? searchEl.value.length,
            prevSelectionEnd ?? searchEl.value.length
          );
        } catch (_) {}
      }
    }
  }

  function bindEvents(root, filteredUsers, lists) {
    root.querySelector('[data-action="view-dashboard"]')?.addEventListener('click', () => {
      state.activeView = 'dashboard';
      render();
    });

    root.querySelector('[data-action="view-how"]')?.addEventListener('click', () => {
      state.activeView = 'how-it-works';
      render();
    });

    root.querySelector('[data-action="view-privacy"]')?.addEventListener('click', () => {
      state.activeView = 'privacy';
      render();
    });

    root.querySelector('[data-action="whitelist-manager"]')?.addEventListener('click', () => {
      state.activeView = 'dashboard';
      state.activeTab = 'whitelisted';
      render();
    });

    root.querySelector('[data-action="start-scan"]')?.addEventListener('click', startScan);
    root.querySelector('[data-action="clear-cache"]')?.addEventListener('click', clearCachedScan);
    root.querySelector('[data-action="export-csv"]')?.addEventListener('click', () => exportRows(filteredUsers, 'csv'));
    root.querySelector('[data-action="export-json"]')?.addEventListener('click', () => exportRows(filteredUsers, 'json'));
    root.querySelector('[data-action="close-app"]')?.addEventListener('click', () => root.remove());

    root.querySelector('[data-action="change-speed"]')?.addEventListener('change', (e) => {
      state.speed = e.target.value;
      saveJson(STORAGE_KEYS.speed, state.speed);
    });

    root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeView = 'dashboard';
        state.activeTab = btn.getAttribute('data-tab');
        render();
      });
    });

    root.querySelectorAll('[data-filter]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        state.filters[e.target.getAttribute('data-filter')] = e.target.checked;
        render();
      });
    });

    root.querySelector('[data-action="change-sort"]')?.addEventListener('change', (e) => {
      state.filters.sort = e.target.value;
      render();
    });

    root.querySelector('[data-action="search-input"]')?.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      render();
    });

    root.querySelector('[data-action="select-50"]')?.addEventListener('click', () => {
      selectBatchCount(filteredUsers, lists.whitelistSet, 50);
    });

    root.querySelector('[data-action="select-100"]')?.addEventListener('click', () => {
      selectBatchCount(filteredUsers, lists.whitelistSet, 100);
    });

    root.querySelector('[data-action="copy-users"]')?.addEventListener('click', () => copyUsernames(filteredUsers));

    root.querySelector('[data-action="batch-unfollow"]')?.addEventListener('click', () => {
      const selectedList = filteredUsers.filter((u) =>
        state.selectedUsernames.has(u.username.toLowerCase())
      );
      runBatchUnfollow(selectedList);
    });

    root.querySelector('[data-action="upload-pending-json"]')?.addEventListener('click', uploadPendingRequestsJson);
    root.querySelector('[data-action="bulk-whitelist"]')?.addEventListener('click', handleBulkWhitelistPaste);
    root.querySelector('[data-action="export-whitelist"]')?.addEventListener('click', exportWhitelistJson);
    root.querySelector('[data-action="import-whitelist"]')?.addEventListener('click', importWhitelistJson);

    root.querySelectorAll('[data-select-user]').forEach((box) => {
      box.addEventListener('change', (e) => {
        const uname = e.target.getAttribute('data-select-user');
        if (e.target.checked) state.selectedUsernames.add(uname);
        else state.selectedUsernames.delete(uname);
        render();
      });
    });

    root.querySelectorAll('[data-toggle-keep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleWhitelist(btn.getAttribute('data-toggle-keep'));
      });
    });
  }

  render();
})();
