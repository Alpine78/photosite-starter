import { describe, expect, it, vi } from "vitest";

import {
  buildContactDeliveryAdapter,
  buildContactEmail,
  buildEnquiryEmail,
  ContactDeliveryConfigurationError,
  DELIVERY_FAILURE_STATUS,
} from "@/lib/contact-delivery";
import type { ResolvedEnquiryTarget } from "@/lib/enquiry-media";
import { getBuiltInLabels } from "@/lib/deployment-config";
import { OTHER_CONTACT_SUBJECT } from "@/lib/contact-details";

const labels = getBuiltInLabels("en-GB");

const message = {
  name: "Jane Example",
  email: "jane@example.com",
  message: "Are you available in June?\n\nWe are planning a June wedding.",
};

const resendEnvironment = {
  CONTACT_DELIVERY_ADAPTER: "resend",
  CONTACT_DELIVERY_FROM: "Studio Example <contact@studio.example>",
  CONTACT_DELIVERY_TO: "hello@studio.example",
  RESEND_API_KEY: "re_test_key",
};

describe("buildContactEmail", () => {
  const email = buildContactEmail(message, {
    siteName: "Studio Example",
    labels,
    locale: "en-GB",
  });

  it("uses the generic subject for older submissions without exposing personal fields", () => {
    expect(email.subject).toBe("New contact message");
    expect(email.subject).not.toContain(message.name);
    expect(email.subject).not.toContain(message.email);
    expect(email.subject).not.toContain("—");
  });

  it("carries the enquiry, its author, and the labels of the site's own locale", () => {
    expect(email.text).toBe(
      [
        "Name: Jane Example",
        "Email: jane@example.com",
        "",
        "Message:",
        "Are you available in June?",
        "",
        "We are planning a June wedding.",
      ].join("\n"),
    );
  });

  it("uses the resolved service and numeric preferred date while preserving the body", () => {
    const detailed = buildContactEmail(message, { siteName: "Studio Example", labels, locale: "en-GB" }, {
      details: { subject: "portraits", phone: "+358 40 1234567", preferredDate: "2028-02-29" },
      subjectName: "Portraits",
    });
    expect(detailed.subject).toBe("Portraits 29/02/2028");
    expect(detailed.text).toBe([
      "Name: Jane Example",
      "Email: jane@example.com",
      "Subject: Portraits",
      "Phone (optional): +358 40 1234567",
      "Preferred date (optional): 2028-02-29",
      "",
      "Message:",
      message.message,
    ].join("\n"));
    expect(detailed.replyTo).toBe(message.email);
    expect(detailed.subject).not.toContain(message.name);
    expect(detailed.subject).not.toContain(message.email);
    expect(detailed.subject).not.toContain("+358");
    expect(detailed.subject).not.toContain("Are you available");
  });

  it("formats the preferred date in Finnish independently of the process timezone", () => {
    vi.stubEnv("TZ", "America/Los_Angeles");
    try {
      const detailed = buildContactEmail(message, {
        siteName: "Studio Example", labels: getBuiltInLabels("fi"), locale: "fi",
      }, {
        details: { subject: "portraits", preferredDate: "2027-06-19" },
        subjectName: "Muotokuvaus",
      });
      expect(detailed.subject).toBe("Muotokuvaus 19.6.2027");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("uses the service name alone when no date was supplied", () => {
    const detailed = buildContactEmail(message, { siteName: "Studio Example", labels, locale: "en-GB" }, {
      details: { subject: "portraits" }, subjectName: "Portraits",
    });
    expect(detailed.subject).toBe("Portraits");
  });

  it("keeps the submitted Gregorian date when the locale requests another calendar", () => {
    const detailed = buildContactEmail(message, {
      siteName: "Studio Example", labels, locale: "en-GB-u-ca-buddhist",
    }, {
      details: { subject: "portraits", preferredDate: "2027-06-19" },
      subjectName: "Portraits",
    });
    expect(detailed.subject).toBe("Portraits 19/06/2027");
  });

  it("decides Other by identity, including a service whose display name is Other", () => {
    const context = { siteName: "Studio Example", labels, locale: "en-GB" };
    const other = buildContactEmail(message, context, {
      details: { subject: OTHER_CONTACT_SUBJECT, preferredDate: "2027-06-19" },
      subjectName: labels.contact.otherSubject,
    });
    expect(other.subject).toBe("New contact message 19/06/2027");
    const service = buildContactEmail(message, context, {
      details: { subject: "other-service", preferredDate: "2027-06-19" },
      subjectName: labels.contact.otherSubject,
    });
    expect(service.subject).toBe("Other 19/06/2027");
  });

  it("normalizes authored subject controls and em dashes before checking the fallback", () => {
    const context = { siteName: "Studio Example", labels, locale: "en-GB" };
    const detailed = buildContactEmail(message, context, {
      details: { subject: "portraits" },
      subjectName: "  Portraits\r\n—\u0085\u202E\u0600\u200B Studio\u2028 Session\u2029  ",
    });
    expect(detailed.subject).toBe("Portraits Studio Session");
    expect(detailed.subject).not.toMatch(/[\p{Cc}\p{Cf}\u2014]/u);
    const empty = buildContactEmail(message, context, {
      details: { subject: "portraits" }, subjectName: " —\u0600— ",
    });
    expect(empty.subject).toBe("New contact message");
  });

  it("bounds long Unicode service names while keeping the complete preferred date", () => {
    const detailed = buildContactEmail(message, { siteName: "Studio Example", labels, locale: "en-GB" }, {
      details: { subject: "portraits", preferredDate: "2027-06-19" },
      subjectName: "📷".repeat(300),
    });
    expect([...detailed.subject]).toHaveLength(160);
    expect(detailed.subject).toMatch(/^📷+ 19\/06\/2027$/u);
  });

  it("replies to the visitor rather than to the site", () => {
    expect(email.replyTo).toBe(message.email);
  });

  it("labels the email in the deployment's own locale", () => {
    const finnish = buildContactEmail(message, {
      siteName: "Studio Example",
      labels: getBuiltInLabels("fi"),
      locale: "fi",
    });

    expect(finnish.subject).toBe("Uusi yhteydenotto");
    expect(finnish.text).toContain("Nimi: Jane Example");
  });
});

describe("buildEnquiryEmail", () => {
  const curatedTarget: ResolvedEnquiryTarget = {
    kind: "curated",
    mediaId: "coastal-landscape",
    placementId: "selected-work-coastal-landscape",
    contentId: "content-selected-work",
    sectionId: "leads",
    archiveLocator: "/Volumes/Archive/2019/coast/DSCF1042.RAF",
    caption: "Quiet coast",
    credit: "Placeholder credit",
  };

  it("keeps the subject free of visitor text and carries the project-minted mediaId", () => {
    const email = buildEnquiryEmail(message, curatedTarget, {
      siteName: "Studio Example",
      labels,
    });
    expect(email.subject).toBe(
      "Gallery enquiry: coastal-landscape — Studio Example",
    );
    expect(email.subject).not.toContain(message.name);
    expect(email.subject).not.toContain(message.email);
    expect(email.replyTo).toBe(message.email);
  });

  it("puts the resolved item context and the private archive locator in the body", () => {
    const email = buildEnquiryEmail(message, curatedTarget, {
      siteName: "Studio Example",
      labels,
    });
    expect(email.text).toBe(
      [
        "Name: Jane Example",
        "Email: jane@example.com",
        "",
        "Photograph: coastal-landscape",
        "Caption: Quiet coast",
        "Credit: Placeholder credit",
        "Gallery: content-selected-work / leads",
        "Placement: selected-work-coastal-landscape",
        "Archive location: /Volumes/Archive/2019/coast/DSCF1042.RAF",
        "",
        "Message:",
        message.message,
      ].join("\n"),
    );
  });

  it("names the occurrence so a repeated photograph's two enquiries differ", () => {
    const first = buildEnquiryEmail(
      message,
      { ...curatedTarget, placementId: "selected-work-lead-a" },
      { siteName: "Studio Example", labels },
    );
    const second = buildEnquiryEmail(
      message,
      { ...curatedTarget, placementId: "selected-work-lead-b" },
      { siteName: "Studio Example", labels },
    );
    expect(first.text).toContain("Placement: selected-work-lead-a");
    expect(second.text).toContain("Placement: selected-work-lead-b");
    expect(first.text).not.toBe(second.text);
  });

  it("omits the archive line when the target recorded none", () => {
    const { archiveLocator: _drop, ...withoutLocator } = curatedTarget;
    void _drop;
    const email = buildEnquiryEmail(message, withoutLocator, {
      siteName: "Studio Example",
      labels,
    });
    expect(email.text).not.toContain("Archive location");
  });

  it("omits the gallery line for a dynamic target and carries no placement", () => {
    const dynamicTarget: ResolvedEnquiryTarget = {
      kind: "dynamic",
      mediaId: "forest-stream",
      caption: "Forest stream",
    };
    const email = buildEnquiryEmail(message, dynamicTarget, {
      siteName: "Studio Example",
      labels,
    });
    expect(email.text).not.toContain("Gallery:");
    expect(email.text).not.toContain("Placement:");
    expect(email.text).toContain("Photograph: forest-stream");
  });
});

describe("buildEnquiryEmail — capture-sequence gallery (ADR-0022 §5)", () => {
  it("names the gallery and photograph but no placement, because there is none", () => {
    const target: ResolvedEnquiryTarget = {
      kind: "curated",
      mediaId: "rally-photo-0327",
      contentId: "rally-example-2024",
      sectionId: "ss2",
    };
    const email = buildEnquiryEmail(message, target, {
      siteName: "Studio Example",
      labels,
    });
    expect(email.text).toContain("Photograph: rally-photo-0327");
    expect(email.text).toContain("Gallery: rally-example-2024 / ss2");
    expect(email.text).not.toContain("Placement:");
  });
});

describe("DELIVERY_FAILURE_STATUS", () => {
  it("maps a spent quota to 502, not 503, because a retry cannot help", () => {
    expect(DELIVERY_FAILURE_STATUS["provider-quota-exceeded"]).toBe(502);
    expect(DELIVERY_FAILURE_STATUS["provider-unavailable"]).toBe(503);
    expect(DELIVERY_FAILURE_STATUS.timeout).toBe(503);
    expect(DELIVERY_FAILURE_STATUS.configuration).toBe(500);
  });
});

describe("buildContactDeliveryAdapter", () => {
  it("builds the sink adapter, which accepts a message and sends nothing", async () => {
    const adapter = buildContactDeliveryAdapter({
      CONTACT_DELIVERY_ADAPTER: "sink",
      SITE_DEPLOYMENT_STAGE: "development",
    });

    expect(adapter.name).toBe("sink");
    await expect(
      adapter.deliver({
        subject: "s",
        text: "t",
        replyTo: "jane@example.com",
        idempotencyKey: "key",
      }),
    ).resolves.toEqual({ status: "delivered" });
  });

  it("builds the configured provider adapter", () => {
    expect(buildContactDeliveryAdapter(resendEnvironment).name).toBe("resend");
  });

  it("refuses a provider key mirrored under a NEXT_PUBLIC_ name (AB#420)", () => {
    expect(() =>
      buildContactDeliveryAdapter({ ...resendEnvironment, NEXT_PUBLIC_RESEND_API_KEY: "re_leaked" }),
    ).toThrow(/NEXT_PUBLIC_RESEND_API_KEY/);
  });

  it("refuses a ceiling credential mirrored under a NEXT_PUBLIC_ name (AB#419)", () => {
    expect(() =>
      buildContactDeliveryAdapter({ ...resendEnvironment, NEXT_PUBLIC_SANITY_EMAIL_CEILING_TOKEN: "leaked" }),
    ).toThrow(/NEXT_PUBLIC_SANITY_EMAIL_CEILING_TOKEN/);
  });

  it("puts the daily ceiling in front of the provider adapter (AB#419)", async () => {
    const send = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ id: "email-id" }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-26T12:00:00.000Z"));
    try {
      const adapter = buildContactDeliveryAdapter(resendEnvironment);
      const outcomes = [];
      for (let i = 0; i < 21; i += 1) {
        outcomes.push(await adapter.deliver({ subject: "s", text: "t", replyTo: "jane@example.com", idempotencyKey: `k${i}` }));
      }
      expect(send).toHaveBeenCalledTimes(20);
      expect(outcomes.at(-1)).toEqual({ status: "failed", errorClass: "send-ceiling-reached", retryable: false });
    } finally {
      vi.restoreAllMocks();
    }
  });

  it.each(["development", "preview"])(
    "allows the sink adapter in a %s deployment",
    (stage) => {
      expect(
        buildContactDeliveryAdapter({
          CONTACT_DELIVERY_ADAPTER: "sink",
          SITE_DEPLOYMENT_STAGE: stage,
        }).name,
      ).toBe("sink");
    },
  );

  it("refuses the sink adapter in a production deployment", () => {
    expect(() =>
      buildContactDeliveryAdapter({
        CONTACT_DELIVERY_ADAPTER: "sink",
        SITE_DEPLOYMENT_STAGE: "production",
      }),
    ).toThrow(/must not run in a production deployment/);
  });

  it("treats an undeclared stage as production, so the guard fails closed", () => {
    expect(() =>
      buildContactDeliveryAdapter({ CONTACT_DELIVERY_ADAPTER: "sink" }),
    ).toThrow(ContactDeliveryConfigurationError);
  });

  it("refuses a stage it does not recognize rather than guessing", () => {
    expect(() =>
      buildContactDeliveryAdapter({
        CONTACT_DELIVERY_ADAPTER: "sink",
        SITE_DEPLOYMENT_STAGE: "staging",
      }),
    ).toThrow(/SITE_DEPLOYMENT_STAGE/);
  });

  it("builds the provider adapter in production, which is the point", () => {
    expect(
      buildContactDeliveryAdapter({
        ...resendEnvironment,
        SITE_DEPLOYMENT_STAGE: "production",
      }).name,
    ).toBe("resend");
  });

  it("refuses an unset adapter rather than choosing one", () => {
    expect(() => buildContactDeliveryAdapter({})).toThrow(
      ContactDeliveryConfigurationError,
    );
  });

  it("refuses an adapter name it does not implement", () => {
    expect(() =>
      buildContactDeliveryAdapter({ CONTACT_DELIVERY_ADAPTER: "smtp" }),
    ).toThrow(/expected "resend" or "sink"/);
  });

  it.each(["CONTACT_DELIVERY_FROM", "CONTACT_DELIVERY_TO", "RESEND_API_KEY"])(
    "refuses to build a provider adapter without %s",
    (settingName) => {
      const environment = { ...resendEnvironment, [settingName]: "" };

      expect(() => buildContactDeliveryAdapter(environment)).toThrow(
        new RegExp(settingName),
      );
    },
  );
});
