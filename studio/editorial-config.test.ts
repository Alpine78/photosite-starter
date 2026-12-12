import { afterAll, describe, expect, it, vi } from "vitest";
import { Schema } from "@sanity/schema";

afterAll(() => vi.unstubAllEnvs());

describe("actual Studio configuration composition", () => {
  it("registers readable document/reference previews and the technical identifier marker", async () => {
    for (const [name, value] of Object.entries({
      SANITY_STUDIO_PROJECT_ID: "example1", SANITY_STUDIO_DATASET: "example",
      SANITY_STUDIO_DATASET_VISIBILITY: "public", SANITY_STUDIO_TITLE: "Example Studio",
      SANITY_STUDIO_LOCALE_ROUTES: "en-GB||stories|services,fi|fi|tarinat|palvelut",
    })) vi.stubEnv(name, value);
    const { default: config } = await import("./sanity.config");
    const types = config.schema!.types;
    expect(Array.isArray(types)).toBe(true);
    const compiled = Schema.compile({ name: "configured", types });
    expect(compiled.get("category")?.preview?.prepare?.({ labels: [{ value: "Coast", language: "en" }] }).title).toBe("Coast");
    expect(compiled.get("galleryPlacement")?.preview?.prepare?.({ title: "Coast", language: "en", order: 2 }).title).toBe("Image 3 · Coast");
    expect(compiled.get("articleEndGalleryPlacement")?.preview?.prepare?.({ title: "Story", language: "fi", order: 0 }).title).toBe("Image 1 · Story");
    expect(compiled.get("media")?.preview?.prepare?.({ alternatives: [{ value: "Coastal view", language: "en" }] }).title).toBe("Coastal view");
    // The configured Studio marks the identifier for the compact technical row (AB#301).
    const identifier = compiled.get("category")?.fields.at(-1);
    expect(identifier?.name).toBe("categoryId");
    expect(identifier?.type.options).toMatchObject({ photositeTechnical: "identifier" });
  }, 30_000);

  it.each([[undefined, false], ["enabled", true]])("wires proof galleries only when SANITY_STUDIO_PROOF_GALLERIES=%s", async (value, enabled) => {
    vi.resetModules();
    for (const [name, setting] of Object.entries({
      SANITY_STUDIO_PROJECT_ID: "example1", SANITY_STUDIO_DATASET: "example",
      SANITY_STUDIO_DATASET_VISIBILITY: "public", SANITY_STUDIO_TITLE: "Example Studio",
      SANITY_STUDIO_LOCALE_ROUTES: "en-GB||stories|services,fi|fi|tarinat|palvelut",
      SANITY_STUDIO_PROOF_GALLERIES: value ?? "",
    })) vi.stubEnv(name, setting);
    const { default: config } = await import("./sanity.config");
    const { PublishProofGalleryAction, RotateProofKeyAction } = await import("./proof-publish-action");
    expect(config.auth).toEqual(enabled ? { loginMethod: "token" } : undefined);
    const native = ["publish", "unpublish", "discardChanges", "delete", "duplicate"].map((action) => Object.assign(() => null, { action }));
    const resolve = config.document!.actions as (actions: unknown[], context: { schemaType: string }) => unknown[];
    const actions = resolve(native, { schemaType: "clientProofGallery" });
    expect(actions[0]).toBe(PublishProofGalleryAction);
    expect(actions.slice(1, -3)).toEqual([native[2]]);
    const { ProofReminderSettingsAction } = await import("./proof-reminder-settings-action");
    const { DeleteProofGalleryAction } = await import("./proof-delete-action");
    expect(actions.at(-1)).toBe(DeleteProofGalleryAction);
    expect(actions.at(-2)).toBe(ProofReminderSettingsAction);
    expect(actions.at(-3)).toBe(RotateProofKeyAction);
    const { ReopenProofSelectionAction } = await import("./proof-reopen-action");
    expect(resolve(native, { schemaType: "clientProofSelection" })).toEqual([ReopenProofSelectionAction]);
    expect(resolve(native, { schemaType: "clientProofNotice" })).toEqual([]);
    const { neverPublishedOnly, PublishKeywordAction } = await import("./keyword-publish-action");
    const keyword = resolve(native, { schemaType: "keyword" }) as { action?: string }[];
    expect(keyword[0]).toBe(PublishKeywordAction);
    expect(keyword.map(({ action }) => action)).toEqual([undefined, "discardChanges", "delete"]);
    const deletion = Object.assign(() => ({ label: "Delete" }), { action: "delete" as const });
    const guarded = neverPublishedOnly(deletion as never) as unknown as (props: { published: unknown }) => unknown;
    expect(guarded({ published: null })).toEqual({ label: "Delete" });
    expect(guarded({ published: { _id: "x" } })).toBeNull();
    const templates = config.schema!.templates as (templates: { schemaType: string }[]) => { schemaType: string }[];
    expect(templates([{ schemaType: "clientProofGallery" }, { schemaType: "article" }]).map(({ schemaType }) => schemaType))
      .toEqual(enabled ? ["clientProofGallery", "article"] : ["article"]);
  }, 30_000);
});
