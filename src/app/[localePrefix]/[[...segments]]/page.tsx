import { resolveArticleEndSection, type ArticleEndSectionSelection } from "@/lib/article-end-gallery-selection";
import { isLegacyFallbackNotice, LEGACY_FALLBACK_NOTICE_PARAM } from "@/lib/legacy-redirects";
import { effectiveGalleryPresentation } from "@/lib/gallery-presentation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { CategoryBranch } from "@/components/category-branch";
import { ContentArticle } from "@/components/content-article";
import { ArticleEndGalleryContinuation } from "@/components/article-end-gallery";
import { ContentGallery } from "@/components/content-gallery";
import { GalleryItemEnquiry } from "@/components/gallery-item-enquiry";
import { JsonLd } from "@/components/json-ld";
import { ServiceDetail, ServiceListing } from "@/components/service-pages";
import { KeywordGalleryEnquiry, KeywordGalleryPage, keywordGalleryTitle } from "@/components/keyword-gallery-page";
import { SiteSearchPage } from "@/components/site-search-page";
import type { BreadcrumbStep } from "@/components/breadcrumbs";
import type { LanguageLink } from "@/components/language-switch";
import {
  getAdjacentContent,
  getCategoryListing,
  getContentPage,
  getContentRedirects,
  getContentTrees,
} from "@/lib/content";
import { ContentListingCursorError } from "@/lib/content-listing-cursor";
import {
  getArticleEndGalleryPage,
} from "@/lib/article-end-gallery";
import {
  asArticlePage,
  asGalleryPage,
  effectiveArticleAuthor,
  type ArticleContentPage,
  type ContentPage,
} from "@/lib/content-page";
import {
  getStoryRoutePath,
  getStoryRouteTrail,
  listStoryRootVersions,
  toContentLocation,
  type StoryRoute,
} from "@/lib/content-routes";
import type { ContentTree } from "@/lib/content-tree";
import {
  getBuiltInLabels,
  getDeploymentConfig,
} from "@/lib/deployment-config";
import {
  GalleryCursorError,
  GalleryOrderingStaleError,
  UnknownGallerySectionError,
  getGalleryPage,
} from "@/lib/gallery";
import { GalleryReorderingNotice } from "@/components/gallery-reordering-notice";
import { buildGalleryHref } from "@/lib/gallery-slice";
import { projectGallerySlice } from "@/lib/gallery-slice-server";
import type { GallerySectionSummary } from "@/lib/gallery-sections";
import { resolveLocalePrefixRequest } from "@/lib/locale-prefix-request";
import { getServicesContactCallToAction, getSiteSettings } from "@/lib/site-settings";
import {
  buildSearchPath,
  buildStoryPath,
  buildServicePath,
  listPublishedLocaleVersions,
  resolveLanguageSwitch,
  resolveSearchRoute,
  resolveServiceRoute,
  type LocaleRouteConfig,
  type LocaleVersion,
  type LocalizedContentTrees,
} from "@/lib/locale-routes";
import { languageName } from "@/lib/language-fallback";
import { getPageMetadata } from "@/lib/page-metadata";
import { defaultLocaleRouteExists } from "@/lib/public-routes";
import { buildArticleJsonLd } from "@/lib/structured-data";
import { buildServiceJsonLd } from "@/lib/structured-data";
import {
  getServiceLocaleVersions,
  getServiceListingLocaleVersions,
  getServiceRoute,
  getServiceRoutes,
} from "@/lib/services";
import { isServiceSlug } from "@/lib/service-routes";
import { REQUEST_PATH_HEADER, readRequestPath } from "@/lib/request-path";
import { keywordGalleryQuery, readKeywordEnquiry, resolveKeywordGalleryRoute, resolveKeywordSelection, type KeywordGalleryRoute, type KeywordSelectionRoute } from "@/lib/keyword-gallery-route";
import { readSearchRequest } from "@/lib/site-search-query";
import { HomePage, homeMetadata } from "@/components/home-page";
import { ContactPage, contactMetadata } from "@/components/contact-page";
import { buildStaticPagePath, resolveStaticPageRequest } from "@/lib/static-page-routes";
import { getStaticPageData } from "@/lib/static-pages";

/**
 * The locale-prefixed route space and everything the unprefixed static routes
 * did not claim.
 *
 * Static routes win over this dynamic segment, so what arrives here is the
 * public content tree — `<locale-base>/<story-namespace>/<category-path>` and
 * the canonical `.../<content-slug>` detail beneath it, in every configured
 * locale — plus the paths that resolve to a permanent redirect or to nothing at
 * all. `locale-prefix-request.ts` makes that decision; this file renders the
 * branch or page it names.
 *
 * Both content variants render here. They share the resolution, the breadcrumb,
 * the language switch, and the metadata, and differ in what they load: an
 * article is its body, while a gallery is a page plus one bounded page of the
 * shared AB#67 result read separately through `gallery.ts`. Which renderer runs
 * is decided by the variant the tree resolved, never by inspecting what the
 * source returned.
 */

