# Sanity Studio schemas

The document types this site reads, as plain objects that import nothing.

This directory is **content-store configuration, not application code**. Nothing under
`src/` imports it, and it is never bundled into the site — the same reasoning that keeps
the deployment tooling in `scripts/`. The application reads content through the adapters
in `src/lib`, which know the field names and never the Studio (ADR-0006).

## Why there is no `sanity` package here

A Sanity schema type is a plain JavaScript object. `defineType` and `defineField` are
typed identity helpers: convenient inside a Studio, and a dependency here. Importing them
would pull the `sanity` package into a repository that deliberately runs without a CMS
library, so the types are written as plain objects and checked against the local
declarations in [`schemas/schema-types.ts`](schemas/schema-types.ts) instead.

Those declarations cover only what these schemas use. Widen them when a schema needs
something, not in advance.

## Using them in a Studio

The Studio uses the site owner's own Sanity project and billing
(see [`docs/sanity-setup.md`](../docs/sanity-setup.md)). The optional standalone
[`studio/`](../studio/README.md) application imports these files directly and has
its own dependency lockfile and build, separate from the public site. A customer
can also use these schemas in another Studio:

```ts
// sanity.config.ts, in the owner's Studio project
import { defineSchemaTypes } from "./path/to/photosite-starter/sanity/schemas";

export default defineConfig({
  // …project, dataset, plugins…
  schema: {
    // Whether this dataset is world-readable. It decides which fields exist:
    // a public dataset is offered no place to record where a master lives,
    // because anyone holding the project id can read every published document
    // in it.
    types: defineSchemaTypes({
      datasetVisibility: "private",
      // The generated story root in every configured locale's route space,
      // one entry per SITE_LOCALE_ROUTES locale. This example matches
      // SITE_LOCALE_ROUTES=fi||tarinat|palvelut,en|en|stories|services.
      storyRootPaths: ["/tarinat", "/en/stories"],
    }),
  },
});
```

`storyRootPaths` must list every configured locale's story namespace from
`SITE_LOCALE_ROUTES` — the default locale's unprefixed and each other locale's with its
own prefix — in the same order that doesn't matter, but with none missing. The schema
uses the full list to stop an editor from publishing both a generated `story-root` entry
and a static link to any configured locale's copy of that same destination; naming only
one locale's path would leave every other locale's collision undetected until the site
reads the document. The runtime adapter repeats that check against the deployment's
validated route configuration.

`datasetVisibility` must match the site's own `SANITY_DATASET_VISIBILITY`, and both must
match what the dataset actually is in Sanity. It is not a preference: a public dataset is
readable by anyone holding the project id, so the archive-location field does not exist
there at all, and on the site's side declaring `private` makes the read token required —
an unauthenticated read of a private dataset returns an empty result rather than an
error, so without that guard a misconfigured deployment renders as though nothing had
been written. The reference deployment uses separate read-only credentials for its
trusted Azure build and its Vercel runtime; `docs/deployment.md` owns their provisioning.

The schemas validate against the dataset while an editor works — an uploaded image
is measured and its format checked before it can be published, media and category IDs
are checked for being unique and unchanged, and a prospective category publication is
checked against the whole published tree. Those rules use the Studio's own client, so
they need no configuration beyond the above. Studio validation cannot protect API
imports; the site's adapters repeat the public boundary checks for that reason.

The site settings and home page are each published as exactly one document. Their
visitor-facing text uses the same language-keyed `localizedText` values as media and
categories. The site name is language-keyed too (AB#187), as is the optional header
`brandDescriptor` (each entry also carries its position before or after the name), and
the optional `logo` and its dark-theme variant `logoDark` reference shared media
documents rather than uploaded files of their own. Navigation stores only static application routes or semantic targets for the
generated story root and the identity-resolved featured gallery; it never stores a second
category tree. The home hero references the shared media document rather than copying an
asset URL or dimensions.

`defaultContentLanguage` is optional: the language subtag of the site's default locale. A
keyword then needs a title in that language; without it, any language satisfies the title.

Articles and services are two more document types, each with a different relationship to
language. A category is one document describing every published language; an article is
the opposite — one document *per* language, because ADR-0003 decision 7 lets a page's
languages be authored and published independently. `language` plus the immutable
`contentId` together identify one version, and a standard publish is blocked until
exactly one of `canonicalAtStoryRoot` and `canonicalCategory` is set (ADR-0003 decision
5), while a draft may stay unplaced. A
service has one language document per published route space, joined to peers by a stable
`serviceId`: `src/lib/services.ts#getServices` takes the route language, so a missing
translation is absent rather than displayed through another language's route.

Both an article's body and a gallery's optional body share one set of block object types —
`sanity/schemas/content-block.ts` — covering the ten shared body kinds:
paragraph, heading, list, quote, media placement, a click-to-load YouTube embed,
mini-gallery, table, poll, and image comparison. They
are named `content<Kind>Block` rather than the bare discriminant, because Sanity type
names share one namespace and `media.ts` already claims `media` for the shared photograph
document. `defineContentBodyField` builds a body field restricted to a given allow-list of
these kinds — every kind by default; a gallery's body allows every kind too, but unlike an
article's it is optional (ADR-0003 decision 3: a gallery's body is separate editorial
content, not the page itself).

