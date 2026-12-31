# Security policy

## Report privately

Email [contact@shabbirshowne.com](mailto:contact@shabbirshowne.com) with the subject **InstaLens security report**. Keep vulnerabilities out of public issues and pull requests while they are being assessed.

Include the affected version, mode, operating system, browser or Node version, expected and observed behavior, impact and minimal offline steps using fictional accounts. Never attach real exports, databases, backups, private viewer addresses, session data or tokens. Do not test against another person's account.

## Scope and response

The latest published release is the maintenance target. Reports about previews are welcome. Older builds have no guaranteed backports. The maintainer reviews reports, requests clarification privately when needed and coordinates fixes and disclosure with reporters. Credit is optional and requires consent.

## Protecting your data

Prefer offline JSON review. Live scripts can act within the signed-in page. Only run code you understand. Stop on session or browser warnings. Browser history data, exported files, backups and local SQLite databases are unencrypted. Keep files out of public repositories and stop the local viewer when finished.

## Safe reproduction

Use the bundled demos and fictional names. Describe whether the issue affects archive files, the local viewer or signed-in account actions. Never send browser logs containing session headers. If a partial scan unexpectedly enables account changes, stop using live mode and report it privately.
