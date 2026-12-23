import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import {
  resolveLegacyGoneLanguage,
  resolveLegacyGoneRoute,
} from "../src/lib/legacy-redirects";
import {
  ALREADY_LIVE_LEGACY_PATHS,
  EXCLUDED_LEGACY_PATHS,
  PENDING_LEGACY_PATHS,
} from "../src/lib/legacy-redirects-tracking";
import {
  PUBLISHED_CONTENT_REDIRECT_ENTRIES,
  PUBLISHED_SERVICE_REDIRECT_ENTRIES,
  REMAINING_LEGACY_REDIRECT_ENTRIES,
  RETIRED_TAG_PATHS,
  RETIRED_PROFILE_PATHS,
  RETIRED_SITEMAP_ALIAS_PATHS,
  STRUCTURAL_REDIRECT_ENTRIES,
} from "../src/lib/legacy-redirects-data";
import { buildLocaleRouteConfig } from "../src/lib/locale-routes";
import { expect, test } from "./support/fixtures";
import {
  appUnderTestEnvironment,
  DEFAULT_STORY_NAMESPACE,
  PREFIXED_LOCALE,
} from "./support/harness-environment";


/**
 * AB#19's decided rows against the production build the harness serves.
 *
 * `legacy-redirects.test.ts` and `legacy-redirects-data.test.ts` already
 * prove the registry's own logic and its completeness against the crawl
 * inventory in isolation; this journey proves the real Next.js Proxy
 * actually answers with a genuine 410 for a sample of the decided rows, in
 * the locale the request path itself names (Finnish for an unprefixed
 * source, English for an `/en/...` one) rather than always the deployment's
 * default — not just that `resolveLegacyRedirect` returns the right value —
 * and that this pass did not widen what 404s: a pending row (no decision
 * yet), an excluded row, and a legacy-shaped path the crawl never saw all
 * still get the site's ordinary not-found behavior.
 *
 * `STRUCTURAL_REDIRECT_ENTRIES` (added 2026-09-13) is this registry's first
 * `redirect`-kind data, so the 301 journey below is no longer a deliberate
 * gap: each row's target is proven to answer 200 in the harness's own
 * locale configuration, not just that `resolveLegacyRedirect` names the
 * right string. The harness deliberately runs an inverted locale
 * configuration from production's real first-site deployment (English
 * default and unprefixed, Finnish prefixed — see `harness-environment.ts`),
 * so this journey proves the redirect *mechanism* generically; the
 * same-language, non-blanket justification for each specific row is
 * recorded against the real production locale configuration in
 * `legacy-redirects-data.ts`'s own comment instead, since only that
 * deployment's actual locale assignment makes the justification meaningful.
 */

/**
 * The same locale route configuration the harness's own deployment settings
 * describe (`sitemap-robots.spec.ts` builds it the same way), so the
 * expected locale below comes from the harness's actual wiring rather than
 * from this project's production locale assignment — which the harness
 * deliberately inverts (English default, Finnish prefixed) precisely so a
 * test cannot get away with assuming production's specific layout.
 */
const harnessLocaleRoutes = buildLocaleRouteConfig({
  locales: [
    {
      locale: appUnderTestEnvironment.SITE_LOCALE,
      prefix: null,
      storyNamespace: DEFAULT_STORY_NAMESPACE,
    },
    {
      locale: PREFIXED_LOCALE.prefix,
      prefix: PREFIXED_LOCALE.prefix,
      storyNamespace: PREFIXED_LOCALE.storyNamespace,
    },
  ],
  reservedRootSegments: ["services"],
  reservedLocaleRouteSegments: ["services"],
});

const GONE_COPY_BY_LANGUAGE = {
  fi: { heading: "410 Sivu poistettu", linkName: "Etusivulle" },
  en: { heading: "410 Gone", linkName: "Go to the homepage" },
} as const;

