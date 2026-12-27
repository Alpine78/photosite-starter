import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentActionComponent, DocumentActionProps } from "sanity";

const REVISION = "AbCdEf0123456789AbCdEf";
const native = vi.hoisted(() => ({
  validation: { isValidating: false, validation: [] as { level: string }[], revision: "" },
  syncing: false,
  useValidationStatus: vi.fn(),
}));
vi.mock("sanity", async (importOriginal) => {
  const client = { config: () => ({ token: "synthetic" }), withConfig: () => client };
  return { ...await importOriginal<typeof import("sanity")>(), useClient: () => client };
});
vi.mock("sanity/i18n", async (importOriginal) => ({
  ...await importOriginal<typeof import("sanity/i18n")>(), useCurrentLocale: () => ({ id: "en-US" }),
}));
vi.mock("sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy", () => ({
  useValidationStatus: (...args: unknown[]) => { native.useValidationStatus(...args); return native.validation; },
  useSyncState: () => ({ isSyncing: native.syncing }),
}));
vi.mock("./environment", () => ({
  studioSettings: { proofGalleries: true, clientGallerySite: { origin: "https://example.com" }, clientGalleryCleanup: false },
}));
import { PublishClientGalleryAction } from "./client-gallery-publish-action";
import { PublishKeywordAction } from "./keyword-publish-action";
import { PublishProofGalleryAction } from "./proof-publish-action";

/** Runs the action hook the way the Studio does, inside a component. */
function describeAction(action: DocumentActionComponent, props: Partial<DocumentActionProps>) {
  let result: ReturnType<DocumentActionComponent> = null;
  const Host = () => { result = action(props as DocumentActionProps); return null; };
  renderToStaticMarkup(createElement(Host));
  return result as { disabled?: boolean } | null;
}

beforeEach(() => {
  vi.clearAllMocks();
  native.validation = { isValidating: false, validation: [], revision: REVISION };
  native.syncing = false;
});

describe.each([
  ["delivery gallery", PublishClientGalleryAction, "clientDeliveryGallery"],
  ["proof gallery", PublishProofGalleryAction, "clientProofGallery"],
  ["keyword", PublishKeywordAction, "keyword"],
] as const)("publishing a %s", (_name, action, type) => {
  const id = "00000000-0000-4000-8000-000000000001";
  const document = { _type: type, _rev: REVISION, handle: "a".repeat(32) };
  const props = {
    id, type, ready: true, transactionSyncLock: { enabled: false },
    draft: { ...document, _id: `drafts.${id}` }, published: null,
  } as unknown as DocumentActionProps;

  it("validates the open document's live edits, as Sanity's own publish does", () => {
    // Sanity 7 ignores the old boolean and would otherwise validate only what the server has.
    expect(describeAction(action, props)).toMatchObject({ disabled: false });
    expect(native.useValidationStatus).toHaveBeenLastCalledWith(`drafts.${id}`, type, { listener: "document" });
  });

  it("stays unavailable until the current revision is valid and saved", () => {
    const valid = native.validation;
    for (const validation of [
      { ...valid, isValidating: true },
      { ...valid, validation: [{ level: "error" }] },
      { ...valid, revision: "Older0123456789Older01" },
    ]) {
      native.validation = validation;
      expect(describeAction(action, props)).toMatchObject({ disabled: true });
    }
    native.validation = valid;
    native.syncing = true;
    expect(describeAction(action, props)).toMatchObject({ disabled: true });
    native.syncing = false;
    expect(describeAction(action, props)).toMatchObject({ disabled: false });
  });
});

it("validates the published delivery gallery when there is no draft", () => {
  const id = "00000000-0000-4000-8000-000000000001", type = "clientDeliveryGallery";
  const props = { id, type, ready: true, transactionSyncLock: { enabled: false }, draft: null, published: { _id: id, _type: type, _rev: REVISION } };
  expect(describeAction(PublishClientGalleryAction, props as unknown as DocumentActionProps)).toMatchObject({ disabled: false });
  expect(native.useValidationStatus).toHaveBeenLastCalledWith(id, type, { listener: "document" });
});
