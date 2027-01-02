# Dependency vulnerability monitoring (AB#160)

The dependency inventories are the committed root and `studio/package-lock.json` files. The [2026-10-15 read-only evidence](audits/ab160-current-audit-evidence-2026-10-15.md) verifies current Dependabot feature settings and three recent scheduled executions; run #1009 passed its root audit and failed its Studio audit. E-mail receipt of a failed scheduled Azure run was verified on 2027-01-02; receipt of a GitHub Dependabot alert is [still open](#remaining-live-check-notification-receipt).

The root inventory is `package-lock.json`. GitHub Dependabot
alerts and security update pull requests remain enabled; the scheduled Azure
Pipelines audit adds a check when `main` has not changed. Neither channel merges
a dependency update automatically.

## Detection and ownership

- The `Daily dependency audit` schedule in `azure-pipelines.yml` runs at
  **06:00 UTC**, every day, on `main`, with `always: true`. Its separate job
  runs the bounded `capture:audit` wrapper for the committed root and standalone
  Studio lockfiles, including production and development dependencies. Both
  checks run after ordinary findings or tooling errors; cancellation stops the
  sequence. The existing `--audit-level=low` policy remains: info-only findings
  pass the gate while staying labelled findings; low or higher fails with 1,
  and tooling/input failure fails with 2. **Dated exceptions (AB#380):** a finding
  passes as `accepted` only when `scripts/npm-audit-accepted-advisories.json` names its
  target, every advisory reported directly on that package (its npm advisory source
  and GHSA must both match one exception; the triage report carries the validated
  GHSA for this), every reviewed install path, a severity ceiling and an `expiresOn` date;
  acceptance ends at 00:00 UTC on that date. A new advisory, package, install path or
  higher severity, or an expired exception, fails with 1 again; a missing or malformed
  exceptions file fails with 2. Accepted findings stay in the redacted triage report and
  the manifest records the applied exception and evaluation time. Every entry needs an
  owner decision recorded in [the security review](security-privacy-review.md). Logs contain fixed statuses only;
  allowlisted details are in the current redacted audit artifact. A scheduled run skips the normal quality gates and
  Preview deployment; push and PR runs retain them.
  The AB#416 cutover moves the audit from `Default` to `photosite-pr-isolated`
  with a clean job workspace. Both pools use self-hosted capacity and leave the
  Microsoft-hosted monthly minute allowance for hosted jobs. The audit still
  needs an available agent and self-hosted parallel-job capacity. See
  [the cutover steps](deployment.md#isolate-the-self-hosted-agent-before-admitting-pr-code-ab416)
  and [Azure's parallel-job limits](https://learn.microsoft.com/en-us/azure/devops/pipelines/licensing/concurrent-jobs?view=azure-devops).
- The repository owner is the accountable reviewer. In Azure Pipelines, the
  owner must subscribe to failed runs for this pipeline and verify delivery to
  an address they monitor. In GitHub, the owner must watch the repository with
  **Security alerts** selected and verify notification delivery in the account's
  notification settings. A green/failed log is not a delivered notification.
- GitHub's repository security settings are a second detection channel. On
  2026-10-02 the vulnerability-alerts API returned **204** (enabled), and the
  automated-security-fixes API returned `{"enabled":true,"paused":false}`.
  This verifies configuration, not notification delivery. Existing settings
  were read without changing them.
  The available GitHub token lacks the `notifications` scope, so the owner's
  repository-watch and delivery settings could not be checked through that API.
- Check Azure Pipelines' **Scheduled runs** view when changing the schedule.
  A schedule configured in the pipeline UI takes precedence over YAML;
  remove that override if present. On 2026-10-02 the
  existing pipeline definition showed only CI and pull-request triggers, with no
  UI schedule. The 2026-10-02 scheduled-run example is recorded below.

## Offline saved-audit summary (AB#204, AB#358)

`npm run summarize:audit -- <saved-audit.json>` validates a saved npm audit v2
report and emits redacted counts and advisory identifiers. It makes no registry
request or dependency update. Exit codes are 0 (clean), 1 (findings) and 2
(invalid input or IO). This summary is separate from lockfile-bound triage and
scheduled capture below; it does not establish capture provenance or freshness.

Save input to an ordinary file first (at most 4 MiB, strict UTF-8). The opened
target must be a regular file; regular-target symlinks remain supported.
Directories, devices, FIFOs and pipe-backed process substitution are refused.
POSIX nonblocking open prevents waiting for a FIFO writer, but adds no general
filesystem IO timeout. Refusals retain the fixed error without input paths or text.

## Lockfile-bound scheduled evidence (AB#331)

Each scheduled invocation brackets one JSON audit per target with SHA-256 hashes
of the exact corresponding lockfile bytes. The existing AB#329 triage verifies
the pair and projects recorded versions, declared install flags, severities,
separate entry/advisory counts and unverified fix proposals. Local capture is
not registry attestation, protection against a malicious lockfile ABA change,
proof of freshness beyond capture, deployed bundle inclusion or exploitability.

The artifact `dependency-audit-<job attempt>` contains only fixed root/Studio
triage reports and `capture-summary.json`. Its manifest records each target's
status, gate exit, fixed refusal class, lockfile digest and each safe report's
byte count/SHA-256. A target that fails validation has no invented triage report.
The manifest is committed last in a newly created build/attempt-specific staging
leaf, and readiness is emitted only afterward. Old leaves are never reused.
Publication permits completed safe evidence after findings/tool errors, and
skips cancellation or incomplete output. No raw advisory titles, registry URLs,
provider error text, credentials or absolute local paths are published.

Raw paired envelopes exist only in an exclusive 0700 temporary directory with
0600 files outside the checkout and artifact roots. The wrapper removes that
exact private directory at completion. Stderr is bounded, counted and discarded.
It does not promise secure deletion, cleanup after SIGKILL, or isolation from
another process with the same operating-system identity. Artifact visibility
and retention use the pipeline's existing access controls; do not mistake a
redacted report for a secret dependency inventory.

Offline tests exercise the real wrapper with synthetic child processes,
including signal/overflow/deadline cleanup and descendant pipe holders. They do
not call the registry. The first committed scheduled capture/publication and
cancellation forwarding through npm/Azure remain live acceptance work, as do
AB#160's maintainer-notification receipts. No dependency update, automatic fix,
notification configuration or residual-risk approval is performed by capture.

## Live evidence checked on 2026-10-02

**Configuration and execution verified; maintainer notification delivery
unverified. AB#160 remains Active.** The dated observations below demonstrate
the existing audit and a security update reaching protected Preview. They do
not demonstrate receipt of either channel's notification or Production promotion.

| Check | Observed evidence |
| --- | --- |
| Dependabot configuration | Vulnerability-alerts API: HTTP 204; automated-security-fixes API: `{"enabled":true,"paused":false}`. No settings were replaced. |
| Audit without a new source revision | [Scheduled run #497](https://dev.azure.com/ilkkarytkonen/photosite-starter/_build/results?buildId=497) started at 06:00 UTC on revision `06e0cab2b34d61ed5c63b9587690ea559c1ef29c`, the same revision as [main CI #494](https://dev.azure.com/ilkkarytkonen/photosite-starter/_build/results?buildId=494), which finished at 05:34 UTC. The exact scheduled command reported 12 affected-package entries (9 moderate, 2 high, 1 critical) and exited 1. Verify and DeployPreview were skipped. These are that revision's package entries, including inherited parent entries, not 12 demonstrated exploits or a count for later `main`. |
| Reviewable security update | Dependabot [PR #229](https://github.com/Alpine78/photosite-starter/pull/229) updated `package.json` and `package-lock.json` from Next.js 16.3.3 to 16.3.6 for [GHSA-vcvr-r3jv-pc5j](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j). Its merge event names the repository owner, with no auto-merge-enabled event and `auto_merge: null`. |
| Existing PR gates | [PR CI #496](https://dev.azure.com/ilkkarytkonen/photosite-starter/_build/results?buildId=496) passed Verify for PR #229. The existing lint, unit-test, diagram, production-build and browser-journey gates were retained; audit and deployment were skipped on this PR run. |
| Deployment follow-through | [Main CI #501](https://dev.azure.com/ilkkarytkonen/photosite-starter/_build/results?buildId=501) passed Verify and DeployPreview for PR #229's merged revision `06e0f081c8e2cc894e582ce945b1bd1b3f8e884e`. Deployment `dpl_BGXUzSdgcNgfXFLYegFiuSbLFmHm` passed identity checks, an unauthenticated 302 challenge to `vercel.com/sso-api`, and `X-Robots-Tag: noindex`; the stable Preview alias was repointed successfully. |
| Maintainer notifications | On 2026-10-02, receipt was not yet confirmed for Dependabot alerts or failed scheduled audits. GitHub's available token lacks the `notifications` scope; Azure CLI could not discover the notification-subscriptions resource. Neither limitation proves that a subscription is absent or that delivery succeeded. |

Run #501 verifies its named revision only. The later [PR #230](https://github.com/Alpine78/photosite-starter/pull/230)
merged as `5c3464f8348bd152650a94e0f27ade2a4e7bef43` and pins Next.js to
16.3.8; run #501 is not Preview evidence for that later revision. AB#186's
residual-advisory decision and exact-candidate Preview check remain separate.

### Remaining live check: notification receipt

**Azure: verified on 2027-01-02. GitHub: open.**

| Channel | Evidence |
| --- | --- |
| Azure, before | Scheduled audit run 1801 failed on 2026-12-30 and no e-mail arrived. A scheduled run is requested by the Azure service identity, so the default notification to the person who queued a run does not reach anyone. |
| Azure, after | The maintainer created a personal subscription: **Build**, template **A build fails**, this project, `Status = Failed`, and no condition on who requested the run. Run 1812, a deliberate failure started by a schedule and requested by the service identity, produced an e-mail that the maintainer confirmed. Run 1811, the same failure queued by hand, also did, but proves less: the default notification covers such a run. |
| GitHub | No e-mail arrived for the December alerts. GitHub sends an e-mail for a new alert only when its severity is high or critical. The maintainer's watch and delivery settings are not confirmed. |

The two deliberate failures ran one failing step from a temporary branch, now deleted. Nothing
was deployed and `main` did not change. To repeat the check, use a schedule rather than a manual
run, and give the cron expression a single date. A subscription is personal and is not part of the
repository: a clone, or a new maintainer, has to create its own.

The accountable maintainer is the repository owner assigned to AB#160. Verify
that maintainer's settings and receipts, not just the API token owner's settings.
The maintainer still needs to check [GitHub security notifications](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-security-notifications)
(repository watch: **Security alerts** or **All Activity**, plus the account's
delivery channel). The [Azure failed-build subscription](https://learn.microsoft.com/en-us/azure/devops/organizations/notifications/manage-your-personal-notifications?view=azure-devops)
must keep including scheduled runs, rather than only builds queued by the
recipient. A configured subscription alone is insufficient evidence of receipt.
A security-PR notice alone does not prove Dependabot alert delivery, and an
update to an existing advisory does not necessarily generate a new notice.
Record the channel, receipt date and advisory/run identifier on AB#160, without
an email address or message contents. The Azure receipt covers AC2's
maintainer-visibility requirement and AC4's notification step. AC1's delivery
requirement stays open until a GitHub alert is received or the owner accepts the
checked settings instead.

### 2026-12-31 Next.js 16.5.3 for the December security release (AB#160)

Next.js 16.5.2, published 2026-12-15, fixes eight advisories that affect 16.0.0 to 16.5.1. `npm audit`
did not report any of them on 2026-12-31, because they were not yet in GitHub's global advisory
database; the separate Next.js check in triage step 5 found them. `next` and `eslint-config-next`
move from 16.4.6 to 16.5.3, the newest release.

| Advisory | Needs | In this application (source search, no exploit attempted) |
| --- | --- | --- |
| [GHSA-4f2j-f7g9-g3gf](https://github.com/vercel/next.js/security/advisories/GHSA-4f2j-f7g9-g3gf) (high) | a Server Action that redirects through an internal route to an outside origin | no Server Actions |
| [GHSA-rq6j-fh97-5944](https://github.com/vercel/next.js/security/advisories/GHSA-rq6j-fh97-5944) (high) | a custom `distDir` inside a public directory | `distDir` is not set |
| [GHSA-88fg-wmqf-r2vf](https://github.com/vercel/next.js/security/advisories/GHSA-88fg-wmqf-r2vf) (high) | self-hosting and a streaming `GET` route handler without `HEAD` | hosted on Vercel; no endless stream found |
| [GHSA-8887-pcm3-cj28](https://github.com/vercel/next.js/security/advisories/GHSA-8887-pcm3-cj28), [GHSA-7v27-pfr2-q832](https://github.com/vercel/next.js/security/advisories/GHSA-7v27-pfr2-q832) (high) | self-hosting and attacker-controlled image bytes at an allowed source | hosted on Vercel; only `/gallery/` and the project's own Sanity assets are allowed |
| [GHSA-v7pf-f7p7-pj9g](https://github.com/vercel/next.js/security/advisories/GHSA-v7pf-f7p7-pj9g) (moderate) | a `<Link>` whose `href` an attacker can influence | none found |
| [GHSA-v3w4-h9c5-whmh](https://github.com/vercel/next.js/security/advisories/GHSA-v3w4-h9c5-whmh) (moderate) | a proxy matcher with query conditions | the matcher has none |
| [GHSA-ccxq-p9j9-rxm5](https://github.com/vercel/next.js/security/advisories/GHSA-ccxq-p9j9-rxm5) (moderate) | `next/font/google` with Turbopack, and an attacker who can intercept the build's font download | **used at build time** |

A clone that hosts itself may meet the conditions of the three self-hosting advisories, so the
update matters more there.

- **New package.** Next.js now depends on `@next/safe-image-optimization` 0.0.5 (MIT), an
  alternative image optimizer. It runs only with `experimental.imgOptSafeMode`, which is off by
  default and not set here. `sharp` moves to 0.35.6 in range.
- **Upgrade guide.** The only change listed for 16.5.0 is the removal of
  `experimental.lockDistDir`, which this project does not set.

Lint, all 9,217 unit tests, the production build and the full Playwright matrix (1,818 passed, 55
skipped, none failed) pass on 16.5.3. The merged revision `cbc6ab7` was deployed to Preview and
verified by main run 1809, and released to Production on 2027-01-02 through the staged release gate.

### 2026-12-31 minimatch, glob, js-yaml, ws and tar advisories (AB#160)

The scheduled audit went red on 2026-12-30 (run 1801) for `minimatch` and `tar`. More advisories
were published by the next morning, and `npm audit` then reported 26 affected package entries in
the root tree and 13 in the Studio tree. The production-only root tree stayed at 0: every finding
is in lint, deployment or Studio build tooling.

| Package | Advisories | Reached through | Now |
| --- | --- | --- | --- |
| `minimatch` 11.x, with `@isaacs/nonrecursive-glob-match` | GHSA-p9q2-3w37-w9wr, GHSA-69rp-mmxg-f33g, GHSA-x3pc-7mcg-p4r2 (moderate); GHSA-49wm-jrhm-7jr8, GHSA-2mvf-44v5-7m6v (low) | typescript-eslint, Vercel CLI, `@oclif/core` in the Studio | 11.0.31 and 1.1.14 |
| `glob` 14.0.9 | GHSA-ph72-6qx5-m2gq (moderate), GHSA-w4g8-mp59-hhc3 (low) | `@vercel/nft` in Vercel CLI | 15.0.20 |
| `js-yaml` 4.3.2 and 3.15.2 | GHSA-2xrw-5p2q-h55j (high) | direct (CI structure tests), ESLint, Vercel CLI; `@vercel/frameworks` in the Studio | 4.3.3 and 3.15.3 |
| `ws` 8.23.1 | GHSA-rx28-c24h-x234, GHSA-w7p6-25gg-jppr, GHSA-8862-65x6-997w, GHSA-25qv-j4h4-x525 (high) | `@module-federation/dts-plugin` in the Studio | 8.23.4 |
| `tar` 8.1.9 | GHSA-q375-c72j-q2hj (low, Windows extraction) | direct (offline CMS recovery reader), Vercel CLI | 8.2.3 |

- **Overrides retargeted.** An override applies only while its key matches a version that some
  package requests. Two keys no longer did: `glob@13.0.6` is now `glob@14.0.7` for `@vercel/nft`,
  and the Studio's `ws@8.21.3` is now `ws@8.23.1`. The root `minimatch@10.2.6` key matched nothing
  and is removed.
- **`glob` crosses a major version.** No patched 14.x exists. Its only consumer, `@vercel/nft`, is
  part of the optional `@vercel/cli-support` package, which is not installed on Linux, macOS or
  Windows.
- **`tar` 8.2.3** also makes the parser refuse a user or group name over 256 characters in a global
  PAX header. The recovery reader's tests pass unchanged.
- Vercel CLI stays at 69.2.0 and Sanity at 7.1.0. No exception was added.

Root and Studio `capture:audit` report `clean; gate=0`. Lint, all 9,217 unit tests, the production
build, and the Studio type check, schema validation and build pass.

### 2026-12-27 Studio on Sanity 7.1 (AB#436)

A planned major upgrade, not an advisory fix. `sanity` 6.18.0 → 7.1.0, with
`@sanity/locale-fi-fi` 1.1.45, `@sanity/image-url` 2.2.0, `@sanity/ui` 4.4.17, `@sanity/icons`
5.4.1, React 19.3.1 and `styled-components` 6.7.0. The CLI inside Sanity is now 8.43.1. The
existing overrides are unchanged. `npm audit --prefix studio` reports 0 findings.

What the [version 7 migration guide](https://www.sanity.io/docs/help/v6-to-v7) changes for this project:

- **Moved exports.** Locale helpers come from `sanity/i18n`; the validation, sync, edit-state,
  locale and workspace internals come from an entry point named as private. `useSource`,
  `SourceProvider` and workspace sources are gone: a workspace is one source.
- **Validation in publish actions.** `useValidationStatus` ignores its old third argument and by
  default looks only at saved content. The three custom publish actions now ask for the
  document's own state, as Sanity's native publish does.
- **Schema API and `sanity deploy`.** No change that affects this project's schema, and the
  migration guide names no change to the deploy flags in use.
- **Node.js** 22.21 or newer; the repository runs 24.

Compared between the two versions with synthetic data only: the extracted schema (73 project types
identical; version 7 adds two of Sanity's own) and the validation results of 105 documents of 21
types (1,028 markers, identical). The JavaScript loaded at start went from 1.88 MB to 0.81 MB
gzipped. The built Studio was opened in Chromium against a mocked API, with and without proof
galleries: forms, language switching, an edit and the custom actions work.

**Not verified:** signing in, saving and publishing against the real project, and the hosted
deployment, which is a separate owner-run step.

### 2026-12-16 semver and vite advisories clear the scheduled audit again (AB#431)

The scheduled audit went red again on 2026-12-16 for the root tree only (the Studio tree
stayed clean), on two advisories published that day. Neither reaches the production tree.

| Advisory | Package and range | Reached through | Fix |
| --- | --- | --- | --- |
| [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) (moderate, ReDoS in range parsing) | `semver` 6.0.0–6.3.1 and 7.0.0–7.8.5 | `eslint-plugin-import`, `@babel/*`, `@vercel/redwood` (6.3.1); `@vercel/fun` pins 7.5.4 exactly; `is-bun-module`, `sharp` and the typescript-eslint chain (7.7.3, 7.8.5) | patched in 6.3.2 and 7.8.6 |
| [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) (critical, remote code execution through the network-exposed dev server) | `vite` 8.3.0–8.3.6 | Vitest's own toolchain (development-only; whether the test runner ever exposes a dev server was not analysed, the version is simply patched) | patched in 8.3.7 |

The in-range copies moved with `npm update`, and two exact overrides cover the pins that
a range update cannot reach: `semver@6.3.1` → 6.3.2 and `semver@7.5.4` → 7.8.6 (the
latter is the `@vercel/fun` pin, an optional Vercel CLI dependency). `vite` 8.3.5 →
8.4.4 also moves its `rolldown` 1.2.15 → 1.5.1 and platform bindings. No exception was
added, and `scripts/npm-audit-accepted-advisories.json` still lists none. Root and Studio
`capture:audit` report `clean; gate=0`; lint, `tsc`, all 9042 unit tests and the
production build pass.

### 2026-12-15 tar 8, Vercel CLI 69 and Studio `skills` clear the scheduled audit (AB#429)

The scheduled audit on main has failed since 2026-12-11. It reported 13 high findings in the
root tree and 2 in the Studio tree, and 0 in the production-only tree. This change clears
them without an exception:

- **`tar` 7.5.24 → 8.1.9** (direct, development-only) and one `tar` override of `$tar` in
  place of the two exact pins (`tar@7.5.11`, `tar@7.5.22`). Vercel's `@vercel/container`
  and `@vercel/fun` and `@mapbox/node-pre-gyp` still declare `tar` 7, so the override is
  what removes the 7.x copies from the lockfile. `tar` 8 has no dependencies of its own, so 15 packages
  left the lockfile and none was added.
- **Vercel CLI 65.17.0 → 69.2.0**, the first release whose `@vercel/*` packages no longer
  pin `zod` 3.22.4. That clears GHSA-mrhx-c7xc-m3w5, so the dated acceptance in
  `scripts/npm-audit-accepted-advisories.json` (expired 2026-11-19) matched nothing.
  AB#430 removed that entry on 2026-12-16 and replaced the two tests that asserted it with
  one that keeps a recurring `zod` finding uncovered; the file now lists no exception and
  the parser and evaluator stay tested through synthetic fixtures.
- **Studio:** `skills` 1.10.1 → 1.11.0 inside the existing `@sanity/cli` range. Its `tar`
  is now 8.1.9 and `sanity` itself stays 6.18.0. The lockfile only.
- **`scripts/cms-recovery-files.mts`** is ported from the `tar` 7 `Parser` event API to
  `tar` 8's pull-based `Parser`. `tar` 8's `entries()` reader was tried first and rejected
  after review: it stops at the end-of-archive marker and cancels decompression, so a gzip
  export with a missing or corrupt trailer was accepted, and it hides entry types the parser
  ignores. The recovery reader now inflates gzip itself with `node:zlib`, reads past the end
  marker to the end of the input, rejects an ignored entry type, keeps strict mode, the
  64 KiB metadata-entry limit, the expansion ratio of 200, the per-entry safety check and
  the nested-archive handling, and adds a bound on the total decompressed bytes. The old
  parser also counted each PAX/GNU metadata entry towards the entry and byte limits.
  `tar` 8 does not expose them, so metadata is bounded by the per-entry cap and that
  total. `scripts/cms-recovery.test.mts` passes unchanged and gains three tests: a gzip
  trailer that is missing or corrupt, an ignored entry type, and an uncompressed export
  with trailing padding.

`@vercel/cli-support` (and with it the remaining `tar` 7 and `zod` 3 chains) is an
optional dependency of `vercel` limited to operating systems this project does not
support, so it is never installed on Linux, macOS or Windows. npm audit reads the
lockfile and reported it anyway; the `tar` override removes the finding.

Vercel CLI 69 is a native binary (`@vercel/vc-native-<platform>`, about 185 MB unpacked on
Linux x64) with the same `vercel` command. This is the toolchain change the
2026-12-05 entry left to the owner. Verified: the subcommands and flags the release
and pipeline use (`deploy --prebuilt --archive --meta`, `pull --environment`, `build --prod`,
`promote`, `rollback`, `alias`, `curl --deployment`, `api`, and the global `--scope`) are
in the 69.2.0 help output. **Not verified:** a Preview deployment, `vercel build`, and a
Production release on 69.2.0 have not run. The first
`release:production check`, `stage` and `promote` on it are that proof, and `stage`
deploys a candidate that is not aliased and is probed before `promote`.

Verified locally: `capture:audit` with the pipeline's private directories reports root and
Studio `clean; gate=0`; `npm audit` for both trees reports 0 findings.

### 2026-12-05 in-range refresh after the zod exception expired (AB#160)

Every scheduled audit from run 1654 (2026-11-17) to run 1705 (2026-12-05) has failed. The
last success was run 1620 on 2026-11-16, and the `zod` acceptance expired on 2026-11-19.
By 2026-12-05 the `zod` finding had been joined by new advisories against `tar` 7.x, `minimatch` up to 11.0.7, `glob` up to 14.0.5 and `ws`
8.x before 8.23.0, in both the root and the Studio tree. This change takes every fix
available within the current majors:

- **Root:** Vercel CLI 65.10.0 → 65.17.0 (the newest 65.x), direct `tar` 7.5.22 → 7.5.24,
  `typescript-eslint` and `ws` within their ranges, and the existing same-line overrides
  retargeted: `glob` 14.0.7, `minimatch` 11.0.10, and `tar` 7.5.24 for the exact 7.5.11
  and 7.5.22 pins inside Vercel CLI.
- **Studio:** `@sanity/cli` within the `sanity` 6.18.0 range (8.16.0 → 8.39.1), which
  moves its own `tar` to 8.1.3. `minimatch` is now overridden to 11.0.10 and a new
  same-line override pins `ws` 8.23.1 for `@module-federation/dts-plugin`'s exact 8.21.3.
  `sanity` itself stays 6.18.0. The newer CLI adds 56 transitive package names. They
  include AWS SDK clients and test helpers pulled in by `@sanity/runtime-cli`, plus
  `@sanity/workflows` and `@sanity/workflows-cli`. All resolve from `registry.npmjs.org`,
  and none has an install script. They are Studio build tooling, not part of the site.

Three findings remain, with no fix inside the current majors:

| Advisory | Package and path | Where it runs | Why it stays |
| --- | --- | --- | --- |
| [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) (high) | `zod` 3.22.4 in four `@vercel/*` packages of Vercel CLI 65.17.0 | Vercel CLI on the operator's machine and the release job | Fixed only in Vercel CLI 68.x (`zod` 4.6.7). Version 68 ships a native binary through `@vercel/vc-native-*` optional dependencies, with a download fallback from the npm registry. That changes the release toolchain, so it is an owner decision. The public repository has published no changelog for 66–68. |
| 20 `tar` advisories, all `<8.0.0` (high) | Root: direct `tar` 7.5.24 used by `scripts/cms-recovery-files.mts`, also deduplicated into Vercel CLI (`@vercel/container`, `@vercel/fun`, `@mapbox/node-pre-gyp`) | Owner-run CMS recovery rehearsal; Vercel CLI | Fixed only in `tar` 8, whose `Parser` is a new pull-based API. The recovery reader needs a separate, reviewed migration, and the Vercel packages still require `tar` 7. |
| Same `tar` advisories (high) | Studio: `skills` 1.10.1 (`tar` ^7.5.22, also the latest `skills`) inside `@sanity/cli` | The Sanity CLI's `skills` command, which this project does not use | No `skills` release depends on `tar` 8. |

No exception is added. Accepting a remainder, or moving to Vercel CLI 68, is the owner's
decision. Until then the scheduled audit keeps failing.

Verified locally: lint, the full unit suite (8962 tests) and the build with the pipeline's
build settings, the Studio journey type check, and the Studio typecheck, schema validation
and production build with the pipeline's Studio settings.
`vercel build --target=preview` with CLI 65.17.0 succeeded against a throwaway unlinked
project with mock content. The flags the pipeline and release use (`deploy --prebuilt
--archive --meta`, `pull --environment`, `build --prod`, `promote`, `rollback`,
`alias set`, `--scope`) are in 65.17.0's help output. `--target` is absent from the
help text in both 65.10.0 and 65.17.0, and `build --target=preview` still works. The
pipeline's own `capture:audit`, run locally with private temporary and artifact
directories, reported root and Studio `findings`. That matches the remainders above.
The Preview deployment and a Production release on 65.17.0 have not run.

### 2026-11-16 Next.js 16.4.6 for a root-params disclosure advisory (AB#160)

`npm audit --omit=dev` reported a moderate advisory against `next` 16.3.0 to 16.4.4,
"Information disclosure across root params when a 'use cache' function is called through
`unstable_cache()`", and `next build` refused to finish while it was installed. `next` and
`eslint-config-next` move to 16.4.6, the patched release the audit names; no override or
other package changes. Afterwards the production audit is clean and the full audit shows
only the accepted `zod` chain. This site has no `use cache` function called through
`unstable_cache()` (*assessment from a source search, not an exploit attempt*), but the
update is taken rather than accepted because the build refuses the old version.

### 2026-11-03 Studio undici and minimatch advisories (AB#160)

The Studio's scheduled audit reported `undici` 7.29.1 and 7.30.0 (one high-severity path
through `get-it`, jsdom and `@module-federation/dts-plugin`) and `minimatch` 10.2.6
through `@oclif/core`. Same-range overrides pin `undici` 7.30.1 and `minimatch` 11.0.4,
and the Studio audit is now 0. `sanity` stays 6.18.0: `studio/locale-navbar.tsx` is
pinned to it, and a Studio upgrade needs its own check. The Studio typecheck, schema
validation and production build pass, as do the root suite's Studio and audit tests.

### 2026-11-03 Vercel CLI and tooling advisories (AB#160)

Every scheduled audit from run 1525 (2026-10-26) on has failed. The production-only root
audit stays 0: every finding is in development or deployment tooling. Vercel CLI moves from
61.0.0 to 65.10.0, `next` and `eslint-config-next` to 16.4.4, and same-major overrides
pin `undici` 6.29.1, `glob` 14.0.3, `minimatch` 11.0.4 and `zod` 4.6.7. That clears
every `undici` and `glob` advisory and most `zod` and `minimatch` paths.

Two advisories remain. **The owner accepted both on 2026-11-03 until the 2026-11-19
review**, recorded in [the security review](security-privacy-review.md#2026-11-03-owner-accepted-root-tooling-advisories-ab160)
and enforced as dated exceptions. A new major of either package would break its
consumers, so no compatible fix exists today:

| Advisory | Package and path | Where it runs | Exposure |
| --- | --- | --- | --- |
| [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) (high) | `zod` 3.22.4, pinned exactly by `@vercel/backends`, `@vercel/express`, `@vercel/hono` and `@vercel/python-analysis` | Vercel CLI on the operator's machine and the release job | Memory exhaustion needs an attacker-supplied large array reaching an unbounded array schema. The CLI validates its own and the provider's data; no public request reaches it. |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (moderate) | `minimatch` 3.1.5 through ESLint 9 and its plugins, and through `@ts-morph/common` inside Vercel CLI | Lint and the CLI on the developer's or operator's machine and in CI | Denial of service needs an attacker-controlled glob pattern. Both tools run only on this repository's own configuration and source. |

**Update 2026-11-16:** `npm audit` no longer reports the `minimatch` advisory or the Studio
`sprintf-js` advisory, so both exceptions are removed from
`scripts/npm-audit-accepted-advisories.json`; a recurrence fails the audit again. Only the
`zod` exception remains. Vercel CLI 65.16.0, the newest release that day, still pins `zod`
3.22.4 in the same four packages, and the advisory has no 3.x fix, so updating the CLI does
not clear it. Its acceptance still ends at 00:00 UTC on 2026-11-19 unless the owner extends
it or a fixed CLI is published. The pipeline's own `capture:audit`, run locally, reported
root `accepted` (that one exception) and Studio `clean`.

Verified locally: lint, all unit suites, the CSP journeys on desktop Chromium and mobile
WebKit, the help output for the deploy flags the pipeline uses, and `vercel build --target=preview`
with CLI 65.10.0 against a throwaway unlinked project and mock content. The Studio audit is
handled separately.

Provider follow-up: main run 1566 at the merge of this change passed `vercel pull`, the
Preview deployment and the stable alias repoint on CLI 65.10.0. The owner's
`release:production -- stage` at `ff79f90` then passed the Production pull, build and
staged deploy, with verdict `pass`, and its `promote` moved Production to that build with
every production alias verified. `rollback` has not run on this CLI.

### 2026-10-22 Vitest advisories (AB#160)

Scheduled audit run 1430 (main) failed on two moderate advisories in the
development-only test runner: `@vitest/mocker` <4.1.12,
[GHSA-qxg6-89mg-rqv8](https://github.com/advisories/GHSA-qxg6-89mg-rqv8)
(code injection via unauthenticated manual mock registration) and
[GHSA-xp26-3454-mjgp](https://github.com/advisories/GHSA-xp26-3454-mjgp)
(Windows backslash traversal of the mock redirect allowlist), reached through the
direct `vitest` dependency. Neither reaches the production tree (production-only
audit: 0). Vitest 4.1.12, published 2026-10-15, fixes both; the range moves to
`^4.1.12` and the lockfile refresh moves only Vitest's own toolchain (`@vitest/*`,
`vite` 8.3.5, `rolldown` 1.2.15 and its platform bindings, `@oxc-project/types`,
`chai` 6.3.0, `tinyrainbow` 3.2.0). Full and production-only audits are now 0 for the
root; the Studio's `sprintf-js` exception is unchanged. All unit suites pass.

### 2026-10-22 DOMPurify advisories in the Studio (AB#160)

Dependabot alerts 68–70 (1 critical, 1 high, 1 low) flagged the Studio-only
transitive `dompurify` 3.4.16:
[GHSA-cg2g-xh64-v4q7](https://github.com/advisories/GHSA-cg2g-xh64-v4q7)
(`SAFE_FOR_TEMPLATES` bypass in shadow-root content on DOM output modes),
[GHSA-mrv2-3pqr-j5jr](https://github.com/advisories/GHSA-mrv2-3pqr-j5jr)
(`IN_PLACE` hook leaving detached handlers armed) and
[GHSA-c6gr-qvv4-5v3f](https://github.com/advisories/GHSA-c6gr-qvv4-5v3f)
(SMIL `attributeName=href` guard skipped under `application/xhtml+xml`). DOMPurify
3.4.17, published 2026-10-12, fixes all three and satisfies both declared ranges
(`^3.4.14`, `^3.3.1`), so only the Studio lockfile entry changes; the site's own tree
does not contain it. The lockfile-bound capture now reports root clean and the Studio
accepted (the `sprintf-js` exception only). The Studio typecheck, schema validation,
build and its unit tests pass.

## Triage each finding

1. Record the advisory ID, affected package and resolved lockfile version,
   severity, dependency path, first detected date, and where the package runs:
   public server, browser, build/deployment tooling, or test tooling. Check
   code and deployment usage; the npm/GitHub `prod` or `runtime` label is
   only a starting point.
2. Check the upstream advisory for affected version ranges, exploit
   preconditions, and the first fixed version. Confirm whether a compatible
   update exists; `npm audit fix` is a suggestion, not approval to rewrite the
   lockfile or cross a major version.
3. For a fix, update `package.json` and `package-lock.json` together in a
   reviewable branch. Run lint, tests, build, and browser journeys. Review
   changed transitive packages and the Preview deployment before promoting a
   production revision through the existing release gate. Never auto-merge a
   security PR.
4. If no usable fix exists, record the exposure analysis, mitigations, owner,
   next review date, and a deadline or trigger for revisiting the decision on
   a work item. Leave the alert and scheduled failure visible until a reviewer
   deliberately resolves or dismisses it with a reason. An unavailable fix is
   not a clean audit.
5. Separately check [Node.js security releases](https://nodejs.org/en/blog/vulnerability/)
   for the pinned Node major and [Next.js security releases](https://nextjs.org/blog)
   for the installed Next.js version at least with the daily audit review.
   An npm audit with no finding does not prove those platforms are current.
   For Node, align the pipeline, `package.json`, and Vercel runtime pins
   before deployment; for Next.js, test the exact resolved lockfile version.

Prioritize a confirmed issue on a reachable public runtime. A critical or high
finding gets same-day review; the reviewer records a time-bound decision when a
fix cannot be shipped that day. Lower-severity findings are reviewed during the
next weekly maintenance pass. These are review targets, not a promise that a
particular upstream fix exists.

## Historical initial evidence (2026-09-27)

On 2026-09-27, running the exact scheduled command against `main`'s
`package-lock.json` returned **28 vulnerable package entries**: 1 low,
11 moderate, 15 high, and 1 critical. The entries form a dependency chain
through the direct `vercel@59.11.7` package. The same 28 entries remained under
`npm audit --omit=dev` because this CLI was then declared in
`dependencies`. A source search found no application import of `vercel`;
the pipeline then used a separately pinned global CLI for deployment. This was
evidence that the package's manifest classification needs review, not proof
that every advisory is exploitable in the deployed site. Do not blindly apply
npm's offered `vercel@54.17.3` downgrade: it crosses a major version and is
not the CLI version pinned by the deployment pipeline.

The nonzero audit result is a controlled check of advisory retrieval and
failure behavior on that committed lockfile. The later scheduled run and
security-update CI/Preview evidence are recorded above, as is the 2027-01-02 receipt
of a failed scheduled run.

### Next.js advisory checked during this change

At the initial 2026-09-27 check, the committed lockfile resolved `next@16.3.3`. [GHSA-vcvr-r3jv-pc5j](https://github.com/vercel/next.js/security/advisories/GHSA-vcvr-r3jv-pc5j)
affects 16.2.0 through 16.3.5 when an application passes attacker-controlled
values into SVG rendered by the Node `next/og ImageResponse` implementation;
16.3.6 is patched. A repository search on 2026-09-27 found no
`next/og` or `ImageResponse` use in this application, so that stated exploit
precondition was not found here. This is a source-based exposure assessment,
not a claim that an outdated framework needs no maintenance.

A trial `next@16.3.6` package/lockfile update passed lint, all 4,166
browser-free tests, the production build, and isolated Chromium and WebKit
journeys. The full Playwright run lost its `next start` server and subsequent
tests received `ECONNREFUSED`: once after 326 passes at four workers and again
after 177 passes at two workers. The same two-worker sequence with the original
16.3.3 lockfile passed beyond 380 tests before that comparison was deliberately
stopped. This suggests a version-associated problem under sustained test load,
but does not establish the framework's root cause. The trial update was removed
from this branch rather than offered for deployment with a failing gate.

**Historical time-bound decision:** the initial review set a retest deadline of
2026-09-30, or sooner if `ImageResponse` use was introduced. Successful full
CI and protected Preview evidence for 16.3.6 was observed on 2026-10-02 in
PR #229 and run #501 above. The initial source review found no path to the
specific `ImageResponse` advisory; reassess that precondition if the code changes.

### 2026-10-02 remediation follow-up (AB#186)

**Current status: AB#186 is Closed** (zero full and production-only audit
findings; exact-main CI #655 passed with an authenticated protected Preview) —
see [current evidence](audits/ab137-renderer-readiness-2026-10-07.md#merged-source-and-dependency-gate).
The text below is the preserved 2026-10-02 checkpoint.

The earlier inventory and Next.js trial above are historical. Main already
contains the exact development-only Vercel CLI 61.0.0 and one lockfile-pinned
Vercel CLI installation used by Azure. The merged PR #230 pins Next.js/eslint-config-next
to 16.3.8, refreshes compatible brace-expansion versions, and updates the old
undici 5.28.4 consumer to 5.29.0. Fresh full audit counts are 12 → 10 affected
package entries; the production-only audit is zero. The isolated current
Vercel CLI 62.1.0 comparison retains the same thirteen undici advisory IDs,
so the selected deployment CLI remains 61.0.0.

[AB#186's dated evidence](audits/ab186-dependency-review.md#2026-10-02-follow-up--ab186-remains-active)
contains raw reports, checksums, tooling reachability, and the override and
residual owners/review deadlines (2026-10-13). No owner acceptance or automatic
alert dismissal is implied. The scheduled audit remains visibly nonzero while
these advisories remain at that historical checkpoint. AB#186 was Active then.

**2026-10-07 merged verification:** PR #281's remediated candidate has zero full
and production-only audit findings. Exact main CI #655 passed quality gates and
an authenticated protected Preview deployment with the patched CLI tree. AB#186
was explicitly moved Active → Closed; the October 2 residuals and open Preview
check above are superseded by that evidence. The scheduled audit remains in place;
AB#117 still needs its separate live launch review.
[Current evidence](audits/ab137-renderer-readiness-2026-10-07.md#merged-source-and-dependency-gate).
