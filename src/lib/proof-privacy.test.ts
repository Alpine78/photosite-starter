import { describe, expect, it } from "vitest";
import { getBuiltInLabels } from "@/lib/deployment-config";
import { proofPrivacyController } from "@/lib/proof-privacy";

const copy = { privacyController: "Controller {controller}, contact {email}.", privacyControllerFallback: "Generic controller." };

describe("proof page privacy notice", () => {
  it("names the controller and contact from site settings", () => {
    expect(proofPrivacyController(copy, { photographerName: " Jane Example ", email: "hello@example.com" })).toBe("Controller Jane Example, contact hello@example.com.");
  });

  it("inserts settings literally, without replacement patterns", () => {
    expect(proofPrivacyController(copy, { photographerName: "A $& B", email: "x$'@example.com" })).toBe("Controller A $& B, contact x$'@example.com.");
  });

  it("falls back to the generic sentence when the name or the email is missing or blank", () => {
    for (const settings of [{}, { photographerName: "Jane" }, { email: "a@example.com" }, { photographerName: " ", email: "a@example.com" }, { photographerName: "Jane", email: "" }]) {
      expect(proofPrivacyController(copy, settings)).toBe("Generic controller.");
    }
  });

  it.each(["fi", "en"])("%s labels cover the notice with both placeholders and no stray ones", (locale) => {
    const labels = getBuiltInLabels(locale).proofGallery;
    expect(labels.privacyController).toContain("{controller}");
    expect(labels.privacyController).toContain("{email}");
    const texts = [labels.privacyTitle, labels.privacyControllerFallback, labels.privacyCollected, labels.privacyPurpose, labels.privacyRecipients, labels.privacyRetention, labels.privacyRights];
    for (const text of texts) { expect(text.trim()).not.toBe(""); expect(text).not.toMatch(/[{}]/); }
    // The reference deployment's processors are named, as the activation gate requires.
    for (const processor of ["Sanity", "Vercel", "Resend"]) expect(labels.privacyRecipients).toContain(processor);
  });
});
