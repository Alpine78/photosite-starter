import { galleryPresentationFields } from "./gallery-presentation";
/**
 * The public gallery document: the `gallery` variant of `content-page.ts`'s
 * shared content page (ADR-0003 decision 1), and the Studio-facing half of
 * `gallery-pagination.ts`'s `CuratedGalleryPlacement` and `gallery-
 * sections.ts`'s `GallerySection` (AB#113).
 *
 * ## One document per language, like `article.ts` — not like `category.ts`
 *
 * `GallerySection.label`/`intro` are plain `string`/blocks, matching
 * `GalleryContentPage`'s own shape (`title`, `summary`, `body` are plain
 * per-language fields, exactly like `ArticleContentPage`) — not `category.ts`'s
 * one-document-every-language model. So this is one document per language,
 * identified by `contentId` + `language` together, mirroring `article.ts`
 * field for field on the page-level fields. Sections are gallery-local (AB#105:
 * "membership is placement-owned, never media-owned") and stay embedded here —
 * a gallery declares at most `MAX_GALLERY_SECTIONS` (20), never the pagination
 * bottleneck a placement list is.
 *
 * ## Placements live in `gallery-placement.ts`, not here
 *
 * AB#113 originally embedded a gallery's placements as one array field on this
 * document. AB#114 found that incompatible with its own "bounded, without
 * loading the complete gallery" requirement — Sanity's Content Lake filters
 * and projects whole documents, with no way to keyset-paginate a slice of one
 * document's array field, and a ~400-placement gallery at ADR-0002 §1's field
 * set already approaches Sanity's own 1,000-attribute document ceiling
 * (verified against Sanity's technical-limits documentation). Each placement
 * is therefore its own `galleryPlacement` document, referencing this one by
 * `gallery` — see that file's module comment for what stayed the same
 * (identity, uniqueness, immutability, visibility composing by AND per
 * ADR-0002 §3) and what changed (`order` is authored, not array position).
 *
 * ## What is deliberately not here
 *
 * **The bounded placement/section query and the cover fallback to the first
 * visible placement.** AB#114 owns both; this schema only stores an explicit
 * `cover` override.
 *
 * **AB#129's shuffle key.** `orderingRule`/`orderingSeed` declare a
 * seeded-random gallery; the materialized sort key each placement needs lives
 * on `galleryPlacement` (`shuffledOrder`/`shuffledOrderSeed`), written by
 * `npm run recompute:shuffled-order`, not here. This schema no longer blocks
 * publishing `seeded-random` (AB#129 PR2 lifted that): a routine publish is
 * allowed, and if the placements' keys do not yet match the current seed the
 * public adapter serves the gallery as temporarily unavailable
 * (`SanityGalleryError "ordering-stale"`) until the recompute runs. ADR-0009
 * and its 2026-08-28 amendment decide that two-step contract.
 */

import { CAPTURE_SEQUENCE_ORDERING_RULE } from "./capture-sequence";
import { CATEGORY_TYPE_NAME } from "./category";
import {
  CONTENT_BLOCK_KINDS,
  defineContentBodyField,
} from "./content-block";
import {
  makeContentIdentityValidator,
  rejectsSecondaryCategoryOverlap,
  validatesCanonicalCategoryChoice,
} from "./content-placement-validation";
import { validateGalleryPublication } from "./gallery-validation";
import { defineGallerySectionIntroField } from "./gallery-section-intro";
import { LANGUAGE_SUBTAG } from "./localized-text";
import { defineLocalizationReviewField, defineLocalizationSourceField, validateLocalizationReview } from "./localization-review";
import { LOCALIZED_SLUG_PATTERN } from "./localized-slug";
import { MEDIA_TYPE_NAME } from "./media";
import type {
  SchemaFieldDefinition,
  SchemaTypeDefinition,
  SchemaValidationContext,
  SchemaValidationResult,
} from "./schema-types";
import { publishedIdOf, validationClientOf } from "./validation";

