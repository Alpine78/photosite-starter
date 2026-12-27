/**
 * How a validated contact message becomes a delivered email, and where the
 * provider that delivers it plugs in.
 *
 * The adapter boundary is the point of the module. ADR-0004 §5 makes the
 * delivery account, the recipient mailbox, and their retention controls
 * customer-owned: every clone runs its own, and no shared cross-customer
 * credential exists. A deployment therefore names its adapter and its
 * addresses in configuration, and replacing the provider is one file plus
 * three settings rather than a change to the endpoint.
 *
 * Nothing here is importable from a client component, and nothing here is read
 * at module load: the credentials live behind `getContactDeliveryAdapter`,
 * which the POST handler alone calls. A missing setting fails that call with a
 * `configuration` error class rather than breaking the build or the page, so a
 * developer with no delivery account still gets a working contact page and a
 * clear failure at the moment delivery is attempted.
 */

import type { BuiltInLabels } from "@/lib/deployment-config";
import {
  readDeploymentStage,
  type DeploymentStage,
} from "@/lib/deployment-stage";
import { normalizeContactField, type ContactMessage } from "@/lib/contact-message";
import { OTHER_CONTACT_SUBJECT, type ContactDetails } from "@/lib/contact-details";
import type { ResolvedEnquiryTarget } from "@/lib/enquiry-media";
import { createResendDeliveryAdapter } from "@/lib/contact-delivery-resend";
import { createSinkDeliveryAdapter } from "@/lib/contact-delivery-sink";
import {
  buildEmailCeilingStore,
  createEmailCeiling,
  withEmailCeiling,
} from "@/lib/email-send-ceiling";

const contactSettingNames = {
  adapter: "CONTACT_DELIVERY_ADAPTER",
  from: "CONTACT_DELIVERY_FROM",
  to: "CONTACT_DELIVERY_TO",
  resendApiKey: "RESEND_API_KEY",
  ceilingToken: "SANITY_EMAIL_CEILING_TOKEN",
} as const;

/**
 * Bound on one outbound delivery attempt. It exists so a slow provider becomes
 * a fast, retryable failure the visitor is told about, instead of a request
 * that hangs until the platform kills the function and the visitor sees
 * nothing.
 */
export const CONTACT_DELIVERY_TIMEOUT_MS = 10_000;

/**
 * Why a delivery attempt did not succeed, at the granularity an operational
 * log may record. Each value is a class of failure, never a provider message:
 * ADR-0004 §5 keeps contact fields, provider bodies, and authorization values
 * out of application-emitted logs, and a provider's error text is not
 * guaranteed to be free of the request it describes.
 */
export type ContactDeliveryErrorClass =
  | "configuration"
  /** The request itself was refused: bad sender domain, malformed address. */
  | "provider-rejected"
  /**
   * The account's sending allowance is spent. Separate from a rejection
   * because it is the site owner's billing problem rather than a problem with
   * the message, and separate from a transient outage because waiting a moment
   * does not fix it — the allowance resets on the provider's own schedule.
   */
  | "provider-quota-exceeded"
  /** This application's own daily ceiling is spent; the provider was not called. */
  | "send-ceiling-reached"
  /** The shared counter was contended or rate-limited; the provider was not called. */
  | "send-ceiling-busy"
  | "provider-unavailable"
  | "timeout";

export type ContactDeliveryOutcome =
  | { readonly status: "delivered" }
  | {
      readonly status: "failed";
      readonly errorClass: ContactDeliveryErrorClass;
      /** Whether submitting the same message again could succeed. */
      readonly retryable: boolean;
    };

/**
 * HTTP status for a delivery attempt that was made and did not succeed. Kept
 * beside the error classes it maps, and shared by the contact and
 * gallery-enquiry endpoints so they answer a provider failure identically.
 * `provider-quota-exceeded` is 502 rather than 503: the allowance resets on the
 * provider's own schedule, so presenting it as a momentary unavailability would
 * invite a retry that cannot succeed. `send-ceiling-reached` follows it for the
 * same reason.
 */
export const DELIVERY_FAILURE_STATUS: Record<ContactDeliveryErrorClass, number> = {
  configuration: 500,
  "provider-rejected": 502,
  "provider-quota-exceeded": 502,
  "send-ceiling-reached": 502,
  "send-ceiling-busy": 503,
  "provider-unavailable": 503,
  timeout: 503,
};

