import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ContactDeliveryAdapter } from "@/lib/contact-delivery";
import {
  buildEmailCeilingStore,
  createEmailCeiling,
  EMAIL_CEILING_DOCUMENT_ID,
  EMAIL_DAILY_CEILING,
  EMAIL_INSTANCE_FALLBACK_CEILING,
  withEmailCeiling,
  type EmailCeiling,
  type EmailCeilingStore,
} from "@/lib/email-send-ceiling";
import { ProofSelectionStoreError } from "@/lib/proof-selection-sanity";

const NOON = Date.parse("2026-12-26T12:00:00.000Z");
type Doc = { _id: string; _type?: string; _rev: string; day: string; count: number };

/** One content lake with Sanity's create/ifRevisionID rules, shared by instances. */
function lake(initial?: Partial<Doc>) {
  let revision = 1;
  const state: { document: Doc | null } = {
    document: initial ? { _id: EMAIL_CEILING_DOCUMENT_ID, _rev: "r1", day: "2026-12-26", count: 0, ...initial } : null,
  };
  const store = {
    read: vi.fn(async () => (state.document === null ? null : { ...state.document })),
    commit: vi.fn(async (mutation: Record<string, unknown>) => {
      revision += 1;
      if ("create" in mutation) {
        if (state.document !== null) throw new ProofSelectionStoreError("conflict");
        state.document = { ...(mutation.create as Omit<Doc, "_rev">), _rev: `r${revision}` };
        return;
      }
      const patch = mutation.patch as { ifRevisionID: string; set: { day: string; count: number } };
      if (state.document?._rev !== patch.ifRevisionID) throw new ProofSelectionStoreError("conflict");
      state.document = { ...state.document, ...patch.set, _rev: `r${revision}` };
    }),
  } satisfies EmailCeilingStore;
  return { state, store };
}

async function reserveTimes(ceiling: EmailCeiling, times: number) {
  const outcomes: string[] = [];
  for (let i = 0; i < times; i += 1) outcomes.push(await ceiling.reserve());
  return outcomes;
}

