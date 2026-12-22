import { notFound } from "next/navigation";
import { GalleryLightbox, GalleryLightboxTrigger } from "@/components/gallery-lightbox";
import { getRestrictedPageLocale } from "@/lib/restricted-page-locale-request";
import { RestrictedPageLanguages } from "@/components/restricted-page-languages";
import { getBuiltInLabels } from "@/lib/deployment-config";
import { formatDate, formatUtcDateTime } from "@/lib/date-format";
import { getClientGallery } from "@/lib/client-gallery-access";
import { clientGalleryImageLabel } from "@/lib/client-gallery-image-label";
import { ClientGalleryJustifiedList } from "@/components/client-gallery-justified-list";

export const dynamic = "force-dynamic";

export default async function ClientGalleryPage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const locale = await getRestrictedPageLocale();
  const gallery = await getClientGallery(handle, locale);
  if (gallery === undefined) notFound();
  const labels = getBuiltInLabels(locale);
  const notice = gallery.kind === "legacy" ? labels.legacyGallery : labels.clientGallery;
  const deadline = gallery.kind === "web" ? gallery.availableUntil : undefined;
  const [beforeDate, afterDate] = labels.clientGallery.deadline.split("{date}");
  // A delivery image without authored text is labelled by its position, never left unnamed (AB#433).
  const images = gallery.kind === "web"
    ? gallery.images.map((image, index) => image.alt ? image : { ...image, alt: clientGalleryImageLabel(labels.clientGallery.imageLabel, index + 1, gallery.images.length) })
    : gallery.images;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <RestrictedPageLanguages pathname={`/client-gallery/${handle}`} locale={locale} />
      <h1 className="mb-6 text-2xl">{gallery.title || labels.legacyGallery.title}</h1>
      {gallery.kind === "web" && gallery.galleryDate && (
        <p className="mb-4 text-sm text-muted"><time dateTime={gallery.galleryDate}>{formatDate(gallery.galleryDate, locale)}</time></p>
      )}
      {gallery.kind === "web" && gallery.description && <p className="mb-6 max-w-prose whitespace-pre-line">{gallery.description}</p>}
      {deadline && <p className="mb-6 text-sm text-muted">{beforeDate}<time dateTime={deadline}>{formatUtcDateTime(deadline, locale)}</time>{afterDate}</p>}
      <section aria-labelledby="legacy-delivery-notice" className="mb-6 space-y-2 text-sm text-muted">
        <h2 id="legacy-delivery-notice" className="font-semibold">{notice.noticeTitle}</h2>
        <p>{notice.publicAccessNotice}</p>
        <p>{notice.fileRetentionNotice}</p>
      </section>
      {gallery.zipUrl && <a href={gallery.zipUrl} download="photographs.zip" className="mb-8 inline-block underline focus-visible:outline-2 focus-visible:outline-focus" referrerPolicy="no-referrer">{labels.legacyGallery.download}</a>}
      <GalleryLightbox slides={images} labels={labels.lightbox}>
        {/* New delivery galleries sit in equal-height rows (AB#434); retained legacy galleries keep their grid. */}
        {gallery.kind === "web" ? <ClientGalleryJustifiedList images={images} /> : (
          <ul className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((image, index) => <li key={image.itemId}>
              <GalleryLightboxTrigger itemId={image.itemId} index={index} label={image.alt || `${index + 1}`}>
                {/* Full-frame web copies; ADR-0028 also permits the retained original JPEGs. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.src} alt={image.alt} width={image.width} height={image.height} className="h-auto w-full" style={{ maxWidth: image.width }} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
              </GalleryLightboxTrigger>
            </li>)}
          </ul>
        )}
      </GalleryLightbox>
    </main>
  );
}
