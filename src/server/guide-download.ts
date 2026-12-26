// GET /api/guide/download?token= (tech.md §9.5, P2.LEAD.05): the only way to the guide PDF. The
// file lives in a private R2 bucket, never in public/ or dist/, and is streamed only for a token
// that /api/lead signed and that has not expired.

import { MIN_TOKEN_SECRET_LENGTH, verifyGuideToken } from '@/server/guide-token';
import { errorResponse } from '@/server/http';
import { logEvent, type Logger } from '@/server/log';
import { checkRateLimit, type RateLimiter } from '@/server/ratelimit';

export const GUIDE_DOWNLOAD_ENDPOINT = 'guide-download';

/** Key of the PDF in the `GUIDES` bucket and its download name. Never taken from the request. */
export const GUIDE_FILE = 'web-app-cost-guide-2027.pdf';

/** Where every refused token leads. Fixed, so the endpoint cannot become an open redirect. */
export const EXPIRED_LINK_PATH = '/guide/web-app-cost?expired=1';

const ALLOWED_METHODS = 'GET, HEAD';

/** An R2 object as far as the download needs it; `head()` gives one without a body. */
interface GuideFile {
  size: number;
  body?: ReadableStream;
}

/** The two R2 bucket methods the download needs. Both give `null` when the key does not exist. */
export interface GuideBucket {
  get(key: string): Promise<GuideFile | null>;
  head(key: string): Promise<GuideFile | null>;
}

export function isGuideBucket(value: unknown): value is GuideBucket {
  return typeof value === 'object' && value !== null && 'get' in value && 'head' in value;
}

export interface GuideDownloadOptions {
  rateLimit: {
    /** `RL_DOWNLOAD` binding (10 requests / 60 s per hashed IP). */
    perMinute: RateLimiter | undefined;
    /** `IP_HASH_SALT` secret. */
    salt: string;
  };
  /** `LEAD_TOKEN_SECRET`. */
  tokenSecret: string;
  /** Private `GUIDES` bucket; `undefined` when it is not bound. */
  bucket: GuideBucket | undefined;
  log?: Logger;
  now?: () => Date;
}

/**
 * Checks the method, the rate limit (before any crypto or storage work), then the token. Every
 * refused token gets the same redirect, so the answer never tells why it was refused. A missing
 * secret, bucket or file is our mistake, not an expired link: that is a logged 503.
 */
export async function handleGuideDownload(
  request: Request,
  options: GuideDownloadOptions,
): Promise<Response> {
  // HEAD as well: mail scanners and link previews check a link with it before the visitor clicks.
  const isHead = request.method === 'HEAD';
  if (request.method !== 'GET' && !isHead) {
    return errorResponse('method_not_allowed', 405, { Allow: ALLOWED_METHODS });
  }

  const log = options.log ?? logEvent;
  const now = options.now ?? (() => new Date());
  const limit = await checkRateLimit(request.headers.get('CF-Connecting-IP'), {
    endpoint: GUIDE_DOWNLOAD_ENDPOINT,
    perMinute: options.rateLimit.perMinute,
    // The daily counter is for forms that send email; a download must not use up that budget.
    daily: 'disabled',
    salt: options.rateLimit.salt,
    now,
    log,
  });
  if (!limit.ok) {
    if (limit.reason !== 'misconfigured') {
      return errorResponse('rate_limited', 429, { 'Retry-After': String(limit.retryAfter) });
    }
    log({ event: 'misconfigured', endpoint: GUIDE_DOWNLOAD_ENDPOINT, step: 'rate_limit' });
    return errorResponse('internal_error', 503);
  }

  const { bucket, tokenSecret } = options;
  if (!bucket || tokenSecret.length < MIN_TOKEN_SECRET_LENGTH) {
    log({ event: 'misconfigured', endpoint: GUIDE_DOWNLOAD_ENDPOINT, step: 'guide_link' });
    return errorResponse('internal_error', 503);
  }

  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!(await verifyGuideToken(token, tokenSecret, now()))) {
    return new Response(null, {
      status: 303,
      headers: { Location: EXPIRED_LINK_PATH, 'Cache-Control': 'no-store' },
    });
  }

  const file = isHead ? await bucket.head(GUIDE_FILE) : await bucket.get(GUIDE_FILE);
  if (!file) {
    log({ event: 'misconfigured', endpoint: GUIDE_DOWNLOAD_ENDPOINT, step: 'guide_file' });
    return errorResponse('internal_error', 503);
  }
  return new Response(file.body ?? null, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(file.size),
      'Content-Disposition': `attachment; filename="${GUIDE_FILE}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
