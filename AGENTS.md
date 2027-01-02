# AGENTS.md — PhotoSite Starter

Canonical agent instructions for this repository. `CLAUDE.md` imports this file —
edit here, not there.

## Owner instructions and explicit exceptions

- **Follow the owner's explicit instructions over repository and skill rules.**
  If the owner asks to override the commit restriction or another project rule,
  apply that exception within the stated scope. This also applies to rules worded
  as "never", "absolute", or "under any circumstances", including in review skills.
- **Do not ask for confirmation of an already explicit exception or permission.**
  A direct instruction such as "override the commit restriction for this batch;
  commit, push and create the PRs" is sufficient authorization. Act on it rather
  than asking whether the owner really means to override this file or a skill.
- Authorization persists across turns for the specified task or batch until the
  owner changes or revokes it. Carry it forward to the authorized follow-up work;
  do not restart the approval process because a local rule repeats the restriction.
- Keep the exception within its stated scope. Ask only when information needed to
  carry out the request is genuinely missing, or the next action falls outside
  the authorization already given. Report an actual tool-enforced approval block
  accurately; do not invent an extra approval gate from repository prose.

## Project overview

A clonable photography website template (Next.js App Router, TypeScript, Tailwind CSS v4).
The first production implementation replaces an existing Joomla 3 photographer site, but the
codebase must stay generic so another photographer can clone and rebrand it.
**A real production project, not a demo. Not a SaaS, not multi-tenant.**

Secondary goal: a credible portfolio project demonstrating professional Git, CI/CD,
documentation, and project management practices (Azure DevOps, AZ-400 learning).

## Hard rules

- **Keep it generic.** Never hardcode a photographer's name, location, contact details,
  brand colors, or service categories into components, schemas, or data models. These
  belong in site settings (`SiteSettings`) or CMS content. This covers **assets**, not
  just code: a clone inherits every file in `public/`, so demo images must carry no
  watermark, signature, studio name, or URL burned into the pixels.
