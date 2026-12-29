// Shared request guards and JSON responses for every POST endpoint (tech.md §9.1, steps 1–6).
// Each guard returns a ready error Response or `null` when the request may continue, so endpoints
// run them in the documented order and stop at the first failure.

import type { z } from 'astro/zod';

/** Request body limit for form endpoints (tech.md §9.1, step 4). */
export const MAX_BODY_BYTES = 16 * 1024;

export type ErrorCode =
  | 'invalid_json'
  | 'validation_failed'
  | 'captcha_failed'
  | 'rate_limited'
  | 'delivery_failed'
  | 'forbidden'
  | 'unsupported_media_type'
  | 'payload_too_large'
  | 'method_not_allowed'
  | 'not_found'
  | 'range_not_satisfiable'
  | 'internal_error';

// Generic, English messages: they never echo input or reveal internals (AGENTS.md §6.5).
const ERROR_MESSAGES: Record<ErrorCode, string> = {
  invalid_json: 'The request could not be read.',
  validation_failed: 'Please check the highlighted fields.',
  captcha_failed: 'The security check failed. Please try again.',
  rate_limited: 'Too many requests. Please try again later.',
  delivery_failed: 'Your message could not be sent. Please email me directly.',
  forbidden: 'This request is not allowed.',
  unsupported_media_type: 'The request must be sent as JSON.',
  payload_too_large: 'The request is too large.',
  method_not_allowed: 'This method is not allowed.',
  not_found: 'This file does not exist.',
  range_not_satisfiable: 'The requested part of the file does not exist.',
  internal_error: 'Something went wrong. Please email me directly.',
};

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...BASE_HEADERS, ...headers } });
}

export function errorResponse(
  code: ErrorCode,
  status: number,
  headers: Record<string, string> = {},
  fields?: Record<string, string>,
): Response {
  const error = { code, message: ERROR_MESSAGES[code], ...(fields ? { fields } : {}) };
  return json({ ok: false, error }, status, headers);
}

const ALLOWED_METHODS = 'POST, OPTIONS';

/**
 * Step 1: only POST continues. OPTIONS gets an empty 204 without any CORS headers, because the
 * endpoints are same-origin only and a cross-origin preflight must not be granted.
 */
export function guardMethod(request: Request): Response | null {
  if (request.method === 'POST') return null;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: { Allow: ALLOWED_METHODS } });
  }
  return errorResponse('method_not_allowed', 405, { Allow: ALLOWED_METHODS });
}

// `application/json`, optionally with `charset=utf-8`; any other parameter or charset is refused,
// so a body is never decoded as something other than UTF-8.
const JSON_MEDIA_TYPE = /^application\/json\s*(?:;\s*charset\s*=\s*"?utf-8"?\s*)?$/i;

/** Step 2: the body must be declared as UTF-8 JSON. */
export function guardContentType(request: Request): Response | null {
  const contentType = request.headers.get('Content-Type');
  if (contentType !== null && JSON_MEDIA_TYPE.test(contentType.trim())) return null;
  return errorResponse('unsupported_media_type', 415);
}

/**
 * Step 3: the browser's Origin header must exactly match an allowed origin. A missing header, the
 * opaque `null` origin and look-alike hosts (`https://lejliczijad.com.evil.com`) are refused.
 */
export function guardOrigin(request: Request, allowedOrigins: readonly string[]): Response | null {
  const origin = request.headers.get('Origin');
  if (origin !== null && allowedOrigins.includes(origin)) return null;
  return errorResponse('forbidden', 403);
}

/**
 * Origins a form may be posted from. Production accepts only the site itself; preview and local
 * builds also accept the origin the Worker is served on (`pr-<n>-…workers.dev`, localhost), which
 * changes per PR and cannot be listed ahead of time.
 */
export function allowedOrigins(
  siteUrl: string,
  requestUrl: string,
  isProduction: boolean,
): string[] {
  const site = new URL(siteUrl).origin;
  if (isProduction) return [site];
  const own = new URL(requestUrl).origin;
  return own === site ? [site] : [site, own];
}

const DECIMAL = /^\d+$/;

/**
 * Step 4a: refuse early when Content-Length already announces a body over the limit. A missing or
 * malformed header is not trusted either way; `readBody` enforces the limit on the bytes read.
 */
export function guardContentLength(request: Request, maxBytes = MAX_BODY_BYTES): Response | null {
  const header = request.headers.get('Content-Length');
  if (header === null || !DECIMAL.test(header.trim())) return null;
  return Number(header.trim()) > maxBytes ? errorResponse('payload_too_large', 413) : null;
}

export type BodyResult = { ok: true; text: string } | { ok: false; response: Response };

/**
 * Step 4b: read the body as a stream and stop as soon as it passes the limit, so a chunked or
 * mislabelled body can never make the Worker buffer more than `maxBytes` (+ one chunk). Bytes that
 * are not valid UTF-8 are treated like unreadable JSON.
 */
export async function readBody(request: Request, maxBytes = MAX_BODY_BYTES): Promise<BodyResult> {
  if (request.body === null) return { ok: true, text: '' };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return { ok: false, response: errorResponse('payload_too_large', 413) };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, response: errorResponse('invalid_json', 400) };
  }
}

export interface GuardOptions {
  allowedOrigins: readonly string[];
  maxBytes?: number;
}

/**
 * Runs steps 1–4 of tech.md §9.1 in order and returns the raw body text, or the first error.
 * Parsing, validation, spam checks, rate limiting and Turnstile (steps 5–9) follow in the endpoint.
 */
export async function guardPost(request: Request, options: GuardOptions): Promise<BodyResult> {
  const maxBytes = options.maxBytes ?? MAX_BODY_BYTES;
  const early =
    guardMethod(request) ??
    guardContentType(request) ??
    guardOrigin(request, options.allowedOrigins) ??
    guardContentLength(request, maxBytes);
  if (early) return { ok: false, response: early };
  return readBody(request, maxBytes);
}

// Keys that could reach an object's prototype if the parsed value were ever merged or copied.
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type JsonResult = { ok: true; value: unknown } | { ok: false; response: Response };

/**
 * Step 5: parse the body as JSON. Unreadable JSON and any object key named `__proto__`,
 * `constructor` or `prototype` (at any depth) give 400 `invalid_json`.
 */
export function parseJson(text: string): JsonResult {
  let forbidden = false;
  let value: unknown;
  try {
    // JSON.parse creates `__proto__` as an own key (no pollution), but the reviver sees every key,
    // so such bodies are refused before any code can copy them into a real object.
    value = JSON.parse(text, (key, item: unknown) => {
      if (FORBIDDEN_KEYS.has(key)) forbidden = true;
      return item;
    });
  } catch {
    return { ok: false, response: errorResponse('invalid_json', 400) };
  }
  return forbidden
    ? { ok: false, response: errorResponse('invalid_json', 400) }
    : { ok: true, value };
}

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; response: Response };

/**
 * Step 6: validate with a strict zod schema. A failure gives 422 `validation_failed` with the first
 * message per known top-level field. The keys come from the schema, never from the request, and
 * the messages are the schema's own, so nothing that was sent is echoed back. Unknown keys and a
 * body that is not an object fail without a field entry.
 */
export function validate<S extends z.ZodObject>(
  schema: S,
  value: unknown,
): ValidationResult<z.output<S>> {
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };
  const known = new Set(Object.keys(schema.shape));
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || !known.has(field) || field in fields) continue;
    fields[field] = issue.message;
  }
  return { ok: false, response: errorResponse('validation_failed', 422, {}, fields) };
}