export const GALLERY_TYPE_NAME = "gallery";

/** Same shape as `article.ts`'s `contentId` — never derived, hand-minted. */
const CONTENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SECTION_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SECTION_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Restates `gallery-sections.ts`'s `RESERVED_ALL_SECTION_SLUG`. */
const RESERVED_ALL_SECTION_SLUG = "all";

/**
 * Restates `gallery-sections.ts`'s own bounds for its `sections` array and
 * each entry's fields — schemas cannot import `src/lib` (ADR-0006), so these
 * are duplicated here and pinned equal by a test, the same as
 * `MAX_PLACEMENT_ID_LENGTH` in `gallery-placement.ts`. Without them, an
 * ordinary Studio publish can create a section catalog
 * `assertGallerySections` refuses at read time — too many sections, or an
 * overlong id/slug/label — rejecting the whole gallery for something Studio
 * itself allowed onto the page.
 */
export const MAX_GALLERY_SECTIONS = 20;
export const MAX_SECTION_ID_LENGTH = 248;
export const MAX_SECTION_SLUG_LENGTH = 256;
export const MAX_SECTION_LABEL_LENGTH = 256;

export const ORDERING_RULES = [
  "manual",
  "seeded-random",
  CAPTURE_SEQUENCE_ORDERING_RULE,
] as const;
type OrderingRule = (typeof ORDERING_RULES)[number];

/**
 * Restates `src/lib/gallery-pagination.ts`'s `MAX_GALLERY_ORDERING_SEED_LENGTH`
 * (a schema imports nothing from `src/` — ADR-0006), pinned equal by a test.
 * The seed rides inside `GalleryCursorScope.ordering` as
 * `seeded-random-v1:<seed>`, which is bounded to 256 chars; the 17-char prefix
 * leaves 239 for the seed itself. Without this a Studio publish could mint a
 * seed the pagination boundary later rejects.
 */
export const MAX_ORDERING_SEED_LENGTH = 256 - "seeded-random-v1:".length;

/**
 * Restates `gallery-placement.ts`'s `GALLERY_PLACEMENT_TYPE_NAME`. Importing
 * it directly would make this file and that one import each other — this
 * file already exports `GALLERY_TYPE_NAME`, which `gallery-placement.ts`
 * imports — so the string is duplicated here and pinned equal by a test
 * instead, the same shape as `MAX_SECTION_ID_LENGTH` above.
 */
export const GALLERY_PLACEMENT_DOCUMENT_TYPE = "galleryPlacement";

/**
 * The rule must be one of `ORDERING_RULES`, and a gallery can only become
 * `capture-sequence` once no placement references it (ADR-0022 §1: one
 * representation per gallery). Checked against every version of this gallery
 * — published and draft — so a placement drafted against it also counts. The
 * reverse direction, a placement against a capture-sequence gallery, is
 * refused by `gallery-placement.ts`.
 */
async function validatesOrderingRule(
  value: string | undefined,
  context: SchemaValidationContext,
): Promise<SchemaValidationResult> {
  if (value === undefined || !(ORDERING_RULES as readonly string[]).includes(value)) {
    return `Choose one of: ${ORDERING_RULES.join(", ")}`;
  }
  if (value !== CAPTURE_SEQUENCE_ORDERING_RULE) return true;

  const documentId = context.document?._id;
  if (typeof documentId !== "string") return true;
  const published = publishedIdOf(documentId);

  const hasPlacements = await validationClientOf(context).fetch<boolean>(
    `defined(*[_type == $type && gallery._ref in [$published, $draft]][0]._id)`,
    {
      type: GALLERY_PLACEMENT_DOCUMENT_TYPE,
      published,
      draft: `drafts.${published}`,
    },
  );
  if (hasPlacements) {
    return "This gallery still has placements. Capture sequence reads its photographs from their media documents instead, so remove or convert the placements first (ADR-0022 §7).";
  }
  return true;
}

