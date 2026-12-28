/**
 * The bounded request facts Proxy carries, and the rules for reading them.
 *
 * App Router renders a `not-found.tsx` boundary with no props — no `params`, no
 * `searchParams` — and renders it *before* the page that decided to refuse the
 * request, so neither route context nor a per-request `cache()` handoff can
 * reach it. The requested path therefore arrives the only way that is left: as
 * a request header the Proxy puts there.
 *
 * Kept in its own module so the header name, the bound, and the parse rule are
 * written once and testable without a running server. `proxy.ts` writes; the
 * 404 boundary reads; nothing else should do either.
 */

import {
  resolvePrefixedRoute,
  resolveSearchRoute,
  type LocaleRouteConfig,
} from "@/lib/locale-routes";

/**
 * Project-owned and deliberately not one of the `x-forwarded-*` names a host or
 * CDN may already set, so nothing upstream can collide with it.
 */
export const REQUEST_PATH_HEADER = "x-photosite-request-path";

/**
 * Whether the refused request carried a `cursor` parameter at all.
 *
 * A flag, never the token. Cursor presence is the first necessary fact for the
 * invalid-continuation case; the 404 then resolves the path and independently
 * verifies that the content page and parameter-free gallery result are served.
 * The bit alone never authorizes a link.
 *
 * Carrying one bit rather than the value keeps the signed token out of a layer
 * that has no business holding one, and keeps the Proxy O(1).
 */
export const REQUEST_HAS_CURSOR_HEADER = "x-photosite-request-has-cursor";

/** The only value the flag is ever set to, and the only one read back as true. */
export const REQUEST_HAS_CURSOR_VALUE = "1";

/**
 * Whether the refused request carried a `section` parameter at all.
 *
 * The same one-bit shape as {@link REQUEST_HAS_CURSOR_HEADER}, for the same
 * reason: an unknown gallery section also answers 404 (ADR-0003 decision 8),
 * and its 404 needs the same return link an invalid cursor's does. `section`
 * carries no signature and is not secret, but the Proxy still transports only
 * its presence — the value plays no part in the 404 boundary's decision, and
 * carrying it would be scope the boundary does not need.
 */
export const REQUEST_HAS_SECTION_HEADER = "x-photosite-request-has-section";

/** The only value the flag is ever set to, and the only one read back as true. */
export const REQUEST_HAS_SECTION_VALUE = "1";

/**
 * Whether a pathname is inside the reserved private client-gallery namespace
 * (ADR-0014 §9): the `<prefix>` segment itself, or anything beneath it.
 *
 * The Proxy uses this to stamp ADR-0014 §6's response-hygiene headers
 * (`Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`,
 * `Referrer-Policy: no-referrer`) on the empty 404 every such path answers
 * since the protected gallery's removal (AB#313).
 *
 * `prefix` is a validated single lowercase segment
 * (`readPrivateGalleryDeployment`), so no escaping is needed; `pathname` is
 * already normalized by the time the Proxy sees it.
 */
export function isPrivateRequestPath(pathname: string, prefix: string): boolean {
  return isPathInReservedNamespace(pathname, prefix);
}

/**
 * Whether a pathname is inside the reserved **administrator** namespace
 * (ADR-0015 §1): the `<adminPrefix>` segment itself, or anything beneath it.
 *
 * Separate from {@link isPrivateRequestPath} at the call site and identical in
 * rule, which is the point — ADR-0015 §1 gives the administrator routes "the
 * same response hygiene the private namespace already does", so the two share
 * one predicate rather than two that could drift. What must never be shared is
 * the *prefix*: `readPrivateGalleryDeployment` refuses a configuration where
 * they are equal, so a path can satisfy at most one of these.
 *
 * Like the customer namespace, the prefix stays reserved after the removal
 * (AB#313), and a request here is a 404 that must not be indexed, cached, or
 * leak a referrer.
 */
