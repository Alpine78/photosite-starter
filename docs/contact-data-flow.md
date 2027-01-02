# Contact form data flow

What the contact form collects, where it goes, who can see it, and how long it
lives. Written for the person who has to answer those questions about a running
deployment — the site owner, a visitor who asks, and the launch review in
AB#117, whose acceptance criteria require exactly this inventory.

It records the **reference deployment**: the one this repository is maintained
against. A clone configures its own accounts, so a clone owns its own version of
this file. Nothing here is legal advice or a privacy policy; the visitor-facing
notice is authored content (`SiteSettings.contact.privacyNotice`), and this file
is the operational record behind it.

Related: [ADR-0004](adr/0004-reference-production-host-and-ownership-boundary.md)
decided the hosting and ownership boundary and accepted the logging boundary
below on 2026-08-04. Work item: AB#12.

## What is collected

The contact endpoint accepts three required fields, two optional fields, and a
subject chosen from currently published services or Other. Older clients that
omit the subject are treated as Other. The endpoint refuses any field outside
its own whitelist rather than ignoring it. The gallery enquiry has a separate
three-field whitelist described below.

| Field | Purpose |
| --- | --- |
| Name | Addressing the reply |
| Email address | Delivering the reply; used as `Reply-To` |
| Message | The enquiry itself |
| Subject | Published service identity or Other; resolved to the current service name on the server |
| Phone (optional) | Alternative reply channel, if supplied |
| Preferred date (optional) | Scheduling context in the email subject and body, if supplied |

The ordinary contact email subject uses the current published service name resolved
on the server and the optional validated preferred date. Other and older submissions
use the generic contact label. Dates use numeric day/month/year formatting in the
deployment's default locale, UTC and the Gregorian calendar; their order and separators
depend on that locale. Subjects are one line, contain no em dash, and are limited to
160 Unicode code points while preserving the complete date. Visitor names, email
addresses, phone numbers and message text are not included in the subject.
The service name and date can therefore appear in inbox lists and notification
previews, including a lock screen, in addition to the message body. They travel through
the same delivery processor and recipient mailbox described below; no new processor
or application storage is introduced.

The contact page renders the four deployment-authored privacy statements in a
native disclosure before the send button. When enabling these fields on an
existing Sanity deployment, update `contact.privacyNotice.collected` to name
the subject and optional phone/date, and verify the recipient and retention
statements against that deployment's actual mailbox and processor.

Attachments and submitted HTML are outside the MVP: there is no field for
either, so nothing downstream has to strip one. No cookie is set, no analytics
is loaded, and no third-party script runs on the page.

## Where it goes

```
Visitor's browser
  │  POST /api/contact  (application/json, same-origin, ≤ 8 KB)
  ▼
Application (Vercel Function, arn1/Stockholm)
  │  validate → compose plain-text email → discard the submission
  ▼
Delivery adapter (CONTACT_DELIVERY_ADAPTER)
  │  "resend": POST https://api.resend.com/emails
  │  "sink":   accepts and sends nothing — refused in a production deployment
  ▼
Site owner's mailbox (CONTACT_DELIVERY_TO)
```

The application stores nothing. There is no database, no queue, no file, and no
cache holding form content at any point — the message exists in function memory
for the length of one request and is gone when it returns.

After delivery the contact page shows the visitor their own message, subject,
preferred date and reply address in place of the form. That copy lives only in
the open page's memory: it is not sent back by the endpoint, put in the URL or
written to browser storage, and it goes when the page is reloaded or left.

`SITE_DEPLOYMENT_STAGE` declares which environment a deployment is, and an
undeclared stage counts as `production`. The sink adapter is refused there:
reporting success while delivering nothing is silent data loss, and a document
saying where the adapter belongs is not a control. Building the delivery path
fails on the first attempted submission instead, so the misconfiguration
surfaces as an error rather than as enquiries that never arrive. The page and
the deployment can still build and start without delivery credentials.

The sink also reports a chosen delivery failure — an outage, a refused request,
an exhausted allowance — when the reply-to address is on the reserved
`delivery-failure.test` domain, so the failure states the form can show are
reachable in Preview and in the public-journey suite without breaking a
deployment. `.test` is reserved by RFC 6761 and resolves nowhere, so no address
anyone could receive mail at can land on one by coincidence, and the behavior
lives in the adapter that a production deployment already refuses to build.

