/**
 * The daily ceiling on visitor-triggered email (AB#419, ADR-0042).
 *
 * Contact messages and photo enquiries share one provider quota with the proof
 * notices and reminders. The per-client throttle bounds one address on one
 * instance; it does not bound the total. This does: every delivery first
 * reserves one send from a counter shared by all instances, held in one private
 * Sanity document that contains a UTC day and a number and nothing else.
 *
 * The counter is advanced by compare-and-set (`ifRevisionID`), the documented
 * concurrency control, so two instances can never both take the last send.
 *
 * When the counter is not configured or does not answer, a contact form that
 * stops working would be the very outage this exists to prevent. Delivery then
 * continues under a much smaller per-instance allowance. That is best effort,
 * not a shared bound, it is logged once per instance and day, and those sends are
 * not added to the shared count afterwards.
 */
import "server-only";

import type { ContactDeliveryAdapter } from "@/lib/contact-delivery";
import { logEmailCeilingDegraded } from "@/lib/contact-log";
import {
  commitProofSelection,
  ProofSelectionStoreError,
  readProofSelectionDocument,
  type ProofSelectionStoreOptions,
} from "@/lib/proof-selection-sanity";
import { loadSanityConfig } from "@/lib/sanity-config";

/**
 * Contact and enquiry sends per UTC day, all instances together. The reference
 * provider plan allows 100 a day and 3,000 a month (Resend Free, read
 * 2026-12-26): 60 a day is at most 1,860 a month, and leaves 40 a day for proof
 * notices, reminders and received mail, which count against the same quota.
 */
export const EMAIL_DAILY_CEILING = 60;

/** Sends per UTC day one instance may make while the shared counter is absent. */
export const EMAIL_INSTANCE_FALLBACK_CEILING = 20;

/** The dot keeps the document unreadable without a token, even in a public dataset. */
export const EMAIL_CEILING_DOCUMENT_ID = "emailSendCeiling.contact";

const MAX_CLAIM_ATTEMPTS = 4;
/** Bound on the whole reservation, retries included. */
const RESERVATION_TIMEOUT_MS = 4_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(instant: number): string {
  return new Date(instant).toISOString().slice(0, 10);
}

/** Both operations honor the reservation's abort signal. */
export type EmailCeilingStore = {
  /** The counter document, or `null` when it does not exist yet. */
  read(signal: AbortSignal): Promise<unknown>;
  /** One atomic transaction. Rejects with a `conflict` when a guard fails. */
  commit(mutation: Record<string, unknown>, signal: AbortSignal): Promise<void>;
};

/** `busy`: contention or rate limiting prevented a reservation. */
export type EmailReservation = "reserved" | "exhausted" | "busy";
export type EmailCeiling = { reserve(): Promise<EmailReservation> };

class EmailCeilingRateLimitError extends Error {}

type Counter = { readonly revision: string; readonly day: string; readonly count: number };

/** Only a real date no later than tomorrow: beyond clock skew it would freeze the ceiling. */
function isCounterDay(value: unknown, now: number): value is string {
  if (typeof value !== "string") return false;
  const instant = Date.parse(`${value}T00:00:00.000Z`);
  return !Number.isNaN(instant) && utcDay(instant) === value && value <= utcDay(now + DAY_MS);
}

function parseCounter(value: unknown, now: number): Counter | null {
  if (value === null) return null;
  const { _rev, day, count } = value as Record<string, unknown>;
  if (
    typeof _rev !== "string" || _rev === "" ||
    !isCounterDay(day, now) ||
    typeof count !== "number" || !Number.isSafeInteger(count) || count < 0
  ) {
    throw new Error("[email-send-ceiling] Malformed counter");
  }
  return { revision: _rev, day, count };
}