export function isPrivateAdminRequestPath(
  pathname: string,
  adminPrefix: string,
): boolean {
  return isPathInReservedNamespace(pathname, adminPrefix);
}

/**
 * The shared rule behind both reserved namespaces. `prefix` is a validated
 * single lowercase segment (`readPrivateGalleryDeployment`), so no escaping is
 * needed; `pathname` is already normalized by the time the Proxy sees it.
 */
function isPathInReservedNamespace(pathname: string, prefix: string): boolean {
  return pathname === `/${prefix}` || pathname.startsWith(`/${prefix}/`);
}

/**
 * The literal root segment the removed protected gallery's customer routes were
 * rewritten onto. The implementation was removed under AB#313; the segment
 * stays reserved (`public-routes.ts`), so no clone can configure it as a
 * prefix, locale prefix or story namespace, and the Proxy answers every path
 * beneath it with the same empty 404 as the configured namespaces.
 */
export const PRIVATE_GALLERY_INTERNAL_SEGMENT = "private-gallery";

export function isPrivateGalleryInternalPath(pathname: string): boolean {
  return (
    pathname === `/${PRIVATE_GALLERY_INTERNAL_SEGMENT}` ||
    pathname.startsWith(`/${PRIVATE_GALLERY_INTERNAL_SEGMENT}/`)
  );
}

/**
 * The retired administrator counterpart of
 * {@link PRIVATE_GALLERY_INTERNAL_SEGMENT} (ADR-0015 §1), reserved and answered
 * on the same terms.
 */
export const PRIVATE_GALLERY_ADMIN_INTERNAL_SEGMENT = "private-gallery-admin";

export function isPrivateGalleryAdminInternalPath(pathname: string): boolean {
  return (
    pathname === `/${PRIVATE_GALLERY_ADMIN_INTERNAL_SEGMENT}` ||
    pathname.startsWith(`/${PRIVATE_GALLERY_ADMIN_INTERNAL_SEGMENT}/`)
  );
}

const ROUTE_SEGMENT_PATTERN = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;

function matchesRouteSegment(value: string | undefined, expected: string): boolean {
  return (
    value !== undefined &&
    ROUTE_SEGMENT_PATTERN.test(value) &&
    value.toLowerCase() === expected
  );
}

/**
 * Whether a pathname could belong to one configured public story route space.
 *
 * Proxy needs this one routing fact only for a trailing-slash request. Story
 * routes perform their own normalization so a cursor can be validated before a
 * 308 and multiple spelling defects collapse in one hop; every other route
 * keeps Next.js's ordinary slash normalization. This does not resolve content
 * and cannot say whether the path actually exists.
 */
/**
 * A search-route request naming a keyword selection (ADR-0012 §8). Next's slash redirect runs
 * before a route can validate one, and an invalid selection or cursor is never redirected.
 */
export function isKeywordSelectionRequest(
  config: LocaleRouteConfig,
  pathname: string,
  searchParams: URLSearchParams,
): boolean {
  return keywordSelectionLocale(config, pathname, searchParams) !== undefined;
}

/** The locale whose search route such a request reaches, in any accepted spelling of the path. */
export function keywordSelectionLocale(
  config: LocaleRouteConfig,
  pathname: string,
  searchParams: URLSearchParams,
): string | undefined {
  if (!isCarryableRequestPath(pathname)) return undefined;
  if ((searchParams.get("keywords") ?? "").split(",").every((token) => token.trim() === "")) return undefined;
  const [prefix, ...rest] = pathname.split("/").filter((segment) => segment !== "");
  if (prefix === undefined) return undefined;
  const defaultRoute = config.byLocale.get(config.defaultLocale);
  const resolved = resolveSearchRoute(config, prefix, rest);
  if (resolved !== undefined) return resolved.locale;
  const redundant = defaultRoute !== undefined && resolvePrefixedRoute(config, prefix, rest).kind === "redundant-default-prefix" && matchesRouteSegment(rest[0], defaultRoute.searchNamespace) && rest.length === 1;
  return redundant ? defaultRoute.locale : undefined;
}

