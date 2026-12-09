import type { StructureResolver } from "sanity/structure";
import { STUDIO_VALIDATION_API_VERSION } from "../sanity/schemas/validation";
import {
  EDITORIAL_LISTS, PROOF_GALLERY_LIST, PROOF_NOTICES_NEEDING_ACTION_FILTER, PROOF_REMINDER_SETTINGS_INCOMPLETE_FILTER, PROOF_REMINDERS_NEEDING_ACTION_FILTER,
  PROOF_SELECTION_LIST, PROOF_WORKING_SELECTION_LIST, resolveSingletonDocumentId, SINGLETON_QUERY,
  type EditorialPolicyOptions, type SingletonType,
} from "./editorial-policy";
import { editorialTitle, languageTitle } from "./editorial-locales";
import { languageChoiceName } from "./language-choice";
import { DOCUMENT_TYPE_ICONS, STRUCTURE_ICONS } from "./type-icons";

/** Page types written one document per language; their lists open by language first. */
export const LANGUAGE_LIST_TYPES = ["article", "gallery", "service", "poll"] as const;
export const LANGUAGE_LIST_FILTER = "_type == $type && language == $language";

export type EditorialStructureOptions = EditorialPolicyOptions & Readonly<{ authoringLanguages?: readonly string[] }>;

export const editorialStructureFor = (options: EditorialStructureOptions = {}): StructureResolver => (S, context) => {
  const languages = [...new Set(options.authoringLanguages ?? [])];
  const singleton = (type: SingletonType, title: string) => S.listItem()
    .id(type).title(title).i18n(editorialTitle(type)).icon(DOCUMENT_TYPE_ICONS[type]).child(async () => {
      const client = context.getClient({ apiVersion: STUDIO_VALIDATION_API_VERSION })
        .withConfig({ perspective: "raw", useCdn: false });
      const id = await resolveSingletonDocumentId(type, () => client.fetch(SINGLETON_QUERY, { type }));
      return S.document().schemaType(type).documentId(id).title(title).i18n(editorialTitle(type));
    });
  // One entry per configured language, then every document of the type: a document
  // whose language is missing or no longer configured stays reachable there.
  const languageLists = (type: (typeof LANGUAGE_LIST_TYPES)[number], title: string) => S.list().id(type)
    .title(title).i18n(editorialTitle(type)).items([
      ...languages.map((language) => {
        const name = languageChoiceName(language, "en-US");
        return S.listItem().id(`${type}-${language}`).title(name).i18n(languageTitle(language)).icon(STRUCTURE_ICONS.language)
          .child(S.documentList().id(`${type}-${language}`).title(name).i18n(languageTitle(language))
            .schemaType(type).apiVersion(STUDIO_VALIDATION_API_VERSION)
            .filter(LANGUAGE_LIST_FILTER).params({ type, language }).menuItems(S.orderingMenuItemsForType(type)));
      }),
      S.divider(),
      S.listItem().id(`${type}-all`).title("All languages").i18n(editorialTitle("allLanguages")).icon(STRUCTURE_ICONS.allLanguages)
        .child(S.documentTypeList(type).id(`${type}-all`).title(title).i18n(editorialTitle(type))),
    ]);
  return S.list().title("Content").i18n(editorialTitle("content")).items([
    singleton("homePage", "Home page"),
    singleton("siteSettings", "Site settings"),
    S.divider(),
    // Proof galleries appear only when the Studio enables them (ADR-0038).
    ...[...EDITORIAL_LISTS.slice(0, 1), ...(options.proofGalleries ? [PROOF_GALLERY_LIST] : []), ...EDITORIAL_LISTS.slice(1)].map(({ type, title }) => S.documentTypeListItem(type)
      .title(title).i18n(editorialTitle(type))
      .child(isLanguageListType(type) && languages.length
        ? languageLists(type, title)
        : S.documentTypeList(type).title(title).i18n(editorialTitle(type)))),
    // The site's private proof records, read-only (ADR-0038 decisions 5 and 6). A list
    // reflects the five-minute threshold when it is opened or refreshed.
    ...(options.proofGalleries ? [
      S.divider(),
      S.listItem().id("proofNoticesNeedingAction").title("Proof notices needing action").i18n(editorialTitle("proofNoticesNeedingAction")).icon(STRUCTURE_ICONS.proofNoticesNeedingAction)
        .child(S.documentList().id("proofNoticesNeedingAction").title("Proof notices needing action").i18n(editorialTitle("proofNoticesNeedingAction"))
          .schemaType("clientProofNotice").apiVersion(STUDIO_VALIDATION_API_VERSION).filter(PROOF_NOTICES_NEEDING_ACTION_FILTER)
          .defaultOrdering([{ field: "createdAt", direction: "desc" }])),
      S.listItem().id("proofRemindersNeedingAction").title("Reminders needing action").i18n(editorialTitle("proofRemindersNeedingAction")).icon(STRUCTURE_ICONS.proofRemindersNeedingAction)
        .child(S.documentList().id("proofRemindersNeedingAction").title("Reminders needing action").i18n(editorialTitle("proofRemindersNeedingAction"))
          .schemaType("clientProofReminder").apiVersion(STUDIO_VALIDATION_API_VERSION).filter(PROOF_REMINDERS_NEEDING_ACTION_FILTER)
          .defaultOrdering([{ field: "createdAt", direction: "desc" }])),
      S.listItem().id("proofReminderSettingsIncomplete").title("Incomplete reminder settings").i18n(editorialTitle("proofReminderSettingsIncomplete")).icon(STRUCTURE_ICONS.proofReminderSettingsIncomplete)
        .child(S.documentList().id("proofReminderSettingsIncomplete").title("Incomplete reminder settings").i18n(editorialTitle("proofReminderSettingsIncomplete"))
          .schemaType("clientProofGallery").apiVersion(STUDIO_VALIDATION_API_VERSION).filter(PROOF_REMINDER_SETTINGS_INCOMPLETE_FILTER)),
      S.documentTypeListItem(PROOF_WORKING_SELECTION_LIST.type).title(PROOF_WORKING_SELECTION_LIST.title).i18n(editorialTitle(PROOF_WORKING_SELECTION_LIST.type))
        .child(S.documentTypeList(PROOF_WORKING_SELECTION_LIST.type).title(PROOF_WORKING_SELECTION_LIST.title).i18n(editorialTitle(PROOF_WORKING_SELECTION_LIST.type))),
      S.documentTypeListItem(PROOF_SELECTION_LIST.type).title(PROOF_SELECTION_LIST.title).i18n(editorialTitle(PROOF_SELECTION_LIST.type))
        .child(S.documentTypeList(PROOF_SELECTION_LIST.type).title(PROOF_SELECTION_LIST.title).i18n(editorialTitle(PROOF_SELECTION_LIST.type))),
    ] : []),
  ]);
};

export const editorialStructure = editorialStructureFor();

function isLanguageListType(type: string): type is (typeof LANGUAGE_LIST_TYPES)[number] {
  return LANGUAGE_LIST_TYPES.some((candidate) => candidate === type);
}
