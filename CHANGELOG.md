# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [1.5.3] - 2026-12-21

Small corrections to which days an answer covers. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Fixed

- **Every tool agrees on what day it is for you.** After a flight or a clock change, the recovery, sleep and strain answers could still go by the timezone of your last night while the workouts answer already knew the new one, so a 1-day question late in the evening could miss today. They all go by your latest record of any kind now. This asks WHOOP for up to two small extra answers after your own, and waits at most 3 seconds for them.
- **A recovery dated in UTC is no longer left out just after midnight.** One without its cycle is dated by the UTC day WHOOP recorded it, and is now held against the period in UTC too.
- **A record WHOOP sends without a timezone is marked "(UTC)",** like one whose timezone can't be read.
- **An answer with nothing in it asks WHOOP for nothing more.**

### Changed

- **The project's own checks are stricter** (nothing changes in a deployment): the answer rules notice a table without a proper separator line and dates the wrong way round across New Year; the comparison with WHOOP's OpenAPI spec reads every part of a schema that extends another; and the weekly check no longer reports a recovery that two questions date differently, only names an HTTP status the WHOOP client gave, and runs without package install scripts or a stored GitHub token.

## [1.5.2] - 2026-12-21

Days are counted the way you count them, and the server's dependencies are up to date with their security fixes. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Security

- **Security fixes in the packages the server is built on.** The one that matters here is `body-parser` (CVE-2026-111181): per its advisory, a single malformed compressed request can crash a server that reads requests before checking the password, as this one does. The MCP SDK, zod, proxy-addr, hono, `@hono/node-server`, ip-address, fast-uri, qs and cross-spawn are updated too, and the image is built on a newer Node 24 base.

### Fixed

- **A period of N days is your last N local days, today included.** The tools used to count days in UTC, so depending on your timezone and the time of day an answer could show one day too many or one too few, and the oldest day shown could be one before the period. Now a night, recovery or cycle is in the period when the day you woke up into is, and a nap or workout when the local day it started is, each in the timezone it was recorded in. A recovery the strap synced a few days late is listed under its own day, in day order, and only when that day is in the period (synced later than that, it keeps its "(UTC)" date).

### Added

- **Three guards for the project** (nothing changes in a deployment): the test suite checks every tool answer it produces against the rules in `scripts/answer-rules.mjs` (no NaN or negative zero, well-formed tables, dates newest first, nothing glued to a table); a weekly workflow (also run on demand) compares WHOOP's published OpenAPI spec with the WHOOP client's types, so a field WHOOP adds or removes is noticed within a week; and, in this repository only, the same workflow asks the maintainer's own test server every question the tools answer and checks the real answers against the same rules. Problems open an issue labelled `live-check`. See the README's Contributing section.

## [1.5.1] - 2026-10-03

### Fixed

- **"HR data recorded" showed 1% for every workout.** WHOOP's API sends the share as a 0–1 fraction although its spec says 0–100; the server now reads a value of 1 or less as a fraction. A workout whose score state is one the server doesn't know shows WHOOP's own word instead of a dash.

## [1.5.0] - 2026-10-03

Every value Whoop sends now reaches your AI, and the client rides out Whoop's hiccups. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Changed

- **Every Whoop field in every answer.** `get_today` dates each section and adds time in bed, awake and no-data time, sleep cycles, disturbances, consistency, the sleep needed before the night with its baseline, debt, strain and nap parts, today's naps, steps, and whether Whoop is still calibrating; `get_recovery_trends` adds SpO2, skin temperature and the calibrating flag; `get_sleep_analysis` adds bed and wake times, in bed, deep, REM, light and awake columns, a details table (no-data time, cycles, disturbances, consistency, respiratory rate, sleep need and its parts) and a naps table; `get_strain_history` adds heart rate and steps and marks the day in progress; `get_workouts` adds a details table with distance, elevation gain, altitude change, the share of heart-rate data recorded and time in every zone, and totals for calories, distance and elevation.
- **Nothing hidden, nothing silently wrong:** zeros are shown as zeros, a missing value as "–", an unscored record as "pending" or "couldn't score" instead of being dropped; averages count only the days that have the value and say so ("12 of 14 days"); the day in progress is left out of strain averages; a date whose timezone offset can't be read is marked "(UTC)", and a record whose timestamps can't be read is left out and counted rather than failing the answer. Units moved into the column headers where every row shares them.
- **Messages:** an unexpected answer from Whoop says what came back and where to look next.

