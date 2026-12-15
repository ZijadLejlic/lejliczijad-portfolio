import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

import {
  handleCspReport,
  MAX_REPORT_BYTES,
  MAX_REPORTS_PER_REQUEST,
  redactUrl,
  type CspReportOptions,
} from '@/server/csp-report';
import type { LogEvent } from '@/server/log';
import { isRateLimiter, type RateLimiter } from '@/server/ratelimit';

// POST /api/csp-report (tech.md §9.6, P3.SEC.03), run inside workerd with the real RL_CSP binding.
const URL_ = 'https://lejliczijad.com/api/csp-report';
const SALT = 's'.repeat(32);
const NO_LIMIT: RateLimiter = { limit: () => Promise.resolve({ success: true }) };

// `null` stands for a missing binding (a default parameter would swallow `undefined`).
function options(perMinute: RateLimiter | null = NO_LIMIT) {
  const logs: LogEvent[] = [];
  const opts: CspReportOptions = {
    rateLimit: { perMinute: perMinute ?? undefined, salt: SALT },
    log: (entry) => logs.push(entry),
  };
  return { opts, logs };
}

function post(body: string, contentType: string, headers: Record<string, string> = {}) {
  return new Request(URL_, {
    method: 'POST',
    headers: { 'Content-Type': contentType, ...headers },
    body,
  });
}

const REPORT_TO = [
  {
    type: 'csp-violation',
    age: 10,
    url: 'https://lejliczijad.com/contact?email=a@b.c',
    user_agent: 'Mozilla/5.0',
    body: {
      documentURL: 'https://lejliczijad.com/contact?email=a@b.c#top',
      referrer: 'https://example.com/?q=secret',
      blockedURL: 'https://evil.example/x.js?token=abc',
      effectiveDirective: 'script-src-elem',
      originalPolicy: "default-src 'self'",
      sourceFile: 'https://lejliczijad.com/_astro/app.js',
      sample: '',
      disposition: 'enforce',
      statusCode: 200,
      lineNumber: 3,
      columnNumber: 7,
    },
  },
];

const REPORT_URI = {
  'csp-report': {
    'document-uri': 'https://lejliczijad.com/',
    referrer: '',
    'violated-directive': 'style-src-attr',
    'effective-directive': 'style-src-attr',
    'original-policy': "default-src 'self'",
    disposition: 'enforce',
    'blocked-uri': 'inline',
    'line-number': 12,
    'column-number': 4,
    'source-file': 'https://lejliczijad.com/',
    'status-code': 200,
    'script-sample': 'color:\u0000red\nevil',
  },
};