export function createEmailCeiling({
  store,
  now = Date.now,
}: {
  /** Absent when the deployment has no counter credential. */
  readonly store?: EmailCeilingStore;
  readonly now?: () => number;
}): EmailCeiling {
  let exhaustedDay: string | undefined;
  let fallback = { day: "", count: 0 };

  const isSpent = (today: string) => exhaustedDay !== undefined && exhaustedDay >= today;

  function reserveLocally(reason: "unconfigured" | "store-unavailable"): EmailReservation {
    const today = utcDay(now());
    // A parallel request may have learned meanwhile that the day is spent.
    if (isSpent(today)) return "exhausted";
    if (fallback.day !== today) {
      fallback = { day: today, count: 0 };
      logEmailCeilingDegraded(reason);
    }
    if (fallback.count >= EMAIL_INSTANCE_FALLBACK_CEILING) return "exhausted";
    fallback.count += 1;
    return "reserved";
  }

  return {
    async reserve() {
      if (store === undefined) return reserveLocally("unconfigured");

      const signal = AbortSignal.timeout(RESERVATION_TIMEOUT_MS);
      for (let attempt = 0; attempt < MAX_CLAIM_ATTEMPTS; attempt += 1) {
        const today = utcDay(now());
        // Once the day is spent, refusing costs no further CMS request.
        if (isSpent(today)) return "exhausted";
        try {
          const counter = parseCounter(await store.read(signal), now());
          // An instance whose clock is behind midnight must not reset a day
          // another instance has already started.
          const day = counter !== null && counter.day > today ? counter.day : today;
          const used = counter?.day === day ? counter.count : 0;
          const available = used < EMAIL_DAILY_CEILING;
          if (available) {
            const next = { day, count: used + 1 };
            await store.commit(
              counter === null
                ? { create: { _id: EMAIL_CEILING_DOCUMENT_ID, _type: "emailSendCeiling", ...next } }
                : { patch: { id: EMAIL_CEILING_DOCUMENT_ID, ifRevisionID: counter.revision, set: next } },
              signal,
            );
          }
          if (used + 1 >= EMAIL_DAILY_CEILING) exhaustedDay = day;
          // Midnight passed meanwhile: neither this charge nor this refusal
          // belongs to the new day, so claim again for it.
          if (utcDay(now()) > day) continue;
          return available ? "reserved" : "exhausted";
        } catch (error) {
          if (error instanceof EmailCeilingRateLimitError) return "busy";
          if (error instanceof ProofSelectionStoreError && error.kind === "conflict") continue;
          // Retries can spend the deadline while the store is healthy.
          if (signal.aborted && attempt > 0) return "busy";
          return reserveLocally("store-unavailable");
        }
      }
      // Not the fallback: the counter works, and falling back would let a burst
      // of parallel requests buy sends beyond the ceiling.
      return "busy";
    },
  };
}

/** Reserves a send before every delivery. A failed delivery is not refunded. */
export function withEmailCeiling(
  adapter: ContactDeliveryAdapter,
  ceiling: EmailCeiling,
): ContactDeliveryAdapter {
  return {
    name: adapter.name,
    async deliver(request) {
      switch (await ceiling.reserve()) {
        case "reserved":
          return adapter.deliver(request);
        case "exhausted":
          return { status: "failed", errorClass: "send-ceiling-reached", retryable: false };
        case "busy":
          return { status: "failed", errorClass: "send-ceiling-busy", retryable: true };
      }
    },
  };
}

/**
 * The store behind `SANITY_EMAIL_CEILING_TOKEN`, or `undefined` when the token
 * is unset. It reuses the proof route's fixed-host transport (read by ID,
 * guarded transaction, no redirects, bounded bodies) with its own credential.
 */
export function buildEmailCeilingStore(
  environment: Readonly<Record<string, string | undefined>>,
  fetchImplementation: typeof fetch = fetch,
): EmailCeilingStore | undefined {
  const token = environment.SANITY_EMAIL_CEILING_TOKEN?.trim();
  if (!token) return undefined;
  const call = async <T>(
    signal: AbortSignal,
    operation: (options: ProofSelectionStoreOptions) => Promise<T>,
  ): Promise<T> => {
    let rateLimited = false;
    try {
      return await operation({
        // Read per call so unusable CMS settings degrade the ceiling, not the form.
        config: loadSanityConfig(environment),
        token,
        fetchImplementation: async (url, init) => {
          const response = await fetchImplementation(url, { ...init, signal });
          rateLimited = response.status === 429;
          return response;
        },
      });
    } catch (error) {
      if (rateLimited) throw new EmailCeilingRateLimitError();
      throw error;
    }
  };
  return {
    read: (signal) => call(signal, (options) => readProofSelectionDocument(EMAIL_CEILING_DOCUMENT_ID, options)),
    commit: (mutation, signal) => call(signal, (options) => commitProofSelection([mutation], options)),
  };
}
