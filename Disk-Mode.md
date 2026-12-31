# InstaLens disk mode

Use Node.js 24 or later with built-in SQLite. This optional tool imports an extracted Instagram JSON archive on your computer. It does not use an Instagram login, scan accounts or perform unfollows. It stores usernames and their relationship categories in an unencrypted SQLite file. Keep the file and local viewer URL private.

## Import

In the directory containing the script, run the following commands. Replace the example folder with the directory containing following.json and all followers_*.json files. Use a new database filename per account and export.

```sh
node instalens-disk.cjs build account.sqlite "/path/to/connections/followers_and_following"
node instalens-disk.cjs view account.sqlite
```

Open the printed 127.0.0.1 URL in your browser. It only serves the local machine. Choose Followers, Following, Friends, Fans or Not Following Back. Search by username prefix. The viewer returns 50 rows at a time. Press Ctrl+C to stop the viewer. For terminal-only output use the following command with a tab number from 0 to 4 and an optional lowercase prefix.

```sh
node instalens-disk.cjs page account.sqlite 0 demo
```

## Storage and recovery

The importer commits every 100,000 entries and after each file. Rerun the same build command after interruption with the original files in place. It rereads the current file up to the checkpoint. A changed manifest requires a fresh database. Incomplete imports cannot be viewed. Validate the date range and final part yourself. A missing last file cannot be detected automatically.

The importer checks available space periodically and stops when less than 5% of the volume or 2 GiB remains, whichever is greater, plus a 256 MiB buffer. This is a precaution, not a guarantee. Allow room for the source files, database, indexes and transaction journal. Use a dedicated volume for large imports.

## Supported scale

Each list accepts up to **50,000,000 input rows**, including duplicates across all parts. A build exceeding either limit stops. A single entry or extra metadata field may contain up to 1,048,576 JavaScript characters. Disk space, file structure and available memory can limit a build earlier. See [test results](TEST-RESULTS.md) for the measured workload.

## Independence

InstaLens is an independent tool. It is not affiliated with, endorsed by, sponsored by or officially connected to Meta Platforms, Inc., Instagram or Facebook.

## Compare dated archives

Build one database per complete export from the same account, using different output filenames. Each date must reference a distinct physical file. Repeated paths and hard links are rejected. Keep these files unchanged while comparing. Save this example as history.json beside the databases, adjusting dates and filenames.

```json
[
  {"date":"2026-01-01","file":"january.sqlite"},
  {"date":"2026-02-01","file":"february.sqlite"}
]
```

```sh
node disk-analytics.cjs history.json
```

Open the printed private loopback address. The first comparison starts automatically. Select two dates, filter changes by username prefix or select a name for its timeline. Each new date pair replaces the previous temporary index. Allow time for a full scan of both sorted databases. The viewer uses a worker and sends only summaries and pages to the browser.

The viewer writes unencrypted temporary username files in the system temporary folder. Allow up to 9 GB extra for one maximum-size pair, plus a reserve of 5% of the volume or 2 GiB, whichever is greater, and 256 MiB of headroom. Space is checked before comparison and every 100,000 accounts. Press Ctrl+C to stop and clear the index. A forced kill or power failure may leave temporary files behind. Keep the local URL private.
