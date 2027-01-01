// Security headers from tech.md §13.2. Static assets get them from public/_headers; everything the
// Worker answers (/api/*, /media/*) gets them from src/middleware.ts. A unit test keeps both copies equal.
//
// HSTS has no `preload` until P3.SEC.04 (tech.md §13.2 note). The page Content-Security-Policy is
// written into the built _headers at build by scripts/security/csp.ts (P3.SEC.02, ADR-020).

export const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // No `interest-cohort` or `browsing-topics`: Chrome no longer knows them and logs a console
  // error for each, which the e2e console checks catch (tech.md §13.2 note).
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(self), gyroscope=(self)',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-site',
  'X-DNS-Prefetch-Control': 'off',
} as const satisfies Record<string, string>;

/**
 * CSP for Worker responses. They are JSON or empty, never a document that runs scripts or loads
 * anything, so nothing is allowed and nothing may frame them.
 */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";

/** Headers every Worker response carries, unless the endpoint already set the same header. */
export const WORKER_HEADERS: Readonly<Record<string, string>> = {
  ...SECURITY_HEADERS,
  'Content-Security-Policy': API_CONTENT_SECURITY_POLICY,
};

/**
 * Returns the response with WORKER_HEADERS added. A fresh Response is built, because responses
 * from `Response.redirect()` or `fetch()` have immutable headers.
 */
export function withSecurityHeaders(response: Response): Response {
  const secured = new Response(response.body, response);
  for (const [name, value] of Object.entries(WORKER_HEADERS)) {
    if (!secured.headers.has(name)) secured.headers.set(name, value);
  }
  return secured;
}
