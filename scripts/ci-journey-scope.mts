/**
 * Decides whether a CI run needs the Playwright journeys (AB#423).
 *
 * They are skipped for exactly one case: a pull request whose every changed
 * path is Markdown under `docs/`. No route or journey reads those files, and
 * `src/app/globals.css` keeps Tailwind from scanning them. Anything unknown runs the journeys, so a mistake costs time, never
 * coverage. The browser-free gates that do read `docs/` always run.
 */
export type JourneyScope = Readonly<{
  required: boolean;
  /** Fixed wording only: a changed file's name must never reach the CI log. */
  reason: string;
}>;

const isDocumentationMarkdown = (path: string) =>
  path.startsWith("docs/") && path.endsWith(".md");

/** @param changedPaths `undefined` when the change could not be determined. */
export function decideJourneyScope(
  buildReason: string | undefined,
  changedPaths: readonly string[] | undefined,
): JourneyScope {
  if (buildReason !== "PullRequest") {
    return { required: true, reason: "not a pull request" };
  }
  if (changedPaths === undefined || changedPaths.length === 0) {
    return { required: true, reason: "the changed files could not be determined" };
  }
  const others = changedPaths.filter((path) => !isDocumentationMarkdown(path)).length;
  if (others > 0) {
    return {
      required: true,
      reason: `${others} of ${changedPaths.length} changed files are not Markdown under docs/`,
    };
  }
  return {
    required: false,
    reason: `all ${changedPaths.length} changed files are Markdown under docs/`,
  };
}
