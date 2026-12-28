// Structured Worker logs (Workers Logs, tech.md §19). Events never carry PII: no email, name,
// message, token or raw IP. An IP appears only as the daily salted hash from `hashIp()`, and only
// on rate-limit events (tech.md §13.4). CSP reports keep only origin + path of each URL.

/** One CSP violation report, reduced to safe fields by src/server/csp-report.ts (P3.SEC.03). */
export interface CspViolationLog {
  event: 'csp_violation';
  format: 'report-to' | 'report-uri';
  documentUrl: string | null;
  blockedUrl: string | null;
  directive: string | null;
  sourceFile: string | null;
  line: number | null;
  column: number | null;
  sample: string | null;
  disposition: 'enforce' | 'report' | null;
}

export type LogEvent =
  | { event: 'spam_dropped'; endpoint: string; reason: 'honeypot' | 'too_fast' }
  | { event: 'rate_limited'; endpoint: string; scope: 'minute' | 'daily'; ipHash: string }
  | { event: 'rate_limit_error'; endpoint: string; scope: 'minute' | 'daily' }
  | {
      event: 'email_failed';
      endpoint: string;
      template: string;
      reason: 'misconfigured' | 'rejected' | 'unavailable';
      status: number | null;
      code: string | null;
    }
  // A missing secret or binding, i.e. a deploy mistake: the step says where to look, never a value.
  | {
      event: 'misconfigured';
      endpoint: string;
      step: 'rate_limit' | 'turnstile' | 'guide_link' | 'guide_file' | 'pricing';
    }
  // Only the error's class name, never `message` or `stack`: both can echo visitor input.
  | { event: 'unhandled_error'; endpoint: string; name: string }
  | CspViolationLog;

export type Logger = (entry: LogEvent) => void;

// Every event here is a security or delivery signal (a dropped bot, a limit hit, a broken binding,
// an email that did not go out), so `warn`
// is the honest level and the one the lint rule allows.
export const logEvent: Logger = (entry) => {
  console.warn(JSON.stringify(entry));
};
