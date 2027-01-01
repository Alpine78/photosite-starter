# Asset and licensing inventory

Audit of everything non-original that ships in this project, per AB#43. Records the
source, author, license, attribution requirement, and commercial-use status of each
item so the Free Core / Premium boundary (AB#42) can be decided on facts.

**Metadata census, 2026-10-15 (AB#43):** the [current two-lock census](audits/ab43-license-metadata-2026-10-15.md) records 841 root and 940 Studio lock entries, preserving platform/nested entries and expressions. These are not the historical installed-tree counts below or a fresh browser-bundle audit. AB#43 remains Active pending the distribution decision and final shipped-artifact review.

**Amended 2026-10-11 (AB#254):** the optional standalone Studio has its own
dependency lock and published notice artifact; see "Standalone Studio" below.

**Audited:** 2026-07-31 · **Against dependency tree:** current `package-lock.json`
**Amended:** 2026-09-17 — `parse5` added as a development dependency for AB#137's
owner-run migration tooling; see the npm dependency section.
**Amended:** 2026-09-17 — `sharp` added as a development dependency for AB#137's
owner-run migration write tooling; see the npm dependency section.  
**Amended:** 2026-09-26 — AB#175 added the generated, generic photographer
introduction portrait (`public/gallery/photographer-introduction.12eb753f3851.webp`);
it has the same source and licensing basis as the other demo photographs below.
**Amended:** 2026-10-01 — AB#187 added the project-authored placeholder brand marks
(`public/gallery/site-mark.924ff9b1d397.png` and its dark-theme variant
`public/gallery/site-mark-dark.97d20173ed1d.png`); see "Placeholder brand mark" below.
**Amended:** 2026-08-06 — PhotoSwipe added (AB#15). Package counts below are from the
original audit and were not recounted.
**Amended:** 2026-08-10 — `server-only` added (AB#39); see the npm dependency section.
Counts were not recounted.
**Amended:** 2026-08-13 — D2 diagram tooling added (AB#133): the `@terrastruct/d2`
development dependency, and the Source Sans Pro subsets it embeds into the generated
SVGs in `docs/architecture/`. Counts were not recounted.
**Amended:** 2026-08-24 — the vendored `architecture` and `security-review` skills were
adapted to the repository's own ADR, security, privacy, CMS, media, and deployment
boundaries; their upstream licenses and attribution remain in place.
**Amended:** 2026-10-19 — `@vercel/analytics` 2.0.1 added (AB#371, ADR-0037). MIT, no
transitive dependencies; its client code is bundled into the build and served to visitors,
so it is in the shipped table and `NOTICE`. It loads only on a production deployment that
sets `SITE_ANALYTICS=vercel`. Counts were not recounted.
**Amended:** 2026-10-20 — `@vercel/speed-insights` 2.0.0 added (AB#376, ADR-0037
amendment). Apache-2.0, no runtime dependencies (framework peers only); its client code
is bundled and served to visitors, so it is in the shipped table and `NOTICE`, with the
license text in `licenses/Apache-2.0.txt`. It loads only on a production deployment that
sets `SITE_SPEED_INSIGHTS=vercel`. Counts were not recounted.
**Amended:** 2026-11-04 — `exiftool-vendored` added as a development dependency for AB#391's
owner-run import tooling; see the npm dependency section.
**Amended:** 2026-12-31 — Next.js 16.5.3 (AB#160) adds the transitive production dependency
`@next/safe-image-optimization` 0.0.5 and one platform binary (MIT; the binary package carries its
own third-party notices). It is a server-side image optimizer that stays unused unless
`experimental.imgOptSafeMode` is set, and it never reaches a browser. Counts were not recounted.
**Re-verified 2026-09-13 (AB#43):** a fresh audit pass against the current dependency
tree and `public/`/`src/app/` assets. Two new production dependencies since the original
audit — `@sanity/webhook` (MIT, AB#83's webhook signature verification) and the `vercel`
CLI (Apache-2.0, deployment tooling) — were checked against a real production build's
`.next/static/chunks/` and confirmed absent from it, the same verification method this
document already prescribes; neither crosses the redistribution line, so the shipped
table below is unchanged by their addition. One real gap was found and fixed: see
"Default scaffold favicon" below.

**Amended 2026-10-02 (AB#186):** Vercel CLI 61.0.0 is now development-only
and Azure uses that same lockfile installation. The Next.js/eslint-config-next
16.3.8 patch and compatible transitive refreshes introduce no new dependency
family or changed license in the reviewed lockfile. The existing Next.js client
runtime remains inventoried above; Vercel tooling remains outside the browser
bundle. See [dependency evidence](audits/ab186-dependency-review.md).

**Amended 2026-11-03 (AB#160):** Vercel CLI 65.10.0 and Next.js 16.4.4 add 25
development-only package families through the CLI and none in the production tree: 21
MIT, 3 Apache-2.0 and one BlueOak-1.0.0 (`@isaacs/nonrecursive-glob-match`, permissive).
`koffi` (MIT) declares an install script; npm's default policy did not run it here and
`vercel build` passed. None reaches the browser bundle or a clone's shipped output. See
[dependency security](dependency-security.md#2026-11-03-vercel-cli-and-tooling-advisories-ab160).

**Amended 2026-12-16 (AB#431):** two exact `semver` overrides (6.3.1 → 6.3.2 and 7.5.4 →
7.8.6) and the development-only `vite` 8.3.5 → 8.4.4 with its `rolldown` 1.2.15 → 1.5.1
add no package family. See
[dependency security](dependency-security.md#2026-12-16-semver-and-vite-advisories-clear-the-scheduled-audit-again-ab431).

**Amended 2026-12-15 (AB#429):** Vercel CLI 69.2.0 adds no package family to the
lockfile and removes 15. Its platform binary `@vercel/vc-native-linux-x64` (Apache-2.0,
about 185 MB unpacked) was already a lockfile entry. It is development tooling, never
part of the site, the browser bundle or a clone's shipped output. The Studio's `skills`
moves 1.10.1 → 1.11.0 under the same MIT-family tooling terms. See
[dependency security](dependency-security.md#2026-12-15-tar-8-vercel-cli-69-and-studio-skills-clear-the-scheduled-audit-ab429).

**Amended 2026-12-05 (AB#160):** Vercel CLI 65.17.0 adds no package family. The Studio's
`@sanity/cli` 8.39.1, within the `sanity` 6.18.0 range, adds 56 development-only package
names under MIT, Apache-2.0 and BSD-3-Clause (`@sinonjs/commons`, `@sinonjs/fake-timers`),
all permissive. They include AWS SDK clients through `@sanity/runtime-cli` and
platform-specific optional `oxc-parser` bindings. None declares an install script. None enters the Studio's
JavaScript bundle (checked by search), the site or a clone's shipped output. The Studio's
notices file lists them because it covers every installed package by design. See
[dependency security](dependency-security.md#2026-12-05-in-range-refresh-after-the-zod-exception-expired-ab160).

## Distribution model assumed by this audit

The project is distributed **as source**: a photographer clones the repository and runs
`npm install` themselves. This matters, because it means the repository does **not**
redistribute npm dependencies — obligations that attach to redistribution do not apply
to them today.

**The test is where the code ends up, not who put it there.** A package is redistributed
when its bytes are served to a visitor, whether this project imported it directly or a
framework emitted it. Most of the dependency tree never crosses that line — it is build
tooling, or it runs server-side, or it is stripped from the client bundle. Everything
that does cross it belongs in the shipped table below, and nothing that crosses it is
excused by being a framework's own output.

The optional Sanity Studio is a separate browser application and adds its own
redistributed dependency tree when deployed. Its conservative whole-tree notice
inventory below is separate from the public-site shipped table.

Applying that test, five things are redistributed and carry obligations: the vendored
agent skills and the generated architecture diagrams (both in the repository), and —
embedded into the build output and served by a deployed site — the Instrument Sans and Geist Mono font files, the
Next.js/React client runtime, and the PhotoSwipe browser bundle.

The diagrams are the one that is easy to miss, because nothing about them looks like a
shipped asset. `docs/architecture/*.svg` are generated files, and D2 embeds a subset of
Adobe's Source Sans Pro into each one as base64 WOFF — that is how the renditions display
identically without a network call. Those subsets travel with every clone of this
repository, so the OFL's notice requirement attaches to them exactly as it does to the site's own fonts.
D2 itself does not: it is a development dependency that renders the files at author time,
and none of its own code ends up in them.

> **This assumption is not yet ratified.** AB#42 defines the Free Core / Premium product
> boundary. If the deliverable ever becomes a bundle, a zip, or a hosted build rather
> than a source clone, the npm dependency rows below must be re-reviewed — in particular
> `sharp` (LGPL-3.0-or-later) and `caniuse-lite` (CC-BY-4.0).

## Original work

| Item | Author | License | Notes |
| --- | --- | --- | --- |
| Application source (`src/`), config, CI, docs | Ilkka Rytkönen | MIT (project `LICENSE`) | Scaffolded from `create-next-app` (Next.js, MIT) and then rewritten |
| Placeholder brand marks (`public/gallery/site-mark.*.png`, `site-mark-dark.*.png`) | Ilkka Rytkönen | MIT (project `LICENSE`) | Brand-free fixture mark (AB#187); see "Placeholder brand mark" |

## Third-party material that ships

| Item | Source | Author | License | Attribution required | Commercial use |
| --- | --- | --- | --- | --- | --- |
| Instrument Sans typeface (AB#173; replaced Geist as the sans face) | `google/fonts` `ofl/instrumentsans` via `next/font/google` | The Instrument Sans Project Authors | OFL-1.1 (`licenses/OFL-1.1-instrument-sans.txt`) | **Yes** — notice + license must accompany redistribution | Yes |
| Geist Mono typeface | `vercel/geist-font` via `next/font/google` | The Geist Project Authors | OFL-1.1 | **Yes** — notice + license must accompany redistribution | Yes |
| Next.js, React, React DOM client runtime | `vercel/next.js`, `facebook/react` via npm | Vercel, Meta and contributors | MIT | **Yes** — copyright + permission notice | Yes |
| PhotoSwipe 5.4.4 (JS + CSS) | `dimsemenov/PhotoSwipe` via npm | Dmitry Semenov | MIT | **Yes** — copyright + permission notice | Yes |
| `@vercel/analytics` 2.0.1 (client, opt-in, AB#371) | `vercel/analytics` via npm | Vercel, Inc. | MIT | **Yes** — copyright + permission notice | Yes |
| `@vercel/speed-insights` 2.0.0 (client, opt-in, AB#376) | `vercel/speed-insights` via npm | Vercel, Inc. | Apache-2.0 (`licenses/Apache-2.0.txt`) | **Yes** — license copy and retained notices | Yes |
| `architecture` skill (project-adapted derivative) | `anthropics/knowledge-work-plugins` | Anthropic | Apache-2.0 | **Yes** — license copy, retained notices, state changes | Yes |
| `security-review` skill (project-adapted derivative) | `affaan-m/ECC` | Affaan Mustafa | MIT | **Yes** — copyright + permission notice | Yes |
| Source Sans Pro subsets embedded in `docs/architecture/*.svg` | Adobe Source Sans Pro, vendored by D2 and subset into each generated SVG | Adobe | OFL-1.1 | **Yes** — notice + license must accompany redistribution | Yes |
| Demo photographs (`public/gallery/`, 7 demo files) | OpenAI services | Project author (assigned) | Project MIT | No | Yes — see below |

Attribution for all of them is in the root `NOTICE` file; full license texts are in
`licenses/`.

These (with `@vercel/analytics`, which is bundled but inert unless a deployment opts in) are the only npm packages whose bytes reach a browser. The framework runtime is
listed because the test above is where code ends up, not who emitted it: a deployed site
serves React and the Next.js client runtime to every visitor, so their MIT notice has to
travel with it exactly as PhotoSwipe's does. PhotoSwipe is the one this project chose
deliberately — see [ADR-0001](adr/0001-lightbox-library.md) — and it has no dependencies
of its own.

Verifying the list, rather than trusting it: `.next/static/chunks/` after a production
build is the complete set of bytes a browser receives. Anything third-party found there
and absent from this table is an audit gap.

### Demo photographs — basis for the commercial-use finding

The seven demo WebP files carry **no embedded metadata** (bare `VP8` chunks — no EXIF, XMP, or
ICC). The original six were confirmed with the author as OpenAI-generated; the seventh,
the AB#175 photographer introduction, was generated with OpenAI services for this project.

OpenAI's Terms of Use, verified 2026-07-27, state: *"As between you and OpenAI, and to
the extent permitted by applicable law, you (a) retain your ownership rights in Input and
(b) own the Output. We hereby assign to you all our right, title, and interest, if any,
in and to Output."* No attribution to OpenAI is required, and onward licensing under the
project's MIT license is permitted.

Two caveats worth carrying forward:

- The same terms note that *"Output may not be unique and other users may receive similar
  output"*. These images are not exclusive to this project — acceptable for placeholder
  content, but they should not become part of a brand identity.
- They are placeholders. A production clone replaces them with the photographer's own
  work, which is why the mock data layer labels them as such.

## npm dependencies — recorded, not redistributed

Except the three in the shipped table above — the Next.js and React client runtimes and
PhotoSwipe — whose bytes are served to browsers. They remain in the counts below, since
those describe the installed tree.

`@terrastruct/d2` (MPL-2.0) was added in AB#133 and is not reflected in the counts
below. It is the WASM build of the D2 diagram engine, pinned to an exact version so the
lockfile decides which renderer produced the committed SVGs in `docs/architecture/`. It
is a development dependency that runs at author time and in CI: nothing in the
application imports it, and its own code is not part of what it renders — the generated
SVGs contain diagram geometry and an embedded font subset, not D2. MPL-2.0 is file-level
copyleft over D2's own source files, which this project neither modifies nor
redistributes.

`tar@8.2.3` (BlueOak-1.0.0, Isaac Z. Schlueter; 7.5.24 until 2026-12-15, AB#429) is explicitly declared for
AB#267's owner-run offline recovery parser. An override applies the same version to the copies
Vercel's packages declare; `tar` 8 has no dependencies of its own, so 15 transitive
packages left the lockfile. It handles streaming TAR/PAX/gzip without filesystem extraction.
It is development tooling, is not copied into this repository or served to browsers,
and no application code imports it. Its dependency tree remains lockfile-controlled.

`parse5` (MIT) and its one dependency `entities` (BSD-2-Clause) were added in AB#137 and
are not reflected in the counts below. They are development dependencies used only by the
owner-run Joomla migration and legacy target verification tooling
(`npm run convert:joomla`, `scripts/joomla-*.mts`, `npm run verify:legacy-redirects`):
nothing under `src/` imports them, they are not in the production dependency tree, and
their bytes never reach a browser. The stated need is the allow-list guarantee that
tooling makes — that every construct in a legacy body is explicitly converted, explicitly
recorded as lossy, or refused, with no silent fourth category. Deciding that requires the
source to be parsed the way a browser parses it, including unclosed tags, entities, and
mixed content; hand-rolled or regex handling would make "unsupported" mean whatever the
pattern happened to miss. The redirect verifier also uses it to inspect canonical and
fallback metadata without executing response HTML. parse5 is the WHATWG-spec reference
parser and is what
`jsdom` and Angular use for the same reason. Both licences are permissive and would only
require their notices if the distribution model changed to shipping the dependency tree.

`sharp` (Apache-2.0) was added in AB#137 and is not reflected in the counts below. It is a
development dependency used only by the owner-run Joomla migration write tool
(`npm run write:joomla`, `scripts/write-joomla-content.mts`,
`scripts/joomla-image-derivative.mts`): nothing under `src/` imports it, it is not in the
production dependency tree, and its bytes never reach a browser — it was already present
as a transitive optional dependency of `next` (for the framework's own image optimizer),
and is now also a direct devDependency. The stated need is generating the one public
web-delivery derivative a migrated photograph may publish: resized to this project's own
2048px public-delivery ceiling, never cropped, never upscaled (`AGENTS.md`'s hard rules),
with EXIF orientation applied and EXIF/GPS metadata stripped before upload. `sharp` is a
thin binding over `libvips`, the same image-processing library this project's own
production `next/image` optimizer already uses at runtime, so this migration tool needs
no second image library and no new runtime dependency. AB#167's offline rally import
planner (`npm run plan:rally`, `scripts/plan-rally-import.mts`) uses the same
devDependency only to read each exported file's header — format, dimensions, and EXIF
orientation — and re-encodes nothing. AB#168's write step (`npm run write:rally`,
`scripts/write-rally-import.mts`) used `scripts/joomla-image-derivative.mts` for each public
copy until AB#391; it now keeps the metadata ADR-0039 decision 8 lists, and the Joomla writer
alone still strips it.

`exiftool-vendored` (MIT, by PhotoStructure) was added in AB#391 and is not reflected in the
counts below. It is a development dependency for owner-run image import tooling
(`scripts/image-import-metadata-edit.mts`): nothing under `src/` imports it, it is not in the
production dependency tree, and its bytes never reach a browser. The stated need is ADR-0039
decision 8: `sharp` can read metadata but cannot remove single XMP and IPTC fields while
keeping the rest and the compressed image data, and [AB#54](audits/ab54-lightroom-keyword-spike-2026-11-04.md)
measured this tool on real Lightroom exports. It ships ExifTool (`exiftool-vendored.pl` on
Linux and macOS, which needs Perl; `exiftool-vendored.exe` on Windows, not installed or tested
here). ExifTool is under "the same terms as Perl itself" (Artistic License or GPL), separately
from the wrapper's MIT licence, and its packages are about 30 MB. It also brings `batch-cluster`,
`he`, `luxon`, `@types/luxon` (all MIT) and `@photostructure/tz-lookup` (CC0-1.0). None is
redistributed with the deployed site, so no `NOTICE` entry is needed; a clone that bundles this
tooling would need to reassess that.

`server-only` (MIT, published by the React team) was added in AB#39 and is not reflected
in the counts below. It is a marker package: inside a React Server Component build it
resolves to an empty module, and anywhere else it throws on import — which is the whole
mechanism, since that throw is what turns a Client Component importing a server module
into a build error. Its bytes therefore never reach a browser by construction, so it does
not cross the redistribution line drawn above. Its MIT notice would apply if the
distribution model ever changed to shipping the dependency tree.

**Root development tooling not individually named above (AB#43 currency check,
2026-10-19).** Versions and licence declarations are those in `package-lock.json`;
none is copied into the repository or served to browsers as a package, and each is
covered by the licence distribution below.

| Package | Locked version | License | Need |
| --- | --- | --- | --- |
| `vitest` | 4.1.12 | MIT | Browser-free TypeScript test runner (CI gate) |
| `@playwright/test` | 1.63.0 | Apache-2.0 | Public-journey tests run against a production build |
| `tailwindcss`, `@tailwindcss/postcss` | 4.3.3 | MIT | Build-time CSS generation |
| `js-yaml` | 4.3.3 | MIT | Read the Azure pipeline structure in the CI isolation test (AB#416). Already present in the locked ESLint tree. |

The package counts below are an older audited snapshot and are not recomputed here.

394 packages are installed in the audited Windows x64 dependency tree. Platform-specific
optional packages for other targets remain recorded in `package-lock.json` but are not
included in this installed-tree count. Licence distribution:

| License | Packages |
| --- | --- |
| MIT | 333 |
| Apache-2.0 | 23 |
| ISC | 19 |
| BSD-2-Clause | 7 |
| MPL-2.0 | 5 |
| BSD-3-Clause | 2 |
| Apache-2.0 AND LGPL-3.0-or-later | 1 |
| Python-2.0, CC-BY-4.0, CC0-1.0, 0BSD | 1 each |

No package is under a copyleft license that would reach the application source. Five
warrant a note if the distribution model changes:

| Package | License | In production tree | Why it is flagged |
| --- | --- | --- | --- |
| `sharp` (`@img/sharp-*`) | Apache-2.0 AND LGPL-3.0-or-later | Yes | LGPL obligations attach on binary redistribution. Runs server-side only; never sent to browsers |
| `caniuse-lite` | CC-BY-4.0 | Yes | CC-BY requires attribution when the data is redistributed. Build-time data, not served |
| `axe-core` | MPL-2.0 | No (dev) | File-level copyleft; dev tooling only |
| `lightningcss` | MPL-2.0 | No (build) | File-level copyleft; build tooling only |
| `@terrastruct/d2` | MPL-2.0 | No (dev) | File-level copyleft; renders documentation at author time |

## Open items

| # | Item | Status |
| --- | --- | --- |
| 1 | Vendored skill provenance (AB#207). | Pinned two actual sources; reproduced installer folder hashes and separate local adaptation hashes in [skill-provenance.json](skill-provenance.json) |
| 2 | Distribution model. | Decided: [ADR-0024](adr/0024-free-core-and-premium-boundary.md) and [ADR-0025](adr/0025-premium-source-distribution.md), accepted 2026-10-19. Reviewed below, 2026-11-03. Paid terms remain AB#49 |

## Dependency licences against the accepted distribution model — 2026-11-03

ADR-0024 keeps this repository a complete MIT Free Core. ADR-0025's paid artifact is a
versioned source ZIP of separately identified proprietary files with its own licence and
third-party notices, excluding installed dependencies and build output. **Neither route
redistributes the npm tree**, so this audit's test, "where the code ends up", still applies
as written: what reaches a visitor's browser is the shipped table, and the Studio's own
notice inventory covers a deployed Studio.

Counts from `package-lock.json` at `9fe7229`, every platform's optional package included,
so they are not comparable with the installed-tree snapshot above: 845 packages, 62 of them
outside the development tree. Those 62 are MIT 23, Apache-2.0 20, LGPL-3.0-or-later 10,
Apache-2.0 AND LGPL-3.0-or-later 3, ISC 2, Apache-2.0 AND LGPL-3.0-or-later AND MIT 1,
CC-BY-4.0 1, BSD-3-Clause 1 and 0BSD 1. The LGPL entries are all `sharp`'s `@img/*` binaries,
and CC-BY-4.0 is `caniuse-lite`; both are already flagged above and neither is served to
browsers. The lockfile records one development package with no licence field.

Conclusion: no dependency licence conflicts with the accepted model. **A paid artifact that
did bundle `node_modules` or a built `sharp` would change this**, and would need the flagged
notices. This is an engineering review, not legal advice; AB#49 owns the professional review.

## Verifying provenance of a vendored skill

The two vendored skills have immutable source commits in `skills-lock.json` and a
[provenance manifest](skill-provenance.json). The official
[version-1 consumer](https://github.com/vercel-labs/skills/blob/14cf84aa922cccc7e5b11fee5af9a01b3750fddf/src/skill-lock.ts)
and [update implementation](https://github.com/vercel-labs/skills/blob/14cf84aa922cccc7e5b11fee5af9a01b3750fddf/src/update.ts)
hash the **complete upstream folder**, concatenating sorted relative paths
(`localeCompare`) and raw file bytes without separators. Both historical lock hashes
reproduce those folders with CRLF endings. The manifest also records LF folder hashes,
immutable Git blob identities, original-import and current-adaptation LF SHA256 values.
Security's upstream auxiliary `cloud-infrastructure-security.md` contributes to that
folder hash. It was vendored in both tool directories in `b6467b8`, removed in
[`93fd397` (PR #69)](https://github.com/Alpine78/photosite-starter/commit/93fd397da35dd60cd2a34381114c11b1387305a4),
and is absent now. The manifest records its original Git blob and normalized hash
separately from currently vendored files. Absent code-review/find-skills entries are
removed; first-party tool-specific review-loop skills are not third-party vendored entries.

To verify, fetch each manifest's immutable `upstreamUrl`, normalize only CRLF to LF,
and compare its SHA256 to `normalizedOriginalSha256` and the original file at commit
`b6467b8`. Independently normalize and hash both listed local copies; they must agree
with `normalizedAdaptationSha256`. Reproduce folder hashes with **all** listed source
files and the consumer algorithm, not only SKILL.md. Do not put a local adaptation
hash in installer `computedHash`, or silently remove the upstream auxiliary file
from its hash input. Existing NOTICE, original licences and adaptation notices remain.

These skills are manually maintained adaptations. A generic installer update or
reinstall may overwrite local tailoring when source paths/hashes change; inspect and
merge source changes manually, then refresh this separate manifest. This verification
does not decide AB#42's distribution model or close AB#43's distribution obligations.

## Contributions

This project does not accept external contributions — see `README.md`. This keeps future
relicensing (AB#42) unencumbered without the overhead of a CLA.

## Default scaffold favicon (AB#43, found and fixed 2026-09-13)

**Current source, 2026-10-15 (AB#297 / #413):** the static `.ico` described below was removed. `src/app/favicon.ico/route.ts` now redirects to the settings-owned logo derivative, falling back to the existing project-authored `public/gallery/site-mark.924ff9b1d397.png`. The September replacement below is historical; no new third-party icon ships.

`src/app/favicon.ico` was still `create-next-app`'s own scaffold default: Vercel's
triangle wordmark (verified by extracting and viewing the icon's embedded 256×256
frame, not assumed from the filename). This is Vercel's own brand mark, not this
project's, and had never been noticed, replaced, or recorded in this audit — every
clone was shipping another company's logo as its own site's favicon by default, which
this project's own "keep it generic" hard rule (`AGENTS.md`) does not permit for any
identity, including one this project did not choose.

Replaced with a plain, brand-free concentric-circle lens glyph (project-authored SVG,
rendered to the four sizes the original `.ico` carried: 16/32/48/256px). It is a
placeholder, not a finished brand mark — recorded here, not silently fixed, so a
clone knows to replace it with the photographer's own icon, exactly like the demo
photographs above. No license or attribution applies; it is original work under the
project's MIT license, same as `src/`.

## Placeholder brand mark (AB#187)

`public/gallery/site-mark.924ff9b1d397.png` (384×256, transparent) is the fixture
deployment's header mark: two overlapping rings in a neutral warm grey, drawn as a
project-authored SVG and rendered to PNG with `sharp`.
`public/gallery/site-mark-dark.97d20173ed1d.png` is the same drawing in a lighter grey,
the fixture's dark-theme variant. It carries no name, initials,
studio identity, watermark, or URL, so a clone that never replaces it still ships nobody's
brand. It is deliberately 3:2 rather than square, so the header journey proves a mark
keeps its native ratio. A deployment's real mark is CMS content — a media document
referenced from site settings — and never a file in `public/`. No license or attribution
applies; it is original work under the project's MIT license.

## Original gallery boundary fixtures (AB#157)

`public/gallery/layout-panorama.*.webp` (2048×256) and
`public/gallery/layout-portrait.*.webp` (256×2048) are project-authored geometric
gradients with a thin frame, generated for aspect-ratio boundary verification.
They contain no third-party imagery, watermark, signature, branding, or URL.
They follow this repository's license and commercial-use terms; no additional
attribution or third-party license applies. Each filename includes its content
hash, and `src/lib/mock-gallery-boundaries.ts` records its true dimensions.

## Original inline-gallery boundary fixtures (AB#334)

These three project-authored neutral geometric WebP files were generated locally
with the existing `sharp` development dependency for inline-layout verification:

| File | True dimensions |
| --- | --- |
| `public/gallery/mini-thin-portrait.e0b40512718c.webp` | 1×2048 |
| `public/gallery/mini-thin-panorama.23e65e382727.webp` | 2048×1 |
| `public/gallery/mini-small.fb8f76548441.webp` | 32×24 |

They contain no third-party imagery, watermark, signature, branding, URL or
identifying metadata. Their source and author are the project itself; the project
MIT license permits commercial use, with no additional attribution or third-party
license requirement. Filenames carry their content hashes and
`src/lib/mock-mini-gallery-boundaries.ts` records the verified intrinsic dimensions.
The seven demo photographs counted above remain seven; these three technical
fixtures are separate original work, like the AB#157 boundary images.

## Synthetic legacy delivery ZIP (AB#250)

`public/gallery/legacy-fixture.09eadd90911d.zip` is a deterministic, project-authored
179-byte ZIP containing only `README.txt` with a generic fixture explanation.
It contains no photograph, customer detail, external asset or third-party code.
SHA-256: `09eadd90911ddec1dbcb81ce0b35144816804eb13097cae06bc10c0e8f29127d`.
The legacy development fixture reuses the existing coastal demo image and
project-authored geometric portrait unchanged.
The ZIP uses the repository's license and commercial-use terms; no attribution
or additional dependency applies.

## Standalone Studio (AB#254)

`studio/package.json` and `studio/package-lock.json` belong only to the optional
editor application. No Sanity SDK or Studio package is added to the public-site
dependency tree. Direct dependencies and verified package license declarations:

| Package | Pinned version | License | Need |
| --- | --- | --- | --- |
| `sanity` | 7.1.0 | MIT | Studio framework, native forms, authenticated editing and CLI |
| `@sanity/image-url` | 2.2.0 | MIT | Bounded full-frame editor thumbnails; already present transitively |
| `@sanity/locale-fi-fi` | 1.1.45 | MIT | Optional Finnish core-UI language choice (AB#255); authored content and project interface text remain separate |
| `react`, `react-dom` | 19.3.1 | MIT | Sanity's required compatible React runtime |
| `@sanity/ui` | ^4.4.16 (locked 4.4.17) | MIT | Already installed through Sanity; declared directly for the language-version dialog (AB#125) so Studio controls follow the Studio theme, including dark mode. The range deliberately matches `sanity`'s own so npm keeps one shared copy: a second copy of a different 4.4.x would collide on class names |
| `@sanity/icons` | ^5.4.1 (locked 5.4.1) | MIT | Already installed through Sanity and `@sanity/ui`; declared directly for the interface-language menu icons (AB#427). The range matches `sanity`'s own so npm keeps one shared copy. Version 5 exports each icon only from its own subpath (`@sanity/icons/Translate`) |
| `@dnd-kit/core` | 6.3.1 | MIT | Already installed through Sanity; declared directly so the Studio build aliases its drag context to a localized wrapper (AB#255, `studio/localized-dnd-context.tsx`) |
| `styled-components` | 6.7.0 | MIT | Sanity's required styling peer |
| `typescript` | 7.0.2 | Apache-2.0 | Independent Studio type check |
| `groq-js` | 2.0.0 | MIT | Development dependency: evaluates Studio GROQ query-contract tests (`studio/*.test.ts`); not part of the Studio bundle |
| `@types/node` | 24.10.9 | MIT | Studio configuration/tool types |
| `@types/react`, `@types/react-dom` | 19.2.14 / 19.2.3 | MIT | Studio component types |
| `braces` | vendored 3.0.4-photosite.1 | MIT | Existing repository security fork, reused as the transitive override |

The 2026-10-11 Linux x64 installation contained 895 installed package entries:
772 MIT, 39 ISC, 38 Apache-2.0, 13 BSD-2-Clause, 10 BSD-3-Clause,
10 BlueOak-1.0.0, 3 MPL-2.0, 2 MIT-0, 2 `(MIT OR CC0-1.0)`, and one each
CC-BY-4.0, `(MPL-2.0 OR Apache-2.0)`, Public Domain, CC0-1.0, 0BSD and
undeclared metadata. Optional packages for other platforms are not installed or
redistributed by this build. `md5-o-matic` 0.1.1 has no package license declaration,
but its shipped `LICENSE` contains the MIT text; that original text is included.
The MPL declarations belong to `@vercel/stega`, `lightningcss` and its Linux native
package; `dompurify` declares an MPL/Apache choice. The CC-BY declaration belongs
to `caniuse-lite`'s build-time browser-support data. Upstream packages are unmodified
except the already inventoried braces fork.

The 2026-10-12 AB#255 core-locale slice adds only the exact
[`@sanity/locale-fi-fi@1.1.40` release](https://registry.npmjs.org/@sanity/locale-fi-fi/-/locale-fi-fi-1.1.40.tgz).
Its peer range accepts pinned Sanity 6.18.0; the lockfile keeps every existing
package entry unchanged. The synthetic Linux build now includes 896 installed
package notices, including the package's original MIT license and artifact URL.
The before/after audit retains the same eight moderate advisories, with no new
advisory introduced; existing CLI/security limitations below remain visible.

The 2026-12-27 Sanity 7.1.0 upgrade (AB#436) installs 905 package entries on Linux x64,
down from 924: 772 MIT, 60 Apache-2.0, 36 ISC, 12 BSD-3-Clause, 7 BlueOak-1.0.0,
6 BSD-2-Clause, 3 MPL-2.0, 2 MIT-0, 2 `(MIT OR CC0-1.0)`, and one each CC-BY-4.0,
`(MPL-2.0 OR Apache-2.0)`, Public Domain, CC0-1.0 and 0BSD. No license family is new.
The MPL, CC-BY and `dompurify` notes above still name the same packages.

Every Studio build runs `scripts/write-studio-notices.mts`, including original
root LICENSE/LICENCE/NOTICE/COPYING text, exact release artifact URLs and declared
source repository URLs for the complete installed tree in
`studio/dist/THIRD-PARTY-NOTICES.txt`. This deliberately includes tools absent from
the browser bundle. The deploy command builds once, then uses `--no-build` so this
notice accompanies the published assets. Do not omit it from another hosting path.
The lockfile's immutable artifact URLs also identify the unchanged corresponding
upstream sources. The vendor fork's existing license and adaptation notice remain.

The initial Studio audit reported 17 affected package entries (9 high, 8 moderate).
Compatible overrides reuse the braces fix, move `smol-toml` 1.5.2 to 1.9.1,
`uuid` 10.0.0 to 11.1.1 and `js-yaml` 3.13.1 to 3.15.2. `@vercel/frameworks`
still calls `safeLoad`, so upgrading it to js-yaml 4+ would break that tooling API.
The resulting audit has **0 critical, 0 high and 8 moderate affected entries**;
it exits nonzero and is not a clean audit. All eight entries trace to the single
`sprintf-js` advisory [GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c):
`sanity → @sanity/cli → @vercel/frameworks → js-yaml → argparse → sprintf-js`
(with CLI build/runtime packages reporting the same inherited advisory).
Installed source inspection found argparse imported by `js-yaml/bin/js-yaml.js`,
not by its library entry used by the framework detector. This is a standalone YAML
CLI formatting path, outside the public-site dependency tree and the editor's
content request path. The formatter has no patched release in the audited range;
do not apply audit's proposed Sanity downgrade as a fix. The scheduled pipeline
audits the Studio lock independently; since AB#380 it reported this chain as
`accepted` until the 2026-11-19 review date, from a dated exception in
`scripts/npm-audit-accepted-advisories.json`, and failed after it or on any change to
the chain. That file lists no exception since AB#430.


### Pinned Studio core locale additions (AB#255)

`studio/core-locales-source.ts` retains 120 English strings from Sanity 7.1.0
for interpolation and key-coverage verification. Copyright (c) 2016–2026
Sanity.io, MIT; the complete notice is retained in
[`licenses/MIT-sanity-core-locales.txt`](../licenses/MIT-sanity-core-locales.txt).
The matching Finnish additions use the existing Studio resource-bundle API;
they add no package. AB#436 regenerated both files for Sanity 7.1.0 and
`@sanity/locale-fi-fi` 1.1.45.