/**
 * None of `RETIRED_TAG_PATHS` start with the harness's prefixed locale's own
 * prefix (production's tag pages are `/component/...` and
 * `/en/component/...`; the harness's prefixed locale is `fi`, not `en`), so
 * every sample here resolves to the harness's *default* locale regardless of
 * path — proving the wiring is correct for at least one real locale
 * end-to-end, including its link back to that locale's own home page.
 * `resolveLegacyGoneRoute` and `buildLegacyGoneHtml`'s own Vitest suites are
 * what prove path-to-locale selection and the non-default-locale link target
 * (that locale's story root, not its home page, which does not exist yet)
 * across more than one configured prefix; duplicating that here would need a
 * decided row under the harness's actual prefix, which does not exist in
 * this pass's data.
 *
 * `RETIRED_TAG_PATHS` is first-site data (see `legacy-redirects-data.ts`'s
 * own comment) that a clone empties to `[]`, so every sample below is
 * `undefined` for such a clone — filtered out here rather than passed to
 * `page.goto`, which the tests below skip entirely once nothing is left to
 * sample, keeping the suite green for a clone with no legacy rows of its own
 * rather than failing before it ever reaches the application under test.
 */
const SAMPLE_GONE_PATHS = [
  RETIRED_TAG_PATHS[0],
  RETIRED_TAG_PATHS[Math.floor(RETIRED_TAG_PATHS.length / 2)],
  RETIRED_TAG_PATHS[RETIRED_TAG_PATHS.length - 1],
  RETIRED_TAG_PATHS.find((path) => path.startsWith("/en/")),
].filter((path): path is string => path !== undefined);

