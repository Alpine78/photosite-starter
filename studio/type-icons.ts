import { ArchiveIcon } from "@sanity/icons/Archive";
import { BarChartIcon } from "@sanity/icons/BarChart";
import { BellIcon } from "@sanity/icons/Bell";
import { CaseIcon } from "@sanity/icons/Case";
import { CheckmarkCircleIcon } from "@sanity/icons/CheckmarkCircle";
import { ClipboardIcon } from "@sanity/icons/Clipboard";
import { ClipboardImageIcon } from "@sanity/icons/ClipboardImage";
import { CogIcon } from "@sanity/icons/Cog";
import { DocumentsIcon } from "@sanity/icons/Documents";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { EnvelopeIcon } from "@sanity/icons/Envelope";
import { FolderIcon } from "@sanity/icons/Folder";
import { HashIcon } from "@sanity/icons/Hash";
import { HomeIcon } from "@sanity/icons/Home";
import { ImageIcon } from "@sanity/icons/Image";
import { ImagesIcon } from "@sanity/icons/Images";
import { PackageIcon } from "@sanity/icons/Package";
import { TagIcon } from "@sanity/icons/Tag";
import { TagsIcon } from "@sanity/icons/Tags";
import { ThLargeIcon } from "@sanity/icons/ThLarge";
import { ThListIcon } from "@sanity/icons/ThList";
import { TranslateIcon } from "@sanity/icons/Translate";
import { UsersIcon } from "@sanity/icons/Users";
import { WarningOutlineIcon } from "@sanity/icons/WarningOutline";
import type { ComponentType } from "react";
import type { SchemaTypeDefinition } from "../sanity/schemas/schema-types";

type Icon = ComponentType;

/**
 * One icon per document type. Structure list items and previews of documents
 * without an image fall back to the schema type's icon, so this map is the
 * single place a type's icon is chosen.
 */
export const DOCUMENT_TYPE_ICONS = {
  homePage: HomeIcon,
  siteSettings: CogIcon,
  clientDeliveryGallery: PackageIcon,
  clientProofGallery: UsersIcon,
  clientProofSelection: ClipboardIcon,
  clientProofSelectionVersion: CheckmarkCircleIcon,
  clientProofNotice: EnvelopeIcon,
  clientProofReminder: BellIcon,
  service: CaseIcon,
  article: DocumentTextIcon,
  gallery: ImagesIcon,
  galleryPlacement: ThLargeIcon,
  media: ImageIcon,
  category: FolderIcon,
  articleEndGalleryPlacement: ThListIcon,
  poll: BarChartIcon,
  keyword: TagIcon,
  keywordCategory: TagsIcon,
  keywordTaxonomyState: HashIcon,
  legacyDeliveryGallery: ArchiveIcon,
  legacyDeliveryImage: ClipboardImageIcon,
} as const satisfies Record<string, Icon>;

/** Structure entries that are not a document type of their own. */
export const STRUCTURE_ICONS = {
  proofNoticesNeedingAction: EnvelopeIcon,
  proofRemindersNeedingAction: BellIcon,
  proofReminderSettingsIncomplete: WarningOutlineIcon,
  language: TranslateIcon,
  allLanguages: DocumentsIcon,
} as const satisfies Record<string, Icon>;

export function documentTypeIcon(type: string): Icon | undefined {
  return Object.hasOwn(DOCUMENT_TYPE_ICONS, type) ? DOCUMENT_TYPE_ICONS[type as keyof typeof DOCUMENT_TYPE_ICONS] : undefined;
}

/** Give a document type its icon; a type that already declares one keeps it. */
export function withTypeIcon<T extends SchemaTypeDefinition>(type: T): T {
  if (type.type !== "document" || "icon" in type) return type;
  const icon = documentTypeIcon(type.name);
  return icon ? { ...type, icon } : type;
}
