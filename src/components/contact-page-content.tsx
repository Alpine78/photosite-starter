"use client";

import type { ReactNode } from "react";
import { ContactForm } from "@/components/contact-form";
import { SentConfirmation, useSentSubmission } from "@/components/sent-confirmation";
import { OTHER_CONTACT_SUBJECT, type ContactSubjectOption } from "@/lib/contact-details";
import { formatCalendarDate } from "@/lib/date-format";
import type { BuiltInLabels } from "@/lib/deployment-config";
import type { ContactPrivacyNotice } from "@/lib/site-settings";

type Props = {
  locale: string;
  title: string;
  labels: BuiltInLabels["contact"];
  privacyNotice: ContactPrivacyNotice;
  services: readonly ContactSubjectOption[];
  initialSubject: string;
  direct: { readonly email: string; readonly phone?: string };
  /** Absent when the site publishes no services to go back to. */
  servicesHref?: string;
  languageSwitch: ReactNode;
  aside: ReactNode;
};

/** The contact page's two states: the form, or the confirmation that replaces it. */
export function ContactPageContent({
  locale,
  title,
  labels,
  privacyNotice,
  services,
  initialSubject,
  direct,
  servicesHref,
  languageSwitch,
  aside,
}: Props) {
  const { sent, headingRef, onDelivered, startNew } = useSentSubmission(title, labels.sentTitle);

  if (sent !== undefined) {
    const { details } = sent;
    const subject =
      details === undefined || details.subject === OTHER_CONTACT_SUBJECT
        ? labels.otherSubject
        : services.find((service) => service.serviceId === details.subject)?.name ?? labels.otherSubject;

    return (
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SentConfirmation
          headingRef={headingRef}
          labels={labels}
          sent={sent}
          facts={[
            { label: labels.subjectLabel, value: subject },
            ...(details?.preferredDate === undefined
              ? []
              : [{ label: labels.sentDateLabel, value: formatCalendarDate(details.preferredDate, locale) }]),
          ]}
          direct={direct}
          back={servicesHref === undefined ? undefined : { href: servicesHref, label: labels.sentBackToServices }}
          onNewMessage={startNew}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-4xl font-semibold leading-none tracking-tight outline-none sm:text-6xl"
      >
        {title}
      </h1>
      {languageSwitch}
      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <ContactForm
          labels={labels}
          privacyNotice={privacyNotice}
          services={services}
          initialSubject={initialSubject}
          onDelivered={onDelivered}
        />
        {aside}
      </div>
    </main>
  );
}