- **The WHOOP client's types cover every field of WHOOP's API v2 models** (steps, sleep need, disturbances, workout distance and elevation, the calibrating flag, …), each documented with its unit; `sport_name` is required and `sport_id` optional, as WHOOP has it since September 2025. New types `WhoopProfile` and `WhoopBodyMeasurement` (no method fetches them yet).
- **One retry when WHOOP hiccups:** a page of a data read turned away with a 429 (naming a wait of up to 10 seconds, or none), or with a 500, 502, 503 or 504, is sent once more after the wait. Never the token endpoint. The rate-limit and outage messages now say how long to wait when WHOOP said.
- **A 200 that isn't JSON, or has no records, is a `WhoopProtocolError`** naming the endpoint, instead of a raw `SyntaxError`.

## [1.4.9] - 2026-10-01

The icon on a transparent background, as Railway's marketplace guidelines ask. Nothing to do when upgrading.

### Changed

- **The icon is a transparent glyph** (`docs/icon.svg`, indigo arc and pulse), so it sits on Railway's own tile and on GitHub's white alike. The server's pages keep the same drawing on their small tile.

## [1.4.8] - 2026-10-01

The project has an icon. Nothing to do when upgrading.

### Changed

- **An icon of its own** (`docs/icon.svg`): a band arc with the pulse through it, on the README, the Railway template and the server's pages.

## [1.4.7] - 2026-10-01

The set-up page, reviewed step by step with its first users. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Changed

- **The chain holds only what the page can tick.** Three steps on the page (server running, create your Whoop app, give the server the keys), all ticked once the keys are in. What happens in the AI app (connect it, ask the first question) is a panel of its own below, numbered 4 and 5 but never "unticked", because the page can't see it and must not show the connection state.
- **Nothing disappears once a step is done:** steps 2 and 3 keep their full instructions, variable names included, and only gain a tick and a short "Done" note.
- **Plainer words throughout:** "Configure your MCP server"; what the steps get you and to keep the page open; the first Whoop question brings an authorization link, where you log in with your Whoop account (the one you use in the Whoop app) and approve, then ask again; the server renews its access each time you ask, so you normally won't be asked again; where you can ask from then on (Claude's desktop and mobile apps, ChatGPT on the web); the https note is for people running the server on their own computer; the Updates section, now shown from the start, says the Railway template updates itself. The README link and the fork line are gone from the page.

## [1.4.6] - 2026-09-29

Plainer words on the set-up page. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Changed

- **The set-up page in plain words,** after watching the first people set up from the Railway template: it opens with what the five steps get you and asks you to keep the page open; the scopes are drawn as check boxes, four ticked and two left unticked, with why, and each says tick or leave for screen readers; Logo says it's optional and Webhooks why it stays empty; the password line says what it lets happen, and step 5 that the Whoop link is where you let the server read your data; the model-training paragraph says what Whoop's terms forbid and which switches keep your data out.

## [1.4.5] - 2026-09-29

The set-up page is the whole journey on one page. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Added

- **Deploy on Railway:** a one-click template, published by the maintainer, at the top of the README's Setup section, with where to find the service's address afterwards.

### Changed

- **The set-up page shows all five steps, always,** with the done ones ticked and the current one marked: server running, create your Whoop app, give the server the keys, connect your AI app, ask your first question. The connector address is on the page from the start, marked for its step; the Claude and ChatGPT click paths are inline, with the training opt-outs first; and the page says up front that the first question returns the Whoop link to approve, once. Until the keys are in, the page reloads itself while its tab is hidden, so a finished deploy ticks steps 2 and 3 by the time you come back.

## [1.4.4] - 2026-09-29

Placeholders that say what to do. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it. Variables still holding 1.4.3's `paste-after-deploy` work the same: paste over that.

### Changed