test("the numeric camera-review alias preserves its exact target and ordinary query state", async ({ request, baseURL }) => {
  const entry = PUBLISHED_CONTENT_REDIRECT_ENTRIES.find((row) => row.source === "/blogi/370-fujifilm-x-pro2");
  test.skip(entry === undefined, "no numeric camera-review legacy row in this clone");
  if (!entry || entry.outcome.kind !== "redirect") return;
  const response = await request.get(`${entry.source}?4738&utm_source=legacy`, { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  const destination = new URL(response.headers().location, baseURL);
  expect(destination.pathname).toBe("/tarinat/blogi/fujifilm-x-pro2");
  expect(destination.search).toBe("?4738&utm_source=legacy");
});

test("retired commenter profiles are gone and unavailable articles use explicit category notices", async ({ request, baseURL }) => {
  test.skip(RETIRED_PROFILE_PATHS.length === 0, "no retired profile migration rows in this clone");
  for (const source of RETIRED_PROFILE_PATHS) {
    const response = await request.get(source, { maxRedirects: 0 });
    expect(response.status()).toBe(410);
    expect(response.headers().location).toBeUndefined();
  }
  const rows = PUBLISHED_CONTENT_REDIRECT_ENTRIES.filter((row) => row.outcome.kind === "redirect" && row.outcome.fallbackNotice !== undefined);
  for (const row of rows) {
    if (row.outcome.kind !== "redirect") continue;
    const response = await request.get(`${row.source}?cursor=stale&legacy-notice=wrong&4738`, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    const destination = new URL(response.headers().location, baseURL);
    expect(destination.pathname).toBe(row.outcome.target);
    expect(destination.search).toBe("?4738&legacy-notice=content-unavailable");
  }
});

test("a decided legacy tag page answers 410 with an accessible body in the request's own locale", async ({
  page,
}) => {
  test.skip(
    SAMPLE_GONE_PATHS.length === 0,
    "no decided legacy rows in this clone's data",
  );

  for (const path of SAMPLE_GONE_PATHS) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    const expectedRoute = resolveLegacyGoneRoute(harnessLocaleRoutes, path);
    const expectedLanguage = resolveLegacyGoneLanguage(expectedRoute.locale);
    const copy = GONE_COPY_BY_LANGUAGE[expectedLanguage];

    expect(response?.status(), path).toBe(410);
    expect(response?.headers()["content-type"]).toContain("text/html");
    expect(response?.headers()["content-language"]).toBe(expectedLanguage);
    expect(response?.headers()["cache-control"]).toContain("max-age=3600");
    expect(
      await page.evaluate(() => document.documentElement.lang),
      path,
    ).toBe(expectedLanguage);

    await expect(
      page.getByRole("heading", { name: copy.heading }),
    ).toBeVisible();
    const homeLink = page.getByRole("link", { name: copy.linkName });
    await expect(homeLink).toBeVisible();
    await expect(homeLink).toHaveAttribute(
      "href",
      expectedRoute.isDefault ? "/" : `${expectedRoute.basePath}/${expectedRoute.storyNamespace}`,
    );
  }
});

test("a decided legacy tag page's query string rides through unexamined", async ({
  page,
}) => {
  test.skip(
    RETIRED_TAG_PATHS.length === 0,
    "no decided legacy rows in this clone's data",
  );

  const response = await page.goto(`${RETIRED_TAG_PATHS[0]}?start=20`, {
    waitUntil: "domcontentloaded",
  });

  expect(response?.status()).toBe(410);
});

test("a numeric gallery lightbox query state (the crawl's own /?4738 shape) does not change a decided legacy path's outcome", async ({
  page,
}) => {
  test.skip(
    RETIRED_TAG_PATHS.length === 0,
    "no decided legacy rows in this clone's data",
  );

  // A bare, key-less numeric flag — Joomla's own per-image lightbox query
  // state, layered on a page URL rather than a distinct crawled route (see
  // `legacy-redirects-tracking.ts`). A 410 has no destination URL to rewrite,
  // so the only assertion available at this layer is that the response is
  // still the row's own decided outcome; `legacy-redirects.test.ts` proves
  // the byte-for-byte forwarding a future `redirect` row would need.
  const response = await page.goto(`${RETIRED_TAG_PATHS[0]}?4738`, {
    waitUntil: "domcontentloaded",
  });

  expect(response?.status()).toBe(410);
});

test("a decided legacy path's trailing-slash variant still resolves to the same outcome in one extra hop, not a chain onto a live target", async ({
  page,
}) => {
  test.skip(
    RETIRED_TAG_PATHS.length === 0,
    "no decided legacy rows in this clone's data",
  );

  const navigationStatuses: number[] = [];
  page.on("response", (response) => {
    if (response.request().isNavigationRequest()) {
      navigationStatuses.push(response.status());
    }
  });

  const response = await page.goto(`${RETIRED_TAG_PATHS[0]}/`, {
    waitUntil: "domcontentloaded",
  });

  expect(response?.status()).toBe(410);
  // The generic trailing-slash normalization redirect, then the terminal
  // 410 — never a redirect landing on another redirect.
  expect(navigationStatuses).toEqual([308, 410]);
});

test("a decided structural redirect answers 301 and lands directly on its declared target, never through another legacy row", async ({
  page,
}) => {
  test.skip(
    STRUCTURAL_REDIRECT_ENTRIES.length === 0,
    "no decided structural redirect rows in this clone's data",
  );

  for (const entry of STRUCTURAL_REDIRECT_ENTRIES) {
    if (entry.outcome.kind !== "redirect") continue;
    const target = entry.outcome.target;

    // A fresh page per row, so each row's own response listener cannot see
    // another row's navigation.
    const rowPage = await page.context().newPage();
    const navigationStatuses: number[] = [];
    rowPage.on("response", (response) => {
      if (response.request().isNavigationRequest()) {
        navigationStatuses.push(response.status());
      }
    });

    const response = await rowPage.goto(entry.source, {
      waitUntil: "domcontentloaded",
    });

    expect(response?.status(), entry.source).toBe(200);
    expect(new URL(rowPage.url()).pathname, entry.source).toBe(target);
    // One redirect hop straight to the target — never a second 301 landing
    // on another decided row (ADR-0003 decision 9: "aliases resolve
    // directly to the final target, never through another legacy URL").
    expect(navigationStatuses, entry.source).toEqual([301, 200]);

    await rowPage.close();
  }
});

test("a decided published-content redirect answers 301 with its direct declared target", async ({
  request,
}) => {
  test.skip(
    PUBLISHED_CONTENT_REDIRECT_ENTRIES.length === 0,
    "no decided published-content redirect rows in this clone's data",
  );

  for (const entry of PUBLISHED_CONTENT_REDIRECT_ENTRIES) {
    if (entry.outcome.kind !== "redirect") continue;

    // The harness intentionally contains no first-site Production content,
    // so stop at the Proxy's response here. The registry's data test holds
    // the target allowlist; the protected Production candidate verifies that
    // each declared content target itself answers 200 before this row lands.
    const response = await request.get(entry.source, { maxRedirects: 0 });
    const location = response.headers()["location"];

    expect(response.status(), entry.source).toBe(301);
    expect(location, entry.source).toBeDefined();
    const destination = new URL(location!, "https://e2e.photosite-starter.test");
    expect(destination.pathname, entry.source).toBe(entry.outcome.target);
    expect(destination.search, entry.source).toBe(entry.outcome.fallbackNotice === undefined
      ? "" : "?legacy-notice=content-unavailable");
  }
});

test("a decided service redirect preserves its direct target and query policy", async ({
  request,
}) => {
  test.skip(
    PUBLISHED_SERVICE_REDIRECT_ENTRIES.length === 0,
    "no decided service redirect rows in this clone's data",
  );
  for (const entry of PUBLISHED_SERVICE_REDIRECT_ENTRIES) {
    if (entry.outcome.kind !== "redirect") continue;
    // Target content is separately verified on Production; this generic
    // harness proves the actual Proxy response without following it to CMS.
    const response = await request.get(
      `${entry.source}?cursor=old-token&section=old-section&utm_source=legacy`,
      { maxRedirects: 0 },
    );
    expect(response.status(), entry.source).toBe(301);
    const location = response.headers()["location"];
    expect(location, entry.source).toBeDefined();
    const destination = new URL(location!, "https://e2e.photosite-starter.test");
    expect(destination.pathname, entry.source).toBe(entry.outcome.target);
    expect(destination.search, entry.source).toBe("?utm_source=legacy");
  }
});

test("a decided published-content redirect retains unrelated query parameters and strips Joomla-era gallery state", async ({
  request,
}) => {
  const entry = PUBLISHED_CONTENT_REDIRECT_ENTRIES.find(
    (candidate) => candidate.outcome.kind === "redirect" && candidate.outcome.fallbackNotice === undefined,
  );
  test.skip(
    entry === undefined,
    "no decided published-content redirect rows in this clone's data",
  );
  if (entry === undefined || entry.outcome.kind !== "redirect") return;

  const response = await request.get(
    `${entry.source}?cursor=old-token&section=old-section&utm_source=legacy`,
    { maxRedirects: 0 },
  );
  const location = response.headers()["location"];

  expect(response.status()).toBe(301);
  expect(location).toBeDefined();
  const destination = new URL(location!, "https://e2e.photosite-starter.test");
  expect(destination.pathname).toBe(entry.outcome.target);
  expect(destination.search).toBe("?utm_source=legacy");
});

test("a decided structural redirect's query string rides through unexamined", async ({
  page,
}) => {
  const entry = STRUCTURAL_REDIRECT_ENTRIES.find(
    (candidate) => candidate.outcome.kind === "redirect",
  );
  test.skip(
    entry === undefined,
    "no decided structural redirect rows in this clone's data",
  );
  if (entry === undefined || entry.outcome.kind !== "redirect") return;

  await page.goto(`${entry.source}?start=20`, {
    waitUntil: "domcontentloaded",
  });

  const landedUrl = new URL(page.url());
  expect(landedUrl.pathname).toBe(entry.outcome.target);
  expect(landedUrl.searchParams.get("start")).toBe("20");
});

test("a slash variant normalizes before its exact published-service redirect", async ({ request, baseURL }) => {
  const entry = PUBLISHED_SERVICE_REDIRECT_ENTRIES.find(row => !row.source.endsWith("/"));
  test.skip(entry === undefined, "no migration service rows in this clone");
  if (!entry || entry.outcome.kind !== "redirect") return;
  const normalized = await request.get(`${entry.source}/`, { maxRedirects: 0 });
  expect(normalized.status()).toBe(308);
  expect(new URL(normalized.headers().location, baseURL).pathname).toBe(entry.source);
  const redirected = await request.get(entry.source, { maxRedirects: 0 });
  expect(redirected.status()).toBe(301);
  expect(new URL(redirected.headers().location, baseURL).pathname).toBe(entry.outcome.target);
});

test("every final source decision resolves directly from its own source", async ({ request, baseURL }, testInfo) => {
  test.skip(REMAINING_LEGACY_REDIRECT_ENTRIES.length === 0, "no final legacy source decisions in this clone");
  // The rows share one test budget, so it grows with the list; the per-request
  // limit equals the configured `actionTimeout` and keeps one hung row bounded.
  const requestTimeout = 10_000;
  testInfo.setTimeout(testInfo.timeout + REMAINING_LEGACY_REDIRECT_ENTRIES.length * requestTimeout);
  // One test for the whole list (AB#424). Each row is its own step with soft
  // assertions, so one wrong row names its source and does not hide the others.
  for (const { source, outcome } of REMAINING_LEGACY_REDIRECT_ENTRIES) {
    await test.step(source, async () => {
      try {
        if (outcome.kind !== "redirect") throw new Error("expected a reviewed redirect");
        const response = await request.get(`${source}?4738&topic=retained&legacy-notice=untrusted`, {
          maxRedirects: 0,
          timeout: requestTimeout,
        });
        expect.soft(response.status(), source).toBe(301);
        const location = new URL(response.headers().location ?? "", baseURL);
        expect.soft(location.pathname, source).toBe(outcome.target);
        expect.soft(location.searchParams.has("4738"), source).toBe(true);
        expect.soft(location.searchParams.get("topic"), source).toBe("retained");
        expect.soft(location.searchParams.getAll("legacy-notice"), source).toEqual(outcome.fallbackNotice ? ["content-unavailable"] : ["untrusted"]);
      } catch (error) {
        // A failed request or an unparseable Location must not end the loop.
        expect.soft(error, source).toBeUndefined();
      }
    });
  }
});

test("a pending legacy path has no decided outcome yet and answers the ordinary 404", async ({
  page,
}) => {
  // The first site's /en/ is pending on the old Production artifact, but the
  // inverted synthetic locale table already normalizes it to its live home.
  // Choose a genuinely unknown fixture page; the owner-run checker still
  // treats every pending source, including that alias, as incomplete.
  const source = PENDING_LEGACY_PATHS.find((path) => path.replace(/\/+$/u, "") !==
    `/${harnessLocaleRoutes.defaultLocale.split("-")[0]}`);
  test.skip(source === undefined, "no pending unknown fixture page in this clone");
  if (source === undefined) return;

  const response = await page.goto(source, {
    waitUntil: "domcontentloaded",
  });

  expect(response?.status()).toBe(404);
});

test("an excluded legacy path (Joomla's own error page) answers the ordinary 404, not a redirect or a 410", async ({
  page,
}) => {
  for (const path of EXCLUDED_LEGACY_PATHS) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), path).toBe(404);
  }
});

