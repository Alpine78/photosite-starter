# Finnish and English page coverage — AB#255

## Current acceptance ledger — reconciled 2026-10-15

Source baseline `eabbc5d` includes #370–#373, #397, #413 and #415. This is a
reconciliation of dated evidence, **not a new CMS census or hosted acceptance**.
The October 13 [AB#284 census](audits/ab284-current-integrated-preview-2026-10-13.md)
reported all 28 article, 32 gallery, eight service and 12 category FI/EN pairs
published. Earlier missing-counterpart counts below are historical. Owner-approved
18-article English copy/publication does not accept every older translation.
AB#255 remains Active; each row names the remaining owner/work-item responsibility.

| Page family | Latest evidenced implementation/content | Remaining acceptance and owner |
| --- | --- | --- |
| Home | Requested-locale source, exact switches and metadata; earlier published home/settings text inventory plus #413's locale-resolved photographer-story link. | AB#255 / owner: wording/image acceptance and current hosted FI/EN destinations; #413's local real-content check is not its deployed check. |
| Contact | Localized form/privacy/services and locale routes; October 13 service census now has all eight FI/EN pairs. | AB#255 / owner: current requested-language choices, validation and delivery journey; provider acceptance and mailbox arrival are separate evidence. |
| Services / packages | All eight FI/EN published service pairs in AB#284; #373 default-service sibling links and existing native-ratio covers/packages are merged. #413 records later approved price changes. | AB#255 / owner: actual wording/media acceptance and current hosted links/pricing; no five-service translation backlog is inferred from the old table. |
| Story root / categories | All 12 FI/EN category pairs reported published; #397 fixes root-only census false positives. | AB#255 / owner: optional one-language descriptions, actual routes, metadata and accepted copy. Root/category exception is not permission to invent translations. |
| Articles | All 28 FI/EN pairs reported published. The 18 approved EN articles and 644 placements were published/read back and Preview-checked; 23 historical poll blocks omitted from EN only by owner decision. | AB#255 / owner: acceptance of older pairs and current deployed route/media semantics. Existing FI polls remain; no new translation or album-image text is authorized. |
| Shared public media | The dated October 12 text inventory remains the available field-presence evidence. | AB#255 / owner: distinguish page-owned hero/service text from general album-image text. General album-image caption/alt authoring remains deferred after MVP; preserve existing text and documented fallback. |
| Public galleries / continuations / filters | All 32 FI/EN document pairs in the published census; shared public gallery/UI source is merged. | AB#255 / owner: section-identity/wording differences and actual hosted filter, continuation, metadata and switching checks. Pair existence is not editorial acceptance. |
| Gallery-item enquiry privacy | AB#352 source reuses the same-language contact settings and unavailable policy rather than default-language privacy text; actual-component tests cover both default-language directions. | AB#352 remains Active pending review/merge; mock production journeys check FI/EN notice parity, while classified missing translations are tested at the deterministic seam. AB#255 / owner retains actual hosted wording and all-pages acceptance. |
| Retained legacy deliveries | FI/EN query-locale UI is merged; #416 reports 21 retained pages reachable. | AB#255 / owner: actual FI/EN hosted UI; AB#250 separately owns unchanged bytes, ZIPs, redirects, headers and recovery. Availability readback is not a bilingual browser check. |
| Protected client / proofing | Removed with the protected implementation on 2026-11-15/16 (AB#313); the namespace answers 404. Earlier: #372 supplied configured query-locale UI without a preference cookie or a public prefix. | None. |
| Private administrator | Removed with the protected routes on 2026-11-15 (AB#313); the namespace answers 404. Earlier: #372 localizes login/admin UI and preserves selected locale through authentication. | None. |
| Not-found / error / unavailable | Public/restricted source labels are localized; AB#132 remains a separate scriptless semantic defect. Hosted public check 2026-10-20 ([ADR-0007](adr/0007-proxy-request-path-boundary.md#hosted-production-and-upstream-recheck--2026-10-20-ab132)): with JavaScript, unknown FI and EN paths render the shell in the requested locale; without it, the known empty document. | AB#255 / owner: actual hosted language/error behavior. AB#132 / owner: exact-candidate retest and its explicit residual-risk decision. |
| Standalone Studio | #370/#371 are merged, including localized headings/lists/full-frame previews and drag instructions. Authenticated local observations are recorded in their audits. | AB#255 / owner: hosted Studio activation and final wording/live acceptance. Earlier Draft/merge blockers below are historical. |
| Unlisted proof pages and selection (AB#130) | FI/EN proof page, notices and selection controls through the validated `?locale=` query; the language switch keeps a validated `#select=` key on the same gallery. | AB#255 / owner: hosted FI/EN proof and selection journeys after activation; locale never grants access. |
| Site search | #415 is merged: FI/EN dialog and GET page, localized route namespace and source journeys. | AB#299 / owner: Preview corpus/query/latency evidence, ADR-0033 acceptance and manual accessibility checks identified by its PR; AB#255 retains all-pages acceptance. |

Hosted language-alternate check, 2026-10-21: every one of the 166 sitemap pages has one self-canonical, a self-listing, reciprocal `hreflang` set with `x-default`, and only sitemap URLs as alternates ([record](audits/ab255-hreflang-and-outbound-links-2026-10-21.md)). This evidences published pages, not pages that lack a second language.

## Historical checkpoints and original metadata inventory

The following dated notes and original table preserve the earlier authoring state.
Their missing-service/category/article counts are superseded by the October 13
publication/census evidence above, and do not define today's remaining work.

2026-10-13 Studio completion: the [initial authenticated check](audits/ab255-authenticated-studio-locales-2026-10-13.md) identified type-header, list-preview and drag-instruction gaps. [Drag localization](audits/ab255-studio-drag-localization-2026-10-13.md) merged in #371; [presentation corrections](audits/ab255-studio-presentation-completion-2026-10-13.md) are complete in #370, with final CI/review pending. Local/source verification is separate from deployed Studio acceptance.

2026-10-13 current publication update: [AB#284's stable complete census and hosted
verification](audits/ab284-current-integrated-preview-2026-10-13.md) supersede the
earlier draft-only publication counts below. Production now has all 28 article,
32 gallery, eight service and 12 category FI/EN pairs, with no missing published
counterpart. The 18 newly approved EN articles and 644 placements were verified
on clean current-main protected Preview, including no-JS pagination. Category/
service and article execution approvals remain their own dated receipts. These
counts do not accept translation quality of every earlier pair, prove hosted
restricted sessions or authorize final Production activation. #397 corrects only
the offline census's four story-root category false positives. Earlier entries
below are historical checkpoints, not today's unpublished-content inventory.

Owner requirement confirmed on 2026-10-11: every page family, including historical
articles/galleries and customer/administrator pages, needs Finnish and English.
The owner requested starting with home/contact, merged in PR #338 on 2026-10-12.
This is a source-code inventory supplemented by a dated, narrow
[published-language census](audits/ab255-public-language-inventory-2026-10-12.md).
Neither proves accepted translation quality or deployment of the merged code.

2026-10-13 release preparation: [Current content census and ordered release gates](audits/ab255-bilingual-release-readiness-2026-10-13.md) reconcile the merged article authoring and remaining Studio/content/activation work. The public-copy packets are preserved locally after worktree retirement. No new CMS write, publication or deployment is included.

2026-10-13 accepted article drafts: the owner approved the complete 18-article
FI/EN workbook and CMS editing-draft creation, with historical polls retained
only on FI versions. [Verified authoring](audits/ab255-approved-article-draft-authoring-2026-10-13.md)
created all 18 EN article drafts and 644 linked end-gallery placement drafts;
their later owner-approved publication and hosted checks are recorded above.
The 23 poll blocks were omitted only from EN drafts. Existing FI content,
polls/votes, shared media, categories and asset counts remain unchanged.
At this draft-authoring checkpoint, published coverage still lacked these 18 EN
articles: editing drafts were not publication. The later publication above supersedes this state. EN canonical category and editor/media review remain publication
gates. This approval does not cover category/service/gallery proposals or new
image caption/alt authoring. AB#255 remains Active.

| Page family | Verified source behavior | Remaining work / responsible work item |
| --- | --- | --- |
| Home | Merged source adds requested-locale copy, portfolio/latest sections, exact switches and metadata. Published inventory finds FI/EN on all nine authored home text fields and all 16 shared-settings text fields; referenced image alt also has both languages. | AB#255: owner wording/image review, actual locale destination and journey checks, then activate separately; field presence is not full page acceptance. |
| Contact | Merged source localizes privacy notice, fields/status, service names and exact switches. All four published privacy fields have FI/EN. The metadata catalog intersection has three EN service identities against eight FI identities. | AB#255: accept existing wording and complete five EN service counterparts; verify actual form/delivery journeys. Fixed endpoint and owner-facing delivery remain unchanged. |
| Services / packages | Locale routes and stable identity pairs are implemented; #373 also supplies default-service sibling links. Latest metadata read: 8 FI / 3 EN published versions, five missing EN and no EN service drafts. Service-cover FI/EN alt fields were present in the dated cover audit. | AB#255: accept the five prepared copy/slug proposals, freshly reconcile sources/targets and author approved editing versions preserving covers, pricing and ancestors. Then review/publish and verify real journeys; fixtures are not accepted content. |
| Story root / categories | Existing locale trees and identity switching; census finds 12 FI / 11 EN label-and-slug pairs. Local suggestions cover the missing category's English label, first slug and description. The [description inventory](audits/ab255-category-description-language-inventory-2026-10-12.md) finds 8 both-language, 1 FI-only, 1 EN-only and 2 absent pairs. | AB#255: accept/reconcile and author the shared category's English fields before its 18 dependent articles; review one-language descriptions and their links. Optional absence in both is not a gap. |
| Articles | Latest read: 28 FI / 10 EN published versions and all 18 owner-approved EN editing drafts. #375 fixes temporary draft-parent references; the verified authoring run created 644 placement drafts and omitted 23 poll blocks only from the 16 affected EN versions. | AB#255: finish canonical EN category and editor/placement/media review before publication. Every EN draft still has pending review fields. General album-image alt/caption authoring is deferred after MVP; no new image descriptions are generated. |
| Cross-page shared public media | The [initial record inventory](audits/ab255-shared-media-language-inventory-2026-10-12.md) finds 5,272 eligible records: alt has 4,585 both-language and 687 FI-only pairs; optional captions have 800 both, 678 FI-only, 1 EN-only and 3,793 absent pairs. | AB#255: identify page-owned hero/service consumers and occurrence overrides before any separately approved image-text work. General album-image alt/caption authoring is deferred after MVP. Record presence does not establish consumer reachability or accepted translations; draft/release state remains separate. |
| Public galleries / continuations / filters | Existing locale documents and switches; the [document-text inventory](audits/ab255-gallery-text-language-inventory-2026-10-12.md) confirms all 32 FI/EN pairs and matching optional summary/body presence. One pair has different section identities; identical labels and body structure differences need editorial review. Continuation state does not transfer across languages. | AB#255: accept document wording/structures and section-label proposals; verify actual SEO, links, filters and continuation journeys. General album-image alt/caption authoring is deferred after MVP. Declared-language pairs alone do not establish completion. |
| Site search (AB#299) | Source supplies FI/EN dialog and results-page copy, a localized search route per locale (`searchNamespace`), a language switch between the two search pages that carries no query, and results limited to the requested locale's published stories and services; a term found only in the other language finds nothing. | AB#299: owner wording review of the built-in search copy; hosted `/haku` and `/en/search` journeys after the owner-run `SITE_LOCALE_ROUTES` update (default is `search`); image and keyword search are not covered and wait for the taxonomy chain (AB#55). What is findable follows each language's own authored titles, tags and leads. |
| Retained unlisted legacy deliveries | Merged #372 supplies FI/EN UI selection via validated locale query while retaining the existing client-gallery namespace. ADR-0028 delivery/expiry contracts remain separate. | AB#255: verify hosted FI/EN pages after authorized activation. Retained ZIP transport and migration release acceptance remain independent. |
| Sanity client delivery galleries | AB#428 source selects the optional title and description authored for the requested language and formats the same optional gallery date for each locale. Missing descriptions are omitted and missing titles use the localized generic heading. | Hosted verification and review of any authored content remain separate. |
| Protected client galleries / proofing | Removed with the protected implementation on 2026-11-15/16 (AB#313); the namespace answers 404. Earlier: merged #372 supplied configured FI/EN UI selection. | None. |
| Private administrator | Removed with the protected routes on 2026-11-15 (AB#313); the namespace answers 404. Earlier: Merged #372 localizes sign-in/admin UI and retains selected query locale through login/logout with ADR-0015 authentication unchanged. | None. |
| Not-found / error / unavailable states | Merged #372 adds locale context across restricted and public error boundaries; route-specific labels and contact messages retain the selected language. | AB#255: verify actual hosted failure states in both languages. AB#132 scriptless 404 limits remain independent. |
| Standalone Studio | Core locale and 11 structure titles are merged. #371 completes 159 core keys and drag accessibility; #370 completes field/help/validation, compiled type headings and localized full-frame document-list previews. Authenticated local FI/EN checks are recorded in their own audits. | AB#255: #371 and #370 merged on 2026-10-13 (verified against GitHub on 2026-10-19). Remaining: separately authorized Studio hosting and final wording/live acceptance. Pinned internal SDK bridges require upgrade checks; local/source evidence does not prove deployed Studio. |

The [offline authoring preflight](audits/ab255-content-authoring-preflight-2026-10-12.md)
originally joined one category, five services and two article proposals, all
owner-pending at the time. The later owner approval and 18 article drafts are
recorded above; category/service/gallery packets remain pending.
Existing category/service creators are not arbitrary update adapters; the service
CLI cannot write coverMedia, and the category CLI cannot patch the existing shared
category. Current identities/revisions, media and owner acceptance still gate
saving/publication. Parallel public-journey, restricted-locale and Studio core-UI
branches own their separate results; this preflight implements no runtime change.

The initial route contract is [ADR-0029](adr/0029-localized-home-and-contact-pages.md).
Absent required non-default language entries withhold the corresponding static page.
Missing required default-language copy remains a configuration error.
Malformed provider data and provider failures still fail rather than being hidden
as missing translations. Demo fixtures prove both locale directions; they cannot
prove the historical live content is fully translated. ADR-0008's accessible
media-alt fallback remains; the live home/contact audit must include missing
FI/EN image descriptions as well as shared prose.

Shared settings are strict: until all required settings copy for a non-default locale exists,
its static home/contact pages remain unavailable. Existing stories retain the
prior default-settings shell during that transition. Optional untranslated blocks
remain absent; arbitrary authored static links are not automatically translated.
No CMS write, live translation, Production deployment or authentication change is
part of these source and census slices. AB#255 remains Active after the first slice's merge.

[English copy preparation](audits/ab255-english-copy-drafts-2026-10-12.md) records
the initial owner-selected copy-preparation slice. Later article acceptance and
draft creation are recorded above; other packets still require acceptance. Before authoring,
inspect newer FI and existing EN drafts and recompare source revisions.
Coordinate later CMS authoring with [ADR-0030](adr/0030-legacy-identity-retirement.md)'s
approved mapping and [ADR-0031](adr/0031-identity-migration-operational-plan.md)'s
accepted implementation policy. No operational freeze or CMS write approval is
inferred; refresh mapped identities, variants and revisions before later authoring.

[The service-cover inventory](audits/ab255-service-media-language-inventory-2026-10-12.md)
observes no missing FI/EN alt or source-only caption on current covers. Presence
does not accept translation quality or image semantics; pending media drafts and
changes to cover references remain outside this dated published observation.

[The home/contact content inventory](audits/ab255-home-contact-content-inventory-2026-10-12.md)
finds no missing English authored text requiring a new local proposal. Optional
blocks absent in both languages remain optional; existing translations still
need owner acceptance. Service choices and home destinations are separate
dependencies, and this inventory does not establish live page readiness or activation.

The owner's standing Claude context-sharing authorization is recorded in
[AGENTS.md](../AGENTS.md#standing-authorization-for-claude-review), imported by
CLAUDE.md, referenced by the Claude review-loop skill, and in the existing local
Claude project memory and memory index.


2026-10-12 continuation: [Public bilingual editing proposals completed](audits/ab255-public-copy-completion-2026-10-12.md).

2026-10-12 continuation: [Restricted page UI locale implementation](audits/ab255-restricted-page-locales-2026-10-12.md).

2026-10-12 continuation: [Studio schema interface localization](audits/ab255-studio-schema-locales-2026-10-12.md).

2026-10-12 continuation: [Default service aliases expose actual language siblings](audits/ab255-default-service-language-links-2026-10-12.md).
General album-image alt/caption authoring is deferred until after MVP. This does
not remove existing descriptions or alter image/media contracts. AB#255 remains
Active until all applicable page families, accepted content and live journeys
meet the owner's bilingual requirement.

2026-10-12 continuation: [Finnish Studio core resource additions](audits/ab255-studio-core-locale-additions-2026-10-12.md).