// ---------------------------------------------------------------------------
// Cover duplicating the grid's own opening item: allowed, but flagged
// (AB#149, AC4) — non-blocking, mirroring gallery-placement.ts's own
// repeated-media warning (ADR-0002 §2).
// ---------------------------------------------------------------------------

type RawFirstPlacementQueryResult = {
  readonly mediaRef?: unknown;
} | null;

/**
 * Warns when the explicit cover being authored is also the gallery's first
 * visible placement in manual order — the exact duplication AB#149 makes the
 * hero's explicit-only cover exist to avoid *by default*, but which an
 * author may deliberately choose (ADR-0002 §2's precedent: allowed, flagged).
 *
 * Deliberately approximate, because this is a non-blocking hint rather than
 * the read-time source of truth `selectCuratedGalleryCover`/
 * `gallery-pagination.ts` remain: it orders by the placement's own `order`
 * field and a placement's `visible` flag only, the same as a `manual`
 * gallery's public read — it does not replicate a `seeded-random` gallery's
 * pinned-then-shuffled tiered order (ADR-0009 §3), and it does not
 * dereference into the placement's media for `publiclyRenderable`/
 * `privateOnly` the way the public read's AND-composition does (ADR-0002
 * §3). A `seeded-random` gallery, or one whose nominal first placement is not
 * actually publicly renderable, may therefore go unflagged even when its
 * true opening item does match — the cost of one Content Lake round trip
 * rather than replicating the whole public ordering pipeline in a Studio
 * validator for an advisory-only check.
 */
async function warnsAboutDuplicatingGridOpening(
  value: { readonly _ref?: unknown } | undefined,
  context: SchemaValidationContext,
): Promise<SchemaValidationResult> {
  const document = context.document;
  if (document === undefined) return true;

  const coverRef = typeof value?._ref === "string" ? value._ref : undefined;
  if (coverRef === undefined) return true;

  const documentId = document._id;
  if (typeof documentId !== "string") return true;

  const galleryRef = publishedIdOf(documentId);
  const result = await validationClientOf(context).fetch<RawFirstPlacementQueryResult>(
    `*[
      _type == $type &&
      gallery._ref == $galleryRef &&
      visible != false
    ] | order(order asc) [0]{ "mediaRef": media._ref }`,
    { type: GALLERY_PLACEMENT_DOCUMENT_TYPE, galleryRef },
  );

  const firstMediaRef = typeof result?.mediaRef === "string" ? result.mediaRef : undefined;
  if (firstMediaRef === undefined) return true;

  return publishedIdOf(firstMediaRef) === publishedIdOf(coverRef)
    ? "This cover is also the gallery's own first item in manual order. Allowed (ADR-0002 §2's precedent) — an authored hero may repeat the grid's opening photograph — but confirm it is intentional; this check approximates manual order and does not account for a seeded-random gallery's shuffled tier."
    : true;
}

function nonBlank(value: string | undefined): SchemaValidationResult {
  return value !== undefined && value.trim().length > 0
    ? true
    : "Enter a non-empty value";
}

/**
 * Syntax, per-language uniqueness across every public content type, and
 * immutability — the same three questions `article.ts`'s `validateArticleIdentity`
 * asks, sharing the exact implementation, so a `contentId` cannot be claimed by
 * both an article and a gallery, and cannot change variant between its own
 * language versions.
 */
const validateGalleryIdentity = makeContentIdentityValidator({
  ownType: GALLERY_TYPE_NAME,
  siblingTypes: ["article", "gallery"],
  idPattern: CONTENT_ID,
  idHint: "Use lowercase letters, digits, and single hyphens, e.g. northern-coast-2026",
});

type RawOrderingDocument = { readonly orderingRule?: unknown };

