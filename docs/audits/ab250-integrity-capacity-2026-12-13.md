# AB#250 — retained gallery integrity and capacity check, 2026-12-13

The owner asked for the integrity and capacity checks that the
[2026-10-15 availability readback](ab250-release-verification-2026-10-12.md#production-readback--2026-10-15)
left open. Every check was read-only and anonymous: published-perspective queries to the
Production dataset's query API, unauthenticated GETs to the public asset CDN and to the
canonical gallery routes. No credential was used, and no CMS document, asset, deployment
or setting changed. Customer titles, handles, asset URLs and per-file hashes stay in the
operator's private scratch receipt, outside Git.

## What was compared

There is no owner-local copy of the original sources on the operator's machine: the
private source plan that the October import used was not found, and no ZIP on the local
archive drives matched any package size. Per-file comparison against the original files
was therefore not possible. The check instead establishes three things:

1. **Sanity's records match the approved source totals.** The asset documents' byte
   totals are compared with the source totals recorded in
   [ADR-0028](../adr/0028-legacy-unlisted-gallery-continuity.md#trade-off-analysis) on
   2026-10-10, before the import.
2. **The served bytes match Sanity's records.** Every file is downloaded whole from the
   CDN and its SHA-1 and length compared with the asset document. Sanity derives the
   asset ID and CDN path from the SHA-1 of the bytes it received, so a match shows the
   CDN serves exactly the uploaded bytes.
3. **The pages behave as specified.** Every gallery route is requested once.

## Results

### Records and references

| Check | Result |
| --- | --- |
| Published `legacyDeliveryGallery` documents | 21, all `published == true`, one import batch |
| Published `legacyDeliveryImage` placements | 1,792 |
| Placements per gallery equal to each gallery's `imageCount` | 21 of 21 |
| Each placement references exactly one gallery and one file asset | 1,792 of 1,792 |
| JPEG file assets referenced, shared between placements, unreferenced | 1,792 / 0 / 0 |
| Galleries with a whole ZIP, each referencing a distinct ZIP asset | 12 of 12 |
| Galleries without a source ZIP (none invented) | 9 |
| Asset ID, SHA-1, extension and CDN path consistent | 1,804 of 1,804 |
| Media types | 1,792 `image/jpeg`, 12 `application/zip` |
| JPEG bytes recorded by Sanity | 883,977,887 — equal to the ADR-0028 source total |
| ZIP bytes recorded by Sanity | 8,785,180,949 — equal to the ADR-0028 source total |

### Served bytes

Every file was downloaded once, serially, without credentials, redirects or
compression (`Accept-Encoding: identity`), and hashed with SHA-1 and SHA-256 while
streaming.

| Check | Result |
| --- | --- |
| HTTP 200 with no redirect | 1,804 of 1,804 |
| `Content-Length` and received length equal to the asset document's size | 1,804 of 1,804 |
| SHA-1 of the received bytes equal to the asset document's `sha1hash` | 1,804 of 1,804 |
| No `Content-Encoding` | 1,804 of 1,804 |
| Media type | 1,792 `image/jpeg`, 12 `application/zip` |
| Bytes received | 9,669,158,836 |
| Whole-ZIP download URL (`?dl=`) answers 200 with `Content-Disposition: attachment` and the full length | 12 of 12 |

No file was missing, truncated or altered. SHA-256 values are kept in the private
receipt for a later file-by-file comparison with the original sources.

### Gallery routes

| Gallery state | Count | Response |
| --- | --- | --- |
| Indefinite, with ZIP | 5 | HTTP 200, images and the whole-ZIP link |
| Indefinite, without ZIP | 9 | HTTP 200, images |
| Finite, deadline still ahead | 6 | HTTP 200, images and the whole-ZIP link |
| Finite, deadline passed (2026-11-28) | 1 | HTTP 404, no images or links |

All 21 responses carried `Cache-Control: no-store`, an `X-Robots-Tag` with `noindex`
and `Referrer-Policy: no-referrer`. Fourteen galleries are indefinite and seven finite.
The finite deadlines are 2026-11-28 (passed), 2026-12-15, 2027-01-07, two on
2027-01-21, 2027-03-01 and 2027-03-31.

The expired gallery's page is closed, but its 114 photographs and its ZIP stay on the
public CDN: ADR-0028 accepts that page expiry revokes no file, and retained galleries
are outside the scheduled delivery cleanup. Removing those files is a separate owner
decision.

### Capacity

| Measure | Value |
| --- | --- |
| All Production asset documents | 6,962 assets, 12,105,783,610 bytes (about 12.1 GB) |
| Of which the retained galleries' files | 1,804 assets, 9,669,158,836 bytes (about 9.7 GB) |
| Growth plan asset allowance (ADR-0028, verified 2026-10-10) | 100 GB |
| Growth plan bandwidth allowance (same source) | 100 GB per month |

Stored assets use about 12% of the allowance. The asset-document sum is not Sanity's
billing ledger; the usage page in Sanity's project management shows the billed figures.
This check itself downloaded every retained file once, about 9.7 GB of the month's
bandwidth. Bandwidth already used this month is visible only on that usage page, so
it is not recorded here.

## Limits

- The served bytes are compared with Sanity's own records and with aggregate source
  totals, not file by file with the original sources.
- Old-link redirects, attachment delivery in a browser, keyboard and touch viewing
  were not re-exercised.
- Notice, processor and recovery reconciliation with AB#117 are outside this check.

AB#250 was Active and remains Active.
