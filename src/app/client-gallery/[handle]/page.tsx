import Link from "next/link";
import { notFound } from "next/navigation";
import { GalleryLightbox, GalleryLightboxTrigger } from "@/components/gallery-lightbox";
import { getRestrictedPageLocale } from "@/lib/restricted-page-locale-request";
import { RestrictedPageLanguages } from "@/components/restricted-page-languages";
import { getBuiltInLabels, getDeploymentConfig, type BuiltInLabels } from "@/lib/deployment-config";
import { formatDate, formatInstantInZone } from "@/lib/date-format";
import { getClientGallery } from "@/lib/client-gallery-access";
import { clientGalleryImageLabel } from "@/lib/client-gallery-image-label";
import { fillClientGalleryLabel, formatDownloadSize, mailtoHref, pluralClientGalleryLabel, splitClientGalleryLabel } from "@/lib/client-gallery-labels";
import type { ClientGalleryView } from "@/lib/client-gallery-types";
import { getSiteSettings, type SiteSettings } from "@/lib/site-settings";
import { getContentTrees } from "@/lib/content";
import { listStoryRootVersions } from "@/lib/content-routes";
import { buildServicePath } from "@/lib/locale-routes";
import { ClientGalleryJustifiedList } from "@/components/client-gallery-justified-list";
import { ClientGalleryDetailsLink } from "@/components/client-gallery-details-link";
import { MediaFigure } from "@/components/media-figure";

export const dynamic = "force-dynamic";

const PHOTOGRAPHER_ID = "photographer";
const SHARING_ID = "gallery-sharing";
const PRIMARY_BUTTON = "inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const SECONDARY_BUTTON = "inline-flex min-h-11 items-center rounded-full border border-border-control px-6 text-sm font-medium transition-colors hover:border-border-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const TEXT_LINK = "rounded-sm underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

type WebGallery = Extract<ClientGalleryView, { kind: "web" }>;

/**
 * If localized settings are unavailable, only the removal address can use the default
 * settings. A failed story tree read only drops the stories link.
 */
async function readPhotographer(locale: string): Promise<{ settings?: SiteSettings; storiesHref?: string; removalEmail: string } | undefined> {
  const storiesRead = (async () => {
    const trees = await getContentTrees();
    return listStoryRootVersions(getDeploymentConfig().localeRoutes, trees).find((version) => version.locale === locale)?.path;
  })().catch(() => undefined);
  try {
    const settings = await getSiteSettings(locale);
    return { settings, storiesHref: await storiesRead, removalEmail: settings.contact.email };
  } catch {
    console.error("[client-gallery] photographer details unavailable");
    try {
      return { removalEmail: (await getSiteSettings()).contact.email };
    } catch {
      return undefined;
    }
  }
}

/** The source's own rule: a gallery is open while now < deadline. A request-time check, never cached. */
function hasClosed(deadline: string): boolean {
  return !(Date.now() < Date.parse(deadline));
}

/**
 * Local date and minute in the deployment's zone, with no zone label (owner decision,
 * AB#435). Only the unconfigured `UTC` default says so, so it is not read as local time.
 */
function Deadline({ iso, locale }: { iso: string; locale: string }) {
  const { timeZone } = getDeploymentConfig();
  return <time dateTime={iso}>{formatInstantInZone(iso, locale, timeZone)}{timeZone === "UTC" ? " (UTC)" : ""}</time>;
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" />
    </svg>
  );
}

export default async function ClientGalleryPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const locale = await getRestrictedPageLocale();
  // Read alongside the gallery, so the optional copy adds as little wait as it can.
  const photographerRead = readPhotographer(locale);
  const gallery = await getClientGallery(handle, locale);
  if (gallery === undefined) notFound();
  const labels = getBuiltInLabels(locale);
  const pathname = `/client-gallery/${handle}`;
  if (gallery.kind === "legacy") return <LegacyGallery gallery={gallery} labels={labels} locale={locale} pathname={pathname} />;
  const photographer = await photographerRead;
  // Optional copy must not extend the page past its cutoff.
  if (gallery.availableUntil !== undefined && hasClosed(gallery.availableUntil)) notFound();
  return <DeliveryGallery gallery={gallery} labels={labels} locale={locale} pathname={pathname} photographer={photographer} />;
}

