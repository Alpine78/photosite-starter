/**
 * The public article document: the `article` variant of `content-page.ts`'s
 * shared content page (ADR-0003 decision 1).
 *
 * ## One document per language, unlike a category
 *
 * `category.ts` is one document describing every published language, because a
 * category has no per-language publication lifecycle of its own to preserve.
 * An article does: ADR-0003 decision 7 lets a page's languages be authored,
 * reviewed, and published independently, and AB#125's later localized-version
 * workflow starts a new language as its own linked draft. So this document
 * carries one language's text directly — `title`, `slug`, `summary`, and `body`
 * are plain fields, not `localizedText`/`localizedSlug` arrays — and `language`
 * plus the immutable `contentId` together identify one version. Two documents
 * may legitimately share a `contentId` (one per published language); no two may
 * share both `contentId` and `language`.
 *
 * ## Canonical placement follows AB#102, tags stay separate
 *
 * `category.ts`'s module comment reserves `canonicalCategory` and
 * `secondaryCategories` for the documents that place themselves — this is one
 * of the two (`sanity/schemas/README` at AB#113 time adds the other, for
 * galleries). `content-tree.ts` remains the authoritative backstop; this
 * schema only keeps a standard Studio publish from creating the state that
 * backstop exists to catch: document validation requires exactly one of
 * `canonicalAtStoryRoot` and `canonicalCategory`, so the ordinary editor
 * cannot publish an article with no canonical placement (Sanity's own
 * validation model blocks *publishing*, not saving a draft, which is exactly
 * ADR-0003 decision 5's "draft content may remain unplaced while it is being
 * authored"). `tags` are free keywords, unrelated to categories and consuming
 * no tree depth (ADR-0003 decision 4).
 *
 * ## Body
 *
 * `body` is `defineContentBodyField` with every shared block kind allowed
 * (ADR-0003 decision 2) — the same call a gallery's own optional body will
 * make. Media placed there is a body placement, never the gallery's curated
 * result set.
 *
 * ## What is deliberately not here
 *
 * **The gallery variant.** A separate `gallery` document type is AB#113's,
 * once the project-owned gallery, section, and media-placement contracts are
 * stable — this schema does not grow a variant switch.
 *
 * **Publication state.** Native Sanity draft/publish, exactly as `media.ts` and
 * `category.ts` reason: `sanity-client.ts` asks only for the published
 * perspective, so an unpublished article is not filtered out, it is not in the
 * data at all.
 */

import { validateArticlePublication } from "./article-validation";
import { articleEndGallerySectionsField, MAX_ARTICLE_END_SECTION_HEADING_LENGTH, validateArticleEndSections } from "./article-end-sections";
import {
  CONTENT_BLOCK_KINDS,
  defineContentBodyField,
} from "./content-block";
import { CATEGORY_TYPE_NAME } from "./category";
import {
  makeContentIdentityValidator,
  rejectsSecondaryCategoryOverlap,
  validatesCanonicalCategoryChoice,
} from "./content-placement-validation";
import { LANGUAGE_SUBTAG } from "./localized-text";
import { defineLocalizationReviewField, defineLocalizationSourceField, validateLocalizationReview } from "./localization-review";
import { LOCALIZED_SLUG_PATTERN } from "./localized-slug";
import { MEDIA_TYPE_NAME } from "./media";
import type {
  SchemaValidationContext,
  SchemaTypeDefinition,
  SchemaValidationResult,
} from "./schema-types";
import { publishedIdOf, validationClientOf } from "./validation";

export const ARTICLE_TYPE_NAME = "article";

/**
 * `contentId` is minted by hand, like `categoryId` and `mediaId`: never
 * derived from `_id`, `slug`, or `title`, none of which is stable across a
 * rename, a URL change, or a translation.
 */
const CONTENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const END_GALLERY_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_ARTICLE_END_GALLERY_ID_LENGTH = 128;

function nonBlank(value: string | undefined): SchemaValidationResult {
  return value !== undefined && value.trim().length > 0
    ? true
    : "Enter a non-empty value";
}