export type ContactDeliveryRequest = {
  readonly subject: string;
  /** Plain text only. The MVP sends no HTML part and no attachments. */
  readonly text: string;
  /** The visitor's address, so a reply goes to them rather than to the site. */
  readonly replyTo: string;
  /**
   * Stable across retries of one submission and unique per new one, so a
   * provider that supports idempotent sends delivers a retried message once.
   */
  readonly idempotencyKey: string;
};

export type ContactDeliveryAdapter = {
  /** Names the delivery path in operational events. Never a credential. */
  readonly name: string;
  deliver(request: ContactDeliveryRequest): Promise<ContactDeliveryOutcome>;
};

/**
 * Composes the email the site owner receives.
 *
 * The subject uses the server-resolved published service name and, if supplied,
 * the validated preferred date. Other and older submissions use the generic
 * contact label. Visitor names, addresses, phone numbers and messages stay in
 * the body; `Reply-To` is still the visitor's address.
 *
 * Labels come from the deployment's default locale because the recipient is
 * the site owner, not the visitor — the enquiry itself stays in whatever
 * language it was written in.
 */
export function buildContactEmail(
  message: ContactMessage,
  { labels, locale }: { siteName: string; labels: BuiltInLabels; locale: string },
  extra?: { readonly details: ContactDetails; readonly subjectName: string },
): Omit<ContactDeliveryRequest, "idempotencyKey"> {
  const { contact } = labels;
  const title = contactSubjectText(
    extra !== undefined && extra.details.subject !== OTHER_CONTACT_SUBJECT
      ? extra.subjectName
      : contact.emailSubject,
  ) || contactSubjectText(contact.emailSubject);
  const preferredDate = extra?.details.preferredDate;
  const date = preferredDate === undefined ? "" : contactSubjectText(
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      calendar: "gregory",
      timeZone: "UTC",
    }).format(new Date(`${preferredDate}T00:00:00Z`)),
  );
  const suffix = date ? ` ${date}` : "";
  // Keep the full scheduling date and bound authored titles without splitting
  // a Unicode code point. This is a project limit, not a provider header limit.
  const boundedTitle = [...title].slice(0, 160 - [...suffix].length).join("").trimEnd();

  return {
    subject: `${boundedTitle}${suffix}`,
    text: [
      `${contact.nameLabel}: ${message.name}`,
      `${contact.emailLabel}: ${message.email}`,
      ...(extra === undefined ? [] : [
        `${contact.subjectLabel}: ${extra.subjectName}`,
        ...(extra.details.phone ? [`${contact.phoneLabel}: ${extra.details.phone}`] : []),
        ...(extra.details.preferredDate ? [`${contact.preferredDateLabel}: ${extra.details.preferredDate}`] : []),
      ]),
      "",
      `${contact.messageLabel}:`,
      message.message,
    ].join("\n"),
    replyTo: message.email,
  };
}

/** A mail subject is one visible line, including when the CMS title is malformed. */
function contactSubjectText(value: string): string {
  return normalizeContactField(
    value.replace(/\u2014/gu, " ").replace(/\p{Cf}/gu, ""),
    false,
  );
}

/**
 * Composes the email the site owner receives for a gallery-item enquiry
 * (AB#60). Same rules as {@link buildContactEmail} — no visitor text in the
 * subject, `Reply-To` is the enquirer, labels are the deployment's own — plus
 * the resolved item context the owner needs to answer:
 *
 * - the stable `mediaId`, and the caption/credit already resolved for it;
 * - for a curated enquiry, the gallery `contentId` (and section, if any);
 * - **`archiveLocator`**, the private-dataset locator that leads to the master.
 *   This is the one field that must never appear anywhere a visitor or a log
 *   can see it (ADR-0002 §1); the enquiry endpoint keeps it out of every
 *   response and every operational-log line, and it reaches here only because
 *   this text is delivered solely to the owner's own mailbox.
 *
 * The `mediaId` may appear in the subject: it is a project-minted public
 * identifier the adapters already validated, not anything the visitor wrote.
 */
