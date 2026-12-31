# Accessibility at InstaLens

Our goal is to make follower comparisons usable by keyboard, at increased zoom and without relying on color alone. We aim to follow WCAG 2.2 AA and have not completed a conformance audit.

## Environments and limitations

The desktop offline viewer is the primary review path. Tests include Brave on macOS and simulated narrow layouts. Disk Mode uses a local desktop browser and Node.js 24 or later. Screen-reader combinations, native mobile browsers and high-contrast configurations need more testing. Dense charts and long names may be difficult to read at high zoom.

Use the date selectors, numeric summaries, snapshot history and paginated lists to inspect changes without relying on the chart. Select a name to review its timeline.

## Report a barrier

Use the [feedback form](https://github.com/shabbirshowne/InstaLens/issues/new?template=feedback.md) or email [the maintainer](mailto:contact@shabbirshowne.com). Include the version, browser, zoom, assistive technology, steps with the sample and the outcome you needed. No screenshot is required. Please omit account data.

## Live list checks

Direct Check opens Instagram dialogs. Keyboard focus, translated labels and result announcements depend on that interface. English labels are currently required. Use pasted names in List Reconciliation or an offline archive if the dialog is inaccessible. Include the affected control and keyboard sequence when reporting barriers.