- **Placeholders that say what to do:** the Whoop variables can hold `replace-with-your-client-id` and `replace-with-your-client-secret` before the app exists. Any value containing `replace-with` counts as unset, so a paste next to the placeholder instead of over it can't reach Whoop either, and the set-up page says what to check; 1.4.3's `paste-after-deploy` still counts. The page reads "select `replace-with-your-client-id` and paste the Client ID over it". Pasted values are trimmed of stray whitespace.
- **The README's example password is refused:** `MCP_AUTH_PASSWORD` must not start with `replace-with`, the form the Docker and `.env` examples now use, so a copied example never protects a public server.

## [1.4.3] - 2026-09-29

The set-up page follows Whoop's form, and a deployment can ship the two Whoop variables ready to fill in. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Changed

- **The set-up page walks through Whoop's New App form** in the form's own order, with a Copy button on each value to paste, and its second step edits the two Whoop variables instead of creating them: `paste-after-deploy` in `WHOOP_CLIENT_ID` or `WHOOP_CLIENT_SECRET` counts as unset, so a deployment can ship them ready to fill in. Once the app is configured, the page says that the first question to your AI returns the Whoop link to approve. The page runs exactly one script, its Copy buttons, allowed by hash in its Content-Security-Policy; the sign-in pages still run none.

## [1.4.2] - 2026-09-28

Setting up is shorter: the server works out its own addresses, and a page at its root shows what's left to do. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it. If you deployed a pinned tag such as `:1.4.1` following an earlier README, change the Service Source to `:1` once, so future releases reach you.

### Added