test("an already-live legacy path serves the current route, not a legacy outcome", async ({
  page,
}) => {
  for (const path of ALREADY_LIVE_LEGACY_PATHS) {
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.status(), path).toBe(200);
  }
});

test("a legacy-shaped path the crawl never saw still gets the site's ordinary 404", async ({
  page,
}) => {
  const response = await page.goto(
    "/component/tags/tag/definitely-not-a-real-tag",
    { waitUntil: "domcontentloaded" },
  );

  expect(response?.status()).toBe(404);
});

test("the owner-run checker reports all decisions and cannot approve a mapping with pending paths", async ({ baseURL }) => {
  test.skip(PENDING_LEGACY_PATHS.length === 0, "no pending legacy rows in this clone");
  const run = promisify(execFile);
  const result = await run(process.execPath, [
    resolve("scripts/verify-legacy-redirects.mts"),
    "check", baseURL!, appUnderTestEnvironment.SITE_CANONICAL_BASE_URL,
  ]).then(
    (value) => ({ ...value, code: 0 }),
    (error: { code: number; stdout: string; stderr: string }) => error,
  );
  expect(result.code).toBe(1);
  const report = JSON.parse(result.stdout);
  expect(report.counts.pending).toBe(PENDING_LEGACY_PATHS.length);
  expect(report.verification.status).not.toBe("passed");
  expect(report.verification.results).toHaveLength(report.distinctPathCount - report.counts.pending);
  expect(report.verification.results.some((row: { issues: string[] }) => row.issues.includes("probe-failed"))).toBe(false);
});


test("owner-retired sitemap aliases answer 410 without redirecting", async ({ page, request }) => {
  test.skip(RETIRED_SITEMAP_ALIAS_PATHS.length === 0, "no retired sitemap aliases in this clone");
  for (const path of RETIRED_SITEMAP_ALIAS_PATHS) {
    const response = await page.goto(`${path}?legacy-notice=content-unavailable#retained`, { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(410);
    expect(response?.headers()["location"]).toBeUndefined();
    const route = resolveLegacyGoneRoute(harnessLocaleRoutes, path);
    const language = resolveLegacyGoneLanguage(route.locale);
    await expect(page.getByRole("heading", { name: GONE_COPY_BY_LANGUAGE[language].heading })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(path);
    expect(new URL(page.url()).hash).toBe("#retained");
  }
  const unknown = await request.get("/sivustokartta/not-in-inventory", { maxRedirects: 0 });
  expect(unknown.status()).toBe(404);
});