async function validateEndGalleryIdentity(
  value: string | undefined,
  context: SchemaValidationContext,
): Promise<SchemaValidationResult> {
  if (value !== undefined && (
    !END_GALLERY_ID.test(value) ||
    value.length > MAX_ARTICLE_END_GALLERY_ID_LENGTH
  )) {
    return `Use at most ${MAX_ARTICLE_END_GALLERY_ID_LENGTH} lowercase letters, digits, and single hyphens.`;
  }
  const document = context.document;
  const documentId =
    typeof document?._id === "string" ? document._id : undefined;
  const contentId =
    typeof document?.contentId === "string" ? document.contentId : undefined;
  if (documentId === undefined || contentId === undefined) return true;
  const published = publishedIdOf(documentId);
  const result = await validationClientOf(context, "published").fetch<{
    readonly published: { readonly endGalleryId?: string | null } | null;
    readonly siblings: readonly {
      readonly _id: string;
      readonly endGalleryId?: string | null;
    }[];
  }>(
    `{
      "published": *[_id == $published][0]{endGalleryId},
      "siblings": *[
        _type == $type && contentId == $contentId &&
        !sanity::versionOf($published)
      ]{_id, endGalleryId}
    }`,
    { type: ARTICLE_TYPE_NAME, contentId, published },
  );
  const existing = result.published?.endGalleryId;
  if (typeof existing === "string" && existing !== value) {
    return `End-gallery id "${existing}" is already published and cannot be changed.`;
  }
  // A translation may omit the optional result (AB#161 AC1). Consistency
  // applies to declared gallery identities, not to translation completeness.
  if (value === undefined) return true;
  const conflict = result.siblings.find(
    (sibling) =>
      sibling._id !== documentId &&
      typeof sibling.endGalleryId === "string" &&
      sibling.endGalleryId !== value,
  );
  return conflict === undefined
    ? true
    : "Language versions that declare an end gallery must use the same end-gallery id.";
}

/**
 * Syntax, per-language uniqueness (across every public content type, not just
 * other articles — AB#113 widens this from article-only), and immutability, in
 * one round trip — the same three questions `media.ts`'s `validateMediaIdentity`
 * asks, scoped by `language` because unlike a photograph's `mediaId`, one
 * `contentId` legitimately identifies several documents: one per published
 * language. Also refuses a `contentId` already claimed by a gallery in another
 * language, since a page's variant cannot change between language versions.
 */
const validateArticleIdentity = makeContentIdentityValidator({
  ownType: ARTICLE_TYPE_NAME,
  siblingTypes: ["article", "gallery"],
  idPattern: CONTENT_ID,
  idHint: "Use lowercase letters, digits, and single hyphens, e.g. reading-coastal-light",
});

