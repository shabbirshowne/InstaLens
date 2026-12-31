# Contributing to InstaLens

Read [LICENSE](LICENSE) first. Use a GitHub contribution fork and a focused branch. Open a pull request against main with a synthetic reproduction, expected behavior, actual behavior and offline checks. Retain the project attribution. State which operating system and browser you tested.

Start with [the tutorial](TUTORIAL.md) and [offline checks](TEST-RESULTS.md). Useful work includes mobile archive compatibility, accessibility, large list performance and unusual export formats. Keep the offline workflow free of remote requests. Never submit account exports, cookies, personal screenshots, real usernames or viewer URLs. Contact contact@shabbirshowne.com privately about sensitive findings.

Read the [code of conduct](CODE_OF_CONDUCT.md), [accessibility statement](ACCESSIBILITY.md) and [security policy](SECURITY.md). Use the pull request checklist and report test gaps honestly. Keep offline fixtures synthetic. To run the Node suite on macOS or Linux with Node 24+, use the repository root.

```sh
for test in *test.cjs; do node "$test" || exit 1; done
```

## Changes to relationship checks

Include tests for duplicates, partial lists, renamed accounts and an empty search. Verify that a missing name cannot be treated as a confirmed unfollow. Use offline fixtures for all write paths. Review [support guidance](SUPPORT.md) before opening a public report.