let errorLog: ReturnType<typeof vi.spyOn>;
beforeEach(() => { errorLog = vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

describe("shared daily ceiling", () => {
  it("bounds two instances together and stays below the provider's quota", async () => {
    const { state, store } = lake();
    const instances = [createEmailCeiling({ store, now: () => NOON }), createEmailCeiling({ store, now: () => NOON })];
    const outcomes = [
      ...(await reserveTimes(instances[0], EMAIL_DAILY_CEILING - 1)),
      ...(await reserveTimes(instances[1], 5)),
      ...(await reserveTimes(instances[0], 5)),
    ];

    expect(outcomes.filter((outcome) => outcome === "reserved")).toHaveLength(EMAIL_DAILY_CEILING);
    expect(state.document?.count).toBe(EMAIL_DAILY_CEILING);
    expect(EMAIL_DAILY_CEILING).toBeLessThan(100);
    expect(EMAIL_DAILY_CEILING * 31).toBeLessThan(3_000);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("never lets parallel claims take more than the last send", async () => {
    const { state, store } = lake({ count: EMAIL_DAILY_CEILING - 1 });
    const outcomes = await Promise.all(
      Array.from({ length: 8 }, () => createEmailCeiling({ store, now: () => NOON }).reserve()),
    );

    expect(outcomes.filter((outcome) => outcome === "reserved")).toHaveLength(1);
    expect(state.document?.count).toBe(EMAIL_DAILY_CEILING);
  });

  it("stores a day and a number and nothing about the visitor", async () => {
    const { state, store } = lake();
    await createEmailCeiling({ store, now: () => NOON }).reserve();

    expect(state.document).toEqual({
      _id: "emailSendCeiling.contact", _type: "emailSendCeiling", _rev: "r2", day: "2026-12-26", count: 1,
    });
  });

  it("stops asking the store once the day is spent, and starts again at midnight UTC", async () => {
    const { state, store } = lake({ count: EMAIL_DAILY_CEILING });
    let now = NOON;
    const ceiling = createEmailCeiling({ store, now: () => now });
    expect(await reserveTimes(ceiling, 5)).toEqual(Array(5).fill("exhausted"));
    expect(store.read).toHaveBeenCalledTimes(1);

    now = Date.parse("2026-12-27T00:00:00.000Z");
    await expect(ceiling.reserve()).resolves.toBe("reserved");
    expect(state.document).toMatchObject({ day: "2026-12-27", count: 1 });
  });

  it("reserves the last send and refuses further sends during a store outage", async () => {
    const { state, store } = lake({ count: EMAIL_DAILY_CEILING - 1 });
    const ceiling = createEmailCeiling({ store, now: () => NOON });

    await expect(ceiling.reserve()).resolves.toBe("reserved");
    expect(state.document?.count).toBe(EMAIL_DAILY_CEILING);
    store.read.mockRejectedValue(new ProofSelectionStoreError("unavailable"));
    await expect(ceiling.reserve()).resolves.toBe("exhausted");
    expect(store.read).toHaveBeenCalledTimes(1);
  });

  it("does not reset a day that another instance's clock has already started", async () => {
    const { state, store } = lake({ day: "2026-12-27", count: 7 });
    await createEmailCeiling({ store, now: () => NOON }).reserve();

    expect(state.document).toMatchObject({ day: "2026-12-27", count: 8 });
  });

  it("claims again when midnight passes while the claim is in flight", async () => {
    const { state, store } = lake({ count: 5 });
    let now = Date.parse("2026-12-26T23:59:59.900Z");
    const commit = store.commit.getMockImplementation()!;
    store.commit.mockImplementationOnce(async (mutation) => { await commit(mutation); now += 200; });

    await expect(createEmailCeiling({ store, now: () => now }).reserve()).resolves.toBe("reserved");
    expect(state.document).toMatchObject({ day: "2026-12-27", count: 1 });
  });

  it("does not refuse the new day for a full counter read before midnight", async () => {
    const { state, store } = lake({ count: EMAIL_DAILY_CEILING });
    let now = Date.parse("2026-12-26T23:59:59.900Z");
    const read = store.read.getMockImplementation()!;
    store.read.mockImplementationOnce(async () => { const counter = await read(); now += 200; return counter; });

    await expect(createEmailCeiling({ store, now: () => now }).reserve()).resolves.toBe("reserved");
    expect(state.document).toMatchObject({ day: "2026-12-27", count: 1 });
  });

  it("reports contention as busy instead of spending the fallback", async () => {
    const { store } = lake({ count: 1 });
    store.commit.mockRejectedValue(new ProofSelectionStoreError("conflict"));

    await expect(createEmailCeiling({ store, now: () => NOON }).reserve()).resolves.toBe("busy");
    expect(store.commit).toHaveBeenCalledTimes(4);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("stays busy when contention runs into the deadline", async () => {
    const deadline = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    const { store } = lake({ count: 1 });
    store.commit.mockRejectedValueOnce(new ProofSelectionStoreError("conflict"));
    store.read.mockResolvedValueOnce({ _id: EMAIL_CEILING_DOCUMENT_ID, _rev: "r1", day: "2026-12-26", count: 1 });
    store.read.mockImplementationOnce(async () => { deadline.abort(); throw new ProofSelectionStoreError("unavailable"); });

    await expect(createEmailCeiling({ store, now: () => NOON }).reserve()).resolves.toBe("busy");
    expect(errorLog).not.toHaveBeenCalled();
  });
});

describe("degraded mode", () => {
  it.each([
    ["an unreachable store", () => { const { store } = lake(); store.read.mockRejectedValue(new ProofSelectionStoreError("unavailable")); return store; }],
    ["an unknown commit outcome", () => { const { store } = lake(); store.commit.mockRejectedValue(new ProofSelectionStoreError("unknown")); return store; }],
    ["a malformed counter", () => lake({ count: -1 }).store],
    ["an impossible date", () => lake({ day: "2026-02-31", count: EMAIL_DAILY_CEILING }).store],
    ["a date beyond clock skew", () => lake({ day: "2027-12-26", count: EMAIL_DAILY_CEILING }).store],
  ])("keeps a small per-instance allowance for %s and logs it once", async (_name, build) => {
    const ceiling = createEmailCeiling({ store: build(), now: () => NOON });
    const outcomes = await reserveTimes(ceiling, EMAIL_INSTANCE_FALLBACK_CEILING + 2);

    expect(outcomes.filter((outcome) => outcome === "reserved")).toHaveLength(EMAIL_INSTANCE_FALLBACK_CEILING);
    expect(outcomes.slice(-2)).toEqual(["exhausted", "exhausted"]);
    expect(errorLog.mock.calls).toEqual([['{"event":"email.ceiling","state":"degraded","errorClass":"store-unavailable"}']]);
  });

  it("grants no local send when a parallel request has just spent the day", async () => {
    const { store } = lake({ count: EMAIL_DAILY_CEILING - 1 });
    const failing = Promise.withResolvers<null>();
    const read = vi.fn<EmailCeilingStore["read"]>(store.read).mockReturnValueOnce(failing.promise);
    const ceiling = createEmailCeiling({ store: { ...store, read }, now: () => NOON });

    const slow = ceiling.reserve();
    await expect(ceiling.reserve()).resolves.toBe("reserved");
    failing.reject(new ProofSelectionStoreError("unavailable"));
    await expect(slow).resolves.toBe("exhausted");
  });

  it("names a missing credential, and starts a new allowance each day", async () => {
    let now = NOON;
    const ceiling = createEmailCeiling({ now: () => now });
    await reserveTimes(ceiling, EMAIL_INSTANCE_FALLBACK_CEILING);
    await expect(ceiling.reserve()).resolves.toBe("exhausted");
    now += 24 * 60 * 60 * 1000;
    await expect(ceiling.reserve()).resolves.toBe("reserved");

    expect(errorLog).toHaveBeenCalledTimes(2);
    expect(errorLog).toHaveBeenCalledWith('{"event":"email.ceiling","state":"degraded","errorClass":"unconfigured"}');
  });
});

describe("withEmailCeiling", () => {
  const request = { subject: "s", text: "t", replyTo: "jane@example.com", idempotencyKey: "k" };

  it.each([
    ["reserved", { status: "delivered" }, 1],
    ["exhausted", { status: "failed", errorClass: "send-ceiling-reached", retryable: false }, 0],
    ["busy", { status: "failed", errorClass: "send-ceiling-busy", retryable: true }, 0],
  ] as const)("answers a %s reservation", async (reservation, outcome, sends) => {
    const deliver = vi.fn<ContactDeliveryAdapter["deliver"]>(async () => ({ status: "delivered" }));
    const adapter = withEmailCeiling({ name: "resend", deliver }, { reserve: async () => reservation });

    await expect(adapter.deliver(request)).resolves.toEqual(outcome);
    expect(deliver).toHaveBeenCalledTimes(sends);
    expect(adapter.name).toBe("resend");
  });
});

describe("buildEmailCeilingStore", () => {
  const environment = {
    SANITY_PROJECT_ID: "abc12345", SANITY_DATASET: "production", SANITY_DATASET_VISIBILITY: "public",
    SANITY_API_VERSION: "v2026-07-01", SANITY_EMAIL_CEILING_TOKEN: "ceiling-token",
  };

  it("is absent without its credential", () => {
    expect(buildEmailCeilingStore({ ...environment, SANITY_EMAIL_CEILING_TOKEN: " " })).toBeUndefined();
  });

  it.each(["GET", "POST"])("treats a Sanity 429 on %s as busy", async (method) => {
    const send: typeof fetch = async (_url, init) => init?.method === method
      ? new Response(null, { status: 429 })
      : Response.json({ documents: [] });
    const store = buildEmailCeilingStore(environment, send)!;

    await expect(createEmailCeiling({ store, now: () => NOON }).reserve()).resolves.toBe("busy");
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("sends the credential only to the fixed project host, under the caller's deadline", async () => {
    const send = vi.fn(async (url: string, init: RequestInit) => {
      void init;
      return Response.json(url.includes("/data/doc/") ? { documents: [] } : { transactionId: "t" });
    });
    const store = buildEmailCeilingStore(environment, send as unknown as typeof fetch)!;
    await createEmailCeiling({ store, now: () => NOON }).reserve();

    expect(send.mock.calls.map(([url]) => url)).toEqual([
      "https://abc12345.api.sanity.io/v2026-07-01/data/doc/production/emailSendCeiling.contact",
      "https://abc12345.api.sanity.io/v2026-07-01/data/mutate/production",
    ]);
    for (const [, init] of send.mock.calls) {
      expect(init).toMatchObject({ redirect: "error", cache: "no-store", headers: { Authorization: "Bearer ceiling-token" } });
      expect(init.signal).toBe(send.mock.calls[0][1].signal);
    }
  });

  it("degrades instead of creating a counter its token may not read", async () => {
    const send = vi.fn<typeof fetch>(async () => Response.json({
      documents: [], omitted: [{ id: EMAIL_CEILING_DOCUMENT_ID, reason: "permission" }],
    }));
    const store = buildEmailCeilingStore(environment, send)!;

    await expect(createEmailCeiling({ store, now: () => NOON }).reserve()).resolves.toBe("reserved");
    expect(send).toHaveBeenCalledTimes(1);
    expect(errorLog).toHaveBeenCalledWith('{"event":"email.ceiling","state":"degraded","errorClass":"store-unavailable"}');
  });

  it("degrades rather than throws when the CMS settings are unusable", async () => {
    const store = buildEmailCeilingStore({ SANITY_EMAIL_CEILING_TOKEN: "ceiling-token" })!;
    await expect(createEmailCeiling({ store, now: () => NOON }).reserve()).resolves.toBe("reserved");
    expect(errorLog).toHaveBeenCalledTimes(1);
  });
});