/** A delivery gallery in the public site chrome (AB#435). */
function DeliveryGallery({ gallery, labels, locale, pathname, photographer }: {
  gallery: WebGallery;
  labels: BuiltInLabels;
  locale: string;
  pathname: string;
  photographer: Awaited<ReturnType<typeof readPhotographer>>;
}) {
  const copy = labels.clientGallery;
  const count = gallery.images.length;
  // A delivery image without authored text is labelled by its position, never left unnamed (AB#433).
  const images = gallery.images.map((image, index) => image.alt ? image : { ...image, alt: clientGalleryImageLabel(copy.imageLabel, index + 1, count) });
  const name = photographer?.settings?.photographerName;
  const email = photographer?.removalEmail;
  const portrait = photographer?.settings?.contact.portrait;
  const deadline = gallery.availableUntil;
  const zipContents = pluralClientGalleryLabel(copy.zipContents, count, locale);
  // The package's verified size, in MB or GB as its size calls for (owner request, AB#435).
  const zipCaption = gallery.zipBytes === undefined ? zipContents
    : fillClientGalleryLabel(copy.zipCaption, { contents: zipContents, size: formatDownloadSize(gallery.zipBytes, locale) });
  const [bylineBefore, bylineAfter] = splitClientGalleryLabel(copy.photographedBy, "name");
  const [untilBefore, untilAfter] = splitClientGalleryLabel(gallery.zipUrl ? copy.availableUntil : copy.viewableUntil, "date");
  const [closesBefore, closesAfter] = splitClientGalleryLabel(copy.sharing.closes, "date");
  const [removalBefore, removalAfter] = splitClientGalleryLabel(copy.sharing.removal, "email");
  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      {/* Inside the chrome the header's menu carries these links; this switch is its scriptless fallback. */}
      <RestrictedPageLanguages pathname={pathname} locale={locale} inSiteMenu />
      <header className="flex flex-col gap-8 pt-8 sm:pt-12 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">{copy.eyebrow}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">{gallery.title || labels.legacyGallery.title}</h1>
          {name && <p className="mt-4 text-lg text-body">{bylineBefore}<a href={`#${PHOTOGRAPHER_ID}`} className={TEXT_LINK}>{name}</a>{bylineAfter}</p>}
          {gallery.galleryDate && <p className="mt-2 text-sm text-muted"><time dateTime={gallery.galleryDate}>{formatDate(gallery.galleryDate, locale)}</time></p>}
          {gallery.description && <p className="mt-4 max-w-prose whitespace-pre-line text-body">{gallery.description}</p>}
        </div>
        {gallery.zipUrl && (
          <div className="flex shrink-0 flex-col items-stretch gap-2 md:items-end">
            <a href={gallery.zipUrl} download="photographs.zip" referrerPolicy="no-referrer" className={`${PRIMARY_BUTTON} justify-center`}>
              <DownloadIcon />
              {copy.download}
            </a>
            {/* Owner decision (AB#435): the package always holds every photograph on the page. */}
            <p className="text-sm text-muted">{zipCaption}</p>
          </div>
        )}
      </header>
      <div className="mt-8 flex flex-col gap-2 border-t border-border pt-4 text-[0.9375rem] text-muted sm:flex-row sm:flex-wrap sm:justify-between sm:gap-x-8">
        <p>
          {deadline ? <>{untilBefore}<Deadline iso={deadline} locale={locale} />{untilAfter}</> : pluralClientGalleryLabel(copy.photoCount, count, locale)}
        </p>
        <p>{copy.linkAccess} <ClientGalleryDetailsLink detailsId={SHARING_ID}>{copy.readMore}</ClientGalleryDetailsLink></p>
      </div>
      {/* Edge to edge on a phone; the rows never crop or stretch a photograph (AB#434). */}
      <div className="-mx-4 mt-8 sm:mx-0">
        <GalleryLightbox slides={images} labels={labels.lightbox}>
          <ClientGalleryJustifiedList images={images} />
        </GalleryLightbox>
      </div>
      {photographer?.settings && name && (
        <section id={PHOTOGRAPHER_ID} aria-labelledby={`${PHOTOGRAPHER_ID}-heading`} className="mt-16 flex scroll-mt-24 flex-col gap-8 border-t border-border pt-12 sm:flex-row sm:items-center">
          {/* Never wider than the portrait's own pixels. */}
          {portrait && <div className="w-[150px] shrink-0 sm:w-[240px]" style={{ maxWidth: portrait.rendition.width }}>
            <MediaFigure image={portrait} sizes="(min-width: 640px) 240px, 150px" />
          </div>}
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">{copy.photographer.eyebrow}</p>
            <h2 id={`${PHOTOGRAPHER_ID}-heading`} className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{fillClientGalleryLabel(copy.photographer.heading, { name })}</h2>
            {photographer.settings.tagline && <p className="mt-4 max-w-2xl text-base leading-relaxed text-body sm:text-lg">{photographer.settings.tagline}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={buildServicePath(getDeploymentConfig().localeRoutes, locale)} className={PRIMARY_BUTTON}>{copy.photographer.services}</Link>
              {photographer.storiesHref && <Link href={photographer.storiesHref} className={SECONDARY_BUTTON}>{copy.photographer.stories}</Link>}
            </div>
          </div>
        </section>
      )}
      <details id={SHARING_ID} className="mt-12 scroll-mt-24 border-t border-border pt-6">
        <summary className="cursor-pointer rounded-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          <h2 className="inline text-base">{copy.sharing.title}</h2>
        </summary>
        <dl className="mt-6 grid gap-6 text-[0.9375rem] sm:grid-cols-2">
          <div>
            <dt className="font-semibold">{copy.sharing.whoTitle}</dt>
            <dd className="mt-1 leading-relaxed text-muted">{copy.sharing.who}</dd>
          </div>
          <div>
            <dt className="font-semibold">{copy.sharing.downloadTitle}</dt>
            <dd className="mt-1 leading-relaxed text-muted">{gallery.zipUrl ? copy.sharing.downloadWithZip : copy.sharing.downloadWebOnly}</dd>
          </div>
          <div>
            <dt className="font-semibold">{copy.sharing.closesTitle}</dt>
            <dd className="mt-1 leading-relaxed text-muted">
              {deadline ? <>{closesBefore}<Deadline iso={deadline} locale={locale} />{closesAfter}</> : copy.sharing.closesIndefinite}
            </dd>
          </div>
          {email && (
            <div>
              <dt className="font-semibold">{copy.sharing.removalTitle}</dt>
              <dd className="mt-1 leading-relaxed text-muted [overflow-wrap:anywhere]">{removalBefore}<a href={mailtoHref(email)} className={TEXT_LINK}>{email}</a>{removalAfter}</dd>
            </div>
          )}
        </dl>
      </details>
    </main>
  );
}