describe('POST /api/csp-report', () => {
  it('logs a Reporting API batch without query, fragment, referrer or user agent', async () => {
    const { opts, logs } = options();
    const response = await handleCspReport(
      post(JSON.stringify(REPORT_TO), 'application/reports+json'),
      opts,
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(logs).toStrictEqual([
      {
        event: 'csp_violation',
        format: 'report-to',
        documentUrl: 'https://lejliczijad.com/contact',
        blockedUrl: 'https://evil.example/x.js',
        directive: 'script-src-elem',
        sourceFile: 'https://lejliczijad.com/_astro/app.js',
        line: 3,
        column: 7,
        sample: null,
        disposition: 'enforce',
      },
    ]);
    const logged = JSON.stringify(logs);
    for (const leak of ['secret', 'email', 'token', 'Mozilla', 'example.com/?']) {
      expect(logged).not.toContain(leak);
    }
  });

  it('logs a legacy report-uri report with a cleaned sample', async () => {
    const { opts, logs } = options();
    const response = await handleCspReport(
      post(JSON.stringify(REPORT_URI), 'application/csp-report'),
      opts,
    );

    expect(response.status).toBe(204);
    expect(logs).toStrictEqual([
      {
        event: 'csp_violation',
        format: 'report-uri',
        documentUrl: 'https://lejliczijad.com/',
        blockedUrl: 'inline',
        directive: 'style-src-attr',
        sourceFile: 'https://lejliczijad.com/',
        line: 12,
        column: 4,
        sample: 'color: red evil',
        disposition: 'enforce',
      },
    ]);
  });

  it('logs the single new-style report WebKit sends to report-uri', async () => {
    const { opts, logs } = options();
    const webkit = { ...REPORT_TO[0], url: 'https://lejliczijad.com/work?email=a@b.c' };
    const response = await handleCspReport(
      post(JSON.stringify(webkit), 'application/csp-report'),
      opts,
    );

    expect(response.status).toBe(204);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      format: 'report-uri',
      documentUrl: 'https://lejliczijad.com/contact',
      directive: 'script-src-elem',
    });
  });

  it('skips other report types and caps a batch', async () => {
    const report = REPORT_TO[0];
    const batch = [
      { type: 'deprecation', body: { id: 'x' } },
      ...Array.from({ length: MAX_REPORTS_PER_REQUEST + 5 }, () => report),
    ];
    const { opts, logs } = options();

    const response = await handleCspReport(
      post(JSON.stringify(batch), 'application/reports+json'),
      opts,
    );

    expect(response.status).toBe(204);
    expect(logs).toHaveLength(MAX_REPORTS_PER_REQUEST);
  });

  it('answers 405 to other methods and 204 to OPTIONS', async () => {
    const { opts } = options();
    const get = await handleCspReport(new Request(URL_), opts);
    const preflight = await handleCspReport(new Request(URL_, { method: 'OPTIONS' }), opts);

    expect(get.status).toBe(405);
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('refuses other media types with 415', async () => {
    const { opts, logs } = options();
    for (const type of [
      'application/json',
      'text/plain',
      'application/csp-report; charset=latin1',
    ]) {
      const response = await handleCspReport(post(JSON.stringify(REPORT_URI), type), opts);
      expect(response.status, type).toBe(415);
    }
    expect(logs).toStrictEqual([]);
  });

  it('refuses bodies over 8 KB, declared or streamed', async () => {
    const { opts, logs } = options();
    const big = JSON.stringify({ 'csp-report': { 'document-uri': 'x'.repeat(MAX_REPORT_BYTES) } });
    const declared = await handleCspReport(post(big, 'application/csp-report'), opts);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(big));
        controller.close();
      },
    });
    const streamed = await handleCspReport(
      new Request(URL_, {
        method: 'POST',
        headers: { 'Content-Type': 'application/csp-report' },
        body: stream,
      }),
      opts,
    );

    expect(declared.status).toBe(413);
    expect(streamed.status).toBe(413);
    expect(logs).toStrictEqual([]);
  });

  it('answers 400 and logs nothing for bodies that are not CSP reports', async () => {
    const { opts, logs } = options();
    const cases: Array<[string, string]> = [
      ['not json', 'application/csp-report'],
      ['{"__proto__":{"x":1}}', 'application/csp-report'],
      ['{"something":"else"}', 'application/csp-report'],
      ['{"csp-report":"text"}', 'application/csp-report'],
      ['[]', 'application/reports+json'],
      ['{"type":"csp-violation"}', 'application/reports+json'],
    ];
    for (const [body, type] of cases) {
      const response = await handleCspReport(post(body, type), opts);
      expect(response.status, body).toBe(400);
    }
    expect(logs).toStrictEqual([]);
  });

  it('fails closed without the binding or the salt', async () => {
    const missingBinding = await handleCspReport(
      post(JSON.stringify(REPORT_URI), 'application/csp-report'),
      options(null).opts,
    );
    const missingSalt = await handleCspReport(
      post(JSON.stringify(REPORT_URI), 'application/csp-report'),
      { rateLimit: { perMinute: NO_LIMIT, salt: '' }, log: () => undefined },
    );

    expect(missingBinding.status).toBe(503);
    expect(missingSalt.status).toBe(503);
  });

  it('allows 30 reports a minute per IP with the real RL_CSP binding, then 429', async () => {
    expect(isRateLimiter(env.RL_CSP)).toBe(true);
    if (!isRateLimiter(env.RL_CSP)) return;
    const { opts, logs } = options(env.RL_CSP);
    const send = (ip: string) =>
      handleCspReport(
        post(JSON.stringify(REPORT_URI), 'application/csp-report', { 'CF-Connecting-IP': ip }),
        opts,
      );

    const statuses: number[] = [];
    for (let i = 0; i < 31; i += 1) statuses.push((await send('203.0.113.7')).status);
    const limited = await send('203.0.113.7');
    const other = await send('203.0.113.8');

    expect(statuses.slice(0, 30).every((status) => status === 204)).toBe(true);
    expect(statuses[30]).toBe(429);
    expect(limited.headers.get('Retry-After')).toBe('60');
    expect(other.status).toBe(204);
    const rateLog = logs.find((entry) => entry.event === 'rate_limited');
    expect(rateLog).toMatchObject({ endpoint: 'csp-report', scope: 'minute' });
    expect(JSON.stringify(logs)).not.toContain('203.0.113');
  });
});

describe('redactUrl', () => {
  it('keeps origin and path of web URLs, the scheme of others and known keywords', () => {
    expect(redactUrl('https://lejliczijad.com/a/b?x=1#y')).toBe('https://lejliczijad.com/a/b');
    expect(redactUrl('data:text/javascript,alert(1)')).toBe('data');
    expect(redactUrl('chrome-extension://abc/script.js')).toBe('chrome-extension');
    expect(redactUrl('blob')).toBe('blob');
    expect(redactUrl('eval')).toBe('eval');
    expect(redactUrl('inline')).toBe('inline');
    expect(redactUrl('')).toBeNull();
    expect(redactUrl(undefined)).toBeNull();
    expect(redactUrl('  <script> ')).toBeNull();
  });

  it('cuts long paths', () => {
    expect(redactUrl(`https://a.example/${'p'.repeat(500)}`)?.length).toBe(200);
  });
});
