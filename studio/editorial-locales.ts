import { defineLocaleResourceBundle } from "sanity/i18n";
import { languageChoiceName } from "./language-choice";

export const EDITORIAL_LOCALE_NAMESPACE = "photosite-editorial";

/** Key of a per-language structure entry's title; the configured languages vary per Studio. */
export const languageTitleKey = (language: string) => `structure.language.${language}.title`;

/** Each configured authoring language named in the bundle's own language. */
export function languageTitleResources(locale: string, languages: readonly string[]): Record<string, string> {
  return Object.fromEntries(languages.map((language) => [languageTitleKey(language), languageChoiceName(language, locale)]));
}

export function editorialLocaleBundlesFor(languages: readonly string[]) {
  return [
    defineLocaleResourceBundle({
      locale: "en-US",
      namespace: EDITORIAL_LOCALE_NAMESPACE,
      resources: async () => ({ ...(await import("./locales/en-us")).default, ...languageTitleResources("en-US", languages) }),
    }),
    defineLocaleResourceBundle({
      locale: "fi-FI",
      namespace: EDITORIAL_LOCALE_NAMESPACE,
      resources: async () => ({ ...(await import("./locales/fi-fi")).default, ...languageTitleResources("fi-FI", languages) }),
    }),
  ];
}

const titleKeys = {
  clientDeliveryGallery: "structure.client-galleries.title",
  clientProofGallery: "structure.proof-galleries.title",
  clientProofSelectionVersion: "structure.proof-selections.title",
  clientProofSelection: "structure.proof-working-selections.title",
  proofNoticesNeedingAction: "structure.proof-notices.title",
  proofRemindersNeedingAction: "structure.proof-reminders.title",
  proofReminderSettingsIncomplete: "structure.proof-reminder-settings.title",
  content: "structure.content.title",
  homePage: "structure.home-page.title",
  siteSettings: "structure.site-settings.title",
  service: "structure.services.title",
  article: "structure.articles.title",
  gallery: "structure.galleries.title",
  galleryPlacement: "structure.gallery-images.title",
  media: "structure.shared-media.title",
  category: "structure.categories.title",
  articleEndGalleryPlacement: "structure.article-end-galleries.title",
  poll: "structure.polls.title",
  keyword: "structure.keywords.title",
  keywordCategory: "structure.keyword-categories.title",
  allLanguages: "structure.all-languages.title",
} as const;

export function editorialTitle(type: keyof typeof titleKeys) {
  return { title: { key: titleKeys[type], ns: EDITORIAL_LOCALE_NAMESPACE } };
}

export function languageTitle(language: string) {
  return { title: { key: languageTitleKey(language), ns: EDITORIAL_LOCALE_NAMESPACE } };
}