type LocalePrefixPageProps = {
  params: Promise<{ localePrefix: string; segments?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ResolvedRequest = Awaited<ReturnType<typeof resolveRequest>>;

type ServiceRequest = {
  readonly locale: string;
  readonly segments: readonly string[];
  readonly config: LocaleRouteConfig;
};

/**
 * The existing catch-all owns both the unprefixed route space and every
 * locale-prefixed route space. Resolve a configured service namespace here,
 * before handing other paths to the story resolver. Keeping both service and
 * story dispatch in this one route avoids a structurally broader
 * `[localePrefix]/[serviceNamespace]` route stealing category and content
 * paths from the story tree.
 */
async function resolveServiceRequest(
  params: LocalePrefixPageProps["params"],
): Promise<ServiceRequest | undefined> {
  const { localePrefix, segments = [] } = await params;
  const { localeRoutes } = getDeploymentConfig();
  const resolved = resolveServiceRoute(localeRoutes, localePrefix, segments);
  if (resolved === undefined) return undefined;
  // Before the redirect and before any service read (AB#418).
  if (!resolved.segments.every(isServiceSlug)) notFound();
  if (resolved.canonicalPath !== undefined) {
    permanentRedirect(resolved.canonicalPath);
  }
  return {
    locale: resolved.locale,
    segments: resolved.segments,
    config: localeRoutes,
  };
}

/**
 * The site-search page (ADR-0033), dispatched in this same catch-all for the
 * reason services are: one route owns every namespace, so the search namespace
 * cannot capture a story path.
 *
 * The mode is decided here, once, before anything else (ADR-0033 §1). A
 * non-empty `keywords` selection is ADR-0012's mode and wins over `q`: an invalid one
 * answers the accessible 404 ADR-0012 §8 prescribes before any redirect, and a valid one
 * collapses every spelling defect in one permanent redirect. Otherwise a casing variant
 * of the namespace or locale prefix redirects once to the canonical spelling,
 * carrying the first `q` unchanged: the value is never normalized, only the path.
 */
async function resolveSearchRequest(
  props: LocalePrefixPageProps,
): Promise<
  | { readonly kind: "text"; readonly locale: string; readonly rawQuery: string | undefined }
  | { readonly kind: "keywords"; readonly locale: string; readonly route: KeywordGalleryRoute }
  | { readonly kind: "keyword-enquiry"; readonly locale: string; readonly selection: KeywordSelectionRoute; readonly itemId: string }
  | undefined
> {
  const { localePrefix, segments = [] } = await props.params;
  const { localeRoutes } = getDeploymentConfig();
  const resolved = resolveSearchRoute(localeRoutes, localePrefix, segments);
  if (resolved === undefined) return undefined;

  const request = readSearchRequest(await props.searchParams);
  if (request.mode === "keywords") {
    const searchParams = await props.searchParams;
    const enquiry = readKeywordEnquiry(searchParams);
    if (enquiry.kind === "conflict") notFound();
    const enquire = enquiry.kind === "enquire" ? enquiry.itemId : undefined;
    const route = enquire === undefined
      ? await resolveKeywordRoute(resolved.locale, request.raw, searchParams.cursor)
      : await resolveKeywordSelectionOnce(resolved.locale, request.raw);
    if (route === undefined) notFound();
    const requestPath = readRequestPath((await headers()).get(REQUEST_PATH_HEADER));
    if (route.redirect || resolved.canonicalPath !== undefined || (requestPath !== undefined && requestPath.length > 1 && requestPath.endsWith("/"))) {
      permanentRedirect(`${buildSearchPath(localeRoutes, resolved.locale)}?${route.canonicalQuery}${enquire === undefined ? "" : `&enquire=${enquire}`}`);
    }
    return enquire === undefined
      ? { kind: "keywords", locale: resolved.locale, route: route as KeywordGalleryRoute }
      : { kind: "keyword-enquiry", locale: resolved.locale, selection: route, itemId: enquire };
  }

  if (resolved.canonicalPath !== undefined) {
    permanentRedirect(
      request.rawQuery === undefined
        ? resolved.canonicalPath
        : `${resolved.canonicalPath}?${new URLSearchParams({ q: request.rawQuery })}`,
    );
  }
  return { kind: "text", locale: resolved.locale, rawQuery: request.rawQuery };
}

/** Metadata and the page ask together, so one request reads the store once. */
const resolveKeywordRoute = cache(resolveKeywordGalleryRoute);
const resolveKeywordSelectionOnce = cache((locale: string, raw: string) => resolveKeywordSelection(locale, raw));

/** A redundant-prefix request's canonical query, or `undefined` for an invalid selection. */
async function keywordSelectionCanonicalQuery(
  locale: string,
  searchParams: Record<string, string | string[] | undefined>,
): Promise<string | undefined> {
  const request = readSearchRequest(searchParams);
  if (request.mode !== "keywords") return undefined;
  const enquiry = readKeywordEnquiry(searchParams);
  if (enquiry.kind === "conflict") return undefined;
  if (enquiry.kind === "none") return (await resolveKeywordRoute(locale, request.raw, searchParams.cursor))?.canonicalQuery;
  const canonical = (await resolveKeywordSelectionOnce(locale, request.raw))?.canonicalQuery;
  return canonical === undefined ? undefined : `${canonical}&enquire=${enquiry.itemId}`;
}

/**
 * A selection is never indexed or put in a sitemap (ADR-0012 §8). Its canonical link is the
 * first page of the canonical selection, in the recognized parameters only.
 */
function keywordGalleryMetadata(locale: string, route: KeywordSelectionRoute, title: string): Metadata {
  const { localeRoutes } = getDeploymentConfig();
  return {
    title,
    robots: { index: false, follow: true },
    alternates: { canonical: `${buildSearchPath(localeRoutes, locale)}?${keywordGalleryQuery(route.canonicalParam)}` },
  };
}

/**
 * Search results are never indexed and name no canonical page of their own
 * (ADR-0033 §1): `noindex` still lets a crawler follow the links, and no
 * `canonical` or alternate-language link is emitted, because a canonical URL
 * for an open-ended set of queries would claim a page that does not exist.
 */
function searchMetadata(locale: string): Metadata {
  return {
    title: getBuiltInLabels(locale).search.title,
    robots: { index: false, follow: true },
  };
}

async function serviceLanguageLinks(
  serviceId: string,
  locale: string,
): Promise<readonly LanguageLink[]> {
  return (await getServiceLocaleVersions(serviceId)).flatMap((version) =>
    version.locale === locale
      ? []
      : [{ locale: version.locale, label: languageName(version.locale), href: version.path }],
  );
}

async function serviceListingLanguageLinks(
  locale: string,
): Promise<readonly LanguageLink[]> {
  return (await getServiceListingLocaleVersions()).flatMap((version) =>
    version.locale === locale
      ? []
      : [{ locale: version.locale, label: languageName(version.locale), href: version.path }],
  );
}

async function serviceMetadata(
  request: ServiceRequest,
  legacyFallbackNotice: boolean,
): Promise<Metadata> {
  const labels = getBuiltInLabels(request.locale);
  const path = buildServicePath(request.config, request.locale, request.segments);
  if (request.segments.length === 0) {
    return getPageMetadata({
      path,
      title: labels.pages.services,
      description: (await getStaticPageData("contact", request.locale))?.settings.servicesIntro,
      locale: request.locale,
      localeVersions: legacyFallbackNotice ? undefined : await getServiceListingLocaleVersions(),
      noindex: legacyFallbackNotice,
    });
  }
  const route = await getServiceRoute(request.segments, request.locale);
  if (route === undefined) return {};
  return getPageMetadata({
    path,
    title: route.service.name,
    description: route.service.shortDescription,
    image: route.service.coverMedia,
    locale: request.locale,
    localeVersions: legacyFallbackNotice ? undefined : await getServiceLocaleVersions(route.service.serviceId),
    noindex: legacyFallbackNotice,
  });
}

async function renderService(request: ServiceRequest, legacyFallbackNotice: boolean) {
  const labels = getBuiltInLabels(request.locale);
  const serviceRootPath = buildServicePath(request.config, request.locale);
  const routes = await getServiceRoutes(request.locale);
  const contactHref = await getStaticPageData("contact", request.locale) === undefined
    ? undefined : buildStaticPagePath(request.config, request.locale, "contact");
  if (request.segments.length === 0) {
    return (
      <ServiceListing
        title={labels.pages.services}
        intro={(await getStaticPageData("contact", request.locale))?.settings.servicesIntro}
        serviceRootPath={serviceRootPath}
        routes={routes}
        languages={await serviceListingLanguageLinks(request.locale)}
        languageLabel={labels.contentTree.languages}
        contactCallToAction={contactHref === undefined ? undefined : await getServicesContactCallToAction(request.locale)}
        contactLabel={labels.pages.contact}
        contactHref={contactHref}
        legacyFallbackNotice={legacyFallbackNotice ? labels.contentTree.legacyFallbackNotice : undefined}
      />
    );
  }
  const route = await getServiceRoute(request.segments, request.locale);
  if (route === undefined) notFound();
  const servicePath = buildServicePath(request.config, request.locale, route.path);
  return (
    <>
      <JsonLd
        data={buildServiceJsonLd({
          service: route.service,
          deployment: getDeploymentConfig(),
          canonicalPath: servicePath,
        })}
      />
      <ServiceDetail
        service={route.service}
        serviceSegments={route.path}
        serviceRootPath={serviceRootPath}
        routes={routes}
        languages={await serviceLanguageLinks(route.service.serviceId, request.locale)}
        labels={labels}
        contactHref={contactHref}
        legacyFallbackNotice={legacyFallbackNotice ? labels.contentTree.legacyFallbackNotice : undefined}
      />
    </>
  );
}

async function resolveRequest({ params, searchParams }: LocalePrefixPageProps) {
  const [{ localePrefix, segments = [] }, resolvedSearchParams, requestHeaders] =
    await Promise.all([params, searchParams, headers()]);
  const requestPath = readRequestPath(requestHeaders.get(REQUEST_PATH_HEADER));
  const { localeRoutes } = getDeploymentConfig();
  const [trees, redirects] = await Promise.all([
    getContentTrees(),
    getContentRedirects(),
  ]);

  return {
    config: localeRoutes,
    trees,
    resolution: await resolveLocalePrefixRequest({
      config: localeRoutes,
      trees,
      redirects,
      prefix: localePrefix,
      segments,
      searchParams: resolvedSearchParams,
      defaultLocaleRouteExists,
      galleryCursorNamesASlice,
      categoryListingCursorNamesASlice,
      articleEndGalleryCursorNamesASlice,
      articleSectionSelection,
      gallerySectionExists,
      keywordSelectionCanonicalQuery,
      pathHasTrailingSlash:
        requestPath !== undefined &&
        requestPath.length > 1 &&
        requestPath.endsWith("/"),
    }),
  };
}

/**
 * The page a content route names, or `undefined` when this locale publishes no
 * version of it — a defect the fixture tests guard against rather than a state a
 * visitor should reach, so the route answers 404 rather than a blank page.
 *
 * The variant comes from the route rather than from the answer, and the
 * projection re-checks both variant and identity. The resolver already keeps
 * unrendered variants out of the route space, so this is the second lock: an
 * adapter that answered with a different page, or with an article where the tree
 * says gallery, must not publish it at this canonical URL.
 */
async function resolveContentPage(
  locale: string,
  route: StoryRoute,
): Promise<ContentPage | undefined> {
  if (route.kind !== "content") return undefined;

  const page = await getContentPage(locale, route.contentId, route.variant);
  return route.variant === "gallery"
    ? asGalleryPage(route.contentId, page)
    : asArticlePage(route.contentId, page);
}

/**
 * Whether a continuation token names a real slice of one gallery.
 *
 * The resolver asks this before it turns a non-canonical address into a
 * permanent redirect. A good token there deserves the redirect and keeps its
 * value — decision 8 makes the cursor case-sensitive and never normalized — and
 * only a token that names nothing answers 404 without creating a redirect. This
 * layer is the only one that can tell the two apart, because the signing key is
 * behind `gallery.ts`.
 */
async function galleryCursorNamesASlice(
  locale: string,
  contentId: string,
  cursor: string,
  sectionSlug?: string,
): Promise<boolean> {
  return (
    (await resolveGalleryPage(locale, contentId, cursor, sectionSlug)) !==
    undefined
  );
}

/**
 * Whether a section slug names a real, declared section of one gallery.
 *
 * Mirrors {@link galleryCursorNamesASlice} exactly, including its failure
 * mode: `resolveGalleryPage` answers `undefined` both when the section itself
 * is unknown and when this locale publishes no gallery result for the
 * identity at all (a content-tree record with no matching source row). Either
 * absence has to refuse here — checking only for a thrown
 * `UnknownGallerySectionError` would treat a genuinely missing gallery as an
 * existing section and let a casing or prefix variant redirect permanently
 * onto a canonical URL that then 404s on its own.
 */
async function gallerySectionExists(
  locale: string,
  contentId: string,
  sectionSlug: string,
): Promise<boolean> {
  return (
    (await resolveGalleryPage(locale, contentId, undefined, sectionSlug)) !==
    undefined
  );
}

/**
 * One bounded page of a category branch's aggregated listing, or `undefined`
 * when the request's `?cursor=` names no slice — malformed, tampered with,
 * scoped to another branch/locale, or stale (an in-scope date edit or a subtree
 * reshape has moved its boundary). ADR-0003 decision 8 answers that with a 404,
 * not a quiet fall back to the first page. The mirror of {@link resolveGalleryPage}.
 */
async function resolveCategoryListing(
  locale: string,
  categoryId: string | null,
  cursor?: string,
) {
  try {
    return await getCategoryListing(locale, categoryId, cursor);
  } catch (error) {
    if (error instanceof ContentListingCursorError) return undefined;
    throw error;
  }
}

/**
 * Whether a continuation token names a real slice of one category branch.
 *
 * The resolver asks this before it turns a non-canonical category address into
 * a permanent redirect: a good token deserves the redirect and keeps its value
 * (decision 8 makes the cursor case-sensitive and never normalized), and only a
 * token that names nothing 404s without creating a redirect. This layer is the
 * only one that can tell the two apart, because the signing key is behind
 * `content.ts`. The mirror of {@link galleryCursorNamesASlice}.
 */
async function categoryListingCursorNamesASlice(
  locale: string,
  categoryId: string,
  cursor: string,
): Promise<boolean> {
  return (
    (await resolveCategoryListing(locale, categoryId, cursor)) !== undefined
  );
}

async function resolveArticleEndGallery(
  locale: string,
  page: ArticleContentPage,
  cursor?: string,
  sectionSlug?: string,
) {
  if (page.endGalleryId === undefined) return undefined;
  const selection = resolveArticleEndSection(page, sectionSlug);
  if (selection.kind === "not-found") return undefined;
  try {
    return await getArticleEndGalleryPage(
      locale,
      page.contentId,
      page.endGalleryId,
      cursor,
      ...(selection.kind === "selected" ? [selection.section.sectionId] as const : []),
    );
  } catch (error) {
    if (error instanceof GalleryCursorError || error instanceof UnknownGallerySectionError) return undefined;
    throw error;
  }
}

async function articleSectionSelection(locale: string, contentId: string, raw: string | readonly string[] | undefined): Promise<ArticleEndSectionSelection> {
  const page = asArticlePage(contentId, await getContentPage(locale, contentId, "article"));
  return page === undefined ? { kind: "not-found" } : resolveArticleEndSection(page, raw);
}

/** Validate a token before any canonical path normalization redirect. */
async function articleEndGalleryCursorNamesASlice(
  locale: string,
  contentId: string,
  cursor: string,
  sectionSlug?: string,
): Promise<boolean | "ignore"> {
  const page = asArticlePage(
    contentId,
    await getContentPage(locale, contentId, "article"),
  );
  if (page?.endGalleryId === undefined && page !== undefined) return "ignore";
  return page !== undefined &&
    (await resolveArticleEndGallery(locale, page, cursor, sectionSlug)) !== undefined;
}

/**
 * One bounded page of a gallery, or `undefined` when this request names none.
 *
 * Three different absences collapse here on purpose, because the route
 * answers all of them the same way. Either the locale publishes no gallery
 * for that identity, or the cursor it carries names no slice of one —
 * malformed, tampered with, scoped to another query, or stale because the
 * boundary it named has moved — or the section it carries names no declared
 * section of this gallery. ADR-0003 decision 8 answers all three with a 404
 * rather than a quiet fall back to the first page: the URL promised a
 * particular slice, and serving a different one under it would be a claim a
 * crawler then indexes.
 */
/**
 * Sentinel: a seeded-random gallery mid-recompute (AB#129). Distinct from
 * `undefined` (which means 404): the gallery exists and is temporarily
 * unavailable, so the route renders `GalleryReorderingNotice`, not `notFound()`.
 * Metadata and the existence probes treat it as "the gallery exists".
 */
const GALLERY_ORDERING_STALE = Symbol("gallery-ordering-stale");

async function resolveGalleryPage(
  locale: string,
  contentId: string,
  cursor?: string,
  sectionSlug?: string,
) {
  try {
    return await getGalleryPage(locale, contentId, cursor, sectionSlug);
  } catch (error) {
    if (
      error instanceof GalleryCursorError ||
      error instanceof UnknownGallerySectionError
    ) {
      return undefined;
    }
    if (error instanceof GalleryOrderingStaleError) {
      return GALLERY_ORDERING_STALE;
    }
    throw error;
  }
}

/**
 * The canonical path this request claims.
 *
 * A named section, cursored or not, canonicalizes to the gallery's own
 * parameter-free path (decision 8: it is an alternate filter of the same
 * curated result, not a distinct indexable view). Otherwise the existing rule
 * applies unchanged: the gallery's own path, plus the cursor when this is an
 * unfiltered continuation, which decision 8 makes indexable and self-canonical
 * because it is a distinct sequential slice. The token is emitted exactly as
 * it arrived — it is case-sensitive and never normalized.
 */
function toCanonicalPath(
  path: string,
  cursor: string | undefined,
  activeSectionSlug: string | undefined,
): string {
  if (activeSectionSlug !== undefined) return path;
  return cursor === undefined ? path : buildGalleryHref(path, { cursor });
}

/**
 * The active section, resolved from the request's slug against the catalog
 * every slice carries — not from `result.selectedSection`, which the shared
 * gallery contract populates only for the first, uncursored slice of a named
 * section (`gallery-sections.ts`). The controls' selected state and a
 * continuation's own section scoping need the active section on *every*
 * slice, cursored or not; `selectedSection` remains reserved for deciding
 * whether the first-page heading and introduction render.
 */
function resolveActiveSection(
  sections: readonly GallerySectionSummary[],
  slug: string | undefined,
): GallerySectionSummary | undefined {
  if (slug === undefined) return undefined;
  return sections.find((section) => section.slug === slug);
}

function branchTitle(
  tree: ContentTree,
  route: StoryRoute,
  storyRootLabel: string,
): string {
  if (route.kind !== "category") return storyRootLabel;
  return tree.categories.get(route.categoryId)?.label ?? storyRootLabel;
}

/**
 * Every published locale version of this route, which is what `hreflang` and
 * `x-default` name. A category or content page is identified by its immutable
 * id; the story root is the namespace itself, so its versions are the locales
 * publishing a tree with something in it.
 */
function listRouteVersions(
  config: LocaleRouteConfig,
  trees: LocalizedContentTrees,
  route: StoryRoute,
): readonly LocaleVersion[] {
  const location = toContentLocation(route);
  return location === null
    ? listStoryRootVersions(config, trees)
    : listPublishedLocaleVersions(config, trees, location);
}

/**
 * Where an explicit language switch leads from this route.
 *
 * Only locales that actually publish a usable tree are offered, and a target
 * that has no version of this exact page says which nearer one it opens
 * instead — ADR-0003 decision 7 requires the switch to communicate that rather
 * than silently changing what the visitor is looking at.
 */
function buildLanguageLinks(
  { config, trees }: Pick<ResolvedRequest, "config" | "trees">,
  locale: string,
  route: StoryRoute,
  labels: ReturnType<typeof getBuiltInLabels>,
): readonly LanguageLink[] {
  const publishing = listStoryRootVersions(config, trees);
  const location = toContentLocation(route);

  return publishing.flatMap((version) => {
    if (version.locale === locale) return [];
    if (location === null) {
      return [
        {
          locale: version.locale,
          label: languageName(version.locale),
          href: version.path,
        },
      ];
    }

    const target = resolveLanguageSwitch(
      config,
      trees,
      { locale, location },
      version.locale,
    );
    if (target.kind === "unknown-locale") return [];

    return [
      {
        locale: target.locale,
        label: languageName(target.locale),
        href: target.path,
        ...(target.kind === "parent-category"
          ? { note: labels.contentTree.parentCategoryFallback }
          : target.kind === "story-root"
            ? { note: labels.contentTree.storyRootFallback }
            : {}),
      },
    ];
  });
}

/**
 * Story root first, then canonical ancestry, then the page itself. The last
 * step is the current page and carries no link.
 */
function buildBreadcrumbs(
  config: LocaleRouteConfig,
  tree: ContentTree,
  locale: string,
  route: StoryRoute,
  labels: ReturnType<typeof getBuiltInLabels>,
  pageTitle?: string,
): readonly BreadcrumbStep[] {
  const trail = getStoryRouteTrail(tree, route);
  const steps: BreadcrumbStep[] = [
    { label: labels.pages.stories, href: buildStoryPath(config, locale) },
    ...trail.map((step) => ({
      label: step.label,
      href: buildStoryPath(config, locale, step.path),
    })),
  ];

  if (pageTitle !== undefined) {
    steps.push({ label: pageTitle });
  } else {
    // A category is its own last step, so it links nowhere.
    const last = steps[steps.length - 1];
    steps[steps.length - 1] = { label: last.label };
  }

  return steps;
}

export async function generateMetadata(
  props: LocalePrefixPageProps,
): Promise<Metadata> {
  const { localePrefix, segments } = await props.params;
  const staticPage = resolveStaticPageRequest(getDeploymentConfig().localeRoutes, localePrefix, segments);
  if (staticPage !== undefined) {
    return staticPage.kind === "home"
      ? homeMetadata({ locale: staticPage.locale, searchParams: props.searchParams })
      : contactMetadata(staticPage.locale);
  }
  const search = await resolveSearchRequest(props);
  if (search !== undefined) return search.kind === "keywords" ? keywordGalleryMetadata(search.locale, search.route, keywordGalleryTitle(search.locale, search.route.titles)) : search.kind === "keyword-enquiry" ? keywordGalleryMetadata(search.locale, search.selection, getBuiltInLabels(search.locale).enquiry.pageTitle) : searchMetadata(search.locale);
  const service = await resolveServiceRequest(props.params);
  if (service !== undefined) return serviceMetadata(service, isLegacyFallbackNotice((await props.searchParams)[LEGACY_FALLBACK_NOTICE_PARAM]));
  const { config, trees, resolution } = await resolveRequest(props);
  // A redirect or an unknown path claims no canonical URL of its own and keeps
  // the site-level defaults.
  if (resolution.kind !== "story") return {};

  const tree = trees.get(resolution.locale);
  if (tree === undefined) return {};

  const { locale, route } = resolution;
  const page = await resolveContentPage(locale, route);
  if (route.kind === "content" && page === undefined) return {};

  const articleEndGallery = page?.variant === "article"
    ? await resolveArticleEndGallery(locale, page, resolution.cursor, resolution.section)
    : undefined;
  if (page?.variant === "article" &&
      page.endGalleryId !== undefined &&
      articleEndGallery === undefined) {
    return {};
  }

  // The `?enquire=` view (ADR-0003 §8, 2026-08-30): a successful `200` form, so
  // `noindex, follow` with its canonical pointing at the parameter-free gallery
  // and no `hreflang` alternates — not the `follow: false` a failure state gets.
  // Resolved before any gallery-result read, so a gallery being reordered never
  // blocks it.
  if (page?.variant === "gallery" && resolution.enquire !== undefined) {
    return getPageMetadata({
      path: buildStoryPath(config, locale, getStoryRoutePath(tree, route)),
      title: getBuiltInLabels(locale).enquiry.pageTitle,
      locale,
      noindex: true,
    });
  }

  const galleryResult =
    page?.variant === "gallery"
      ? await resolveGalleryPage(
          locale,
          page.contentId,
          resolution.cursor,
          resolution.section,
        )
      : undefined;
  // A gallery the source cannot answer for renders a 404 below, and a 404 must
  // not carry a canonical URL, a social image, and alternates for a page nobody
  // can open. The same reason the article path returns early above, and this
  // now covers a cursor that names no slice, or a section that names no
  // declared section, as well as a missing gallery.
  if (page?.variant === "gallery" && galleryResult === undefined) {
    return {};
  }
  // A seeded-random gallery mid-recompute (AB#129): the page renders a
  // transient notice, so it must not be indexed under its canonical URL.
  if (page?.variant === "gallery" && galleryResult === GALLERY_ORDERING_STALE) {
    return { robots: { index: false, follow: false } };
  }

  const path = buildStoryPath(config, locale, getStoryRoutePath(tree, route));
  const localeVersions = listRouteVersions(config, trees, route);

  if (page === undefined) {
    const title = branchTitle(
      tree,
      route,
      getBuiltInLabels(locale).pages.stories,
    );

    // A category branch continuation (AB#140, ADR-0003 decision 8): validate
    // the token first so metadata is never emitted for what will 404, then
    // self-canonicalize to the `?cursor=` URL and name no `hreflang`
    // alternates — the cursor is scoped to one locale's ordering, so no other
    // locale holds an equivalent slice, exactly as for a gallery continuation.
    if (resolution.cursor !== undefined && route.kind === "category") {
      const continued = await resolveCategoryListing(
        locale,
        route.categoryId,
        resolution.cursor,
      );
      if (continued === undefined) return {};
      return getPageMetadata({
        path: buildGalleryHref(path, { cursor: resolution.cursor }),
        title,
        locale,
      });
    }

    return getPageMetadata({
      path,
      title,
      locale,
      ...(resolution.legacyFallbackNotice
        ? { noindex: true }
        : { localeVersions }),
    });
  }

  if (page.variant === "article" && page.endGalleryId !== undefined && (resolution.cursor !== undefined || resolution.section !== undefined)) {
    // Supporting article slices are noindex and canonicalize to their owner
    // (ADR-0003, AB#161 amendment), unlike standalone gallery/category slices.
    return getPageMetadata({
      path,
      title: page.title,
      publishedTime: page.publishedAt,
      locale,
      noindex: true,
    });
  }

  const activeSection =
    galleryResult === undefined || galleryResult === GALLERY_ORDERING_STALE
      ? undefined
      : resolveActiveSection(galleryResult.sections, resolution.section);

  // Both variants are dated published pages, and a gallery's cover is the
  // resolved one its card shows — its own opening photograph when none was
  // authored — so neither invents a social image it does not have.
  //
  // A continuation page, and every named-section view (cursored or not), name
  // no alternate languages. A continuation's token is scoped to one gallery's
  // ordering in one locale, so no other locale holds an equivalent slice to
  // point at; a named section is a non-canonical alternate filter of the same
  // curated result (decision 8), so an `hreflang` set on it would assert a
  // reciprocal relationship its own canonical tag already disclaims. The
  // visible language switch still leads somewhere useful either way: decision
  // 7 has it drop cursor and section state and open the target locale's first
  // page. A named section is also `noindex`, with or without a cursor and
  // including its empty state — canonicalizing to the parameter-free page is
  // not sufficient on its own, since a crawler may still index a non-canonical
  // URL despite the hint.
  return getPageMetadata({
    path: toCanonicalPath(path, resolution.cursor, activeSection?.slug),
    title: page.title,
    ...(page.summary === undefined ? {} : { description: page.summary }),
    ...(page.cover === undefined ? {} : { image: page.cover }),
    publishedTime: page.publishedAt,
    locale,
    ...(resolution.cursor === undefined && activeSection === undefined
      ? { localeVersions }
      : {}),
    ...(activeSection === undefined ? {} : { noindex: true }),
  });
}

export default async function LocalePrefixPage(props: LocalePrefixPageProps) {
  const { localePrefix, segments = [] } = await props.params;
  const staticPage = resolveStaticPageRequest(getDeploymentConfig().localeRoutes, localePrefix, segments);
  if (staticPage !== undefined) {
    if (await getStaticPageData(staticPage.kind, staticPage.locale) === undefined) notFound();
    if (`/${[localePrefix, ...segments].join("/")}` !== staticPage.canonicalPath) {
      const params = await props.searchParams;
      const query = new URLSearchParams();
      for (const key of staticPage.kind === "contact" ? ["service"] : ["topic", "legacy-notice"]) {
        const value = params[key];
        for (const entry of Array.isArray(value) ? value : value === undefined ? [] : [value]) query.append(key, entry);
      }
      permanentRedirect(`${staticPage.canonicalPath}${query.size === 0 ? "" : `?${query}`}`);
    }
    return staticPage.kind === "home"
      ? <HomePage locale={staticPage.locale} searchParams={props.searchParams} />
      : <ContactPage locale={staticPage.locale} searchParams={props.searchParams} />;
  }
  const search = await resolveSearchRequest(props);
  if (search !== undefined) {
    if (search.kind === "keyword-enquiry") return <KeywordGalleryEnquiry locale={search.locale} selection={search.selection} itemId={search.itemId} />;
    return search.kind === "keywords"
      ? <KeywordGalleryPage locale={search.locale} route={search.route} />
      : <SiteSearchPage locale={search.locale} rawQuery={search.rawQuery} />;
  }
  const service = await resolveServiceRequest(props.params);
  if (service !== undefined) return renderService(service, isLegacyFallbackNotice((await props.searchParams)[LEGACY_FALLBACK_NOTICE_PARAM]));
  const { config, trees, resolution } = await resolveRequest(props);

  if (resolution.kind === "redirect") {
    permanentRedirect(resolution.location);
  }
  if (resolution.kind !== "story") {
    notFound();
  }

  const { locale, route } = resolution;
  const tree = trees.get(locale);
  if (tree === undefined) {
    notFound();
  }

  const labels = getBuiltInLabels(locale);
  const languages = buildLanguageLinks(
    { config, trees },
    locale,
    route,
    labels,
  );

  if (route.kind === "content") {
    const page = await resolveContentPage(locale, route);
    if (page === undefined) {
      notFound();
    }

    if (page.variant === "gallery") {
      // The `?enquire=` action state (ADR-0003 §8, 2026-08-30): a `noindex`
      // form for one occurrence, shown instead of the grid. It does not read
      // the gallery result — the item is authorized on submit by
      // `/api/enquiry` — so it renders for any syntactically valid `itemId`
      // and a gallery being reordered does not block it.
      if (resolution.enquire !== undefined) {
        if (page.allowPhotoEnquiries === false) notFound();
        return (
          <GalleryItemEnquiry
            locale={locale}
            contentId={page.contentId}
            itemId={resolution.enquire}
            galleryTitle={page.title}
            galleryPath={buildStoryPath(
              config,
              locale,
              getStoryRoutePath(tree, route),
            )}
            breadcrumbs={buildBreadcrumbs(
              config,
              tree,
              locale,
              route,
              labels,
              page.title,
            )}
            labels={labels}
          />
        );
      }

      // One bounded page of the gallery, read by the identity the tree resolved
      // and positioned by whatever cursor and section the request carried. It
      // is a separate read from the page above because the two have different
      // costs: a card projects the page's fields and never this.
      const result = await resolveGalleryPage(
        locale,
        page.contentId,
        resolution.cursor,
        resolution.section,
      );
      const storyPath = buildStoryPath(
        config,
        locale,
        getStoryRoutePath(tree, route),
      );

      if (result === undefined) {
        // The 404 that follows carries the link back to this gallery that
        // decision 8 requires. It is not passed from here — App Router renders
        // a not-found boundary with no props, and renders it before this page —
        // so the boundary reconstructs it from the requested path the Proxy
        // carried (ADR-0007), and shows it only when a cursor or an unknown
        // section was refused.
        notFound();
      }

      if (result === GALLERY_ORDERING_STALE) {
        // A seeded-random gallery whose order is being recomputed after a seed
        // change (AB#129, ADR-0009 amendment). Transient and retryable, not a
        // 404: render an accessible notice with the way back and let the
        // browser retry. `generateMetadata` marks this `noindex`.
        return (
          <GalleryReorderingNotice
            labels={labels}
            breadcrumbs={buildBreadcrumbs(
              config,
              tree,
              locale,
              route,
              labels,
              page.title,
            )}
          />
        );
      }

      // Resolved from the catalog every slice carries, not from
      // `result.selectedSection` — see `resolveActiveSection`'s own comment.
      const activeSection = resolveActiveSection(
        result.sections,
        resolution.section,
      );
      const sectionKey = activeSection?.slug ?? "all";
      const presentation = effectiveGalleryPresentation(page, await getSiteSettings());

      return (
        <ContentGallery
          locale={locale}
          page={page}
          slice={projectGallerySlice(result)}
          initialSliceKey={
            resolution.cursor === undefined
              ? `first:${storyPath}:${sectionKey}`
              : `cursor:${resolution.cursor}:${sectionKey}`
          }
          galleryPath={storyPath}
          presentation={presentation}
          sections={result.sections}
          {...(result.photoCount === undefined ? {} : { photoCount: result.photoCount })}
          {...(activeSection === undefined ? {} : { activeSection })}
          {...(result.selectedSection === undefined
            ? {}
            : { selectedSection: result.selectedSection })}
          {...(resolution.cursor === undefined
            ? {}
            : {
                firstPageHref: buildGalleryHref(storyPath, {
                  section: activeSection?.slug,
                }),
                isContinuation: true,
              })}
          breadcrumbs={buildBreadcrumbs(
            config,
            tree,
            locale,
            route,
            labels,
            page.title,
          )}
          languages={languages}
          labels={labels}
        />
      );
    }

    const article = page;

    const articlePath = buildStoryPath(
      config,
      locale,
      getStoryRoutePath(tree, route),
    );
    if (article.endGalleryId !== undefined && resolution.cursor !== undefined) {
      const endGallery = await resolveArticleEndGallery(locale, article, resolution.cursor, resolution.section);
      if (endGallery === undefined) notFound();
      return (
        <ArticleEndGalleryContinuation
          articlePath={articlePath}
          articleTitle={article.title}
          sections={article.endGallerySections}
          sectionHeading={article.endGallerySectionHeading}
          activeSection={resolution.section}
          carriedQuery={await props.searchParams}
          slice={projectGallerySlice(endGallery)}
          initialSliceKey={`cursor:${resolution.cursor}:section:${resolution.section ?? ""}`}
          presentation={effectiveGalleryPresentation({}, await getSiteSettings())}
          languages={languages}
          labels={labels}
        />
      );
    }
    // Two bounded rows, not the article set: `getAdjacentContent` asks the
    // adapter for the neighbours either side of this page in the global
    // publication order the pre-migration article route already used.
    // `getSiteSettings()` is already read once per request for the shared
    // header/footer chrome (`SiteRoot`); React's `cache()` dedupes this call
    // against that one rather than issuing a second read (AB#151).
    const [{ previous, next }, settings, endGallery] = await Promise.all([
      getAdjacentContent(locale, route.contentId),
      getSiteSettings(),
      resolveArticleEndGallery(locale, article, undefined, resolution.section),
    ]);
    if (article.endGalleryId !== undefined && endGallery === undefined) notFound();
    const authorName = effectiveArticleAuthor(article, settings);

    return (
      <>
        {/* Article structured data (AB#86). The `article` variant only — a
            gallery, a category branch, and the story root emit none. Optional
            fields (lead, cover, tags) are omitted when the page has none, and
            no author/publisher entity is synthesized. */}
        <JsonLd
          data={buildArticleJsonLd({
            page: article,
            deployment: getDeploymentConfig(),
            canonicalPath: articlePath,
            locale,
          })}
        />
        <ContentArticle
          locale={locale}
          page={article}
          authorName={authorName}
          miniGalleryLayout={effectiveGalleryPresentation({}, settings).layout}
          breadcrumbs={buildBreadcrumbs(
            config,
            tree,
            locale,
            route,
            labels,
            article.title,
          )}
          languages={languages}
          {...(previous === undefined
            ? {}
            : {
                previous: {
                  title: previous.title,
                  href: buildStoryPath(config, locale, previous.path),
                },
              })}
          {...(next === undefined
            ? {}
            : {
                next: {
                  title: next.title,
                  href: buildStoryPath(config, locale, next.path),
                },
              })}
          labels={labels}
          {...(endGallery === undefined
            ? {}
            : {
                endGallery: {
                  slice: projectGallerySlice(endGallery),
                  articlePath,
                  initialSliceKey: `first:${articlePath}:section:${resolution.section ?? ""}`,
                  sections: article.endGallerySections,
                  sectionHeading: article.endGallerySectionHeading,
                  activeSection: resolution.section,
                  carriedQuery: await props.searchParams,
                  presentation: effectiveGalleryPresentation({}, settings),
                },
              })}
        />
      </>
    );
  }

  const isStoryRoot = route.kind === "story-root";
  const categoryId = route.kind === "category" ? route.categoryId : null;
  const categoryDescription =
    route.kind === "category"
      ? tree.categories.get(route.categoryId)?.description
      : undefined;

  // A category continuation only exists for a real category branch; the story
  // root has no continuation contract, so it never carries a cursor.
  const isContinuation = !isStoryRoot && resolution.cursor !== undefined;

  const [listing, settings] = await Promise.all([
    resolveCategoryListing(
      locale,
      categoryId,
      isContinuation ? resolution.cursor : undefined,
    ),
    getSiteSettings(),
  ]);
  if (listing === undefined) {
    // A cursor that names no slice — the 404 that follows carries the way back
    // to this branch, reconstructed by the not-found boundary from the Proxy's
    // request-path header (ADR-0007), exactly as an invalid gallery cursor's does.
    notFound();
  }

  const branchPath = buildStoryPath(config, locale, getStoryRoutePath(tree, route));

  return (
    <CategoryBranch
      locale={locale}
      title={branchTitle(tree, route, labels.pages.stories)}
      {...(isStoryRoot && !isContinuation
        ? { introduction: labels.contentTree.storyRootIntroduction }
        : {})}
      {...(!isContinuation && categoryDescription !== undefined
        ? { description: categoryDescription }
        : {})}
      {...(resolution.legacyFallbackNotice
        ? { legacyFallbackNotice: labels.contentTree.legacyFallbackNotice }
        : {})}
      breadcrumbs={
        route.kind === "category"
          ? buildBreadcrumbs(config, tree, locale, route, labels)
          : undefined
      }
      languages={languages}
      childCategories={listing.childCategories.map((category) => ({
        categoryId: category.categoryId,
        label: category.label,
        href: buildStoryPath(config, locale, category.path),
      }))}
      content={listing.content.map((entry) => ({
        contentId: entry.contentId,
        title: entry.title,
        variant: entry.variant,
        ...(entry.imageCount === undefined ? {} : { imageCount: entry.imageCount }),
        ...(entry.summary === undefined ? {} : { summary: entry.summary }),
        eventDate: entry.eventDate,
        author: entry.variant === "article"
          ? effectiveArticleAuthor(entry, settings)
          : settings.photographerName,
        ...(entry.cover === undefined ? {} : { cover: entry.cover }),
        href: buildStoryPath(config, locale, entry.path),
      }))}
      contentHeading={
        isStoryRoot
          ? labels.contentTree.latestContent
          : labels.contentTree.content
      }
      {...(isContinuation
        ? { isContinuation: true, firstPageHref: branchPath }
        : {})}
      {...(listing.nextCursor === undefined
        ? {}
        : {
            continuation: {
              moreHref: buildGalleryHref(branchPath, {
                cursor: listing.nextCursor,
              }),
            },
          })}
      labels={labels}
    />
  );
}