## Processors

| Party | Role | Data it sees | Retention | Ownership |
| --- | --- | --- | --- | --- |
| **Vercel** (hosting) | Processor for the application; controller for its own Service-Generated Data | Form fields transiently in the Function request/memory; request metadata such as path, status, region, user agent and IP address. Application logs exclude form fields; the request body is not recorded in Runtime Logs | **Preview, today: Runtime Logs 1 hour on Hobby** (checked live and against Vercel's own documentation, 2026-08-25 — this row's original "1 day on Base Pro" figure describes Production's still-undecided plan, per [ADR-0004](adr/0004-reference-production-host-and-ownership-boundary.md)'s 2026-08-25 amendment; see "Before production launch" below). **Production's retention figure follows whichever tier AB#18 chooses** — unresolved. Broader Service-Generated Data is not assumed to be deleted with that window | Customer-owned team, provisioned by AB#116. Owner retains the existing Hobby subscription for now (2026-10-07); commercial hosting suitability and final serving-environment retention remain open. See [the current preference](adr/0004-reference-production-host-and-ownership-boundary.md#amendment-2026-10-07-ab18-ab117--current-hobby-preference) |
| **Resend** (delivery) | Processor for the outbound message | The whole email: name, address, subject, message text, and optional phone/date | Owner confirms Free plan (2026-10-07). [Provider policy](https://resend.com/security/gdpr) specifies 30-day email/log retention and 7-day backups; this is published policy, not an account-specific deletion audit | Account and sending domain provisioned by the owner; prior protected candidate delivered real mail. Production settings are present. Owner confirms MFA, Sending access restricted to the verified domain, and open/click tracking off (2026-10-07). Published DPA/transfer terms were rechecked on 2026-10-08; the wider launch review remains open |
| **Infomaniak** (reference mailbox) | Processor for the received message | The whole email | Owner commits to deleting enquiries/own correspondence copies within 12 months after last contact, with necessary contract/legal exceptions (2026-10-07). Provider inboxes do not automatically expire by age; technical backup erasure remains unverified | Owner confirms migrated mail is working and MFA enabled. Supplied free-tier description matches kSuite Free (2026-10-07); identification is based on owner-supplied description and the official comparison, not a dashboard read. A clone records its own provider |

The adapter emits plain text with no HTML part or application-added tracking pixel.
Visitor message text can contain links. [Resend documents tracking as off by default](https://resend.com/docs/dashboard/domains/tracking),
but the owner initially reported that the checkbox appeared checked and could not be switched
off during domain setup. On 2026-10-07 the owner confirmed both open and click tracking
have been turned off (AB#117 comment `59471`). This resolves the domain tracking checklist
item on owner confirmation; no independent dashboard/API readback was performed.
The text-only payload alone is not evidence of provider tracking configuration.

## Application-emitted logs

The application writes at most two events per submission and nothing else — an
`accepted` event once a request is a real submission, then exactly one terminal
event (`delivered`, `delivery-failed`, or `rejected`). A request refused before
it becomes a submission writes at most one `rejected` event, or none at all (see
below). The schema is fixed by ADR-0004 §5 and enforced by
`src/lib/contact-log.ts`:

```json
{"event":"contact.submission","correlationId":"<random uuid>","state":"delivered"}
```

`state` is one of `accepted`, `delivered`, `rejected`, `delivery-failed`. A
non-success event adds `errorClass`, drawn from a set the type system closes —
never a provider message, which can restate the request it describes.

Two categories of refused request are deliberately **not** logged per
occurrence, because either would hand an unbounded log-volume lever to anyone
willing to keep sending:

- A request that fails the stateless header checks — wrong method, wrong content
  type, another site's origin — never became a submission. Those appear as
  statuses in the hosting provider's request log instead.
- A throttled client is logged once per window rather than once per request.

No name, address, phone, preferred date, subject, message, provider response body, API key, or client
identifier is ever written. The correlation identifier is random, embeds nothing
about the visitor, and is not stored beside form content, because no form
content is stored. It is returned to the visitor only when the corresponding
application event was written, so a person never receives an untraceable
reference when asking what happened.

## Abuse-control data

The endpoint keeps one thing in memory: a per-runtime-instance count of recent
attempts per client, keyed by a SHA-256 hash of the client IP salted with a
random value minted at process start.

- Not reversible to an address, not correlatable across instances, and
  meaningless after the instance ends.
- Never logged, never returned, never persisted.
- Best-effort by design. ADR-0004 §2 forbids depending on process memory for
  shared state, so this blunts a burst against one instance and does not bound a
  determined sender.
- It relies on the hosting proxy overwriting `X-Forwarded-For`. Vercel does. On a
  host that passes a client's own header through, the per-client limit is not
  trustworthy: configure the proxy to overwrite the header first.

**The total is bounded separately (AB#419, [ADR-0042](adr/0042-shared-daily-email-ceiling.md)).**
Contact and enquiry together may send at most 60 emails per UTC day, across all
instances. The shared count is one private Sanity document holding a day and a
number: no address, hash, message or correlation identifier. If the counter is not
configured or does not answer, each instance may send 20 a day instead and logs
`{"event":"email.ceiling","state":"degraded","errorClass":"…"}` once per day. That
fallback is best effort. No firewall rule is recorded for either endpoint.

The honeypot field carries no data of its own: a submission that fills it is
answered exactly as a successful one and delivered nowhere.

## Gallery-item enquiry (`/api/enquiry`)

Since AB#60 a second endpoint lets a visitor ask the photographer about one
specific gallery photograph. It reuses this same flow — the same header checks
ahead of the throttle, the same bounded body and closed field whitelist, the
same honeypot rule, the same delivery adapter and mailbox, and the same
per-instance abuse counter — and adds only the item context.

**What is collected.** The three required contact fields (name, email, message), plus the *public*
identity of the photograph the visitor is looking at:

| Field | Purpose |
| --- | --- |
| `kind` | `curated` or `dynamic` — which kind of result the item came from |
| `locale` | The route locale, so the server reads the right content tree |
| `contentId` | The gallery's stable identity (curated enquiries only) |
| `itemId` | The occurrence (`placementId`) or the photograph (`mediaId`), per ADR-0002 §1 |

The endpoint refuses a request carrying any other field. Nothing here is a
provider identifier, an archive path, or a file URL: those are resolved
**server-side** and never accepted from the browser.

**Server-side resolution.** The server turns the submitted context into the
photographer-facing facts an answer needs — the stable `mediaId`, the caption
and credit already resolved for it, the gallery it sits in, and, **only from a
private Sanity dataset**, the `archiveLocator` that points at the master file
(ADR-0002 §1). A curated container is authorized against the public content tree
first; an unknown, unpublished, private, or non-enquirable item, or a dynamic
enquiry the content source cannot yet authorize, all resolve to one generic
`404` so a probe cannot tell which check failed.

**Identity compatibility (AB#340).** Curated submissions reuse the deployment's
pinned server-only alias generation: content identity is resolved before public-tree
authorization, and occurrence identity only after the container is known to use
placements. Dynamic and capture-sequence media identities remain unchanged. The
existing gallery and photograph checks still apply; an alias grants no access.
Default legacy mode uses no alias query. Active modes require separately approved
operational configuration; this source change activates none. Alias failures are
static and disclose no table, pins or provider cause. The form itself still performs
no result read, and the resolved target goes only into the existing email flow.

**Gallery permission (AB#289).** Public galleries have a default-on
`allowPhotoEnquiries` switch. An explicit `false` hides the lightbox action and
refuses direct enquiry pages; the POST resolver checks it again before looking
up the photograph. The photograph must still have its own `enquiryEligible`
opt-in, be public, and not be private-only. A derived result-item boolean controls
lightbox visibility without exposing the media permission record or archive data.
Customer galleries (protected and retained legacy delivery) have no enquiry entry
point and cannot acquire one through this public-gallery switch. Imported public
photographs without an opt-in need a separately reviewed CMS content operation.

**Where the resolved facts go.** Into the body of the email the site owner
receives, and nowhere else. The `archiveLocator` in particular appears **only**
in that email — never in the HTTP response, never in an operational-log line,
never in a URL. It reaches the email because that message is delivered solely to
the owner's own mailbox, the same one the contact form uses.

**Delivery.** The same Resend account (or the non-production sink) as the
contact form. The idempotency key is namespaced `enquiry:<submissionId>` so an
enquiry and a contact submission can never share a provider key even if their
client-generated identifiers coincide.

**Logs.** The same three-field schema, under a distinct event name and its own
closed class set:

```json
{"event":"enquiry.submission","correlationId":"<random uuid>","state":"delivered"}
```

Same `state` values, same `errorClass` rules — structural classes only, never a
provider message and never the resolved `mediaId` or `archiveLocator`. As with
the contact endpoint, an `accepted` event is followed by exactly one terminal
event on every path, including a content-store outage during resolution or the
settings read; a store failure is recorded as `source-unavailable` (retryable)
or `source-error` (not), an unclassifiable defect as `internal`.

**Nothing is stored.** No enquiry field, and no resolved fact, is written
anywhere. The processing record for a delivered enquiry is the email in the
owner's mailbox, subject to that mailbox's own retention. As on the contact page,
the visitor's own message and reply address, with the gallery's public title, stay
visible after delivery in the open page's memory only.

**How a visitor reaches it.** From the gallery lightbox: an "Enquire about this
photograph" control links to the gallery's own URL with `?enquire=<itemId>`,
which renders a `noindex` form for that one occurrence instead of the grid. The
form shows the deployment-authored privacy notice — provider, purpose,
recipient, retention — plus one generic sentence stating that a reference to the
selected photograph is sent with the message (the authored notice, worded for
the general contact case, does not mention it). The exact fields resolved
server-side and placed in the owner's email — `mediaId`, the resolved
caption/credit, the gallery and section, and, only from a private dataset, the
`archiveLocator` — are as listed above.

## Boundary rules the code enforces

- Submitted personal fields travel only in the bounded request body — never in a path, query
  string, or fragment, and therefore never in a referrer or a hosting-provider
  request log. The contact page may read `?service=<published service id>` to preselect
  a public service. Older links with an exact, unique published service name also
  resolve. Unknown, duplicated, or overlong values select Other; the query is
  never used as visitor-authored email text. Neither `POST /api/contact` nor `POST /api/enquiry` reads or
  copies any query parameter. The *gallery page* does read one — `?enquire=<itemId>`
  selects the `noindex` enquiry form — but `itemId` is a public occurrence
  identity (a `placementId`, ADR-0002 §1), never form data, and it is not written
  to any application log; the form then submits it in the request body like every
  other field.
- Only `POST` and only `application/json` are accepted, and the `Origin` must
  match the host the browser addressed. Those checks run *before* the throttle,
  so a cross-origin POST — which a browser will send without a preflight — cannot
  spend the allowance belonging to a real visitor at the same address.
- The submit control is inert until the page hydrates, so a form submission
  cannot fall back to a native GET that would put the fields in the URL. Without
  JavaScript, the page still offers the direct `mailto:` contact link and the
  native disclosure for the authored privacy notice.
- Responses are `no-store` and carry no CORS headers.
- Credentials are read server-side only, never through a `NEXT_PUBLIC_`
  variable, a URL, or the client bundle. Preview and Production hold different
  values, and Preview delivers to the sink adapter with synthetic data.

## Before production launch

### 2026-10-05 account and notice checkpoint

The owner has provisioned Resend, verified its sending domain in the Ireland region,
and received a real message with a working visitor Reply-To on the preceding protected
candidate. Production has the adapter, sender, recipient and Sensitive provider-key
settings. The newly merged subject-format revision has passed CI and protected rejection
probes; its real-delivery test remains open. Preview still uses the sink.

[Resend's current GDPR statement](https://resend.com/security/gdpr) places stored message,
log and account data in the United States; choosing Ireland for sending does not change
storage residence. It states that its DPA applies to all accounts at signup. The account's
terms, transfer basis, retention settings, MFA, API-key scope and tracking controls still
need the operator's account-specific check. Provisioning is complete; the privacy review
is not.

A read-only CMS check found that the published `collected` statement names only name,
email and message; the recipient statement describes a generic delivery service. Update
both languages for subject, optional phone/date and the actual processors. The authored
12-month mailbox promise is a statement to verify against deletion practice, rather than
proof that either provider automatically enforces it. The private release packet contains
the captured revision and a proposed text update. No CMS text was changed by this check.

### 2026-10-07 owner preferences and notice draft (AB#117, AB#18)

The owner retains the current Hobby subscription and will reconsider later.
[ADR-0004's dated amendment](adr/0004-reference-production-host-and-ownership-boundary.md#amendment-2026-10-07-ab18-ab117--current-hobby-preference)
records that preference and the still-unresolved commercial hosting suitability;
no provider exception, billing change or fresh account-retention observation is implied.

A new published-only read confirms the notice still omits photography type and
optional phone/date, names delivery generically and promises twelve months after
last contact with contract/legal exceptions. The owner requested a suitable rewrite.
The local FI/EN draft uses the existing four localized-text arrays, names Vercel,
Resend and Infomaniak, explains the optional fields and published provider transfer
facts, proposes processing bases/rights, and preserves the existing mailbox promise.
The draft names actual processors without putting a photographer's identity into
application code or shared schemas. Its full deployment-specific copy stays in the
ignored operator packet, alongside the captured document revision and source links.

AB#117 comment `59468` records progress. No CMS text was written and no new
baseline is needed for a local draft. Before publication verify the controller and
legal bases, remaining provider retention/backups/transfer safeguards and the actual
mailbox deletion practice. Never claim tracking is disabled from a plain-text payload
alone. On 2026-10-07 the owner confirmed two-factor login enabled on both Infomaniak
and Resend (AB#117 comment `59470`). This resolves the account-MFA checklist item
on owner confirmation; no independent dashboard inspection was performed.
The owner subsequently confirmed the existing key already has Sending access restricted
to the verified sending domain, both tracking controls are off and Resend uses Free
(AB#117 comment `59471`). These resolve the key-scope and tracking checklist items
on owner confirmation, without recording key values or changing the key in this task.
The four-field draft does not certify a complete Article 13 disclosure.
Re-read the revision and protect the pre-change baseline before a notice write;
then capture and verify a new complete baseline before bulk import. Keep the old
baseline and content approval. AB#117 remains Active.

The Resend Free plan's [published policy](https://resend.com/security/gdpr) retains
email/log data for 30 days and backups for 7 days; earlier message removal requires
provider assistance. The owner-supplied collaborative-suite description matches
[kSuite Free](https://www.infomaniak.com/en/ksuite/ksuite-pro/prices)
(15 GB cloud and one address with 20 GB mail); this identification uses the supplied
description, not an independent account inspection (AB#117 comment `59472`).
Its [restore guide](https://www.infomaniak.com/en/support/faq/1203/restore-a-mail-account-recover-deleted-emails)
excludes kSuite Free, my kSuite and Mail Starter from in-plan mailbox restoration.
The same guide describes daily backups and recovery for up to 30 days after upgrading;
unavailable in-plan restoration does not establish that backups are absent.
The [storage guide](https://www.infomaniak.com/en/support/faq/2351/understanding-email-storage-and-size-limits)
states that inbox/subfolder messages have no automatic age expiry and Trash/Spam
equivalents purge after 30 days. Exact technical backup erasure for this free
subscription remains unverified.

The owner explicitly commits to deleting enquiry threads and own copies within
twelve months after last contact, retaining only separately necessary contract/legal
records (AB#117 comment `59472`). This resolves the owner-policy confirmation; no
automatic deletion job was implemented and actual deletion was not audited.
The final notice must distinguish active correspondence from provider backup/log
retention rather than promise that every technical copy disappears at twelve months.

### Historical account review — August 2026

The following dated observations preserve the earlier prerequisite decisions. The
October checkpoint supersedes their claims that Resend is unprovisioned or unwired.

These are AB#116's and AB#117's to close, and they are listed here so the gap is
visible rather than assumed. AB#117's launch review
(`docs/security-privacy-review.md`, AC3) confirmed on 2026-08-22 that all four remain
open: they require a live Vercel/Resend account, which does not exist yet (AB#116 was
reopened for the same reason).

**Re-checked 2026-08-25**, against AB#116 (closed 2026-08-24). The four items
no longer share one blocker — they split three ways:

- **The Vercel item's Preview-account inspection is closed; the Production
  hosting-tier decision is not.** Checked live 2026-08-25: exactly one
  member, role `OWNER` (nobody else to limit); `billing.plan` reads
  `"hobby"`, not the `"pro"` this project's own provisioning docs assume
  for Production; Runtime Logs retention is one hour and Observability Plus
  is not offered on Hobby at all (checked against Vercel's own current
  documentation, 2026-08-25) — all facts about the environment that exists
  today. **Owner decision, 2026-08-25: Hobby remains in use for development
  and Preview; no decision has been made to use Hobby for Production, and
  the Production tier is unresolved, to be reconsidered immediately before
  AB#18.** ADR-0004's original Decision (Pro) remains the authoritative
  Production plan for now. Recorded in full in
  [ADR-0004](adr/0004-reference-production-host-and-ownership-boundary.md)'s
  2026-08-25 amendment and as comments on AB#117 and AB#18. **The
  interpretation risk isn't scoped to a future Production choice — it
  applies to the current Hobby-on-Preview usage too**, since Vercel's
  fair-use rule turns on the deployment's purpose, not its Preview/Production
  label: this repository's own secondary purpose as a professional software
  portfolio leaves a genuine interpretation risk under Vercel's broad
  "financial gain of anyone involved in any part of the production" wording
  that this review does not claim to have settled, for Preview or
  Production. The owner accepts this as an open risk for as long as Hobby
  remains in use. Vercel Support's explicit confirmation would give
  certainty for Preview too, and is needed before AB#18 promotes production
  **specifically if Hobby is proposed for Production**. **If Pro is chosen
  for Production instead**, that half of the analysis becomes moot for
  Production, though it doesn't retroactively resolve whatever period was
  spent on Hobby beforehand.
- **The two Resend-account items** (data-residency/DPA terms; replacing the
  notice's Resend-related placeholders) are unchanged in one sense — this
  deployment's own configuration still shows no Resend account wired in,
  delivery for Preview still runs on the `sink` adapter (`docs/deployment.md`),
  and `RESEND_API_KEY` stays unset and Production-only — but their sequencing
  is no longer open. **Owner decision, 2026-08-25: provisioning the Resend
  account and completing this ownership/DPA/retention review is prerequisite
  work under AB#117, done before AB#18, not something AB#18's own production
  provisioning produces.** This resolves the circularity the 2026-08-25
  re-check first surfaced (AB#18's own description requires AB#117's
  security/privacy gate complete before promotion, which made "wait on
  AB#18" self-contradictory): AB#117 does not defer or weaken this
  acceptance criterion, it owns provisioning the account and completing the
  review directly. AB#18's own scope is narrowed to match — it wires the
  *already-reviewed* account into Production (secrets, sending domain) and
  verifies contact delivery works, and does not itself provision or review
  the account. Recorded as a comment on both AB#117 and AB#18
  (2026-08-25). The account has not been provisioned yet — provisioning a
  real third-party account is the site owner's action, not something this
  repository's tooling performs — so both items remain open until it is.
- **The recipient-mailbox item** turns out not to share the Resend items'
  blocker at all: Resend is only the delivery transport into a mailbox, not
  what creates one, and AB#116's own provisioning record (Azure Boards)
  confirms the site owner already operates a real mail service independent
  of this project. The recipient mailbox this item asks about is very
  likely that pre-existing service, answerable now without a Resend
  account — see the checklist entry below.

### Current before-launch checklist

The account is provisioned. The following account-specific checks remain open;
use the October checkpoint when interpreting the historical observations above.

- [ ] Verify Resend's current data-residency options, retention terms,
      sub-processor list, and DPA (including EU transfer clauses) against the
      account actually provisioned, and record what was agreed. The choice was
      made on the understanding that email data is retained for 30 days and
      account data is held in the United States under SCCs — that has to be
      confirmed against the terms in force at provisioning, not assumed from
      this file. **Owned by AB#117 as prerequisite work (decided
      2026-08-25), not deferred to AB#18. The account is now provisioned;
      the account-specific review remains open.**
- [ ] Record the Vercel privacy role, data categories, access, retention,
      deletion, and transfer boundary **in force for Production** (ADR-0004,
      action item 3), and limit Runtime Logs access to operators who need it.
      **Preview's own facts are checked and recorded, 2026-08-25, but this
      item asks about Production, and Production's tier is not decided.**
      Team membership: exactly one member, `OWNER` role — nobody else to
      limit, today. `billing.plan` for the current (Preview) team reads
      `"hobby"`, not the `"pro"` ADR-0004's Decision states for Production;
      owner decision: Hobby remains in use for development and Preview, no
      decision has been made to use Hobby for Production, and the tier is
      unresolved until AB#18 — see
      [ADR-0004](adr/0004-reference-production-host-and-ownership-boundary.md)'s
      2026-08-25 amendment. Runtime Logs retention is one hour on Hobby and
      Observability Plus is not offered on Hobby at all (both checked
      against Vercel's current documentation, 2026-08-25) — true of Preview
      today, and would carry over to Production only if Hobby is chosen for
      it. **This item stays open until the Production tier is decided and
      its actual privacy role/retention/access facts are recorded against
      that tier** — see the next item for what that decision needs.
- [ ] **Decide the Production Vercel plan tier before AB#18.** Not decided:
      ADR-0004's original Decision (Pro) still stands; Hobby is only what
      Preview happens to be running. If Pro is chosen, this item and the one
      above close together with no further action. **If Hobby is proposed
      for Production instead, first obtain Vercel Support's explicit
      confirmation that this repository's dual purpose as a professional
      software portfolio alongside a personal photography site doesn't put
      it outside Hobby's fair-use terms** — Vercel's own guidance recommends
      contacting Support when unsure, this review's own reading of the
      public terms is not a substitute for that confirmation, and getting it
      before AB#18 promotes production is materially cheaper than reversing
      a plan/ToS decision after the site is live on a real domain.
- [ ] Confirm the recipient mailbox's own retention and deletion practice, and
      write it into `SiteSettings.contact.privacyNotice`. **Re-checked
      2026-08-25: not blocked on Resend at all.** Resend is only the
      delivery transport into a mailbox; it is not what creates the mailbox.
      AB#116's own provisioning record (Azure Boards) confirms the site
      owner already operates a real mail service independent of this
      project — production promotion is required to preserve its existing
      DNS mail records — so the recipient mailbox this item is asking about
      is very likely that pre-existing service, not something Resend
      provisions. This item is answerable now: confirm with the site owner
      which mailbox receives contact enquiries and check that provider's own
      retention terms.
- [ ] Replace every placeholder value in that notice with what this deployment
      actually does. **The account is provisioned. Confirm the actual processor and
      retention settings, then update the missing field/processor coverage
      identified in the October checkpoint above.**

### AB#235 — response transport integrity

The shared plain-text Resend transport uses `redirect: manual` for its fixed `https://api.resend.com/emails` endpoint. A 3xx is a non-retryable provider rejection; its Location and error-name body cannot cause forwarding, a false delivered outcome or a retry override. Contact Reply-To, recipients, idempotency, timeout and genuine provider failure classification remain unchanged. The same transport guard covers existing private-gallery notifications without introducing a new processor or a live email test.

## 2026-10-08 provider-contract and scoped-notice preparation (AB#117/137)

The [afternoon Production checkpoint](audits/ab137-production-preparation-2026-10-08.md)
records the new protected candidate, complete baseline and current import checks.
The refreshed private FI/EN notice covers all six form fields, the service/date in
the email subject and notifications, the actual delivery/mailbox path, transfers,
rights and the owner's twelve-month enquiry/own-copy deletion practice. Its offline
patch sets only `contact.privacyNotice` and is bound to the settings revision in
the new full baseline. No notice was published. An authorized notice write requires
a revision re-read, then a new complete baseline before bulk import.

[Resend's current policy](https://resend.com/security/gdpr) says its Article 28 DPA
is effective for every account on signup, with no separate countersignature needed.
It documents US content/log storage, SCCs and DPF, thirty-day Free email/log retention
and seven-day backups. Ireland remains the sending region, not an EU storage promise.
A downloaded signed copy is useful evidence, not an extra prerequisite invented by
this review. The owner's MFA, sending/domain scope and tracking-off confirmations
remain accepted; no settings change or repeated confirmation is required here.

An authenticated team GET still returned Hobby on October 8. The
[current Vercel DPA](https://vercel.com/legal/dpa) expressly addresses Pro/Enterprise
customers, and [fair-use terms](https://vercel.com/docs/limits/fair-use-guidelines)
reserve Hobby for personal non-commercial use. The intended paid-photography site
nevertheless keeps the owner's current subscription preference until a supported
hosting decision; neither a paid upgrade nor a provider exception is inferred.
The processor role in the inventory describes the intended processing path and
does not establish applicability of that DPA to the existing Hobby account.

Infomaniak's [published DPA](https://www.infomaniak.com/documents/privacy/DPA/Data_Processing_Agreement_(DPA).pdf)
is incorporated into applicable service terms. No account-specific signed-copy
retrieval was performed or imposed as a separate approval step. The exact technical
backup-erasure interval for the owner-described Free product remains unverified:
the mailbox recovery window after upgrading is not proof of physical backup erasure.
The owner's deletion practice concerns active correspondence and own copies, with
necessary contractual/legal exceptions, rather than a blanket promise for every
provider's technical records. Provider questions are prepared locally and not sent.

### 2026-10-08 owner-approved notice publication (AB#117/137)

The owner approved the exact private FI/EN notice. A revision-guarded patch set only
`contact.privacyNotice` in the existing published settings document. Independent
raw and anonymous published reads confirmed the approved values, preservation of
every other settings field apart from the provider revision/update timestamp, and
unchanged revisions for all other dataset documents. A new complete post-notice
baseline was captured read-only and verified with all 3,593 raw documents and
1,748 asset binaries; the pre-notice baseline was retained. The two archives'
asset bytes match. Repeat freshness immediately before bulk import.

Initial contact GETs still showed cached old copy. Two signed recovery requests
were accepted, after which both the old serving deployment and protected candidate
returned all four approved Finnish paragraphs in rendered HTML. The candidate
remained noindex and aliases/bypass inventory were unchanged. The English notice
was verified in published CMS reads; no English rendered-route check is claimed.
No form submission or bulk import occurred. Hosting suitability and the broader
provider/privacy review remain open. The subsequent owner-approved signing
maintenance updated both environment keys and the existing hook secret, replaced
current runtimes, and retired the three approved old deployments. The public
application source and contact-delivery project settings remain unchanged. All raw
CMS revisions still match the post-notice baseline.

The [security/privacy record](security-privacy-review.md#2026-10-08-approved-notice-and-operator-signing-key-incident-ab117)
records the 80 additional protected historical runtimes and the separately approved
October 9 Preview-hook dataset correction. The hook now follows its receiver's
actual `production` data source; readback verified that every other hook setting
was preserved. Direct signed receiver tests passed, with all 3,593 raw document
IDs/revisions/types unchanged. Automatic Sanity delivery on a genuine CMS event
and complete historical-key revocation remain unverified. No new form submission,
mail delivery, CMS document write, billing or DNS change occurred during maintenance.

### Localized contact pages (AB#255 first slice, 2026-10-11)

The route selects its built-in labels, status messages, authored privacy notice,
portrait text and service names in the requested configured locale. Home/contact
language links point to equivalent available pages (ADR-0029). Requests still
post to the fixed `/api/contact` endpoint with the existing closed field set;
no locale is added to the submission. The server validates service identities
against the deployment-default catalog and produces the owner's email in that
locale. The page offers only local service identities also accepted by that
catalog; Other remains available. No provider, storage, log or throttle boundary
changes. Fixture journeys cover successful submission in both language spaces.


### 2026-10-12 current Production delivery observation (AB#117)

The compatible Production alias now serves the previously verified Pro project
artifact tagged with base `14b1af0` and `gitDirty=1`; the full local source delta
is unverified. Historical Hobby-preference rows above describe their
dated checkpoints and do not establish today's serving tier. One explicitly
requested synthetic contact POST returned delivered and produced the same
correlation's accepted/delivered application logs. On October 13 the owner's mailbox
screenshot showed the exact synthetic submission identity and expected Reply-To
`release-verification@example.com`, confirming arrival and the displayed reply address
for that attempt. The recipient's identity and screenshot are kept private.
The new plan-only-by-default
operator command is documented in the [dated release checks](audits/ab117-final-release-checks-2026-10-12.md).
It sends no customer information and does not make a broader retention/erasure
promise, change tracking settings or complete the final launch privacy gate.
