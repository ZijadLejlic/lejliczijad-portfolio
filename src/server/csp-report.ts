// POST /api/csp-report (tech.md §9.6, P3.SEC.03): receives CSP violation reports from browsers and
// only logs them to Workers Logs. Two media types arrive, depending on the browser:
// - `application/reports+json` (Reporting API, `report-to csp-endpoint`): an array of reports;
// - `application/csp-report` (`report-uri`, for browsers without the Reporting API): either the
//   legacy `{ "csp-report": { "document-uri": … } }` (Firefox) or one Reporting API style report
//   `{ "type": "csp-violation", "body": { "documentURL": … } }` (WebKit, seen in P3.SEC.03).
//
// A report is untrusted input like any other: the size is capped, the rate is limited per hashed
// IP, and only a short whitelist of fields is logged, with URLs cut down to origin + path (a query
// or fragment could carry personal data). The answer is always empty; browsers ignore it.

import { z } from 'astro/zod';

import { errorResponse, guardContentLength, guardMethod, parseJson, readBody } from '@/server/http';
import { logEvent, type CspViolationLog, type Logger } from '@/server/log';
import { checkRateLimit, type RateLimiter } from '@/server/ratelimit';

/** Body limit for one report request (tech.md §9.6). */
export const MAX_REPORT_BYTES = 8 * 1024;

/** Reports logged from one Reporting API batch; the rest of a batch is dropped. */
export const MAX_REPORTS_PER_REQUEST = 10;

/** Longest URL or directive kept in a log entry. */
export const MAX_FIELD_LENGTH = 200;

/** Browsers send at most 40 characters of the blocked code (CSP3 "sample"). */
export const MAX_SAMPLE_LENGTH = 40;

export const CSP_REPORT_ENDPOINT = 'csp-report';
const ENDPOINT = CSP_REPORT_ENDPOINT;

const REPORTS_JSON = /^application\/reports\+json\s*(?:;\s*charset\s*=\s*"?utf-8"?\s*)?$/i;
const CSP_REPORT = /^application\/csp-report\s*(?:;\s*charset\s*=\s*"?utf-8"?\s*)?$/i;

type ReportFormat = 'report-to' | 'report-uri';

function reportFormat(request: Request): ReportFormat | null {
  const contentType = request.headers.get('Content-Type')?.trim() ?? '';
  if (REPORTS_JSON.test(contentType)) return 'report-to';
  if (CSP_REPORT.test(contentType)) return 'report-uri';
  return null;
}

// Browsers add fields between versions, so unknown keys are stripped instead of refused (a strict
// schema would drop real reports). Every logged value is re-shaped below anyway.
const text = z.string().max(4096).optional();
const position = z.number().int().nonnegative().optional();

const ReportToBody = z.object({
  documentURL: text,
  blockedURL: text,
  effectiveDirective: text,
  sourceFile: text,
  sample: text,
  disposition: text,
  statusCode: position,
  lineNumber: position,
  columnNumber: position,
});

const ReportToReport = z.object({ type: z.string().max(64), body: z.unknown() });

const ReportToBatch = z.array(ReportToReport).min(1).max(100);

const ReportUriBody = z.object({
  'csp-report': z.object({
    'document-uri': text,
    'blocked-uri': text,
    'effective-directive': text,
    'violated-directive': text,
    'source-file': text,
    'script-sample': text,
    disposition: text,
    'status-code': position,
    'line-number': position,
    'column-number': position,
  }),
});

const clip = (value: string, max = MAX_FIELD_LENGTH): string => value.slice(0, max);

// Values of blocked-uri that are keywords, not URLs (CSP3 and older browsers).
const KEYWORD = /^(?:inline|eval|wasm-eval|trusted-types-policy|trusted-types-sink|self)$/i;

/**
 * A URL reduced to what a log needs: origin + path for http(s), the bare scheme for anything else
 * (`data`, `blob`, `chrome-extension`), and keywords as they are. Query strings and fragments are
 * always dropped, because they can carry personal data.
 */
export function redactUrl(value: string | undefined): string | null {
  if (value === undefined || value === '') return null;
  if (KEYWORD.test(value)) return value.toLowerCase();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // Not a URL (e.g. a bare scheme like "data"): keep only a safe token, never free text.
    const scheme = /^[a-z][a-z0-9+.-]{0,31}/i.exec(value)?.[0];
    return scheme ? scheme.toLowerCase() : null;
  }
  if (url.protocol === 'http:' || url.protocol === 'https:') {
    return clip(`${url.origin}${url.pathname}`);
  }
  return url.protocol.slice(0, -1);
}

