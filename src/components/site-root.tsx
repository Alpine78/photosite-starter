import {
  getBuiltInLabels,
  getDeploymentConfig,
} from "@/lib/deployment-config";
import { getContentTrees } from "@/lib/content";
import { listStoryRootVersions } from "@/lib/content-routes";
import { buildFallbackLanguageLinks } from "@/lib/language-fallback";
import { buildSearchPath } from "@/lib/locale-routes";
import {
  buildSiteNavigation,
  resolveStaticNavigationLinks,
} from "@/lib/site-navigation";
import {
  getSiteSettings,
  resolveBrandDescriptor,
  resolveSiteName,
  type SiteSettings,
} from "@/lib/site-settings";
import { buildStaticPagePath, type StaticPageKind } from "@/lib/static-page-routes";
import { getStaticPageData } from "@/lib/static-pages";
import { DocumentRoot } from "@/components/document-root";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ReadingNavigationObserver } from "@/components/reading-navigation-observer";
import { SiteAnalytics } from "@/components/site-analytics";
import { SiteSpeedInsights } from "@/components/site-speed-insights";
import {
  buildSiteAnalyticsPolicy,
  readSiteAnalyticsProvider,
  readSiteSpeedInsightsProvider,
} from "@/lib/site-analytics";

/** The shared exclusion policy, read only when a measurement is enabled. */
function measurementPolicy() {
  const { privateGallery, localeRoutes } = getDeploymentConfig();
  return buildSiteAnalyticsPolicy({
    privateRoutePrefix: privateGallery.routePrefix,
    privateAdminRoutePrefix: privateGallery.adminRoutePrefix,
    localePrefixes: localeRoutes.locales.map((route) => route.prefix),
  });
}

/**
 * The opt-in analytics script (ADR-0037), or nothing. The deployment settings
 * are read only when a provider is enabled, so an off deployment adds no markup
 * and no client code path.
 */
function siteAnalyticsElement() {
  if (readSiteAnalyticsProvider(process.env) === "off") return null;
  return <SiteAnalytics policy={measurementPolicy()} />;
}

/** The opt-in Speed Insights script (AB#376), under the same rules. */
function siteSpeedInsightsElement() {
  if (readSiteSpeedInsightsProvider(process.env) === "off") return null;
  return <SiteSpeedInsights policy={measurementPolicy()} />;
}

/** This locale's descriptor with the name it sits beside, or nothing. */
function brandDescriptorProps(settings: SiteSettings, locale: string) {
  const brandDescriptor = resolveBrandDescriptor(settings, locale);
  return brandDescriptor === undefined
    ? {}
    : { brandDescriptor, brandName: settings.photographerName };
}

type SiteRootProps = Readonly<{
  children: React.ReactNode;
  locale: string;
}>;

/**
 * Locale-aware document shell with deployment-wide site chrome. Site settings
 * remain deployment-wide, but navigation resolves every service and story
 * destination in the locale being rendered and omits static routes that do
 * not have a same-language public page yet.
 *
 * The menu and the footer links are composed here, on the server, from the
 * configured static links and this locale's category tree, which carries no
 * page body, cover, or listing row. Static availability also reads the localized
 * settings/home projections, deduplicated with the page by React's request cache.
 * A featured-page entry resolves against the tree's placement and canonical category.
 */
async function loadSiteChrome(locale: string): Promise<{ header: React.ReactNode; footer: React.ReactNode }> {
  const [contactPage, homePage, trees] = await Promise.all([
    getStaticPageData("contact", locale),
    // This read controls a link, not this page's content. A defective home
    // must not break contact, service or story pages. The home render and
    // sitemap still use the strict accessor and surface its original failure.
    getStaticPageData("home", locale).catch(() => undefined),
    getContentTrees(),
  ]);
  // Story pages remain readable while shared copy is awaiting translation.
  const settings = contactPage?.settings ?? await getSiteSettings();
  const staticPages: StaticPageKind[] = [
    ...(homePage === undefined ? [] : ["home" as const]),
    ...(contactPage === undefined ? [] : ["contact" as const]),
  ];
  const labels = getBuiltInLabels(locale);
  const config = getDeploymentConfig().localeRoutes;
  const tree = trees.get(locale);
  const route = config.byLocale.get(locale);
  if (route === undefined) throw new Error(`site root locale "${locale}" is not configured`);
  const siteName = resolveSiteName(settings, locale);

  return {
    header: (
      <SiteHeader
        siteName={siteName}
        {...(settings.logo === undefined ? {} : { logo: settings.logo.rendition })}
        {...(settings.logoDark === undefined ? {} : { logoDark: settings.logoDark.rendition })}
        {...brandDescriptorProps(settings, locale)}
        {...(homePage === undefined ? {} : { homeHref: buildStaticPagePath(config, locale, "home") })}
        contactHref={buildStaticPagePath(config, locale, "contact")}
        navigation={buildSiteNavigation({
          staticLinks: settings.navigation,
          config,
          locale,
          staticPages,
          tree,
          ...(settings.featuredGalleryId === undefined
            ? {}
            : { featuredContentId: settings.featuredGalleryId }),
          storyLabel: labels.pages.stories,
        })}
        labels={labels.navigation}
        themeLabels={labels.theme}
        languageMenuLabels={labels.languageMenu}
        search={{
          href: buildSearchPath(config, locale),
          locale,
          labels: labels.search,
        }}
        fallbackLanguageLinks={buildFallbackLanguageLinks(
          listStoryRootVersions(config, trees),
          locale,
          labels.contentTree.storyRootFallback,
        )}
      />
    ),
    footer: (
      <SiteFooter
        siteName={siteName}
        siteHost={getDeploymentConfig().canonicalBaseUrl.host}
        {...(settings.logo === undefined ? {} : { logo: settings.logo.rendition })}
        {...(settings.logoDark === undefined ? {} : { logoDark: settings.logoDark.rendition })}
        contact={settings.contact}
        socialLinks={settings.socialLinks}
        footerLinks={resolveStaticNavigationLinks({
          links: settings.footerLinks,
          config,
          locale,
          staticPages,
          tree,
          ...(settings.featuredGalleryId === undefined
            ? {}
            : { featuredContentId: settings.featuredGalleryId }),
        })}
        copyrightHolder={settings.copyrightHolder}
        labels={labels}
      />
    ),
  };
}

export async function SiteRoot({ children, locale }: SiteRootProps) {
  const { header, footer } = await loadSiteChrome(locale);
  return (
    <DocumentRoot locale={locale}>
      <ReadingNavigationObserver />
      {header}
      <div className="flex-1">{children}</div>
      {footer}
      {siteAnalyticsElement()}
      {siteSpeedInsightsElement()}
    </DocumentRoot>
  );
}

/**
 * The same public chrome around a restricted page, such as a client gallery
 * (AB#435), with two differences. It never mounts the opt-in measurement
 * scripts, which would still load there although their filters drop the
 * events. And a failed public read (settings, home, content tree) must not take
 * a healthy restricted page or its 404 down: the page then renders in the bare
 * document shell it had before, and the failure is logged without detail.
 */
export async function RestrictedSiteRoot({ children, locale }: SiteRootProps) {
  const chrome = await loadSiteChrome(locale).catch(() => {
    console.error("[site-chrome] unavailable for a restricted page");
    return undefined;
  });
  return (
    <DocumentRoot locale={locale}>
      {chrome?.header}
      <div className="flex-1">{children}</div>
      {chrome?.footer}
    </DocumentRoot>
  );
}
