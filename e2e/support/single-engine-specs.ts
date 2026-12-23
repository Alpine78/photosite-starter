/**
 * Spec files that run in `desktop-chromium` only (AB#424).
 *
 * `mobile-webkit` skips these because a second engine and a phone viewport add
 * no coverage to them. A file belongs here only when **every** test in it is one of:
 *
 * - request-only: it talks to the server through Playwright's `request` and
 *   never renders anything, or
 * - a Studio component check: it renders a Studio control with
 *   `page.setContent` and never opens the site.
 *
 * Any spec that navigates the site stays in both projects, including one that
 * mixes such journeys with request-only tests. The list is explicit rather than
 * a glob, so a new spec runs in both engines until someone decides otherwise.
 * `scripts/single-engine-specs.test.mts` checks each entry.
 */
export const SINGLE_ENGINE_SPECS = [
  "client-gallery-cleanup.spec.ts",
  "reserved-namespace-hygiene.spec.ts",
  "retained-gallery-links.spec.ts",
  "sitemap-robots.spec.ts",
  "studio-client-gallery-publish.spec.ts",
  "studio-existing-client-web-images.spec.ts",
  "studio-language-controls.spec.ts",
  "studio-proof-share-controls.spec.ts",
  "studio-proof-tool-controls.spec.ts",
] as const;
