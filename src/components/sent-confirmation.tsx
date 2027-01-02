"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { SentSubmission } from "@/components/submission-form";
import type { BuiltInLabels } from "@/lib/deployment-config";

const linkClasses =
  "underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const buttonClasses =
  "inline-flex min-h-12 items-center justify-center rounded-full px-6 font-medium " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * A page that swaps its form for a {@link SentConfirmation} once the message is
 * delivered, shared by the contact page and the gallery-item enquiry.
 *
 * Each swap moves focus to the page heading. That announces the outcome once and
 * scrolls it into view, so the confirmation deliberately carries no live region
 * as well. What was sent stays in component memory only; it never enters the URL
 * or browser storage and is gone on leaving.
 *
 * `sentPageTitle` is the complete document title while the confirmation shows.
 */
export function useSentSubmission(sentPageTitle: string) {
  const [sent, setSent] = useState<SentSubmission>();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const changedRef = useRef(false);

  useEffect(() => {
    // Not on the first render: arriving at the page must not move focus.
    if (changedRef.current) headingRef.current?.focus();
    if (sent === undefined) return;

    const pageTitle = document.title;
    document.title = sentPageTitle;
    return () => {
      // A navigation has already set its own title by now; leave that one.
      if (document.title === sentPageTitle) document.title = pageTitle;
    };
  }, [sent, sentPageTitle]);

  function change(next: SentSubmission | undefined) {
    changedRef.current = true;
    setSent(next);
  }

  return { sent, headingRef, onDelivered: change, startNew: () => change(undefined) };
}

/** What was sent, where the reply goes, and where to go next. */
export function SentConfirmation({
  headingRef,
  labels,
  sent,
  facts,
  direct,
  back,
  onNewMessage,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  labels: BuiltInLabels["contact"];
  sent: SentSubmission;
  /** What the message was about, listed before its text. */
  facts: readonly { readonly label: string; readonly value: string }[];
  direct: { readonly email: string; readonly phone?: string };
  /** Absent when there is no page to go back to. */
  back?: { readonly href: string; readonly label: string };
  onNewMessage: () => void;
}) {
  const { message } = sent;
  // One pass, so a name that happens to contain a placeholder stays literal.
  const body = labels.sentBody.split(/(\{name\}|\{email\})/u).map((part) =>
    part === "{name}" ? message.name : part === "{email}"
      ? <strong key={part} className="font-medium text-foreground">{message.email}</strong>
      : part);

  return (
    <>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-4xl font-semibold leading-none tracking-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-6xl"
      >
        {labels.sentTitle}
      </h1>
      <p className="mt-5 max-w-2xl text-xl text-muted [overflow-wrap:anywhere]">{body}</p>

      <section aria-labelledby="sent-message" className="mt-12 max-w-4xl border-y border-border py-8">
        <h2 id="sent-message" className="text-xl font-semibold tracking-tight">
          {labels.sentMessageTitle}
        </h2>
        <dl className="mt-5 grid gap-x-6 gap-y-4 [overflow-wrap:anywhere]">
          {[...facts, { label: labels.messageLabel, value: message.message }].map(({ label, value }) => (
            <div key={label} className="grid gap-x-6 gap-y-1 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <dt className="text-muted">{label}</dt>
              <dd className="max-w-prose whitespace-pre-wrap">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-7 max-w-4xl text-muted">
        {labels.sentHelp}{" "}
        {direct.phone ? (
          <a href={`tel:${direct.phone.replace(/\s+/g, "")}`} className={`whitespace-nowrap text-foreground ${linkClasses}`}>
            {direct.phone}
          </a>
        ) : (
          <a href={`mailto:${direct.email}`} className={`text-foreground [overflow-wrap:anywhere] ${linkClasses}`}>
            {direct.email}
          </a>
        )}
      </p>

      <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {back !== undefined && (
          <Link href={back.href} className={`${buttonClasses} bg-accent text-accent-foreground transition-opacity hover:opacity-90`}>
            {back.label}
          </Link>
        )}
        <button type="button" onClick={onNewMessage} className={`${buttonClasses} border border-border-control hover:border-foreground`}>
          {labels.sentNewMessage}
        </button>
      </div>
    </>
  );
}
