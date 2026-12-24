import { defineConfig, devices } from "@playwright/test";
import {
  appUnderTestEnvironment,
  HARNESS_BASE_URL,
  HARNESS_HOSTNAME,
  HARNESS_PORT,
} from "./e2e/support/harness-environment";
import { SINGLE_ENGINE_SPECS } from "./e2e/support/single-engine-specs";

/**
 * Public-journey test harness.
 *
 * These tests run against a **production build**, never the dev server: static
 * generation, image optimization, and metadata composition all behave
 * differently there, and those differences are exactly what a public journey
 * has to survive. `webServer` therefore builds and then serves, with the
 * harness's own environment (see `e2e/support/harness-environment.ts`) applied
 * to both halves.
 *
 * Browser-free domain, adapter, and validation tests belong in Vitest
 * (`src/**\/*.test.ts`). This layer is for what only a browser can prove.
 *
 * Every knob below is set explicitly. A hidden default that differs between a
 * laptop and a pipeline agent turns a red build into an argument about the
 * environment instead of about the change.
 */

/** Azure Pipelines sets TF_BUILD; CI is the cross-provider convention. */
const isContinuousIntegration = Boolean(process.env.CI || process.env.TF_BUILD);

/**
 * A handful of spec files (`services.spec.ts`, `sitemap-robots.spec.ts`) call
 * a `src/lib` seam function (`getServices`) directly, in the test runner's
 * own process, to derive the fixture data a journey asserts against — not
 * through a request to the running app. `getServices` reads
 * `getDeploymentConfig()`, so this process needs the same settings the
 * harness gives the app under test, or that direct call fails before any
 * assertion runs. Applying the harness environment here, not only to
 * `webServer.env` below, is what keeps a spec's own "expected" data and the
 * app's actual rendered output reading from one identical configuration.
 *
 * This mutates `process.env` for every worker process this config spawns,
 * not only the two spec files above (AB#139 correction: an earlier version
 * of this comment scoped the justification to just those two, which no
 * longer matched what the code actually does once more specs existed). That
 * is deliberate, not merely tolerated: `appUnderTestEnvironment`'s values are
 * harness-owned, non-secret, deterministic test constants — the exact same
 * values `webServer.env` already gives the running application for every
 * spec in this suite — so any spec reading one of these keys from
 * `process.env` directly sees the one truth the whole harness already
 * assumes, never a real credential or an environment-dependent value that
 * could vary by who runs the suite.
 */
