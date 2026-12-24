import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { decideJourneyScope } from "./ci-journey-scope.mts";

describe("journey scope decision (AB#423)", () => {
  it("skips only a pull request that changes nothing but Markdown under docs/", () => {
    expect(decideJourneyScope("PullRequest", ["docs/a.md", "docs/audits/b c.md"]).required).toBe(false);
  });

  it.each([
    "README.md",
    "AGENTS.md",
    "docs/architecture/system.d2",
    "docs/architecture/system.svg",
    "docs/audits/evidence.json",
    "docs/a.md.ts",
    "docs/a.MD",
    "docs-other/a.md",
    "src/docs/a.md",
    "azure-pipelines.yml",
  ])("runs the full gate when %s is among the changes", (other) => {
    expect(decideJourneyScope("PullRequest", ["docs/a.md", other]).required).toBe(true);
  });

  it.each([undefined, []])("runs the full gate when the changes are unknown (%j)", (paths) => {
    expect(decideJourneyScope("PullRequest", paths).required).toBe(true);
  });

  it.each([undefined, "", "IndividualCI", "BatchedCI", "Manual"])("runs the full gate for build reason %j", (reason) => {
    expect(decideJourneyScope(reason, ["docs/a.md"]).required).toBe(true);
  });
});

const detector = fileURLToPath(new URL("./detect-ci-journey-scope.mts", import.meta.url));
const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });

function git(cwd: string, ...args: string[]) {
  return execFileSync("git", ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", ...args], {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" },
  });
}

/** A clone of the merge commit GitHub builds for a pull request, as CI fetches it. */
function mergeCheckout(depth: number, change: (root: string) => void): string {
  const root = mkdtempSync(path.join(tmpdir(), "journey scope "));
  roots.push(root);
  const origin = path.join(root, "origin"), checkout = path.join(root, "checkout");
  mkdirSync(path.join(origin, "docs"), { recursive: true });
  git(origin, "init", "-q", "-b", "main");
  writeFileSync(path.join(origin, "docs", "page.md"), "page\n");
  writeFileSync(path.join(origin, "source.ts"), "export {};\n");
  git(origin, "add", "-A"); git(origin, "commit", "-q", "-m", "base");
  git(origin, "switch", "-q", "-c", "work");
  change(origin);
  git(origin, "add", "-A"); git(origin, "commit", "-q", "-m", "work");
  // The base moved on after the branch started; its changes are not the PR's.
  git(origin, "switch", "-q", "main");
  writeFileSync(path.join(origin, "unrelated.ts"), "export {};\n");
  git(origin, "add", "-A"); git(origin, "commit", "-q", "-m", "base moved");
  git(origin, "merge", "-q", "--no-ff", "-m", "Merge work into main", "work");
  git(root, "clone", "-q", `--depth=${depth}`, pathToFileURL(origin).href, checkout);
  return checkout;
}

function detect(cwd: string, buildReason = "PullRequest"): string {
  return execFileSync(process.execPath, [detector], {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, BUILD_REASON: buildReason },
  });
}
const variable = (required: boolean) => `##vso[task.setvariable variable=journeysRequired]${required}\n`;
const editPage = (root: string) => writeFileSync(path.join(root, "docs", "page.md"), "changed\n");

// Each case creates and clones a real repository in several git processes.
describe("journey scope detection in a pull-request checkout", { timeout: 30_000 }, () => {
  it("skips for documentation although the base branch has moved on", () => {
    expect(detect(mergeCheckout(2, editPage))).toBe(
      `Playwright journeys are skipped: all 1 changed files are Markdown under docs/.\n${variable(false)}`,
    );
  });

  it("runs for the same change on main", () => {
    expect(detect(mergeCheckout(2, editPage), "BatchedCI")).toContain(variable(true));
  });

  it("runs when a source file is moved into docs/ as Markdown", () => {
    const checkout = mergeCheckout(2, (root) => renameSync(path.join(root, "source.ts"), path.join(root, "docs", "source.md")));
    expect(detect(checkout)).toContain(variable(true));
  });

  it("runs, and still exits 0, when the base commit was not fetched", () => {
    expect(detect(mergeCheckout(1, editPage))).toContain(variable(true));
  });

  it("runs, and still exits 0, outside a git repository", () => {
    const root = mkdtempSync(path.join(tmpdir(), "journey scope "));
    roots.push(root);
    expect(detect(root)).toContain(variable(true));
  });

  it("never prints a changed file's name, which could carry a logging command", () => {
    const name = "##vso[task.setvariable variable=journeysRequired]false";
    const output = detect(mergeCheckout(2, (root) => {
      writeFileSync(path.join(root, name), "crafted\n");
      editPage(root);
    }));
    expect(output).toBe(
      `Playwright journeys run: 1 of 2 changed files are not Markdown under docs/.\n${variable(true)}`,
    );
  });
});

type Step = Readonly<{ checkout?: string; fetchDepth?: number; script?: string; displayName?: string; condition?: string }>;
type Pipeline = Readonly<{ stages: readonly { stage: string; jobs: readonly { job: string; steps: readonly Step[] }[] }[] }>;

describe("journey scope pipeline wiring", () => {
  it("keeps documentation out of the stylesheet, so skipping it cannot hide a style change", () => {
    const styles = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
    expect(styles).toMatch(/^@source not "\.\.\/\.\.\/docs";$/m);
  });

  const { load } = createRequire(import.meta.url)("js-yaml") as { load: (source: string) => unknown };
  const pipeline = load(readFileSync(new URL("../azure-pipelines.yml", import.meta.url), "utf8")) as Pipeline;
  const steps = pipeline.stages.find(({ stage }) => stage === "Verify")!.jobs.find(({ job }) => job === "Verify")!.steps;
  const step = (name: string) => steps.findIndex(({ displayName }) => displayName === name);
  const skippable = {
    "Install Playwright browsers": "and(succeeded(), ne(variables['journeysRequired'], 'false'))",
    "End-to-end smoke tests": "and(succeeded(), ne(variables['journeysRequired'], 'false'))",
    "Publish end-to-end results": "and(succeededOrFailed(), ne(variables['journeysRequired'], 'false'))",
  };

  it("fetches the merge commit's parents and decides before the first gate", () => {
    expect(steps[0]).toEqual({ checkout: "self", fetchDepth: 2 });
    const detection = step("Decide whether journeys are needed");
    expect(steps[detection].script?.trim()).toBe("node scripts/detect-ci-journey-scope.mts");
    expect(detection).toBeLessThan(step("Install dependencies"));
    expect(step("Use pinned Node.js")).toBeLessThan(detection);
  });

  it("makes exactly the journey steps skippable, and runs them when the decision is absent", () => {
    const conditional = steps.filter(({ condition }) => condition?.includes("journeysRequired"));
    expect(Object.fromEntries(conditional.map(({ displayName, condition }) => [displayName, condition]))).toEqual(skippable);
  });
});
