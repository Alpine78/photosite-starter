---
name: codex-review-loop
description: Automates the plan-check, implement, review, and fix cycle against the OpenAI Codex CLI as an independent second reviewer — an optional one-time plan sanity check before code is written, then an iterative review-fix loop once it exists — replacing manual copy-paste between Claude Code and Codex. Use when the user asks to "loop with Codex", "get a second opinion", "check this plan with Codex first", "run it past Codex until it's happy", or wants an automated dual-review cycle before opening a PR.
argument-hint: "[base-branch-or---uncommitted] [max-iterations]"
---

# /codex-review-loop

Runs `codex review` (OpenAI's Codex CLI, non-interactive) against the current
change, fixes what it finds, and re-reviews — repeating until Codex reports no
findings or a round limit is hit. This automates the exact manual cycle of
"send the diff to Codex, read its findings, fix them, ask again" instead of a
human relaying messages between two tools.

## Why a second tool, not another Claude self-review

`/code-review` is Claude reviewing Claude's own work — useful, but it shares
whatever blind spots produced the code in the first place. Codex is a
genuinely different model with a different sandbox and different training, so
it catches a different distribution of mistakes. That independence is the
entire point of this skill; do not "simplify" it into a second Claude-only
pass.

## Workflow

This skill has two separate Codex touchpoints, at different times, with
different shapes:

1. **One-time plan sanity check**, before any code is written. Bounded at
   exactly one Codex round — never looped.
2. Implementation.
3. **Claude self-review and fix**, after implementation (Prerequisite 1
   below), repeated after every fix inside the loop.
4. **The iterative Codex review-fix loop** ("The loop" below), run against
   the finished, self-reviewed change, repeating until clean or the round
   limit is hit.

Phase 1 applies once per implementation task, not once per invocation of
this skill. If this skill is invoked on a change that already exists (no
separate planning step happened, or the change is small enough that no plan
was drafted), skip straight to phase 3 — do not manufacture a retroactive
plan just to have something to send Codex.

## Model and effort selection

Select the Codex model and reasoning effort separately before every call —
plan review, each review round, and each Codex-authored correction. The owner
authorizes this selection without asking for confirmation. Pass both
explicitly with `-c model="<slug>" -c model_reasoning_effort="<level>"`, so a
run never depends silently on the `~/.codex/config.toml` default:

| Model | Effort | Use when |
| --- | --- | --- |
| `gpt-6-luna` | `low`–`medium` | The change is small and clearly bounded: documentation, copy, styling, or a local component change with no complex behavior or sensitive boundary. |
| `gpt-6.2-sol` | `high` | **The default.** A normal feature or multi-file change needs requirement checks and tracing behavior across files. Use this when the appropriate level is uncertain. |
| `gpt-6.2-sol` | `high`–`xhigh` | The change involves access control, private galleries, signed URLs, secrets, CMS writes or migrations, the data model, CI/CD, or other behavior where an error has substantial or hard-to-reverse impact. |

- Judge complexity and impact from the actual requirements and affected
  behavior, not diff size alone. A one-line change to a token check is a
  `high` review.
- Reassess before each call as findings reveal more complexity, and escalate
  when they do. Do not downgrade within one loop for the same scope: a clean
  report from a cheaper model does not answer a stronger reviewer's open
  findings.
- A Codex-authored correction of a recurring spot ("When a spot needs a
  second correction") uses at least `gpt-6.2-sol` at `high`.
- Do not select `gpt-6-astra` unless the user asks for it: it exhausts the
  owner's Codex capacity quickly, and `gpt-6.2-sol` at `high`–`xhigh` is the
  owner's chosen ceiling for complex reviews.
- Do not select `max` or `ultra` effort, older-generation models, or models
  hidden from the picker unless the user asks for them. `ultra` delegates
  tasks automatically, which makes the cost of one round unpredictable.
- Before every call, tell the user the selected model and effort with a
  one-line reason.
- An explicit user choice of model or effort takes precedence.

The available slugs and their supported efforts are in
`~/.codex/models_cache.json` (`slug`, `description`,
`supported_reasoning_levels`). When the models change, re-check the table
against that file. If a slug in this table is no longer listed, report it and
ask the user rather than guessing a replacement.

The command examples below show `gpt-6.2-sol` at `high` (the default) as an illustration
only. Replace both values with the selection made for that call.

## Phase 1: one-time plan sanity check (before implementation)

Prerequisite 2 below (Codex CLI installed and authenticated) applies to this
phase too — check it before step 2's call, even though the rest of the
"Prerequisites" section is about the loop that runs after implementation.

1. Draft the plan proportional to the task — Plan Mode output, or a short
   bullet list for a small fix. If the task is scoped by an Azure Boards
   work item, the plan text must already include the acceptance criteria
   and relevant discussion extracted while reading it (`AGENTS.md`'s work
   item gate). Codex is **not** given Azure Boards access for this phase —
   the plan text carries whatever context it needs, so the default
   read-only sandbox is sufficient and none of Prerequisite 3's sandbox
   overrides apply here.

2. Send the plan to Codex exactly once:
   ```bash
   codex exec -s read-only --ephemeral \
     -c model="gpt-6.2-sol" -c model_reasoning_effort="high" - <<'EOF'
   Review this implementation plan before any code is written. Flag real
   risks, missing edge cases, or a simpler approach if one exists. Do not
   propose file edits — this is a plan review only.

   Do NOT attempt to independently verify any work-item/ticket context
   (Azure Boards, GitHub Issues, etc.) referenced in this plan. The plan
   text below is already the complete, current context extracted for you —
   treat it as authoritative, and do not spend tool calls trying to re-fetch
   it yourself. (Codex's default sandbox cannot reach it anyway; a past run
   burned a full round discovering that the hard way and then refusing to
   review at all — see step 6.)

   <plan text, verbatim>
   EOF
   ```
   Reading the prompt from stdin (heredoc) instead of a shell argument
   avoids quoting breakage from backticks, quotes, or `$()` that a plan's
   own Markdown or code snippets are likely to contain. `--ephemeral` keeps
   this one-off check from persisting a resumable session.

3. Read the response as a report, not a verdict — Codex is advisory here,
   the same as everywhere else in this skill (see step 2 of "The loop").
   Verify each concern against the actual codebase before acting on it.

4. If a concern is real, revise the plan and, if the revision changes scope
   or user-visible behavior materially, check back with the user before
   implementing. Either way, **do not send the revised plan back to
   Codex** — this phase is bounded at exactly one round; the iterative
   back-and-forth belongs to "The loop" after implementation, not here.

5. **Optional manual review checkpoint.** Even when step 4's scope check
   doesn't trigger a mandatory check-back, surface the revised plan to the
   user before implementation starts: a short summary of what Codex flagged
   and how the plan changed in response (or that nothing changed, if Codex's
   concerns didn't hold up). This is a visibility offer, not a hard stop —
   in Auto Mode, state the summary and proceed unless the user objects;
   don't block waiting for an explicit go-ahead on every round. The point is
   that a plan revision driven by an external tool's feedback stays
   reviewable by the human even when it's too small to trip the mandatory
   check-back in step 4.

6. Two different failure shapes here, and only one earns a retry:
   - **The call itself fails to complete** (auth, crash, timeout): report
     the exact blocker and stop before implementing. Do not retry in a hot
     loop chasing a working plan review, and do not silently skip the phase
     and start coding without one.
   - **The call completes but produces no substantive review** — Codex
     declines, asks for context the prompt already gave it, or otherwise
     answers without engaging the plan (observed once: it tried to
     independently re-verify a ticket the plan already quoted in full,
     failed because its sandbox blocks that, and refused to review on that
     basis). This is not "a round with findings," so a single corrective
     retry is allowed — fix whatever caused the non-answer (most often: add
     the guard from step 2 above, or make the plan text more obviously
     self-contained) and send it once more. If the corrected retry *also*
     fails to produce a substantive review, that is now a real blocker:
     report it and stop, same as the first bullet.

Then implement, and pick this skill back up at "Prerequisites" below once
code exists to review.

## Prerequisites (check these first, every round of the loop below)

1. **Do a Claude-authored review and fix pass before sending anything to
   Codex's review-fix loop.** Run `/code-review` (or an equivalent careful
   read of the change) against the same diff this loop is about to send,
   fix what it finds, and get the project's own gates passing — after
   implementation, and again after every fix inside the loop, not just the
   first round. This is not redundant with Codex's independent pass: it is
   the cheap, fast pass that catches what a careful read already would, so
   the expensive round that follows is spent on what only a different model
   catches, not on mistakes Claude could have caught by looking. Never skip
   straight to Codex on unreviewed work.

2. **Codex CLI is installed and authenticated.**
   ```bash
   codex --version
   codex doctor   # look for "✓ auth   auth is configured"
   ```
   If `codex` is not found, install it: `npm install -g @openai/codex`. If
   auth is not configured, stop and tell the user — do not attempt to log in
   on their behalf.

3. **If this repository gates review on an Azure Boards work item**
   (`AGENTS.md`'s "Azure Boards work item gate" — true for photosite-starter),
   Codex's default sandbox blocks the `az boards` call in three independent
   ways, found by testing each in turn — all three are required together,
   and each was verified insufficient alone:

   - **Filesystem**: the Azure CLI unconditionally writes a session-cache
     file (`~/.azure/az.sess`) on every invocation, even for a read-only
     command. Codex's default sandbox is read-only outside the repo
     workspace, so this write is rejected with a `PermissionError` — which
     looks like an auth failure but is not one. Fix: run in `workspace-write`
     mode with the Azure CLI configuration directory added as an extra
     writable root. That is `~/.azure` by default, but the CLI honours
     `AZURE_CONFIG_DIR` (this owner's WSL setup uses `~/.azure-wsl`), so the
     examples below use `${AZURE_CONFIG_DIR:-$HOME/.azure}`. Hard-coding
     `~/.azure` on such a machine fails the same way — observed 2026-10-20 as
     "couldn't write its command log under ~/.azure-wsl/commands/".
   - **Network**: `workspace-write` mode still blocks outbound network by
     default, so `dev.azure.com` fails DNS resolution even once the
     filesystem write succeeds. Fix: explicitly enable network access.
   - **Credential**: `AZURE_DEVOPS_EXT_PAT` reaches Codex's exec'd shell
     correctly (verified: `echo ${#AZURE_DEVOPS_EXT_PAT}` reported the
     documented 84-character length) but this az-cli/azure-devops-extension
     version (2.89.0 / 1.0.6 at the time of testing) did not honor it as
     Microsoft's docs describe — `az boards` still asked for `az login`/`az
     devops login`. What works is a **one-time interactive**
     `az devops login --organization https://dev.azure.com/<org>` run by the
     user in their own terminal, which persists a token under `~/.azure` that
     Codex's sandbox can then read once the filesystem/network fixes above
     are in place. If this ever needs redoing (token rotation, a new
     machine), that step needs a human — do not attempt to script an
     interactive login.

   The combined, verified-working invocation:
   ```bash
   codex review --base <branch> \
     -c sandbox_mode="workspace-write" \
     -c sandbox_workspace_write.network_access=true \
     -c 'sandbox_workspace_write.writable_roots=["'"${AZURE_CONFIG_DIR:-$HOME/.azure}"'"]'
   ```
   If a round still comes back saying the work item couldn't be read after
   all three are in place, report it plainly and stop — do not paper over the
   gate by stripping the work-item context from the prompt, since that
   defeats a rule the project owner deliberately wants enforced.

4. The finished-change loop requires a nonempty, explicitly declared scope;
   the earlier plan review requires no patch. Fetch `origin` and default the
   selected base ref to `origin/main`, honoring an explicit user base. If the
   fetch fails, report the stale ref and stop. Record the ref's resolved SHA,
   HEAD before the first Codex call, and `git merge-base <selected-ref> HEAD`.
   A comparison with a newer main tip can show unrelated changes reversed;
   the merge-base is the immutable Git comparison point for self-review.

   Inspect the tracked result from that merge-base, staged and unstaged diffs,
   and read new in-scope files listed by `git ls-files --others --exclude-standard`.
   Git diff alone ignores untracked files; do not change the owner's index with
   intent-to-add. Record a fingerprint of the tracked diff and untracked contents,
   excluding generated ignored artifacts. Do not pay for an empty final review.

## The loop

Default base ref is verified `origin/main`; default round limit is 5. Both are
overridable via `$ARGUMENTS` (`[base-branch-or---uncommitted] [max-iterations]`).

Choose the installed CLI mode to match the declared scope. `--uncommitted`
explicitly reviews staged, unstaged and untracked changes and is the usual mode
when the owner has not committed this task. Use `--base <branch>` for a branch
comparison. Do not assume that mode covers new files, combine it with
`--uncommitted`, or invent a SHA/custom-prompt combination without verifying the
installed `codex review --help`. If both committed task changes and working-tree
changes need separate passes, declare both scopes and review each once within the
round; a clean report for one scope does not cover the other.

After a deliberate correction and its gates, update the scope fingerprint and
ledger while keeping the original HEAD/base snapshot. Before each round and at
handoff, compare the selected ref's SHA, recorded HEAD
and scope fingerprint. If another session changes them, report it and stop to
reassess; never reset or rewrite that session's branch.

For each round, up to the limit:

1. **Run the review**, in the background since it can take several minutes,
   with the sandbox overrides prerequisite 3 established (needed whenever
   this repo's Azure Boards gate applies — harmless to include even when it
   doesn't):
   ```bash
   codex review --base <branch> \
     -c model="gpt-6.2-sol" -c model_reasoning_effort="high" \
     -c sandbox_mode="workspace-write" \
     -c sandbox_workspace_write.network_access=true \
     -c 'sandbox_workspace_write.writable_roots=["'"${AZURE_CONFIG_DIR:-$HOME/.azure}"'"]'
   # or --uncommitted instead of --base <branch> for working-tree changes
   # model and effort: the selection for this round (see "Model and effort selection")
   ```
   Do not add flags from `codex exec --help` that `review` does not have —
   `review` has its own, smaller flag set (`--base`, `--uncommitted`,
   `--commit`, `--title`, `--enable`, `--disable`, `-c`). It has no `--json`
   or `-o`; its answer is prose on stdout, read directly.

2. **Read the response as a report, not a command list.** Codex's own
   findings deserve the same scrutiny this project's `/code-review` skill
   already gives its own: verify each one against the actual code before
   acting on it. A finding that misreads the code is a finding to explain and
   skip, not one to blindly satisfy. (This is not hypothetical — a fix applied
   during this skill's own development introduced a reference-resolution bug
   that only surfaced once the extended validator was actually exercised in
   tests; catching that took running the test suite, not just re-reading the
   diff.)

3. **If there are real findings:** first check whether this same spot has
   already had a Claude-authored fix attempt earlier in this loop (see
   "When a spot needs a second correction" below). If not, fix them,
   respecting this repository's own conventions and Definition of Done. Then,
   the same as prerequisite 1 required for the first round, give this
   round's fix its own quick self-review before anything else — a fix is new
   code too, and the same class of mistake it could introduce is exactly
   what a careful read catches for free. Only once that self-review is done
   should the project's own gates run:
   ```bash
   npm run lint && npm test && npm run build
   ```
   A round that doesn't even pass the project's own gates is not ready for
   another expensive review call.

4. **If Codex reports no findings**, or the round limit is reached, stop.

### When a spot needs a second correction

Keep a running note of which file/function each round's fix touched. A
finding landing in a *fresh* spot is the normal case — fix it per step 3.
But when a round's finding lands in a file/function **Claude already
modified earlier in this same loop** — Codex pointing at the same mechanism
twice, meaning the first correction didn't actually close the gap — do not
attempt a third Claude-authored pass at it. Hand that specific spot to Codex
instead:

1. Ask Codex to fix it directly and non-interactively, with write access:
   ```bash
   codex exec -s workspace-write \
     -c model="gpt-6.2-sol" -c model_reasoning_effort="high" \
     -c sandbox_workspace_write.network_access=true \
     -c 'sandbox_workspace_write.writable_roots=["'"${AZURE_CONFIG_DIR:-$HOME/.azure}"'"]' \
     "Fix exactly this finding: <finding text, file, and line>. Make the
      minimal change; do not touch unrelated code."
   ```
   (`approval: never` is this environment's default for `exec`, so it edits
   without pausing for a human — that is expected, not a bypass.)
2. **Review what Codex actually wrote** the same way any other diff gets
   reviewed here — read the change, don't trust the tool's own summary of
   it. Apply corrections if Codex's fix is wrong, incomplete, or violates a
   project convention it had no way to know unprompted.
3. Run the project's gates, then resume the normal loop from step 1 —
   Codex's own fix still gets reviewed by Codex again next round like
   everything else, so a bad self-fix is still caught.

This only swaps who *writes* the fix for one recurring spot; the review
discipline in step 2 above and the gates in step 3 above still apply
unchanged. It exists because a spot that resists one correction from the
reviewee is exactly the case an independent second opinion is for.

## Ending the loop

- **Clean pass:** summarize the whole run for the user, not just the final
  round — the Phase 1 plan-check verdict and any resulting plan changes (if
  that phase ran), what Claude's own self-review found and fixed, and what
  each loop round found and fixed (or that it found nothing), and the latest
  applicable gate results. If code did not change after those gates, stop
  without repeating them. Do not keep looping past a
  clean review "just to be sure" — that just burns usage.
- **Round limit reached with findings still open:** report the remaining
  findings and why each is still open (disagreement, needs a human decision,
  genuinely hard to fix) rather than silently giving up.
- **Codex blocked** (auth, work-item gate, network): report the exact
  blocker and stop; do not retry in a hot loop.
- **Respect the owner's authorization.** Follow `AGENTS.md`'s owner-instruction
  and explicit-exception rules. Without commit authorization, leave the working
  tree ready and suggest a commit message. When the owner explicitly authorizes
  commits, pushes or PR creation for this task or batch, carry out those authorized
  actions without asking to confirm the exception again. Apply other explicit
  project-rule exceptions within their stated scope too. Before any authorized
  commit, compare HEAD with the pre-first-call value and verify the base/scope
  snapshot; an unexpected change is a blocker to report, never a reason to reset
  the owner's history. Record any authorized commit when reporting the ending state.
