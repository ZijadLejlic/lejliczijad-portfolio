// Verdict on a ZAP baseline run (P3.SEC.08, .github/workflows/zap.yml). ZAP writes its report and the
// list of URLs it requested; this fails on any High or Medium alert that is not accepted below, and
// when a page from the live sitemap was not scanned (a blocked or half-finished scan finds nothing,
// which must not pass as clean).
//
// Usage: node scripts/checks/zap-report.ts [directory with report.json and urls.txt]
// Exit codes: 0 = clean, 1 = findings or pages missed, 2 = the output or the sitemap is unreadable.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { site } from '../../src/data/site.ts';

const ORIGIN = site.url.replace(/\/$/, '');
const DEFAULT_DIR = '.output/zap';
const TIMEOUT_MS = 20_000;
/** ZAP risk codes: 0 informational, 1 low, 2 medium, 3 high. */
const MEDIUM = 2;
const RISK_NAMES = ['Info', 'Low', 'Medium', 'High'];

export interface ZapInstance {
  uri: string;
  evidence: string;
}

export interface ZapAlert {
  pluginid: string;
  name: string;
  riskcode: string;
  instances: ZapInstance[];
}

export interface ZapReport {
  site: { '@name': string; alerts: ZapAlert[] }[];
}

interface Accepted {
  pluginid: string;
  reason: string;
  matches: (instance: ZapInstance) => boolean;
}

/** Forms that post JSON to our own API, by page. A form anywhere else is reported again. */
const JSON_FORMS: Record<string, string> = {
  '/contact': '/api/contact',
  '/estimate': '/api/estimate/email',
  '/guide/web-app-cost': '/api/lead',
};

/**
 * Medium findings that were reviewed and accepted. Each one matches single instances, never a whole
 * rule, so the same problem in a new place still fails. High alerts cannot be accepted.
 */
export const ACCEPTED: Accepted[] = [
  {
    pluginid: '10202',
    reason:
      'No anti-CSRF token: false positive. No session or cookie exists, and the API takes only JSON with our exact Origin (docs/security/p1-qa-10-review.md §3).',
    matches: ({ uri, evidence }) => {
      const action = JSON_FORMS[new URL(uri).pathname];
      return action !== undefined && evidence.includes(` action="${action}"`);
    },
  },
  {
    // Temporary, Zijad's decision 2026-12-30: remove together with P3.SEC.06.
    pluginid: '90003',
    reason:
      'No SRI on the Umami tracker: Umami changes the file without notice, so a fixed hash would stop analytics. Open as P3.SEC.06.',
    matches: ({ evidence }) =>
      /^<script [^>]*\bsrc="https:\/\/cloud\.umami\.is\/script\.js"[^>]*><\/script>$/.test(
        evidence,
      ),
  },
];

export interface Verdict {
  /** High and Medium instances nobody accepted. */
  findings: string[];
  accepted: { reason: string; count: number }[];
  /** Low and informational alerts, for the log only. */
  notes: string[];
  /** Sitemap pages ZAP never requested. */
  missed: string[];
}

export function judge(report: ZapReport, scanned: string[], sitemap: string[]): Verdict {
  const findings: string[] = [];
  const notes: string[] = [];
  const accepted = ACCEPTED.map(({ reason }) => ({ reason, count: 0 }));

  for (const alert of report.site.flatMap(({ alerts }) => alerts)) {
    const risk = Number(alert.riskcode);
    const label = `${RISK_NAMES[risk] ?? alert.riskcode} [${alert.pluginid}] ${alert.name}`;
    if (risk < MEDIUM) {
      notes.push(`${label} (${alert.instances.length})`);
      continue;
    }
    // An alert without instances cannot be matched to an accepted one, so it counts.
    if (alert.instances.length === 0) findings.push(label);
    for (const instance of alert.instances) {
      const index =
        risk === MEDIUM
          ? ACCEPTED.findIndex(
              ({ pluginid, matches }) => pluginid === alert.pluginid && matches(instance),
            )
          : -1;
      const match = accepted[index];
      if (match) match.count += 1;
      else findings.push(`${label}: ${instance.uri} ${instance.evidence}`.trimEnd());
    }
  }

  const seen = new Set(scanned);
  return { findings, accepted, notes, missed: sitemap.filter((url) => !seen.has(url)) };
}

function lines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

async function locs(url: string): Promise<string[]> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].flatMap(([, loc]) =>
    loc ? [loc] : [],
  );
}

async function sitemapPages(): Promise<string[]> {
  const maps = await locs(`${ORIGIN}/sitemap-index.xml`);
  const pages = (await Promise.all(maps.map(locs))).flat();
  if (pages.length === 0) throw new Error('the sitemap lists no pages');
  return pages;
}

async function main(): Promise<number> {
  const dir = process.argv[2] ?? DEFAULT_DIR;
  let verdict: Verdict;
  let pages: string[];
  try {
    const report = JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')) as ZapReport;
    const scanned = lines(readFileSync(join(dir, 'urls.txt'), 'utf8'));
    pages = await sitemapPages();
    verdict = judge(report, scanned, pages);
  } catch (error) {
    console.error(`Cannot judge the scan: ${error instanceof Error ? error.message : error}`);
    return 2;
  }

  const { findings, accepted, notes, missed } = verdict;
  for (const line of notes) console.log(`note     ${line}`);
  for (const { reason, count } of accepted) {
    console.log(
      count > 0
        ? `accepted ${count}x ${reason}`
        : `WARN     no longer reported, remove from ACCEPTED: ${reason}`,
    );
  }
  for (const line of findings) console.log(`ERROR    ${line}`);
  for (const url of missed) console.log(`ERROR    not scanned: ${url}`);
  console.log(
    `${pages.length - missed.length}/${pages.length} sitemap pages scanned, ${findings.length} open High/Medium finding(s).`,
  );
  return findings.length + missed.length > 0 ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(await main());
}
