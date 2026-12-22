import { getBuiltInLabels, getDeploymentConfig } from "@/lib/deployment-config";
import { languageName } from "@/lib/language-fallback";
import { restrictedLocaleHref } from "@/lib/restricted-page-locale";
import { RestrictedLanguageSwitch } from "./restricted-language-switch";

/**
 * `inSiteMenu` is for a restricted page inside the public site chrome (AB#435): its
 * links are also published to the header's language menu, as full document loads,
 * and this switch stays as the fallback until the menu shows them.
 */
export function RestrictedPageLanguages({ pathname, locale, requireCleanUrl = false, keepSelectionKey = false, inSiteMenu = false }: { pathname: string; locale: string; requireCleanUrl?: boolean; keepSelectionKey?: boolean; inSiteMenu?: boolean }) {
  const labels = getBuiltInLabels(locale);
  const links = getDeploymentConfig().localeRoutes.locales
    .filter((route) => route.locale !== locale)
    .map((route) => ({ locale: route.locale, label: languageName(route.locale), href: restrictedLocaleHref(pathname, route.locale) }));
  return <RestrictedLanguageSwitch label={labels.contentTree.languages} links={links} warning={labels.restrictedLocale.changeWarning} requireCleanUrl={requireCleanUrl} keepSelectionKey={keepSelectionKey} inSiteMenu={inSiteMenu} />;
}