The `contentGalleryBlock` mini-gallery adds an optional title (maximum 120 characters)
and an `images` array of 1–12 objects, each holding its own stable `_key` and a `media`
reference. Repeated photographs are allowed as distinct occurrences. The reader preserves
these identities and rejects unresolved, private, or otherwise undeliverable references;
this block neither owns nor changes a curated gallery placement. See the
[AB#24 amendment](../docs/adr/0003-public-content-tree-and-url-structure.md).

## Linked language drafts (AB#125)

The repository provides an owner-run, draft-only action while the customer-owned Studio
has no integrated document action:

```bash
npm run create:localized-draft -- --content-id <id> --from fi --to en
npm run create:localized-draft -- --content-id <id> --from fi --to en --yes
```

It uses `SANITY_PROJECT_ID`, `SANITY_DATASET`, `SANITY_API_VERSION`,
`SANITY_LOCALIZATION_TOKEN`, and `SITE_LOCALE_ROUTES`. Use a temporary Editor token
for this command alone, keep it out of deployment settings, and revoke it after the run.
First inspect the dry-run list of copied
text fields and related category/media notices. The `--yes` call creates a linked target
draft and its placement drafts in one strict-create transaction. The source is untouched.
Studio shows `Localization review` on those drafts and blocks normal publication until
the pending field list is cleared after editorial review. See
[`docs/localized-draft-action-plan.md`](../docs/localized-draft-action-plan.md) for the
remaining Studio UI and direct-API limits.

## Galleries

`gallery.ts` is the `gallery` variant of the same shared content-page boundary, and like
`article.ts` — not like `category.ts` — it is one document *per* language: a gallery's
placement overrides (`altOverride`/`captionOverride`) and section labels are plain,
un-keyed text, matching `GalleryContentPage`'s own per-language `title`/`summary`/`body`.
`contentId` plus `language` together identify one version, `canonicalCategory` is required
to publish, and `language`/`slug`/`canonicalCategory` freeze once published — all shared
with `article.ts` through `content-placement-validation.ts`, which both documents' Studio
guards call so a `contentId` cannot be claimed by both an article and a gallery, and a
local slug namespace collision is caught regardless of which of the two types causes it.

A gallery's named sections (AB#105) stay a gallery-local object array on the document —
`sections` — bounded to `MAX_GALLERY_SECTIONS` (20) and never the pagination bottleneck a
placement list is. A gallery's own curated items are a separate document type,
`gallery-placement.ts` (`galleryPlacement`), each referencing its `gallery` — **not** an
embedded array, unlike `sections`. AB#113 originally embedded placements the same way as
sections; AB#114 found that incompatible with its own "bounded, without loading the
complete gallery" requirement, verified against Sanity's own documentation: the Content
Lake filters and projects whole documents, with no way to keyset-paginate a slice of one
document's array field, and a document is capped at 1,000 attributes (Free/Growth plan) —
a ceiling a few hundred placements already approaches. Splitting placements into their own
documents is what lets `src/lib/sanity-gallery.ts` answer one page of a gallery with an id
lookup plus a keyset range query, the same shape `content-listing.ts` already uses for
articles under one category, instead of loading every placement to answer any one page.

Every `placementId` is public and site-wide unique with an immutable media/gallery binding
(ADR-0002 §1); `gallery-placement.ts`'s own Studio validation enforces that in one round
trip per document, including the rule this repository adds for what ADR-0002's MVP text
left open: the same occurrence in two language versions of one gallery shares one
`placementId`, and only when it keeps naming the same photograph and section. Repeating a
photograph within one gallery is allowed but flagged with `rule.custom(check).warning()` —
Sanity's non-blocking severity — rather than refused (ADR-0002 §2). The required media
reference stays a separate blocking rule in the validation array. The gallery cover's
duplicate-opening hint uses the same custom-warning registration; it approximates the
first visible placement in manual order, without reproducing shuffled ordering or public
media eligibility. Local rule types and test builders enforce this API distinction (AB#156).
A placement's own `visible` flag
is purely subtractive; whether the referenced photograph is itself publicly renderable is a
separate question the read-side adapter answers by excluding such a placement entirely,
never by rejecting the whole gallery (ADR-0002 §3's AND-composition) — and, since AB#114's
bounded query filters on `media->publiclyRenderable` directly, a returned row is always
already excludable-or-not decided before it ever reaches that adapter code. `order` is an
authored field on each placement document, not array position — splitting placements into
documents left nothing for a position to be, a real authoring-experience cost (no more
drag-to-reorder) accepted for the bounded-query property. A section's optional `intro`
reuses the shared paragraph/list rich-text model in `gallery-section-intro.ts` — its own
dedicated object types, not the seven-kind `content-block.ts` set, since an intro needs
inline emphasis and links that the shared body blocks' plain-string paragraphs and lists do
not carry. `orderingRule`/`orderingSeed` let a gallery declare a seeded-random ordering
(AB#129, [ADR-0009](../docs/adr/0009-seeded-random-gallery-ordering.md)); each
`galleryPlacement` also carries the materialized sort key — `shuffledOrder` (a read-only,
generated 64-character hex value) and a `shuffledOrderSeed` marker, both empty on a pinned
lead and on a manually-ordered gallery. A routine Publish of a `seeded-random` gallery,
and of a new or re-pinned placement in one, is always allowed — the placement-level
publication validator blocks only the one *structurally impossible* value: a
`shuffledOrder` that is present but not a 64-char hex string. An absent, now-stale, or
leftover-after-a-rule-switch key all publish fine, because those are transient states
`npm run recompute:shuffled-order` (which reads only published placements) exists to
resolve — blocking them would deadlock the author. That owner-run step materializes the
keys after a seed change.
Between a seed edit and that recompute the public site serves the gallery as temporarily
unavailable rather than mis-paginated (ADR-0009's 2026-08-28
amendment).

A third rule, `capture-sequence` (AB#166,
[ADR-0022](../docs/adr/0022-capture-sequence-rally-galleries.md)), has **no placements at
all**. Its photographs are the `media` documents whose optional `captureSequence` object
(`capture-sequence.ts`) names the gallery's language-neutral `contentId`, with the file
name's running `sequence` and a `sectionId` the gallery declares. FI and EN gallery
documents therefore read the same media. Studio refuses the combinations the public read
would otherwise reject: a media entry naming a gallery that is not `capture-sequence` in
every language, a section one language does not declare, a sequence number another
photograph already holds, a `galleryPlacement` against such a gallery, and switching a
gallery that still has placements to this rule. To list one gallery's photographs in order
in the Studio, add a structure-builder list over `media` filtered by
`captureSequence.galleryContentId == "<contentId>"` and ordered by
`captureSequence.sequence` — Studio configuration, not part of these schema objects.

The bounded, windowed read of a gallery's placements is `src/lib/sanity-gallery.ts`'s
`readSanityCuratedGalleryPage` (AB#114), composing `gallery-sections.ts`'s shared
`CuratedGallerySectionSource` contract over `galleryPlacement` documents. For a
`seeded-random` gallery it serves the tiered order (pinned leads by `order`, then the rest
by `shuffledOrder`) as two keyset lanes in one round trip and includes a bounded
consistency aggregate that raises `ordering-stale` while a recompute is outstanding
(AB#129 PR2). The cover
fallback to the first visible placement when none is explicitly authored remains
unimplemented at the route-facing seam, matching every other Sanity adapter built so far
(settings, home, article, service, and this one) — the adapter exists and is tested, but
`src/lib/gallery.ts`'s route-facing `getGalleryPage` still reads only the mock layer, to
avoid a mixed mock/Sanity deployment before every adapter is ready.

Copying the files works too — they have no imports to satisfy — but a copy drifts. Prefer
a path, a submodule, or a workspace dependency, so a schema change arriving from upstream
reaches the Studio the same way a code change reaches the site.

## The rule these schemas follow

One photograph is one document, described once, referenced from everywhere it appears.
Where it sits — the order in a gallery, the section it belongs to, a caption written for
one particular page — belongs to the container that places it, never to the photograph.
[ADR-0002](../docs/adr/0002-media-identity-and-placement-boundary.md) explains why. The
one scoped exception is a capture-sequence gallery, whose order and section live on the
photograph because it belongs to exactly one such gallery
([ADR-0022](../docs/adr/0022-capture-sequence-rally-galleries.md)). And
[ADR-0008](../docs/adr/0008-localized-authored-text.md) explains why authored sentences
are language-keyed arrays rather than fields named after this deployment's languages.

## Gallery presentation (AB#157)

`siteSettings` and each per-language `gallery` document expose optional
`galleryLayout` (`grid`, `masonry`, `justified`), `galleryCaptionPlacement`
(`below`, `overlay`) and `galleryContinuation` (`endless`, `automatic-then-button`,
`button`; AB#374). All three are independently clearable dropdowns. No initial value
creates a gallery override: empty means inherit that field from site settings;
empty site settings mean `justified`, `below` (AB#322) and `endless`. Article end
galleries inherit all three from site settings. Existing documents need no migration;
the Studio must be redeployed to show the continuation field.
Unknown stored enum values are rejected as malformed content by their adapter,
not converted to CSS or silently replaced. Both content sources use
`effectiveGalleryPresentation` after projection. Presentation never enters a
placement, cursor, section filter, or lightbox ordering rule.

See [gallery presentation](../docs/gallery-presentation.md) for public behaviour.

## Article polls (AB#162)

`poll` is an authored document with a language, question, 2–10 stable option IDs
and labels, and an authored closing instant. `contentPollBlock` references it
inside the shared body model. Poll/option IDs are bounded at 64 characters and
question/label at 500. `pollTally` and `pollVoteReceipt` have no Studio schemas:
publishing an edit to `poll` writes a different document from its live tally.
They are still accessible to dataset API readers. Runtime writes use a distinct
credential; see [ADR-0018](../docs/adr/0018-article-poll-voting-storage-and-dedup.md)
and [Sanity setup](../docs/sanity-setup.md).

The runtime also keeps `emailSendCeiling.contact`, a private one-document counter with no
Studio schema ([ADR-0042](../docs/adr/0042-shared-daily-email-ceiling.md)).

## Image comparisons (AB#23)

`contentImageComparisonBlock` is available in both article and gallery bodies.
Author `first` and `second` media references, `firstLabel` and `secondLabel`
(required nonblank strings, maximum 200 characters), and optionally `title`
(nonblank when set, maximum 120 characters). Labels name the comparison sides;
they do not replace the media documents' descriptive alt text. Use public image
media with matching native aspect ratios, normally equal-size pairs. The reader
validates both images through the existing public-media boundary and refuses
unresolved or nonpublic references. The reveal becomes interactive after both
images load; different ratios remain full images without an overlay. Captions
and credits survive in both views. Neither image enters another lightbox's slides.
See [ADR-0019](../docs/adr/0019-before-after-image-comparison.md).

## Links in article and gallery text

A paragraph offers **Text** for plain text or **Linked text** for text runs with
optional links. Fill one field. A list similarly chooses **Items** or **Linked
list items**. Keep spaces around a linked word in the surrounding text runs.
Existing plain-text documents continue to work.

Linked text allows HTTP(S) URLs without credentials, root-relative paths and
simple heading/gallery fragments. It is limited to 100 runs and 10,000 characters
per paragraph/item, 100 rich list items and 2,048 characters per URL. The public
reader and migration writer enforce the same rules as the standalone Studio
validator. Native links work without JavaScript and do not load external content
before the visitor follows them. Category descriptions retain their separate
restricted introduction model.
## Legacy delivery schemas

`legacyDeliveryGallery` and `legacyDeliveryImage` are the separate ADR-0028
legacy-continuity types. They preserve approved source JPEGs and one optional
whole ZIP; they are not ordinary `media` or authenticated private-gallery
records. Their import-owned fields are read-only, and availability defaults
false. The server validates manifest, ordering, dimensions and expiry independently.
No customer import is performed by registering the types. See
[`docs/sanity-setup.md`](../docs/sanity-setup.md) for activation and import gates.

## Ongoing unlisted client delivery (AB#302)

AB#397 stores reviewed expiry-cleanup approval separately as a private operational
`clientGalleryCleanup.<SHA256(published gallery ID)>` document. Its closed browser/server
contract is `src/lib/client-gallery-cleanup-contract.ts`; it is not registered as an
editable Studio schema/template and adds no field to `clientDeliveryGallery`.
Only authenticated publication and the separately enabled cleanup worker may update it
through revision guards. It holds IDs/revisions, approved policy and one latest
attempt/result/receipt, without customer/contact or authored text fields. Dataset writers
can forge controls; worker validation and actual role checks remain required. See
[reviewed enrollment](../docs/client-gallery-retention.md#reviewed-enrollment-and-private-control-ab397).

`clientDeliveryGallery` and its embedded `clientDeliveryItem` objects are separate
from the read-only `legacyDeliveryGallery` / `legacyDeliveryImage` import types.
The new closed document contains a generated immutable handle, optional localized
title and plain-text description, an optional date-only `galleryDate`, localized
alternative text, an editor-controlled pause flag, explicit finite or indefinite
page availability and an ordered set of public web-image references. The title and
description allow up to 200 and 2,000 characters per language respectively. The
gallery date is display content independent of the page deadline (AB#428).
The standalone Studio's creation resolver suggests an editable six-calendar-month
UTC deadline from draft creation and starts paused (AB#393); publication does not
restart it. Existing records, API-created records and proof defaults are unaffected.
Expiry still closes only the page; [automatic cleanup remains separate work](../docs/client-gallery-retention.md).
It permits at most 256 items and 256 KiB of UTF-8 authored document JSON (excluding Sanity-managed
identity, revision, timestamps and system metadata). Measured asset
identity, format, dimensions (at most 2048 px), neutral crop, strong references
and private-only media exclusions are checked before the custom Studio delivery publication (AB#396).
AB#407 adds only one optional strong `deliveryZip` file reference, shown read-only
in Studio and managed by the [verified owner-run attachment workflow](../docs/client-gallery-zip.md).
No category, shared-media, customer/contact/job or archive fields are added.
Studio validation is an editorial check: the default-off AB#303 reader validates
fresh published data independently, with bounded strict JSON transports and a
revision-matched indexed snapshot for measured assets. The legacy batch/allowlist/manifest and
original-file exceptions stay unchanged. See the [Studio workflow](../studio/README.md#ongoing-client-galleries-ab302--ab145).

## Proof galleries (AB#130, ADR-0038)

`clientProofGallery` and its embedded `clientProofItem` objects carry externally
watermarked public web proofs (at most 2048 px, neutral crop), each with its complete
original filename and a permanent proof number. Numbers (`001`, `002`, …) follow the
natural order of the filenames at first publication; later additions take the next
number above `referenceHighWater`, a removed number is never reused and reordering never
renumbers (`proof-references.ts`). Publication validation derives the expected numbers
from the **published** document, never from the draft, and refuses a published proof
whose image was replaced. The handle stays unique across client, legacy and proof
galleries. No customer, contact, job or price field exists in the public document: the
terms, the working selection, each confirmed version and the photographer's notice live
on Sanity private ID paths (`proofTerms.<id>`, `proofSelection.<id>[.v<n>]`,
`proofNotice.<id>.v<n>`), written only by the site. `clientProofSelection`,
`clientProofSelectionVersion` and `clientProofNotice` describe the last three so Studio
can show them read-only: no create template, no native action, no resend
(`studio/editorial-policy.ts`). Studio can reopen a confirmed
working selection (ADR-0038 decision 5) or delete the complete proof unit manually or
with guarded replacement publication (AB#396). `clientProofReminder` (`proofReminder.<id>.<n>`)
records each customer reminder step without any address or link.

AB#308's deterministic contract fixtures execute the actual runtime and native
validation query strings with the first-party `groq-js/1` interpreter, pinned to
the already locked `groq-js@2.0.0` as a Studio development dependency. They cover
dereferenced asset identity, `privateOnly` parent scope, missing/repeated assets,
query bounds, draft/release/legacy collisions and fresh availability precedence.
No resolved package or application dependency changes. Every fetch is blocked;
synthetic local interpretation does not establish deployed perspectives, roles,
CDN behavior, quotas or provider latency.

AB#396 keeps `replacedBy` read-only for legacy compatibility; the new delivery action
selects the exact proof ID at operation time, without a stored link or public mapping.
Gallery and private-record validators reject release/scheduled-draft `versions.*` documents so native
release publication cannot bypass the custom actions. This is client-side editorial
validation, not a Content Lake ACL; public gallery/article scheduling is unaffected.
See [the workflow and hosted checks](../studio/README.md#publish-a-client-gallery-and-replace-proofs-ab396).