Object.assign(process.env, appUnderTestEnvironment);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",

  // Tests share no state, so they may run in any order and in parallel.
  fullyParallel: true,
  // CI runs on the self-hosted agent and passes `--workers=$(ciE2eWorkers)`
  // (4, `azure-pipelines.yml`), which overrides this value. The CI fallback of 2
  // applies only to a CI-flagged run without that flag; locally it is four, where
  // iteration speed is the point. The server under test shares the machine.
  workers: isContinuousIntegration ? 2 : 4,
  /**
   * One retry in CI surfaces flake as a "flaky" result instead of a red build,
   * while still reporting it. Locally a failure should just fail, immediately.
   *
   * **Kept, deliberately, after AB#146**, and the distinction that story asks
   * for is worth stating plainly. The contention flake it reported had a
   * measured cause and a fix (see `expect` below); the suite now passes five
   * consecutive local runs at the default worker count with no retries at all.
   *
   * Two residual failures occur only under deliberate CPU oversubscription and
   * have not reproduced in the supported default run. They are recorded as
   * stress observations, not known default-suite flakiness. The CI retry
   * remains defence against variable agent contention.
   */
  retries: isContinuousIntegration ? 1 : 0,
  // A `test.only` left in a commit would silently shrink the gate.
  forbidOnly: isContinuousIntegration,
  // AB#423: a broadly broken pull request stops early instead of retrying and
  // timing out its way through the whole suite. Main always runs to the end.
  maxFailures: process.env.BUILD_REASON === "PullRequest" ? 20 : 0,
  /**
   * Bounds a hung pipeline job. Unset locally, where a debugging session is
   * allowed to take as long as it takes.
   *
   * **Raised from 15 to 30 minutes** after the suite's own growth (AB#157 alone
   * added ~90 tests across two engines) outran the old bound: build #329
   * (2026-09-13, CI, 2 workers) hit the 15-minute wall with only 441 of 582
   * tests resolved — the 15 reported failures were every one the same symptom,
   * `page.goto` timing out at the same wall-clock instant across unrelated
   * spec files, and 141 tests never started at all. That is the global
   * timeout tearing the run down mid-flight, not 15 independent bugs: none of
   * the 414 that did complete failed. Extrapolating that throughput
   * (441 tests / 15 min) put the full suite at roughly 20 minutes; 30 minutes
   * keeps a real hang bounded while leaving headroom for day-to-day hosted-agent
   * variance instead of chasing the measurement to the minute.
   */
  globalTimeout: isContinuousIntegration ? 30 * 60 * 1000 : undefined,

  // A hosted agent is slower than a laptop, and the first request to a freshly
  // started server pays for whatever it has not warmed up yet.
  timeout: isContinuousIntegration ? 60_000 : 30_000,
  /**
   * Ten seconds, not five — a reasoned change, and the measurement behind it
   * (AB#146).
   *
   * The suite failed intermittently under its own parallelism, a different test
   * each run, every one passing alone. Reproduced deliberately by running it
   * with four extra CPU consumers on a four-performance-core machine: **two of
   * three runs failed, five distinct tests**, and every failure was an
   * assertion waiting for a *client-side* effect — a click-to-load iframe, an
   * appended grid slice, an `aria-expanded` flip, an outgoing request.
   *
   * The trace says where the time went, and it is not the server: for the most
   * frequent failure the navigation took 270 ms and the click 17 ms, then the
   * expectation burned 5 086 ms and gave up. Every script arrived `200`. What
   * ran out was the browser's own main thread — the suite runs four workers, a
   * `next start` server, and the runner on four performance cores, so
   * time-to-interactive stretches well past a budget set for a DOM assertion.
   *
   * So five seconds was never a measurement, it was an assumption: that an
   * expectation only has to outlast a render. For anything that waits on
   * hydration it also has to outlast the suite's own contention.
   *
   * Deliberately **not** the two alternatives. Lowering `workers` would trade
   * the iteration speed this config values for a machine-specific number that
   * says nothing about why. Raising the per-test `timeout` would not have
   * helped at all: these failures were `expect` budgets expiring, not tests
   * overrunning. This value is also raised in CI as well as locally, because
   * the cause is contention rather than a slow agent, and a hosted agent
   * running two workers on two cores is contended in exactly the same way.
   */
  expect: { timeout: 10_000 },

  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
    // Consumed by the pipeline's PublishTestResults task.
    ["junit", { outputFile: "test-results/junit.xml" }],
    // AB#377: the pipeline reads `stats.flaky` to keep the traces of tests that
    // only passed on retry, which a green run would otherwise discard.
    ["json", { outputFile: "test-results/results.json" }],
  ],

  use: {
    baseURL: HARNESS_BASE_URL,
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
    // Failure diagnostics: the trace already carries the DOM snapshots,
    // console output, and network log, so no video is recorded on top of it.
    // Everything they capture is the project's own mock content served by a
    // harness environment that holds no credentials.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },

  // Two engines, two viewport classes, two browser downloads. Blink and WebKit
  // are what a photography site's visitors actually run, and WebKit is the only
  // engine on iOS; the mobile project also exercises the compact header, which
  // is a different navigation path rather than the same one made narrower.
  // Firefox is left out deliberately: it shares no rendering behaviour that the
  // other two would miss here, and it would cost install time on every run.
  projects: [
    { name: "desktop-webkit-article-sections", use: { ...devices["Desktop Safari"] }, testMatch: "**/article-end-sections.spec.ts" },
    { name: "mobile-chromium-article-sections", use: { ...devices["Pixel 7"] }, testMatch: "**/article-end-sections.spec.ts" },
    { name: "desktop-webkit-reading-position", use: { ...devices["Desktop Safari"] }, testMatch: "**/article-reading-position.spec.ts" },
    { name: "mobile-chromium-reading-position", use: { ...devices["Pixel 7"] }, testMatch: "**/article-reading-position.spec.ts" },
    { name: "desktop-webkit-contents", use: { ...devices["Desktop Safari"] }, testMatch: "**/content-reading-layout.spec.ts" },
    { name: "desktop-webkit-body-images", use: { ...devices["Desktop Safari"] }, testMatch: "**/content-body-lightbox.spec.ts" },
    { name: "mobile-chromium-body-images", use: { ...devices["Pixel 7"] }, testMatch: "**/content-body-lightbox.spec.ts" },
    { name: "desktop-webkit-tab-fragment", use: { ...devices["Desktop Safari"] }, testMatch: "**/content-tab-fragment.spec.ts" },
    { name: "mobile-chromium-tab-fragment", use: { ...devices["Pixel 7"] }, testMatch: "**/content-tab-fragment.spec.ts" },
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Everything except the specs a second engine adds nothing to (AB#424).
      // Anchored to `e2e/`, so a nested spec that shares a file name still runs.
      name: "mobile-webkit",
      testIgnore: SINGLE_ENGINE_SPECS.map((name) => `**/e2e/${name}`),
      use: { ...devices["iPhone 15"] },
    },
    {
      name: "desktop-webkit-reading-address",
      testMatch: "**/content-reading-address.spec.ts",
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "mobile-chromium-reading-address",
      testMatch: "**/content-reading-address.spec.ts",
      use: { ...devices["Pixel 7"] },
    },
    {
      // AB#291 verifies a real native touch drag in Blink as well as WebKit's
      // mobile touch tap, without duplicating unrelated public journeys.
      name: "mobile-chromium-comparison",
      testMatch: "**/image-comparison.spec.ts",
      use: { ...devices["Pixel 7"] },
    },
    {
      // AB#251 also checks mobile Blink without duplicating the full matrix.
      name: "mobile-chromium-lightbox",
      testMatch: "**/gallery-lightbox-continuity.spec.ts",
      use: { ...devices["Pixel 7"] },
    },
  ],

  webServer: {
    // Build first, then serve: `next start` refuses to run without a build, so
    // the suite can never silently test a stale one.
    command: `npm run build && npm run start -- --hostname ${HARNESS_HOSTNAME} --port ${HARNESS_PORT}`,
    url: HARNESS_BASE_URL,
    env: appUnderTestEnvironment,
    // Covers a cold build on a hosted agent, not just an incremental one. The
    // build fetches the Geist fonts through next/font before self-hosting them,
    // so it is network-dependent and occasionally slow.
    timeout: 360_000,
    // Never adopt whatever happens to hold the port: a reused server would skip
    // the build and could be running different settings, or a dev server.
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    // Build and server output belong in the run log, where a failed pipeline
    // job keeps it.
    stdout: "pipe",
    stderr: "pipe",
  },
});
