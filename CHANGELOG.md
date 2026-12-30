# InstaLens change history

This history summarizes local builds. Version numbers below do not imply that GitHub tags or separate releases exist.

## v1.0.9 · Smart Protection

- Clarified independence from Meta, Instagram and Facebook in the dashboard, archive viewers, documentation and license.
- Restored header badges and expanded author and contribution details.
- Added account-specific cooldowns, a countdown and manual retry after HTTP 429.
- Added cache age, scan diagnostics, recent-scan confirmation, session checks and an offline fallback.
- Updated responsive layouts and documented supported methods with sample screenshots.
- Added contribution terms and offline test guidance. Live count reconciliation remains unverified.

## v1.0.8 · Stability

- Isolated cache, whitelist and speed settings by account. Added storage and clipboard failure messages.
- Improved identity comparison, speed reset and archive metadata handling.
- Set a Disk Mode ceiling of 50 million input rows per list. Improved viewer pagination and connection errors.

## v1.0.7 · Large lists

- Limited dashboard rendering to 50 rows per page. Added background archive processing and SQLite Disk Mode.

## v1.0.6 · Scan controls

- Added pause, resume and cancel. Preserve the last completed snapshot when cancelling.

## v1.0.5 · Safer rendering

- Render display names as text and validate profile and avatar links.

## v1.0.4 · Offline archives

- Added a local browser viewer for extracted followers and following JSON.

## v1.0.3 · Batch verification

- Added relationship checks, failure reporting and stopping on HTTP 429.

## v1.0.2 · Count reconciliation

- Compare unique list entries with profile counts. Recheck a mismatch and flag incomplete scans.

## v1.0.1 · Follower history

- Compare follower snapshots to identify missing followers.
