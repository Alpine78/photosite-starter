"use client";

import Link from "next/link";
import { EnquiryForm } from "@/components/enquiry-form";
import { SentConfirmation, useSentSubmission } from "@/components/sent-confirmation";
import type { BuiltInLabels } from "@/lib/deployment-config";
import type { ContactPrivacyNotice } from "@/lib/site-settings";

/** The enquiry view's two states: the form, or the confirmation that replaces it. */
export function GalleryItemEnquiryContent({
  locale,
  contentId,
  itemId,
  galleryTitle,
  galleryPath,
  labels,
  sentPageTitle,
  privacyNotice,
  direct,
}: {
  locale: string;
  /** The curated gallery; absent for a dynamic result. */
  contentId?: string;
  itemId: string;
  galleryTitle: string;
  galleryPath: string;
  labels: BuiltInLabels;
  /** The complete document title while the confirmation shows. */
  sentPageTitle: string;
  privacyNotice: ContactPrivacyNotice;
  direct: { readonly email: string; readonly phone?: string };
}) {
  const { sent, headingRef, onDelivered, startNew } = useSentSubmission(sentPageTitle);

  if (sent !== undefined) {
    return (
      <div className="mt-6">
        <SentConfirmation
          headingRef={headingRef}
          labels={labels.contact}
          sent={sent}
          facts={[{ label: labels.contact.enquiryGalleryLabel, value: galleryTitle }]}
          direct={direct}
          back={{ href: galleryPath, label: labels.enquiry.backToGallery }}
          onNewMessage={startNew}
        />
      </div>
    );
  }

  return (
    <>
      <header className="mt-6 max-w-2xl">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-semibold tracking-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-4xl"
        >
          {labels.enquiry.pageTitle}
        </h1>
        <Link
          href={galleryPath}
          className="mt-4 inline-block text-sm underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {labels.enquiry.backToGallery}
        </Link>
      </header>

      <div className="mt-12">
        <EnquiryForm
          locale={locale}
          {...(contentId === undefined ? {} : { contentId })}
          itemId={itemId}
          galleryTitle={galleryTitle}
          labels={labels}
          privacyNotice={privacyNotice}
          onDelivered={onDelivered}
        />
      </div>
    </>
  );
}
