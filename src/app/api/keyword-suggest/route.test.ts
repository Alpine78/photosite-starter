import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";
import { getMockKeywordIndex } from "@/lib/mock-keyword-gallery";
import { PUBLIC_READ_MAX_ATTEMPTS } from "@/lib/public-read-limit";

const access = vi.hoisted(() => ({ getKeywordIndexWithinBudget: vi.fn() }));
vi.mock("@/lib/keyword-index-access", () => access);
vi.mock("@/lib/deployment-config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/deployment-config")>();
  const config = actual.loadDeploymentConfig({
    SITE_DEPLOYMENT_STAGE: "preview",
    SITE_CONTENT_SOURCE: "mock",
    SITE_LOCALE: "en-GB",
    SITE_LOCALE_ROUTES: "en-GB||stories",
    SITE_CANONICAL_BASE_URL: "https://site.example",
    SITE_DEFAULT_SOCIAL_IMAGE: "/gallery/coastal-landscape.1683eecb7e65.webp",
    SITE_DEFAULT_SOCIAL_IMAGE_WIDTH: "1536",
    SITE_DEFAULT_SOCIAL_IMAGE_HEIGHT: "1024",
  });
  return { ...actual, getDeploymentConfig: () => config };
});

function suggest(body: unknown, address: string, headers: Record<string, string> = {}): Promise<Response> {
  return POST(new Request("https://site.example/api/keyword-suggest", {
    method: "POST",
    headers: {
      "content-type": "application/json", host: "site.example", origin: "https://site.example",
      "sec-fetch-site": "same-origin", "x-forwarded-for": address, ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  }));
}

const valid = { q: "archive", lang: "en-GB" };

beforeEach(() => {
  access.getKeywordIndexWithinBudget.mockReset().mockResolvedValue(getMockKeywordIndex("en"));
});

describe("POST /api/keyword-suggest", () => {
  it("answers a valid term from the index, uncached", async () => {
    const response = await suggest(valid, "2001:db8::1");
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.status).toBe("ok");
    expect(body.suggestions.length).toBeGreaterThan(0);
  });

  it.each([
    ["another site's request", valid, { origin: "https://other.example", "sec-fetch-site": "cross-site" }, 403],
    ["a body that is not JSON", "{", {}, 400],
    ["an unknown field", { ...valid, extra: "1" }, {}, 400],
    ["an oversized body", { ...valid, q: "x".repeat(2000) }, {}, 413],
    ["an unknown locale", { ...valid, lang: "sv" }, {}, 422],
  ])("refuses %s without reading the index", async (_name, body, headers, status) => {
    const response = await suggest(body, "2001:db8::2", headers);
    expect(response.status).toBe(status);
    expect(access.getKeywordIndexWithinBudget).not.toHaveBeenCalled();
  });

  it("answers 503 without echoing the term when the index is unavailable", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    access.getKeywordIndexWithinBudget.mockRejectedValue(new Error("store down"));
    const response = await suggest(valid, "2001:db8::3");
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "unavailable" });
    expect(JSON.stringify(log.mock.calls)).not.toContain(valid.q);
    log.mockRestore();
  });

  it("refuses one client past its allowance before reading, and leaves other clients alone", async () => {
    for (let index = 0; index < PUBLIC_READ_MAX_ATTEMPTS; index += 1) await suggest("{", "2001:db8::4");
    const refused = await suggest(valid, "2001:db8::4");
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe("600");
    expect(access.getKeywordIndexWithinBudget).not.toHaveBeenCalled();
    expect((await suggest(valid, "2001:db8::5")).status).toBe(200);
  });
});
