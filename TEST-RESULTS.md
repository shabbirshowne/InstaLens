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
