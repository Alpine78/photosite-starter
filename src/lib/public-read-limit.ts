/**
 * The per-client allowance for anonymous requests that read the content store on every call
 * (AB#418): keyword galleries, unlisted galleries and keyword suggestions.
 *
 * It is `contact-rate-limit`'s limiter, so its limits apply here too: one runtime instance, and a
 * client address that is only as trustworthy as the hosting proxy. It blunts a burst against the
 * content store's request quota; it is not access control.
 */

import { CONTACT_RATE_LIMIT_WINDOW_MS, createContactRateLimiter, deriveClientKey } from "@/lib/contact-rate-limit";
import { resolveLegacyGoneLanguage } from "@/lib/legacy-redirects";

/**
 * Requests one client may make per window and surface. Generous, because one address can be a
 * whole household or a carrier's NAT pool; continuing a gallery this often loads 2,880 photographs.
 */
export const PUBLIC_READ_MAX_ATTEMPTS = 120;

/** The whole window: the longest a refused client may have to wait. */
export const RATE_LIMITED_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "no-store",
  "Retry-After": String(CONTACT_RATE_LIMIT_WINDOW_MS / 1000),
};

/** One surface's allowance. `refuses` counts the request it is asked about. */
export function createPublicReadLimit(): { refuses(request: Request): boolean } {
  const limiter = createContactRateLimiter({ maxAttempts: PUBLIC_READ_MAX_ATTEMPTS });
  return { refuses: (request) => !limiter.tryConsume(deriveClientKey(request), Date.now()).allowed };
}

/**
 * Another site's page loading this one in the background: an image, a frame, a `fetch`. It is
 * refused before it is counted, so it cannot spend the visitor's allowance. A link followed from
 * another site is a `document`, and a client that sends no Fetch Metadata is counted as usual.
 */
export function isCrossSiteBackgroundLoad(request: Request): boolean {
  const destination = request.headers.get("sec-fetch-dest");
  return request.headers.get("sec-fetch-site") === "cross-site" && destination !== null && destination !== "document";
}

export function rateLimitedJson(): Response {
  return Response.json({ status: "rejected", reason: "rate-limited" }, { status: 429, headers: RATE_LIMITED_HEADERS });
}

const RATE_LIMITED_COPY = {
  en: { title: "Too many requests", body: "This page has been requested too many times in a short period. Please wait ten minutes and reload the page." },
  fi: { title: "Liian monta pyyntöä", body: "Tätä sivua on pyydetty liian monta kertaa lyhyessä ajassa. Odota kymmenen minuuttia ja lataa sivu uudelleen." },
} as const;

/** Self-contained like the 410 page: the Proxy answers with it, and must not read content. */
export function rateLimitedHtml(locale: string): { readonly html: string; readonly language: string } {
  const language = resolveLegacyGoneLanguage(locale);
  const { title, body } = RATE_LIMITED_COPY[language];
  return {
    language,
    html: `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${body}</p>
</main>
</body>
</html>
`,
  };
}