export const articleType: SchemaTypeDefinition = {
  name: ARTICLE_TYPE_NAME,
  title: "Article",
  type: "document",
  description:
    "One article in one language. Photographs placed in its body appear in the text only; they do not turn the article into a gallery.",
  validation: (rule) => [
    rule.custom<Readonly<Record<string, unknown>>>((value, context) => {
      const review = validateLocalizationReview(value);
      return review === true ? validateArticlePublication(value, context, ARTICLE_TYPE_NAME) : review;
    }),
    rule.custom<Readonly<Record<string, unknown>>>((value, context) =>
      validateArticleEndSections(value ?? context.document, context)),
  ],
  fields: [
    {
      name: "contentId",
      title: "Content ID",
      type: "string",
      description:
        "Stable identity shared by every language version of this page. Mint it once and never change it — moves, renames, and translations must leave it alone.",
      validation: (rule) => rule.required().custom(validateArticleIdentity),
    },
    {
      name: "language",
      title: "Language",
      type: "string",
      description: "The language this page is written in.",
      validation: (rule) =>
        rule.required().custom<string>((value) =>
          value !== undefined && LANGUAGE_SUBTAG.test(value)
            ? true
            : "Use a two- or three-letter lowercase language subtag, e.g. fi or en",
        ),
    },
    {
      name: "title",
      title: "Title",
      type: "string",
      description: "The page's main heading. Headings in the body text start one level below it.",
      validation: (rule) => rule.required().custom(nonBlank),
    },
    {
      // Editor help omits the decision reference: ADR-0003 decision 7.
      name: "slug",
      title: "Path segment",
      type: "string",
      description:
        "The end of this page's web address, in lowercase letters, digits and hyphens, e.g. reading-coastal-light. It stays fixed once published; a later change needs a separate address change that redirects the old address.",
      validation: (rule) =>
        rule.required().custom<string>((value) =>
          value !== undefined && LOCALIZED_SLUG_PATTERN.test(value)
            ? true
            : "Use lowercase letters, digits, and single hyphens, e.g. reading-coastal-light",
        ),
    },
    {
      name: "summary",
      title: "Short lead",
      type: "text",
      description: "Shown on listing cards and at the head of the page.",
    },
    {
      // Editor help omits the decision reference: AB#172.
      name: "summaryListingOnly",
      title: "Show the short lead only on listings",
      type: "boolean",
      description:
        "Turn on when the page's own text already restates the short lead (for example a legacy intro text). The lead then shows on listing cards and in search-engine descriptions, but not on the page itself.",
      initialValue: false,
    },
    {
      // Editor help omits the decision reference: AB#151.
      name: "author",
      title: "Author",
      type: "string",
      description:
        "Optional. Replaces the photographer name from Site settings in this article's byline. Leave empty to show the site-wide name; a single-author site never needs this.",
    },
    {
      // Editor help omits the decision reference: AB#161.
      name: "endGalleryId",
      title: "End-gallery ID",
      type: "string",
      description:
        "Optional identifier for a large gallery shown after the article's text. Leave empty when the article has none; never change it after publication.",
      validation: (rule) => rule.custom(validateEndGalleryIdentity),
    },
    articleEndGallerySectionsField,
    {
      name: "endGallerySectionHeading",
      title: "End-gallery filter heading",
      type: "string",
      description: "Required with sections. Describe what these groups mean in this article's language.",
      validation: (rule) => rule.max(MAX_ARTICLE_END_SECTION_HEADING_LENGTH),
    },
    {
      // Editor help omits the decision reference: AB#150, ADR-0017.
      name: "publishedAt",
      title: "Published",
      type: "datetime",
      description:
        "When this page went live here. Listings are ordered and dated by it unless Event date below is set.",
      validation: (rule) => rule.required(),
    },
    {
      // Editor help omits the decision reference: AB#150, ADR-0017.
      name: "eventDate",
      title: "Event date",
      type: "datetime",
      description:
        "Optional. When the real-world event or session this page documents actually happened, if that differs from when it was published here — for example, publishing an earlier trip's gallery after a later one is already live. Left empty, the page is ordered and dated by Published above.",
    },
    {
      // Editor help omits the decision reference: AB#150, ADR-0017.
      name: "endDate",
      title: "Scheduled end date",
      type: "datetime",
      description:
        "Optional. Once this time passes, the page is treated as unpublished everywhere — removed from listings and the sitemap, and its address shows a not-found page — without unpublishing it by hand. Leave empty for a page with no scheduled end.",
    },
    {
      name: "cover",
      title: "Cover",
      type: "reference",
      to: [{ type: MEDIA_TYPE_NAME }],
      description:
        "Optional. A page with none renders as a text card rather than borrowing another page's image.",
    },
    {
      name: "tags",
      title: "Tags",
      type: "array",
      of: [{ type: "string" }],
      description:
        "Free keywords, separate from categories. They do not create pages or add levels to the site's category structure.",
    },
    {
      name: "canonicalAtStoryRoot",
      title: "Place at story root",
      type: "boolean",
      description:
        "Makes this page a direct child of the localized story namespace. Leave off when a category owns the canonical route.",
      initialValue: false,
    },
    {
      name: "canonicalCategory",
      title: "Canonical category",
      type: "reference",
      to: [{ type: CATEGORY_TYPE_NAME }],
      description:
        "The category that owns this page's public detail route and breadcrumb. Leave empty only when Place at story root is selected.",
      validation: (rule) => rule.custom(validatesCanonicalCategoryChoice),
    },
    {
      name: "secondaryCategories",
      title: "Secondary categories",
      type: "array",
      of: [{ type: "reference", to: [{ type: CATEGORY_TYPE_NAME }] }],
      description:
        "Additional listing categories. Each links to the one canonical detail route rather than creating a second page.",
      validation: (rule) =>
        rule.custom<readonly { readonly _ref?: unknown }[]>(
          rejectsSecondaryCategoryOverlap,
        ),
    },
    defineLocalizationSourceField(),
    defineLocalizationReviewField(),
    defineContentBodyField({
      name: "body",
      title: "Body",
      description: `The page's editorial content: ${CONTENT_BLOCK_KINDS.join(", ")}.`,
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: { title: "title", subtitle: "slug", media: "cover.image" },
  },
};
