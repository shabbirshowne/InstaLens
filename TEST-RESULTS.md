# v1.1.0 · Local offline checks

Brave on macOS, synthetic data only. Open Analytics-Checks.html to repeat the 37 analytics checks. Six browser suites cover analytics, dashboard regression (36 checks per build), rendering (12), controls (10), dashboard scale and archive performance. Layout checks at 320, 375, 390, 430, 768, 1024 and 1440 CSS pixels do not certify phone support.

Integrity-Checks.html runs 12 additional browser checks with synthetic files. These cover failed imports, isolation, storage accounting, wrong-profile and truncated backup rejection, and restored comparison totals. The backup round trip uses in-memory files. The OS download dialog and real personal archives were not tested.

The live-format simulation retained two snapshots of 10,000 followers and 10,000 following with 30-character usernames and 20-digit IDs in 2,080,213 serialized characters. This does not guarantee free site storage. Disk identity tests include hard links. The 4 GiB guard was simulated.

Run the Node checks from this folder with Node.js 24 or later.

```sh
node integrity-test.cjs
node analytics-test.cjs
node scale-test.cjs
node mode-test.cjs
node history-test.cjs
node batch-test.cjs
node protection-test.cjs
node smart-scan-test.cjs
node stability-test.cjs
node disk-test.cjs
```

Smart Scan was tested with synthetic profile headers, responses and time. Checks cover request counts, ambiguous headers, changed profiles, rejected partial lists, per-account waits, reloads and recovery. Those automated tests use no live account. Separate manual tests in Brave covered both lists, partial analytics, duplicate rechecks, reconciliation and eight searches across four usernames. Exact matches and inconclusive results were observed. Unfollow stayed disabled during partial scans. No account changes were tested live. Performance-Test.html passed with two synthetic snapshots of one million followers and one million following each, including 100,000 changes per category, prefix search, pagination and timeline.

Earlier v1.1.0 scale benchmark, not rerun for this revision. Two synthetic Disk Mode builds each imported 50 million followers and 50 million following, including 25 million mutuals. Build times were 3m 22.5s and 3m 23.7s excluding data generation. The comparison took 1:08.176 (m:ss.mmm) with peak process RSS of 66.2 MiB. Six categories returned five million changes each. First, second and final pages, exact prefix filtering and timeline passed. The test used short sorted usernames on one 8 GiB Mac. Random input, longer names and slower disks may behave differently. The interactive Disk Analytics UI was tested separately with a smaller dataset.

Previous test results follow for context.

---

# v1.0.9 offline verification

No Instagram requests or real account changes. Browser tests used Brave and synthetic data. Storage, clipboard, downloads and account actions were simulated.

| Suite | Result |
|---|---|
| [Dashboard regression](Regression-Test.html) | 36/36 passed, compared with 32/32 on v1.0.8 |
| [HTML rendering](Rendering-Test.html) | 12/12 passed |
| [Scan controls](Scan-Controls-Demo.html) | 10/10 passed including simulated cooldown expiry |
| Mock batch | 18/18 passed including cancellation, protection and HTTP 429 |
| Scan and archive checks | Passed duplicate retry, persistent mismatch, cursor loop, snapshot retention, invalid inputs, metadata, historical comparison and export preparation |
| Disk checks | Passed checkpoint recovery, incomplete database blocking, changed manifest, low space simulation and reduced threshold overflow tests |

Run the included checks from the extracted release folder with Node.js 24+.

```sh
node protection-test.cjs
node smart-scan-test.cjs
node batch-test.cjs
node stability-test.cjs
node disk-test.cjs
```

## Smart Protection and layout

The offline tests covered Retry-After seconds and dates, invalid or absent headers, countdown expiry without automatic requests, reload and account isolation, 401/403 responses, redirects, login and challenge payloads, account changes, simultaneous scan starts and empty lists. The dashboard demo showed the timer progressing and Scan Now disabled while retaining sample results.

Dashboard and archive layout checks passed at 320, 375, 390, 430, 768, 1024 and 1440 CSS pixels in desktop Brave. These checks measured horizontal overflow on key controls in the simulated cooldown and sample archive views. Physical mobile devices, mobile extensions, Windows and the current live Instagram endpoint were not tested.

## Historical v1.0.8 scale measurements

These timings and large-scale results are from the previous build. The Disk Mode implementation is unchanged. The v1.0.9 checks included pagination on an existing one-million-per-list database. The full 50-million-per-list import was not repeated.

Open [archive performance](Performance-Test.html) and [dashboard performance](Dashboard-Test.html) separately. Close each tab after testing.

| Rows per list | Browser archive import | Last page | Search excluding debounce |
|---|---|---|---|
| 100,000 | 0.18 s | 17 ms | 17 ms |
| 1,000,000 | 2.23 s | 17 ms | 33 ms |

At one million per list, the dashboard rendered 50 rows in 1,214.3 ms initially, redrew in 3.3 ms and searched in 41.6 ms.

Disk Mode built a 3,010,002,944-byte SQLite database in 202.656 seconds on an 8 GB Mac, excluding fixture generation. Five follower files and one following file supplied 50 million entries each side. The 75 million distinct usernames yielded 25 million Friends, 25 million Fans and 25 million Not Following Back. Counts, pagination, prefix search and last records passed across the five categories. Short ordered synthetic names favor fast imports. Real exports can take more space and time. The large fixtures are excluded from this package.

The overflow test lowered the configured threshold to three rows. The full build reached the production limit. The local web viewer passed browser checks with one million synthetic rows per list. Checks covered all five tabs, page boundaries, previous and next navigation, mixed-case @ prefixes, invalid and empty results, clearing search, server shutdown, Retry while disconnected and reopening the new local URL. Live 285 vs 286 reconciliation and Instagram rate-limit status remain unverified.
