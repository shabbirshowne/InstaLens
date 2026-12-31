# InstaLens change history

See [GitHub Releases](https://github.com/shabbirshowne/InstaLens/releases) for published versions and downloads. Some earlier milestones were combined into a single release.

## v1.1.0 · Advanced Analytics

### Analytics and storage

- Compare two snapshots across six relationship groups. Inspect a username’s timeline and chart growth by observation, day, week or month.
- Separate histories by account label. Review per-date storage, back up archive history and restore it into an empty profile.
- Add Device & Storage Check with Browser Mode and Disk Mode recommendations. Support up to one million unique names per browser list and 50 million input rows per disk list.

### Live scan accuracy

- Show Instagram Count and Available Accounts separately. Detect repeated IDs and allow one bounded recheck without merging passes.
- Continue to Followers after a finished Following list differs from the profile. Show read-only analytics while preserving the last complete history.
- Add List Reconciliation for both lists, including pasted usernames. Direct Check uses exact matches in Instagram’s own search dialogs. Missing results remain unconfirmed.
- Disable unfollow on partial scans or disputed comparisons. Respect server waits, extend repeated cooldowns and stop on session errors.

### Documentation and community

- Refresh the cover, feature illustration and illustrated tutorial. Label the JavaScript file with the build version.
- Add community conduct, security, accessibility and support guidance, issue templates and a pull request checklist.

### Known limits

Live results depend on the visible Instagram interface, language, session and pagination. A complete count cannot establish that every identity matches. Mobile live workflows remain unverified.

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