function validatesOrderingSeed(
  value: string | undefined,
  context: { readonly document?: Readonly<Record<string, unknown>> },
): SchemaValidationResult {
  const rule = (context.document as RawOrderingDocument | undefined)?.orderingRule;
  if (rule === "seeded-random") {
    if (value === undefined || value.trim().length === 0) {
      return "orderingSeed is required while orderingRule is seeded-random";
    }
    // Surrounding whitespace is rejected, not silently trimmed: the seed is
    // stored verbatim on the gallery, written verbatim as `shuffledOrderSeed`
    // on each placement by the recompute step, and compared for equality in
    // the adapter's stale-count query. A trim anywhere in that chain that is
    // not applied everywhere would leave the gallery permanently
    // `ordering-stale` (AB#129).
    if (value !== value.trim()) {
      return "orderingSeed must not begin or end with whitespace";
    }
    return value.length <= MAX_ORDERING_SEED_LENGTH
      ? true
      : `Keep the ordering seed to ${MAX_ORDERING_SEED_LENGTH} characters or fewer`;
  }
  return value === undefined
    ? true
    : "orderingSeed is only used while orderingRule is seeded-random";
}

export const sectionsField: SchemaFieldDefinition = {
  name: "sections",
  title: "Sections",
  type: "array",
  description: `Named groups of this gallery's photographs, shown in order. At most ${MAX_GALLERY_SECTIONS}.`,
  validation: (rule) => rule.max(MAX_GALLERY_SECTIONS),
  of: [
    {
      type: "object",
      fields: [
        {
          name: "sectionId",
          title: "Section ID",
          type: "string",
          validation: (rule) =>
            rule.required().custom<string>((value) => {
              if (value === undefined || !SECTION_ID.test(value)) {
                return "Use lowercase letters, digits, and single hyphens";
              }
              return value.length <= MAX_SECTION_ID_LENGTH
                ? true
                : `Keep section id to ${MAX_SECTION_ID_LENGTH} characters or fewer`;
            }),
        },
        {
          name: "slug",
          title: "Path segment",
          type: "string",
          validation: (rule) =>
            rule.required().custom<string>((value) => {
              if (value === undefined || !SECTION_SLUG_PATTERN.test(value)) {
                return "Use lowercase letters, digits, and single hyphens";
              }
              if (value === RESERVED_ALL_SECTION_SLUG) {
                return `"${RESERVED_ALL_SECTION_SLUG}" is reserved for the unfiltered view`;
              }
              return value.length <= MAX_SECTION_SLUG_LENGTH
                ? true
                : `Keep the path segment to ${MAX_SECTION_SLUG_LENGTH} characters or fewer`;
            }),
        },
        {
          name: "label",
          title: "Label",
          type: "string",
          validation: (rule) =>
            rule.required().custom<string>((value) => {
              if (value === undefined || value.trim().length === 0) {
                return "Enter a non-empty value";
              }
              return value.length <= MAX_SECTION_LABEL_LENGTH
                ? true
                : `Keep the label to ${MAX_SECTION_LABEL_LENGTH} characters or fewer`;
            }),
        },
        defineGallerySectionIntroField({
          name: "intro",
          title: "Introduction",
          description: "A short introduction shown once, on this section's first page.",
        }),
      ],
    },
  ],
};