export function isPotentialStoryRequestPath(
  config: LocaleRouteConfig,
  pathname: string,
): boolean {
  if (!isCarryableRequestPath(pathname)) return false;

  const segments = pathname.split("/").filter((segment) => segment !== "");
  const [prefix, ...rest] = segments;
  if (prefix === undefined) return false;

  const defaultRoute = config.byLocale.get(config.defaultLocale);
  if (defaultRoute === undefined) return false;

  const resolution = resolvePrefixedRoute(config, prefix, rest);
  if (resolution.kind === "localized") {
    const localeRoute = config.byLocale.get(resolution.locale);
    return (
      localeRoute !== undefined &&
      matchesRouteSegment(resolution.segments[0], localeRoute.storyNamespace)
    );
  }

  if (resolution.kind === "redundant-default-prefix") {
    return matchesRouteSegment(rest[0], defaultRoute.storyNamespace);
  }

  return matchesRouteSegment(prefix, defaultRoute.storyNamespace);
}

/**
 * Longest path the Proxy will copy.
 *
 * Request headers are a bounded resource — an oversized one produces a 431 —
 * and the only paths this exists to serve are public content routes, which
 * ADR-0003 caps at a story namespace plus five category levels and a slug. A
 * longer path is not one of those, so the header is omitted rather than
 * truncated: a truncated path could name a *different*, real route, and the 404
 * would then offer a link to a page the visitor never asked for.
 */
export const MAX_REQUEST_PATH_LENGTH = 512;

/**
 * An absolute, same-origin, single-line path.
 *
 * The second character matters as much as the first: `//example.com/x` is a
 * path by shape and a *protocol-relative URL* to a browser, so a link built
 * from one would leave the site. A backslash is refused anywhere for the same
 * reason — browsers normalize `/\example.com` the same way. Query and fragment
 * are excluded because the Proxy carries neither.
 */
const REQUEST_PATH_PATTERN = /^\/(?![/\\])[^\s?#\\]*$/;

/**
 * Whether this path may be carried in the header.
 *
 * The Proxy checks it before writing so a malformed or oversized value never
 * becomes a header, and the reader checks it again: the two run in different
 * runtimes, and the reader must not assume the writer was the only source.
 */
export function isCarryableRequestPath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length <= MAX_REQUEST_PATH_LENGTH &&
    REQUEST_PATH_PATTERN.test(path)
  );
}

/**
 * The requested path this header names, or `undefined` when it carries nothing
 * usable.
 *
 * A client may send this header name itself. The Proxy overwrites it on every
 * matched request, so what arrives here is the Proxy's value — but this
 * validates anyway, because a request that never matched the Proxy (an excluded
 * path, or a deployment whose Proxy did not run) would otherwise pass a
 * visitor-supplied string to whatever reads it.
 */
export function readRequestPath(
  value: string | null | undefined,
): string | undefined {
  if (typeof value !== "string") return undefined;
  return isCarryableRequestPath(value) ? value : undefined;
}

/**
 * Whether the Proxy flagged this request as carrying a cursor.
 *
 * Exact-match on the single value the Proxy writes, so anything else — a
 * client's own guess at the header, an empty string, a truthy-looking word —
 * reads as absent.
 */
export function readRequestHasCursor(value: string | null | undefined): boolean {
  return value === REQUEST_HAS_CURSOR_VALUE;
}

/**
 * Whether the Proxy flagged this request as carrying a `section` parameter.
 *
 * Exact-match on the single value the Proxy writes, same as
 * {@link readRequestHasCursor} and for the same reason.
 */
export function readRequestHasSection(value: string | null | undefined): boolean {
  return value === REQUEST_HAS_SECTION_VALUE;
}
