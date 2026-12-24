import { execFileSync } from "node:child_process";
import { decideJourneyScope } from "./ci-journey-scope.mts";

const git = (args: string[]) =>
  execFileSync("git", args, {
    encoding: "utf8",
    timeout: 30_000,
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });

/**
 * What the pull request changes against its base. Azure checks out GitHub's
 * merge commit, whose first parent is the base branch tip; the checkout needs
 * a depth of 2 for that parent to exist. Renames are listed as both paths, so
 * moving a source file into `docs/` still counts as a source change.
 */
function pullRequestPaths(): string[] | undefined {
  try {
    const [, ...parents] = git(["rev-list", "--parents", "--max-count=1", "HEAD"]).trim().split(" ");
    if (parents.length !== 2) return undefined;
    return git(["diff", "--name-only", "--no-renames", "-z", parents[0], "HEAD"])
      .split("\0")
      .filter((path) => path !== "");
  } catch {
    return undefined;
  }
}

const buildReason = process.env.BUILD_REASON;
const scope = decideJourneyScope(
  buildReason,
  buildReason === "PullRequest" ? pullRequestPaths() : undefined,
);
// Always exits 0: an undecidable scope runs the journeys, it does not fail the job.
console.log(`Playwright journeys ${scope.required ? "run" : "are skipped"}: ${scope.reason}.`);
console.log(`##vso[task.setvariable variable=journeysRequired]${scope.required}`);