export function buildEnquiryEmail(
  message: ContactMessage,
  target: ResolvedEnquiryTarget,
  { siteName, labels }: { siteName: string; labels: BuiltInLabels },
): Omit<ContactDeliveryRequest, "idempotencyKey"> {
  const { contact } = labels;

  const contextLines: string[] = [
    `${contact.enquiryItemLabel}: ${target.mediaId}`,
  ];
  if (target.caption !== undefined) {
    contextLines.push(`${contact.enquiryCaptionLabel}: ${target.caption}`);
  }
  if (target.credit !== undefined) {
    contextLines.push(`${contact.enquiryCreditLabel}: ${target.credit}`);
  }
  if (target.kind === "curated") {
    const gallery =
      target.sectionId === undefined
        ? target.contentId
        : `${target.contentId} / ${target.sectionId}`;
    contextLines.push(`${contact.enquiryGalleryLabel}: ${gallery}`);
    // The occurrence, not just the photograph: the same image may be placed in
    // one gallery twice, and the visitor asked about one of them (ADR-0002 §2).
    // A capture-sequence gallery has no placements — its occurrence is the
    // photograph already named above (ADR-0022 §5).
    if (target.placementId !== undefined) {
      contextLines.push(
        `${contact.enquiryPlacementLabel}: ${target.placementId}`,
      );
    }
  }
  if (target.archiveLocator !== undefined) {
    contextLines.push(
      `${contact.enquiryArchiveLabel}: ${target.archiveLocator}`,
    );
  }

  return {
    subject: `${contact.enquirySubject}: ${target.mediaId} — ${siteName}`,
    text: [
      `${contact.nameLabel}: ${message.name}`,
      `${contact.emailLabel}: ${message.email}`,
      "",
      ...contextLines,
      "",
      `${contact.messageLabel}:`,
      message.message,
    ].join("\n"),
    replyTo: message.email,
  };
}

type ContactEnvironment = Record<string, string | undefined>;

/** Raised when a deployment's delivery settings are missing or unusable. */
export class ContactDeliveryConfigurationError extends Error {
  constructor(message: string) {
    super(`[contact-delivery] ${message}`);
    this.name = "ContactDeliveryConfigurationError";
  }
}

function requireSetting(
  environment: ContactEnvironment,
  settingName: string,
): string {
  const value = environment[settingName]?.trim();
  if (!value) {
    throw new ContactDeliveryConfigurationError(
      `Missing required deployment setting: ${settingName}`,
    );
  }
  return value;
}

/**
 * Builds the adapter a deployment configured.
 *
 * The adapter is named explicitly and has no default. A default of `sink`
 * would let a production deployment silently discard enquiries; a default of
 * `resend` would make every developer machine fail on a missing credential.
 * Neither is a better outcome than the first attempted delivery reporting
 * which setting it needs without claiming success.
 */
export function buildContactDeliveryAdapter(
  environment: ContactEnvironment,
): ContactDeliveryAdapter {
  const adapter = requireSetting(environment, contactSettingNames.adapter);
  const stage: DeploymentStage = readDeploymentStage(environment);

  switch (adapter) {
    case "sink":
      // Fail closed before the adapter can accept anything: a production
      // deployment configured this way is a misconfiguration, not a mode.
      if (stage === "production") {
        throw new ContactDeliveryConfigurationError(
          `Invalid ${contactSettingNames.adapter}: the "sink" adapter accepts a message and sends nothing, so it must not run in a production deployment. Configure a delivery provider, or declare ${"SITE_DEPLOYMENT_STAGE"} as development or preview.`,
        );
      }
      return createSinkDeliveryAdapter();
    case "resend":
      // Refused rather than ignored, as every other secret is: a NEXT_PUBLIC_
      // value is compiled into the browser bundle (AB#420).
      for (const name of [contactSettingNames.resendApiKey, contactSettingNames.ceilingToken]) {
        if (environment[`NEXT_PUBLIC_${name}`] !== undefined) {
          throw new ContactDeliveryConfigurationError(
            `Invalid NEXT_PUBLIC_${name}: a server credential must never be set under a NEXT_PUBLIC_ name. Remove it and set ${name} instead.`,
          );
        }
      }
      // Both visitor-facing endpoints deliver through this adapter, so the
      // ceiling is one count for the two of them. The sink sends nothing and
      // has no quota to protect.
      return withEmailCeiling(
        createResendDeliveryAdapter({
          apiKey: requireSetting(environment, contactSettingNames.resendApiKey),
          from: requireSetting(environment, contactSettingNames.from),
          to: requireSetting(environment, contactSettingNames.to),
        }),
        createEmailCeiling({ store: buildEmailCeilingStore(environment) }),
      );
    default:
      throw new ContactDeliveryConfigurationError(
        `Invalid ${contactSettingNames.adapter}: expected "resend" or "sink", received "${adapter}"`,
      );
  }
}

let cachedAdapter: ContactDeliveryAdapter | undefined;

/**
 * The configured adapter, built once per runtime instance. Caching the adapter
 * caches no request state, so it holds nothing an instance would have to share
 * with another one (ADR-0004 §2).
 */
export function getContactDeliveryAdapter(): ContactDeliveryAdapter {
  cachedAdapter ??= buildContactDeliveryAdapter(process.env);
  return cachedAdapter;
}