export const galleryType: SchemaTypeDefinition = {
  name: GALLERY_TYPE_NAME,
  title: "Gallery",
  type: "document",
  description:
    "One gallery in one language. Its placed photographs form the image grid; the optional body text is shown separately from them.",
  validation: (rule) =>
    rule.custom<Readonly<Record<string, unknown>>>((value, context) => {
      const review = validateLocalizationReview(value);
      return review === true ? validateGalleryPublication(value, context, GALLERY_TYPE_NAME) : review;
    }),
  fields: [
    ...galleryPresentationFields(true),
    {
      name: "contentId",
      title: "Content ID",
      type: "string",
      description:
        "Stable identity shared by every language version of this page. Mint it once and never change it.",
      validation: (rule) => rule.required().custom(validateGalleryIdentity),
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
      validation: (rule) => rule.required().custom(nonBlank),
    },
    {
      name: "slug",
      title: "Path segment",
      type: "string",
      description:
        "The end of this page's web address, in lowercase letters, digits and hyphens. It stays fixed once published; a later change needs a separate address change that redirects the old address.",
      validation: (rule) =>
        rule.required().custom<string>((value) =>
          value !== undefined && LOCALIZED_SLUG_PATTERN.test(value)
            ? true
            : "Use lowercase letters, digits, and single hyphens",
        ),
    },
    {
      name: "allowPhotoEnquiries",
      title: "Allow photograph enquiries",
      type: "boolean",
      initialValue: true,
      description: "Allow enquiries from this public gallery. Each photograph must also be opted in. Client galleries never use this action.",
    },
    {
      // Editor help omits the decision reference: AB#106.
      name: "summary",
      title: "Short lead",
      type: "text",
      description: "Shown at the top of the page, above the image grid.",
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
        "Optional. When the real-world event or session this gallery documents actually happened, if that differs from when it was published here — for example, publishing an earlier trip's gallery after a later one is already live. Left empty, the gallery is ordered and dated by Published above.",
    },
    {
      // Editor help omits the decision reference: AB#150, ADR-0017.
      name: "endDate",
      title: "Scheduled end date",
      type: "datetime",
      description:
        "Optional. Once this time passes, the gallery is treated as unpublished everywhere — removed from listings and the sitemap, and its address shows a not-found page — without unpublishing it by hand. Leave empty for a gallery with no scheduled end.",
    },
    {
      // Editor help omits the decision reference: AB#114, AB#149.
      name: "cover",
      title: "Cover",
      type: "reference",
      to: [{ type: MEDIA_TYPE_NAME }],
      description:
        "Optional. Shown on listing cards and as the large image at the top of the gallery page. When empty, listing cards use the gallery's first visible photograph and the page shows no large top image.",
      validation: (rule) => rule.custom(warnsAboutDuplicatingGridOpening).warning(),
    },
    {
      name: "tags",
      title: "Tags",
      type: "array",
      of: [{ type: "string" }],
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
      validation: (rule) =>
        rule.custom<readonly { readonly _ref?: unknown }[]>(
          rejectsSecondaryCategoryOverlap,
        ),
    },
    {
      // Editor help omits the decision reference: ADR-0009, ADR-0022.
      name: "orderingRule",
      title: "Ordering",
      type: "string",
      description:
        "Manual shows the photographs in the order you give them. Seeded random shuffles them into a repeatable order; pinned leads stay first. After choosing Seeded random, or changing the seed below, run \"npm run recompute:shuffled-order\" — until it finishes, the public site shows the gallery as temporarily unavailable. Capture sequence uses no placements: the gallery shows the photographs whose capture-sequence field names it, in file-name order.",
      initialValue: "manual" satisfies OrderingRule,
      options: {
        list: ORDERING_RULES.map((value) => ({
          title:
            value === "manual"
              ? "Manual (placement order)"
              : value === "seeded-random"
                ? "Seeded random"
                : "Capture sequence (file-name order, no placements)",
          value,
        })),
        layout: "radio",
      },
      validation: (rule) => rule.required().custom<string>(validatesOrderingRule),
    },
    {
      // Editor help omits the decision reference: ADR-0009.
      name: "orderingSeed",
      title: "Ordering seed",
      type: "string",
      description:
        "Required for Seeded random ordering; not used otherwise. Changing it reshuffles the gallery — run \"npm run recompute:shuffled-order\" afterwards.",
      validation: (rule) => rule.custom(validatesOrderingSeed),
    },
    sectionsField,
    defineLocalizationSourceField(),
    defineLocalizationReviewField(),
    defineContentBodyField({
      name: "body",
      title: "Body",
      description: `Optional long-form editorial content, separate from the curated grid above: ${CONTENT_BLOCK_KINDS.join(", ")}.`,
    }),
  ],
  preview: {
    select: { title: "title", subtitle: "slug", media: "cover.image" },
  },
};
