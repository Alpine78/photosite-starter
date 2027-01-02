import { notFound } from "next/navigation";
import { Breadcrumbs, type BreadcrumbStep } from "@/components/breadcrumbs";
import { GalleryItemEnquiryContent } from "@/components/gallery-item-enquiry-content";
import type { BuiltInLabels } from "@/lib/deployment-config";
import { formatPageTitle } from "@/lib/site-settings";
import { getStaticPageData } from "@/lib/static-pages";

/**
 * The `?enquire=<itemId>` view of a gallery route (AB#60, ADR-0003 §8's
 * 2026-08-30 amendment) or a keyword gallery (ADR-0012's 2026-11-05 amendment): a
 * `noindex` form for asking about one photograph, shown instead of the grid.
 * A keyword gallery has no `contentId` and no breadcrumb trail.
 *
 * `contentId` and `locale` come from the route the visitor is on — the browser
 * only ever carries the public `itemId` and the parameter-free gallery path.
 * The privacy notice is the deployment-authored one, read here the same way the
 * `/contact` page reads it. The item is authorized on submit by `/api/enquiry`;
 * this view does not read the gallery result, so it renders for any
 * syntactically valid `itemId` and is immune to a gallery being reordered.
 *
 * The link back, and the lightbox link that led here, both use the
 * parameter-free gallery path. An enquiry begun from a named section or a
 * continuation slice therefore returns to the gallery's first page; browser
 * Back restores the exact position. This is intentional — the enquiry view is a
 * clean action state about one item, not a slice of the gallery.
 */
export async function GalleryItemEnquiry({
  locale,
  contentId,
  itemId,
  galleryTitle,
  galleryPath,
  breadcrumbs,
  labels,
}: {
  locale: string;
  contentId?: string;
  itemId: string;
  galleryTitle: string;
  galleryPath: string;
  breadcrumbs?: readonly BreadcrumbStep[];
  labels: BuiltInLabels;
}) {
  const data = await getStaticPageData("contact", locale);
  if (data === undefined) notFound();
  const { settings } = data;

  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      {breadcrumbs !== undefined && <Breadcrumbs label={labels.navigation.breadcrumb} steps={breadcrumbs} />}

      <GalleryItemEnquiryContent
        key={itemId}
        locale={locale}
        {...(contentId === undefined ? {} : { contentId })}
        itemId={itemId}
        galleryTitle={galleryTitle}
        galleryPath={galleryPath}
        labels={labels}
        sentPageTitle={formatPageTitle(settings, locale, labels.contact.sentTitle)}
        privacyNotice={settings.contact.privacyNotice}
        direct={{ email: settings.contact.email, phone: settings.contact.phone }}
      />
    </main>
  );
}