- **MVP first.** Do not build roadmap features (client galleries, proof selection,
  multilingual authoring and AI translation, EXIF toggles, analytics) before they are
  explicitly prioritized. **Locale-aware public routing is prioritized:** ADR-0003 makes
  unprefixed default-locale Finnish routes and `/en/…` English routes a first-launch
  requirement. The authoring workflow around them is not.
  **Bilingual coverage is prioritized (AB#255, owner request 2026-10-11):** every
  page family must be available in Finnish and English, including historical
  articles/galleries and customer/administrator pages. Start with home and contact
  as a working slice. Track the remaining coverage explicitly; do not invent
  translations or claim that a language-menu fallback is the same page translated.
- **Minimal dependencies.** Do not add a library without a clear, stated need.
- **Small, reviewable changes.** No large rewrites without an explicit request.
- **Never crop images.** Gallery, preview (thumbnails included), and hero/banner images
  must always show their original aspect ratio and full frame — no `object-cover`, no
  fixed-aspect crop cells, no `<Image fill>` cover. Use layouts that respect each image's
  native ratio (masonry, or `object-contain`). A cropped preview misrepresents the work
  and can make a strong image go unseen.
  **ADR-0019's image comparison is a scoped exception:** a visitor-controlled
  reveal may temporarily occlude part of either complete, native-ratio image.
  It never crops a derivative or stretches an image, offers a complete-image view,
  and shows both full frames without an overlay when ratios differ or JavaScript
  is unavailable.
  **Listing-card hover zoom (AB#298) is a second scoped exception:** a story or
  gallery card's cover may scale to 1.03 on pointer hover inside
  an `overflow-hidden` frame, trimming at most about 1.5% per edge for the duration
  of the hover only. The rendered derivative stays complete, native-ratio and
  unstretched at rest, the scale is `motion-safe` only, and the full frame returns
  when the hover ends.
- **Hero convention.** Heroes display at the image's _native_ ratio — whatever it is
  (16:9, 3:2, 4:5, …) — via `h-auto w-full` plus the asset's real `width`/`height`; the
  code imposes no aspect ratio and never crops. The "full-width banner" look comes from
  the _photographer supplying a wide-format image_, not from a fixed-height crop band.
  Always pass the asset's true pixel dimensions so the ratio (and CLS reservation) is
  correct.
- **Public derivatives only.** Browser-facing media on the **public** surface may contain
  only a versioned public web-delivery derivative and that derivative's true intrinsic
  dimensions. Camera masters, archive locators, provider internals, and private or
  sales/fulfilment assets stay behind a server-only adapter and never enter the optimizer
  or any browser payload. Use bounded, context-specific responsive `sizes`; transforms may
  downscale but never crop or upscale. URL parameters are optimization controls, not
  access protection.
  **Private client galleries (ADR-0014) are a scoped exception,** for an
  **authorized holder of a valid gallery link or session** (the model proves possession of
  the capability, not identity), through a short-lived single-object signed object-store
  URL the server mints per request, never touching the public optimizer or the public
  media contract: (a) a bounded private **web derivative** — a watermarked proof, or a
  web-resolution (≤ 2048 px longest edge) delivery preview; and (b) for a delivery
  gallery, **one protected full-gallery ZIP** of the delivered full-resolution processed
  JPEGs, delivered whole — no individual full-resolution downloads. Camera masters,
  archive locators, and provider internals still never reach any browser. **This exception
  is for ADR-0014 client galleries only and grants nothing to AB#95 sales/fulfilment
  assets,** which stay fully behind the server-only adapter until their own decision.
  **Legacy unlisted delivery (ADR-0028) is a separate owner-accepted exception**
  limited to the 21 retained migration galleries: owner-supplied processed JPEGs
  at their existing resolution, with embedded metadata preserved byte for byte,
  and public processed-JPEG delivery ZIP URLs may use existing Sanity storage
  without authentication. Their source URLs expose the individual JPEG bytes. ZIP transport is still
  unresolved; no splitting or dropping downloads is implied. Page expiry does
  not revoke direct file URLs or cached bytes. This permits no camera masters,
  archive locators, `privateOnly` reclassification, individual full-resolution
  download control or AB#95 sales assets. Future galleries require a separate
  scope decision; ADR-0014's protected workflow remains distinct.
  **Current owner direction (2026-10-16, ADR-0034):** the reference deployment
  chooses existing Sanity and unlisted galleries for ongoing client delivery,
  including future work. Do not resume protected S3/Postgres development or
  provisioning for this owner. Keep its existing implementation disabled pending
  a separate removal audit. Public files and CMS metadata remain discoverable;
  page expiry does not revoke them. This selects the workflow, not a new batch's
  original-file/metadata exception or permission to publish. New authoring and
  proof-selection boundaries require their own implementation. Other clones may
  choose a separately approved protected model.
  **Future unlisted delivery ZIPs (owner acceptance 2026-10-25,
  [ADR-0035](docs/adr/0035-unlisted-delivery-zip-proposal.md)) are a scoped exception:**
  at most one whole public Sanity ZIP per delivery gallery may contain explicitly
  owner-approved, per-batch full-resolution processed JPEG exports with reviewed
  embedded metadata. Full-resolution JPEGs stay inside that ZIP; separate complete-frame
  web previews remain at most 2048 px on their longest edge. No individual full-resolution
  image assets, camera masters/RAW, archive locators, `privateOnly`/AB#95 sales assets
  or public approval manifests are permitted. Use neutral package/entry names; verify
  exact ZIP membership/CRC and bytes identical to the approved export set, then compare
  the entire uploaded Sanity file's hash with the local strong hash before referencing
  it in a gallery. Keep approval and integrity evidence private. A supplied package
  must stay whole: never split it, omit photographs or silently drop its download as
  a workaround. Files and metadata are public and forwardable; closing the page does
  not revoke them or downloaded copies. This does not extend ADR-0028's separate
  21-gallery file-import exception or grant S3/Postgres or another new service.
  Other future file/media exceptions need their own owner decision. Verify supported
  whole-file transport and account capacity for each package before upload; each batch's
  upload, publication and Production activation require separate authorization.
- **Privacy by default.** No tracking cookies, no Google Analytics, no auto-loading
  third-party embeds. Goal: no cookie banner.
- **Accessibility:** target WCAG 2.1 AA. Keyboard navigation matters, especially in galleries.

## Development priorities

When making decisions, prioritize in this order:

1. Working functionality (MVP first)
2. Simplicity over completeness
3. Image quality and gallery experience
4. Small, incremental, reviewable progress

Avoid: building full systems at once, overengineering, polishing UI before functionality exists.

## Information accuracy & anti-hallucination rules (CRITICAL)

- NEVER invent technical facts, library capabilities, API signatures, or framework behavior.
- NEVER assume missing information. NEVER present guesses as facts.
- If information is missing, STOP and say so clearly: _"I don't have enough information
  to answer this correctly."_ Then ask for the missing code, file, requirement, or docs.
- **A design or reference you cannot read is missing information.** When the task
  builds on a referenced source (a Claude Design project, Figma file, mockup, export,
  or linked document) and the session cannot open it, stop before any file change that
  depends on it. Say which source is unreadable and ask for access or an export.
  Labelling a guess as an "assumption" does not make it acceptable, and an instruction
  to start working does not override this rule. Read-only exploration and creating the
  work item may go ahead; the dependent implementation may not.
- When library/framework behavior may be version-sensitive (Next.js, Tailwind v4, Sanity),
  verify against current documentation instead of answering from memory. Use a
  documentation lookup tool if available (e.g., Context7 MCP); otherwise consult the
  official docs. Do not use external lookup for things verifiable from this codebase.
- In answers, separate clearly: **facts** (verified), **assumptions** (explicitly labeled),
  **recommendations**.
- When uncertain: ask questions, request context, pause implementation. Do not continue
  with a guessed solution.

### Azure Boards work item gate

- Before implementing or reviewing work identified by an Azure Boards ID, read the
  authoritative work item, including its description, acceptance criteria, discussion,
  and relevant relations. Repository prose and the current diff are supporting context,
  not substitutes for the work item.
- Use the configured Azure DevOps integration when available. With Azure CLI, set the
  project default once and then read the item by its organization-wide ID:

  ```bash
  az devops configure --defaults organization=https://dev.azure.com/ilkkarytkonen project=photosite-starter
  az boards work-item show --id <id>
  ```

  `az boards work-item show` does not accept `--project`; the configured default supplies
  project context for commands that need it.

- If the work item cannot be read because authentication, tooling, permissions, or
  connectivity is missing, **stop before implementation or review**. State the blocker
  and get the Azure Boards connection working, or ask the user to provide the complete
  current work item. Do not infer scope or acceptance criteria and do not give an
  approval/rejection verdict without them.

### Azure Boards work item state

The board is the project's status, so an agent that implements a story also moves it.
Leaving the state behind makes the board lie about what is in flight and what shipped,
and nobody notices until a standup contradicts the repository.

- **Move the item to `Active` before the first file change**, in the same read-only step
  that reads the work item and checks out the branch. Not after the implementation is
  written, and not "once it's clearly going to work" — the state exists to say the work
  is in flight, which is true from the first edit.
- **Move it to `Closed` when the work is merged**, together with the closing commit or
  the merged pull request. If the PR body carries `Fixes AB#<id>`, confirm the item
  actually reached `Closed` after the merge rather than assuming the link did it; close
  it explicitly when it did not.
- **Never close an item the user has not accepted.** Handing back a finished branch is
  not a merge. Report the state the item is in and what still has to happen for it to
  close.
- Report every transition in the message that accompanies the work, so the state change
  is reviewable rather than silent.

```bash
az boards work-item update --id <id> --state Active   # before the first edit
az boards work-item update --id <id> --state Closed   # after the merge
```

Agile process states for a User Story are `New` → `Active` → `Resolved` → `Closed`.
`Resolved` is optional here; a story that is merged goes straight to `Closed`.
If a state transition fails, say so — a silent failure leaves the same stale board as
never having tried.

## Feature status awareness

The running implementation history lives in [`docs/feature-status.md`](docs/feature-status.md).
Search the part relevant to the task, then verify it against the current code and,
for an Azure Boards item, its authoritative description, acceptance criteria,
discussion and relations. Update the status document when implementation status
changes; it is supporting context, not a substitute for the work item.

## Implementation strategy

Features are implemented in small working slices. Example (gallery):

❌ DO NOT: build grid + lightbox + zoom + captions + EXIF + client galleries at once.

✅ DO:

1. Thumbnail grid with mock data
2. Fullscreen lightbox (open/close/navigate)
3. Keyboard navigation and swipe
4. Captions, zoom, preloading

Then iterate.

## Conventions

- App Router under `src/app`, shared components in `src/components`, shared logic in `src/lib`
- Import alias `@/*` → `src/*`
- Deployment tooling lives in `scripts/` as `.mts`, runs on the pinned Node major
  without a build step or extra dependency, and keeps its decisions in a pure module
  beside the file that performs the IO. Its Vitest tests sit next to it
  (`scripts/**/*.test.mts`) — it is not part of the application bundle, so it does not
  live in `src/`
- CMS document types live in `sanity/schemas/` as plain objects that import nothing — a
  Sanity schema type is a plain object, so describing one costs no dependency. They are
  content-store configuration exported to the customer's own Studio, not application
  code: nothing under `src/` imports them, and their Vitest tests sit next to them
  (`sanity/**/*.test.ts`). The one link to the application is a test asserting that an
  adapter projects only fields the schema declares
- Browser-free TypeScript tests use Vitest, live in `src/**/*.test.ts`, and must stay
  deterministic with no browser, external network, secrets, personal data, or live
  CMS/email dependencies. Playwright is reserved for separate public-journey tests.
- Public-journey tests use Playwright, live in `e2e/**/*.spec.ts`, and run against a
  **production build** that the harness builds and serves itself (`npm run test:e2e`).
  Import the project test object from `e2e/support/fixtures.ts`, never `@playwright/test`
  directly: it carries the guard that fails a test which reaches a third-party origin, and
  it gives every test its own synthetic client address — on the browser context *and* on
  `request`, Playwright's API context, so a spec that posts to an endpoint directly does
  not silently share one throttle bucket with the entire matrix (AB#146).
  The application under test runs on harness-owned settings in
  `e2e/support/harness-environment.ts` — that is where a test adapter for external
  delivery is selected, and it must stay free of credentials and personal data, because
  failure traces and screenshots are published as pipeline artifacts. Assert against
  accessible roles, names, and states or application-owned routes; a clone rebrands the
  site name, navigation labels, and content, so a journey test must not depend on them.
  **Wait on application state, not elapsed time.** Before asserting something that a
  scroll, hydration, tracker or animation settles asynchronously, poll for the state the
  app itself exposes (an `aria-current`, an attribute, a settled scroll position) rather
  than a fixed delay or "two equal reads": a time window passes under one load and fails
  under another (AB#377: two such flakes and two rejected time-based fixes). A read that
  can race a navigation belongs in `expect(async () => …).toPass({ timeout })`: the document
  can be replaced while it is read, which throws, and `expect.poll` does not retry a throw
  (AB#90). Locally, run
  a CSS or configuration change against a clean `.next` — the Turbopack cache once served
  stale CSS to the harness build (AB#382); CI always starts from a clean workspace.
- A Vitest test that performs real cryptography (scrypt), evaluates a large GROQ
  fixture or otherwise does seconds of work sets an explicit timeout with a one-line
  reason; Vitest's 5 s default fails such tests under the parallel suite (AB#377).
- TypeScript strict mode; build must pass with `npm run build`
- Tailwind CSS v4 (CSS-based config via `@tailwindcss/postcss`, no `tailwind.config` file)
- Brand-sensitive styling (colours, text roles, borders, accent, focus, type families,
  corner scale) goes through the semantic tokens in `src/app/globals.css` —
  `bg-surface`, `text-muted`, `border-border-strong`, `text-danger`, … — never a raw
  `black`/`white`/colour-scale utility or a hand-written `dark:` pair in a component.
  Deliberate photographic treatments (the hero scrim, the lightbox viewer) are the
  documented exception. The full contract and the preset override points are in
  `docs/theme-contract.md`
- Mobile-first, semantic HTML, visible focus states
- No UI component libraries that define the overall look (e.g., Material UI, Bootstrap,
  Ant Design, Chakra) — the visual design is custom, built with Tailwind. Targeted
  libraries solving a specific problem (e.g., a lightbox) are fine when justified.
  This does not restrict application frameworks (Next.js) or utility tooling (Tailwind).
- Content/UI/infrastructure stay separated; design images to be CDN- and cache-friendly
- Model media generically: gallery items and content blocks must be able to represent
  videos as well as photos (video showcase and sharing are on the roadmap — don't build
  video features early, but don't bake photo-only assumptions into data models)
- CMS: Sanity is planned; until integrated, use a clearly separated mock data layer in `src/lib`
- Project skills use the open `SKILL.md` format: `.claude/skills/` for Claude Code,
  `.agents/skills/` for Codex. A skill needed by both is duplicated into both locations
  (no symlinks — unreliable on Windows + Git). Tool-specific skills go only in that
  tool's directory: `architecture` and `security-review` are duplicated into both;
  `codex-review-loop` (`.claude/skills/` only) gives Claude Code an independent Codex
  plan/diff reviewer, while `claude-review-loop` (`.agents/skills/` only) gives Codex the
  mirrored Claude plan/diff reviewer and hands a recurring failed Codex correction to
  Claude to edit directly. Create further skills only for recurring workflows.

### Standing authorization for Claude review

The owner authorizes sharing all relevant project context with the configured Claude Code
reviewer, including repository code and diffs, Azure Boards descriptions,
acceptance criteria, discussion and relations, and owner-supplied device and
reproduction details, supplied design materials and relevant operational evidence.
The owner reaffirmed this permission on 2026-10-11 and requested a permanent record.
This standing authorization also covers future project
reviews; do not ask for separate disclosure permission on each invocation.
It records the owner's consent and does not change tool approval enforcement.

## Commands

```bash
npm run dev       # dev server
npm run lint      # ESLint (CI gate)
npm test          # browser-free TypeScript tests (CI gate, one run)
npm run build     # production build (CI gate)
npm run test:e2e  # Playwright public-journey smoke tests (CI gate, builds and serves)
npm run diagrams  # regenerate docs/architecture/*.svg from their .d2 sources
npm run diagrams:check # CI gate: sources compile and committed SVGs are current
npm run task:start -- <branch> [--no-install] # new linked task worktree: create, publish, verify, install (AB#381)
```

Release verification, migration, CMS-writing and other operational commands — including
every **owner-run** one, which runs only by or with the owner's explicit authorization —
are listed with their safety annotations in [`docs/owner-run-commands.md`](docs/owner-run-commands.md).
**Read that list and the command's own documentation before running or changing any of them.**

`npm run test:e2e` needs the browsers once: `npx playwright install chromium webkit`
(add `--with-deps` on Linux).

## Git workflow

- **Branch before the first file change.** While the checkout is on `main`, no file in
  the working tree may be modified — code, documentation, and configuration alike, and a
  change that "is only a one-liner" is not an exemption. Read-only work comes first and
  is expected: read the work item, explore the code, and check `git status` and the
  tracking state so the branch starts from a clean, up-to-date `main`. Creating and
  publishing the branch and verifying its upstream are the final setup steps before
  the first edit (see below). If editing has already begun on `main`, stop and branch —
  uncommitted changes carry over — rather than committing them there.
- Branches: `feature/<id>-short-description`, `fix/<id>-short-description`, `chore/...`, `codex/...` — never commit directly to `main`. Include the work item id in the branch name when the branch belongs to one story (e.g. `feature/6-responsive-header`).
- Conventional commits: `feat: add gallery grid`, `fix: focus trap in lightbox`, `chore: bump deps`
- Reference the Azure Boards work item in the PR description with `AB#<id>`
  (`Fixes AB#5` closes the work item on merge); include `AB#<id>` in commit messages
  when the commit clearly belongs to one work item
- **Do not run `git commit` without the owner's authorization.** By default, leave
  changes staged or unstaged for the owner to review and commit. An explicit request
  to commit, or an explicit exception for the current task or batch, authorizes the
  agent to commit within that scope without asking again. Approval of a change alone
  is not permission to commit. When commit, push and PR creation are authorized,
  complete those actions rather than stopping at suggested commands or draft text.
- **Always suggest a commit message**, every time a change is ready to review: finishing
  a task, landing a fix, addressing review feedback. Propose a conventional commit
  message (`feat: ...`, `fix: ...`, including `AB#<id>` when it belongs to one work item).
  Without commit authorization, stop there; with authorization, use an appropriate
  message and continue with the authorized workflow.
- **Always suggest a PR title and description when a work item appears complete**,
  without waiting for a separate request: concise summary, key implementation details,
  validation performed, and any validation that could not be run and why. Deliver it as
  a **fenced Markdown block that can be copied straight into the PR form** — it is pasted
  verbatim, so chat formatting has to be stripped by hand otherwise. When PR creation
  is authorized, create the PR with that title and description and report its link.
- **No AI attribution** in commit messages or PR descriptions — no "Generated with…"
  footers or equivalent. End the description at the last substantive line.

### Branch publication and VS Code worktrees

These rules apply to **every new work branch**, with or without a linked worktree.
`npm run task:start -- <branch>` carries out steps 1–6 and the step 7 check for a new
linked worktree and refuses anything it would have to reuse or repair; the rules below
still govern every branch, including ones it does not create.
The branch used as the starting point and the upstream used for synchronization are
separate choices: start from `origin/main`, but track `origin/<the work branch name>`.

1. **Inspect before creating.** Read `git status --short --branch`, `git branch -vv`,
   and `git worktree list --porcelain`; fetch `origin` and verify the starting point.
   Reuse the checkout for a single task when it is available. Use a linked worktree
   when another task occupies it. Preserve other tasks' uncommitted changes and do
   not switch a branch in a checkout used by another active session.
2. **Set repository-local defaults.** Verify `origin` is the intended repository and
   apply the settings below with `--local`, never `--global`. Git configuration is
   shared by this repository's worktrees, but is not committed or inherited by a
   clone; check it at the start of each task. `branch.autoSetupMerge=simple` allows
   automatic tracking only when the local and remote branch names match.

   ```bash
   git config --local branch.autoSetupMerge simple
   git config --local push.default simple
   git config --local push.autoSetupRemote true
   git config --local remote.pushDefault origin
   ```

3. **Create without inheriting the base branch's upstream.** For an ordinary branch,
   use `git switch --no-track -c "$work_branch" origin/main`. For a linked worktree,
   use the example below. Never create a detached worktree for implementation, use
   `--track`/`--track=inherit` from `origin/main`, or set a work branch's upstream to
   `main` or `origin/main`.
4. **Publish immediately with an explicit destination.** Creating the same-named
   remote work branch is part of task setup, before the first edit. Set its push
   remote to `origin` and use the explicit same-name push refspec in the example below.
   This publishes the existing
   starting commit; it does not require an agent-created commit or upload uncommitted
   changes. Do not force-push or overwrite an unrelated existing branch. If the user
   explicitly requests local-only work, leave the upstream unset so VS Code offers
   **Publish Branch**. If publication fails, report the failure and leave the upstream
   unset; never substitute `origin/main` or claim **Sync Changes** is ready.
5. **Verify before editing and at handoff.** In the actual working directory, check
   the top-level path, current branch, upstream, and push destination using the commands
   below. The branch must be the intended work branch, the upstream must be exactly
   `origin/$work_branch`, and the dry-run must target that same remote branch. Inspect
   effective `branch.<name>.pushRemote` and `remote.<name>.push` settings if the
   destination differs. When continuing an existing branch with a wrong upstream,
   repair it to its same-named remote branch; if that remote branch does not exist,
   unset the wrong upstream and publish explicitly. Never leave a work branch tracking
   `origin/main` for the user to repair in the editor.
6. **Use one worktree location and predictable names.** Linked worktrees belong under
   the primary checkout's ignored `temp/worktrees/` directory, with a directory name
   derived from the complete branch name (replace `/` with `-`). Do not scatter them
   across `/tmp`, arbitrary folders, or folders named after a different work item.
   Run edits, checks, and Git commands in the selected worktree, not in the primary
   checkout. Do not move or remove an existing worktree merely to normalize its path.
7. **Keep worktrees visible in the existing VS Code window.** The primary checkout's
   local `.vscode/settings.json` (gitignored, so a clone sets it up itself) enables
   `git.detectWorktrees` and `scm.alwaysShowRepositories`; preserve these settings. Native worktree detection
   reads Git's registered worktrees, so visibility must not depend on opening a file
   in a worktree or on scanning nested folders. Check that `git.detectWorktreesLimit`
   accommodates the registered worktrees. If detection was enabled in an already
   open session, run **Developer: Reload Window** once, then **Source Control: Focus
   on Repositories View**. If a worktree was explicitly closed or ignored, reopen its
   path with **Git: Open Repository...** and check `git.ignoredRepositories`. A separate
   window (`code -n <path>`) is optional, not the normal discovery step. If the GUI
   cannot be inspected, say so and give the exact recovery command; do not claim that
   Source Control visibility was verified.

Example for a new linked worktree (Bash; replace the path and branch):

```bash
primary_root="/path/to/photosite-starter"
work_branch="chore/example-change"
worktree_dir="$primary_root/temp/worktrees/${work_branch//\//-}"
git -C "$primary_root" worktree add --no-track -b "$work_branch" "$worktree_dir" origin/main
cd "$worktree_dir"
git config --local "branch.$work_branch.pushRemote" origin
git push --set-upstream origin "refs/heads/$work_branch:refs/heads/$work_branch"
git rev-parse --show-toplevel
git status --short --branch
git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}'
git push --dry-run --porcelain
```

At handoff, report the working directory, branch, upstream, publication result, and
any remaining editor step alongside the suggested commit message or the commit created
with the owner's authorization. By default the user reviews and commits file changes;
an explicit exception follows the authorization rules above. **Sync Changes** pulls
and pushes commits; it does not publish uncommitted edits.

References: [Git tracking and push settings](https://git-scm.com/docs/git-config),
[VS Code worktree detection](https://code.visualstudio.com/docs/sourcecontrol/branches-worktrees#automatically-detect-worktrees),
[VS Code repository view and synchronization](https://code.visualstudio.com/docs/sourcecontrol/repos-remotes).

### Retiring a completed worktree

Retire only a checkout the user has authorized you to clean up. **Before removing any
worktree, read and follow [`docs/worktree-retirement.md`](docs/worktree-retirement.md)**
step by step: it covers the merge proof, the ignored-file check, and the forbidden
`--force`/reset/branch-deletion shortcuts. Removing its directory does not delete its branch.

## CI / project management

- Source code: GitHub (public, `Alpine78/photosite-starter`)
- CI: Azure Pipelines (`azure-pipelines.yml`) — lint + test + build + Playwright smoke
  tests on push/PR to `main`. Journey suites for new features join that gate as they land
- Project management: Azure DevOps Boards, org `ilkkarytkonen`, project `photosite-starter`
  (Agile process: Epic → Feature → User Story → Task)
- Workflow: feature branch → PR → review → CI → merge to `main`

## Documentation

The complete set of project documentation — each file, its audience, and the change
that requires updating it — is the map in [`docs/documentation-map.md`](docs/documentation-map.md).
There is no other documentation to hunt for. **Before finishing any change, read that
map and update every file whose "Update it when" condition the change meets.**

Rules:

- Keep documentation changes in the same PR as the change they describe.
- Documentation-only changes that are not part of a code change (evidence, audits, map or
  status corrections) go into one combined documentation PR per batch, not a separate PR
  per one- or two-file edit (owner request 2026-10-21): each PR costs review time and a
  full CI run on the single agent.
- **Status text goes stale silently.** The MVP checklist in `README.md` and the feature
  status in `docs/feature-status.md` describe a moving target. When you finish a story,
  check both —
  the code and Azure Boards are authoritative, and prose that contradicts them is worse
  than no prose.
- **Architecture diagrams are generated, never hand-edited.** `docs/architecture/*.d2`
  is the source; the `.svg` beside it is a build artifact that `npm run diagrams`
  rewrites and `npm run diagrams:check` gates. Diagrams show _what_ the boundaries are
  and ADRs record _why_ — a diagram never replaces a record, and anything drawn that is
  not operating yet must say so on the diagram itself.
- Record hard-to-reverse technical decisions as an ADR in `docs/adr/`: a dependency the
  UI is built around, a data model boundary, a hosting or CMS commitment, a product
  boundary. See `docs/adr/README.md` for naming and format. Routine choices do not need
  one.
- **Anything third-party that ships gets recorded before it lands** — a font, an image,
  an icon set, a vendored skill, a runtime dependency. Add it to
  `docs/asset-inventory.md` with source, author, license, attribution requirement, and
  commercial-use status; if the license requires attribution, add it to `NOTICE` and put
  the license text in `licenses/`. This project is redistributed to people who rebrand
  and deploy it, so "it's only a placeholder" is not an exemption.
- **The project accepts no external contributions** (see `README.md`). Do not add
  contribution guides, PR templates, or CLA tooling.

## Task retrospective

Every task ends with a short retro, because a correction made once should not have to be
made again — by this agent, another agent, or the owner.

1. **Collect the external signals of this task:** owner corrections, review findings
   (Codex, Claude, PR comments), CI failures and flakes, and anything that had to be redone.
2. **Ask of each: will this recur?** One-off slips need nothing. A recurring pattern needs
   the smallest durable fix, preferring an automated guard (a test, lint rule or script
   check) over prose, and prose in the narrowest place (a skill or a doc section) over a
   new AGENTS.md rule.
3. **Report, do not silently apply.** Put the result under a `Retro` heading in the PR
   description or the handoff message — one line ("no recurring signal") is enough when
   nothing was learned. Changes to AGENTS.md or a skill are proposed in a separate,
   clearly labelled PR that the owner approves; an instruction change reaches every agent
   at once, so a bad one spreads just as fast as a good one.

**Outer loop.** When the owner asks, or after a batch of several tasks, collect the recent
`Retro` sections, group the repeats, and propose one prioritized PR of instruction, skill,
test or script changes. The owner decides what is adopted.

## Definition of Done (summary)

Acceptance criteria met, tests pass, TypeScript build passes, lint passes, responsiveness
and accessibility checked, documentation updated, PR approved.

## Final principle

> Make it work → make it simple → then improve.

Build the simple, fast, visually high-quality photographer site first. Extend to client
galleries, proof selection, and other advanced features only after that.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