/** A retained migration gallery (ADR-0028) keeps its own notices and grid. */
function LegacyGallery({ gallery, labels, locale, pathname }: {
  gallery: Extract<ClientGalleryView, { kind: "legacy" }>;
  labels: BuiltInLabels;
  locale: string;
  pathname: string;
}) {
  const notice = labels.legacyGallery;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <RestrictedPageLanguages pathname={pathname} locale={locale} inSiteMenu />
      <h1 className="mb-6 text-2xl">{gallery.title || notice.title}</h1>
      <section aria-labelledby="legacy-delivery-notice" className="mb-6 space-y-2 text-sm text-muted">
        <h2 id="legacy-delivery-notice" className="font-semibold">{notice.noticeTitle}</h2>
        <p>{notice.publicAccessNotice}</p>
        <p>{notice.fileRetentionNotice}</p>
      </section>
      {gallery.zipUrl && <a href={gallery.zipUrl} download="photographs.zip" className="mb-8 inline-block underline focus-visible:outline-2 focus-visible:outline-focus" referrerPolicy="no-referrer">{notice.download}</a>}
      <GalleryLightbox slides={gallery.images} labels={labels.lightbox}>
        <ul className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.images.map((image, index) => <li key={image.itemId}>
            <GalleryLightboxTrigger itemId={image.itemId} index={index} label={image.alt || `${index + 1}`}>
              {/* Full-frame web copies; ADR-0028 also permits the retained original JPEGs. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.src} alt={image.alt} width={image.width} height={image.height} className="h-auto w-full" style={{ maxWidth: image.width }} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
            </GalleryLightboxTrigger>
          </li>)}
        </ul>
      </GalleryLightbox>
    </main>
  );
}