- **A set-up page at `/`:** before the Whoop app is configured, it shows the exact Redirect URL to register with Whoop and where the two values go; after, where to connect an AI app, where the password is, and how updates work. It's public, and shows only the server's addresses and whether its Whoop app is configured: never a secret, the version, or the Whoop connection. (#29)
- **Addresses worked out for you:** when `WHOOP_REDIRECT_URI` isn't set, it's `PUBLIC_URL`'s `/callback`, or on Railway `https://<the service's domain>/callback`. On Railway the server now refuses to start until the service has a domain, and says so; and `PUBLIC_URL` and `WHOOP_REDIRECT_URI` must now be `http(s)` addresses with a host: an address with no host (a reference to a domain that doesn't exist yet), a mistyped one such as `https:/callback`, or an app scheme is refused, even when `PUBLIC_URL` is set. (#29)
- **`get_auth_url` before the Whoop app is configured** answers with the set-up page's address instead of a Whoop link that would only show an error. (#29)

### Changed

- **Deploy the `:1` tag:** the README now deploys `ghcr.io/yuridivonis/whoop-mcp-server:1` everywhere. Railway documents that it redeploys a service whenever a new image is pushed to its tag, once auto updates are switched on for the service, and this project moves `:1` with every 1.x release. (#29)
- **The WHOOP client is its own package,** `packages/whoop-client`, built on by the server and to be published to npm later. (#28)
- **Dependabot** no longer proposes new major versions of `@types/node`, TypeScript or Express; each moves in a pull request of its own. (#25)
- **OpenSSF Best Practices:** the project holds the passing badge, and the README's Contributing section states the test policy and what a change needs. (#26)

### Fixed

- **A race in the token refresh:** two different requests starting on a fresh client could present a spent refresh token, which can end the Whoop authorization. Practically unreachable with this server's database, but real with a slower one. (#28)

## [1.4.1] - 2026-09-27

More checks on the code and on how releases are built, and three small fixes. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Changed

- **Releases run inside CI:** merging a new version releases it from CI's last job, once every check has passed, instead of from a separate workflow that CI's result started. A manual republish waits for a release in progress, and the other way round. (#20)
- **A pinned base image:** the Docker image builds on one exact `node:24-slim` image, fixed by its digest, so the same code always builds on the same base. (#20)
- **Dependabot:** every week, it proposes updates to npm packages, GitHub Actions and the base image as pull requests, waiting a week after each new release first. (#20)
- **CodeQL:** every pull request, and a weekly scan, checks the code and the workflows for security problems. (#20)
- **Property tests:** each test run tries hundreds of generated cases on token refreshes that race each other, reading every page from WHOOP, escaping on the sign-in page, which callback addresses are allowed, local days and encryption. (#20)

### Fixed

- **Long app names:** cutting an app name at 80 characters could split an emoji into an invalid half, shown as � on the sign-in page. Names are now cut between whole Unicode code points. (#20)
- **Releases:** if a release failed just after tagging, re-running it said the version was already released and published nothing. It now finishes the release from the tag. (#20)
- **Encryption:** an encrypted empty value couldn't be decrypted. The server only encrypts WHOOP tokens, which are never empty, so this shouldn't have affected anyone. (#20)

## [1.4.0] - 2026-09-26

Works with the AI you use, and tells you when an update is out. Nothing to do when upgrading: redeploy, or let Railway's auto updates do it.

### Added

- **Add to your AI:** a new page, [docs/add-to-your-ai.md](https://github.com/yuridivonis/whoop-mcp-server/blob/main/docs/add-to-your-ai.md), with steps for Claude, ChatGPT, Claude Code, Cursor, VS Code and Windsurf, and a dated compatibility table saying which were tested live. (#19)
- **Threat model:** SECURITY.md says in plain English what the server protects, against whom, and what it can't defend against. (#19)
- **OpenSSF Scorecard:** a weekly rating of the repository's supply-chain practices, shown as a badge in the README. (#19)
- **Update notice:** once a day, the server asks GitHub for the latest release number. When a newer version is out, `get_today`'s answer ends with a one-line notice, and the server log says so once. The request carries nothing about you or your data, and `UPDATE_CHECK=false` turns it off. (#18)
- **A stable image tag:** every release is also published as `ghcr.io/yuridivonis/whoop-mcp-server:1`, which follows the newest 1.x release, so redeploying picks up updates without breaking changes. Republishing an older release no longer moves `:latest` back. (#18)
- **Sign-in compatibility tests:** each way apps sign in is tested end to end, from registration to refresh. That covers Claude on claude.ai and claude.com, ChatGPT with either of its callback addresses and its bare-address resource, local apps, and desktop app links. The tests also check the MCP authorization spec's requirements: discovery metadata, PKCE with S256, and tokens only in the Authorization header. (#18)

### Changed

- **Your choice of AI:** the README, the MCP Registry listing and the image description now say the server works with Claude, ChatGPT or other MCP apps, and the README's first screen shows the two ways in: talk to your data, or build with it (the library is coming). (#19)
- **Install from the image, not a fork:** the README now deploys the published image on Railway, with Railway's auto updates moving it to each new 1.x release, and says how to switch an existing fork-based deployment over. Forking is described only as the way to change the code. (#18)
- **Releases:** republishing a version by hand skips the MCP Registry when it already lists that version, instead of failing, and CI runs on a pinned Ubuntu version. (#19)

## [1.3.1] - 2026-09-26

### Changed

- **Sign-in page:** a clearer design. The heading names where your WHOOP data goes, what the app can read shows at a glance, the password field says it's the server password and not your WHOOP password, and the consent box stands out. It works in light and dark mode and on phones, and it deliberately doesn't look like WHOOP's own login. (#17)

## [1.3.0] - 2026-09-26

The server no longer keeps a copy of your WHOOP data, and asks before any app receives it. Upgrading takes a few minutes: see [Upgrading to 1.3.0](https://github.com/yuridivonis/whoop-mcp-server#upgrading-to-130).

### Added

- **Consent for each app:** the sign-in page names where your WHOOP data goes ("Allow claude.ai to read your WHOOP recovery, sleep, strain and workouts") and doesn't sign in until you tick the box. Apps signed in with an earlier version are signed out once, and ask again. (#16)
- **WHOOP's terms:** the README maps WHOOP's API Terms of Use to what the server does and what's left to you, citing each paragraph by its section and heading. It also says what you're responsible for if you run the server for someone else. (#16)
- **Synthetic data only:** the contributing notes say tests never use real WHOOP data, and future evaluations won't either. (#16)

### Changed

- **Live data:** every tool now fetches its answer from WHOOP when it's called, and the server keeps no copy of your WHOOP data. It stores only its sign-ins and your encrypted WHOOP tokens. Answers take a second or two longer, and if WHOOP can't be reached, tools say so instead of showing older data. (#15)
- **Shared requests:** tools that need the same data at the same moment share one request to WHOOP. (#15)
- **Token refresh:** before refreshing, the server re-reads the stored tokens, so it picks up a reconnect instead of presenting an old token. It marks the tokens before each refresh; if a refresh doesn't finish, it asks you to reconnect rather than present a token WHOOP may already have replaced. A failed save of new tokens is retried before anything else, and token saves are written straight to disk, so a power cut can't undo them. (#15)
- **Errors:** tools tell apart WHOOP not being connected, its rate limit, and WHOOP being unavailable, and failures go to the server log. If WHOOP rejects the app's credentials, the log says to check `WHOOP_CLIENT_ID` and `WHOOP_CLIENT_SECRET`. (#15)

### Removed

- **Stored WHOOP data:** the first time this version starts, it deletes the recovery, sleep, strain and workout data earlier versions stored, and rewrites the database file so none of it is left on disk. If the rewrite is interrupted, the next start finishes it. Your WHOOP connection is kept. (#15)
- **`sync_data`:** there's nothing to sync. Reconnect your MCP client once so it drops the tool from its list. (#15)

### Fixed

- **Terms citations:** the README and SECURITY.md cited paragraphs "§4.2(c)" and "§2.4", which WHOOP's terms don't have. (#16)

## [1.2.0] - 2026-09-26

### Added

- **Docker image:** every release is published to `ghcr.io/yuridivonis/whoop-mcp-server` for amd64 and arm64, with signed build provenance you can check with `gh attestation verify`. See [Docker](README.md#docker). (#14)
- **MCP Registry:** the server is listed in the official MCP Registry as `io.github.yuridivonis/whoop-mcp-server`, and each release updates the listing automatically. (#14)

### Changed

- **Releases:** merging a version bump now tags and publishes the GitHub release, the Docker image and the registry listing, with no manual steps. (#12, #14)
- **Licences:** CI fails if a production dependency isn't permissively licensed. (#14)

## [1.1.3] - 2026-09-26

### Changed

- **Choosing a period:** the tools that take `days` now say how to pick it: 7 for the last week, 30 for the last month, up to 90. (#13)

## [1.1.2] - 2026-09-26

### Changed

- **Tool descriptions:** each tool now says what it returns, when to use it instead of the others, and how it behaves: read-only, refreshes data older than an hour, and asks to connect WHOOP when needed. Tools also have titles and read-only annotations, and the `days` parameter states its range. This helps Claude and other clients choose the right tool. (#11)
- **Server instructions:** when a client connects, the server tells it how the tools fit together. (#11)

### Added

- **Glama listing:** `glama.json` names the maintainer, so the server's Glama listing is claimed and kept current. (#10)

## [1.1.1] - 2026-09-25

### Fixed

- **Time asleep:** total sleep in `get_today` and `get_sleep_analysis` also counted the time the strap recorded no data. It's now the sum of light, deep, and REM sleep. Thanks to @nkondratyk93, who spotted this in #2. (#9)
- **Sleep tool description:** `get_sleep_analysis` said it covered stages and sleep debt, which it doesn't report. It now describes what it shows: time asleep, performance, and efficiency. (#9)

## [1.1.0] - 2026-09-25

Upgrading takes a few minutes: see [Upgrading from 1.0.0](README.md#upgrading-from-100).

### Security

- **Sign-in required:** `/mcp` now requires sign-in. In 1.0.0, any server that worked with Claude served its Whoop data and tools to anyone who knew its URL. Claude.ai now signs in with OAuth 2.1 (client registration, PKCE) using a password you choose, `MCP_AUTH_PASSWORD`, and the server refuses to start without one. (#5)
- **Token handling:** sign-in tokens are stored as hashes, rotate on every refresh, and are only issued for this server. Reusing a code or refresh token revokes the whole sign-in, and failed sign-ins are rate-limited. (#5)
- **Whoop links:** the Whoop authorization callback only accepts one-time links issued by `get_auth_url`. (#5)
- **Password changes:** changing `MCP_AUTH_PASSWORD` signs every client out, and a server still running with the old password stops accepting sign-ins and tokens. (#6)
- **Where sign-in codes go:** codes are only sent to Claude, ChatGPT, desktop apps on your own computer, or web clients you add with `MCP_ALLOWED_REDIRECT_HOSTS`. The sign-in page shows where you'll return, and warns against signing in from a link someone else sent. (#6)
- **Health check:** `/health` no longer reveals whether a Whoop account is connected. (#6)
- **SDK update:** `@modelcontextprotocol/sdk` is updated to 1.26 or later, for GHSA-345p-7cg4-v4c7 and GHSA-8r9q-7v3j-jr4g. This server didn't use the affected features, but scanners flagged the old version. (#5)
- **Docker image:** it now runs on Node 24. It used Node 20, which no longer receives security updates. better-sqlite3 is upgraded to 13 alongside, because older versions can crash the process on Node 24.19 and later ([nodejs/node#65446](https://github.com/nodejs/node/issues/65446)). (#6)

### Fixed

- **Connecting over HTTP:** Claude couldn't connect over HTTP, because the JSON middleware consumed request bodies before the MCP transport read them. (#5)
- **Workouts:** workouts never synced on Whoop API v2, which renamed the heart-rate zone field to `zone_durations`. Thanks to @nkondratyk93, who proposed the same fix in #2. (#5)
- **Whoop logouts:** parallel token refreshes could log you out of Whoop. They now share one refresh, and a rejected request is retried once. (#5)
- **Stale sessions:** after a redeploy, clients failed with stale session IDs. The server is now stateless. Thanks to @Dealing1191 for raising this in #4. (#5)
- **Changed encryption key:** a changed key crashed the server at startup. Stored tokens that can't be decrypted now read as disconnected. (#5)
- **Architecture diagram:** the diagram in the README was misaligned. Thanks to @sweenzor. (#1)
- **Day labels:** days were labelled by the UTC date a Whoop cycle started. So in timezones east of UTC, every row showed the night before. Days now use your local date, from the timezone Whoop records, and a server running west of UTC no longer shifts them either. An upgraded server re-syncs the last 90 days once to fill in the timezone for older days. (#7)

### Added

- **Tests:** a test suite that drives the server over HTTP, including a full sign-in with the official MCP client. (#5)
- **CI:** type checks, tests on Node 22 and 24, a dependency audit, and a Docker smoke test run on every pull request. (#6)
- **Security policy:** `SECURITY.md`, with private vulnerability reporting. (#6)
- **Workouts tool:** `get_workouts` lists recent workouts with local date and start time, activity, duration, strain, heart rate, time in heart-rate zones 4–5, and calories. Workouts Whoop hasn't scored yet are marked as unscored. (#7)
- **Privacy notice:** `PRIVACY.md` describes what a deployment stores and shares. Link it as your Whoop app's privacy policy. (#7)
- **Other clients:** docs for Claude Code, running the server on your own computer, and `stdio` mode. (#7)

### Changed

- **Bounded paging:** paging through Whoop results stops after 100 pages or on a repeated cursor, and each request times out after 15 seconds. (#5)
- **Syncs:** syncs never overlap, and failed syncs are written to the server log. (#5)
- **Stale data:** tools say when data couldn't be refreshed, instead of silently showing the last sync. (#5)
- **Node version:** Node.js 22 or later is required. (#6)
- **Sign-in log:** each successful sign-in is written to the server log, with the app's name, its client ID, and where it returned. (#6)
- **ChatGPT compatibility:** the server accepts its bare address as the OAuth resource, which ChatGPT may send. (#6)
- **One-time sign-out:** a server that ran `main` before #6 signs its clients out once when it upgrades. (#6)
- **Local development:** `npm run dev` loads `.env`. (#5)
- **Fewer Whoop permissions:** the server no longer asks for `read:profile` or `read:body_measurement`. (#7)

### Removed

- **Unused API calls:** the Whoop profile and body-measurement calls, which nothing used. (#5)

## [1.0.0] - 2025-12-15

Initial release: a remote MCP server with Whoop recovery, sleep, and strain tools, a local SQLite cache, and Railway deployment.

[1.5.1]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.5.1
[1.5.0]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.5.0
[1.4.9]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.9
[1.4.8]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.8
[1.4.7]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.7
[1.4.6]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.6
[1.4.5]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.5
[1.4.4]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.4
[1.4.3]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.3
[1.4.2]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.2
[1.4.1]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.1
[1.4.0]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.4.0
[1.3.1]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.3.1
[1.3.0]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.3.0
[1.2.0]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.2.0
[1.1.3]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.1.3
[1.1.2]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.1.2
[1.1.1]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.1.1
[1.1.0]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.1.0
[1.0.0]: https://github.com/yuridivonis/whoop-mcp-server/releases/tag/v1.0.0
