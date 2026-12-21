# First scheduled Production cleanup of a synthetic delivery gallery, 2026-12-21

AB#392 left one hosted check open after the Production activation of
2026-12-13 (see [feature status](../feature-status.md)): the first scheduled
Production run had logged `status: idle` because no gallery was enrolled, so no real
deletion had been observed. On 2026-12-20 the owner published one synthetic delivery
gallery from the hosted Studio with a short deadline and cleanup enrollment, and the
result was checked the next morning. All times are UTC.

Only synthetic data was involved. The gallery title was generic, and its three images
were generated plain colour gradients carrying only the text "SYNTHETIC TEST n": no
photograph, name, address or customer data, and no EXIF block. The gallery handle,
document ID, asset IDs and the Production origin stay out of Git; short prefixes below
identify the records privately.

## What was done

1. **Images.** Three generated JPEGs were uploaded once each, in one run, to the
   Production dataset's asset endpoint with an owner-created, short-lived Editor
   token. They were 1600×1067, 1200×1500 and 1800×1013 pixels and 68.9–77.7 kB each,
   all below the 2,048 px public-delivery bound. A first attempt with an older local
   token returned HTTP 401 before any write. The Studio picker uploads nothing: it lists
   existing eligible image assets, so a unique unreferenced asset can only enter the
   dataset by an API upload. The three assets were unreferenced until Studio selected
   them, which is what makes them "owned" by the gallery for cleanup.
2. **Gallery.** The owner (not an agent) created the native delivery draft in the
   hosted Studio, removed the three images that were first in the draft (not known to
   be synthetic) before publication, selected the three synthetic assets, switched on "Available to link
   holders", set the deadline to 2026-12-21 06:00 UTC (08:00 Helsinki) and published.
   The publication review showed the cleanup state "Liitetty" (linked), three images and
   zero ZIPs. No proof gallery was replaced.
3. **Baseline, 2026-12-20 18:40.** An independent read found the published document
   (`available: true`, three items, the expected handle) and no draft. The customer
   route answered 200 with `cache-control: private, no-cache, no-store`,
   `x-robots-tag: noindex, nofollow`, `referrer-policy: no-referrer` and the robots
   meta; the page referenced exactly the three uploaded assets, each served 200 by the
   CDN; an unknown handle answered 404. Studio's "Draft" chip kept an orange dot for a
   short time after publication although no draft existed; the read showed that this
   was display lag.

## Result, 2026-12-21

A separate read-only watcher requested the customer route and the three CDN URLs
anonymously, and ran one Doc API read of five exact IDs (the gallery, its draft id and
the three assets) with the same token.

| Time | Customer page | CDN, three assets | Doc API, five IDs |
| --- | --- | --- | --- |
| 06:16 | 404 | 200 / 200 / 200 | not run |
| 07:17–07:18 | 404 | 200 / 200 / 200 | not run |
| 08:00 | 404 | 200 / 200 / 200 | empty result |
| 09:41 (independent recheck) | 404 | 200 / 200 / 200 | empty result |

- **The page closed at the deadline** as specified: it answered 404 by the first check,
  16 minutes after 06:00, while the files stayed up, as page expiry does not remove them.
- **The dataset no longer held the gallery, its draft or any of the three assets** at
  08:00 and 09:41. This is the evidence that the cleanup removed the unit.
- **The CDN kept serving all three files** at 09:41, after the asset documents were
  gone. That is cache behaviour of the public CDN, consistent with the documented limit
  that cached copies and downloads are not revoked. How long it lasts is not known; no
  later check was made.

## What this does and does not establish

- It is the first observed **real** deletion on the Production dataset: an enrolled,
  expired, unshared synthetic gallery with three images disappeared as one unit: none of
  the five exact IDs read (gallery, its draft, three assets) remained, and no operator
  acted after the deadline. Release versions were not read.
- The deletion is **attributed to the scheduled 07:00 run by inference**, not observed.
  The first dataset read after the deadline was at 08:00, no other actor was known, and
  the Vercel function log request returned 403 to the watcher. Neither the run's
  `status` nor its deleted counts were seen, and the agent did not read the log. The
  exact deletion time is only bounded by 06:00 (deadline) and 08:00.
- It did **not** exercise the safeguards that keep things: shared images, a gallery
  with a whole ZIP, an open draft or referencing proof link blocking deletion, a
  failed or concurrent run. Those rest on the earlier [isolated hosted](client-gallery-hosted-rehearsal-2026-10-28.md)
  and [provider fault](client-gallery-cleanup-fault-rehearsal-2026-10-28.md) evidence.
- It says nothing about legacy galleries, which cannot enroll, or indefinite
  galleries, which never qualify.
- The role of the Studio account that published was not verified here. AB#411's human
  Editor check stays separate.

## Unexplained observation: CDN bytes differ from the uploaded bytes

The CDN served smaller JPEGs than the agent uploaded. SHA-1 of the uploaded file equals
the asset ID's hash, as Sanity derives it, but the SHA-1 of the bytes the CDN returned
does not, for any of the three:

| Asset (ID prefix) | Uploaded | Served by the CDN, no parameters |
| --- | --- | --- |
| `09d219d1` | 77,545 B | 50,113 B |
| `397e85e4` | 68,909 B | 44,108 B |
| `915f9059` | 77,700 B | 47,951 B |

For the first asset the served file was still a baseline JPEG of the same
1600×1067 pixels; the other two were not decoded. Sending `Accept: image/jpeg` did not
change the size. The cause is not established. The
[AB#250 record](ab250-integrity-capacity-2026-12-13.md) found served bytes equal to
Sanity's records for the 21 retained galleries. Whether these assets, the CDN's
current behaviour or a difference between the two checks explains the gap is unknown;
it needs its own investigation. It does not affect the cleanup result, but it matters
for any claim that the CDN serves exactly the uploaded bytes.

## Credential and cleanup

The Editor token used for the upload and reads was created by the owner for this test
and stored in an ignored local environment file. It was never printed or committed. At the
time of writing its revocation had not been confirmed. The owner revokes it in Sanity's
token list and removes or replaces the line in the local file.
