import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SINGLE_ENGINE_SPECS } from "../e2e/support/single-engine-specs";

/**
 * A listed spec loses its mobile WebKit run, so one that later starts to render
 * something new must leave the list instead of silently losing that coverage.
 * A listed file that no longer exists fails on the read.
 */
const source = (name: string) => readFileSync(new URL(`../e2e/${name}`, import.meta.url), "utf8");
const isStudioSpec = (name: string) => name.startsWith("studio-");
/** A test or hook that takes a browser fixture, including `playwright` for manual launches. */
const BROWSER_FIXTURE = /\(\s*\{[^}]*\b(?:page|context|browser|playwright)\b[^}]*\}[^)]*\)\s*=>/;

describe("single-engine Playwright specs", () => {
  it.each(SINGLE_ENGINE_SPECS.filter(isStudioSpec))("%s never opens the site", (name) => {
    expect(source(name)).not.toMatch(/\.goto\(/);
  });

  it.each(SINGLE_ENGINE_SPECS.filter((name) => !isStudioSpec(name)))("%s uses no browser fixture", (name) => {
    expect(source(name)).not.toMatch(BROWSER_FIXTURE);
  });

  it.each([
    "async ({ page }) => {",
    "async ({ request, context }, testInfo) => {",
    "async ({\n  browser,\n}) => {",
    "async ({ playwright, baseURL }) => {",
  ])("recognises the browser fixture in %j", (callback) => {
    expect(callback).toMatch(BROWSER_FIXTURE);
  });

  it("accepts a request-only callback", () => {
    expect("async ({ request, baseURL }) => {").not.toMatch(BROWSER_FIXTURE);
  });
});
