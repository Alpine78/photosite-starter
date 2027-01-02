# ADR-0042: Shared daily ceiling on visitor-triggered email

**Status:** Accepted
**Date:** 2026-12-26
**Deciders:** Project owner (Ilkka Rytkönen)
**Work item:** AB#419

## Context

Contact messages, photo enquiries, proof notices and proof reminders are sent with one
Resend key and spend one quota. The reference account is on the Free plan: 100 emails a
day, counted by UTC calendar day, and 3,000 a month. Received mail counts too, and an
exhausted quota refuses further sends
([Resend quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits), read
2026-12-26). One sender who spends it stops contact delivery for everyone.

The two public endpoints each allow 10 attempts per 10 minutes per client address, per
runtime instance. More addresses or more instances multiply that, so nothing bounded the
total. [ADR-0004](0004-reference-production-host-and-ownership-boundary.md) §2 forbids
relying on process memory for shared state.

## Decision

1. **One shared count.** The Resend contact adapter reserves one send before every
   delivery. Contact and enquiry use the same adapter and therefore the same count.
2. **60 sends per UTC day.** That is at most 1,860 in a 31-day month, and leaves 40 a day
   for notices, reminders and received mail.
3. **The count lives in Sanity**, in one document, `emailSendCeiling.contact`, holding a
   UTC day and a number. It has no schema and no Studio editor. The dot in the ID keeps it
   unreadable without a token, also in a public dataset.
4. **Compare-and-set.** The document is read by ID and written under `ifRevisionID`; a
   conflict is retried up to four times within a four-second total deadline. Sanity does
   not document concurrent `inc` as safe, so it is not relied on.
5. **A separate credential**, `SANITY_EMAIL_CEILING_TOKEN`, server-only and revocable on
   its own. A `NEXT_PUBLIC_` copy makes delivery fail as a configuration error.
6. **An unavailable counter does not stop the form.** Without the token, or when Sanity
   does not answer, each instance may send 20 messages a day. This is best effort, not a
   shared bound, and it writes one `email.ceiling` / `degraded` log line per instance and
   day. The owner chose this over refusing messages during a CMS outage. These sends
   are not added to the shared count afterwards: that settlement was tried and removed,
   because it made the claim much more complex for a bound that is best effort anyway.
   Contention and Sanity rate limiting (HTTP 429) ask the visitor to retry without granting
   a local send.

A refusal is `send-ceiling-reached` (502, not retryable) or `send-ceiling-busy` (503,
retryable). A failed delivery is not refunded, and a visitor's retry counts again, so
apart from the uncounted sends in item 6 the count can only overstate use.

## Options considered

| Option | Bounds the total | Cost |
| --- | --- | --- |
| **Shared counter in Sanity** (chosen) | Yes, while Sanity answers | One write credential, two CMS requests per message |
| Ceiling in process memory | No: each instance has its own | None |
| Vercel Firewall rate rule | No: counts per IP or JA4 digest and per region ([limits](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), read 2026-12-26) | Dashboard configuration that a clone does not inherit |
| Redis or another store | Yes | A new service and dependency for one number |

A firewall rule remains useful above this ceiling. It is not a substitute for it.

## Consequences

- A determined sender can still spend the day's 60 sends and so block the contact form
  until midnight UTC. The ceiling protects the rest of the quota, not the form itself.
- On a day with a CMS outage the total can exceed 60 by up to 20 for each instance that
  saw it, and with many instances also exceed the provider's quota.
- An instance whose clock runs ahead can start the next day's count early, and the others
  then follow it. The excess is limited to that clock difference before midnight. Refusing
  instead would let one wrong clock close the form for up to a day.
- Proof notices and reminders are not counted or bounded here. They are triggered by
  authenticated customers or the daily run, and keep the remaining 40 a day.
- On a Sanity plan without custom roles the token is a full Editor token, as recorded for
  the poll token in [ADR-0018](0018-article-poll-voting-storage-and-dedup.md). The fixed
  document ID and mutation shape in the code are then the real boundary.
- A deployment on another Resend plan keeps 60 until `EMAIL_DAILY_CEILING` is changed.
- A Production deployment without the token has only the degraded per-instance allowance.

## Action items

- [x] Implement and test the ceiling (AB#419).
- [x] Owner: create the token, set it as a Sensitive Production variable, release, and
      verify as described in [deployment](../deployment.md#email-ceiling-credential-ab419).
      Done on 2027-01-02.