const directive = (value: string | undefined): string | null => {
  const name = value?.trim().split(/\s+/)[0];
  return name && /^[a-z-]+$/i.test(name) ? clip(name.toLowerCase(), 64) : null;
};

// The sample is code, not a URL; control characters are dropped so it cannot break a log line.
const sample = (value: string | undefined): string | null => {
  if (!value) return null;
  const cleaned = value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, MAX_SAMPLE_LENGTH);
  return cleaned.trim() === '' ? null : cleaned;
};

const disposition = (value: string | undefined): 'enforce' | 'report' | null =>
  value === 'enforce' || value === 'report' ? value : null;

/** The log entries for a parsed body, or `null` when the body is not a CSP report. */
export function toViolations(format: ReportFormat, value: unknown): CspViolationLog[] | null {
  const legacy = format === 'report-uri' && typeof value === 'object' && value !== null;
  if (legacy && 'csp-report' in value) {
    const parsed = ReportUriBody.safeParse(value);
    if (!parsed.success) return null;
    const report = parsed.data['csp-report'];
    return [
      {
        event: 'csp_violation',
        format,
        documentUrl: redactUrl(report['document-uri']),
        blockedUrl: redactUrl(report['blocked-uri']),
        directive: directive(report['effective-directive'] ?? report['violated-directive']),
        sourceFile: redactUrl(report['source-file']),
        line: report['line-number'] ?? null,
        column: report['column-number'] ?? null,
        sample: sample(report['script-sample']),
        disposition: disposition(report.disposition),
      },
    ];
  }

  // A report-to upload is always a batch; a report-uri upload in the new shape is a single report.
  const batch =
    format === 'report-to'
      ? ReportToBatch.safeParse(value)
      : ReportToReport.array().safeParse([value]);
  if (!batch.success) return null;
  const violations: CspViolationLog[] = [];
  for (const report of batch.data) {
    if (violations.length >= MAX_REPORTS_PER_REQUEST) break;
    // The same endpoint could be named by other report types later; only CSP is logged here.
    if (report.type !== 'csp-violation') continue;
    const body = ReportToBody.safeParse(report.body);
    if (!body.success) continue;
    violations.push({
      event: 'csp_violation',
      format,
      documentUrl: redactUrl(body.data.documentURL),
      blockedUrl: redactUrl(body.data.blockedURL),
      directive: directive(body.data.effectiveDirective),
      sourceFile: redactUrl(body.data.sourceFile),
      line: body.data.lineNumber ?? null,
      column: body.data.columnNumber ?? null,
      sample: sample(body.data.sample),
      disposition: disposition(body.data.disposition),
    });
  }
  return violations;
}

export interface CspReportOptions {
  rateLimit: {
    /** `RL_CSP` binding (30 reports / 60 s per hashed IP). */
    perMinute: RateLimiter | undefined;
    /** `IP_HASH_SALT` secret. */
    salt: string;
  };
  log?: Logger;
}

const noContent = (): Response =>
  new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

/**
 * Handles one report request: method, media type and size first, then the rate limit (before the
 * body is read, so a flood costs as little as possible), then parsing. Anything that is not a CSP
 * report gets a 400 and is not logged.
 */
export async function handleCspReport(
  request: Request,
  options: CspReportOptions,
): Promise<Response> {
  const methodError = guardMethod(request);
  if (methodError) return methodError;
  const format = reportFormat(request);
  if (!format) return errorResponse('unsupported_media_type', 415);
  const lengthError = guardContentLength(request, MAX_REPORT_BYTES);
  if (lengthError) return lengthError;

  const log = options.log ?? logEvent;
  const limit = await checkRateLimit(request.headers.get('CF-Connecting-IP'), {
    endpoint: ENDPOINT,
    perMinute: options.rateLimit.perMinute,
    daily: 'disabled',
    salt: options.rateLimit.salt,
    log,
  });
  if (!limit.ok) {
    return limit.reason === 'misconfigured'
      ? errorResponse('internal_error', 503)
      : errorResponse('rate_limited', 429, { 'Retry-After': String(limit.retryAfter) });
  }

  const body = await readBody(request, MAX_REPORT_BYTES);
  if (!body.ok) return body.response;
  const parsed = parseJson(body.text);
  if (!parsed.ok) return parsed.response;
  const violations = toViolations(format, parsed.value);
  if (!violations) return errorResponse('invalid_json', 400);

  for (const violation of violations) log(violation);
  return noContent();
}
